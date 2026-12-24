import {lobbyId} from "../lobby-walls.js?v=lighting121";
import {cinemaId} from "./cinema-program.js?v=stairs115";
import {hasExhibitionContent} from "./publication.js?v=lighting121";

const labels = {
  checking: "讀取上架狀態中", draft: "隱藏", archived: "已隱藏",
  live: "已公開", changed: "公開待更新", submitting: "發布中", deploying: "正式站更新中",
  withdrawing: "撤展中", error: "未送出", unknown: "暫時無法確認上架狀態",
};
export function publicationTitle(model) {
  if(model.savingDraft)return "等待草稿儲存";
  if (model.operation === "end" && model.state === "submitting") return "撤展中";
  if (model.operation === "end" && model.state === "error") return "撤展未完成";
  if (model.state === "live" && model.scheduled) return model.scheduled === "future" ? "等待開展" : "展期已結束";
  return labels[model.state] || labels.unknown;
}

const taipeiDate = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Taipei"});
const checkedTime = new Intl.DateTimeFormat("zh-TW", {
  timeZone:"Asia/Taipei", month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit", hourCycle:"h23",
});

function blocker(show) {
  if (!hasExhibitionContent(show)) return {key:"works",
    text:show.id===cinemaId?"請從典藏庫選片或上傳影片。":show.id===lobbyId?"請加入作品或上傳大廳音樂。":"請從典藏庫加入作品。"};
  if (show.start && show.end && show.start > show.end) return {key:"schedule", text:"結束日早於開展日。"};
  const today = taipeiDate.format(new Date());
  if (show.start && today < show.start) return {key:"schedule", text:"可在 " + show.start + " 開展當天上架。"};
  if (show.end && today > show.end) return {key:"schedule", text:"展期已結束，請先調整檔期。"};
  return null;
}

function lobbyCount(works,tracks) {
  if (!tracks)return works+" 件作品";
  return (works?works+" 件作品、":"")+tracks+" 首音樂";
}

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

export function createPublicationControls({host, show, onHide, onConfirm, onRefresh, onResolve}) {
  const cinema=show.id===cinemaId;
  const bar = document.createElement("section");
  bar.className = "publication-bar";
  bar.dataset.publicationBar = "";
  bar.setAttribute("aria-label","展覽上架");
  bar.innerHTML = `
    <div class="pub-main">
      <div class="pub-state" role="status" aria-live="polite">
        <strong data-publication-label></strong><span data-publication-count></span>
      </div>
      <div class="pub-actions"><button type="button" data-act="hide-show" hidden>隱藏</button>
        <button type="button" class="pub-primary" data-act="publish" hidden></button>
        <button type="button" class="pub-primary" data-act="resolve-publication" hidden></button>
        <a class="pub-primary" data-act="view-live" target="_blank" rel="noopener noreferrer" hidden>參觀展覽</a>
      </div>
    </div>
    <p data-publication-detail hidden></p>
    <details data-publication-details>
      <summary>詳情</summary>
      <div class="pub-record">
        <p data-publication-scope></p>
        <ul data-publication-changes></ul>
        <div class="pub-record-footer"><time data-publication-checked hidden></time>
          <a data-act="view-previous" target="_blank" rel="noopener noreferrer" hidden>查看公開版本</a>
          <button type="button" data-act="refresh-publication">重新確認</button>
        </div>
      </div>
    </details>`;
  host.replaceChildren(bar);
  const get = attr => bar.querySelector(attr);
  const status = get("[data-publication-label]"), count = get("[data-publication-count]");
  const details = get("details"), note = get("[data-publication-detail]");
  const conceal=get('[data-act="hide-show"]');
  conceal.onclick=()=>{if(!conceal.disabled && confirm("隱藏《"+show.title+"》？將從公開網站撤下，保留私人作品及佈展。"))onHide();};
  const publish = get("[data-act=publish]"), resolve = get("[data-act=resolve-publication]");
  const visit = get("[data-act=view-live]"), previous = get("[data-act=view-previous]");
  const refresh = get("[data-act=refresh-publication]"), checked = get("time");
  const scope = get("[data-publication-scope]"), changes = get("[data-publication-changes]");
  let model, remedy, sending = false, disposed = false;
  let renderedChanges;
  function paintDetails() {
    if (!details.open || !model) return;
    const range = [show.start,show.end].filter(Boolean);
    const period = range.length === 2 ? range.join(" 至 ") : show.start ? show.start + " 起" : show.end ? "至 " + show.end : "常設展";
    setText(scope, show.title + " · " + period);
    const items = model.getChanges && !["checking","unknown","live"].includes(model.state) ? model.getChanges() : [];
    const signature=JSON.stringify(items);
    if (signature!==renderedChanges) {
      renderedChanges=signature;
      changes.replaceChildren(...items.map(value => {
        const item = document.createElement("li");
        if (typeof value==="string") item.textContent=value;
        else {
          item.append(value.label+" "+value.works.length+(cinema?" 部影片　":" 件　"));
          for(const work of value.works) {
            const button=document.createElement("button");
            button.type="button";
            button.dataset.editWork=work.id;
            button.textContent="《"+work.title+"》";
            button.setAttribute("aria-label",(cinema?"查看片單 ":"調整掛位 ")+work.title);
            button.onclick=()=>onResolve("position",work.id);
            item.append(button);
          }
        }
        return item;
      }));
    }
    checked.hidden = !Number.isFinite(model.checkedAt);
    if (!checked.hidden) {
      const stamp = new Date(model.checkedAt);
      checked.dateTime = stamp.toISOString();
      setText(checked, "正式站核對於 " + checkedTime.format(stamp));
    }
  }
  function update(next) {
    if (disposed) return;
    model = next;
    const state = model.state;
    const ready = ["draft","changed","archived","error"].includes(state);
    const block = ready && blocker(show);
    const verificationNeeded = state === "unknown" || (state === "error" && (model.operation === "end" || !model.canPublish && !block));
    bar.dataset.state = state;
    setText(status, publicationTitle(model));
    const isLobby=show.id===lobbyId;
    const unit=cinema?" 部影片":" 件";
    const draft=isLobby?lobbyCount(show.ids.length,show.playlist?.length):show.ids.length+unit;
    const live=isLobby?lobbyCount(model.liveCount,model.liveTrackCount):model.liveCount+unit;
    setText(count, state==="live" ? (isLobby || cinema?draft:draft+"作品") :
      "草稿 "+draft+(model.liveCount!=null && state!=="unknown" ? " · 正式站 "+live : ""));
    remedy = verificationNeeded ? "refresh" : block?.key;
    resolve.hidden = !remedy;
    resolve.disabled = remedy === "refresh" && !model.canRefresh;
    setText(resolve, remedy === "works" ? (cinema?"加入影片":"加入作品") : remedy === "schedule" ? "調整展期" : "重新確認");
    publish.hidden = !ready || Boolean(remedy) || state === "error" && model.operation === "end";
    publish.disabled = publish.hidden || !model.canPublish || sending;
    conceal.hidden=!(model.hasSource && model.canArchive);
    conceal.disabled=sending || !model.canArchive;
    setText(publish, state === "error" ? "重新上架" : model.hasLive || model.hasSource ? "發布更新" : "公開展覽");
    publish.setAttribute("aria-label", publish.textContent + "「" + show.title + "」");
    publish.title = cinema ? "公開影音館的 "+draft : isLobby ? "公開大廳的 "+draft : "公開本展的 " + show.ids.length + " 件作品";
    const message = model.detail || block?.text ||
      (state === "checking" ? "正在核對公開版本，可先編輯或預覽。" :
       state === "changed" ? "上架後，這份草稿會取代目前的公開展覽。" :
       state === "draft" ? "上架後，訪客就能看到本展選入的作品。" :
       state === "submitting" ? (model.savingDraft ? "正在儲存這次變更。" : model.operation==="end" ? "正在送出撤展要求。" : "正在處理作品並送至 GitHub，可繼續佈展。") :
       state === "deploying" ? (model.draftChanged ? "正在更新公開版本。之後編輯的內容仍在草稿中。" : "正在更新公開展廳，可以繼續佈展。") :
       state === "withdrawing" ? "正在從公開展廳撤下。" : "");
    setText(note, message);
    note.hidden = !message || (!model.detail && !block && ["draft","changed","checking"].includes(state));
    if(!block && state==="checking")note.hidden=true;
    visit.hidden = state !== "live" || !model.liveUrl;
    previous.hidden = !model.liveUrl || !visit.hidden;
    for (const link of [visit,previous]) {
      if (model.liveUrl) link.href = model.liveUrl;
      else link.removeAttribute("href");
    }
    refresh.hidden = remedy === "refresh";
    refresh.disabled = !model.canRefresh || sending;
    paintDetails();
  }
  details.ontoggle = paintDetails;
  resolve.onclick = () => remedy === "refresh" ? onRefresh() : onResolve(remedy);
  refresh.onclick = onRefresh;
  publish.onclick = async () => {
    if (publish.disabled || sending) return;
    const approved = model.sourceAtCheck;
    if (show.id===lobbyId && !show.ids.length && approved?.works?.length &&
        !confirm("這次只發布音樂，將從大廳撤下 "+approved.works.length+" 件作品。典藏庫會保留原作。確定發布嗎？"))return;
    sending = true;
    update(model);
    try { await onConfirm(approved); }
    finally { sending = false; update(model); }
  };
  update({state:"checking"});
  return {update, dispose() { disposed = true; bar.remove(); }};
}
