import {turnTap,turnRate} from "./walking-assist.js?v=walk156";
// One world-space metre scale for the garden, lobby, stairs and rooms.
export const walkMetres=1.45;
// Reserve the first fraction of a hold for precise positioning. A smooth
// ramp avoids a sudden jump from tapping speed to a fast walking preset.
export function heldSpeed(limit,milliseconds){
  const t=Math.min(1,Math.max(0,(milliseconds-180)/460));
  const low=Math.min(1,limit);
  return low+(limit-low)*t*t*(3-2*t);
}

export function directNavigation(getView,walkSpeed,delaySeconds,sensitivity) {
  const byId=id=>document.getElementById(id), nav=byId("directNavigation");
  const quick=byId("quickControls"),slot=byId("quickNavSlot");
  const angle=byId("pitchFeedback");
  const feedback=byId("movementFeedback");
  let docked=false, timer, press, frame, angleTimer, lit, lightTimer, feedbackTimer;
  function clearFeedback(){
    clearTimeout(lightTimer);clearTimeout(feedbackTimer);
    lit?.classList.remove("is-pressed");
    lit=null;feedback.hidden=true;
  }
  function light(button){
    clearFeedback();
    lit=button;
    button.classList.add("is-pressed");
  }
  function afterPress(){
    lightTimer=setTimeout(()=>lit?.classList.remove("is-pressed"),180);
    feedbackTimer=setTimeout(()=>feedback.hidden=true,480);
  }
  function showPosition(view,kind){
    if(docked)return; // The open panel already shows a degree readout.
    const deg=Math.round(view.eyeLevel.pitch);
    angle.textContent=kind==="height" ? "視點 "+Math.round(view.eyeLevel.value*100)+" cm" : deg===0?"平視 0°":(deg>0?"仰 ":"俯 ")+Math.abs(deg)+"°";
    const level=kind==="height" ? (view.eyeLevel.value-view.eyeLevel.min)/(view.eyeLevel.max-view.eyeLevel.min)
      : .5+view.eyeLevel.pitch/(2*view.eyeLevel.pitchLimit);
    angle.style.setProperty("--level",Math.round(level*100)+"%");
    angle.hidden=false;
    clearTimeout(angleTimer);
    angleTimer=setTimeout(()=>angle.hidden=true,900);
  }
  const edges=[["workLeft","left","左"],["workRight","right","右"]];
  function sync(){
    const view=getView().controller, neighbours=view?.neighbours?.();
    for(const [id,side,label] of edges){
      const button=byId(id),corner=neighbours?.[side+"Corner"]===true;
      button.hidden=!(neighbours?.[side]>=0);
      if(button.hidden || button.classList.contains("around-corner")===corner)continue;
      button.classList.toggle("around-corner",corner);
      const text=corner ? label+"轉角作品" : label+"側作品";
      button.setAttribute("aria-label","前往"+text);
      button.querySelector("b").textContent=text;
      if(corner)button.title="前往"+label+"側轉角後的作品";
      else button.removeAttribute("title");
    }
    byId("stepForward").disabled=byId("stepBack").disabled=!view?.stepView;
  }
  function cancelPress(completed=false){
    cancelAnimationFrame(frame);
    if(completed)afterPress();else clearFeedback();
    if(press){
      const {button,id,view}=press;press=null;
      view.setDialTick?.(null);
      if(button.hasPointerCapture(id))button.releasePointerCapture(id);
    }
  }
  // Use the same clock for the joystick, navigation and playback controls.
  // A stationary finger or held key is still active input.
  const pointers=new Set(), keys=new Set();
  let lastActivity=0, syncFrame=0;
  function resetIdle(){
    clearTimeout(timer);
    if(document.body.dataset.navIdle)delete document.body.dataset.navIdle;
  }
  function hide(){
    if(docked)return;
    cancelAnimationFrame(syncFrame);syncFrame=0;
    resetIdle();cancelPress();angle.hidden=true;nav.hidden=true;
  }
  function updateIdle(){
    const delay=delaySeconds()*1000;
    if(!delay || docked || quick.hidden || pointers.size || keys.size || press)return;
    if(document.activeElement?.matches(":focus-visible") &&
       document.activeElement.closest("#directNavigation,.walk-pad,#tourBar,.reading-hud"))return;
    const remaining=delay-(performance.now()-lastActivity);
    if(remaining<=0){
      document.body.dataset.navIdle="asleep";
      quick.parentElement?.dispatchEvent(new Event("navigationidle"));
      return;
    }
    const hold=Math.min(2000,delay*.25);
    if(remaining>delay-hold){
      timer=setTimeout(updateIdle,remaining-delay+hold);
    }else{
      document.body.style.setProperty("--nav-fade",remaining+"ms");
      document.body.dataset.navIdle="fading";
      timer=setTimeout(updateIdle,remaining);
    }
  }
  function syncScene(){
    if(docked || quick.hidden)return;
    const view=getView().controller;
    const unavailable=!view || !!view.touring;
    if(nav.hidden!==unavailable)nav.hidden=unavailable;
    if(!unavailable)sync();
  }
  function hint(){
    resetIdle();
    if(docked || quick.hidden)return;
    // Start the clock when controls can actually be drawn. Initial WebGL
    // setup can use up the entire delay on a slow device.
    if(syncFrame)return;
    syncFrame=requestAnimationFrame(()=>{
      syncFrame=0;
      syncScene();
      if(docked || quick.hidden || !getView().controller)return;
      lastActivity=performance.now();
      updateIdle();
    });
  }
  function dock(open){
    resetIdle();cancelPress();angle.hidden=true;docked=open;
    (open ? slot : quick).append(nav);
    nav.hidden=false;
    if(open)sync();
    else hint();
  }
  for(const [id,side] of edges){
    byId(id).onclick=()=>{
      getView().controller?.visitNeighbour?.(side);hint();
    };
  }
  for(const [id,sign,kind] of [["stepForward",1],["stepBack",-1],["turnWest",1,"turn"],["turnEast",-1,"turn"],["pitchUp",1,"pitch"],["pitchDown",-1,"pitch"],["raiseEye",1,"height"],["lowerEye",-1,"height"]]){
    const button=byId(id);
    function showMotion(view,speed=0){
      if(docked || kind==="pitch" || kind==="height")return;
      let text=button.getAttribute("aria-label");
      if(!kind && view.inspecting)text=sign>0?"放大":"縮小";
      else if(speed)text+=" · "+Math.round(speed*10)/10+" 倍";
      if(feedback.textContent!==text)feedback.textContent=text;
      feedback.hidden=false;
    }
    function minimumStep(view){
      // A tap always moves a short distance, even on the fastest preset.
      if(kind==="turn")return turnTap*sensitivity();
      return .16*(kind || view.inspecting ? 1 : Math.min(1,walkSpeed()));
    }
    // A pointer is handled once, even if focus is lost during a long
    // hold and the browser delivers a delayed click after cancellation.
    let pointerHandled=false;
    function step(view,amount){
      const eye=view?.eyeLevel;
      if(!kind)return view?.stepView?.(sign*amount);
      if(!eye)return;
      if(kind==="turn")view.setViewAngles(eye.pitch,sign*amount*180/Math.PI);
      else if(kind==="pitch"){
        view.setViewAngles(eye.pitch+sign*amount*25);
        showPosition(view,kind);
      }else{
        view.setEyeLevel(Math.max(eye.min,Math.min(eye.max,eye.value+sign*amount*.62)));
        showPosition(view,kind);
      }
    }
    function tick(now,sceneDelta=.09){
      if(!press || press.button!==button)return;
      if(press.view!==getView().controller || document.hidden){cancelPress();return;}
      // Wait briefly for a deliberate drag before treating a touch
      // on the outer ring as a hold. A tap is applied on release.
      if(press.canDrag && now-press.start<64 && press.view.setDialTick)return;
      const dt=Math.max(0,Math.min(sceneDelta,(now-press.last)/1000));
      const speed=kind==="turn" ? turnRate(now-press.start)*sensitivity() :
        heldSpeed((kind || press.view.inspecting) ? 1 : walkSpeed(),now-press.start);
      const amount=dt*speed*(kind || press.view.inspecting ? 1 : walkMetres);
      if(amount>0){
        press.applied+=amount;
        press.last=now;
        step(press.view,amount);
        if(!press)return;
      }
      if(!kind && now-press.start>=180)showMotion(press.view,speed);
      if(!press.view.setDialTick)frame=requestAnimationFrame(tick);
    }
    button.onpointerdown=e=>{
      if(e.button!==0)return;
      pointerHandled=true;
      if(press)return;
      const view=getView().controller;
      if(!view?.stepView)return;
      e.preventDefault();clearTimeout(timer);
      button.setPointerCapture(e.pointerId);
      light(button);showMotion(view);
      const start=performance.now();
      const canDrag=!docked && !view.inspecting && !!view.dragDial && (!kind || kind==="turn");
      press={id:e.pointerId,button,view,start,last:start,applied:0,canDrag,x:e.clientX,y:e.clientY};
      // Integrate a held direction on the very frame that draws it.
      // A second independent RAF can double or miss a step at low FPS.
      if(view.setDialTick)view.setDialTick(tick);
      else frame=requestAnimationFrame(tick);
    };
    button.onpointermove=e=>{
      if(!press?.canDrag || press.id!==e.pointerId || press.button!==button)return;
      if(performance.now()-press.start>300 || Math.hypot(e.clientX-press.x,e.clientY-press.y)<12)return;
      if(press.view.dragDial(e,press.x,press.y))cancelPress();
    };
    function release(e){
      if(press?.id!==e.pointerId || press.button!==button)return;
      const completed=e.type==="pointerup" && press.view===getView().controller;
      if(completed){
        const remaining=minimumStep(press.view)-press.applied;
        if(remaining>0)step(press.view,remaining);
      }
      cancelPress(completed);hint();
    }
    for(const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,release);
    button.onclick=e=>{
      const fromPointer=e.detail!==0 && pointerHandled;
      pointerHandled=false;
      const view=getView().controller;
      if(!fromPointer && !press && view?.stepView){
        light(button);showMotion(view);step(view,minimumStep(view));afterPress();hint();
      }
    };
  }
  const stage=byId("stage");
  for(const event of ["visitorarrows","gallerymanualfocus","viewreset","gallerynavigate"])
    stage.addEventListener(event,hint);
  // Changing tour stops automatically is not user activity.
  stage.addEventListener("gallerytour",syncScene);
  for(const surface of [stage,byId("lobbyStage")])surface.addEventListener("viewerready",hint);
  document.addEventListener("visitorguidedismissed",hint);
  function activity(e){
    if(e.type==="pointerdown")pointers.add(e.pointerId);
    if(e.type==="pointercancel" || e.type==="pointerup")pointers.delete(e.pointerId);
    // A mouse released outside the window can re-enter without a pointerup.
    if(e.type==="pointermove" && e.pointerType==="mouse" && !(e.buttons&1)){
      pointers.delete(e.pointerId);
      if(press?.id===e.pointerId)cancelPress();
    }
    if(e.type==="keydown")keys.add(e.code);
    if(e.type==="keyup")keys.delete(e.code);
    hint();
  }
  for(const type of ["pointerdown","pointerup","pointercancel","pointermove","wheel","keydown","keyup","click"])
    window.addEventListener(type,activity,{capture:true,passive:true});
  function clearInput(){
    pointers.clear();keys.clear();cancelPress();hint();
  }
  document.addEventListener("focusin",hint);
  window.addEventListener("blur",clearInput);
  window.addEventListener("pagehide",clearInput);
  window.addEventListener("focus",hint);
  document.addEventListener("visibilitychange",clearInput);
  return {dock,hide,sync,hint};
}
