import {directNavigation,heldSpeed} from "./direct-navigation.js?v=move109";
const storageKey="virtual-gallery.visitor-controls";
const defaults={keyboard:1,joystick:2.5,controlsDelay:3,dialSize:"small",layout:"dial",landmarks:true,welcomed:false};
export const preferences={...defaults};
try {
  const saved=JSON.parse(localStorage.getItem(storageKey) || "{}");
  // Before size selection, dismissing the welcome hint also saved the old
  // pace and 15-second timeout. Adopt the new defaults once for those profiles.
  const legacy=saved?.dialSize===undefined;
  if(["small","medium","large"].includes(saved?.dialSize))preferences.dialSize=saved.dialSize;
  for(const name of ["keyboard","joystick"]) {
    if(legacy && name==="joystick")continue;
    if(Number.isFinite(saved?.[name]))preferences[name]=Math.max(.5,Math.min(12,saved[name]));
  }
  if(["split","compact"].includes(saved?.layout))preferences.layout=saved.layout;
  if(Number.isInteger(saved?.controlsDelay) && saved.controlsDelay>=0 && saved.controlsDelay<=3600 &&
     !(legacy && saved.controlsDelay===15))
    preferences.controlsDelay=saved.controlsDelay;
  for(const name of ["welcomed","landmarks"]) {
    if(typeof saved?.[name]==="boolean")preferences[name]=saved[name];
  }
} catch {}

function save() {
  try {localStorage.setItem(storageKey,JSON.stringify(preferences));} catch {}
}

export const keyboardPace=(held=0)=>heldSpeed(preferences.keyboard,held);
export const elevationKeys={KeyE:1,PageUp:1,KeyQ:-1,PageDown:-1};

export function visitorGuide(getView,startTour) {
  const byId=id=>document.getElementById(id);
  const dialog=byId("visitorGuide"), settings=byId("guideSettings"), close=byId("guideDone");
  const height=byId("eyeHeight"), heightText=byId("eyeValue");
  const pitch=byId("eyePitch"),pitchText=byId("pitchValue");
  const quick=byId("quickControls"), panel=byId("quickPanel"), fields=byId("viewAdjustFields");
  const direct=directNavigation(getView,()=>preferences.joystick,()=>preferences.controlsDelay);
  const delay=byId("controlsDelay"), seconds=byId("customDelay");
  const layout=byId("controlLayout");
  const sizes=fields.querySelectorAll("[data-dial-size]");
  function displaySize(){
    document.body.dataset.controlSize=preferences.dialSize;
    for(const button of sizes)button.setAttribute("aria-pressed",String(button.dataset.dialSize===preferences.dialSize));
  }
  displaySize();
  for(const button of sizes)button.onclick=()=>{
    preferences.dialSize=button.dataset.dialSize;
    displaySize();
    save();
    direct.hint();
  };
  layout.value=preferences.layout;
  applyLayout();
  function applyLayout(){
    document.body.classList.toggle("split-controls",layout.value==="split");
    document.body.classList.toggle("compact-controls",layout.value==="compact");
  }
  layout.onchange=()=>{
    preferences.layout=layout.value;
    applyLayout();
    save();
    direct.hint();
  };
  function displayDelay(){
    const value=preferences.controlsDelay;
    delay.value=Array.from(delay.options).some(o=>o.value===String(value)) ? String(value) : "custom";
    seconds.value=value || defaults.controlsDelay;
    byId("customDelayRow").hidden=delay.value!=="custom";
  }
  function setDelay(value){
    preferences.controlsDelay=value;
    save();
    direct.hint();
  }
  displayDelay();
  delay.onchange=()=>{
    const custom=delay.value==="custom";
    byId("customDelayRow").hidden=!custom;
    if(custom){
      seconds.focus();seconds.select();
    }else{
      setDelay(Number(delay.value));
      displayDelay();
    }
  };
  seconds.oninput=()=>{
    if(seconds.value && seconds.validity.valid)setDelay(seconds.valueAsNumber);
  };
  seconds.onblur=displayDelay;
  const steps={
    grounds:["從戶外入館","點入口前的「進入大廳」，鏡頭會帶你沿步道走進室內。"],
    lobby:["在大廳選一個展廳","點導覽牌上的廳名入場，也可以從「選單」選擇。"],
    room:["走到作品面前","點作品走近欣賞。輕點空牆可叫出觀賞點，「選單」裡的「視角與速度」可直接改變觀看角度。"],
    catalogue:["從作品清單出發","選擇展覽，點「進入 3D 展廳」開始參觀。"]
  };
  const hints={
    grounds:"拖曳環顧，點入口進館。",
    lobby:"拖曳環顧，點廳名進入。",
    room:"拖曳環顧，點作品靠近欣賞。",
    catalogue:"選擇展覽，點「進入 3D 展廳」。"
  };
  let opener=null, refreshTimer, lastZone;
  function sync() {
    const {zone,controller,tourAvailable}=getView();
    if(!panel.hidden)direct.sync();
    byId("guideTour").disabled=!tourAvailable;
    byId("guideTour").hidden=zone==="catalogue";
    if(zone!==lastZone){
      if(byId("guideStep")){
        const [title,tip]=steps[zone];
        byId("guideStep").textContent=title;
        byId("guideDirection").textContent=tip;
      }
      lastZone=zone;
    }
    const eye=controller?.eyeLevel;
    height.disabled=pitch.disabled=byId("quickLevel").disabled=!eye;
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
    const presets=name==="joystick"?document.querySelectorAll("[data-pace]"):[];
    function display(){
      input.value=preferences[name];
      for(const button of presets)button.setAttribute("aria-pressed",String(Number(button.dataset.pace)===preferences[name]));
      output.textContent=input.value+" 倍";
      input.setAttribute("aria-valuetext",output.textContent);
    }
    display();
    input.oninput=()=>{preferences[name]=Number(input.value);display();save();};
    for(const button of presets)button.onclick=()=>{
      input.value=button.dataset.pace;
      input.dispatchEvent(new Event("input",{bubbles:true}));
    };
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
    panel.hidden=true;
    if(focus)byId(getView().zone==="room"?"stage":"lobbyStage").querySelector("canvas")?.focus({preventScroll:true});
  }
  function mountQuick(){
    const {zone}=getView();
    const surface=zone==="room" ? byId("visit") : zone==="catalogue" ? null : byId("hallEntrance");
    if(!surface || quick.parentElement!==surface){closeQuick();direct.hide();}
    quick.hidden=!surface;
    if(surface && quick.parentElement!==surface)surface.append(quick);
    if(surface)direct.hint();
  }
  const routeWatch=new MutationObserver(mountQuick);
  for(const id of ["visit","hallEntrance"])routeWatch.observe(byId(id),{attributes:true,attributeFilter:["hidden","inert"]});
  mountQuick();
  for(const button of document.querySelectorAll("[data-view-settings]"))button.onclick=event=>{
    if(byId("lobbyDirectoryPanel").open)byId("lobbyDirectoryPanel").close();
    if(!byId("visitMenu").hidden)byId("menuButton").click();
    if(!panel.hidden){closeQuick(true);return;}
    getView().controller?.pauseTour?.(true);
    byId("quickFields").append(fields);
    direct.dock(true);
    panel.hidden=false;displayDelay();panel.scrollTop=0;
    sync();clearInterval(refreshTimer);refreshTimer=setInterval(sync,220);
    if(event.detail===0)byId("quickClose").focus({preventScroll:true});
  };
  byId("quickClose").onclick=()=>closeQuick(true);
  for(const id of ["stage","lobbyStage"]){
    byId(id).addEventListener("pointerdown",()=>closeQuick(),true);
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
    if(!dialog.contains(settings)){
      // Instantiate the full guide only on an explicit request from the menu.
      const instructions=byId("guideInstructions");
      dialog.querySelector(".guide-actions").before(instructions.content,settings);
      instructions.remove();
      settings.hidden=false;
      lastZone=null;
    }
    settings.open=adjust;
    const full=document.fullscreenElement;
    (full && full!==document.documentElement ? full : document.body).append(dialog);
    sync();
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
  // Keep the first scene interactive. Start the countdown only once it can be used.
  function welcome(){
    if(preferences.welcomed)return;
    const bar=byId("welcomeBar"), tour=byId("welcomeTour");
    document.body.classList.add("welcoming");
    const events=new AbortController(), options={capture:true,signal:events.signal};
    let remaining=8000, last=performance.now();
    function dismiss(){
      clearInterval(timer);
      events.abort();
      bar.hidden=true;
      document.body.classList.remove("welcoming");
      preferences.welcomed=true;
      save();
    }
    function update(){
      const {zone,controller,tourAvailable}=getView(), now=performance.now();
      if(!bar.hidden && !document.hidden && !bar.matches(":focus-within,:hover"))remaining-=now-last;
      last=now;
      if(remaining<=0){dismiss();return;}
      if(!controller && zone!=="catalogue")return;
      const hint=byId("welcomeHint");
      if(hint.textContent!==hints[zone])hint.textContent=hints[zone];
      tour.hidden=!tourAvailable || zone==="catalogue";
      bar.hidden=false;
    }
    const timer=setInterval(update,200);
    document.addEventListener("pointerdown",e=>{if(!bar.contains(e.target))dismiss();},options);
    document.addEventListener("wheel",dismiss,{...options,passive:true});
    document.addEventListener("keydown",e=>{
      if(e.key==="Escape" || (!bar.contains(e.target) && e.key!=="Tab" && !e.shiftKey))dismiss();
    },options);
    byId("welcomeClose").addEventListener("click",dismiss,options);
    tour.addEventListener("click",()=>{
      const {zone,tourAvailable}=getView();
      dismiss();
      if(tourAvailable)startTour(zone);
    },options);
    update();
  }
  return {welcome};
}
