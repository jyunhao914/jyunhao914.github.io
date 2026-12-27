import {plan} from "./space-model.js?v=museum98";
import {openReader} from "./reading-room.js?v=museum99";
import {ambience,ambienceRunning,ambientVolume} from "./soundscape.js?v=reserve171";
const by=id=>document.getElementById(id);
const key="museum.visit.v1";
let options={quality:"自動",right:false,resume:true};
try{Object.assign(options,JSON.parse(localStorage.getItem(key)));}catch{}
const persist=()=>{try{localStorage.setItem(key,JSON.stringify(options));}catch{}};
if(!["自動","極致","高畫質","流暢"].includes(options.quality))
  options.quality=options.quality==="省電"?"流暢":"自動";
let pending;

function quietView(){
  let active,timer;
  const exit=by("showPanels");
  function reveal(){
    if(!active)return;
    exit.classList.remove("sleep");clearTimeout(timer);
    timer=setTimeout(()=>exit.classList.add("sleep"),2200);
  }
  function close(){
    if(!active)return;
    active.classList.remove("art-only");
    if(!active.hidden)active.querySelector("canvas")?.focus({preventScroll:true});
    active=null;exit.hidden=true;clearTimeout(timer);
  }
  by("hidePanels").onclick=()=>{
    by("quickClose").click();
    active=by("visit").hidden?by("hallEntrance"):by("visit");
    active.append(exit);exit.hidden=false;
    active.classList.add("art-only");reveal();
  };
  exit.onclick=close;
  for(const type of ["pointermove","pointerdown","wheel"])
    window.addEventListener(type,reveal,{passive:true,capture:true});
  window.addEventListener("keydown",event=>{
    if(!active || document.querySelector("dialog[open]"))return;
    if(event.key==="Escape" || event.key==="Tab"){
      close();event.preventDefault();event.stopImmediatePropagation();
    }else reveal();
  },true);
  const watch=new MutationObserver(()=>{if(active?.hidden || active?.inert)close();});
  for(const id of ["visit","hallEntrance"])watch.observe(by(id),{attributes:true,attributeFilter:["hidden","inert"]});
}
function setupSound(preview){
  const sound=by("ambience"),volume=by("ambientVolume");
  if(preview || new URLSearchParams(location.search).has("studio-preview") ||
    !(window.AudioContext||window.webkitAudioContext)){
    sound.closest("label").hidden=true;
    if(volume)volume.closest("label").hidden=true;
    return;
  }
  sound.checked=options.ambience!==false;
  function setVolume(){
    ambientVolume(Number(volume.value));
    volume.setAttribute("aria-valuetext",volume.value+"%");
  }
  if(volume){
    volume.value=Number.isFinite(options.ambientVolume)?options.ambientVolume:50;
    volume.disabled=!sound.checked;
    setVolume();
    volume.oninput=()=>{
      setVolume();
      options.ambientVolume=Number(volume.value);
      persist();
    };
  }

  // Mouse activates on press. Touch browsers require the release, and
  // a real keyboard event should also work for a keyboard-only visitor.
  function activate(){
    // A phone can interrupt output after the first unlock. On the next
    // gesture resume the existing mixer, keeping the visitor's settings.
    if(!sound.checked || document.hidden || ambienceRunning())return;
    ambience(true).catch(()=>{});
  }
  function unlock(event){
    if(!event.isTrusted || event.repeat || event.ctrlKey || event.metaKey || event.altKey)return;
    if(event.type==="pointerdown" && event.pointerType!=="mouse")return;
    if(event.target.closest?.("label")?.contains(sound))return;
    activate();
  }
  for(const type of ["pointerdown","pointerup","touchend","keydown","click"])
    window.addEventListener(type,unlock,{capture:true,passive:true});
  sound.onchange=()=>{
    options.ambience=sound.checked;
    if(volume)volume.disabled=!sound.checked;
    persist();
    if(sound.checked)activate();
    else ambience(false).catch(()=>{});
  };
}

export function experience(viewer,shows,openRoom,menu,preview){
  quietView();
  const quality=by("quality"),right=by("hand"),resume=by("rememberVisit");
  function sync(){
    document.body.classList.toggle("right-hand",options.right);
    viewer()?.setQuality(options.quality);
    right.checked=options.right;quality.value=options.quality;resume.checked=options.resume;
    persist();
  }
  right.onchange=()=>{options.right=right.checked;sync();};
  quality.onchange=()=>{options.quality=quality.value;sync();};
  setupSound(preview);
  resume.onchange=()=>{options.resume=resume.checked;if(!options.resume)delete options.last;sync();};
  resume.closest("label").hidden=preview;
  sync();
  const button=by("resumeVisit");
  by("lobbyDirectory").addEventListener("click",()=>{
    const last=options.last,show=shows().find(s=>s.id===last?.show);
    button.hidden=!show||!options.resume||preview;
    if(button.hidden)return;
    button.textContent=last.pose?.tour ? "繼續導覽 · "+last.room+" 第 "+(last.pose.tour.stop+1)+" 站" : "繼續參觀 · "+last.room;
    button.onclick=()=>{
      pending=last;by("lobbyDirectoryPanel").close();openRoom(show,last.room);
    };
  });
  const map=by("museumMap");
  by("closeMap").onclick=()=>{map.hidden=true;};
  const stage=by("stage");
  stage.addEventListener("routeblocked",()=>{
    map.hidden=false;map.querySelector("output").textContent="此處無法通行，請另選位置。";
  });
  window.addEventListener("keydown",e=>{
    if(e.key!=="Escape" || by("visit").hidden || document.querySelector("dialog[open]") || !by("quickPanel").hidden)return;
    if(!by("visitMenu").hidden)menu(false);
    else if(!map.hidden)map.hidden=true;
    else if(viewer()?.touring)return;
    else if(viewer()?.canBack)viewer().back();
    else return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  by("visit").addEventListener("pointermove",e=>{
    if(e.pointerType==="mouse"&&!e.buttons&&!e.target.closest("dialog"))by("visit").dispatchEvent(new Event("showhud"));
  },{passive:true});
  return function bind(controller,show,works,signal){
    const room=works[0]?.room,canvas=map.querySelector("canvas"),notice=map.querySelector("output");
    const focus=()=>works[controller.facingWork()]||works[0];
    controller.setQuality(options.quality);
    const saved=pending?.show===show.id&&pending.room===room ? pending.pose : null;
    if(saved)controller.resume(saved);
    pending=null;
    const audio=new Audio();audio.preload="none";
    let track;
    const anchor=()=>{if(!preview && options.resume && !by("visit").inert){
      options.last={show:show.id,room,pose:controller.pose()};persist();
    }};
    let locate;
    const paint=()=>{
      if(map.hidden)return;
      locate=plan(canvas,controller.size,works,controller.fixtures,focus(),works[0]?.space?.entry,controller.pose());
    };
    const interval=setInterval(paint,120),save=setInterval(anchor,3500);
    window.addEventListener("pagehide",anchor,{signal});
    const quitAudio=()=>{audio.pause();track=null;audio.removeAttribute("src");};
    // The explicit resume action restarts this stop, keeping the original
    // order instead of replaying earlier works after the last stop.
    if(saved?.tour && works.some(a=>a.id===saved.work&&a.guide?.include!==false)){
      controller.ready.then(()=>{
        if(!signal.aborted)controller.startTour(saved.tour.first,saved.work);
      });
    }
    stage.addEventListener("gallerytour",({detail})=>{
      anchor();
      const {index,state}=detail,a=works[index];
      if(state==="paused"){audio.pause();return;}
      if(state!=="playing"){quitAudio();return;}
      if(track!==a){
        quitAudio();track=a;
        if(a?.voice&&a.guide?.voice!==false)audio.src=a.voice;
      }
      if(audio.hasAttribute("src"))audio.play().catch(()=>{});
    },{signal});
    signal.addEventListener("abort",()=>{
      anchor();clearInterval(save);clearInterval(interval);map.hidden=true;notice.textContent="";
      quitAudio();
    },{once:true});
    by("showMap").onclick=()=>{menu(false);map.hidden=false;notice.textContent="";paint();};
    canvas.onclick=e=>{
      const p=locate(e);
      notice.textContent=controller.walkTo(p)?"":"此處無法通行，請另選位置。";
    };
    by("backPosition").onclick=()=>{menu(false);controller.back();};
    by("freeWalk").onclick=()=>{menu(false);controller.freeWalk();};
    const art=by("studyArt");
    art.disabled=!works.some(a=>a.type==="圖片"&&a.src);
    art.onclick=()=>{
      menu(false);controller.pauseTour(true);
      const reader=openReader(by("visit"),works,focus(),signal,controller.original);
      controller.setPaused(true);
      reader.addEventListener("close",()=>{if(!signal.aborted)controller.setPaused(false);},{once:true});
    };
  };
}
