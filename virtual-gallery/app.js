import {visitorMenus} from "./visitor-menu.js?v=forest186";
import {isGardenView,walkingViews} from "./garden-stops.js?v=forest186";
import {arcadePlan} from "./arcade-plan.js?v=walk120";
import {experience} from "./experience.js?v=call186";
import {lobbyId} from "./lobby-walls.js?v=pass190";
import {relatedSections,wing} from "./sections.js?v=studio85";
import {lobbyMusic} from "./lobby-music.js?v=audio166";
import {lobbyPage} from "./lobby-page.js?v=motion194";
import {visitorGuide,preferences} from "./visitor-controls.js?v=entry175";
import {fetchDirectory, fetchShow, roomsOf} from "./visitor-catalogue.js?v=pass190";

const $ = (id) => document.getElementById(id),
  node = (tag, txt) => {
    let n = document.createElement(tag);
    if (txt) n.textContent = txt;
    return n;
  };
let shows = [],
  current,
  viewer, viewerEvents,screening,
  seq = 0;
const music=lobbyMusic();
function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(
    new Date(),
  );
}
function valid(s) {
  let d = today();
  return (!s.start || s.start <= d) && (!s.end || s.end >= d);
}
function media(a, thumb = false) {
  let n;
  if (
    a.type === "圖片" ||
    (a.type === "動態" &&
      (a.src.startsWith("data:image") || /\.gif$/i.test(a.src)))
  ) {
    n = node("img");
    n.alt = thumb ? "" : a.title;
    if (thumb) n.loading = "lazy";
  } else if (["影片", "動態"].includes(a.type)) {
    n = node("video");
    n.playsInline = true;
    n.muted = thumb;
    n.preload = thumb ? "metadata" : "auto";
    if (thumb && a.src === "media/motion.mp4") n.poster = "media/motion.webp";
    n.controls = !thumb;
  } else if (a.type === "語音" && !thumb) {
    n = node("audio");
    n.controls = true;
  } else {
    n = node("div", a.type);
    n.className = "placeholder";
    return n;
  }
  n.src = a.src;
  return n;
}
function detail(a) {
  let c = $("content");
  c.replaceChildren(
    media(a),
    node("h2", a.title),
    node(
      "small",
      [a.artist, a.category, a.width + " × " + a.height + " 公尺"]
        .filter(Boolean)
        .join("　／　"),
    ),
    node("p", a.description),
  );
  if (typeof a.source === "string" && a.source.startsWith("https://www.clevelandart.org/art/")) {
    const source = node("a", "克里夫蘭藝術博物館・館藏原頁（CC0）");
    source.href = a.source;
    c.append(source);
  }
  if (a.subtitle) c.append(node("p", a.subtitle));
  if (a.voice) {
    let v = node("audio");
    v.src = a.voice;
    v.controls = true;
    c.append(node("p", "語音導覽"), v);
  }
  if (a.captions) {
    let v = c.querySelector("video");
    if (v) {
      let t = node("track");
      t.kind = "captions";
      t.srclang = "zh-Hant";
      t.label = "繁體中文";
      t.src = a.captions;
      t.default = true;
      v.append(t);
    }
  }
  $("detail").showModal();
}
$("close").onclick = () => $("detail").close();
$("detail").onclose = () => {
  clearMedia($("content"));
  $("content").replaceChildren();
};
// One revisitable room, keyed by the actual directory revision and room.
// Changing either always releases the old wall, media and renderer first.
let lastRoom;
function disposeViewer(keep=false){
  screening?.dispose();
  screening=null;
  $("visit").classList.remove("screening");
  $("stage").setAttribute("aria-label","可行走的 3D 展廳");
  $("visit").setAttribute("aria-label","3D 展廳");
  viewerEvents?.abort();
  viewerEvents=null;
  if(keep && viewer && !privatePreview && lastRoom && viewer.park()){
    lastRoom.parked=true;
    // Dispose dormant resources before the browser restores a different
    // GL context. They cannot be reused or deleted in the new context.
    viewerEvents=new AbortController();
    $("stage").querySelector("canvas").addEventListener("webglcontextlost",()=>{
      disposeViewer();
    },{once:true,signal:viewerEvents.signal});
  }else if(!keep || viewer){
    (viewer || lastRoom?.viewer)?.dispose();
    lastRoom=null;
  }
  viewer=null;
  $("startRoomTour").disabled=true;
  tourLaunch.hidden=true;
  $("nextStop").hidden=true;
  $("tourBar").hidden=true;
  $("visit").classList.remove("tour-active","tour-playing");
  $("originalStatus").hidden=true;
}
function leave(entireFullscreen=false) {
  $("visit").inert=false;
  $("stage").dispatchEvent(new Event("discardnavigation"));
  $("visit").classList.remove("immersive", "expanded");
  document.body.classList.remove("visiting");
  menu(false);
  const exit=document.fullscreenElement && (entireFullscreen || document.fullscreenElement===$("visit")) ? document.exitFullscreen().catch(()=>{}) : null;
  setExpandLabel(false);
  seq++;
  disposeViewer(true);
  if(!lastRoom)$("stage").replaceChildren();
  $("roomWait").hidden=true;
  $("visit").hidden = true;
  document.querySelector(".hero").hidden = false;
  return exit;
}
function updateEditLink(work) {
  const params=new URLSearchParams({layout:current.id});
  if(work)params.set("work",work.id);
  const link=$("editLayout");
  link.href="admin/?"+params;
}
function draw() {
  updateEditLink(current.works[0]);
  $("title").textContent = $("visitTitle").textContent = current.title;
  $("room").replaceChildren(
    ...[...new Set(current.works.map((a) => a.room))].map(
      (r) => new Option(r, r),
    ),
  );
  $("room").closest("label").hidden=$("room").length<=1;
  $("homeView").hidden=privatePreview;
  $("visitShows").closest("label").hidden=privatePreview || $("visitShows").length<=1;
  $("visitMenu").classList.toggle("one-exhibit",$("visitShows").closest("label").hidden);
}
function drawCatalogue() {
  const cover = current.works.find((work) => work.type === "圖片");
  const heroImage = document.querySelector(".hero img");
  heroImage.hidden=!cover;
  if(cover) {heroImage.src=cover.src;heroImage.alt=cover.title || current.title;}
  $("desc").textContent = current.description;
  $("dates").textContent =
    current.start || current.end
      ? [current.start || "即日起", current.end || "持續展出"].join(" — ")
      : "常設展覽";
  $("count").textContent = current.works.length + " 件作品";
  $("cards").replaceChildren();
  for (let a of current.works) {
    const card = node("article"), visitButton = node("button"), info = node("button","作品資料");
    card.className="card";
    visitButton.className="card-visit";
    const invitation=current.id==="cinema"?"前往放映":"到展牆看";
    visitButton.setAttribute("aria-label",invitation+"《"+a.title+"》");
    const caption=node("span");
    caption.className="card-caption";
    caption.append(node("small",[a.room,a.category || a.type].filter(Boolean).join(" · ")),
      node("strong",a.title),node("span",invitation+" →"));
    visitButton.append(media(a,true),caption);
    visitButton.onclick=()=>openRoom(current,a.room,a.id);
    info.className="card-info";
    info.setAttribute("aria-label","《"+a.title+"》作品資料");
    info.onclick=()=>detail(a);
    card.append(visitButton,info);
    $("cards").append(card);
  }
}
function offerCatalogue(message) {
  const notice=node("div");
  notice.className="gallery-fallback";
  const browse=node("button","查看展出作品");
  browse.onclick=()=>{
    openCatalogue();
    $("cards").querySelector(".card-info")?.focus();
  };
  notice.append(node("p",message),browse);
  $("stage").append(notice);
  browse.focus({preventScroll:true});
  return notice;
}
async function enter(workId,throughDoor=false,walking=false,recovering=false) {
  const target=current.works.find(work=>work.id===workId);
  if(target)$("room").value=target.room;
  const n = ++seq;
  const roomName = $("room").value;
  const same=lastRoom?.show===current && lastRoom.room===roomName && lastRoom.viewer.usable();
  disposeViewer(same);
  const reuse=lastRoom?.parked;
  $("visit").hidden = false;
  $("visit").inert = throughDoor;
  document.body.classList.add("visiting");
  $("visit").classList.add("immersive");
  menu(false);
  showFocus(null);
  syncExpand();
  const plan=privatePreview?null:arcadePlan(doors);
  const door=plan?.doors.find(d=>d.showId===current.id && d.room===roomName);
  const connection=door?{plan,door,preparedRoom,title:current.title,walking,exit:()=>{
    if(n===seq && viewer)go(arcadeUrl(door));
  }}:null;
  $("backToArcade").hidden=!door;
  $("backToArcade").onclick=connection?.exit ?? null;
  const roomWorks = current.works.filter((a) => a.room === roomName);
  if(current.spaces?.[roomName])for(const work of roomWorks)work.space=current.spaces[roomName];
  $("visitTitle").textContent = roomName || current.title;
  const related=relatedSections(current.works.map(a=>a.room),roomName);
  const position=related.indexOf(roomName);
  $("sectionNav").hidden=related.length<2;
  $("sectionCount").textContent=(position+1)+" / "+related.length;
  for(const [key,index] of [["prevSection",position-1],["nextSection",position+1]]) {
    const dest=related[index],button=$(key);
    button.disabled=dest==null;
    button.onclick=()=>{if(dest!=null)openRoom(current,dest);};
  }
  updateEditLink(target || roomWorks[0]);
  $("tour").replaceChildren(
    new Option("選擇導覽作品", ""),
    ...roomWorks.map((a, i) => new Option(a.title, i)),
  );
  document.querySelector(".hero").hidden = true;
  if(!reuse)$("stage").replaceChildren();
  $("roomWait").hidden=throughDoor || !!reuse;
  if(!throughDoor && !reuse)$("roomWait").querySelector("[role=status]").textContent=(roomName || current.title)+"載入中…";
  if(!throughDoor)$("stage").focus({preventScroll:true});
  function releaseDoor() {
    lobby.close();
    $("hallEntrance").hidden=true;
    $("visit").inert=false;
  }
  try {
    if(current.id==="cinema"){
      visit.classList.add("screening");
      $("visit").setAttribute("aria-label","影音館");
      $("stage").setAttribute("aria-label","影音館放映區");
      $("museumMap").hidden=true;
      if(!$("quickPanel").hidden)$("quickClose").click();
      const {cinema}=await loadRoomRenderer(current);
      if(n!==seq)return;
      const films=current.works.filter(a=>a.type==="影片");
      screening=cinema($("stage"),films,{onPlay:()=>$("music").pause()});
      if(target && films.includes(target))screening.select(films.indexOf(target));
      await screening.ready;
      if(n!==seq)return;
      $("roomWait").hidden=true;
      if(throughDoor){
        await lobby.revealRoom();
        if(n!==seq)return;
        releaseDoor();
      }
      $("stage").focus({preventScroll:true});
      revealControls();
      return;
    }
    if(reuse){
      viewer=lastRoom.viewer;
      lastRoom.parked=false;
      viewer.reenter(connection);
    }else{
      // Paint the loading status before WebGL construction, even on a warm cache.
      const [{gallery}]=await Promise.all([loadRoomRenderer(),
        new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))]);

      if (n === seq)
        viewer = gallery(
          $("stage"),
          roomWorks,
          showFocus,
          undefined,
          fraction => {
            $("scrollPosition").value = Math.round(fraction*1000);
            $("scrollPosition").setAttribute("aria-valuetext", "自卷首向左 " + Math.round((1-fraction)*100) + "%");
            $("readPosition").textContent = Math.round((1-fraction)*100) + "%";
          }, undefined, throughDoor, !privatePreview, connection,
        );
      if(n===seq && viewer)lastRoom={viewer,show:current,room:roomName};
    }
    if (n === seq && viewer) {
      if(!throughDoor)viewer.ready.then(()=>{if(n===seq)$("roomWait").hidden=true;});
      $("startRoomTour").disabled=!roomWorks.some(a=>a.guide?.include!==false);
      $("nextStop").hidden=roomWorks.length<2;
      if(target && invitedUrl!==location.href)viewer.select(roomWorks.indexOf(target));
      const canvas=$("stage").querySelector("canvas");
      viewerEvents=new AbortController();
      const {signal}=viewerEvents;
      bindExperience(viewer,current,roomWorks,signal);
      function recoverRoom(event){
        if(n!==seq)return;
        event.preventDefault();
        if(museumTrip || !$("tourBar").hidden){viewer.endTour();finishTourPresentation();}
        if(visit.inert)releaseDoor();
        const ticket=++seq;
        const href=location.href;
        disposeViewer();
        $("roomWait").hidden=true;
        if(recovering){
          const notice=offerCatalogue("無法恢復 3D 畫面，可重試或查看作品。");
          const retry=node("button","重試");
          retry.onclick=()=>{if(ticket===seq)enter(workId);};
          notice.append(retry);
          return;
        }
        offerCatalogue("正在恢復展廳畫面…");
        // Some mobile GPUs discard the old canvas altogether. Rebuild
        // once even if no restored event arrives. Navigation cancels it.
        viewerEvents=new AbortController();
        const pending=viewerEvents.signal;
        const restart=()=>{
          if(!pending.aborted && ticket===seq && location.href===href)
            enter(workId,false,false,true);
        };
        const timer=setTimeout(restart,event.type==="webglcontextlost"?1800:100);
        pending.addEventListener("abort",()=>clearTimeout(timer),{once:true});
        canvas.addEventListener("webglcontextrestored",restart,{once:true,signal:pending});
      }
      canvas.addEventListener("webglcontextlost",recoverRoom,{once:true,signal});
      canvas.addEventListener("galleryrendererror",recoverRoom,{once:true,signal});
      if(throughDoor) {
        await viewer.ready;
        if(n!==seq || !visit.inert)return;
        await lobby.revealRoom();
        if(n!==seq)return;
        releaseDoor();
      }
      canvas.focus({preventScroll:true});
      offerTourLaunch(visit,roomWorks.length);
      if(!tourLaunch.hidden)tourLaunch.focus({preventScroll:true});
      if(museumTrip && isTourRoom(current.id,roomName)){
        await viewer.ready;
        if(n===seq && museumTrip && isTourRoom(current.id,roomName))viewer.startTour();
      }
    }
  } catch (e) {
    if(n!==seq)return;
    if(museumTrip)finishTourPresentation();
    if(throughDoor)releaseDoor();
    disposeViewer();
    $("stage").replaceChildren();
    $("roomWait").hidden=true;
    offerCatalogue("此裝置暫時無法開啟 3D 展廳。");
    console.error(e);
  }
}
$("enter").onclick = () => openRoom(current,$("room").value);
$("room").onchange = () => openRoom(current,$("room").value);
$("leave").onclick = openCatalogue;
for (const [name, step] of [
  ["prev", -1],
  ["next", 1],
]) {
  $(name).onclick = () => {
    const a = viewer?.next(step);
    if (a)
      $("tour").value = String(
        current.works
          .filter((w) => w.room === $("room").value)
          .findIndex((w) => w.id === a.id),
      );
  };
}
$("tour").onchange = () => {
  if ($("tour").value !== "") viewer?.select(Number($("tour").value));
};
$("homeView").onclick = () => {if(!privatePreview)go(entranceUrl(true));};
$("resetView").onclick = () => {menu(false);viewer?.home();};
$("nextStop").onclick=()=>{viewer?.next();quietNavigation();};
$("stage").addEventListener("viewreset", () => {
  showFocus(null);
  updateEditLink(current.works.find(w=>w.room===$("room").value));
  quietNavigation();
});
const visit = $("visit");
const tourLaunch=$("tourLaunch") || node("button","開始全螢幕導覽");
// A returning visitor may still have the previous Pages document in the browser cache.
if(!tourLaunch.isConnected){
  tourLaunch.id="tourLaunch";tourLaunch.type="button";tourLaunch.hidden=true;
  visit.append(tourLaunch);
}
const touchUI=matchMedia("(any-pointer:coarse), (max-width:700px)");
const activePointers = new Set();
let stickPointer, revealOnWallTap=false, keyboardFocus=false;
function fullView() {
  return !visit.hidden && (document.fullscreenElement === visit || document.fullscreenElement === document.documentElement || visit.classList.contains("expanded"));
}
function revealControls() {
  visit.classList.remove("controls-idle");
}
visit.addEventListener("navigationidle",()=>{
  if(screening || touchUI.matches || activePointers.size || !$("visitMenu").hidden)return;
  if(keyboardFocus && visit.contains(document.activeElement) &&
     document.activeElement.matches("button,input,select,summary,a"))return;
  quietNavigation();
});
$("stage").addEventListener("viewerready",revealControls);
function quietNavigation() {
  if($("visitMenu").contains($("lobbyMusicPanel")))music.close();
  if(document.activeElement?.closest("#visitMenu,.museum-head,#inspectControls"))
    $("stage").querySelector("canvas")?.focus({preventScroll:true});
  $("visitMenu").hidden=true;
  $("menuButton").setAttribute("aria-expanded","false");
  visit.classList.toggle("controls-idle",preferences.controlsDelay>0 && !screening && !touchUI.matches);
}
visit.addEventListener("pointerdown",e=>{
  keyboardFocus=false;
  if(e.target.closest(".walk-stick")){
    quietNavigation();
    stickPointer=e.pointerId;
    visit.classList.add("stick-active");
  }else if(e.target.tagName==="CANVAS"){
    revealOnWallTap=touchUI.matches || visit.classList.contains("controls-idle");
    quietNavigation();
  }else if(e.target.closest(".museum-head,#visitMenu,#inspectControls,#tourBar")){
    activePointers.add(e.pointerId);
    revealControls();
  }
},true);
$("stage").addEventListener("gallerynavigate",quietNavigation);
$("stage").addEventListener("wheel",e=>{
  if(e.defaultPrevented && e.target.tagName==="CANVAS")quietNavigation();
},{passive:true});
$("stage").addEventListener("galleryblanktap",e=>{
  e.preventDefault();
  if(revealOnWallTap){revealControls();viewer?.showWaypoints();$("stage").dispatchEvent(new Event("visitorarrows"));}
  else viewer?.hideWaypoints();
  revealOnWallTap=false;
});
function endInteraction(e) {
  if(stickPointer===e.pointerId){
    stickPointer=null;
    visit.classList.remove("stick-active");
  }
  if(activePointers.delete(e.pointerId))revealControls();
}
window.addEventListener("pointerup",endInteraction,true);
window.addEventListener("pointercancel",endInteraction,true);
document.addEventListener("keydown",e=>{
  if(e.key!=="Tab" || visit.hidden || visit.inert || document.querySelector("dialog[open]"))return;
  if(e.target.closest?.("#quickPanel,#directNavigation"))return;
  keyboardFocus=true;
  const wasQuiet=visit.classList.contains("controls-idle");
  revealControls();
  viewer?.showWaypoints();
  $("stage").dispatchEvent(new Event("visitorarrows"));
  if(wasQuiet){
    e.preventDefault();
    const target=$("tourBar").hidden ? (e.shiftKey ? "menuButton" : "homeView") : (e.shiftKey ? "tourStop" : "tourPause");
    $(target).focus({preventScroll:true});
  }
},true);
visit.addEventListener("focusin",e=>{
  if(keyboardFocus && e.target.matches("button,input,select,summary,a"))revealControls();
});
function resetControls() {
  activePointers.clear();
  stickPointer=null;
  revealOnWallTap=false;
  keyboardFocus=false;
  visit.classList.remove("stick-active");
  quietNavigation();
}
window.addEventListener("blur",()=>{
  if($("visitMenu").hidden)resetControls();
  else activePointers.clear();
});
$("scrollPosition").oninput = e => viewer?.seek(Number(e.target.value)/1000);
$("overview").onclick = () => viewer?.overview();
$("stage").addEventListener("gallerydetail",({detail})=>{
  const status=$("originalStatus");
  const pct=detail.total ? " "+Math.floor(100*detail.loaded/detail.total)+"%" : "";
  let message="";
  if(detail.state==="loading")message=(detail.readingReady ? "可放大閱讀 · 原圖載入中" : "正在載入高清原圖")+pct;
  if(detail.state==="decoding")message=detail.readingReady ? "可放大閱讀 · 原圖解碼中" : "正在顯示筆畫細節";
  if(detail.state==="error")message=detail.readingReady ? "閱讀圖已顯示，點作品可重試原圖" : "原圖暫時無法讀取，點作品可重試";
  status.textContent=message;
  status.hidden=!message;
});
function showFocus(a) {
  if(a)updateEditLink(a);
  const wide = a && (a.mount==="手卷" || (a.mount!=="冊頁" && a.width >= 4*a.height));
  $("inspectControls").hidden = !wide;
  $("focusTitle").textContent = a?.title || "";
  $("tour").value = a
    ? String(
        current.works
          .filter((w) => w.room === $("room").value)
          .findIndex((w) => w.id === a.id),
      )
    : "";
}
function menu(open) {
  const changed = $("visitMenu").hidden === open;
  if(changed && open)music.close();
  $("visitMenu").hidden = !open;
  if(open){$("backPosition").disabled=!viewer?.canBack;viewer?.pauseTour(true);revealControls();}
  else if(changed)quietNavigation();
  if(!open && !$("visit").hidden) $("stage").querySelector("canvas")?.focus({preventScroll:true});
  $("menuButton").setAttribute("aria-expanded", String(open));
}
$("menuButton").onclick = () => menu($("visitMenu").hidden);
$("visitMenuShortcut").onclick=()=>{
  menu(true);
  $("visitMenu").querySelector("input[type=search]").focus({preventScroll:true});
};
$("tour").addEventListener("change", () => menu(false));
function setExpandLabel(active){
  const button=$("expand");
  button.querySelector("span").textContent=button.title=active?"退出全螢幕":"全螢幕";
  button.setAttribute("aria-pressed",String(active));
}
function syncExpand() {
  resetControls();
  setExpandLabel(fullView());
}
document.addEventListener("fullscreenchange",()=>{
  syncExpand();
  if(document.fullscreenElement && visit.classList.contains("tour-active"))revealControls();
});
$("expand").onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (visit.classList.contains("expanded"))
    visit.classList.remove("expanded");
  else {
    try {
      await visit.requestFullscreen({ navigationUI: "hide" });
    } catch {
      visit.classList.add("expanded");
    }
  }
  menu(false);
  syncExpand();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
    if(museumTrip || !$("tourBar").hidden){viewer?.endTour();finishTourPresentation();}
    menu(false);
    visit.classList.remove("expanded");
    syncExpand();
  }
});
const embeddedPreview = new URLSearchParams(location.search).has("studio-preview") && parent !== window;
const privatePreview = embeddedPreview || location.pathname.startsWith("/preview/");
if(!privatePreview && !new URLSearchParams(location.search).has("studio-preview"))music.enableAmbience();
// Clear a search first, then allow Escape to close the underlying menu.
window.addEventListener("keydown",event=>{
  if(event.key!=="Escape"||event.isComposing)return;
  const search=event.target.closest?.(".visitor-menu input[type=search]");
  if(!search?.value)return;
  event.preventDefault();event.stopImmediatePropagation();
  search.parentNode.querySelector(".menu-clear").click();
},true);
const bindExperience=experience(()=>viewer,()=>shows,openRoom,menu,privatePreview);
visit.addEventListener("showhud",()=>{if(!viewer?.touring)revealControls();});
if(privatePreview || new URLSearchParams(location.search).has("studio-preview")){
  document.querySelectorAll(".museum-office").forEach(office=>office.hidden=true);
}else if(location.pathname.startsWith("/public/")){
  document.querySelectorAll("[data-office-home]").forEach(link=>link.href="/");
  document.querySelectorAll(".museum-office a[download]").forEach(link=>link.hidden=true);
  $("visitOffice").hidden=true;
}
window.addEventListener("pageshow",event=>{
  if(!event.persisted)return;
  for(const office of document.querySelectorAll(".museum-office[open]")){
    if(office.contains(document.activeElement))office.querySelector("summary").focus({preventScroll:true});
    office.open=false;
  }
});
let previewWork;
async function loadExhibitions() {
  if (embeddedPreview) {
    return new Promise(resolve=>{
      window.addEventListener("message",function receive(e) {
        if(e.origin!==location.origin || e.source!==parent || !Array.isArray(e.data?.galleryPreview))return;
        window.removeEventListener("message",receive);
        previewWork=e.data.work;
        resolve(e.data.galleryPreview);
      });
      parent.postMessage("galleryPreviewReady",location.origin);
    });
  }
  const response=await fetch("exhibitions.json",{cache:"no-store"});
  if(!response.ok)throw Error("展覽資料暫時無法讀取");
  return (await response.json()).filter(valid);
}

// Keep existing exhibition bookmarks and express an individual room independently of its title.
function visitUrl(show, room, view, work) {
  const url=new URL(location.href);
  for (const key of ["room","view","work","tour","fromShow","fromRoom","light"]) url.searchParams.delete(key);
  if(room && show && roomsOf(show).some(([other])=>other!==room))url.searchParams.set("room",room);
  if(view)url.searchParams.set("view",view);
  if(work)url.searchParams.set("work",work);
  url.hash=show ? encodeURIComponent(show.id) : "";
  return url;
}
// Only create media elements for a catalogue the visitor actually opened.
function clearMedia(container) {
  for(const element of container.querySelectorAll("img[src], video[src], audio[src]")) {
    if(element instanceof HTMLMediaElement) {
      element.pause();
      element.removeAttribute("src");
      element.removeAttribute("poster");
      element.load();
    } else element.removeAttribute("src");
  }
}
function showCatalogue(visible) {
  $("catalogueOffice").open=false;
  const hero=document.querySelector(".hero");
  if(visible)drawCatalogue();
  else {
    clearMedia(hero);
    clearMedia($("cards"));
    $("cards").replaceChildren();
    if($("detail").open)$("detail").close();
    clearMedia($("content"));
    $("content").replaceChildren();
  }
  for(const el of [hero,$("exhibits"),$("works"),$("cards"),$("worksLink")])el.hidden=!visible;
}
let lastRoute;
let roomRequest;
let publicDirectory;
let directoryDate, dateTimer, lastLobbyCheck=0, checkingLobby=false;
function inLobby(){
  return !privatePreview && !document.hidden && !$("hallEntrance").hidden &&
    !incomingDoor && !roomRequest && !museumTrip && !$("hallEntrance").matches(".portal-approach,.portal-walking,.portal-outgoing");
}
// Cancel the catalogue and its full-file fallback together, including
// the interval before pagehide while WebKit waits for another document.
async function readDirectory(refresh=false){
  const transfer=new AbortController();
  const cancel=()=>transfer.abort();
  window.addEventListener("beforeunload",cancel);
  window.addEventListener("pagehide",cancel);
  try{return await fetchDirectory(transfer.signal,refresh);}
  finally{
    window.removeEventListener("beforeunload",cancel);
    window.removeEventListener("pagehide",cancel);
  }
}
async function syncLobby(force=false){
  if(!publicDirectory || checkingLobby || !inLobby() || (!force && Date.now()-lastLobbyCheck<10000))return;
  checkingLobby=true;
  const previous=publicDirectory;
  try{
    const next=await readDirectory(true);
    if(!inLobby() || previous!==publicDirectory)return;
    lastLobbyCheck=Date.now();
    if(!next.etag || next.etag!==previous.etag)installDirectory(next);
  } catch { /* Keep the last confirmed sign during a temporary outage. */ }
  finally{checkingLobby=false;}
}
setInterval(()=>syncLobby(true),30000);
window.addEventListener("focus",()=>syncLobby());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)syncLobby(true);});
let collectionReady=false;
const doors=[];
let incomingDoor;
function loadRoomRenderer(show) {
  return show?.id==="cinema"?import("./cinema.js?v=zen179"):import("./gallery.js?v=motion194");
}
// Reuse a small public wall response only for its own directory revision.
// A directory refresh creates new row objects, so stale arrivals cannot replace new shows.
const preparedWalls=new WeakMap();
function preparedRoom(id){
  const show=doors.find(d=>d.show.id===id)?.show;
  return show?.works ? show : preparedWalls.get(show);
}
function prepareRooms(){
  loadRoomRenderer().catch(()=>{});
  if(!publicDirectory || privatePreview || navigator.connection?.saveData)return;
  let remaining=192*1024;
  for(const {show} of doors.slice(0,2)){
    const size=show.wall?.size ?? show.size;
    if(Array.isArray(show.works) || !Number.isSafeInteger(size) || size>remaining)continue;
    remaining-=size;
    if(preparedWalls.has(show))continue;
    const pending=fetchShow(publicDirectory,show,AbortSignal.timeout?.(8000))
      .then(result=>result.directory ? null : result).catch(()=>null);
    preparedWalls.set(show,pending);
  }
}
const lobby=lobbyPage(door=>{
  if(door.walking){
    // The browser's Back command uses the same door as the walk out.
    history.replaceState(null,"",arcadeUrl({showId:door.show.id,room:door.room}));
    lastRoute=location.href;
  }
  incomingDoor=door;
  openRoom(door.show,door.room);
},prepareRooms,(zone,replace=false,view)=>{
  if(privatePreview || roomRequest || incomingDoor || !lobby.active || lobby.crossing)return;
  // Record an actual crossing without rebuilding the scene under the moving visitor.
  const url=entranceUrl(zone==="lobby");
  const light=new URLSearchParams(location.search).get("light");
  if(light && (view==="mountain" || view==="boulevard" || walkingViews.has(view)))url.searchParams.set("light",light);
  if(view)url.searchParams.set("view",view);
  if(url.href!==location.href){
    if(replace)history.replaceState(null,"",url);
    else history.pushState(null,"",url);
  }
  lastRoute=location.href;
},music,preparedRoom,openPlace);
function showEntrance() {
  if(museumTrip || tourScreen)finishTourPresentation();
  $("collection-status")?.remove();
  if(publicDirectory && !lobbyLoad)loadLobbyWorks(publicDirectory);
  const zone=new URLSearchParams(location.search).get("entry")==="lobby" ? "lobby" : "grounds";
  if(!incomingDoor && visit.hidden && lobby.follow(zone)){
    offerTourLaunch($("hallEntrance"),doors.length);
    return;
  }
  const expanded=visit.classList.contains("expanded");
  const exit=leave();
  incomingDoor=null;
  music.setRoom(null);
  lobby.close();
  showCatalogue(false);
  $("hallEntrance").hidden=false;
  document.title="展場大廳｜虛擬策展工作室";
  $("entranceLink").setAttribute("aria-current","page");
  lobby.open(doors,zone,exit,expanded);
  offerTourLaunch($("hallEntrance"),doors.length);
  syncLobby();
}
function restorePageFocus(target,exit) {
  const focus=()=>{if(target.getClientRects().length)target.focus({preventScroll:true});};
  if(exit)exit.then(()=>requestAnimationFrame(focus));
  else focus();
}
function displayShow(show,room,work,catalogue) {
  if(!museumTrip && tourScreen)finishTourPresentation();
  if(museumTrip && (catalogue || work || !isTourRoom(show.id,room || roomsOf(show)[0]?.[0])))finishTourPresentation();
  // The menu, a wall sign, a history entry and a physical doorway all
  // cross the same visible lobby. Only a walk uses the doorway camera.
  const throughDoor=lobby.active && !catalogue;
  const walking=throughDoor && incomingDoor?.show.id===show.id &&
    (!room || incomingDoor.room===room) && !work && incomingDoor.walking;
  incomingDoor=null;
  if(throughDoor)$("portalWait").querySelector("[role=status]").textContent=(room || show.title)+"載入中…";
  const expanded=throughDoor ? lobby.hold() : lobby.close();
  $("hallEntrance").hidden=!throughDoor;
  $("entranceLink").removeAttribute("aria-current");
  if(current!==show) {
    current=show;
    $("shows").value=$("visitShows").value=String(shows.indexOf(show));
    draw();
  }
  music.setRoom(show,!catalogue && show.id!=="cinema");
  if(room && show.works.some(a=>a.room===room))$("room").value=room;
  else $("room").selectedIndex=0;
  document.title=show.title+"｜虛擬策展工作室";
  if(catalogue) {
    const exit=leave(true);
    showCatalogue(true);
    restorePageFocus($("enter"),exit);
    window.scrollTo(0,0);
  } else {
    showCatalogue(false);
    if(expanded)visit.classList.add("expanded");
    if(wing($("room").value)==="書法展廳" && !document.querySelector("link[data-study-garden]")){
      const link=document.createElement("link");
      link.rel="preload";link.as="image";link.crossOrigin="anonymous";link.fetchPriority="high";
      link.href=new URL("./materials/study-garden-preview.webp",import.meta.url).href;
      link.dataset.studyGarden="";document.head.append(link);
    }
    enter(work,throughDoor,walking);
  }
}
async function applyRoute() {
  if(publicDirectory && directoryDate!==today()) {
    installDirectory(publicDirectory);
    if(location.hash && (!current || !valid(current)))lastRoute=undefined;
  }
  if(lastRoute===location.href || privatePreview)return;
  if(!collectionReady && location.hash && location.hash!=="#entrance")return;
  const target=location.href;
  lastRoute=target;
  roomRequest?.abort();
  roomRequest=null;
  const params=new URLSearchParams(location.search);
  const catalogueAnchor=["#exhibits","#works"].includes(location.hash);
  let show=catalogueAnchor ? shows.find(s=>s.id===current?.id) || shows.find(s=>!s.unlisted) :
    shows.find(s=>"#"+encodeURIComponent(s.id)===location.hash);
  const roomLink=location.hash && location.hash!=="#entrance" && !catalogueAnchor;
  if(roomLink && !show && !publicDirectory?.shows.some(s=>"#"+encodeURIComponent(s.id)===location.hash)){
    // A link can be newer than a tab's directory. Check once before
    // treating it as unavailable, and never apply a superseded response.
    const request=new AbortController();
    roomRequest=request;
    try{
      const fresh=await readDirectory(true);
      if(request.signal.aborted || location.href!==target)return;
      installDirectory(fresh);
      show=shows.find(s=>"#"+encodeURIComponent(s.id)===location.hash);
    }catch{
      if(!request.signal.aborted && location.href===target)collectionStatus("展覽資料暫時無法讀取",true);
      return;
    }finally{if(roomRequest===request)roomRequest=null;}
  }
  if(!show || !valid(show)){
    if(roomLink){
      history.replaceState(null,"",entranceUrl(true));
      lastRoute=location.href;
    }
    showEntrance();
    if(roomLink)$("hallStatus").textContent="此展覽目前未開放，請選擇其他展覽。";
    return;
  }
  if(!Array.isArray(show.works)){
    // Invalidate pending reveals before awaiting the new room bytes.
    // A late first frame must not hide this destination's loading state.
    ++seq;
    if(!catalogueAnchor && params.get("view")!=="works")loadRoomRenderer(show).catch(()=>{});
    const fromLobby=lobby.active;
    const wait=fromLobby ? $("portalWait") : $("roomWait");
    const loading=(params.get("room") || show.title)+"載入中…";
    if(!fromLobby && !catalogueAnchor && params.get("view")!=="works")wait.hidden=false;
    const showProgress=text=>{wait.querySelector("[role=status]").textContent=text;};
    showProgress(loading);
    if(fromLobby)lobby.hold();
    const request=new AbortController();
    roomRequest=request;
    try {
      const prepared=await preparedWalls.get(show);
      if(request.signal.aborted || lastRoute!==target)return;
      const result=prepared || await fetchShow(publicDirectory,show,request.signal,(received,total)=>{
        if(total>0 && received<total && !request.signal.aborted && lastRoute===target)showProgress(loading+" "+Math.floor(received/total*100)+"%");
      });
      if(request.signal.aborted || location.href!==target || lastRoute!==target)return;
      if(result.directory)installDirectory(result.directory);
      // A direct URL loads this wall before the lobby warms its doors.
      // Share that response with the matching directory row only.
      else if(!prepared && result.show)preparedWalls.set(show,Promise.resolve(result));
      const index=shows.findIndex(s=>s.id===show.id);
      show=index<0 ? null : result.show;
      if(show)shows[index]=show;
      if(!show || !valid(show) || (params.get("room") && !roomsOf(show).some(([room])=>room===params.get("room")))){
        history.replaceState(null,"",entranceUrl(true));
        lastRoute=undefined;
        return applyRoute();
      }
    }catch{
      if(!request.signal.aborted && location.href===target && lastRoute===target)collectionStatus("這個展覽暫時無法讀取",true);
      return;
    }finally{if(roomRequest===request)roomRequest=null;}
  }
  displayShow(show,params.get("room"),params.get("work"),catalogueAnchor || params.get("view")==="works");
  if(location.hash==="#works")$("works").scrollIntoView();
}
function go(url) {
  if(url.href!==location.href)history.pushState(null,"",url);
  applyRoute();
}
function openRoom(show,room,work) {
  if(privatePreview)displayShow(show,room,work,false);
  else go(visitUrl(show,room,null,work));
}
function openCatalogue() {
  if(privatePreview)displayShow(current,$("room").value,null,true);
  else go(visitUrl(current,$("room").value,"works"));
}
function linkAction(event,action) {
  if(event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
  event.preventDefault();
  action();
}
function drawEntrance() {
  const list=$("hallList");
  list.replaceChildren();
  doors.length=0;
  for(const show of shows) {
    if(show.unlisted)continue;
    const sections=roomsOf(show);
    if(sections.length){
      const room=sections[0][0],name=show.title;
      const count=sections.reduce((total,entry)=>total+entry[1],0);
      const subtitle=show.id==="cinema"?count+" 部影片":count+" 件作品"+(sections.length>1?" · "+sections.length+" 個分區":"");
      doors.push({show,room,title:name,subtitle,sections});
      const card=node("a"), caption=node("div");
      card.className="hall-door";card.dataset.show=show.id;card.dataset.room=room || "";
      card.href=visitUrl(show,room);
      card.setAttribute("aria-label","進入"+name);
      const doorIndex=doors.length-1;
      card.onclick=e=>linkAction(e,()=>{if(!lobby.choose(doorIndex))openRoom(show,room);});
      caption.className="hall-caption";
      caption.append(node("strong",name),node("span",subtitle));
      const arrow=node("span");
      arrow.className="door-action";
      arrow.setAttribute("aria-hidden","true");
      card.append(caption,arrow);list.append(card);
    }
  }
  $("hallStatus").textContent=list.childElementCount ? "" : "目前休展，仍可參觀園區與大廳。";
  $("museumTour").disabled=!doors.length;
  lobby.setRooms(doors);
  if(!$("hallEntrance").hidden){
    if($("hallEntrance").dataset.zone==="lobby" && !navigator.connection?.saveData)prepareRooms();
    offerTourLaunch($("hallEntrance"),doors.length);
  }
}
function arcadeUrl(door){
  const url=entranceUrl(true);
  url.searchParams.set("view","arcade");
  url.searchParams.set("fromShow",door.showId);
  url.searchParams.set("fromRoom",door.room);
  return url;
}
function entranceUrl(inside){
  const url=visitUrl();
  url.searchParams.set("entry",inside?"lobby":"grounds");
  return url;
}
function openPlace(id){
  if(privatePreview)return;
  const inside=["lobby","upper","arcade"].includes(id);
  if(!inside && !isGardenView(id) && !walkingViews.has(id) && !["grounds","air","ring","grove","fireflies","lookout"].includes(id))return;
  const url=entranceUrl(inside);
  if(id!=="grounds" && id!=="lobby")url.searchParams.set("view",id);
  const light=new URLSearchParams(location.search).get("light");
  if(!inside && light && id!=="fireflies")url.searchParams.set("light",light);
  // Reselecting the same place after walking away should bring it back into view.
  if(url.href===location.href)lastRoute=undefined;
  go(url);
}
$("entranceLink").href=entranceUrl(false);
$("entranceLink").onclick=e=>linkAction(e,()=>go(entranceUrl(false)));
$("backToGrounds").href=entranceUrl(false);
$("backToGrounds").onclick=e=>linkAction(e,()=>go(entranceUrl(false)));
$("backToEntrance").onclick=()=>go(entranceUrl(true));
$("portalBack").onclick=()=>history.back();
$("worksLink").onclick=e=>linkAction(e,()=>$("works").scrollIntoView());
window.addEventListener("popstate",applyRoute);
window.addEventListener("hashchange",applyRoute);

function collectionStatus(message, retry) {
  incomingDoor=null;
  if(museumTrip || tourScreen)finishTourPresentation();
  lobby.close();leave(true);
  showCatalogue(false);
  $("hallEntrance").hidden=true;
  const panel=$("collection-status") || node("section");
  panel.id="collection-status";
  panel.setAttribute("role","status");
  panel.replaceChildren(node("h1",message));
  if(retry) {
    const button=node("button","重新載入展覽");
    button.onclick=()=>{
      button.disabled=true;
      button.textContent="正在讀取…";
      lastRoute=undefined;
      openCollection();
    };
    panel.append(button);
  }
  if(!privatePreview) {
    const back=node("a","返回大廳");
    back.href=entranceUrl(true);
    back.onclick=e=>linkAction(e,()=>go(entranceUrl(true)));
    panel.append(back);
  }
  document.querySelector("main").prepend(panel);
}

function bindShowControls() {
  const selected=shows.findIndex(show=>show.id===current?.id);
  for(const control of [$("shows"),$("visitShows")]) {
    control.replaceChildren(...shows.flatMap((s,i)=>s.unlisted && i!==selected ? [] : [new Option(s.title,i)]));
    if(selected>=0)control.value=String(selected);
    control.onchange=()=>{
      const show=shows[Number(control.value)], catalogue=control===$("shows");
      if(privatePreview)displayShow(show,null,null,catalogue);
      else go(visitUrl(show,null,catalogue ? "works" : null));
    };
  }
}
let lobbyLoad;
function loadLobbyWorks(catalogue){
  lobbyLoad?.abort();
  const row=catalogue.shows.find(s=>s.id===lobbyId && valid(s));
  if(!row){lobby.setExhibition(null);return;}
  const request=lobbyLoad=new AbortController();
  fetchShow(catalogue,row,request.signal).then(({show,directory})=>{
    if(request.signal.aborted || catalogue!==publicDirectory)return;
    if(directory){installDirectory(directory);return;}
    lobby.setExhibition(show && valid(show)?show:null);
  }).catch(()=>{
    if(!request.signal.aborted)setTimeout(()=>{
      if(!request.signal.aborted && catalogue===publicDirectory)loadLobbyWorks(catalogue);
    },15000);
  });
}
function installDirectory(catalogue) {
  lastLobbyCheck=Date.now();
  publicDirectory=catalogue;
  directoryDate=today();
  clearTimeout(dateTimer);
  const midnight=Date.parse(directoryDate+"T00:00:00+08:00")+86400000;
  dateTimer=setTimeout(refreshDates,Math.max(1,midnight-Date.now()+50));
  // A direct exhibition link only needs its own record. The foyer
  // retrieves its walls when it becomes the destination.
  if(lobby.active || lobbyLoad)loadLobbyWorks(catalogue);
  shows=catalogue.shows.filter(s=>s.id!==lobbyId && valid(s) && roomsOf(s).length);
  collectionReady=true;
  $("collection-status")?.remove();
  $("backToEntrance").parentElement.hidden=$("entranceLink").hidden=privatePreview;
  bindShowControls();
  if(!privatePreview)drawEntrance();
}
function refreshDates() {
  if(publicDirectory && today()!==directoryDate)applyRoute();
}
window.addEventListener("pageshow",event=>{
  // A page restored from the back/forward cache may have left before
  // receiving its first catalogue. Reopen it without reloading the scene.
  if(event.persisted && !privatePreview && !publicDirectory)openCollection();
  else refreshDates();
});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshDates();});

async function openCollection() {
  $("reloadDirectory").hidden=true;
  $("hallStatus").textContent="正在讀取展覽…";
  if(!collectionReady && !privatePreview)lobby.setRooms([], "loading");
  try {
    if(privatePreview){
      const local=await loadExhibitions();
      if(local[0]?.id===lobbyId){
        collectionReady=true;
        leave();showCatalogue(false);
        $("collection-status")?.remove();
        $("hallStatus").textContent="正在預覽大廳草稿";
        $("museumTour").disabled=true;
        $("lobbyDirectory").hidden=true;
        lobby.setExhibition(local[0],previewWork);
        $("hallEntrance").hidden=false;
        lobby.open([],"lobby");
        lobby.setRooms([]);
        return;
      }
      // Draft previews also include exhibitions outside their public dates.
      shows=local.filter(show=>show.works?.length || show.id==="cinema");
      collectionReady=true;
      if(!shows.length){collectionStatus("目前休展",false);return;}
      $("collection-status")?.remove();
      $("backToEntrance").parentElement.hidden=$("entranceLink").hidden=true;
      bindShowControls();
      displayShow(shows[0],null,previewWork || new URLSearchParams(location.search).get("work"),false);
    }else{
      installDirectory(await readDirectory());
      applyRoute();
    }
  } catch {
    if(!privatePreview && (!location.hash || location.hash==="#entrance")){
      $("hallStatus").textContent="展覽清單暫時無法讀取，仍可參觀園區與大廳。";
      $("reloadDirectory").hidden=false;
      lobby.setRooms([], "error");
    }else collectionStatus("展覽資料暫時無法讀取",!embeddedPreview);
  }
}
$("reloadDirectory").onclick=openCollection;
let museumTrip=null, tourScreen=null;
const launchQuery=new URLSearchParams(location.search);
let invitedUrl=!privatePreview && !["#exhibits","#works"].includes(location.hash)
  && launchQuery.get("tour")==="1" && launchQuery.get("view")!=="works" ? location.href : null;
function offerTourLaunch(surface,hasWorks){
  const button=tourLaunch;
  if(!hasWorks || invitedUrl!==location.href){
    if(button.parentElement===surface)button.hidden=true;
    return;
  }
  button.textContent=surface===visit ? "開始全螢幕導覽" : "開始全館導覽";
  if(button.parentElement!==surface)surface.append(button);
  button.hidden=false;
}
function dismissLaunch(){
  invitedUrl=null;tourLaunch.hidden=true;
}
tourLaunch.onclick=()=>(tourLaunch.parentElement===visit ? $("startRoomTour") : $("museumTour")).click();
document.addEventListener("pointerdown",e=>{
  if(!tourLaunch.hidden && !tourLaunch.contains(e.target))dismissLaunch();
},true);
$("stage").addEventListener("gallerynavigate",dismissLaunch);
function isTourRoom(showId,room) {
  const stop=museumTrip?.rooms[museumTrip.index];
  return stop && stop.id===showId && stop.room===room;
}
function tourFullscreen() {
  if(tourScreen || document.fullscreenElement || visit.classList.contains("expanded"))return;
  const request={native:false};
  tourScreen=request;
  try {
    const full=document.documentElement.requestFullscreen({navigationUI:"hide"});
    full.then(()=>{
      if(tourScreen===request)request.native=true;
      else if(!tourScreen && document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});
    }).catch(()=>{if(tourScreen===request)visit.classList.add("expanded");});
  } catch {visit.classList.add("expanded");}
}
function finishTourPresentation() {
  museumTrip=null;
  const owned=tourScreen;
  tourScreen=null;
  if(owned){
    visit.classList.remove("expanded");
    if(document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});
  }
}
document.addEventListener("fullscreenchange",()=>{
  if(tourScreen?.native && !document.fullscreenElement){viewer?.endTour();finishTourPresentation();}
});
function openTourRoom() {
  const stop=museumTrip?.rooms[museumTrip.index];
  const i=stop ? doors.findIndex(d=>d.show.id===stop.id && d.room===stop.room) : -1;
  if(i<0){
    const entry=doors.find(d=>d.show.id===stop?.id);
    if(entry)openRoom(entry.show,stop.room);
    else finishTourPresentation();
    return;
  }
  if(!lobby.choose(i))openRoom(doors[i].show,doors[i].room);
}
$("museumTour").onclick=()=>{
  if(!doors.length)return;
  dismissLaunch();
  const rooms=doors.filter(d=>d.show.id!=="cinema").flatMap(d=>roomsOf(d.show).map(([room])=>({id:d.show.id,room})));
  if(!rooms.length)return void lobby.choose(0);
  museumTrip={rooms,index:0};
  tourFullscreen();
  const trip=museumTrip;
  if(!lobby.walkToFirstRoom(()=>{if(museumTrip===trip)openTourRoom();},finishTourPresentation))openTourRoom();
};
$("startRoomTour").onclick=()=>{
  if(!viewer)return;
  const firstWork=invitedUrl===location.href ? launchQuery.get("work") : null;
  dismissLaunch();
  menu(false);
  if(!$("tourBar").hidden){viewer.pauseTour(false);return;}
  tourFullscreen();viewer.startTour(firstWork);
};
$("tourPause").onclick=()=>viewer?.pauseTour(visit.classList.contains("tour-playing"));
$("tourNext").onclick=()=>viewer?.nextTourStop();
$("tourStop").onclick=()=>{viewer?.endTour();finishTourPresentation();};
$("stage").addEventListener("gallerytour",({detail:{state,index,position=index,count}})=>{
  const active=state==="playing" || state==="paused";
  const entering=active && !visit.classList.contains("tour-active");
  visit.classList.toggle("tour-active",active);
  visit.classList.toggle("tour-playing",state==="playing");
  $("tourBar").hidden=!active;
  $("tourCount").textContent=(position+1)+" / "+count;
  $("tourCount").setAttribute("aria-label","第 "+(position+1)+" 站，共 "+count+" 站");
  $("tourPause").textContent=state==="playing" ? "暫停" : "繼續";
  const nextHall=museumTrip && museumTrip.index+1<museumTrip.rooms.length;
  $("tourNext").textContent=position+1<count ? "下一站" : nextHall ? "下一廳" : "完成";
  $("startRoomTour").textContent=active ? "繼續導覽" : "自動導覽";
  if(active){
    if(state==="paused" || entering)revealControls();
    $("tourNotice").textContent=(state==="paused" ? "已暫停，" : "")+"第 "+(position+1)+" 站，"+$("focusTitle").textContent;
  } else if(state==="finished" && museumTrip && museumTrip.index+1<museumTrip.rooms.length) {
    const trip=museumTrip;
    trip.index++;
    queueMicrotask(()=>{if(museumTrip===trip)openTourRoom();});
  } else {
    $("tourNotice").textContent=state==="finished" ? "導覽完畢" : "已結束自動導覽";
    finishTourPresentation();
    quietNavigation();
  }
});
const guide=visitorGuide(()=>{
  if(!visit.hidden && visit.classList.contains("screening"))return {zone:"catalogue"};
  if(!collectionReady && (["#exhibits","#works"].includes(location.hash) || new URLSearchParams(location.search).get("view")==="works"))return {zone:"catalogue"};
  if(!visit.hidden && !visit.inert)return {zone:"room",controller:viewer,tourAvailable:!$("startRoomTour").disabled};
  if(!$("hallEntrance").hidden)return {zone:$("hallEntrance").dataset.zone,controller:lobby.controller,tourAvailable:doors.length>0};
  return {zone:"catalogue"};
},zone=>(zone==="room" ? $("startRoomTour") : $("museumTour")).click());
visitorMenus({
  directory:()=>doors, current:()=>visit.hidden?null:current, openPlace,
  enter:openRoom, works:show=>go(visitUrl(show,null,"works")), guide, menu, music, privatePreview
});
applyRoute();
openCollection();
