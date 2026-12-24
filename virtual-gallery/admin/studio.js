import {wallTransfer} from "./wall-transfer.js?v=lighting121";
import {resized,sizeChanges} from "./display-fit.js?v=stairs115";
import {cinemaId,addFilm,importFilm,filmLimitMB} from "./cinema-program.js?v=stairs115";
import {arrangeWall} from "./arrange-wall.js?v=lighting121";
import {access,publishedMatcher} from "./cloud.js?v=studio112";
import {lobbyId,wallByName,wallCaption} from "../lobby-walls.js?v=lighting121";
import {lobbyIssues} from "./lobby-placement.js?v=lighting121";
import {detailButton} from "./mount-detail.js?v=stairs115";
import {watchDisplay} from "./display-status.js?v=lighting121";
import {copyDraft,mergeDraft,resolveDraftConflicts} from "./draft-merge.js?v=lighting121";
import {samePublication,hasExhibitionContent} from "./publication.js?v=lighting121";
import {showRoster} from "./show-roster.js?v=stairs115";
import {resolveMount} from "./auto-mount.js?v=stairs115";
import { exhibitionCheck } from "./exhibition-check.js?v=lighting121";
import { mountEditor, mountShortcut, paintWallMount } from "./mount-editor.js?v=stairs115";
import { mountTemplates } from "./mount-templates.js?v=stairs115";
import {editCopy,collect,ready,attributes,discipline,disciplines} from "./collection.js?v=touch100";
import * as wallTools from "./wall-tools.js?v=stairs115";
import {roomSize} from "../room-size.js?v=touch100";
import { artworkList, artworkDetail, bindPreviewSource } from "./art-preview.js?v=studio112";
import { bindInventory, inventoryMarkup } from "./desk-inventory.js?v=studio112";
import { addToExhibition, moveToRoom, roomChoices, defaultRoom } from "./inventory-placement.js?v=lighting121";
import { state, post, versions, exhibition, latestDraft, acceptVersion, resolveMedia, cachedMedia } from "./storage.js?v=lighting121";
import { publicationController } from "./publication-controller.js?v=lighting121";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  status = $("#status"), saveState=$("#save-state");
const workspaceViews = {
  "編輯庫": "library",
  "典藏庫": "collection",
  "展覽管理": "exhibitions",
  "佈展設定": "desk",
  "備份與版本": "backup",
};
const requestedView = new URLSearchParams(location.search).get("view");
let db = await state(message=>{ $("#open-note").textContent=message; }),
  baseline=copyDraft(db),
  tab = Object.keys(workspaceViews).find(name => workspaceViews[name] === requestedView) || (new URLSearchParams(location.search).has("show") ? "展覽管理" : "編輯庫"),
  sid = db.shows.find(s => s.id === new URLSearchParams(location.search).get("show"))?.id ?? db.shows.find(s=>s.id==="calligraphy")?.id ?? db.shows[0]?.id,
  aid = db.arts[0]?.id,
  search = "",
  filter = "",
  timer,
  saving, publishing,
  viewer,
  mode = "3D",
  wall = 0,
  room = "",
  generation = 0,
  dirty = false;
const show = () => db.shows.find((x) => x.id === sid),
  art = () => db.arts.find((x) => x.id === aid),
  id = () => crypto.randomUUID(),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
function showCounts(item){
  if(item.id===cinemaId)return item.ids.length+" 部影片";
  const music=item.id===lobbyId && item.playlist?.length;
  return music ? (item.ids.length ? item.ids.length+" 件作品、":"")+music+" 首音樂" : item.ids.length+" 件作品";
}
let saveMessage="草稿已儲存", saveFailed=false, saveConflict=false, publicationBusy=false;
const publications = publicationController({
  savingDraft:()=>dirty && !publishing, database:() => db, revision:() => generation, commit:commitPublication, refreshDraft, onResolve:resolvePublication,
  updateList:(label,current) => {
    const end=app.querySelector('[data-act="end"]');
    if(end) {
      end.hidden=Boolean(current.hasSource || current.hasLive || !current.canArchive);
      end.disabled=!current.canArchive;
      end.textContent=current.hasLive || current.hasSource ? "撤下展覽" : "封存展覽";
    }
    for(const row of document.querySelectorAll("#show-list [data-publication-show]")) {
      const item=db.shows.find(s=>s.id===row.dataset.publicationShow);
      if(item) {
        const text=label(item)+" · "+showCounts(item);
        if(row.textContent!==text)row.textContent=text;
      }
    }
  }
});
function showSaveStatus(message,failed=false,conflict=false) {
  saveConflict=conflict;
  saveMessage=message;
  saveFailed=failed;
  status.textContent=message;
  paintSaveStatus();
  publications.changed();
}
function paintSaveStatus() {
  saveState.classList.toggle("warning",saveFailed);
  for(const button of document.querySelectorAll("[data-save-retry]")) {
    button.hidden=!saveFailed;
    button.textContent=saveConflict ? "合併修改" : "重試儲存";
    button.onclick=retrySave;
  }
}
function retrySave() {
  flush().catch(()=>{}); // flush displays the error and keeps the draft available.
}
// Only adopt the remote revision after its content has been merged. An edit
// made during the fetch participates in the merge, not the earlier snapshot.
async function reconcile(snapshot) {
  const latest=snapshot ?? await latestDraft();
  if(!latest)return false;
  const start=generation;
  let result=mergeDraft(baseline,db,latest.data);
  if(result.conflicts.length) {
    const answers=await resolveDraftConflicts(result.conflicts);
    if(!answers || generation!==start)throw Object.assign(Error("請選擇要保留的修改。"),{conflict:true});
    result=mergeDraft(baseline,db,latest.data,answers);
  }
  const merged=result.draft;
  if(!merged.shows.every(s=>s.ids.every(id=>merged.arts.some(a=>a.id===id))))
    throw Object.assign(Error("選取的作品已從另一頁刪除，請先從本展移出。"),{conflict:true});
  const selected=show(),index=merged.shows.findIndex(s=>s.id===sid);
  if(selected && index>=0){
    for(const key of Object.keys(selected))if(!Object.hasOwn(merged.shows[index],key))delete selected[key];
    merged.shows[index]=Object.assign(selected,merged.shows[index]);
  }
  acceptVersion(latest);
  baseline=latest.data;
  db=merged;
  dirty=!samePublication(db,baseline);
  generation++;
  if(index<0)sid=db.shows[0]?.id;
  if(!art())aid=db.arts[0]?.id;
  if(tab==="佈展設定" && !show()?.ids.includes(aid)){
    aid=show()?.ids[0];
    unmatchedEntry=null;
    inventoryBrowser.preferred=null;
    inventoryBrowser.available=!aid;
  }
  render();
  showSaveStatus(dirty?"正在儲存合併後的草稿…":"已同步最新草稿");
  return true;
}
// A tab may have been in the background while the selection was changed
// elsewhere. Never apply an out-of-date response over edits made in flight.
let refreshRequest;
async function refreshDraft(manual=false) {
  if(publicationBusy || publishing || saving)return;
  if(dirty){
    if(manual)await flush();
    return;
  }
  if(refreshRequest)return refreshRequest;
  const start=generation, base=db, revision=db.rev;
  refreshRequest=(async()=>{
    const latest=await latestDraft();
    if(!latest || dirty || saving || publishing || publicationBusy ||
       base!==db || revision!==db.rev || start!==generation)return;
    await reconcile(latest);
  })().finally(()=>{refreshRequest=undefined;});
  return refreshRequest;
}
function flush() {
  clearTimeout(timer);
  if(saving)return saving;
  if(!dirty)return Promise.resolve();
  // One writer, one pending generation. More input cannot queue retries of a failed PUT.
  saving=Promise.resolve().then(async()=>{
    if(publishing)await publishing.catch(()=>{});
    let attempts=0;
    while(dirty) {
      const gen=generation;
      showSaveStatus("草稿儲存中…");
      try {
        const sent=copyDraft(db);
        db.rev=sent.rev=await post("save",sent);
        baseline=sent;
      } catch(e) {
        if(e.conflict && ++attempts<=2){
          try {
            showSaveStatus("正在合併最新草稿…");
            if(await reconcile())continue;
          } catch(problem){e=problem;}
        }
        const message=e.name==="TimeoutError" ? "連線逾時，請重試儲存。" :
          e instanceof TypeError ? "尚未收到儲存確認，請檢查網路後重試。" : e.message;
        showSaveStatus("草稿未儲存 · "+message,true,Boolean(e.conflict));
        throw e;
      }
      dirty=gen!==generation;
    }
    showSaveStatus("草稿已儲存");
  }).finally(()=>{saving=undefined;});
  return saving;
}
function changed() {
  if(undoRow){
    undoRow=null;
    app.querySelector('[data-act="undoRow"]')?.remove();
  }
  dirty=true;
  generation++;
  if(saving || saveFailed) {
    publications.changed();
    return;
  }
  showSaveStatus(publishing ? "上架後會儲存新修改" : "草稿等待儲存");
  clearTimeout(timer);
  timer=setTimeout(retrySave,1200);
}
function error(e) {
  if(saveFailed)return;
  status.textContent = "操作失敗 · " + e.message;
}
document.addEventListener("keydown",mountShortcut);
window.addEventListener("beforeunload", (e) => {
  if (dirty || publicationBusy) {
    e.preventDefault();
    e.returnValue = "";
  }
});
// The scene may outlive a tab or selection. Never write a resolved URL into
// the draft and never hand a private reference to a browser media element.
function sceneMedia(stage,selected){
  return src=>{
    const ready=cachedMedia(src);
    if(ready!=null)return ready.replace(/^media\//,"../media/");
    const focused=src===selected?.src || src===selected?.preview || selected?.tiles?.includes(src);
    return resolveMedia(src,{priority:focused?"high":"low"}).catch(e=>{
      if(stage.isConnected)error(e);
      throw e;
    });
  };
}
let token = 0;
const options = (items, v) =>
  items
    .map(
      (x) =>
        "<option " + (x === v ? "selected" : "") + ">" + esc(x) + "</option>",
    )
    .join("");
function field(o, k, label, choices, type = "text", attrs = "") {
  let v = esc(o[k]);
  let inner = choices
    ? '<select aria-label="' +
      esc(label) +
      '">' +
      options(choices, o[k]) +
      "</select>"
    : type === "textarea"
      ? "<textarea>" + v + "</textarea>"
      : '<input type="' + type + '" value="' + v + '" ' + attrs + ">";
  return '<label data-key="' + k + '">' + label + inner + "</label>";
}
function bind(root, obj, after) {
  root.querySelectorAll("[data-key]").forEach((l) => {
    let el = l.firstElementChild;
    el.addEventListener("input", () => {
      if (!el.checkValidity()) return;
      obj[l.dataset.key] = el.type === "number" ? Number(el.value) : el.value;
      changed();
      after?.(l.dataset.key);
    });
  });
}
const btn = (name, label) =>
  '<button data-act="' + name + '">' + label + "</button>";
function action(k, fn) {
  let b = app.querySelector('[data-act="' + k + '"]');
  if (b)
    b.onclick = async () => {
      try {
        await fn();
      } catch (e) {
        error(e);
      }
    };
}
export {flush as saveBeforeLogout};
async function commitPublication(op, selected, approvedSource, progress) {
  if(publicationBusy || show()!==selected) throw Error("展覽選取已變更，請重新核對。");
  if(op!=="end"){
    const checks=exhibitionCheck(db,selected).issues.filter(i=>i.preflight);
    if(checks.length && !confirm("上架前檢查發現 "+checks.length+" 項提醒\n"+checks.slice(0,4).map(i=>i.text).join("\n")+"\n仍要繼續上架嗎？"))throw Error("已保留草稿，請調整後再上架。");
  }
  publicationBusy=true;
  const logout=$("#logout"), approved=exhibition(db,selected);
  logout.disabled=true;
  try {
    await flush();
    if(!dirty && !saving) {
      saving=reconcile().finally(()=>{saving=undefined;});
      try{await saving;}finally{if(dirty && !saveFailed)retrySave();}
    }
    if(dirty || show()!==selected || !samePublication(approved,exhibition(db,selected)))
      throw Object.assign(Error("已同步最新草稿，請核對後再上架。"),{draftUpdated:true});
    // Publish the exact saved revision. Keep the editor usable. Later input is
    // private and its save waits for the publication's status write.
    publishing=post(op,{id:selected.id,rev:db.rev},approvedSource,progress).then(rev=>{
      db.rev=rev;
      selected.status=op==="end" ? "歷史典藏" : "已發布";
      baseline.rev=rev;
      baseline.shows.find(s=>s.id===selected.id).status=selected.status;
      generation++;
      if(!dirty)showSaveStatus("草稿已儲存");
    });
    publications.changed();
    await publishing;
  } finally {
    publishing=undefined;
    logout.disabled=false;
    publicationBusy=false;
  }
}
function fileData(f, mime) {
  if(access.drive && f.size>filmLimitMB(true)*1000000)throw Error("《"+f.name+"》超過雲端單檔 36 MB 的限制，請壓縮後再上傳。");
  return new Promise((ok, no) => {
    let r = new FileReader();
    r.onload = () =>
      ok(
        mime
          ? String(r.result).replace(/^data:[^;]*;/, "data:" + mime + ";")
          : r.result,
      );
    r.onerror = no;
    r.readAsDataURL(f);
  });
}
const defaults = {
  artist: "",
  category: "",
  type: "文字",
  description: "",
  src: "",
  voice: "",
  captions: "",
  subtitle: "",
  room: "",
  x: 0,
  y: 1.7,
  z: 0,
  wall: 0,
  rotate: 0,
  frame: "木框",
  frameWidth: 0.06,
  mat: 0.07,
  depth: 0.05,
  finish: "霧面",
  kelvin: 3800,
  power: 18,
  angle: 34,
  lx: 0,
  ly: 1.65,
  lz: 2,
};
function syncWorkspaceNav() {
  document.body.classList.toggle("no-library",!access.library);
  document.body.classList.toggle("no-layout",!access.layout);
  document.body.classList.toggle("guest-admin",!access.owner);
  const nav = $("#tabs");
  document.body.classList.add("working");
  app.dataset.view=workspaceViews[tab];
  if (!nav.childElementCount) {
    $(".studio-brand").after(nav);
    if(!access.owner){
      delete workspaceViews["備份與版本"];
      if(!access.library)delete workspaceViews["編輯庫"];
      if(!access.layout){delete workspaceViews["展覽管理"];delete workspaceViews["佈展設定"];}
      if(!workspaceViews[tab]){tab=access.layout?"展覽管理":"典藏庫";app.dataset.view=workspaceViews[tab];}
    }
    for (const name of Object.keys(workspaceViews)) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = name;
      button.onclick = () => {
        if (name !== tab) {
          if(name==="典藏庫" || name==="編輯庫"){search=filter="";libraryDetailOpen=false;}
          if(name==="佈展設定" && ["編輯庫","典藏庫"].includes(tab)){
            aid=lastDeskSelection?.show===sid ? lastDeskSelection.work : null;
            unmatchedEntry=null;
            inventoryBrowser.preferred=null;
          }
          tab = name;
          render();
        }
        if (tab !== "佈展設定") window.scrollTo(0, 0);
      };
      nav.append(button);
    }
  }
  for (const button of nav.children) button.setAttribute("aria-current", String(button.textContent === tab));
  document.title = tab + "｜虛擬策展工作室";
  const route = new URL(location.href);
  route.searchParams.set("v","studio112");
  if (tab !== "佈展設定") {
    for (const key of ["layout", "work", "panel"]) route.searchParams.delete(key);
  }
  if(tab==="展覽管理" && sid) route.searchParams.set("show",sid);
  else route.searchParams.delete("show");
  if (tab === "展覽管理" || (tab === "佈展設定" && route.searchParams.has("layout"))) route.searchParams.delete("view");
  else route.searchParams.set("view", workspaceViews[tab]);
  if (route.href !== location.href) history.replaceState(null, "", route);
}
let displayWatch;
function render() {
  if(!access.owner && $("#tabs").childElementCount && !workspaceViews[tab])tab="典藏庫";
  displayWatch?.dispose();displayWatch=null;
  const inspector=$("#layout-inspector");
  const previousScroll=inspector && inspector.dataset.show===sid && inspector.dataset.tool===deskTool && inspector.dataset.work===aid ? inspector.scrollTop : 0;
  const openTools=inspector && inspector.dataset.show===sid ? Array.from(inspector.querySelectorAll("[data-desk-advanced][open]"),el=>el.dataset.deskAdvanced) : [];
  token++;
  viewer?.dispose();
  viewer = null;
  $(".gallery-return").before(saveState);
  syncWorkspaceNav();
  if (tab === "編輯庫" || tab === "典藏庫") library();
  else if (tab === "展覽管理") manage();
  else if (tab === "佈展設定") {
    layout();
    const panel=$("#layout-inspector");
    if(panel) {
      panel.dataset.show=sid;
      panel.scrollTop=previousScroll;
      for(const key of openTools) {
        const group=panel.querySelector('[data-desk-advanced="'+key+'"]');
        if(group)group.open=true;
      }
    }
  }
  else backup();
  const host=$("#publication-host");
  publications.mount(host,show());
  if(host && $(".pub-state")){
    $(".pub-state").prepend(saveState);
    const subject=$(".desk-heading label");
    if(subject){
      host.querySelector(".publication-bar").prepend(subject);
      $(".desk-heading").remove();
    }
  }
  paintSaveStatus();
  paintCheckReturn();
}
// Size the face from the same mount envelope as the exhibition, including
// asymmetric mats. The scale drawing stays available without WebGL.
function mountedPreview(host,a,allow3D=false){
  host.innerHTML='<div class="mount-drawing"><div class="mount-paper"><div class="plan-face"></div></div></div>';
  const paper=host.querySelector(".mount-paper");
  artworkDetail(paper.firstElementChild,a);
  host.append(detailButton(a,()=>viewer));
  function work(){
    return {...resolveMount(a),room:"裝裱預覽",wall:0,x:0,z:0,y:Math.max(1.6,a.height/2+.5),rotate:0};
  }
  let raf,closeUp=false;
  function paint(){
    const w=work();
    const b=wallTools.bounds({...w,y:0});
    const width=b.right-b.left,height=b.top-b.bottom;
    const frame=paper.parentElement;
    frame.style.aspectRatio=width+"/"+height;
    frame.style.width="min(100%, "+(width/height*100)+"cqh)";
    const percent=n=>n*100+"%";
    Object.assign(paper.style,{width:percent(a.width/width),height:percent(a.height/height),
      left:percent((-b.left-a.width/2)/width),top:percent((b.top-a.height/2)/height)});
    paintWallMount(paper,w);
    if(viewer && !raf)raf=requestAnimationFrame(()=>{
      raf=null;
      if(host.isConnected && viewer){
        viewer.updateMount(a.id,work());
        if(closeUp)viewer.inspectMountEdge(a.id,true);
        else viewer.focus(0);
      }
    });
  }
  paint();
  if(allow3D){
    const detail=document.createElement("button");
    detail.type="button";detail.hidden=true;
    detail.className="mount-corner";
    detail.textContent="細看裝裱";
    detail.onclick=()=>{
      closeUp=!closeUp;
      if(closeUp)viewer.inspectMountEdge(a.id);
      else viewer.focus(0);
      detail.textContent=closeUp ? "看整件" : "細看裝裱";
    };
    host.append(detail);
    const toggle=document.createElement("button");
    toggle.textContent="3D 預覽";
    toggle.onclick=async()=>{
      if(viewer){
        viewer.dispose();viewer=null;
        host.querySelector("#stage")?.remove();
        closeUp=false;detail.hidden=true;detail.textContent="細看裝裱";
        toggle.textContent="3D 預覽";return;
      }
      toggle.disabled=true;
      try{
        const {gallery}=await import("../gallery.js?v=lighting121");
        if(!host.isConnected)return;
        const stage=document.createElement("div");
        stage.id="stage";host.prepend(stage);
        const w=work();
        viewer=gallery(stage,[{...w}],()=>{},()=>{},undefined,{...wallTools,resolveSource:sceneMedia(stage,w),mountPreview:true,makeRulers:()=>null,canMove:()=>false});
        viewer.focus(0);
        detail.hidden=false;toggle.textContent="平面預覽";
      }catch(e){
        if(host.isConnected){
          viewer?.dispose();viewer=null;
          host.querySelector("#stage")?.remove();
          $("#edit-note").textContent="無法開啟 3D，已保留平面預覽。";
        }
      }finally{toggle.disabled=false;}
    };
    toggle.className="preview-mode";
    host.append(toggle);
    toggle.click();
  }
  return paint;
}
let libraryDetailOpen=false;
const collection=()=>db.arts.filter(a=>a.libraryState==="collected");
const steps=["作品圖","基本資料","裝裱"];
const cm=m=>Number((m*100).toFixed(3));
function editWork(workId,origin,step=1) {
  if(!access.library){alert('此帳號沒有作品編輯權限。');return;}
  const a=editCopy(db,workId,origin,id());
  aid=a.id;
  a.editStep=step;
  search=filter="";
  tab="編輯庫";
  libraryDetailOpen=true;
  changed();
  render();
  window.scrollTo(0,0);
}
function mediaType(file){
  return file.type.startsWith("video")?"影片":file.type.startsWith("audio")?"語音":file.type==="image/gif"?"動態":"圖片";
}
function library() {
  const archive=tab==="典藏庫";
  const items=db.arts.filter(a=>(a.libraryState==="collected")===archive).reverse();
  const a=items.find(item=>item.id===aid) || items[0];
  aid=a?.id;
  const step=a?.editStep===2 && ready(a)?2:a?.editStep ? 1 : 0;
  const desk=document.createElement("section");
  desk.className="catalog-desk library-desk";
  desk.dataset.detail=String(Boolean(a && libraryDetailOpen));
  app.replaceChildren(desk);
  desk.innerHTML='<div class="catalog-heading"><h1>'+tab+' <small>'+items.length+' 件</small></h1><div class="catalog-actions">'+
    (archive ? btn("refresh-display","核對展出狀態")+btn("create","前往編輯庫") :
    '<label class="catalog-upload">上傳作品<input id="batch" type="file" multiple accept="image/*,video/*,audio/*" aria-label="上傳作品（可多選）"></label>'+
    btn("new","新增文字作品"))+'</div></div>'+
    '<p class="library-guide">'+(archive?"已完成裝裱。加入展廳後，在該展按「公開展覽」或「發布更新」才會公開。":"上傳作品 → 填寫基本資料 → 裝裱 → 完成入藏。編輯中的內容不會公開。")+'</p>'+
    '<div class="catalog-columns"><div class="catalog-sidebar library-browser">'+
    '<div class="catalog-filters"><label>搜尋作品<input id="query" type="search"></label><label>分類<select id="filter"><option value="">全部分類</option>'+
    options(disciplines.filter(name=>items.some(w=>attributes(w).includes(name))),filter)+'</select></label></div>'+
    '<aside id="art-list" aria-label="作品清單"></aside><p id="art-empty" class="catalog-empty" hidden></p></div>'+
    '<div class="catalog-editor" id="form"></div></div>';
  let display;
  const badgeText=id=>display===undefined?"核對中":display?.get(id)?.status || "無法確認";
  function label(node,id){
    node.textContent=badgeText(id);
    node.dataset.display=node.textContent;
  }
  const list=()=>{
    const term=search.trim().toLocaleLowerCase();
    const matches=items.filter(x=>(!filter || attributes(x).includes(filter)) &&
      [x.title,x.artist,discipline(x),x.description].join(" ").toLocaleLowerCase().includes(term));
    artworkList($("#art-list"),matches,aid,i=>{
      aid=i;libraryDetailOpen=true;render();
      $("#art-heading")?.focus({preventScroll:true});
      if(matchMedia("(max-width:700px)").matches)$("#form").scrollIntoView({block:"start",behavior:"instant"});
    },x=>[archive ? x.artist : x.editOf?"修訂中":steps[x.editStep||0],discipline(x)||x.type].filter(Boolean).join(" · "));
    if(archive)Array.from($("#art-list").children).forEach((button,index)=>{
      const badge=document.createElement("span");
      badge.dataset.displayId=matches[index].id;
      label(badge,matches[index].id);
      button.querySelector("strong").after(badge);
      button.setAttribute("aria-description",badge.textContent);
    });
    const empty=$("#art-empty");
    empty.hidden=Boolean(matches.length);
    if(!matches.length) empty.textContent=items.length ? "沒有符合的作品。" : archive?"尚無典藏，請先到編輯庫完成入藏。":"編輯庫目前是空的。上傳作品即可開始。";
  };
  $("#query").value=search;
  $("#query").oninput=e=>{search=e.target.value;list();};
  $("#filter").onchange=e=>{filter=e.target.value;list();};
  list();
  action("create",()=>{tab="編輯庫";search=filter="";libraryDetailOpen=false;render();});
  function add(works) {
    db.arts.push(...works);
    changed();
    if(!desk.isConnected)return;
    aid=works.at(-1).id;
    search=filter="";libraryDetailOpen=true;render();
  }
  const draft=()=>({...defaults,width:0,height:0,id:id(),libraryState:"editing"});
  action("new",()=>add([{...draft(),title:"新文字作品"}]));
  if(!archive)$("#batch").onchange=async e=>{
    const input=e.target, files=Array.from(input.files);
    input.value="";
    if(!files.length)return;
    input.disabled=true;
    try {
      const imported=[];
      for(const file of files)imported.push({...draft(),title:file.name.replace(/\.[^.]+$/,"").trim() || "新作品",src:await fileData(file),type:mediaType(file)});
      add(imported);
    } catch(err){error(err);}
    finally {input.disabled=false;}
  };
  if(!a) {$("#form").hidden=true;return;}
  const form=$("#form");
  form.classList.add(archive?"collected-form":"editing-form");
  form.innerHTML='<div class="library-return">'+btn("back-library","返回作品清單")+'</div>'+
    '<section class="art-overview"><div class="work-title"><div><h2 id="art-heading" tabindex="-1"></h2><p class="catalog-meta" id="art-summary"></p></div>'+
    (archive ? btn("edit-work","回編輯") : "")+'</div><div id="work-body"></div></section>';
  action("back-library",()=>{
    libraryDetailOpen=false;
    desk.dataset.detail="false";
    ($("#art-list [aria-current=true]") || $("#query")).focus();
  });
  function updateHeading() {
    $("#art-heading").textContent=a.title;
    $("#art-heading").title=a.title;
    $("#art-summary").textContent=[a.artist,discipline(a),a.type,a.width&&a.height?cm(a.width)+" × "+cm(a.height)+" 公分":"",a.editOf?"修訂中，原件仍保留在典藏庫":""].filter(Boolean).join(" · ");
  }
  updateHeading();
  const body=$("#work-body");
  if(archive) {
    action("edit-work",()=>editWork(a.id,null));
    body.innerHTML='<div class="collected-preview"></div><p class="catalog-meta" id="mount-summary"></p><div id="library-mount-destination"></div>';
    mountedPreview($(".collected-preview"),a);
    const mounted=resolveMount(a);
    const shows=db.shows.filter(s=>s.ids.includes(a.id));
    const summary=$("#mount-summary");
    function draw(){
      for(const badge of desk.querySelectorAll("[data-display-id]")){
        label(badge,badge.dataset.displayId);
        badge.closest("button").setAttribute("aria-description",badge.textContent);
      }
      const badge=document.createElement("span");label(badge,a.id);
      summary.replaceChildren(mounted.mount||mounted.frame||"原作","　",badge);
      const entry=display?.get(a.id);
      if(!entry)return;
      for(const s of entry.active){
        const link=document.createElement("a");
        link.href=s.id===lobbyId?"../?entry=lobby":"../#"+encodeURIComponent(s.id);link.target="_blank";link.rel="noopener";
        link.textContent=s.title;
        summary.append("　",link);
      }
      for(const [key,text] of [["draft","草稿"],["scheduled","等待開展"],["ended","已結束"]]){
        if(entry[key].length)summary.append("　"+text+" · "+entry[key].map(s=>s.title).join("、"));
      }
    }
    draw();
    displayWatch=watchDisplay(desk,db,result=>{display=result;draw();});
    action("refresh-display",async()=>{display=undefined;draw();await displayWatch.refresh();});
    const mountDestination=$("#library-mount-destination");
    mountDestination.innerHTML='<label>展覽<select id="mount-show"></select></label>'+btn("library-mount","加入展廳");
    const picker=$("#mount-show"), openMount=mountDestination.querySelector("button");
    picker.replaceChildren(...destinations().filter(item=>item.id!==cinemaId || a.type==="影片").map(item=>new Option(item.title,item.id)));
    picker.value=shows.length && !show()?.ids.includes(a.id) ? db.shows.find(s=>s.ids.includes(a.id)).id : show()?.id || lobbyId;
    if(!picker.value)picker.value=lobbyId;
    const destination=()=>picker.value===lobbyId?lobbyDraft():db.shows.find(item=>item.id===picker.value);
    function updateAction(){
      const target=db.shows.find(item=>item.id===picker.value);
      openMount.textContent=picker.value===cinemaId ? (target?.ids.includes(a.id)?"前往片單":"加入片單") : target?.ids.includes(a.id) ? "前往佈展" :
        picker.value===lobbyId ? "掛到大廳" : "加入展廳";
    }
    picker.onchange=updateAction;
    updateAction();
    openMount.onclick=()=>{
      const target=destination();
      try{
        const before=membersFor(target), modified=addToExhibition(target,a,before,null,null,autoRows.has(target.id));
        if(modified){reflowAfter(target,before);changed();}
      }catch(error){alert(error.message);return;}
      sid=target.id;
      openPlacement(a.id);
    };
    return;
  }
  const dimensions=(key,label,max)=>'<label>'+label+'（公分）<input type="number" inputmode="decimal" required min="5" max="'+max+'" step="any" data-cm="'+key+'" value="'+(a[key]?cm(a[key]):"")+'"></label>';
  body.innerHTML='<div class="edit-steps">'+steps.map((label,i)=>'<button data-step="'+i+'" aria-current="'+(i===step)+'">'+(i+1)+' '+label+'</button>').join("")+'</div>'+
    (step===0?'<div id="art-preview"></div>'+(a.type==="文字"?field(a,"description","文字內容",null,"textarea"):"")+
    '<label class="media-source">替換作品媒體<input id="src" type="file" accept="image/*,video/*,audio/*"></label>':
    step===1?'<div class="fields">'+field(a,"title","作品名稱",null,"text",'required pattern=".*\\S.*"')+field(a,"artist","創作者")+
    field(a,"type","作品類型",["圖片","影片","動態","文字","語音"])+dimensions("width","畫心寬度",10000)+dimensions("height","畫心高度",440)+
    '<fieldset class="attributes"><legend>作品屬性（可複選）</legend>'+disciplines.map(name=>
      '<label><input type="checkbox" value="'+name+'" '+(attributes(a).includes(name)?"checked":"")+'>'+name+'</label>').join("")+'</fieldset>'+
    field(a,"description","作品說明／文字內容",null,"textarea")+'</div>'+
    '<details class="catalog-section"><summary>語音與字幕</summary><div class="fields">'+
    '<label>語音導覽<input id="voice" type="file" accept="audio/*"></label><label>WebVTT 字幕<input id="captions" type="file" accept=".vtt"></label>'+
    field(a,"subtitle","字幕說明")+'</div></details>':
    '<div class="finish-mount"><div class="mounted-stage"></div><fieldset id="mount-controls"><legend>裝裱規格</legend></fieldset></div>')+
    '<p id="edit-note" role="status"></p><div class="edit-actions">'+
    (step ? btn("prev","上一步"):"")+btn("advance",step===2?a.editOf?"更新入藏":"完成入藏":"下一步 · "+steps[step+1])+'</div>';
  body.insertAdjacentHTML("afterend",'<details class="catalog-section"><summary>移除草稿</summary>'+btn("delete",a.editOf?"放棄本次修訂":"刪除編輯草稿")+'</details>');
  const flow=document.createElement("div");
  flow.className="edit-flow";
  const stepsBar=body.querySelector(".edit-steps");
  while(stepsBar.nextElementSibling && stepsBar.nextElementSibling.id!=="edit-note")flow.append(stepsBar.nextElementSibling);
  stepsBar.after(flow);
  const removal=body.nextElementSibling;
  if(step===2)flow.querySelector("#mount-controls").after(removal);
  else flow.append(removal);
  const note=$("#edit-note");
  function go(to){
    if(to>step) {
      for(const input of body.querySelectorAll("input,textarea,select"))if(!input.reportValidity())return;
      if(a.type==="文字"?!a.description?.trim():!a.src){note.textContent=a.type==="文字"?"請填寫文字內容。":"請先加入作品檔案。";return;}
      if(to===2 && !ready(a)){
        if(step===0)return go(1);
        note.textContent="請填寫名稱和畫心實際尺寸。";return;
      }
    }
    a.editStep=to;
    search=filter="";changed();render();
    $(".edit-steps").scrollIntoView({block:"nearest"});
  }
  for(const b of body.querySelectorAll("[data-step]"))b.onclick=()=>go(+b.dataset.step);
  action("prev",()=>go(step-1));
  action("advance",async()=>{
    if(step!==2)return go(step+1);
    for(const field of body.querySelectorAll("#mount-controls input:invalid"))if(!field.closest("[hidden]") && !field.reportValidity())return;
    const origin=a.editShow, result=collect(access.layout ? db : {...db,shows:[]},a);
    aid=result.id;search=filter="";libraryDetailOpen=true;tab="典藏庫";
    changed();
    if(access.layout && origin && db.shows.some(s=>s.id===origin && s.ids.includes(aid))){
      sid=origin;openPlacement(aid);
    }else render();
    await flush();
    if(aid===result.id && !dirty && db.arts.some(w=>w.id===aid && w.libraryState==="collected"))
      showSaveStatus("入藏已儲存 · 公開版本未變更");
  });
  bind(body,a,k=>{
    if(k==="title" || k==="artist" || k==="category" || k==="type"){updateHeading();list();}
    if($("#art-preview"))artworkDetail($("#art-preview"),a);
  });
  for(const box of body.querySelectorAll(".attributes input"))box.onchange=()=>{
    a.category=Array.from(body.querySelectorAll(".attributes :checked"),i=>i.value).join("、");
    changed();updateHeading();list();
    $("#filter").innerHTML='<option value="">全部分類</option>'+options(disciplines.filter(name=>items.some(w=>attributes(w).includes(name))),filter);
  };
  for(const el of body.querySelectorAll("[data-cm]"))el.oninput=()=>{
    a[el.dataset.cm]=el.validity.valid ? Number(el.value)/100 : 0;
    changed();updateHeading();
  };
  if(step===0)artworkDetail($("#art-preview"),a);
  if(step===2){
    const stage=$(".mounted-stage");
    const tools=document.createElement("div");tools.className="mount-options";
    stage.after(tools);
    tools.append($("#mount-controls"),removal);
    const paint=mountedPreview(stage,a,true);
    const view={...resolveMount(a)};
    mountEditor($("#mount-controls"),view,(delta,inherited=[])=>{
      Object.assign(a,delta);
      for(const k of inherited)delete a[k];
      changed();paint();
    },(host,apply)=>mountTemplates(host,()=>view,apply,db,changed),{exhibit:a,overrides:()=>a});
  }
  for(const input of body.querySelectorAll('input[type=file]'))input.onchange=async()=>{
    const file=input.files[0],key=input.id;
    if(!file)return;
    body.inert=true;
    try{
      const value=await fileData(file,key==="captions"?"text/vtt":null);
      if(!db.arts.includes(a))throw Error("草稿已變更，請重新選擇檔案。");
      a[key]=value;
      if(key==="src"){a.type=mediaType(file);delete a.tiles;delete a.preview;delete a.source;}
      changed();
      if(body.isConnected)render();
    }catch(e){error(e);}
    finally{body.inert=false;input.value="";}
  };
  action("delete",()=>{
    if(!confirm("移除「"+a.title+"」的編輯草稿？"))return;
    db.arts=db.arts.filter(x=>x.id!==a.id);
    aid=null;libraryDetailOpen=false;changed();render();
  });
}
function num(o, k, l, min, max) {
  return field(
    o,
    k,
    l,
    null,
    "number",
    'step="any" min="' + min + '" max="' + max + '" required',
  );
}
let openReviewShow=null, checkExcursion=null;
function paintCheckReturn() {
  if (!checkExcursion) return;
  if (checkExcursion.id!==sid || checkExcursion.view!==tab) {
    checkExcursion=null;
    return;
  }
  const back=document.createElement("button");
  back.id="back-to-check";back.type="button";back.textContent="返回展前檢查";
  back.onclick=()=>{
    tab="展覽管理";
    openReviewShow=sid;
    render();
    const summary=$(".show-mode button:nth-child(3)");
    summary.focus({preventScroll:true});summary.scrollIntoView({block:"nearest"});
  };
  app.prepend(back);
}
function openPlacement(workId,tool="position") {
  const s=show();
  if(!s)return;
  if(s.id===cinemaId){tab="佈展設定";render();return;}
  if(!s.ids.length)return resolvePublication("works");
  aid=s.ids.includes(workId) ? workId : s.ids[0];
  unmatchedEntry=null;
  deskTool=tool;
  tab="佈展設定";
  Object.assign(inventoryBrowser,{exhibition:s.id,available:false,preferred:null,discipline:"",query:""});
  render();
  $("#layout-inspector").scrollTop=0;
  $(".hanging-desk").scrollIntoView({block:"start"});
}
function resolvePublication(kind,workId) {
  if(kind==="position")return openPlacement(workId);
  if (!show()) return;
  if (kind === "works") {
    if(sid===cinemaId){$('[data-act="layout"]')?.click();return;}
    if (!collection().length) {
      tab="編輯庫";
      libraryDetailOpen=false;
      render();
      $("#batch")?.focus();
      return;
    }
    Object.assign(inventoryBrowser,{exhibition:sid,available:true,preferred:null,discipline:"",query:""});
    deskTool="inventory";
    tab="佈展設定";
    render();
    $("#available-query")?.focus({preventScroll:true});
    $("#desk-panel-inventory")?.scrollIntoView({block:"nearest"});
  } else if (kind === "schedule") {
    if (tab !== "展覽管理") { tab="展覽管理"; render(); }
    $(".show-mode button:nth-child(2)").click();
    const panel=$("#show-info");
    panel.open=true;
    const key=show().start && show().start > new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Taipei"}).format() ? "start" : "end";
    panel.querySelector('[data-key="'+key+'"] input').focus();
  }
}
function lobbyDraft(){
  let item=db.shows.find(s=>s.id===lobbyId);
  if(!item){
    item={id:lobbyId,title:"大廳",description:"",status:"草稿",ids:[],layout:{},start:"",end:"",playlist:[],volume:.5,fade:2};
    db.shows.push(item);
  }
  return item;
}
const destinations=()=>db.shows.some(s=>s.id===lobbyId)?db.shows:[...db.shows,{id:lobbyId,title:"大廳",ids:[]}];
const wallTitle=name=>wallCaption(wallByName.get(name));
let lobbyWall="";
function manage() {
  if(!db.shows.length)sid=lobbyDraft().id;
  const s = show();
  const cinema=s?.id===cinemaId;
  const selectable=collection().filter(a=>!cinema || a.type==="影片");
  app.innerHTML = '<section class="catalog-desk manage-desk"><div class="catalog-heading"><h1>展覽管理</h1>' +
    btn("new","＋ 建立展覽") + '</div><div class="catalog-columns"><div class="catalog-sidebar" id="show-browser">' +
    '<button id="switch-show" aria-controls="show-list" aria-expanded="false">切換展覽</button><h2>展覽清單</h2>' +
    '<aside id="show-list" aria-label="展覽清單"></aside></div><div id="form" class="catalog-editor"></div></div></section>';
  const selectShow = (next) => {
    if (next === sid) {
      $("#show-browser").classList.remove("is-open");
      $("#switch-show").setAttribute("aria-expanded", "false");
      if(matchMedia("(max-width:700px)").matches)$("#switch-show").focus();
      return;
    }
    if(next===lobbyId)lobbyDraft();
    sid = next;
    render();
    $("#show-title")?.focus({preventScroll:true});
  };
  function listShows() {
    const covers = new Map(db.arts.map(a => [a.id, a]));
    const catalogue=destinations();
    const cards = catalogue.map(ex => {
      const first = ex.ids.map(i => covers.get(i)).find(a => a?.src);
      return { ...first, id:ex.id, title:ex.title, description:first?.description || (ex.id===lobbyId?"廳":"展") };
    });
    artworkList($("#show-list"), cards, sid, selectShow);
    $("#show-list").querySelectorAll("small").forEach((label,i) => {
      const ex = catalogue[i];
      label.dataset.publicationShow = ex.id;
      label.textContent = showCounts(ex);
    });
    publications.changed();
  }
  listShows();
  $("#switch-show").onclick = e => {
    const open = $("#show-browser").classList.toggle("is-open");
    e.currentTarget.setAttribute("aria-expanded", String(open));
  };
  action("new", () => {
    sid = id();
    db.shows.push({id:sid, title:"新展覽", description:"", status:"草稿", start:"", end:"",
      ids:[], layout:{}, playlist:[], volume:.5, fade:2});
    changed();
    render();
    $(".show-mode button:nth-child(2)").click();
    const input = $('#show-info [data-key="title"] input');
    input.select();
  });
  if (!s) {
    $("#show-browser").hidden=true;
    $("#form").innerHTML = '<p class="catalog-empty">尚無展覽。點「建立展覽」開始選作品。</p>';
    return;
  }
  $("#form").innerHTML = '<section class="show-overview"><h2 id="show-title" tabindex="-1"></h2>' +
    '<p class="catalog-meta"><span id="show-dates"></span> · <span id="show-count"></span></p>' +
    '<div class="catalog-actions">'+btn("layout","進入佈展")+btn("preview","參觀預覽") +
    '</div>' +
    '<div id="publication-host"></div><p class="catalog-meta">公開後會顯示在大廳導覽牌。隱藏會撤下公開內容，保留作品及佈展設定。</p><section id="show-roster" aria-label="本展作品"></section></section>' +
    '<details class="catalog-section" id="show-check"><summary>佈展檢查（選用） <small id="check-count"></small></summary>'+
    '<p id="check-progress"></p><ul id="check-list"></ul></details>'+
    '<details class="catalog-section" id="show-info"><summary>展覽資料與檔期</summary><div class="fields">' +
    field(s,"title","展覽名稱",null,"text","required")+field(s,"description","策展說明",null,"textarea")+
    field(s,"start","開展日",null,"date")+field(s,"end","結束日",null,"date")+'</div></details>'+
    '<details class="catalog-section" id="show-members"><summary>從典藏庫選件 <small id="member-count"></small></summary>' +
    (selectable.length>8 ? '<label>搜尋典藏庫<input id="member-query" type="search"></label>' : '') +
    '<div id="members" class="catalog-members"></div><p id="members-empty" hidden>沒有符合的作品。</p></details>'+
    '<details class="catalog-section" id="show-music"><summary>背景音樂</summary><div class="fields">'+
    num(s,"volume","音量（0–1）",0,1)+num(s,"fade","淡入淡出秒數",0,30)+
    '<label>依序加入曲目<input type="file" id="tracks" multiple accept="audio/*"></label></div><ol id="tracksList"></ol></details>'+
    '<details class="catalog-section"><summary>其他展務</summary><div class="catalog-actions">'+btn("copy","複製展覽")+
    btn("end","封存草稿")+'</div></details>';
  if(cinema){
    $('[data-act="layout"]').textContent="從典藏庫選片";
    $('#show-info [data-key="title"] input').readOnly=true;
    $("#show-members summary").firstChild.textContent="典藏影片 ";
    $("#show-roster").setAttribute("aria-label","影音館片單");
    $("#show-music").hidden=true;
    $('[data-act="copy"]').closest("details").hidden=true;
    $("#publication-host").nextElementSibling.textContent="勾選影片加入片單。取消勾選只移出影音館。";
  }
  if(s.id===lobbyId){
    $("#show-music summary").textContent="大廳音樂";
    $('#show-music [data-key="fade"]').remove();
    $('#show-music [data-key="volume"]').firstChild.textContent="音檔音量（0–1）";
    $("#show-music summary").insertAdjacentHTML("afterend",'<p class="catalog-meta">內建 6 首選曲。上傳的音檔會接在清單後方，公開前可修改曲名。</p>');
    $('#show-info [data-key="title"] input').readOnly=true;
    $('[data-act="copy"]').hidden=true;
    $("#publication-host").nextElementSibling.textContent="公開後作品直接掛在大廳，導覽牌不會多一個大廳入口。";
  }
  const heading=$(".manage-desk .catalog-heading");
  const switcher=document.createElement("select");
  switcher.id="show-select";switcher.setAttribute("aria-label","切換展覽");
  switcher.replaceChildren(...destinations().map(o=>new Option(o.title,o.id)));
  switcher.value=s.id;switcher.onchange=()=>selectShow(switcher.value);
  heading.querySelector("h1").after(switcher);
  heading.append($("#publication-host"));
  const roster=$("#show-roster");
  const overview=$(".show-overview");
  const info=overview.querySelector(".catalog-actions").nextElementSibling;
  info.remove();
  const host=$("#form");
  const options=document.createElement("div");
  options.className="show-options";
  const bar=document.createElement("div");
  bar.className="show-mode";
  const sections=[["作品",roster],["資料與檔期",$("#show-info")],["佈展檢查",$("#show-check")],["展務",options]];
  if(cinema){
    sections[0][0]="片單";
    sections[1][0]="檔期";
    sections[2][0]="檢查";
    sections[3][0]="典藏影片";
  }
  options.append(info,...Array.from(host.querySelectorAll(":scope > details")).filter(el=>!["show-info","show-check"].includes(el.id)));
  if(s.id===lobbyId){
    bar.classList.add("with-music");
    sections[1][0]="資料";
    sections[2][0]="檢查";
    sections.push(["音樂",options.querySelector("#show-music")]);
  }
  host.append(bar,...sections.map(([,el])=>el));
  function showSection(index){
    if(cinema && index===3)$("#show-members").open=true;
    sections.forEach(([,el],i)=>{
      el.hidden=i!==index;
      if(el.tagName==="DETAILS")el.open=i===index;
      if(i===index)el.scrollTop=0;
      bar.children[i].setAttribute("aria-pressed",String(index===i));
    });
  }
  for(const [i,[label,el]] of sections.entries()){
    const button=document.createElement("button");button.textContent=label;
    button.onclick=()=>showSection(i);bar.append(button);
    if(el.tagName==="DETAILS")el.addEventListener("toggle",()=>{if(el.open && el.hidden)showSection(i);});
  }
  showSection(openReviewShow===s.id?2:0);
  const checkPanel=$("#show-check");
  checkPanel.open=openReviewShow===s.id;
  checkPanel.ontoggle=()=>{
    if(checkPanel.isConnected)openReviewShow=checkPanel.open ? s.id : null;
  };
  function openIssue(issue) {
    if(issue.kind==="schedule" || issue.kind==="members") {
      const panel=$(issue.kind==="schedule"?"#show-info":"#show-members");
      showSection(issue.kind==="schedule"?1:3);
      panel.open=true;
      const date=issue.field==="end" ? "end" : "start";
      const target=panel.querySelector(issue.kind==="schedule" ? '[data-key="'+date+'"] input' : 'input,button') || panel.querySelector("summary");
      target.focus({preventScroll:true});target.scrollIntoView({block:"nearest"});
      return;
    }
    if (!issue.workId) return;
    aid=issue.workId;
    if(issue.kind==="art") {
      editWork(aid,s,issue.field==="src"?0:1);
    } else {
      tab="佈展設定";
      deskTool="position";
    }
    openReviewShow=s.id;
    checkExcursion={id:s.id,view:tab};
    render();
    if(issue.kind==="art") {
      const target=issue.field==="src" ? $("#src") :
        issue.field==="width" || issue.field==="height" ? $('[data-cm="'+issue.field+'"]') : $("#art-heading");
      const section=target.closest("details");
      if(section)section.open=true;
      target.focus({preventScroll:true});target.scrollIntoView({block:"nearest"});
    }
  }
  function updateCheck() {
    const {works,reviewed,issues}=exhibitionCheck(db,s);
    $("#check-count").textContent=issues.length ? issues.length+" 項提醒" : "檢查完成";
    $("#check-progress").textContent=cinema?"已檢查 "+reviewed+" / "+works+" 部影片":"已確認掛位 "+reviewed+" / "+works+" 件";
    const defaultAction={schedule:"調整檔期",members:cinema?"選擇影片":"選擇作品",art:"編輯作品",position:"調整掛點",review:"確認掛位"};
    const rows=issues.map(issue=>{
      const item=document.createElement("li"), text=document.createElement("span"), button=document.createElement("button");
      text.textContent=issue.text;
      button.type="button";button.dataset.checkKind=issue.kind;
      if(issue.workId)button.dataset.checkWork=issue.workId;
      button.textContent=issue.label || defaultAction[issue.kind];
      button.onclick=()=>openIssue(issue);
      item.append(text,button);return item;
    });
    $("#check-list").replaceChildren(...rows);
  }
  function refreshRoster() {
    const previous=membersFor(s);
    showRoster($("#show-roster"),s,previous,{
      open:openPlacement,edit:workId=>editWork(workId,s),add:()=>resolvePublication("works"),
      play:work=>previewShow(s,work).catch(error),
      rename:(workId,name)=>{
        const placement=s.layout[workId]??={};
        if(db.arts.find(a=>a.id===workId)?.title===name)delete placement.title;
        else placement.title=name;
        changed();updateOverview();listShows();
      },
      limitMB:filmLimitMB(access.drive),
      upload:cinema && access.library ? async files=>{
        const imported=[];
        for(const file of files)imported.push(await importFilm(file,defaults,fileData,filmLimitMB(access.drive)));
        if(!db.shows.includes(s) || show()!==s || !roster.isConnected)throw Error("展覽已切換，請重新選取影片。");
        for(const film of imported){db.arts.push(film);addFilm(s,film);}
        changed();render();
      } : null,
      refresh:()=>{
        reflowAfter(s,previous);changed();
        const selected=new Set(s.ids);
        for(const el of $("#members").querySelectorAll("input"))el.checked=selected.has(el.value);
        updateOverview();
        listShows();
        refreshRoster();
      }
    });
  }
  refreshRoster();
  function updateOverview() {
    updateCheck();
    switcher.selectedOptions[0].textContent=s.title;
    $("#show-title").textContent = s.title;
    $("#show-dates").textContent = s.start && s.end ? s.start+" 至 "+s.end :
      s.start ? s.start+" 起" : s.end ? "至 "+s.end : "常設展";
    $("#show-count").textContent = showCounts(s);
    $("#member-count").textContent = "已選 "+s.ids.length+(cinema?" 部影片":" 件");
    const empty = !hasExhibitionContent(s);
    $('[data-act="preview"]').disabled = !cinema && empty;
  }
  updateOverview();
  $("#show-members").open = false;
  bind($("#form"),s,k=>{
    if (["title","start","end"].includes(k)) updateOverview();
    if (k === "title") listShows();
  });
  // Some mobile date pickers commit with change alone, including clearing a date.
  for(const date of $("#show-info").querySelectorAll('input[type="date"]')) {
    date.addEventListener("change",()=>{
      const key=date.closest("[data-key]").dataset.key;
      if(date.validity.valid && s[key]!==date.value) {
        s[key]=date.value;
        changed();
        updateOverview();
      }
    });
  }
  for (const a of selectable) {
    const label=document.createElement("label"), choice=document.createElement("input");
    choice.type="checkbox"; choice.value=a.id; choice.checked=s.ids.includes(a.id);
    choice.setAttribute("aria-label",a.title);
    const caption=document.createElement("span"), title=document.createElement("strong"), meta=document.createElement("small");
    title.textContent=a.title;meta.textContent=[a.artist,discipline(a)].filter(Boolean).join(" · ");
    caption.append(title,meta);
    label.append(choice,caption);
    $("#members").append(label);
    choice.onchange=()=>{
      const previous=membersFor(s);
      if(choice.checked){try {addToExhibition(s,a,previous,null,null,autoRows.has(s.id));}catch(error){choice.checked=false;alert(error.message);return;}}
      else s.ids=s.ids.filter(i=>i!==a.id);
      reflowAfter(s,previous);
      changed();
      updateOverview();
      refreshRoster();
      listShows();
    };
  }
  const memberQuery=$("#member-query");
  if(memberQuery)memberQuery.oninput=()=>{
    const term=memberQuery.value.trim().toLocaleLowerCase();
    let visible=0;
    $("#members").querySelectorAll("label").forEach(label=>{
      label.hidden=!label.textContent.toLocaleLowerCase().includes(term);
      if(!label.hidden)visible++;
    });
    $("#members-empty").hidden=visible>0;
  };
  if (!selectable.length) {
    $("#members").innerHTML=btn("to-library","前往編輯庫");
    action("to-library",()=>{libraryDetailOpen=false;tab="編輯庫";render();});
  }
  action("layout",()=>cinema?showSection(3):openPlacement(aid));
  action("preview",()=>previewShow(s));
  action("copy",()=>{
    const clone=structuredClone(s);
    clone.id=sid=id(); clone.title+=" 副本"; clone.status="草稿";
    db.shows.push(clone);
    changed();render();
    $(".show-mode button:nth-child(2)").click();
    $('#show-info [data-key="title"] input').select();
  });
  function listTracks() {
    const list=$("#tracksList");
    list.replaceChildren();
    s.playlist.forEach((v,i)=>{
      const item=document.createElement("li"), remove=document.createElement("button");
      const title=v.startsWith("media/") ? v.split("/").pop() : "匯入音軌 "+(i+1);
      if(s.id===lobbyId){
        const name=document.createElement("input");
        name.value=s.playlistTitles?.[i] || "";
        name.placeholder="大廳音軌 "+(i+1);
        name.setAttribute("aria-label","音檔 "+(i+1)+" 的公開曲名");
        name.oninput=()=>{
          s.playlistTitles ??= s.playlist.map(()=>"");
          s.playlistTitles[i]=name.value;
          changed();
        };
        item.append(name);
      }else item.append(title);
      remove.textContent="移除"; remove.setAttribute("aria-label","移除第 "+(i+1)+" 首");
      remove.onclick=()=>{
        s.playlist.splice(i,1);
        s.playlistTitles?.splice(i,1);
        if(!s.playlist.length)delete s.playlistTitles;
        changed();listTracks();updateOverview();
      };
      item.append(" ",remove);list.append(item);
    });
  }
  listTracks();
  $("#tracks").onchange=async e=>{
    const input=e.currentTarget, files=Array.from(input.files);
    input.disabled=true;
    try {
      const tracks=[];
      for(const file of files){
        if(!file.size || !file.type.startsWith("audio/"))throw Error("請選擇有效的音檔。");
        tracks.push(await fileData(file));
      }
      if(s.id===lobbyId && tracks.length){
        s.playlistTitles=s.playlist.map((_,i)=>s.playlistTitles?.[i] || "");
        s.playlistTitles.push(...files.map(file=>file.name.replace(/\.[^.]+$/,"").trim()));
      }
      s.playlist.push(...tracks);
      if(tracks.length)changed();
      if(input.isConnected){listTracks();updateOverview();}
    } catch(err){error(err);}
    finally {input.value="";input.disabled=false;}
  };
  action("end", () => {
    const privateOnly=app.querySelector('[data-act="end"]').textContent==="封存展覽";
    const question=privateOnly ? "封存展覽草稿《"+s.title+"》？" : "從正式站撤下《"+s.title+"》並保留私人展覽紀錄？";
    if(confirm(question)) return publications.submit("end");
  });
}
let previewGeneration=0;
async function previewShow(s,work,upper=false) {
    const dialog = document.querySelector("#preview"),
      frame = dialog.querySelector("iframe");
    if(dialog.open)return;
    const generation=++previewGeneration;
    $("#previewTitle").textContent="正在準備預覽…";
    frame.hidden=true;
    dialog.showModal();
    viewer?.setPaused(true);
    let data;
    try{
      data=await resolveMedia(exhibition(db,s));
    }catch(e){
      if(!dialog.open || generation!==previewGeneration)return;
      dialog.close();
      throw e;
    }
    if(!dialog.open || generation!==previewGeneration)return;
    data.start = data.end = "";
    const send = (e) => {
      if (
        e.origin === location.origin &&
        e.source === frame.contentWindow &&
        e.data === "galleryPreviewReady"
      ) {
        frame.contentWindow.postMessage(
          { galleryPreview: [data], work:work?.id },
          location.origin,
        );
        window.removeEventListener("message", send);
      }
    };
    window.addEventListener("message", send);
    dialog.addEventListener(
      "close",
      () => window.removeEventListener("message", send),
      { once: true },
    );
    $("#previewTitle").textContent=work ? s.title+" ／ "+work.title : s.title;
    frame.hidden=false;
    frame.src = "../?studio-preview"+(upper?"&view=upper":"");
  }
const deskTools={inventory:"作品清單",position:"位置",mount:"裝裱",light:"燈光"};
const requestedTool=new URLSearchParams(location.search).get("panel");
let deskTool=requestedTool==="available" ? "inventory" : Object.hasOwn(deskTools,requestedTool) ? requestedTool : "position";
let openAvailableOnEntry = requestedTool === "available";
const inventoryBrowser = { exhibition: null, available: false, preferred: null, query: "" };
let lastDeskSelection;
const lightFields=["lx","ly","lz","power","kelvin","angle"];
let rulerPreference=null;
matchMedia("(orientation:landscape) and (max-height:550px)").addEventListener("change",event=>{
  if(event.matches && tab==="佈展設定")requestAnimationFrame(()=>$("#wall-preview")?.scrollIntoView({block:"start"}));
});
function showDeskRulers() {
  const button=$("#ruler-toggle"), readout=$(".wall-readout");
  if(!button || !readout)return;
  const visible=rulerPreference ?? (deskTool==="position" && !(sid===lobbyId && matchMedia("(max-width:740px)").matches));
  $(".hanging-desk").dataset.rulers=visible ? "on" : "off";
  readout.hidden=!visible;
  const details=readout.closest("details");
  if(details)details.hidden=!visible;
  button.textContent=visible ? "隱藏尺標" : "顯示尺標";
  button.setAttribute("aria-pressed",String(visible));
}

function membersFor(s) {
  const library=new Map(db.arts.map(art=>[art.id,art]));
  return s.ids.map(id=>{
    const work=resolveMount({...library.get(id),...s.layout?.[id]});
    if(s.spaces?.[work.room])work.space=s.spaces[work.room];
    return work;
  });
}
// Reflow is opt-in per exhibition for the current editing session. Never run it
// on load, on publication, or in response to a camera gesture.
const autoRows=new Set(),rowLevels=new Map();
const rowKey=(s,a)=>JSON.stringify([s.id,a.room,a.wall]);
const rowLevel=(s,a)=>rowLevels.get(rowKey(s,a))??1.55;
let undoRow;
function applyRow(s,works,anchor,mode,level=rowLevel(s,anchor)){
  const moves=arrangeWall(works,anchor,s.id===lobbyId,mode,level);
  const before=[];
  for(const {id,x,y} of moves){
    const a=works.find(w=>w.id===id);
    if(Math.abs(x-a.x)<.000005 && Math.abs(y-a.y)<.000005)continue;
    const original=s.layout[id];
    before.push({id,existing:!!original,fields:["x","y","reviewed"].map(key=>[key,original?.[key]])});
    Object.assign(s.layout[id]??={},{x,y,reviewed:false});
  }
  return before;
}
function reflowAfter(s,before){
  if(!autoRows.has(s.id))return;
  const now=membersFor(s),affected=new Map();
  for(const [list,other] of [[now,before],[before,now]]){
    for(const a of list)if(!other.some(b=>a.id===b.id && a.room===b.room && a.wall===b.wall))
      affected.set(JSON.stringify([a.room,a.wall]),a);
  }
  for(const a of affected.values()){
    try{applyRow(s,now,a);}
    catch(e){alert("已保留掛位，無法自動排列。"+e.message);}
  }
}
function layout(keepScene=false) {
  if(!db.shows.length)sid=lobbyDraft().id;
  let s = show();
  if(s?.id===cinemaId){
    const route=new URL(location.href);
    route.searchParams.set("layout",sid);
    for(const key of ["view","work","panel"])route.searchParams.delete(key);
    history.replaceState(null,"",route);
    manage();
    return;
  }
  if (!s) {
    app.innerHTML = "<h1>佈展設定</h1><p>請先建立展覽，再從典藏庫選件。</p>" + btn("manage", "前往展覽管理");
    action("manage", () => { tab = "展覽管理"; render(); });
    return;
  }
  const isLobby=s.id===lobbyId;
  const sizeFor=items=>{
    const w=isLobby && wallByName.get(items[0]?.room);
    return w?{width:w.width/2,depth:w.width/2,height:w.top,theme:"lobby",bottom:w.bottom}:roomSize(items);
  };
  let works = membersFor(s);
  if (inventoryBrowser.exhibition !== sid) {
    inventoryBrowser.exhibition = sid;
    inventoryBrowser.query = "";inventoryBrowser.discipline="";
    inventoryBrowser.available = openAvailableOnEntry || !works.length || Boolean(inventoryBrowser.preferred && !s.ids.includes(inventoryBrowser.preferred));
    openAvailableOnEntry = false;
  }
  const needsSelection=unmatchedEntry===s.id && !aid;
  if (!needsSelection && !(isLobby && !aid && lobbyWall) && !works.some((a) => a.id === aid)) aid = works[0]?.id;
  const route=new URL(location.href);
  route.searchParams.set("layout",sid);
  route.searchParams.delete("view");
  if(aid) {
    lastDeskSelection = {show:sid, work:aid};
    const original=Object.entries(s.publicWorkIds || {}).find(([,id])=>id===aid);
    route.searchParams.set("work",original?.[0] || aid);
  } else if(!needsSelection) route.searchParams.delete("work");
  if(route.href!==location.href)history.replaceState(null,"",route);
  let a = works.find((work) => work.id === aid);
  if(isLobby)lobbyWall=a?.room || lobbyWall || defaultRoom(s,works);
  if(!a)deskTool="inventory";
  const inspectorBefore=$("#layout-inspector"), activeBefore=document.activeElement;
  const advancedBefore=keepScene ? Array.from(inspectorBefore.querySelectorAll("[data-desk-advanced][open]"),el=>el.dataset.deskAdvanced) : [];
  const priorFocus=keepScene && inspectorBefore.contains(activeBefore) ? activeBefore : null;
  const toolButtons=Object.entries(deskTools).map(([key,label])=>
    '<button type="button" role="tab" id="'+(key==="mount"?"jump-mount":"desk-tab-"+key)+'" data-desk-tool="'+key+'" aria-controls="desk-panel-'+key+'">'+label+'</button>').join("");
  if(!keepScene) app.innerHTML =
    '<div class="desk-heading"><label>展覽<select id="ex"></select></label></div><div id="publication-host"></div>'+
    '<div class="hanging-desk"><section id="wall-preview" aria-label="即時展牆預覽"><div class="surface-tools">'+
    '<div class="desk-view-modes" role="group" aria-label="展牆視圖">'+btn("3D","3D 實景")+btn("2D","2D 展牆")+'</div>'+
    (mode==="3D" && a ? '<button id="ruler-toggle" aria-pressed="true">隱藏尺標</button>' : '')+
    (!isLobby?btn("space","空間設計"):"")+btn("preview","參觀預覽")+'</div><div id="surface"></div>'+
    '<div class="desk-gesture"></div>'+
    '</section>'+
    '<div class="desk-sidebar"><div class="desk-work-picker"><label for="sel">本展作品</label><select id="sel"></select><button id="desk-edit">編輯作品</button><button id="add-art">＋ 加作品</button></div>'+
    '<div class="desk-tool-tabs" role="tablist" aria-label="佈展工具">'+toolButtons+'</div>'+
    '<div id="layout-inspector" role="region" aria-label="佈展工具內容" tabindex="-1"><section id="desk-panel-inventory" class="inventory" role="tabpanel" aria-labelledby="desk-tab-inventory" data-desk-panel="inventory">'+
    inventoryMarkup+'</section><div id="form"></div></div></div></div>';
  const wallNames=isLobby?[]:["展牆 A","展牆 B","展牆 C","展牆 D"];
  function changeWall(name){
    if(name===lobbyWall)return;
    lobbyWall=name;aid=works.find(w=>w.room===name)?.id;
    unmatchedEntry=null;
    if(!aid){deskTool="inventory";inventoryBrowser.available=true;}
    render();
  }
  if(isLobby){
    $(".hanging-desk").classList.add("lobby-desk");
    let bar=$(".lobby-wall-info");
    if(!bar){
      bar=document.createElement("div");bar.className="lobby-wall-info";
      $("#surface").before(bar);
      bar.innerHTML='<div class="desk-floors" role="group" aria-label="樓層"><button type="button">一樓</button><button type="button">二樓</button></div><label for="lobby-wall" class="sr-only">查看牆面</label><select id="lobby-wall"></select><small></small><strong role="status"></strong>';
    }
    const selector=$("#lobby-wall");
    const upstairs=Boolean(wallByName.get(lobbyWall)?.floor);
    const floorRooms=upper=>roomChoices(s,works).filter(name=>Boolean(wallByName.get(name)?.floor)===upper);
    bar.querySelectorAll(".desk-floors button").forEach((button,i)=>{
      button.setAttribute("aria-pressed",String(Boolean(i)===upstairs));
      button.onclick=()=>{
        if(Boolean(i)===upstairs)return;
        const choices=floorRooms(Boolean(i));
        changeWall(choices.find(name=>works.some(a=>a.room===name)) || (i?"二樓・端景牆":choices[0]));
      };
    });
    selector.replaceChildren(...floorRooms(upstairs).map(name=>new Option(wallTitle(name).replace(/^二樓・/,"")+" · "+works.filter(w=>w.room===name).length+" 件",name)));
    selector.value=lobbyWall;
    selector.onchange=()=>changeWall(selector.value);
    const physical=wallByName.get(lobbyWall);
    bar.querySelector("small").textContent="離地 "+Math.round(physical.bottom*100)+"–"+Math.round(physical.top*100)+" cm"+(physical.bottom===.16?" · 可掛至座椅後方":"");
    bar.querySelector("strong").textContent=lobbyIssues(works.filter(w=>w.room===lobbyWall))[0]?.text || "";
  }
  function addWork(chosen,room) {
    const work = collection().find(item => item.id === chosen);
    try {
      const anchor=a ?? (needsSelection && inventoryBrowser.preferred===chosen ? works[0] : null);
      if(!work)return;
      const existing=s.ids.includes(chosen);
      const modified=existing ? moveToRoom(s,works,chosen,room) : addToExhibition(s,work,works,anchor,room,autoRows.has(s.id));
      if(modified){reflowAfter(s,works);changed();}
      deskTool="position";
    }catch(error){alert(error.message);return;}
    if(needsSelection && chosen===inventoryBrowser.preferred)
      deskTool=["mount","light","position"].includes(requestedTool) ? requestedTool : "mount";
    aid = chosen;
    unmatchedEntry = null;
    Object.assign(inventoryBrowser, { available: false, preferred: null, query: "" });
    render();
    if(deskTool!=="inventory")return;
    const row = $('#wall-list button[aria-current="true"]');
    row?.focus({preventScroll:true});
    row?.scrollIntoView({block:"nearest",inline:"nearest"});
  }
  let inventoryBound = false;
  function writePanelRoute() {
    const route = new URL(location.href);
    route.searchParams.set("panel", deskTool === "inventory" && inventoryBrowser.available ? "available" : deskTool);
    if (route.href !== location.href) history.replaceState(null, "", route);
  }
  function activateTool(key,resetScroll=false) {
    deskTool=key;
    $(".hanging-desk").dataset.tool=key;
    const allowMove=key==="position" || key==="inventory";
    if(!allowMove)viewer?.cancelTransfer?.();
    const gestures=$(".desk-gesture");
    gestures.textContent=mode==="3D"
      ? "拖空牆轉身"+(a ? (allowMove?"　拖作品可跨牆":"　點作品選取"):"")+"　"+(matchMedia("(pointer:coarse)").matches?"雙指":"滾輪")+"拉近拉遠"
      : (allowMove && a?"拖作品調整掛位　":"")+"切回 3D 可轉身";
    gestures.hidden=!a&&!isLobby;
    $("#layout-inspector").dataset.tool=key;
    $("#layout-inspector").dataset.work=aid || "";
    for(const el of app.querySelectorAll("[data-desk-tool]")) {
      const current=el.dataset.deskTool===key;
      el.setAttribute("aria-selected",String(current));
      el.tabIndex=current ? 0 : -1;
      el.disabled=!a && el.dataset.deskTool!=="inventory";
    }
    for(const el of app.querySelectorAll("[data-desk-panel]"))el.hidden=el.dataset.deskPanel!==key;
    if(key==="inventory" && !inventoryBound) {
      bindInventory($("#desk-panel-inventory"), collection(), s, inventoryBrowser, addWork, writePanelRoute,
        {works,rooms:roomChoices(s,works),room:isLobby?lobbyWall:a?.room || defaultRoom(s,works),wallNames,caption:isLobby?wallTitle:null,onWall:isLobby?changeWall:null});
      inventoryBound = true;
    }
    writePanelRoute();
    showDeskRulers();
    if(resetScroll)$("#layout-inspector").scrollTop=0;
  }
  const controls=[...app.querySelectorAll("[data-desk-tool]")];
  for(const button of controls) {
    button.onclick=()=>activateTool(button.dataset.deskTool,true);
    button.onkeydown=e=>{
      const available=controls.filter(el=>!el.disabled),i=available.indexOf(button);
      const next={ArrowLeft:available[(i+available.length-1)%available.length],ArrowRight:available[(i+1)%available.length],Home:available[0],End:available.at(-1)}[e.key];
      if(!next)return;
      e.preventDefault();e.stopPropagation();
      next.focus({preventScroll:true});next.click();
    };
  }
  activateTool(deskTool);
  paintSaveStatus();
  function picker(el, items, current, fn) {
    el.replaceChildren(...items.map((x) => new Option(x.title, x.id)));
    el.value = current;
    el.onchange = () => fn(el.value);
  }
  picker($("#ex"), destinations(), sid, (v) => {
    if(v===lobbyId){aid=lobbyDraft().ids[0];lobbyWall="";unmatchedEntry=null;}
    openAvailableOnEntry=deskTool==="inventory" && inventoryBrowser.available;
    inventoryBrowser.preferred=null;
    sid = v;
    render();
  });
  function selectWork(chosen) {
    unmatchedEntry=null;
    const next=works.find(w=>w.id===chosen);
    aid=chosen;
    if(viewer && next && next.room===a?.room) {
      viewer.focus((isLobby?works:works.filter(w=>w.room===next.room)).indexOf(next));
      layout(true);
    } else render();
  }
  picker($("#sel"), works, aid, selectWork);
  $("#add-art").onclick=()=>resolvePublication("works");
  $("#desk-edit").disabled=!a;
  $("#desk-edit").onclick=()=>editWork(a.id,s);
  if(needsSelection || (isLobby && !a)) {
    const placeholder=new Option(needsSelection?"請選擇作品":"此牆尚無作品","",false,true);
    placeholder.disabled=true;
    $("#sel").prepend(placeholder);
    $("#sel").value="";
  }
  const reviewed=works.filter(w=>w.reviewed).length;
  $("#wall-progress").textContent="掛位已確認 "+reviewed+" / "+works.length;
  artworkList($("#wall-list"),works,aid,chosen=>{
    activateTool("position",true);
    selectWork(chosen);
    $("#desk-tab-position")?.focus({preventScroll:true});
  },w=>[w.room,wallNames[w.wall],w.groupId?"連屏":"",w.reviewed?"掛位已確認":"待確認"].filter(Boolean).join(" · "));
  if(!isLobby){
    $('[data-act="space"]').disabled=!a;
    action("space",async()=>{
      const {editSpace}=await import("./design-editor.js?v=studio112");
      if(show()===s && a)editSpace(s,works.filter(w=>w.room===a.room),a,()=>{changed();render();});
    });
  }
  action("preview",()=>previewShow(s,a,isLobby && wallByName.get(lobbyWall)?.floor));
  $('[data-act="preview"]').disabled = !works.length;
  for(const m of ["2D","3D"])app.querySelector('[data-act="'+m+'"]').setAttribute("aria-current",String(m===mode));
  for (let m of ["2D", "3D"])
    action(m, () => {
      if(mode===m)return;
      mode = m;
      render();
    });
  $("#sel").disabled=!works.length;
  $("#wall-preview .display-size")?.remove();
  if (!a) {
    const waiting=needsSelection && collection().find(item=>item.id===inventoryBrowser.preferred);
    if(waiting) {
      const intro=document.createElement("div"), title=document.createElement("strong");
      intro.className="pending-placement";
      title.textContent=waiting.title;
      const action=document.createElement("button");
      action.type="button";
      action.className="action";
      action.textContent="加入本展並編輯";
      action.onclick=()=>addWork(waiting.id,$("#inventory-room").value);
      intro.append(title,"作品已在典藏庫，尚未加入這個展覽。",action);
      $("#surface").replaceChildren(intro);
      return;
    }
    if(isLobby && !needsSelection){
      const surface=$("#surface"), w=wallByName.get(lobbyWall);
      if(mode==="3D"){
        surface.innerHTML='<div id="stage"><span class="stage-loading">正在開啟大廳…</span></div>';
        const t=token;
        import("./lobby-editor.js?v=lighting121").then(({gallery})=>{
          if(t===token)viewer=gallery($("#stage"),[],null,null,null,{room:lobbyWall});
        }).catch(e=>{if(t===token){error(e);mode="2D";render();}});
      }else{
        surface.innerHTML='<p>從典藏庫加入作品</p><div class="wall lobby-empty"></div>';
        $(".wall").style.aspectRatio=w.width+"/"+w.top;
        $(".wall").style.setProperty("--wall-ratio",w.width/w.top);
      }
      return;
    }
    $("#surface").textContent = works.length ? "這件公開作品無法對應目前的草稿，請從清單選擇要編輯的作品。" : "從作品清單的「典藏庫」選擇第一件作品。";
    return;
  }
  room = a.room;
  wall = a.wall;
  let nearby = works.filter((o) => o.room === room),
    same = nearby.filter((o) => o.wall === wall);
  const visibleWorks=isLobby?works:nearby;
  function patch(i, obj) {
    Object.assign((s.layout[i] ??= {}),{reviewed:false},obj);
    const index=works.findIndex(w=>w.id===i), work=works[index];
    const reviewed=Boolean(obj.reviewed);
    if(work && Boolean(work.reviewed)!==reviewed) {
      work.reviewed=reviewed;
      $("#wall-progress").textContent="掛位已確認 "+works.filter(w=>w.reviewed).length+" / "+works.length;
      const meta=$("#wall-list").children[index]?.querySelector("small");
      if(meta)meta.textContent=meta.textContent.replace(reviewed?"待確認":"掛位已確認",reviewed?"掛位已確認":"待確認");
      const review=app.querySelector('[data-act="review"]');
      if(work.id===aid && review)review.textContent=reviewed?"重新標記待確認":"確認此作掛位";
    }
    changed();
  }
  let dimensions=sizeFor(nearby);
  function describeRoom() {
    $("#wall-capacity").textContent=isLobby ? wallTitle(room)+" · "+nearby.length+" 件" : room+" · "+nearby.length+" 件 · 展間 "+(dimensions.width*2).toFixed(1)+" × "+(dimensions.depth*2).toFixed(1)+" 公尺";
  }
  describeRoom();
  let span=2*dimensions[wall%2 ? "depth" : "width"], height=dimensions.height;
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const group=wallTools.members(same,a), ordered=wallTools.units(same);
  function rowSize() {
    const boxes=ordered.map(wallTools.envelope);
    const total=boxes.reduce((sum,b)=>sum+b.right-b.left,0);
    const gaps=boxes.slice(1).map((b,i)=>b.left-boxes[i].right);
    const currentGap=gaps.length?Math.max(0,Math.round(100*gaps.reduce((sum,x)=>sum+x,0)/gaps.length)):0;
    return {boxes,total,currentGap};
  }
  const currentGap=rowSize().currentGap;
  function savePositions(list,prior=works) {
    for (const o of list)patch(o.id,{room:o.room,wall:o.wall,x:+o.x.toFixed(5),y:+o.y.toFixed(5),
      ...sizeChanges(prior.find(item=>item.id===o.id),o)});
  }
  function shift(list,dx,dy) {
    wallTools.movement(list,span/2,height,dimensions.bottom)(dx,dy);
    savePositions(list);
  }
  function refreshPlacement() {
    if(viewer)viewer.updatePlacements(nearby);
    layout(true);
    if(mode==="2D")scene();
  }
  const canDrag=()=>deskTool==="position" || deskTool==="inventory";
  function scene() {
    let surface = $("#surface");
    if (mode === "3D") {
      surface.innerHTML =
         '<div id="stage"><span class="stage-loading">正在開啟展牆…</span></div>';
      showDeskRulers();
      $("#ruler-toggle").onclick=()=>{
        rulerPreference=$(".wall-readout").hidden;
        showDeskRulers();
      };
      let t = token;
      import(isLobby?"./lobby-editor.js?v=lighting121":"../gallery.js?v=lighting121")
        .then(({ gallery }) => {
          if (t !== token) return;
          viewer = gallery(
            $("#stage"),
            visibleWorks.map(work=>({...work})),
            (o) => { aid=o.id; layout(true); },
            (o,moved,refocus) => {
              const previous=membersFor(s);
              const switched=previous.some(w=>w.id===o.id && (w.wall!==o.wall || w.room!==o.room));
              savePositions(moved,previous);
              if(switched)reflowAfter(s,previous);
              if(deskTool==="inventory")$("#layout-inspector").scrollTop=0;
              deskTool="position";
              aid=o.id;
              const current=membersFor(s).filter(w=>isLobby || w.room===o.room);
              const size=sizeFor(current);
              if(!isLobby && (size.width!==dimensions.width || size.depth!==dimensions.depth ||
                  size.height!==dimensions.height || size.theme!==dimensions.theme)){
                render();return;
              }
              if(switched && autoRows.has(s.id))viewer.updatePlacements(current);
              layout(true);
              if(refocus)viewer.focus(current.findIndex(w=>w.id===aid));
            },
            undefined,{...wallTools,canMove:canDrag,
              wallTransfer:options=>wallTransfer({...options,resize:item=>viewer?.updateMount(item.id,item)}),
              room,resolveSource:sceneMedia($("#stage"),a)}
          );
          viewer.focus(visibleWorks.indexOf(a));
          updateMountViews();
          if($("#preview").open)viewer.setPaused(true);
        })
        .catch(e=>{
          if(t!==token)return;
          error(e); mode="2D"; render();
          $("#surface")?.insertAdjacentHTML("afterbegin","<p>此裝置暫時無法顯示 3D，已切換為可調整的 2D 展牆。</p>");
        });
      return;
    }
    surface.innerHTML =
      "<p>" +
      esc(room) +
      "　／　" +
      (wallNames[wall] || "") +
      '　·　拖曳作品調整掛點</p><div class="wall"></div>';
    let w = $(".wall"),
      span = 2 * sizeFor(nearby)[wall % 2 ? "depth" : "width"];
    w.style.aspectRatio=span+"/"+height;
    w.style.setProperty("--wall-ratio",span/height);
    const pieces=new Map();
    for (let o of same) {
      let b = document.createElement("button");
      pieces.set(o.id,b);
      b.dataset.workId=o.id;
      b.className = "piece" + (o.id === aid ? " sel" : "");
      b.style.cssText =
        "left:" +
        (50 + (100 * o.x) / span) +
        "%;top:" +
        (100 - (o.y / height) * 100) +
        "%;width:" +
        (100 * o.width) / span +
        "%;height:" +
        (100 * o.height) / height +
        "%;rotate:" +
        -o.rotate +
        "deg";
      const face=document.createElement("div");
      face.className="plan-face";
      b.append(face);
      paintWallMount(b,o);
      if (o.type === "圖片")
        bindPreviewSource(face,o.src,{apply:url=>{face.style.backgroundImage="url("+JSON.stringify(url)+")";}});
      let label = document.createElement("span");
      label.textContent = o.title;
      label.className = "plan-label";
      label.setAttribute("aria-hidden","true");
      b.setAttribute("aria-label",o.title);
      b.onclick = e => {if(e.detail===0 || !canDrag())selectWork(o.id);};
      b.append(label);
      w.append(b);
      let d;
      b.onpointerdown = (e) => {
        if(!canDrag())return;
        b.setPointerCapture(e.pointerId);
        const list=wallTools.members(same,o);
        d={x:e.clientX,y:e.clientY,list,move:wallTools.movement(list,span/2,height,dimensions.bottom)};
      };
      b.onpointermove = (e) => {
        if (!d) return;
        if(!d.moved && Math.hypot(e.clientX-d.x,e.clientY-d.y)<3)return;
        d.moved=true;
        const rect=w.getBoundingClientRect();
        d.move((e.clientX-d.x)*span/rect.width,-(e.clientY-d.y)*height/rect.height);
        for(const member of d.list) {
          const node=pieces.get(member.id);
          node.style.left=50+100*member.x/span+"%";
          node.style.top=100-100*member.y/height+"%";
        }
      };
      b.onpointerup = () => {
        if(!d)return;
        if(d.moved){
          savePositions(d.list);
          if(deskTool==="inventory")$("#layout-inspector").scrollTop=0;
          deskTool="position";
        }
        d=null;
        aid=o.id; render();
      };
      b.onpointercancel = () => {
        d = null;
        render();
      };
    }
  }
  const n = (k, l, lo, hi) => num(a, k, l, lo, hi);
  const cm=(key,label,min,max)=>num({[key]:+(a[key]*100).toFixed(3)},key,label,min*100,max*100);
  const panel=(key,contents)=>'<section data-desk-panel="'+key+'" id="desk-panel-'+key+'" role="tabpanel" aria-labelledby="'+(key==="mount"?"jump-mount":"desk-tab-"+key)+'" '+(key===deskTool?'':'hidden')+'>'+contents+'</section>';
  const advanced=(key,label,contents)=>'<details class="desk-advanced" data-desk-advanced="'+key+'" '+(advancedBefore.includes(key)?'open':'')+'><summary>'+label+'</summary><div>'+contents+'</div></details>';
  const picks=works.filter(w=>!group.includes(w));
  const original=db.arts.find(item=>item.id===a.id);
  let percentage=a.width/original.width*100;
  let scaled=Math.abs(a.height/original.height*100-percentage)<.001;
  $("#wall-preview").insertAdjacentHTML("beforeend",'<section class="display-size" aria-label="展牆作品尺寸"><label for="display-scale">作品縮放</label>'+
    btn("smaller","−")+'<input type="range" aria-label="等比例縮放牆上作品" id="size-slider" min="0.1" max="250" step="0.1" value="'+percentage+'">'+btn("larger","＋")+
    '<div><input type="number" min="0.1" max="10000" step="any" inputmode="decimal" id="display-scale" required placeholder="自訂" value="'+(scaled ? +percentage.toFixed(3):"")+'">%</div>'+
    btn("actualSize","還原 1:1")+'<output id="scale-note" role="status">'+scaleNote()+'</output></section>');
  function scaleNote(){
    return "原作 "+cmText(original)+"　展出 "+(scaled?+percentage.toFixed(2)+"% · ":"")+cmText(a);
  }
  function cmText(item){return +(item.width*100).toFixed(2)+" × "+ +(item.height*100).toFixed(2)+" cm";}
  const placement =
    '<div class="wall-arrange">'+btn("arrange","整牆自動排列")+
    '<label><input id="auto-row" type="checkbox" '+(autoRows.has(s.id)?'checked':'')+'>增減作品時自動排</label>'+
    (undoRow?.show===s && undoRow.gen===generation && undoRow.key===rowKey(s,a) ? btn("undoRow","復原排列"):"")+'</div>'+
    (isLobby && mode==="3D" ? "" : '<label class="placement-room">'+(isLobby?(group.length>1?"移動整組至":"移動作品至"):(group.length>1?"連屏所在展間（整組移動）":"所在展間"))+'<select id="move-room"></select></label>')+
    '<div id="position-pad" role="group" aria-label="作品位置微調"><div class="pad-caption"><strong>位置微調</strong><span>每次 5 公分</span></div>'+
    '<div class="nudge-keys">'+btn("left","← 左移")+btn("right","右移 →")+btn("up","↑ 升高")+btn("down","↓ 降低")+'</div></div>'+
    '<div class="desk-primary-fields">'+cm("x","水平位置（公分）",-100,100)+cm("y","掛點高度（公分）",0,height)+'</div>'+
    btn("review",a.reviewed?"重新標記待確認":"確認此作掛位")+btn("unhang",isLobby?"移出大廳":"移出本展")+
    (mode==="3D"?advanced("measures","量測明細",'<output class="wall-readout" aria-label="展牆量測"></output>'):"")+
    advanced("placement","離牆距離與旋轉",'<div class="fields">'+
      n("z","離牆距離（公尺）",0,isLobby ? .12 : 3)+n("rotate","旋轉（度）",-180,180)+'</div>')+
    (picks.length?advanced("swap","交換掛位",'<label>交換對象<select id="swap-target">'+picks.map(w=>'<option value="'+esc(w.id)+'">'+esc(w.title)+' · '+esc(w.room)+'</option>').join("")+'</select></label>'+btn("swap","互換位置")):"")+
    (same.length>1?advanced("group","連屏組合",'<div class="panel-members">'+same.filter(o=>!o.groupId || o.groupId===a.groupId || o.id===aid).map(o=>
      '<label><input type="checkbox" data-panel="'+esc(o.id)+'" '+(group.includes(o)?'checked ':'')+(o.id===aid?'disabled':'')+'>'+esc(o.title)+'</label>').join("")+'</div><div class="bar">'+btn("group","儲存連屏組合")+(group.length>1?btn("ungroup","解散連屏")+'<label>屏間淨距（公分）<input id="panel-gap" type="number" min="0" step="any"></label>'+btn("spacePanels","套用屏間距"):"")+'</div>'):"")+
    advanced("spacing","整牆間距與中心高度",
      '<label>作品中心離地（公分）<input id="row-level" type="number" min="0" max="'+height*100+'" step="any" value="'+ +(rowLevel(s,a)*100).toFixed(3)+'"></label>'+
      '<div class="bar">'+btn("align","只對齊高度")+btn("distribute","只調整左右等距")+'</div>'+
      (ordered.length>1?'<label>作品間距（公分）<input id="gap" type="number" min="0" step="any" value="'+currentGap+'"></label>'+btn("spacing","套用指定間距"):""));
  const lighting='<div class="bar light-looks">'+btn("warm","暖光聚焦")+btn("day","日光漫射")+'</div>'+
    '<div class="desk-primary-fields">'+n("power","亮度（燭光）",0,120)+n("kelvin","色溫（K）",2500,7000)+n("angle","照射半角（度）",5,85)+'</div>'+
    advanced("light-position","燈具位置",'<div class="fields">'+n("lx","水平位置（公尺）",-4,4)+n("ly","相對掛點高度（公尺）",-2,4)+n("lz","距牆（公尺）",.1,6)+'</div>');
  const existingReadout=keepScene ? $(".wall-readout") : null;
  $("#form").innerHTML=panel("position",placement)+panel("mount",'<fieldset id="mount-controls"><legend>作品裝裱</legend></fieldset>')+panel("light",lighting);
  action("unhang",()=>{
    if(!confirm("將《"+a.title+"》移出本展草稿？典藏原件和其他展廳不受影響。"))return;
    s.ids=s.ids.filter(id=>id!==a.id);
    reflowAfter(s,works);
    aid=same.find(w=>w.id!==a.id)?.id || (!isLobby?s.ids[0]:undefined);
    inventoryBrowser.available=!aid;
    changed();render();
  });
  const moveRoom=$("#move-room");
  if(moveRoom){
    moveRoom.replaceChildren(...roomChoices(s,works).map(name=>new Option(isLobby?wallTitle(name):name,name)),...(isLobby?[]:[new Option("新增展間…","")]));
    moveRoom.value=a.room;
    moveRoom.onchange=()=>{
      const room=moveRoom.value || prompt("新增展間名稱")?.trim();
      moveRoom.value=a.room;
      if(!room)return;
      try {
        if(moveToRoom(s,works,a.id,room)){reflowAfter(s,works);changed();render();}
      } catch(error){alert(error.message);}
    };
  }
  if(existingReadout)$(".wall-readout")?.replaceWith(existingReadout);
  showDeskRulers();
  const mountHost=$("#mount-controls");
  const mountViews=document.createElement("div");
  mountViews.className="board-view-actions";
  mountViews.setAttribute("role","group");
  mountViews.setAttribute("aria-label","裝裱檢視角度");
  mountViews.innerHTML=btn("mountEdge","近看板邊")+btn("mountFront","看整件");
  const detail=detailButton(a,()=>viewer);
  mountViews.prepend(detail);
  mountHost.before(mountViews);
  function updateMountViews() {
    const edge=mountViews.querySelector('[data-act="mountEdge"]');
    edge.textContent=["無框板裱","壓克力面裱"].includes(a.mount)?"近看板邊":"近看裝裱";
    for(const button of mountViews.querySelectorAll("[data-act]")){
      button.hidden=mode!=="3D";
      button.disabled=!viewer;
    }
    mountViews.hidden=mode!=="3D" && detail.hidden;
  }
  action("mountEdge",()=>viewer?.inspectMountEdge(a.id));
  action("mountFront",()=>viewer?.focus(visibleWorks.indexOf(a)));
  updateMountViews();
  let mountFrame=0;
  const refreshMount=mountEditor(mountHost,a,(delta,inherited=[])=>{
    if(a.fitMount && Object.keys(delta).some(k=>k in a.fitMount || k==="mount" || k==="autoMount")){
      a.fitMount=null;
      delta={...delta,fitMount:null};
    }
    patch(a.id,delta);
    for(const key of inherited)delete s.layout[a.id][key];
    refreshWall();
  },(host,apply)=>mountTemplates(host,()=>a,apply,db,changed),{exhibit:s,original,overrides:()=>s.layout[a.id] || {}});
  function refreshWall(){
    updateMountViews();
    // Input can fire repeatedly while moving the system colour picker or sheen slider.
    // Save every accepted value above and update the existing scene once per frame.
    if(mountFrame)return;
    const sceneToken=token;
    mountFrame=requestAnimationFrame(()=>{
      mountFrame=0;
      if(sceneToken!==token)return;
      if(isLobby)$(".lobby-wall-info strong").textContent=lobbyIssues(nearby)[0]?.text || "";
      const required=sizeFor(nearby), axis=wall%2 ? "depth" : "width";
      if(required.height!==dimensions.height || required.theme!==dimensions.theme ||
          required.width!==dimensions.width || required.depth!==dimensions.depth) {
        dimensions=required;
        describeRoom();
        span=2*dimensions[axis];
        height=dimensions.height;
        const hangingHeight=$('#form [data-key="y"] input');
        if(hangingHeight)hangingHeight.max=height*100;
        token++;
        viewer?.dispose();
        viewer=null;
        scene(); // Keep the active input and the inspector when the wall needs more room.
      } else if(viewer)viewer.updateMount(a.id,a);
      else if(mode==="2D") {
        const piece=Array.from(document.querySelectorAll(".piece")).find(el=>el.dataset.workId===a.id);
        if(piece){piece.style.width=100*a.width/span+"%";piece.style.height=100*a.height/height+"%";paintWallMount(piece,a);}
      }
      const gap=$("#gap");
      if(gap && aid===a.id)gap.value=rowSize().currentGap;
      const panelGap=$("#panel-gap");
      if(panelGap && aid===a.id) {
        const env=wallTools.envelope(group);
        const width=group.reduce((sum,w)=>{const b=wallTools.bounds(w);return sum+b.right-b.left;},0);
        panelGap.value=Math.max(0,Math.round(1000*(env.right-env.left-width)/(group.length-1))/10);
      }
    });
  }
  action("review",()=>{patch(a.id,{reviewed:!a.reviewed});layout(true);});
  action("swap",()=>{
    const target=works.find(w=>w.id===$("#swap-target").value);
    const other=wallTools.members(works,target);
    const center=list=>({x:list.reduce((sum,w)=>sum+w.x,0)/list.length,y:list.reduce((sum,w)=>sum+w.y,0)/list.length,z:list.reduce((sum,w)=>sum+(w.z || 0),0)/list.length});
    const here=center(group),there=center(other);
    function transfer(list,from,to,dest) {
      return list.map(w=>({...w,x:w.x+to.x-from.x,y:w.y+to.y-from.y,z:(w.z || 0)+to.z-from.z,room:dest.room,wall:dest.wall}));
    }
    const moves=[...transfer(group,here,there,target),...transfer(other,there,here,a)];
    const after=works.map(w=>moves.find(m=>m.id===w.id) ?? w);
    if(isLobby && lobbyIssues(after).length)throw Error("互換後會超出牆面或與其他作品重疊。");
    for(const w of moves) {
      const size=sizeFor(after.filter(o=>o.room===w.room)), half=w.wall%2?size.depth:size.width, b=wallTools.bounds(w);
      if(w.z<-.00001 || w.z>3.00001 || b.left< -half-.00001 || b.right>half+.00001 || b.bottom<(size.bottom||0)-.00001 || b.top>size.height+.00001)
        throw Error("互換後會超出展牆，請先調整掛位或選擇其他作品。");
    }
    moves.forEach(({id,x,y,z,room,wall})=>patch(id,{x:+x.toFixed(5),y:+y.toFixed(5),z:+z.toFixed(5),room,wall}));
    render();
  });
  if(group.length>1) {
    const panelSize=()=>{
      const panels=group.map(w=>({w,b:wallTools.bounds(w)})).sort((a,b)=>a.b.left-b.b.left);
      return {panels,width:panels.reduce((sum,p)=>sum+p.b.right-p.b.left,0),original:wallTools.envelope(group)};
    };
    const {width,original}=panelSize();
    $("#panel-gap").value=Math.max(0,Math.round(1000*(original.right-original.left-width)/(group.length-1))/10);
    action("spacePanels",()=>{
      const input=$("#panel-gap");
      if(!input.value.trim() || !input.reportValidity())return;
      const {panels,width,original}=panelSize();
      const gap=Number(input.value)/100, length=width+(group.length-1)*gap;
      if(length>span)throw Error("屏間距超出展牆寬度。");
      let left=clamp((original.left+original.right-length)/2,-span/2,span/2-length);
      for(const {w,b} of panels) {
        shift([w],left-b.left,0);
        left+=b.right-b.left+gap;
      }
      refreshPlacement();
    });
  }
  action("group",()=>{
    const ids=new Set(Array.from(document.querySelectorAll("[data-panel]:checked"),el=>el.dataset.panel));
    if(ids.size<2)throw Error("請選取至少兩幅同牆作品。");
    const key=a.groupId || id();
    same.forEach(o=>{if(ids.has(o.id) || group.includes(o))patch(o.id,{groupId:ids.has(o.id)?key:null});});
    render();
  });
  action("ungroup",()=>{group.forEach(o=>patch(o.id,{groupId:null}));render();});
  bind($("#form"), a, (k) => {
    if(k==="x" || k==="y") {
      const value=a[k]/100, old=(s.layout[a.id]?.[k] ?? db.arts.find(o=>o.id===a.id)[k]);
      a[k]=old;
      shift(group,k==="x"?value-old:0,k==="y"?value-old:0);
      viewer?.updatePlacements(group);
    } else {
      patch(a.id, { [k]: a[k] });
      if(lightFields.includes(k))viewer?.updateLight(a.id,a);
    }
  });
  $("#form").onchange=(e)=>{
    const key=e.target.closest("[data-key]")?.dataset.key;
    if(!key || lightFields.includes(key))return;
    setTimeout(()=>{if(tab==="佈展設定") {
      if(["x","y","z","rotate"].includes(key))refreshPlacement();else render();
    }},0);
  };
  for(const [name,dx,dy] of [["left",-.05,0],["right",.05,0],["up",0,.05],["down",0,-.05]]) {
    action(name,()=>{shift(group,dx,dy);refreshPlacement();});
  }
  function spaceRow(gap) {
    const {boxes,total}=rowSize();
    const length=total+gap*(ordered.length-1);
    if(length>span+.000001)throw Error("展牆寬度不足，請縮小間距或改掛其他展牆。");
    const center=(boxes[0].left+boxes.at(-1).right)/2;
    let left=clamp(center-length/2,-span/2,span/2-length);
    ordered.forEach((list,i)=>{
      shift(list,left-boxes[i].left,0);
      left+=boxes[i].right-boxes[i].left+gap;
    });
    refreshPlacement();
  }
  action("spacing",()=>{
    const input=$("#gap");
    if(input.value.trim() && input.reportValidity())spaceRow(Number(input.value)/100);
  });
  const scale=$("#display-scale"),slider=$("#size-slider");
  function applyScale(value){
    if(!Number.isFinite(value) || value<.1 || value>10000){
      scale.value=+percentage.toFixed(3);
      $("#scale-note").textContent="請輸入有效比例。展出尺寸維持 "+cmText(a)+"。";
      return;
    }
    const next=resized(a,original.width*value/100,original.height*value/100);
    const {width,height}=next;
    const warning=isLobby && lobbyIssues([...works.filter(w=>w.id!==a.id),next]).find(issue=>issue.workId===a.id);
    const b=wallTools.bounds(next);
    const overlap=same.some(o=>{
      if(o.id===a.id)return false;
      const box=wallTools.bounds(o);
      return b.left<box.right-.0001 && b.right>box.left+.0001 && b.bottom<box.top-.0001 && b.top>box.bottom+.0001;
    });
    const outside=s.spaces?.[room] && (b.left< -span/2 || b.right>span/2 || b.bottom<0 || b.top>dimensions.height);
    if(width<.001 || height<.001 || width>100 || height>4.4 || warning || overlap || outside){
      $("#scale-note").textContent=(warning || overlap || outside ? "掛位不足，請縮小或換牆。" : "請確認展出寬高，最短邊至少 1 毫米。")+" 維持 "+ +percentage.toFixed(2)+"%。";
      scale.value=+percentage.toFixed(3);slider.value=percentage;return;
    }
    patch(a.id,sizeChanges(a,next));
    if(value===100){
      const placement=s.layout[a.id];
      delete placement.width;delete placement.height;
      if(!next.fitMount)delete placement.fitMount;
      for(const key of Object.keys(a.fitMount||{})){
        if(placement[key]===original[key])delete placement[key];
      }
    }
    percentage=value;scaled=true;
    slider.value=value;
    scale.value=+value.toFixed(3);
    Object.assign(a,next);
    $("#scale-note").textContent=scaleNote();
    refreshMount();
    refreshWall();
  }
  slider.oninput=()=>applyScale(slider.valueAsNumber);
  scale.onchange=()=>applyScale(scale.valueAsNumber);
  scale.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();scale.blur();}};
  for(const [key,delta] of [["smaller",-10],["larger",10]]){
    const b=$('[data-act="'+key+'"]');
    b.setAttribute("aria-label",delta<0?"縮小作品":"放大作品");
    action(key,()=>applyScale(Math.max(.1,Math.round(percentage*1000)/1000+delta*(percentage<=20 ? .1 : 1))));
  }
  action("actualSize",()=>applyScale(100));
  $("#auto-row").onchange=e=>{
    if(e.target.checked)autoRows.add(s.id);else autoRows.delete(s.id);
  };
  function showRow(){
    const after=membersFor(s).filter(w=>w.room===room),next=sizeFor(after);
    if(!viewer || next.width!==dimensions.width || next.depth!==dimensions.depth || next.height!==dimensions.height || next.theme!==dimensions.theme){
      render();return;
    }
    viewer.updatePlacements(after);
    layout(true);
    viewer.wholeWall?.();
  }
  for(const [key,method] of [["arrange","both"],["align","vertical"],["distribute","horizontal"]]){
    action(key,()=>{
      const level=$("#row-level");
      if(!level.value || !level.reportValidity())return;
      const previousLevel=rowLevel(s,a);
      const before=applyRow(s,works,a,method,level.valueAsNumber/100);
      if(method!=="horizontal")rowLevels.set(rowKey(s,a),level.valueAsNumber/100);
      if(before.length){
        changed();
        undoRow={show:s,gen:generation,before,key:rowKey(s,a),level:previousLevel};
      }
      showRow();
    });
  }
  action("undoRow",()=>{
    if(undoRow?.show!==s || undoRow.gen!==generation || undoRow.key!==rowKey(s,a))return;
    for(const {id,existing,fields} of undoRow.before){
      if(!existing)delete s.layout[id];
      else for(const [key,value] of fields){
        if(value===undefined)delete s.layout[id][key];else s.layout[id][key]=value;
      }
    }
    rowLevels.set(undoRow.key,undoRow.level);
    undoRow=null;
    changed();showRow();
  });
  for (let [k, v] of [
    ["warm", [3000, 28, 25]],
    ["day", [6200, 18, 55]],
  ])
    action(k, () => {
      const settings={kelvin:v[0],power:v[1],angle:v[2]};
      Object.assign(a,settings);
      patch(a.id,settings);
      for(const [key,value] of Object.entries(settings))$('#form [data-key="'+key+'"] input').value=value;
      viewer?.updateLight(a.id,a);
    });
  if(priorFocus && !priorFocus.isConnected) {
    const field=priorFocus.closest("[data-key]")?.dataset.key;
    const action=priorFocus.dataset.act;
    const row=priorFocus.closest("#wall-list button");
    const replacement=field ? $('#form [data-key="'+field+'"] :is(select,input)') :
      action ? app.querySelector('[data-act="'+action+'"]') :
      row ? $('#wall-list button[aria-current="true"]') : null;
    replacement?.focus({preventScroll:true});
  }
  if(!keepScene)scene();
}
async function refreshRestored() {
  db = await state();
  baseline=copyDraft(db);
  sid = db.shows[0]?.id;
  aid = db.arts[0]?.id;
  dirty = false;
  showSaveStatus("已還原 · 版本 " + db.rev);
  render();
}
function backup() {
  app.innerHTML='<section class="catalog-desk backup-desk"><div class="catalog-heading"><h1>備份與版本</h1></div>'+
    '<section class="backup-card"><h2>匯出工作室</h2><p>'+(access.drive?"資料庫與上傳原檔儲存在 Google 雲端硬碟。備份包含編輯庫、典藏庫和佈展資料。":"儲存位置為 GitHub 私人儲存庫。可在「管理員」核對並切換至 Google 雲端硬碟。")+'</p>'+
    btn("export","下載完整備份")+'</section>'+
    '<details class="catalog-section" id="restore-file-panel"><summary>從備份檔還原</summary><p>選擇完整工作室備份，確認後取代目前資料。</p>'+
    '<label>選擇備份檔<input id="import" type="file" accept=".json"></label></details>'+
    '<details class="catalog-section" id="restore-history-panel"><summary>從歷史版本還原</summary><label>選擇版本<select id="versions"></select></label>'+
    btn("restore","還原所選版本")+'</details></section>';
  const versionPanel=$("#restore-history-panel"),select=$("#versions"),restore=$('[data-act="restore"]');
  restore.disabled=true;
  let loaded=false;
  versionPanel.ontoggle=async()=>{
    if (!versionPanel.open || loaded) return;
    loaded=true; select.replaceChildren(new Option("讀取中…","")); select.disabled=true;
    try {
      const entries=await versions();
      const options=entries.map(n=>new Option(n.label,n.id));
      select.replaceChildren(...(options.length ? options : [new Option("尚無歷史版本","")]));
      select.disabled=restore.disabled=!options.length;
    } catch(err) {
      loaded=false;
      select.replaceChildren(new Option("展開面板可再試一次",""));
      error(err);
    }
  };
  action("export", async () => {
    const button=app.querySelector('[data-act="export"]'), label=button.textContent;
    button.disabled=true;
    button.textContent="正在準備原檔…";
    try{
      const snapshot=await resolveMedia(db);
      const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot)],{type:"application/json"}));
      const a=document.createElement("a");
      a.href=url;
      a.download="策展備份-v"+snapshot.rev+".json";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }finally{
      button.disabled=false;
      button.textContent=label;
    }
  });
  $("#import").onchange = async (e) => {
    try {
      if(publicationBusy)throw Error("請等上架完成後再還原。");
      let f = e.target.files[0];
      if (!f || !confirm("以備份取代目前資料？目前版本會保留。")) return;
      let imported = JSON.parse(await f.text());
      await flush();
      imported.rev = db.rev;
      await post("save", imported);
      await refreshRestored();
    } catch (err) {
      error(err);
    }
  };
  action("restore", async () => {
    if(publicationBusy)throw Error("請等上架完成後再還原。");
    if (!$("#versions").value || !confirm("還原選取的版本？")) return;
    await flush();
    await post("restore", {
      rev: db.rev,
      version: $("#versions").value,
    });
    await refreshRestored();
  });
}
// A published work can have a different ID in an imported private draft.
let unmatchedEntry=null;
const entry=new URLSearchParams(location.search), requested=entry.get("layout");
if(access.layout && (requested===lobbyId || entry.get("show")===lobbyId))sid=lobbyDraft().id;
if(requested && access.layout) {
  let draft=db.shows.find(item=>item.id===requested);
  const key=entry.get("work");
  const workId=db.arts.some(w=>w.id===key && w.libraryState==="editing") && !draft?.publicWorkIds?.[key] ? null : key;
  let selected=draft?.ids.includes(workId) ? workId : draft?.publicWorkIds?.[workId];
  const waiting=draft && workId && !draft.ids.includes(selected) && collection().some(a=>a.id===workId);
  if(waiting)inventoryBrowser.preferred=workId;
  else if(!draft || (workId && !draft.ids.includes(selected))) {
    const live=await (await fetch("../exhibitions.json",{cache:"no-store"})).json();
    const published=live.find(item=>item.id===requested);
    if(!draft && published && access.owner) {
      const {works,_galleryDirectory,_galleryWall,_galleryReading,...metadata}=published;
      draft={...metadata,status:"草稿",ids:[],layout:{},publicWorkIds:{}};
      for(const work of works) {
        const key=db.arts.some(item=>item.id===work.id)?id():work.id;
        if(key!==work.id)draft.publicWorkIds[work.id]=key;
        if(work.id===workId)selected=key;
        db.arts.push({...work,id:key,libraryState:"collected"});
        draft.ids.push(key);
      }
      db.shows.push(draft);
    } else if(draft) {
      const publicWork=published?.works.find(w=>w.id===workId);
      // Old imports have no ID mapping. Only a unique matching media source qualifies.
      if(publicWork?.src) {
        const matchesSource=await publishedMatcher(publicWork.src);
        const matches=db.arts.filter(w=>draft.ids.includes(w.id) && w.type===publicWork.type && matchesSource(w.src));
        if(matches.length===1) {
          selected=matches[0].id;
          (draft.publicWorkIds ??= {})[workId]=selected;
        }
      }
    }
  }
  if(draft) {
    sid=draft.id;
    aid=workId ? (draft.ids.includes(selected) ? selected : null) : draft.ids[0];
    if(workId && !aid)unmatchedEntry=sid;
    tab="佈展設定";
  }
}

render();

let refreshTimer;
function resumeStudio(){
  clearTimeout(refreshTimer);
  if(document.hidden)return;
  refreshTimer=setTimeout(()=>{
    if(!document.hidden && !document.querySelector("dialog[open]"))
      refreshDraft().catch(()=>{
        if(!dirty && !publicationBusy)showSaveStatus("尚未核對最新草稿，送出前會再確認。");
      });
  },250);
}
window.addEventListener("focus",resumeStudio);
document.addEventListener("visibilitychange",resumeStudio);
window.addEventListener("pageshow",event=>{if(event.persisted)resumeStudio();});

document.querySelector("#closePreview").onclick = () =>
  document.querySelector("#preview").close();
document.querySelector("#preview").onclose = () => {
  let f = document.querySelector("#preview iframe");
  f.onload = null;
  f.src = "about:blank";
  viewer?.setPaused(false);
};
