import {lobbyId} from "../lobby-walls.js?v=lighting121";
import {hasExhibitionContent} from "./publication.js?v=lighting121";
import {cachedPublication, readPublication, publicationState, publicationChanges, checkPublicationMedia} from "./storage.js?v=lighting121";
import {createPublicationControls, publicationTitle} from "./publication-ui.js?v=lighting121";

const pending = state => state === "deploying" || state === "withdrawing";
const taipeiDate = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Taipei"});

export function publicationController({database, revision, savingDraft, commit, refreshDraft, updateList, onResolve}) {
  const results = new WeakMap();
  let active, controls, editTimer, pollTimer;

  function comparison(show, snapshot) {
    const version = revision();
    const day = taipeiDate.format(new Date());
    const last = results.get(show);
    if (last?.version === version && last.checkedAt === snapshot.checkedAt && last.day === day) return last.value;
    const value = publicationState(database(), show, snapshot);
    if(value.state!=="checking")results.set(show, {version, checkedAt:snapshot.checkedAt, day, value});
    return value;
  }
  function model(show) {
    const context = active?.show === show ? active : null;
    const snapshot = cachedPublication(show.id);
    const info = snapshot ? comparison(show, snapshot) : {state:"checking"};
    const state = context?.phase || info.state;
    const live = snapshot?.live;
    const today = taipeiDate.format(new Date());
    const open = live && (!live.start || live.start <= today) && (!live.end || live.end >= today);
    const eligible = hasExhibitionContent(show) && (!show.start || show.start <= today) && (!show.end || show.end >= today);
    return {
      ...info, state, savingDraft:state==="submitting" && savingDraft?.(), operation:context?.operation, detail:context?.message || "",
      sourceAtCheck:snapshot ? snapshot.source : context?.approvedSource,
      getChanges:() => snapshot ? publicationChanges(database(), show, snapshot) : [],
      liveCount:live?.works?.length ?? null, liveTrackCount:live?.playlist?.length ?? 0, liveTitle:live?.title, liveStart:live?.start, liveEnd:live?.end,
      liveUrl:open ? (show.id===lobbyId?"../?entry=lobby":"../#" + encodeURIComponent(show.id)) : null,
      canPublish:Boolean(snapshot && eligible && !context?.uncertain && ["draft","changed","archived","error"].includes(state)),
      canArchive:Boolean(snapshot && !context?.uncertain && ["draft","changed","live","error"].includes(state)),
      canRefresh:!context?.reading && state !== "submitting"
    };
  }
  function paint() {
    if (!active || !controls) return;
    const current = model(active.show);
    controls.update(current);
    updateList(show => publicationTitle(model(show)), current);
  }
  function schedule(context, wait = context.delay) {
    clearTimeout(pollTimer);
    if (context !== active || document.hidden) return;
    pollTimer = setTimeout(() => check(context), wait);
  }
  async function check(context) {
    if (!context || context !== active || context.reading || context.phase === "submitting") return;
    clearTimeout(pollTimer);
    context.reading = true;
    paint();
    try {
      const snapshot = await readPublication(context.show.id);
      if (context !== active || context.phase === "submitting") return;
      await checkPublicationMedia(database(),context.show,snapshot);
      if (context !== active || context.phase === "submitting") return;
      context.phase = null;
      context.uncertain = false;
      context.message = context.warning || "";
      const state=comparison(context.show,snapshot).state;
      context.tracking = pending(state) || state==="checking";
      if (context.tracking) {
        schedule(context);
        context.delay = Math.min(context.delay * 2, 60000);
      }
    } catch (error) {
      if (context !== active || context.phase === "submitting") return;
      context.phase = "unknown";
      const detail = error.name === "TimeoutError" ? "連線逾時，可重新核對正式站。" : error.message;
      context.message = [context.warning, detail].filter(Boolean).join(" ");
      if (context.tracking) schedule(context, 30000);
    } finally {
      context.reading = false;
      if (context === active) paint();
    }
  }
  async function refresh(){
    const context=active;
    if(!context || context.phase==="submitting" || context.reading)return;
    try{
      await refreshDraft(true);
    }catch(error){
      if(context===active){
        context.phase="unknown";
        context.message="草稿核對失敗，請重試。"+error.message;
        paint();
      }
      return;
    }
    if(context===active)await check(context);
  }
  async function submit(op = "publish", approvedSource) {
    const context = active;
    if (!context || context.phase === "submitting") return;
    if (op === "publish" && !model(context.show).canPublish) return;
    // A read begun before submission must not finish verification for this write.
    if (op === "end") {
      const checked = cachedPublication(context.show.id);
      if (!model(context.show).canArchive) return;
      approvedSource = checked.source;
    }
    active = {...context, operation:op, approvedSource, reading:false, phase:"submitting", message:"", warning:"", tracking:true, delay:5000};
    const next = active;
    clearTimeout(pollTimer);
    paint();
    try {
      await commit(op, next.show, approvedSource, message=>{
        if(active!==next)return;
        next.message=message;
        paint();
      });
      next.message="";
    } catch (error) {
      if (next !== active) return;
      if(error.draftUpdated){
        next.phase=null;
        next.tracking=false;
        next.message=model(next.show).state==="live" ? "" : error.message;
        paint();
        return;
      }
      if (error.publicUpdated) {
        next.message = next.warning = error.message;
      } else if(error.publicUncertain) {
        next.uncertain = true;
        next.warning = "送出時未收到完整回應，請依正式站核對結果確認。";
        next.phase = "unknown";
        next.message = next.warning;
        paint();
        await check(next);
        return;
      } else {
        next.phase = "error";
        next.message = error.message;
        next.uncertain = Boolean(error.reviewRequired);
        next.tracking = false;
        paint();
        return;
      }
    }
    if (next !== active) return;
    next.phase = op === "end" ? "withdrawing" : "deploying";
    paint();
    await check(next);
  }
  function mount(host, show) {
    controls?.dispose();
    controls = null;
    if (!host || !show) {
      active = null;
      clearTimeout(pollTimer);
      return;
    }
    const switched = active?.show !== show;
    if (switched) {
      clearTimeout(pollTimer);
      active = {show, reading:false, tracking:false, phase:null, message:"", warning:"", delay:5000};
    }
    controls = createPublicationControls({host, show, onHide:()=>submit('end'), onConfirm:source => submit("publish", source), onRefresh:refresh, onResolve});
    paint();
    if (switched) check(active);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearTimeout(pollTimer);
    else if (active) check(active);
  });
  return {
    mount, submit,
    changed() {
      clearTimeout(editTimer);
      editTimer=setTimeout(()=>{
        paint();
        if(active && !active.phase && model(active.show).state==="checking")check(active);
      },250);
    }
  };
}
