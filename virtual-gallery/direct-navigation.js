export function directNavigation(getView,walkSpeed) {
  const byId=id=>document.getElementById(id), nav=byId("directNavigation");
  const quick=byId("quickControls"),slot=byId("quickNavSlot");
  const angle=byId("pitchFeedback");
  let docked=false, timer, press, frame, angleTimer;
  function showPitch(view){
    if(docked)return; // The open panel already shows a degree readout.
    const deg=Math.round(view.eyeLevel.pitch);
    angle.textContent=deg===0?"平視 0°":(deg>0?"仰 ":"俯 ")+Math.abs(deg)+"°";
    angle.hidden=false;
    clearTimeout(angleTimer);
    angleTimer=setTimeout(()=>angle.hidden=true,900);
  }
  function sync(){
    const view=getView().controller, neighbours=view?.neighbours?.();
    byId("workLeft").hidden=!(neighbours?.left>=0);
    byId("workRight").hidden=!(neighbours?.right>=0);
    byId("stepForward").disabled=byId("stepBack").disabled=!view?.stepView;
  }
  function cancelPress(){
    cancelAnimationFrame(frame);
    if(press){
      const {button,id}=press;press=null;
      if(button.hasPointerCapture(id))button.releasePointerCapture(id);
    }
  }
  function hide(){
    if(docked)return;
    document.body.classList.remove("cursor-walking");
    clearTimeout(timer);cancelPress();angle.hidden=true;nav.hidden=true;
  }
  function hint(){
    sync();
    if(docked)return;
    const view=getView().controller;
    if(!view || view.touring){hide();return;}
    nav.hidden=false;
    clearTimeout(timer);
    timer=setTimeout(()=>{
      const focused=document.activeElement;
      if(!press && !(nav.contains(focused) && focused.matches(":focus-visible")))hide();
    },2600);
  }
  function dock(open){
    clearTimeout(timer);cancelPress();angle.hidden=true;docked=open;
    (open ? slot : quick).append(nav);
    nav.hidden=!open;
    if(open)sync();
  }
  for(const [id,side] of [["workLeft","left"],["workRight","right"]]){
    byId(id).onclick=()=>{
      getView().controller?.visitNeighbour?.(side);hint();
    };
  }
  for(const [id,sign,kind] of [["stepForward",1],["stepBack",-1],["turnWest",1,"turn"],["turnEast",-1,"turn"],["pitchUp",1,"pitch"],["pitchDown",-1,"pitch"],["raiseEye",1,"height"],["lowerEye",-1,"height"]]){
    const button=byId(id);
    let suppressClickUntil=-Infinity;
    function step(view,amount){
      const eye=view?.eyeLevel;
      if(!kind)return view?.stepView?.(sign*amount);
      if(!eye)return;
      if(kind==="turn")view.setViewAngles(eye.pitch,sign*amount*54);
      else if(kind==="pitch"){
        view.setViewAngles(eye.pitch+sign*amount*25);
        showPitch(view);
      }
      else view.setEyeLevel(Math.max(eye.min,Math.min(eye.max,eye.value+sign*amount*.62)));
    }
    function tick(now){
      if(!press || press.button!==button)return;
      if(press.view!==getView().controller || document.hidden){cancelPress();return;}
      const held=now-press.start-160;
      if(held>=0){
        const dt=Math.max(0,Math.min(.045,(now-press.last)/1000));
        step(press.view,dt*.95*(kind?1:walkSpeed())*(.45+.55*Math.min(1,held/220)));
        press.held=true;press.last=now;
      }
      frame=requestAnimationFrame(tick);
    }
    button.onpointerdown=e=>{
      if(press || e.button!==0)return;
      const view=getView().controller;
      if(!view?.stepView)return;
      e.preventDefault();clearTimeout(timer);
      button.setPointerCapture(e.pointerId);
      const start=performance.now();
      press={id:e.pointerId,button,view,start,last:start+160,held:false};
      frame=requestAnimationFrame(tick);
    };
    function release(e){
      if(press?.id!==e.pointerId || press.button!==button)return;
      if(e.type==="pointerup" && !press.held)step(press.view,.16*(kind?1:Math.min(2,walkSpeed())));
      suppressClickUntil=performance.now()+500;
      cancelPress();hint();
    }
    for(const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,release);
    button.onclick=e=>{
      const fromPointer=e.detail!==0 && performance.now()<=suppressClickUntil;
      suppressClickUntil=-Infinity;
      if(!fromPointer){step(getView().controller,.16*(kind?1:Math.min(2,walkSpeed())));hint();}
    };
  }
  const stage=byId("stage"),lobby=byId("lobbyStage");
  for(const event of ["visitorarrows","gallerymanualfocus"])stage.addEventListener(event,hint);
  lobby.addEventListener("lobbyblanktap",hint);
  for(const event of ["viewreset","gallerynavigate","gallerytour"])stage.addEventListener(event,hide);
  for(const surface of [stage,lobby]){
    surface.addEventListener("pointerdown",hide,true);
    surface.addEventListener("wheel",hide,{passive:true});
  }
  nav.addEventListener("focusout",()=>{if(!docked && !nav.hidden)hint();});
  let queued=false;
  window.addEventListener("pointermove",e=>{
    if(e.pointerType!=="mouse" || e.buttons || queued || press || docked || quick.hidden ||
       document.querySelector("dialog[open],#visitMenu:not([hidden])"))return;
    queued=true;
    requestAnimationFrame(()=>{
      queued=false;
      if(docked || press || quick.hidden || getView().controller?.touring)return;
      document.body.classList.add("cursor-walking");
      hint();
    });
  },{passive:true});
  window.addEventListener("blur",()=>{cancelPress();hide();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelPress();});
  return {dock,hide,sync};
}
