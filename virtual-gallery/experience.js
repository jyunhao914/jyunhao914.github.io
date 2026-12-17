import {plan} from "./space-model.js?v=museum98";
import {openReader} from "./reading-room.js?v=museum98";
import {ambience} from "./soundscape.js?v=museum98";
const by=id=>document.getElementById(id);
const key="museum.visit.v1";
let options={quality:"自動",right:false,resume:true};
try{Object.assign(options,JSON.parse(localStorage.getItem(key)));}catch{}
const persist=()=>{try{localStorage.setItem(key,JSON.stringify(options));}catch{}};
let pending;
export function experience(viewer,shows,openRoom,menu,preview){
  const quality=by("quality"),right=by("hand"),resume=by("rememberVisit"),sound=by("ambience");
  function sync(){
    document.body.classList.toggle("right-hand",options.right);
    viewer()?.setQuality(options.quality);
    right.checked=options.right;quality.value=options.quality;resume.checked=options.resume;
    persist();
  }
  right.onchange=()=>{options.right=right.checked;sync();};
  quality.onchange=()=>{options.quality=quality.value;sync();};
  sound.onchange=async()=>{try{await ambience(sound.checked);}catch{sound.checked=false;}};
  resume.onchange=()=>{options.resume=resume.checked;if(!options.resume)delete options.last;sync();};
  resume.closest("label").hidden=preview;
  sync();
  const button=by("resumeVisit");
  by("lobbyDirectory").addEventListener("click",()=>{
    const last=options.last,show=shows().find(s=>s.id===last?.show);
    button.hidden=!show||!options.resume||preview;
    if(button.hidden)return;
    button.textContent="繼續參觀 · "+last.room;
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
    if(pending?.show===show.id&&pending.room===room)controller.resume(pending.pose);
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
    stage.addEventListener("gallerytour",({detail})=>{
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
