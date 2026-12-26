import {directNavigation,heldSpeed,walkMetres} from "./direct-navigation.js?v=walk156";
export {walkMetres};
const storageKey="virtual-gallery.visitor-controls";
const defaults={pace:2.5,turnSpeed:1,controlsDelay:3,dialSize:"small",layout:"dial",landmarks:true,welcomed:false,naturalWalk:true};
export const preferences={...defaults};
try {
  const saved=JSON.parse(localStorage.getItem(storageKey) || "{}");
  // Before size selection, dismissing the welcome hint also saved the old
  // pace and 15-second timeout. Adopt the new defaults once for those profiles.
  const legacy=saved?.dialSize===undefined;
  if(["small","medium","large"].includes(saved?.dialSize))preferences.dialSize=saved.dialSize;
  // Prefer a deliberately adjusted stick. If it was left at its old default,
  // carry forward a custom keyboard speed from the two-slider UI.
  const stick=!legacy && Number.isFinite(saved?.joystick) ? saved.joystick : defaults.pace;
  const keys=Number.isFinite(saved?.keyboard) ? saved.keyboard : 1;
  const prior=stick!==defaults.pace || keys===1 ? stick : keys;
  preferences.pace=validPace(Number.isFinite(saved?.pace) ? saved.pace : prior);
  if(Number.isFinite(saved?.turnSpeed))preferences.turnSpeed=validTurn(saved.turnSpeed);
  if(["split","compact"].includes(saved?.layout))preferences.layout=saved.layout;
  if(Number.isInteger(saved?.controlsDelay) && saved.controlsDelay>=0 && saved.controlsDelay<=3600 &&
     !(legacy && saved.controlsDelay===15))
    preferences.controlsDelay=saved.controlsDelay;
  for(const name of ["welcomed","landmarks","naturalWalk"]) {
    if(typeof saved?.[name]==="boolean")preferences[name]=saved[name];
  }
} catch {}

function validTurn(value){
  return Math.max(.5,Math.min(1.8,Math.round(value*10)/10));
}
export function dragRate(pointer,width){
  const base=pointer==="touch" ? Math.max(.0034,Math.min(.006,Math.PI*.62/Math.max(1,width))) : .0034;
  return preferences.turnSpeed*base;
}
function validPace(value){
  return Math.max(.5,Math.min(12,Math.round(value*2)/2));
}
function save() {
  try {localStorage.setItem(storageKey,JSON.stringify(preferences));} catch {}
}

export const keyboardPace=(held=0)=>heldSpeed(preferences.pace,held);
export const elevationKeys={KeyE:1,PageUp:1,KeyQ:-1,PageDown:-1};

export function visitorGuide(getView,startTour) {
  const byId=id=>document.getElementById(id);
  const dialog=byId("visitorGuide"), settings=byId("guideSettings"), close=byId("guideDone");
  const height=byId("eyeHeight"), heightText=byId("eyeValue");
  const pitch=byId("eyePitch"),pitchText=byId("pitchValue");
  const quick=byId("quickControls"), panel=byId("quickPanel"), fields=byId("viewAdjustFields");
  const direct=directNavigation(getView,()=>preferences.pace,()=>preferences.controlsDelay,()=>preferences.turnSpeed);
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
    lobby:["在大廳選一個展廳","沿走廊左轉下樓，走進各展廳。也可以直接點廳名。"],
    room:["走到作品面前","點作品靠近，點地板移動。"],
    catalogue:["從作品清單出發","選擇展覽，點「進入 3D 展廳」開始參觀。"]
  };
  const hints={grounds:"拖曳環顧",lobby:"沿走廊左轉下樓",room:"點作品靠近",catalogue:"點選展覽"};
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
  const sensitivity=byId("turnSpeed"),amount=byId("turnValue");
  function displayTurn(value){
    preferences.turnSpeed=validTurn(value);
    sensitivity.value=Math.round(preferences.turnSpeed*100);
    amount.textContent=sensitivity.value+"%";
    sensitivity.setAttribute("aria-valuetext",amount.textContent);
  }
  displayTurn(preferences.turnSpeed);
  sensitivity.oninput=()=>{displayTurn(sensitivity.valueAsNumber/100);save();};
  const speed=byId("walkSpeed"),readout=byId("walkValue");
  const presets=fields.querySelectorAll("[data-pace]");
  function displayPace(value){
    preferences.pace=validPace(value);
    speed.value=preferences.pace;
    readout.textContent=speed.value+" 倍";
    speed.setAttribute("aria-valuetext",readout.textContent);
    for(const button of presets)
      button.setAttribute("aria-pressed",String(Number(button.dataset.pace)===preferences.pace));
  }
  displayPace(preferences.pace);
  speed.oninput=()=>{displayPace(speed.valueAsNumber);save();};
  for(const button of presets)button.onclick=()=>{displayPace(Number(button.dataset.pace));save();};
  const motion=byId("walkMotion"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
  function displayMotion(){
    motion.value=reduced.matches||!preferences.naturalWalk?"steady":"natural";
    motion.disabled=reduced.matches;
    motion.options[1].textContent=reduced.matches?"穩定（系統減少動態）":"穩定";
  }
  displayMotion();
  motion.onchange=()=>{preferences.naturalWalk=motion.value==="natural";save();};
  reduced.addEventListener("change",displayMotion);
  window.addEventListener("storage",e=>{
    if(e.key!==storageKey)return;
    try{
      const saved=JSON.parse(e.newValue);
      if(typeof saved?.naturalWalk==="boolean"){preferences.naturalWalk=saved.naturalWalk;displayMotion();}
      if(Number.isFinite(saved?.turnSpeed))displayTurn(saved.turnSpeed);
      const value=saved?.pace;
      if(Number.isFinite(value))displayPace(value);
    }catch{}
  });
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
    if(adjust)speed.focus({preventScroll:true});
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
  // A single, non-interactive cue. No further prompts when changing scenes.
  function welcome(){
    if(preferences.welcomed)return;
    const bar=byId("welcomeBar"), events=new AbortController();
    let timeout;
    function dismiss(){
      clearTimeout(timeout);
      events.abort();
      bar.hidden=true;
      preferences.welcomed=true;
      save();
    }
    function ready(){
      const {zone,controller}=getView();
      if(document.hidden || (!controller && zone!=="catalogue"))return;
      byId("welcomeHint").textContent=hints[zone];
      bar.hidden=false;
      timeout=setTimeout(dismiss,2800);
      document.removeEventListener("visibilitychange",ready);
      for(const surface of ["stage","lobbyStage"])byId(surface).removeEventListener("viewerready",onReady);
    }
    // viewerready is fired synchronously by the scene before it is assigned.
    function onReady(){queueMicrotask(()=>{if(!events.signal.aborted && bar.hidden)ready();});}
    const options={signal:events.signal};
    for(const surface of ["stage","lobbyStage"])byId(surface).addEventListener("viewerready",onReady,options);
    document.addEventListener("visibilitychange",ready,options);
    for(const event of ["pointerdown","wheel","keydown"])
      document.addEventListener(event,dismiss,{...options,capture:true,passive:true});
    ready();
  }
  return {welcome};
}
