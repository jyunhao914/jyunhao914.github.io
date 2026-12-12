import {directNavigation} from "./direct-navigation.js?v=control79";
const storageKey="virtual-gallery.visitor-controls";
const defaults={keyboard:1,joystick:1,landmarks:true,welcomed:false};
export const preferences={...defaults};
try {
  const saved=JSON.parse(localStorage.getItem(storageKey) || "{}");
  for(const name of ["keyboard","joystick"]) {
    if(Number.isFinite(saved?.[name]))preferences[name]=Math.max(.5,Math.min(8,saved[name]));
  }
  for(const name of ["welcomed","landmarks"]) {
    if(typeof saved?.[name]==="boolean")preferences[name]=saved[name];
  }
} catch {}

function save() {
  try {localStorage.setItem(storageKey,JSON.stringify(preferences));} catch {}
}

export const elevationKeys={KeyE:1,PageUp:1,KeyQ:-1,PageDown:-1};

export function visitorGuide(getView,startTour) {
  const byId=id=>document.getElementById(id);
  const dialog=byId("visitorGuide"), settings=byId("guideSettings"), close=byId("guideDone");
  const height=byId("eyeHeight"), heightText=byId("eyeValue");
  const pitch=byId("eyePitch"),pitchText=byId("pitchValue");
  const quick=byId("quickControls"), panel=byId("quickPanel"), toggle=byId("quickToggle"), fields=byId("viewAdjustFields");
  const direct=directNavigation(getView,()=>preferences.joystick);
  const steps={
    grounds:["從戶外入館","點入口前的「進入大廳」，鏡頭會帶你沿步道走進室內。"],
    lobby:["在大廳選一個展廳","點導覽牌上的廳名入場，也可以從「展廳名錄」選擇。"],
    room:["走到作品面前","點作品走近欣賞。輕點空牆可叫出觀賞點，右側「調整」可直接改變觀看角度。"],
    catalogue:["從作品清單出發","選擇展覽，點「進入 3D 展廳」開始參觀。"]
  };
  let opener=null, refreshTimer, lastZone;
  function sync() {
    const {zone,controller,tourAvailable}=getView();
    if(!panel.hidden)direct.sync();
    byId("guideTour").disabled=!tourAvailable;
    byId("guideTour").hidden=zone==="catalogue";
    if(zone!==lastZone){
      const [title,tip]=steps[zone];
      byId("guideStep").textContent=title;
      byId("guideDirection").textContent=tip;
      lastZone=zone;
    }
    const eye=controller?.eyeLevel;
    height.disabled=pitch.disabled=byId("quickLeft").disabled=byId("quickRight").disabled=byId("quickLevel").disabled=!eye;
    byId("quickRoomActions").hidden=zone!=="room";
    byId("quickPoints").disabled=!controller?.showWaypoints;
    byId("quickNext").disabled=!controller?.next;
    if(eye){
      height.min=Math.round(eye.min*100);height.max=Math.floor(eye.max*100);
      if(+height.value!==Math.round(eye.value*100))height.value=Math.round(eye.value*100);
      pitch.min=-eye.pitchLimit;pitch.max=eye.pitchLimit;
      if(+pitch.value!==Math.round(eye.pitch))pitch.value=Math.round(eye.pitch);
    }
    const angle=Number(pitch.value);
    const direction=!eye ? "場景載入後可調整" : angle===0 ? "平視" : (angle>0 ? "抬頭 " : "低頭 ")+Math.abs(angle)+"°";
    if(pitchText.textContent!==direction){pitchText.textContent=direction;pitch.setAttribute("aria-valuetext",direction);}
    const text=eye ? height.value+" 公分" : "進入 3D 場景後可調整";
    if(heightText.textContent!==text){
      heightText.textContent=text;
      height.setAttribute("aria-valuetext",text);
    }
  }
  for(const name of ["keyboard","joystick"]) {
    const input=byId(name+"Speed"), output=byId(name+"Value");
    function display(){
      input.value=preferences[name];
      output.textContent=input.value+" 倍";
      input.setAttribute("aria-valuetext",output.textContent);
    }
    display();
    input.oninput=()=>{preferences[name]=Number(input.value);display();save();};
  }
  const pins=byId("showLandmarks");
  pins.checked=preferences.landmarks;
  pins.onchange=()=>{preferences.landmarks=pins.checked;save();};
  height.oninput=()=>{getView().controller?.setEyeLevel(Number(height.value)/100);sync();};
  pitch.oninput=()=>{getView().controller?.setViewAngles(Number(pitch.value));sync();};
  function closeQuick(focus=false){
    if(panel.hidden)return;
    clearInterval(refreshTimer);
    settings.insertBefore(fields,settings.querySelector(".guide-check"));
    direct.dock(false);
    panel.hidden=true;toggle.setAttribute("aria-expanded","false");
    if(focus)toggle.focus({preventScroll:true});
  }
  function mountQuick(){
    const {zone}=getView();
    const surface=zone==="room" ? byId("visit") : zone==="catalogue" ? null : byId("hallEntrance");
    if(!surface || quick.parentElement!==surface){closeQuick();direct.hide();}
    quick.hidden=!surface;
    if(surface && quick.parentElement!==surface)surface.append(quick);
  }
  const routeWatch=new MutationObserver(mountQuick);
  for(const id of ["visit","hallEntrance"])routeWatch.observe(byId(id),{attributes:true,attributeFilter:["hidden","inert"]});
  mountQuick();
  toggle.onclick=event=>{
    if(!panel.hidden){closeQuick(true);return;}
    getView().controller?.pauseTour?.(true);
    byId("quickFields").append(fields);
    direct.dock(true);
    panel.hidden=false;toggle.setAttribute("aria-expanded","true");
    sync();clearInterval(refreshTimer);refreshTimer=setInterval(sync,220);
    if(event.detail===0)byId("quickClose").focus({preventScroll:true});
  };
  byId("quickClose").onclick=()=>closeQuick(true);
  for(const [id,degrees] of [["quickLeft",15],["quickRight",-15]]){
    byId(id).onclick=()=>{
      const view=getView().controller;
      if(view)view.setViewAngles(view.eyeLevel.pitch,degrees);
      sync();
    };
  }
  byId("quickLevel").onclick=()=>{getView().controller?.setViewAngles(0);sync();};
  byId("quickPoints").onclick=()=>{
    const view=getView().controller;
    closeQuick(true);view?.showWaypoints?.(true);
  };
  byId("quickNext").onclick=()=>{
    const view=getView().controller;
    closeQuick(true);
    if(view?.touring)view.nextTourStop();
    else view?.next?.();
  };
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape" && !panel.hidden && !document.querySelector("dialog[open]")){
      e.preventDefault();e.stopImmediatePropagation();closeQuick(true);
    }
  },true);
  function open(button,adjust=false) {
    if(dialog.open)return;
    closeQuick();
    opener=button;
    settings.open=adjust;
    const full=document.fullscreenElement;
    (full && full!==document.documentElement ? full : document.body).append(dialog);
    sync();
    close.textContent=button ? "返回參觀" : "開始參觀";
    dialog.showModal();
    if(adjust)byId("keyboardSpeed").focus({preventScroll:true});
    refreshTimer=setInterval(sync,220);
  }
  close.onclick=()=>dialog.close();
  byId("guideTour").onclick=()=>{
    const {zone,tourAvailable}=getView();
    if(!tourAvailable)return;
    opener=null;
    dialog.close();
    startTour(zone);
  };
  dialog.addEventListener("close",()=>{
    clearInterval(refreshTimer);
    if(!preferences.welcomed){preferences.welcomed=true;save();}
    if(opener?.getClientRects().length)opener.focus({preventScroll:true});
    else {
      const {zone}=getView();
      const stage=zone==="room" ? byId("stage") : zone==="catalogue" ? null : byId("lobbyStage");
      (stage?.querySelector("canvas") || stage || byId("enter")).focus({preventScroll:true});
    }
    opener=null;
    document.dispatchEvent(new Event("visitorguidedismissed"));
  });
  for(const button of document.querySelectorAll("[data-visitor-guide]"))
    button.onclick=()=>open(button,button.hasAttribute("data-adjust"));
  return {welcome(){if(!preferences.welcomed)open(null);}};
}
