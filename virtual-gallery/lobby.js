import {prepareCoats} from "./fauna-texels.js?v=pass190";
import {finishQueue,previewClouds} from "./arrival-mips.js?v=motion194";
import {walkingRhythm,floorSeconds,floorProgress,supportedHeight} from "./walking-rhythm.js?v=atrium162";
import {parkFar} from "./highlands.js?v=sky161";
import {contactLight} from "./contact-light.js?v=light138";
import {mountainFloor,mountainTrail} from "./mountain-land.js?v=real199";
import {isGardenView,lookout,walkingViews} from "./garden-stops.js?v=forest186";
import {assistedStep,turnKey,turnTap,turnRate} from "./walking-assist.js?v=walk156";
import {vestibuleReflection} from "./vestibule-reflection.js?v=pace122";
import {arcadePlan} from "./arcade-plan.js?v=walk120";
import {buildArcade} from "./exhibition-arcade.js?v=pass190";
import {buildAuditorium} from "./auditorium.js?v=zen179";
import {connectWalk,below,lowerLevel} from "./lower-walk.js?v=zen179";
import {lowerStairs as descent} from "./lower-stairs.js?v=zen179";
import {drawingRatio,motionBudget,indoorResolution,atriumDust} from "./rendering.js?v=pace195";
import {hangLobby} from "./lobby-art.js?v=room198";
import {wallPoint} from "./lobby-walls.js?v=pass190";
import {corridor} from "./lobby-corridor.js?v=light187";
import {stairs} from "./lobby-stairs.js?v=light187";
import * as T from "./vendor/three.module.js";
import { publicRenderer } from "./public-renderer.js?v=return66";
import { mobileControls } from "./mobile-controls.js?v=touch157";
import {dragRate,elevationKeys,keyboardPace,preferences,walkMetres} from "./visitor-controls.js?v=entry175";
import {buildingAcoustics} from "./building-acoustics.js?v=audio166";
import {footsteps,wildlifeSound,leaveGarden,leaveRidge,ridgeCall} from "./soundscape.js?v=call186";
import { buildGroundsInStages } from "./museum-grounds.js?v=nature200";
import {gardenTour} from "./garden-tour.js?v=real199";
import {createFloorReflection} from "./lobby-floor-reflection.js?v=nature200";
import { applyPavilionBake } from "./pavilion-bake.js?v=motion194";
import { buildLobbyInStages } from "./lobby-interior.js?v=motion194";
import {westWindow} from "./pavilion-envelope.js?v=light187";

import {gardenLighting} from "./garden-lighting.js?v=retry185";
import {museumPassage,passageGaze,receptionView,outsidePath} from "./entrance-walk.js?v=sun181";
import {subscribeDaylight,localDaylight} from "./museum-daylight.js?v=daylight71";

const eyeHeight = 1.60;
const movementKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD",...Object.keys(elevationKeys)]);
const clamp = T.MathUtils.clamp;
const shortestTurn = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

// Integrate short acceleration and braking ramps around a steady walking speed.
function walkingProgress(t) {
  const ramp = .18;
  if (t < ramp) return t*t / (2*ramp*(1-ramp));
  if (t > 1-ramp) return 1 - (1-t)*(1-t) / (2*ramp*(1-ramp));
  return (t-ramp/2)/(1-ramp);
}
export function createLobby(...args){
  const steps=assembleLobby(...args);
  let part;
  do{part=steps.next();}while(!part.done);
  part.value.acceptInput();
  return part.value;
}

// Use task boundaries, not microtasks, so the browser can deliver input
// and paint the directory even on slow CPUs. A route change can abandon
// a partial build without mounting its canvas or retaining a WebGL context.
export async function loadLobby(host,doors,onEnter,options,current){
  const steps=assembleLobby(host,doors,onEnter,options);
  // WebKit clamps nested zero-delay timers. A posted task still yields to
  // input/rendering, without adding a timer delay to every small batch.
  // Periodically use a normal task. A long chain of prioritized continuations
  // can otherwise starve the worker that prepares surface data for first paint.
  const channel=new MessageChannel();
  let slices=0;
  try{
    let part;
    while(!(part=steps.next()).done){
      if(!globalThis.scheduler?.yield || ++slices%12===0)await new Promise(resolve=>{
        channel.port1.onmessage=()=>resolve();
        channel.port2.postMessage(null);
      });
      else await scheduler.yield();
      if(!current()){
        steps.return();
        return null;
      }
    }
    return part.value;
  }finally{
    channel.port1.close();
    channel.port2.close();
  }
}
function* assembleLobby(host, doors, onEnter, options = {}) {
  const plan = {halfWidth:5.7,halfDepth:5.9};
  const mainDoor = {x:0,z:plan.halfDepth,nx:0,nz:1,yaw:0,width:4.8};
  const clearRadius = .16, opening = mainDoor.width/2-clearRadius;
  const scene = new T.Scene();
  scene.background=new T.Color(0xc5ddec);
  const reflectionBacking=new T.Color(0x211e1b);
  scene.fog=new T.FogExp2(0xc5ddec,0);
  const camera = new T.PerspectiveCamera(61, 1, .06, parkFar);
  camera.rotation.order = "YXZ";
  const {renderer,release}=publicRenderer(T,host,{antialias:true,stencil:true,powerPreference:"high-performance"});
  const canvas = renderer.domElement;
  const finishesQueue=options.editor?null:finishQueue(renderer);
  let clouds,building=true,firstFrame=true,shown=false,earlyInput;
  let openingFrame=options.startZone!=="lobby";
  host.classList.toggle("garden-opening",openingFrame);
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "展場大廳");
  canvas.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown ArrowLeft ArrowRight W A S D E Q PageUp PageDown Enter R");
  const listeners = new AbortController();
  const coats=options.editor?null:prepareCoats(listeners.signal,invalidate);
  const listen = (target, type, handler) => target.addEventListener(type, handler, {signal: listeners.signal});
  const keys = new Map();
  const raycaster = new T.Raycaster(), point = new T.Vector2();
  const entrancePoint=new T.Vector3();
  const opaqueMeshes=[],intersectionPoint=new T.Vector3(),obstructions=[];
  const visibleSpace=new T.Frustum(),viewProjection=new T.Matrix4();
  const southGlazing=new T.Box3(new T.Vector3(-5.7,0,mainDoor.z-.34),new T.Vector3(5.7,3.9,mainDoor.z+.2));
  const westGlazing=new T.Box3(
    new T.Vector3(-plan.halfWidth-.45,westWindow.sill,mainDoor.z+westWindow.start),
    new T.Vector3(-plan.halfWidth,westWindow.head,mainDoor.z+westWindow.end));
  const clerestory=new T.Box3(new T.Vector3(-4.9,3.19,corridor.exterior),new T.Vector3(4.9,6,corridor.wallNorth));
  const passage=new T.Box3(new T.Vector3(corridor.doorLeft,0,corridor.doorZ-.18),
    new T.Vector3(corridor.doorRight,corridor.doorHead,corridor.doorZ+.18));
  let lower,arcade,arcadeMirror,filmHall,arcadeKey,walkPlan;
  let doorReflection, floorReflection, unsubscribeLight, weatherTimer, floorTargets, stairSigns, destinationRing;
  const compact=matchMedia("(any-pointer:coarse), (max-width:700px)").matches;
  const contactPass=contactLight(T,renderer,compact,false);
  const quality=document.getElementById("quality");
  const governor=motionBudget(),interiorQuality=indoorResolution();
  const sampledPosition=new T.Vector3(),sampledRotation=new T.Quaternion();
  let reflectionDelay=28,outdoorFog=0,dayStrength=0,adaptedAt=0,stillSince=0,adjustedAt=-Infinity,settleTimer,dust;
  function adapt(now){
    if(options.editor)return;
    const position=camera.position;
    const travel=!sampledPosition.equals(position)||!sampledRotation.equals(camera.quaternion);
    if(travel){
      sampledPosition.copy(position);sampledRotation.copy(camera.quaternion);stillSince=now;
    }
    const moving=now-stillSince<540;
    const mode=quality?.value||"自動";
    const adaptive=mode==="自動"||mode==="流暢";
    const indoors=zone==="lobby";
    const cap=governor.sample(!indoors && adaptive && travel && now-adjustedAt>=95,now-adaptedAt);
    const ceiling=drawingRatio(mode,compact,canvas.clientWidth,canvas.clientHeight,moving);
    const ratio=indoors ? interiorQuality.sample(mode,compact,canvas.clientWidth,canvas.clientHeight,
      travel && now-adjustedAt>=95,now-adaptedAt) : moving&&adaptive?Math.min(cap,ceiling):ceiling;
    // Keep a close reflection responsive. The small strip visible from
    // the path and reflections in a stationary view can update less often.
    reflectionDelay=options.editor||mode==="極致"||mode==="高畫質"?28:
      !moving?116:zone==="grounds" && position.z-mainDoor.z>4?84:
      mode==="流暢"||cap<1||compact?52:28;
    if(now-adjustedAt>640 && Math.abs(renderer.getPixelRatio()-ratio)>.065){
      renderer.setPixelRatio(ratio);adjustedAt=now;
    }
    // Keep the last frame sharp even with reduced motion (no ambient timer).
    if(travel && (!compact || ratio<ceiling)){
      clearTimeout(settleTimer);settleTimer=setTimeout(invalidate,680);
    }
    const inside=zone==="grounds"?0:1-T.MathUtils.smoothstep(position.z,mainDoor.z-3,mainDoor.z);
    // Adapt to the field of view as well as the threshold. Turning
    // back towards the luminous garden should protect the highlights.
    const facing=-Math.cos(camera.rotation.y)*Math.cos(camera.rotation.x);
    const windowView=T.MathUtils.smoothstep(facing,.26,.94)*
      T.MathUtils.smoothstep(position.z,-4.6,2.6)*(1-T.MathUtils.smoothstep(Math.abs(position.x),2.4,5.65));
    const goal=1.04+dayStrength*(inside*(.225-.275*windowView)-.072);
    const blend=adaptedAt?1-Math.exp((adaptedAt-now)/(goal>renderer.toneMappingExposure?490:230)):1;
    renderer.toneMappingExposure+=blend*(goal-renderer.toneMappingExposure);
    if(Math.abs(renderer.toneMappingExposure-goal)>.003)dirty=true;
    adaptedAt=now;
    dust?.frame(now,renderer.getPixelRatio(),!reducedMotion.matches && zone==="lobby" && position.z> -6.8);
  }
  let daylight,tour,solarTick=-1,restoreDaylight,fireflyWalk,visit;
  let walkingEye,chosenAnimal=-1;
  const speaker=new T.Vector3();
  const sunFrom=new T.Vector3(),sunTo=new T.Vector3();
  let releaseBake, acoustics, interior, grounds, stick, observer, zone, artwork, editView, looking;
  let disposed = false, paused = false, entering = false, space = false;
  let drag = null, dirty = true, frame = 0, last = 0;
  let approach = null, hoverPosition=null, hovered=null, hoverSample=-Infinity, hoverPending=false;
  let stereoOrigin=null, stereoBlend=0;
  const rhythm=walkingRhythm();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function invalidate() {
    dirty = true;
    if (!building && !frame && !disposed && !paused && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function clearInput() {
    tour?.release();
    keys.clear();
    space = false;
    stick?.release();
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = null;
    setPointerHighlight(null);
    canvas.style.cursor = "grab";
  }
  let centre,centreUrl="./sports-centre.js?v=nature200";
  // The door opens on pointerup. Suppress the subsequent iOS tap on the
  // newly exposed sport button beneath the visitor's finger.
  canvas.addEventListener("touchend",event=>{
    if(centre && event.cancelable)event.preventDefault();
  },{passive:false,signal:listeners.signal});
  function playSports(onClose){
    if(centre||paused||options.editor||disposed||entering)return;
    setPaused(true);
    leaveGarden();
    const ui=document.createElement("dialog");
    ui.className="sport-house";ui.setAttribute("aria-label","運動中心");
    ui.innerHTML=`<div class="sport-directory"><header><p role="status">運動中心載入中…</p>
      <button data-retry hidden>重試</button><button data-back>回園區</button></header></div>`;
    function leave(){
      ui.close();ui.remove();centre=null;
      if(!disposed){setPaused(false);canvas.focus({preventScroll:true});onClose?.();}
    }
    const pending=centre={dispose:leave};
    const loader=ui.firstElementChild;
    const retry=ui.querySelector("[data-retry]");
    ui.querySelector("[data-back]").onclick=leave;
    ui.oncancel=event=>{event.preventDefault();leave();};
    host.append(ui);ui.showModal();
    async function load(){
      retry.hidden=true;ui.querySelector("p").textContent="運動中心載入中…";
      try{
        const {sportsCentre}=await import(centreUrl);
        if(disposed||centre!==pending)return;
        centre=sportsCentre(T,ui,leave);
        ui.oncancel=null;
      }catch(error){
        centreUrl=centreUrl.split("&")[0]+"&retry="+Date.now();
        if(disposed||centre!==pending)return;
        ui.replaceChildren(loader);
        ui.querySelector("p").textContent="運動中心載入失敗";
        retry.hidden=false;
        console.warn(error);
      }
    }
    retry.onclick=load;
    load();
  }
  let lensBlend=0,landingLens=0,dialTick=null;
  function land({eye,target},keepBearing=false){
    if(keepBearing){
      const p=camera.position;
      const safe=(x,z)=>grounds.canWalk(x,z,clearRadius) && outsideAt({x,z});
      let x=p.x,z=p.z;
      // Orbiting a fountain or a moving animal can leave the eye over
      // water or inside a planter. Choose a nearby free patch on land.
      if(!safe(x,z)){
        let found=false;
        for(let ring=1;ring<=14 && !found;ring++){
          for(let i=0;i<24;i++){
            const a=camera.rotation.y+Math.PI*i/12;
            x=p.x+Math.sin(a)*ring*.15;z=p.z+Math.cos(a)*ring*.15;
            if(safe(x,z)){found=true;break;}
          }
        }
        if(!found){
          x=eye[0];z=eye[2]+grounds.root.position.z;
          if(!safe(x,z))return false;
        }
      }
      cancelApproach();
      landingLens=camera.fov;
      lensBlend=reducedMotion.matches?0:1;
      const ground=grounds.heightAt(x,z);
      const height=clamp(p.y-ground,.5,2.9);
      walkingEye=Math.abs(height-eyeHeight)>.001?eyeHeight:undefined;
      p.set(x,ground+height,z);
      camera.rotation.x=clamp(camera.rotation.x,-1.13,1.13);
      camera.updateMatrixWorld();invalidate();
      return true;
    }
    lensBlend=0;
    clearInput();cancelApproach();walkingEye=undefined;
    const [x,,z]=eye,depth=grounds.root.position.z;
    camera.position.set(x,eyeHeight+grounds.heightAt(x,z+depth),z+depth);
    camera.lookAt(target[0],target[1],target[2]+depth);camera.updateMatrixWorld();
    syncZone();fitView();invalidate();
  }
  function setPaused(value) {
    if (disposed) return;
    clearInput();
    if (value && !stereoOrigin) cancelApproach();
    clearTimeout(weatherTimer);
    paused = Boolean(value);
    artwork?.pause(paused);
    if(paused)finishesQueue?.pause();
    else if(shown)finishesQueue?.start();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!paused) invalidate();
  }
  // A point behind the entrance can be outdoors, beside or behind either
  // storey. Only the solid museum footprint contains the stair elevation.
  function outsideAt({x,z}) {
    if(zone==="lobby" && below({x,z}))return false;
    if(z<=stairs.top && z>=stairs.upperBack && x>=stairs.upperLeft && x<=stairs.upperRight)return false;
    return z>mainDoor.z || Math.abs(x)>plan.halfWidth || z<stairs.upperBack-.16 ||
      (z< -plan.halfDepth && grounds.canWalk(x,z,clearRadius));
  }
  const floorAt=z=>supportedHeight(stairs.start-z,stairs);
  const indoorFloor=p=>below(p)?lowerLevel(p):floorAt(p.z);
  const elevation=p=>outsideAt(p)?grounds.heightAt(p.x,p.z):indoorFloor(p);
  function syncZone() {
    const next = tour?.active || outsideAt(camera.position) ? "grounds" : "lobby";
    if(next!==zone) {
      zone=next;
      if(zone==="lobby")restoreDaylight?.();
      options.onZone?.(zone);
    }
  }
  function fitView() {
    if(options.editor || tour?.air)return;
    // A vertical phone can read the full entry façade from the forecourt.
    // On the walk inside, the wider architectural view eases into eye level.
    const wide=clamp(T.MathUtils.radToDeg(2*Math.atan(Math.tan(.449)/camera.aspect)),48,91);
    const fromEntry=zone==="grounds"?Math.hypot(camera.position.z-plan.halfDepth,Math.max(0,Math.abs(camera.position.x)-3)):camera.position.z-plan.halfDepth;
    const blend=T.MathUtils.smoothstep(fromEntry,1.2,8);
    // Keep the nearby directory legible on a tall screen as the forecourt opens into the foyer.
    const portrait=zone==="lobby" && below(camera.position) ?
      T.MathUtils.smoothstep(-camera.position.x,0,4) : 0;
    const interiorWidth=clamp(T.MathUtils.radToDeg(2*Math.atan(.79/camera.aspect)),62,65+13*portrait);
    const inside=1-T.MathUtils.smoothstep(fromEntry,-1.4,3.4);
    // Widen gently on the north approach so the rail and the canopy
    // stay in the same frame. Portrait already has a taller field of view.
    const apron=zone==="grounds"?T.MathUtils.smoothstep(mainDoor.z-camera.position.z,52,56.8)*
      (1-T.MathUtils.smoothstep(Math.abs(camera.position.x),4.8,9)):0;
    const waterfall=zone==="grounds"?1-T.MathUtils.smoothstep(Math.hypot(camera.position.x+51.5,camera.position.z-mainDoor.z+71.7),4,13):0;
    const gate=zone==="grounds"?1-T.MathUtils.smoothstep(Math.hypot(camera.position.x+2.37,camera.position.z-mainDoor.z-32),7,15):0;
    const normal=T.MathUtils.lerp(T.MathUtils.lerp(61,Math.max(wide,48+21*apron,48+32*waterfall,48+gate*16),blend),interiorWidth,inside);
    const fov=lensBlend?T.MathUtils.lerp(normal,landingLens,T.MathUtils.smoothstep(lensBlend,0,1)):stereoBlend ? T.MathUtils.lerp(normal,interior.stereo.view.fov,stereoBlend) : normal;
    if(Math.abs(fov-camera.fov)>.005) { camera.fov=fov; camera.updateProjectionMatrix(); }
  }
  function cancelApproach() {
    looking=null;
    if(destinationRing)destinationRing.visible=false;
    if(stereoOrigin){
      stereoOrigin=null;
      options.onStereoFocus?.(false);
      invalidate();
    }
    if (!approach) return;
    approach = null;
    options.onTravel?.(false);
    invalidate();
  }
  function startApproach(kind) {
    if(disposed || paused || entering)return false;
    if(approach?.kind===kind)return true;
    tour?.stop();
    cancelApproach();
    clearInput();
    const reception=receptionView(camera.aspect,mainDoor.z),inbound=kind==="museum";
    const floorPathStart=camera.position.clone();floorPathStart.y=eyeHeight;
    const passage=museumPassage(floorPathStart,inbound,mainDoor.z,reception,grounds,interior);
    if(!passage)return false;
    canvas.focus({preventScroll:true});
    const gaze=passageGaze(camera.position,mainDoor.z,reception,inbound);
    const beginTurn=Math.abs(shortestTurn(gaze.yaw-camera.rotation.y));
    approach={...passage,kind,reception,inbound,eye:localEye(),elapsed:0,arrived:false,
      yaw:camera.rotation.y,pitch:camera.rotation.x,targetYaw:camera.rotation.y,
      turnTime:clamp(.35+.28*beginTurn,.35,.92),reduced:reducedMotion.matches};
    options.onTravel?.(true);
    invalidate();
    return true;
  }
  function enter(index) {
    if(!doors[index] || disposed || paused || entering)return false;
    cancelApproach();
    clearInput();
    entering=true;
    try {
      onEnter(index);
    } finally {
      entering=false;
    }
    return true;
  }
  function enterMuseum() {
    if(zone!=="grounds")return false;
    return startApproach("museum");
  }
  function exitMuseum() {
    if(zone!=="lobby")return false;
    return startApproach("grounds");
  }
  function advanceApproach(dt) {
    const step = approach;
    step.elapsed += dt;
    const t=step.reduced ? 1 : clamp(step.elapsed/step.seconds,0,1);
    const progress=walkingProgress(t);
    // Cover the long forecourt efficiently and slow through the nearby casing and threshold.
    const covered=step.inbound ? 1-(1-progress)**1.56 : progress;
    const {x,z}=camera.position;
    step.route.getPoint(covered,camera.position);
    if(!step.reduced)rhythm.travel(camera.position.x-x,camera.position.z-z);
    camera.position.y=step.eye+elevation(camera.position);
    const aim=passageGaze(camera.position,mainDoor.z,step.reception,step.inbound);
    step.targetYaw+=shortestTurn(aim.yaw-step.targetYaw);
    const turn=step.reduced ? 1 : T.MathUtils.smoothstep(step.elapsed,0,step.turnTime);
    camera.rotation.set(T.MathUtils.lerp(step.pitch,aim.pitch,turn),T.MathUtils.lerp(step.yaw,step.targetYaw,turn),0,"YXZ");
    step.arrived=t===1;
    dirty = true;
  }
  function resetView(outdoors,gardenView) {
    rhythm.reset();
    walkingEye=undefined;
    lensBlend=0;stereoBlend=0;
    if(outdoors && walkingViews.has(gardenView)){
      land(walkingViews.get(gardenView));
      return;
    }
    if(outdoors && gardenView==="lookout"){
      land(lookout);
      return;
    }
    if(outdoors && gardenView==="fireflies"){
      // Stand on the stream side of the tea pavilion, clear of its posts.
      const narrow=host.clientWidth<host.clientHeight,d=grounds.root.position.z;
      camera.position.set(narrow?22.75:23.25,eyeHeight,d-(narrow?22.6:22.4));
      camera.lookAt(narrow?26:27,1.1,d-25.5);
    }else if(outdoors && gardenView==="grove"){
      grounds.wildlife.groveView(camera);
    }else if (outdoors) {
      const phone=matchMedia("(max-width:700px), (pointer:coarse) and (max-height:550px)").matches;
      camera.position.set(phone ? -1.22 : 7.5,eyeHeight,plan.halfDepth+(phone ? 16.8 : 20.3));
      camera.lookAt(phone ? .12 : -1.55,phone ? 3.07 : 4.34,plan.halfDepth+.36);
    } else {
      const pose=receptionView(host.clientWidth/Math.max(1,host.clientHeight),mainDoor.z);
      camera.position.set(pose.x,eyeHeight,pose.z);
      camera.rotation.set(pose.pitch,pose.yaw,0,"YXZ");
    }
    camera.updateMatrixWorld();
    syncZone();
    fitView();
    invalidate();
  }
  let pendingReturn;
  function landInArcade(from){
    if(disposed || options.editor || !lower)return;
    pendingReturn=null;
    const door=from && lower.doors.find(d=>d.showId===from.id && d.room===from.room);
    tour?.stop(false);clearInput();cancelApproach();artwork?.clearFocus();
    stereoBlend=0;walkingEye=undefined;
    const x=(lower.right+lower.left)/2, y=lower.y+eyeHeight;
    // At the rear of the auditorium face the open aisle back to the foyer.
    if(door?.cinema){
      camera.position.set(door.x-4.24,y,door.z);
      camera.rotation.set(-.035,-Math.PI/2,0,"YXZ");
    }else if(door){
      camera.position.set(door.x-door.side*.94,y,door.z);
      const towardEnd=door.z>lower.back+5;
      camera.lookAt(x,y-.09,door.z+(towardEnd?-3.45:3.45));
    }else if(camera.aspect<.85){
      camera.position.set(lower.right-.75,y,descent.z);
      camera.rotation.set(-.035,Math.PI/2-.153,0,"YXZ");
    }else{
      camera.position.set(x+1.08,y,descent.z+1.82);
      camera.lookAt(lower.left+.18,y+.22,descent.z-2.3);
    }
    if(zone!=="lobby"){zone="lobby";options.onZone?.(zone);}
    camera.updateMatrixWorld();fitView();invalidate();
    canvas.focus({preventScroll:true});
  }
  function upperGallery(){
    if(disposed || options.editor)return;
    tour?.stop(false);clearInput();cancelApproach();artwork?.clearFocus();
    stereoBlend=0;walkingEye=undefined;
    camera.position.set(stairs.centre,stairs.rise+eyeHeight,stairs.top-.67);
    camera.lookAt(.74,stairs.rise+1.46,-39.75);
    camera.updateMatrixWorld();syncZone();fitView();invalidate();
    canvas.focus({preventScroll:true});
  }
  function home() {
    artwork?.clearFocus();
    if (disposed) return;
    tour?.stop(false);clearInput();
    cancelApproach();
    restoreDaylight?.();
    resetView(zone==="grounds");
    canvas.focus({preventScroll: true});
  }
  function turn(yaw, pitch) {
    if (paused || disposed) return;
    camera.rotation.y += yaw;
    camera.rotation.x = clamp(camera.rotation.x + pitch, -1.13, 1.13);
    camera.updateMatrixWorld();
    invalidate();
  }
  const localEye=()=>camera.position.y-elevation(camera.position);
  function eyeLimit({x,z}){
    if(zone==="grounds")return 2.90;
    if(below({x,z}) || (z< -11.28 && z> -14.97))return 2.21;
    if(x<=.42 || z<=stairs.start-1)return 2.90;
    if(z<corridor.vestibuleBack)return T.MathUtils.lerp(corridor.firstTurn.head-.18,2.90,T.MathUtils.smoothstep(
      Math.min(corridor.vestibuleBack-z,Math.abs(z-stairs.lowerWall)-.24),0,.85));
    // Ease a raised viewpoint down before the track and the stone lintels.
    return T.MathUtils.lerp(corridor.firstTurn.head-.18,2.90,T.MathUtils.smoothstep(z-corridor.doorZ,.36,1.56));
  }
  function setEyeLevel(value) {
    if(!Number.isFinite(value) || disposed || (tour?.active && !tour.walk()))return;
    cancelApproach();
    walkingEye=undefined;
    camera.position.y=elevation(camera.position)+clamp(value,.18,eyeLimit(camera.position));
    invalidate();
  }
  function setViewAngles(pitch,yawStep=0) {
    if(!Number.isFinite(pitch) || !Number.isFinite(yawStep) || disposed || (tour?.active && !tour.walk()))return;
    cancelApproach();
    camera.rotation.x=clamp(T.MathUtils.degToRad(pitch),-1.13,1.13);
    camera.rotation.y+=T.MathUtils.degToRad(yawStep);
    camera.updateMatrixWorld();invalidate();
  }
  // The look-ahead probes cannot change floors, open doors or start a visit.
  function resolveStep(pos,x,z) {
    const entranceZ=mainDoor.z;
    if(Math.abs(pos.z-entranceZ)<.33 && Math.abs(pos.x)<=opening+.0001)
      x=clamp(x,-opening,opening);
    if(zone==="grounds") {
      // The exterior footprint ends at the portal. Ignore the foundation
      // beyond the sill during probes into the lobby.
      if(pos.z>entranceZ-.8 && z<entranceZ && Math.abs(x)<=opening)return {x,z};
      if(!grounds.canWalk(x,pos.z,clearRadius))x=pos.x;
      if(!grounds.canWalk(x,z,clearRadius))z=pos.z;
      return {x,z};
    }
    if(z>entranceZ-.33 && Math.abs(x)<=opening)return {x,z};
    const low=below(pos);
    const nextX=low?x:interiorX(x,z);
    const nextZ=low?z:clamp(z,stairs.upperBack+.28,plan.halfDepth-.33);
    return interior.constrainLobbyStep(pos.x,pos.z,nextX,nextZ);
  }
  function walk(side, forward) {
    const pos=camera.position,yaw=camera.rotation.y;
    const dx=Math.cos(yaw)*side-Math.sin(yaw)*forward;
    const dz=-Math.sin(yaw)*side-Math.cos(yaw)*forward;
    const next=assistedStep(pos,dx,dz,resolveStep,forward>0 && Math.abs(side)<forward*.3);
    const low=zone==="lobby" && below(pos),travelX=next.x-pos.x;
    const climb=elevation(next)-elevation(pos);
    rhythm.travel(next.x-pos.x,next.z-pos.z,climb);
    pos.y+=climb;
    if(walkingEye!==undefined){
      // Recover the visitor's chosen eye level over actual travel. Pushing
      // into a wall should not raise the camera, even while a key is held.
      const rise=walkingEye+elevation(next)-pos.y;
      const travel=Math.hypot(next.x-pos.x,next.z-pos.z);
      const correction=clamp(rise,-travel*.86,travel*.86);
      pos.y+=correction;
      if(Math.abs(rise-correction)<.001)walkingEye=undefined;
    }
    pos.x=next.x;pos.z=next.z;
    syncZone();
    if(low && !paused && travelX){
      const door=walkPlan.crossing(pos,travelX);
      if(door)crossGallery(door);
    }
    invalidate();
  }
  function direction(code) {
    if (code === "ArrowUp" || code === "KeyW") return [0, 1];
    if (code === "ArrowDown" || code === "KeyS") return [0, -1];
    return code === "ArrowLeft" || code === "KeyA" ? [-1, 0] : [1, 0];
  }
  function moveOrTurn(side, forward, amount, rotate) {
    if (rotate) turn(-side * amount, forward * amount);
    else {
      const steps=Math.max(1,Math.ceil(Math.hypot(side,forward)*amount/.09));
      for(let i=0;i<steps && !paused;i++)walk(side*amount/steps,forward*amount/steps);
    }
  }
  function setWorks(works){
    if(disposed)return;
    if(!stereoOrigin && !looking?.crossing && !looking?.floor)looking=null;
    if(drag?.action?.startsWith("work:"))drag.action=null;
    artwork?.dispose();
    interior.field.refresh();
    artwork=works.length ? hangLobby(scene,renderer,works,invalidate,options.resolveSource,
      options.editor?null:{camera,compact,outside:(zone??options.startZone)==="grounds"}) : null;
    // A slow catalogue can arrive during the first orbit. Link new mounts
    // together instead of waiting for every material inside the next draw.
    if(artwork && prepared && zone==="grounds"){
      const exhibition=scene.children.find(o=>o.name==="lobby-exhibition");
      if(exhibition)prepareView(exhibition);
    }
    invalidate();
  }
  function viewRoute(end,waypoints=interior.lobbyRoute(camera.position,end)){
    if(!waypoints)return null;
    const start=camera.position.clone();
    // Interpolate eye height relative to the floor, even for a route between
    // two works on opposite floors. Restore the terrain after sampling.
    start.y-=elevation(start);
    end=end.clone();
    end.y-=elevation(end);
    const points=[start,...waypoints.map(o=>new T.Vector3(o.x,start.y,o.z)),end];
    const route=new T.CurvePath();
    for(let i=1;i<points.length;i++)route.add(new T.LineCurve3(points[i-1],points[i]));
    return route;
  }
  function approachStereo(back=false){
    if(disposed || paused || entering || zone!=="lobby" || back!==Boolean(stereoOrigin) || looking?.to===0)return false;
    if(!back){
      cancelApproach();
      artwork?.clearFocus();
      stereoOrigin={position:camera.position.clone(),quaternion:camera.quaternion.clone()};
      options.onStereoFocus?.(true);
    }
    clearInput();
    canvas.focus({preventScroll:true});
    const destination=back?stereoOrigin:interior.stereo.view;
    const route=viewRoute(destination.position);
    if(!route){cancelApproach();return false;}
    looking={route,start:camera.quaternion.clone(),target:destination.quaternion,
      time:0,seconds:back ? .38 : .46,instant:reducedMotion.matches,from:stereoBlend,to:back?0:1};
    invalidate();
    return true;
  }
  function crossCorridor(){
    if(paused || disposed || entering || looking?.crossing)return false;
    cancelApproach();clearInput();artwork?.clearFocus();
    const ahead=camera.position.z>=corridor.doorZ;
    const destination=new T.Vector3(corridor.doorX,eyeHeight,ahead?descent.z:corridor.doorZ+2.28);
    const route=viewRoute(destination);
    if(!route)return false;
    const target=new T.Quaternion().setFromEuler(new T.Euler(ahead?-.235:0,ahead?Math.PI/2:Math.PI,0,"YXZ"));
    looking={crossing:true,route,start:camera.quaternion.clone(),target,time:0,
      instant:reducedMotion.matches,seconds:clamp(.48+.05*route.getLength(),.64,1.2)};
    invalidate();
    return true;
  }
  function takeStairs(up){
    const z=up?stairs.top-1.8:stairs.start+2.2;
    const route=viewRoute(new T.Vector3(stairs.centre,eyeHeight+floorAt(z),z));
    if(!route)return false;
    cancelApproach();clearInput();artwork?.clearFocus();
    const target=new T.Quaternion().setFromEuler(new T.Euler(0,up?.39:Math.PI,0,"YXZ"));
    looking={crossing:true,route,start:camera.quaternion.clone(),target,time:0,
      incline:up?.17:-.33,seconds:clamp(.48+.11*route.getLength(),1.35,2.2),instant:reducedMotion.matches};
    invalidate();
    return true;
  }
  function crossGallery(door){
    if(!door || paused || entering || disposed || options.editor)return false;
    cancelApproach();clearInput();
    entering=true;
    try{
      options.enterArcade?.(door);
    }finally{entering=false;}
    return true;
  }
  // A tap on a sign over a real opening walks along the same connected
  // floor as the stick. Manual input cancels the route before crossing.
  function lowerTrip(action,door){
    if(paused || disposed || options.editor)return false;
    const down=action==="lower-down",up=action==="lower-up";
    const along=action==="arcade-next",exitFilm=action==="film-exit";
    if(!down && !up && !along && !exitFilm && !door)return false;
    const end=new T.Vector3();
    let yaw;
    if(along || exitFilm){
      const z=along?Math.max(lower.back+1,descent.z-4.2):filmHall.door.z;
      end.set((lower.left+lower.right)/2,eyeHeight+lower.y,z);
      yaw=along?0:Math.PI;
    }else if(down || up){
      end.set(down?lower.right-.75:2.82,eyeHeight+(down?lower.y:0),descent.z);
      yaw=down?Math.PI/2-(camera.aspect<.85?.153:.038):-Math.PI/2;
    }else{
      end.set(door.x+door.side*(door.cinema?4.45:-.41),eyeHeight+lower.y,door.z);
      yaw=-door.side*Math.PI/2;
    }
    const route=viewRoute(end);
    if(!route)return false;
    cancelApproach();clearInput();artwork?.clearFocus();
    const target=new T.Quaternion().setFromEuler(new T.Euler(down || up?-.035:.005,yaw,0,"YXZ"));
    looking={route,target,time:0,start:camera.quaternion.clone(),crossing:true,
      incline:down?-.37:up?.34:0,instant:reducedMotion.matches,
      seconds:clamp(.26+.115*route.getLength(),.38,3.15),door:door && !door.cinema?door:null};
    invalidate();
    return true;
  }
  function interiorX(x,z){
    return z<stairs.top?clamp(x,stairs.upperLeft+.27,stairs.upperRight-.27):clamp(x,-plan.halfWidth+.33,plan.halfWidth-.33);
  }
  function walkToSurface(hit){
    if(!hit || paused || disposed || entering)return false;
    const subject=hit.animalTarget;
    const outdoor=Boolean(subject)||grounds.floors.includes(hit.object),door=mainDoor.z;
    let {x,z}=subject || hit.point;
    const eye=localEye(),start=camera.position.clone();
    const outside=(x,z)=>grounds.canWalk(x,z,clearRadius) && outsideAt({x,z});
    if(subject){
      // Leave space for the whole animal. Try the visitor's side first,
      // then either side of a rail, light or pond. Use the normal paths.
      const bearing=Math.atan2(start.x-x,start.z-z);
      const range=clamp(Math.hypot(start.x-x,start.z-z),1.25,subject.y>1 ? 1.28 : 1.33);
      const side=[0,.45,-.45,.94,-.94,1.57,-1.57,2.4,-2.4,Math.PI]
        .map(a=>({x:x+range*Math.sin(bearing+a),z:z+range*Math.cos(bearing+a)}))
        .find(q=>outside(q.x,q.z));
      if(!side)return false;
      ({x,z}=side);
    }else if(outdoor){
      if(Math.abs(x)<=opening && z>door-.38)z=Math.max(z,door+.46);
      if(!outside(x,z))return false;
    }else if(below({x,z}) && zone==="lobby"){
      ({x,z}=walkPlan.project({x,z}));
    }else{
      x=interiorX(x,z);
      z=clamp(z,stairs.upperBack+.28,plan.halfDepth-.33);
      const safe=interior.constrainLobbyStep(x,z,x,z);
      if(Math.hypot(safe.x-x,safe.z-z)>.46)return false;
      x=safe.x;z=safe.z;
    }
    // Lower the camera for a cat, leaving the visitor's normal eye
    // height intact for the next step or floor destination.
    const cat=subject && subject.y<1;
    const targetEye=cat ? Math.min(.81,eye) : walkingEye??eye;
    const end=new T.Vector3(x,targetEye+elevation({x,z}),z);
    // Clicks through the main entrance must use the actual opening. On
    // either side of the sill, use the same obstacle plan as manual walks.
    const via=[];
    function outsideLeg(a,b){
      const climbing=[a,b].some(p=>mountainFloor(p.x,p.z-door)!==null);
      const points=outsidePath(a,b,door,outside,climbing?mountainTrail:undefined);
      if(!points)return false;
      via.push(...points.slice(0,-1));return true;
    }
    function insideLeg(a,b){
      const points=interior.lobbyRoute(a,b);
      if(!points)return false;
      via.push(...points);return true;
    }
    if(outdoor===(zone==="grounds")){
      if(!(outdoor?outsideLeg:insideLeg)(start,end))return false;
    }else{
      const portalX=clamp(start.x+(x-start.x)*(door-start.z)/(z-start.z),-1.9,1.9);
      const near=new T.Vector3(portalX,eye,door+(outdoor?-.40:.46));
      const far=new T.Vector3(portalX,eye,door+(outdoor?.46:-.40));
      if(!(outdoor?insideLeg:outsideLeg)(start,near))return false;
      via.push(near,far);
      if(!(outdoor?outsideLeg:insideLeg)(far,end))return false;
    }
    const route=viewRoute(end,via);
    if(!subject && route.getLength()<.025)return false;
    cancelApproach();clearInput();artwork?.clearFocus();
    walkingEye=cat ? walkingEye??eye : undefined;
    if(!subject)destinationRing.position.set(x,(outdoor?hit.point.y:Math.max(hit.point.y,indoorFloor({x,z})))+.012,z);
    destinationRing.visible=!subject && !reducedMotion.matches;
    const target=camera.quaternion.clone();
    if(hit.gate)target.setFromEuler(new T.Euler(.025,0,0,"YXZ"));
    if(subject){
      const dx=end.x-subject.x,dz=end.z-subject.z;
      const pitch=Math.atan2(subject.y-end.y,Math.hypot(dx,dz));
      target.setFromEuler(new T.Euler(clamp(pitch,-1.13,1.13),Math.atan2(dx,dz),0,"YXZ"));
    }
    if(!outdoor && z<stairs.start && z>stairs.top && z>start.z && Math.cos(camera.rotation.y)<-.6)
      target.setFromEuler(new T.Euler(Math.min(camera.rotation.x,-.25),camera.rotation.y,0,"YXZ"));
    looking={animal:hit.animalIndex,floor:true,route,start:camera.quaternion.clone(),target,time:0,
      seconds:floorSeconds(route.getLength(),walkMetres*preferences.pace,outdoor?5:2.35),stepRoute:true,instant:reducedMotion.matches};
    invalidate();
    return true;
  }
  // A sculpture can be approached from either side. Keep the same
  // field of view as walking, fitting the volume to the narrower axis.
  function approachDisplay(index){
    const item=interior.sculptures[index];
    if(!item||options.editor||zone!=="lobby"||entering)return false;
    const {centre,height,width,depth,angle}=item;
    const fill=compact?.69:.74;
    const distance=Math.min(3.02,depth+Math.max(height,width/camera.aspect)/(2*fill*Math.tan(camera.fov*Math.PI/360)));
    const side=camera.position.z<centre.z-.46?-1:1;
    const destination=centre.clone();
    destination.y+=.155;
    destination.x+=side*distance*Math.sin(angle);
    destination.z+=side*distance*Math.cos(angle);
    const route=viewRoute(destination);
    if(!route)return false;
    const target=new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().lookAt(destination,centre,camera.up));
    cancelApproach();clearInput();artwork?.clearFocus();
    walkingEye??=localEye();
    looking={route,floor:true,start:camera.quaternion.clone(),target,time:0,
      instant:reducedMotion.matches,seconds:clamp(.42+.12*route.getLength(),.5,1.58)};
    invalidate();return true;
  }
  function approachArt(index,instant=false){
    const entry=artwork?.entries[index];
    if(!entry)return false;
    cancelApproach();clearInput();
    const {w,a,mount}=entry,s=mount.userData.spec;
    const fill=matchMedia("(any-pointer:coarse), (max-width:700px)").matches ? .62 : .74;
    const reach=.07+(a.z||0)+s.faceZ+Math.max(s.width/camera.aspect,s.height)/(2*Math.tan(camera.fov*Math.PI/360)*fill);
    const mid=clamp(a.y+(s.bottom+s.top)/2,.65,2.65),seat=w.bottom===.16;
    const u=a.x+(s.left+s.right)/2;
    const distance=clamp(reach,seat?2.35:.95,w.retreat);
    const p=wallPoint(w,u,seat?Math.max(1.32,mid):mid,distance);
    const end=interior.constrainLobbyStep(p.x,p.z,p.x,p.z);
    end.z=clamp(end.z,stairs.upperBack+.28,plan.halfDepth-.33);
    p.y=Math.min(p.y-(w.floor||0),eyeLimit(end))+floorAt(end.z);
    const route=viewRoute(new T.Vector3(end.x,p.y,end.z));
    if(!route)return false;
    const target=new T.Quaternion().setFromEuler(new T.Euler(Math.atan2(mid+(w.floor||0)-p.y,distance),w.yaw,0,"YXZ"));
    walkingEye??=localEye();
    looking={route,start:camera.quaternion.clone(),target,time:0,instant:instant||reducedMotion.matches,seconds:clamp(.36+route.getLength()*.085,.48,1.35)};
    artwork.detail(entry);
    invalidate();return true;
  }
  // Compile the visible and reflected variants separately. The initial
  // front orbit sees the glazing, not the polished floor inside. Warm the
  // rear garden for that second mirror in small batches after first paint.
  let prepared=false;
  // Start linking permanent materials while the CPU builds small moving
  // objects. Do not prepare provisional signs, incomplete geometry, or
  // temporary arcade walls that may change when the catalogue arrives.
  const linked=new WeakSet(),reflected=new WeakSet();
  const reflectionBounds=new T.Sphere();
  function behindGlazing(o){
    if(!o.frustumCulled)return false;
    const g=o.boundingSphere===undefined?o.geometry:o;
    if(!g.boundingSphere)g.computeBoundingSphere();
    reflectionBounds.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
    const {x,z}=reflectionBounds.center,r=reflectionBounds.radius;
    // Allow for the sloping upper glass and the west return.
    return z+r<=2 && z-.34*x+Math.hypot(1,.34)*r<=4 && (Math.abs(x)-r>=10 || z+r<=-6);
  }
  function* primeLandscape(root){
    releaseBake=applyPavilionBake(T,scene,invalidate);
    if(!renderer.extensions.has("KHR_parallel_shader_compile"))return;
    const batch=new T.Group(),meshes=[],mirrors=[];
    root.updateWorldMatrix(true,true);
    for(const child of scene.children){
      child.traverse(o=>{
        if(!o.material || !o.geometry || o.parent===interior.signGroup)return;
        meshes.push(o);
        if(child!==root || !behindGlazing(o))mirrors.push(o);
      });
    }
    // Submit the common reflection variants while there is still CPU work
    // left to overlap with linking. No camera choice is assumed here.
    for(const queue of [meshes,mirrors]){
      const mirror=queue===mirrors;
      const ready=mirror?reflected:linked;
      while(queue.length){
        batch.children=queue.splice(0,88);
        if(mirror)linearPrograms(batch);
        else renderer.compile(batch,camera,scene);
        for(const mesh of batch.children)ready.add(mesh);
        yield;
      }
    }
  }
  const floorQueue=[];
  function linearPrograms(subject){
    const target=new T.WebGLRenderTarget(1,1),previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);
      renderer.compile(subject,camera,scene);
    }finally{
      renderer.setRenderTarget(previous);
      target.dispose();
    }
  }
  function prepareView(subject=scene){
    if(!renderer.extensions.has("KHR_parallel_shader_compile"))return;
    if(subject!==scene){
      renderer.compile(subject,camera,scene);
      linearPrograms(subject);
      return;
    }
    const {x,z}=camera.position;
    const front=zone==="grounds" && tour?.air && Math.abs(x)<10 && z>20;
    const screen=new T.Group(),reflection=new T.Group();
    if(front)scene.updateMatrixWorld();
    for(const child of scene.children){
      // The temporary corridor goes away when the directory arrives.
      // Never delete programs still being linked for this placeholder.
      if(child===arcade.group && options.directoryState==="loading")continue;
      child.traverse(o=>{
        if(!o.material || !o.geometry)return;
        if(o.parent===interior.signGroup && options.directoryState==="loading")return;
        // These are short-lived draw lists. Keep the live scene parents.
        if(!linked.has(o))screen.children.push(o);
        if(reflected.has(o))return;
        if(front && child===grounds.root && behindGlazing(o))floorQueue.push(o);
        else reflection.children.push(o);
      });
    }
    renderer.compile(screen,camera,scene);
    linearPrograms(reflection);
    prepared=true;
  }
  // Program reflection is lazy. Query only already linked shaders,
  // before a camera turn makes a whole family of materials visible.
  const metadata=[],discovered=new WeakSet();
  let programCount=0;
  function prepareMetadata(){
    const programs=renderer.info.programs;
    if(programCount!==programs.length){
      programCount=programs.length;
      if(!renderer.extensions.has("KHR_parallel_shader_compile"))return;
      for(const program of programs)if(!discovered.has(program)){
        metadata.push(program);
        discovered.add(program);
      }
    }
    const end=performance.now()+1.4;
    for(let n=metadata.length;n && performance.now()<end;n--){
      const program=metadata.shift();
      if(!program.program)continue;
      if(!program.isReady()){metadata.push(program);continue;}
      program.getUniforms();program.getAttributes();
    }
  }
  function primeFloor(){
    const batch=new T.Group();
    // If the visitor lands straight away, batch the remainder before the
    // first reflected frame rather than blocking in each separate draw.
    batch.children=floorQueue.splice(0,tour?.air?24:floorQueue.length);
    linearPrograms(batch);
  }
  // An indoor arrival can face away from the glass. Stage one texture at a
  // time while idle so the first glance outside doesn't upload the park at once.
  let warmFrame;
  function stageGarden(){
    const queue=new Set([interior.panorama,daylight.uniforms.gardenSkyMask.value,
      daylight.uniforms.msAtlas.value]);
    const bounds=new Set();
    function collect(m){
      if(!m?.visible)return;
      for(const tex of [m.map,m.normalMap,m.roughnessMap,m.alphaMap,m.aoMap,m.emissiveMap,m.metalnessMap])
        if(tex?.isTexture)queue.add(tex);
      if(m.uniforms)for(const u of Object.values(m.uniforms))if(u?.value?.isTexture)queue.add(u.value);
    }
    grounds.root.traverse(o=>{
      // Three otherwise scans the entire mesh on the first frustum test.
      // Instanced and skinned actors own their own, changing bounds.
      if(o.isMesh && o.boundingSphere===undefined && o.geometry?.boundingSphere===null)
        bounds.add(o.geometry);
      if(Array.isArray(o.material))o.material.forEach(collect);
      else collect(o.material);
    });
    const unmeasured=[...bounds],point=new T.Vector3();
    let works,nearby=[];
    function warmArt(){
      if(works!==artwork){
        works=artwork;
        // Only the current storey and nearby walls can enter this turn.
        nearby=(works?.entries??[]).filter(e=>e.face.getWorldPosition(point).distanceToSquared(camera.position)<144 &&
          Math.abs(point.y-camera.position.y)<3 && !e.tex.isVideoTexture).map(e=>e.tex);
      }
      for(const t of nearby){
        if(!t.version || !t.image?.width || renderer.properties.get(t).__version===t.version)continue;
        renderer.initTexture(t);
        break;
      }
    }
    const textures=[...queue].filter(t=>t && !t.isRenderTargetTexture && !t.isDepthTexture && !t.isVideoTexture &&
      !t.isCubeTexture && !t.isCompressedTexture);
    const start=performance.now();
    // Program metadata is queried lazily on first use in the bundled Three.
    // Poll only linked programs, never wait for the GPU on the input path.
    const parallel=renderer.extensions.has("KHR_parallel_shader_compile");
    const programs=parallel?[...renderer.info.programs]:[];
    // Terrain arrives after the main scene. Submit its two shader variants
    // while the visitor is still looking at the directory, one mesh per tick.
    const terrain=[];
    function added({child}){
      if(child.name==="central-highlands" || child.name==="highland-treeline")terrain.push(child);
    }
    if(parallel)grounds.root.addEventListener("childadded",added);
    function stop(){
      grounds.root.removeEventListener("childadded",added);
      listeners.signal.removeEventListener("abort",stop);
    }
    listeners.signal.addEventListener("abort",stop,{once:true});
    function upload(now){
      if(disposed||paused||grounds.root.visible||now-start>4500||renderer.getContext().isContextLost())return stop();
      // Warm during a turn too, with a tighter time slice. A program
      // still linking must be retried rather than lost from the queue.
      const moving=keys.size||drag||approach||stick?.vector?.lengthSq();
      const end=performance.now()+(moving?1.5:4);
      if(!moving && terrain.length){
        const mesh=terrain.shift(),startIndex=renderer.info.programs.length;
        prepareView(mesh);
        programs.push(...renderer.info.programs.slice(startIndex));
        unmeasured.push(mesh.geometry);
      }
      if(!moving && performance.now()<end)warmArt();
      for(let n=programs.length;n && performance.now()<end;n--){
        const program=programs.shift();
        if(!program.program)continue;
        if(program.isReady?.()){
          program.getUniforms();program.getAttributes();
        }else programs.push(program);
      }
      while(unmeasured.length && performance.now()<end){
        const geometry=unmeasured.pop();
        if(!geometry.boundingSphere)geometry.computeBoundingSphere();
      }
      for(let n=textures.length;n && performance.now()<end;n--){
        const t=textures.shift();
        if(!t.version || !t.image?.width){textures.push(t);continue;}
        if(renderer.properties.get(t).__version===t.version)continue;
        // Include procedural canvas and data textures used by trees and
        // animals. Skip active render targets and dynamic video entirely.
        renderer.initTexture(t);
      }
      // The catalogue can arrive after the garden, replacing all works.
      warmFrame=requestAnimationFrame(upload);
    }
    warmFrame=requestAnimationFrame(upload);
  }
  // From the reception floor, a ray towards the northern ridge cannot
  // cross the south doors. Test the most favourable corner of the herd's
  // bounds against the west window. Allow the full field near other openings.
  function ridgeInSight(eye){
    if(zone!=="lobby" || eye.z<0 || eye.z>southGlazing.min.z || eye.y>westWindow.sill)return true;
    const ridge=grounds.prehistoric.bounds;
    const run=eye.x-westGlazing.max.x;
    if(run<=0)return true;
    const depth=eye.z-(eye.z-ridge.max.z)*run/(eye.x-ridge.min.x);
    return depth>=westGlazing.min.z-.15;
  }
  function tick(now) {
    if(renderer.getContext().isContextLost()){frame=0;return;}
    try{renderTick(now);}
    catch(error){
      frame=0;
      if(canvas.dispatchEvent(new CustomEvent("lobbyrendererror",{cancelable:true,detail:error})))throw error;
      console.warn("重新建立園區畫面",error);
    }
  }
  function renderTick(now) {
    // A nonzero frame ID suppresses duplicate requests from input applied in this tick.
    if (disposed || paused || document.hidden) { frame = 0; return; }
    const elapsed = Math.max(0, (now-last)/1000), dt = Math.min(.09,elapsed);
    if(shown && floorQueue.length)primeFloor();
    if(shown && zone==="grounds" && !options.editor &&
        (metadata.length || programCount!==renderer.info.programs.length))prepareMetadata();
    if(lensBlend){
      lensBlend=Math.max(0,lensBlend-elapsed/.32);dirty=true;
    }
    last = now;
    dialTick?.(now,dt);
    if (approach?.arrived) {
      // Keep one complete frame at the destination before switching scenes.
      const arrived=approach.kind;
      approach=null;
      options.onTravel?.(false,arrived);
      frame = 0;
      if (!disposed && !paused) invalidate();
      return;
    }
    if(looking){
      const move=looking;
      move.time+=stereoOrigin?elapsed:Math.min(.09,elapsed);
      const t=move.instant ? 1 : move.stepRoute ? floorProgress(move.time/move.seconds,move.seconds)
        : T.MathUtils.smoothstep(move.time,0,move.seconds);
      if(move.route.getLength()>.00001){
        const {x,z}=camera.position;
        move.route.getPoint(t,camera.position);
        if(!move.instant&&(move.floor||move.crossing)){
          const p=camera.position;
          rhythm.travel(p.x-x,p.z-z,elevation(p)-elevation({x,z}));
        }
        camera.position.y+=elevation(camera.position);
      }
      camera.quaternion.slerpQuaternions(move.start,move.target,t);
      if(move.incline)camera.rotation.x+=move.incline*Math.sin(Math.PI*t);
      if(stereoOrigin){
        stereoBlend=T.MathUtils.lerp(move.from,move.to,t);
        if(t===1 && move.to===0)cancelApproach();
      }
      dirty=true;
      if(t===1){
        looking=null;destinationRing.visible=false;
        if(move.animal!==undefined)chosenAnimal=move.animal;
        if(move.door && lower.doors.includes(move.door))crossGallery(move.door);
        if(paused || disposed){frame=0;return;}
      }
    }
    // Walking or dragging releases the close-up lens without a sudden jump.
    if(!stereoOrigin && stereoBlend){
      stereoBlend=reducedMotion.matches?0:Math.max(0,stereoBlend-elapsed/.20);
      dirty=true;
    }
    if (approach) advanceApproach(Math.min(.12,elapsed));
    let side = 0, forward = 0;
    let topSpeed=0,headingChange=0;
    for (const [code, key] of keys) {
      const held=Math.min(dt,Math.max(0,(now-key.start)/1000));
      if(elevationKeys[code]){
        const amount=held*.52;
        setEyeLevel(localEye()+elevationKeys[code]*amount);
        key.travel+=amount;
        continue;
      }
      const axis = direction(code);
      if(turnKey(code)){
        const delta=held*turnRate(now-key.start)*preferences.turnSpeed;
        headingChange-=axis[0]*delta;
        key.travel+=delta;
        continue;
      }
      const rate=space ? .78 : walkMetres*keyboardPace(now-key.start);
      topSpeed=Math.max(topSpeed,rate);
      const amount=held*rate;
      side += axis[0] * amount;
      forward += axis[1] * amount;
      key.travel += amount;
      if (key.turn !== space) key.mixed = true;
    }
    if(headingChange)turn(headingChange,0);
    const joy = stick?.vector;
    if (joy?.lengthSq()) {
      const rate=space ? .78 : walkMetres*stick.walkScale(preferences.pace);
      topSpeed=Math.max(topSpeed,rate);
      const amount=dt*rate;
      side += joy.x * amount;
      forward -= joy.y * amount;
    }
    const length = Math.hypot(side, forward);
    if (length && !approach) {
      // A slow reflection frame must not carry the eye across an entire
      // tread. Keep the same budget for keyboard and stick, and preserve
      // the full 60 Hz fast preset in the open areas between flights.
      let budget=dt*topSpeed;
      if(zone==="lobby"&&!space){
        const p=camera.position;
        const onStairs=below(p)?p.x<descent.start+.5 && p.x>descent.end-.5:
          p.z<stairs.start+.5 && p.z>stairs.top-.5;
        budget=Math.min(budget,onStairs ? .22 : Math.max(.22,topSpeed/60));
      }
      moveOrTurn(side, forward, Math.min(1,budget/length), space);
    }
    if (disposed || paused) { frame = 0; return; }
    const still=reducedMotion.matches;
    if(tour?.active){
      tour.place(Math.min(elapsed,.12));dirty=true;
    }else if(!editView)camera.position.y=Math.min(camera.position.y,elevation(camera.position)+eyeLimit(camera.position));
    clouds?.update();
    daylight.frame(now,still);
    // The sky sample changes every minute. Interpolate the actual light
    // direction between samples without rebuilding the depth pass every frame.
    const ms=Date.now(),sunStep=Math.floor(ms/(compact?10000:5000));
    if(sunStep!==solarTick){
      solarTick=sunStep;
      daylight.uniforms.gardenRay.value.copy(sunFrom).lerp(sunTo,(ms%60000)/60000).normalize();
      dirty=true;
    }
    // Resolve visibility before the garden updates its shadow textures.
    // On the first frame back from B1 the glass and floor mirrors can
    // sample them even before the garden enters the main view.
    camera.updateMatrixWorld();
    syncZone();fitView();
    visibleSpace.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // The south entrance is visible through both doors, even from the
    // foot of the stairs. Above it, cull when even the ray to the sill
    // passes over the lintel. Keep the garden in the floor reflection too.
    const eye=camera.position;
    if(!tour?.active && zone==="grounds" && eye.x< -27 && eye.x> -28.1 && Math.abs(eye.z-mainDoor.z+7)<1.96){
      eye.x=-26.84;clearInput();cancelApproach();playSports();
    }
    const atLookout=zone==="grounds" && !tour?.active && lookout.contains(eye.x,eye.z-mainDoor.z);
    tour?.setLookout(atLookout);
    tour?.setNearbyStops(eye.x,eye.z-mainDoor.z,zone==="grounds" && !tour.active);
    const distant=atLookout || zone==="grounds" && (eye.x>24||eye.x< -20||eye.z<mainDoor.z-57||eye.z>mainDoor.z+23);
    if(host.hasAttribute("data-distant")!==distant)host.toggleAttribute("data-distant",distant);
    const belowLintel=eye.z>=stairs.lowerWall ||
      eye.y*(mainDoor.z-stairs.lowerWall)<corridor.farHead*(mainDoor.z-eye.z);
    grounds.root.visible= zone==="grounds" ||
      (eye.x<.42 && eye.z>=corridor.wallNorth && eye.z< -4.53 && visibleSpace.intersectsBox(clerestory)) ||
      (belowLintel && (eye.z>corridor.doorZ || visibleSpace.intersectsBox(passage)) &&
        (visibleSpace.intersectsBox(southGlazing) || visibleSpace.intersectsBox(westGlazing)));
    const basement=zone==="lobby" && below(eye);
    // The level landing belongs to the stairs for walking, but visitors
    // there can still see the garden and the daylight on the lobby floor.
    const underground=basement && eye.x<descent.start;
    if(underground)grounds.root.visible=false;
    // Prime the outdoor shadow maps without rendering a second world
    // through the entrance mirror when the initial view faces inwards.
    const warmOnly=firstFrame&&!grounds.root.visible&&!basement&&!options.editor;
    if(warmOnly)grounds.root.visible=true;
    if(grounds.frame(eye,now,still,visibleSpace,tour?.onRidge,camera.rotation.y,zone==="grounds"&&!options.editor&&!tour?.active,chosenAnimal,tour?.focusId,ridgeInSight(eye)))dirty=true;
    if(warmOnly)grounds.root.visible=false;
    tour?.refreshHarvest();
    interior.frontOpening.value=grounds.opening;
    const flying=grounds.birds.frame(still);
    const raining=grounds.precipitation.frame(daylight.uniforms.parkWind.value.w*1000);
    const animated=!still && host.clientWidth>0;
    const stride=rhythm.frame(elapsed,!options.editor&&!tour?.active&&
      (!looking||looking.floor||looking.crossing),preferences.naturalWalk&&!still);
    if (dirty||stride.changed||stride.beat) {
      dirty=false;
      adapt(now);
      if(zone==="grounds" && !tour?.active && grounds.hits.length && options.onEntranceBearing) {
        grounds.hits[0].getWorldPosition(entrancePoint);
        camera.worldToLocal(entrancePoint);
        const behind=entrancePoint.z>=0, side=Math.sign(entrancePoint.x) || 1;
        entrancePoint.applyMatrix4(camera.projectionMatrix);
        options.onEntranceBearing(behind ? side*2 : entrancePoint.x,behind ? 0 : entrancePoint.y,
          behind && (grounds.wildlife.nearGrove(camera.position) ||
            Math.hypot(eye.x-23,eye.z-mainDoor.z+22.5)<4));
      }
      // Coalesce high-rate mouse samples. Never scan the scene at
      // mouse polling frequency or during a manual drag.
      if(hoverPosition && now-hoverSample>(hoverPending?75:350)){
        hoverSample=now;hoverPending=false;
        updateHover(pick(hoverPosition));
      }
      // The dome renders a procedural sky immediately. The canopy photo
      // only refines reflections, so its network latency must never gate input.
      interior.garden.visible=true;
      interior.garden.position.copy(camera.position);
      // The floor is visible through the open façade. Its reflection continues
      // across the sill, and the garden haze dissipates beneath the portico.
      // From above the treetops rain should still reveal the far ridge,
      // while heavier fog diffuses the entire valley.
      scene.fog.density=eye.y>32 && eye.x< -50?clamp(outdoorFog*.24,.002,.006):tour?.air?clamp(outdoorFog*.45,.0043,.013):
        outdoorFog*(zone==="grounds"?T.MathUtils.smoothstep(Math.hypot(camera.position.z-mainDoor.z,camera.position.x),.15,5.2):0);
      interior.field.render(renderer,scene,interior.corridorDoor,
        !underground && (zone==="lobby" || Math.abs(eye.x)<9 && eye.z<13));
      arcade.group.visible=basement || (zone==="lobby" && eye.z< -10 && eye.z> -17.2);
      if(arcade.group.visible)arcade.art.update(eye.z,options.preparedRoom);
      artwork?.frame(camera,now,now-stillSince<540,zone==="grounds");
      editView?.draw();
      const level=camera.position.z<stairs.start-(stairs.start-stairs.top)/2 && camera.position.y>stairs.rise ? stairs.rise : 0;
      const wetApproach=tour?.active && grounds.wet && eye.y<4 && eye.z<mainDoor.z+26;
      const seeLobby=zone==="lobby" || ((!tour?.active || wetApproach) && eye.z>mainDoor.z && Math.abs(eye.x)<12);
      // Mirror filtering otherwise pulls the sky through the base of walls.
      // Keep the real garden in the reflection when facing the glazed entry.
      const sky=scene.background,hasDome=interior.garden.visible;
      // The exterior glazing always reflects the sky, even when the
      // pedestrian camera has risen above the upper floor.
      rhythm.apply(camera);
      // Mirror cameras use the same world transforms as the main camera.
      // No object moves between captures. Update the scene only once.
      const auto=scene.matrixWorldAutoUpdate;
      if(auto)scene.updateMatrixWorld();
      scene.matrixWorldAutoUpdate=false;
      try{
        grounds.reflection?.render(eye,zone==="grounds" && visibleSpace,now);
        if(!grounds.root.visible || level>0){
          interior.garden.visible=false;
          scene.background=reflectionBacking;
        }
        try{
          const inArcade=basement && eye.x<descent.end+2;
          doorReflection.render(eye,!underground && seeLobby && visibleSpace.intersectsBox(passage),now);
          floorReflection?.render(camera,!inArcade && seeLobby && visibleSpace.intersectsObject(interior.reflectionFloor),now,level,wetApproach?Math.max(140,reflectionDelay):reflectionDelay);
          arcadeMirror?.render(camera,inArcade && visibleSpace.intersectsObject(arcade.floors[0]),now,lower.y);
        }
        finally{interior.garden.visible=hasDome;scene.background=sky;}
        if(!options.editor){
          footsteps(camera.position,tour?.air?"air":zone,mainDoor.z,camera.rotation.y,"stone",stride.beat);
          let path=0;
          if(!tour?.air){
            acoustics??=buildingAcoustics(mainDoor,interior.partitions,grounds.shell);
            const entry=zone==="lobby"?acoustics.entrance(eye,grounds.opening,basement):null;
            wildlifeSound(eye,camera.rotation.y,daylight.uniforms.gardenNight.value,
              grounds.wildlife.voices,chosenAnimal,acoustics,entry,grounds.carAt(eye));
            path=acoustics.speakerPath(eye,grounds.opening,Boolean(entry));
          }
          if(path>0){
            interior.stereo.hits[0].getWorldPosition(speaker);
            options.onStereoDistance?.(eye.distanceTo(speaker),acoustics.throughWall(eye,speaker),path);
          }else options.onStereoDistance?.(0,false,0);
          chosenAnimal=-1;
        }
        if(warmOnly)stageGarden();
        firstFrame=false;
        renderer.render(scene,camera);
        contactPass?.draw(camera,zone==="grounds",quality?.value);
      }finally{scene.matrixWorldAutoUpdate=auto;rhythm.restore(camera);}
      if(openingFrame){
        openingFrame=false;
        host.classList.remove("garden-opening");
      }
      if(!shown&&!openingFrame){
        shown=true;
        finishesQueue?.start();
        options.onReady?.();
      }
    }
    const needsFrame=dialTick || dirty || lensBlend || stride.active || tour?.running || looking || (!stereoOrigin && stereoBlend) || approach || keys.size || joy?.lengthSq();
    frame = !disposed && !paused && !document.hidden && needsFrame ? requestAnimationFrame(tick) : 0;
    clearTimeout(weatherTimer);
    if(!frame && animated && !disposed && !paused && !document.hidden)
      // Keep ambient animation independent of immediate input frames.
      weatherTimer=setTimeout(invalidate,zone==="grounds" ? (flying||raining?15:28) : 65);
  }
  function keydown(e) {
    if (paused || disposed || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    const active = e.target.closest?.("input,select,textarea,button,a,summary,[contenteditable=true]");
    if (active && !active.closest(".walk-stick") && active.getClientRects().length) return;
    const rect=host.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom<=0 || rect.top>=innerHeight) return;
    if(movementKeys.has(e.code) && tour?.walkable() && !tour.walk()){e.preventDefault();return;}
    if(tour?.keydown(e)){e.preventDefault();return;}
    if(tour?.active && movementKeys.has(e.code))tour.stop();
    if(movementKeys.has(e.code) || e.code==="Space" || e.code==="Enter")setPointerHighlight(null);
    if (e.code==="Escape" && stereoOrigin){e.preventDefault();approachStereo(true);return;}
    if ((looking || stereoOrigin) && movementKeys.has(e.code))cancelApproach();
    if (approach && movementKeys.has(e.code)) {
      if (e.repeat) {e.preventDefault();return;}
      cancelApproach();
    }
    if (e.code === "Escape" && (approach || looking?.crossing || looking?.floor)) {e.preventDefault();cancelApproach();invalidate();return;}
    if (e.code === "Space") {
      e.preventDefault();
      space = true;
    } else if (movementKeys.has(e.code)) {
      e.preventDefault();
      if (!keys.has(e.code)) keys.set(e.code, {start: performance.now(), travel: 0, turn: space, mixed: false});
      invalidate();
    } else if (!e.repeat && e.code === "Enter" && !approach) {
      const onDeck=zone==="grounds" && lookout.contains(camera.position.x,camera.position.z-mainDoor.z);
      if(onDeck ? tour.enterReserve() : zone==="grounds" ? enterMuseum() : activate(pickAt(point.set(0,0))))e.preventDefault();
    } else if (!e.repeat && e.code === "KeyR") { e.preventDefault(); home(); }
  }
  function keyup(e) {
    tour?.release(e.code);
    if (e.code === "Space") { space = false; return; }
    const key = keys.get(e.code);
    if (!key) return;
    keys.delete(e.code);
    if(elevationKeys[e.code]){
      if(key.travel<.04)setEyeLevel(localEye()+elevationKeys[e.code]*Math.max(0,.04-key.travel));
      return;
    }
    if(turnKey(e.code)){
      if(key.travel<turnTap*preferences.turnSpeed)turn(-direction(e.code)[0]*Math.max(0,turnTap*preferences.turnSpeed-key.travel),0);
      return;
    }
    // Slow frames can delay keyup beyond a time-based tap threshold.
    // Complete only the missing fraction of one step.
    if (!key.mixed && key.turn === space && key.travel<(space ? .078 : .14*keyboardPace())) {
      const [side, forward] = direction(e.code);
      moveOrTurn(side, forward, Math.max(0, (space ? .078 : .14*keyboardPace()) - key.travel), space);
    }
  }
  function blockedAt(distance) {
    // Stop the occlusion ray just before the sign so its own letters do not block it.
    raycaster.far=Math.max(0,distance-.008);
    const ray=raycaster.ray,limitSquared=raycaster.far*raycaster.far;
    let blocked=false;
    for(const {mesh,bounds,garden,underground} of opaqueMeshes) {
      if((garden && !grounds.root.visible) || (underground && !arcade.group.visible) || !mesh.visible)continue;
      if(!bounds.containsPoint(ray.origin) && (!ray.intersectBox(bounds,intersectionPoint) ||
        intersectionPoint.distanceToSquared(ray.origin)>limitSquared))continue;
      obstructions.length=0;
      mesh.raycast(raycaster,obstructions);
      if(obstructions.length){blocked=true;break;}
    }
    raycaster.far=Infinity;
    return blocked;
  }
  function pick(e) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    return pickAt(point.set(2 * (e.clientX - bounds.left) / bounds.width - 1, 1 - 2 * (e.clientY - bounds.top) / bounds.height),e.pointerType==="touch");
  }
  function pickFloor(){
    // Reject whole hidden floors before walking their triangle buffers.
    const visible=floorTargets.filter(object=>
      (grounds.root.visible || !grounds.floors.includes(object)) &&
      (arcade.group.visible || !arcade.floors.includes(object)));
    return raycaster.intersectObjects(visible,false)[0];
  }
  function pickAt(screenPoint,touch=false) {
    if(stereoOrigin && looking)return null;
    camera.updateMatrixWorld();
    if(tour && zone==="grounds"){
      const fruit=grounds.harvest.find(camera,screenPoint,canvas.clientHeight,touch);
      if(fruit)return "fruit:"+fruit;
    }
    raycaster.setFromCamera(screenPoint, camera);
    const targets=zone==="grounds" ? grounds.hits : interior.signHits.concat(artwork?.targets || [],interior.stereo.hits,interior.corridorDoor.hit,stairSigns,
      arcade.group.visible ? arcade.hits : []);
    const hits=raycaster.intersectObjects(targets,false);
    // Follow the direction actually indicated when it can be seen through the glass.
    if(hits[0]?.object===interior.corridorDoor.hit && stairSigns.includes(hits[1]?.object) &&
      !blockedAt(hits[1].distance))return hits[1].object.userData.signAction;
    const hit=hits.find(({object})=>{
      if(object.userData.animal!==undefined)return object.parent.visible;
      // An open cinema doorway must not swallow taps on the screen, carpet or exit.
      return !(object.name==="arcade-threshold" && filmHall &&
        object.userData.signAction==="arcade:"+lower.doors.indexOf(filmHall.door) &&
        camera.position.x<lower.left+1.26);
    });
    // Only the designated lookout looks directly into the forest. Preserve
    // all closer entrance, wildlife and floor interactions.
    if(!hit && tour && zone==="grounds" && lookout.contains(camera.position.x,camera.position.z-mainDoor.z)){
      const animal=grounds.prehistoric.pick(camera,screenPoint,canvas.clientHeight,(_,d)=>blockedAt(d));
      if(animal)
        return "ridge:"+grounds.prehistoric.animals.indexOf(animal);
    }
    if(!hit || blockedAt(hit.distance)){
      const surface=pickFloor();
      if(!surface || blockedAt(surface.distance))return null;
      const {x,z}=surface.point;
      if(grounds.floors.includes(surface.object) && !grounds.canWalk(x,z,clearRadius))return null;
      return "floor";
    }
    if(hit.object===grounds.northSign)return "reserve";
    if(grounds.sports.includes(hit.object))return "sports";
    if(hit.object.userData.animal!==undefined)return "animal:"+hit.object.userData.animal;
    if(interior.stereo.hits.includes(hit.object)){
      const focalPixels=canvas.clientHeight*camera.projectionMatrix.elements[5]/2;
      const control=interior.stereo.pick(hit,camera.position,focalPixels,Boolean(stereoOrigin));
      return control?"stereo:"+control:null;
    }
    return zone==="grounds" ? "entrance" : hit.object.userData.signAction;
  }
  function activate(action) {
    if(["lower-down","lower-up","arcade-next","film-exit"].includes(action))return lowerTrip(action);
    if(action==="film")return crossGallery(filmHall?.door);
    if(action?.startsWith("arcade:"))return lowerTrip(action,lower.doors[Number(action.slice(7))]);
    if(action==="stairs-up" || action==="stairs-down")return takeStairs(action==="stairs-up");
    if(action==="reserve")return tour.enterReserve();
    if(action==="sports")return playSports();
    if(action?.startsWith("fruit:"))return tour.gather(action.slice(6));
    if(action?.startsWith("ridge:"))return tour.observe(grounds.prehistoric.animals[Number(action.slice(6))]);
    if(action==="floor")return walkToSurface(pickFloor());
    if(action?.startsWith("animal:") && zone==="grounds"){
      const animalIndex=Number(action.slice(7));
      return walkToSurface({animalIndex,animalTarget:grounds.wildlife.observe(animalIndex)});
    }
    if(action?.startsWith("stereo:") && zone==="lobby" && !options.editor){
      if(action==="stereo:focus")return approachStereo();
      host.dispatchEvent(new CustomEvent("lobbystereo",{detail:{action:action.slice(7)}}));
      return true;
    }
    if(action?.startsWith("sculpture:"))return approachDisplay(Number(action.slice(10)));
    if(action?.startsWith("work:"))return approachArt(Number(action.slice(5)));
    if(action==="entrance")return enterMuseum();
    if(action==="corridor")return crossCorridor();
    if(action==="directory"){options.onDirectory?.();return true;}
    if(action?.startsWith("sign:"))return enter(Number(action.slice(5)));
    return false;
  }
  function updateHover(hit) {
    if(hit===hovered)return;
    hovered=hit;
    interior?.highlightSign(hit);
    interior?.stereo.highlight(hit?.startsWith("stereo:")?hit.slice(7):null);
    canvas.style.cursor=hit==null ? "grab" : "pointer";
    invalidate();
  }
  function setPointerHighlight(position) {
    hoverPosition=position;hoverPending=Boolean(position);
    if(position)invalidate();else updateHover(null);
  }
  function pointerdown(e) {
    if(tour?.air)return;
    if(tour?.active)tour.stop(false);
    if (paused || disposed || e.button !== 0 || drag || (!e.isPrimary && !stick?.held && !dialTick)) {
      if (drag) drag.moved = true;
      return;
    }
    canvas.focus({preventScroll: true});
    setPointerHighlight(null);
    // Stop before picking so a new floor target cannot drift under the
    // finger while the visitor decides whether to tap or turn.
    if(looking?.floor)cancelApproach();
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,
      moved:!!(stick?.held || dialTick),action:stick?.held || dialTick?null:pick(e)};
    invalidate();
  }
  function pointermove(e) {
    if(paused || disposed || tour?.active)return;
    if(!drag) {
      if(e.pointerType==="mouse" && !approach && !keys.size)
        setPointerHighlight({clientX:e.clientX,clientY:e.clientY});
      return;
    }
    if(e.pointerId!==drag.id)return;
    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return;
    drag.moved = true;
    invalidate();
    cancelApproach();
    canvas.style.cursor = "grabbing";
    const rate=dragRate(e.pointerType,canvas.clientWidth);
    turn(-(e.clientX - drag.x)*rate,-(e.clientY - drag.y)*rate*.9);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  function pointerend(e) {
    if (e.pointerId !== drag?.id) return;
    const tap = e.type === "pointerup" && !drag.moved && !paused;
    const action=drag.action;
    invalidate();
    drag = null;
    canvas.style.cursor = "grab";
    if (!tap) return;
    if(action===null)host.dispatchEvent(new Event("lobbyblanktap"));
    else if(action.startsWith("ridge:") || action===pick(e))activate(action);
  }
  function resize() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!(width && height)) return;
    const previous=renderer.getSize(new T.Vector2());
    if(previous.x!==width || previous.y!==height)renderer.setSize(width,height,false);
    camera.aspect = width / height;
    interior.stereo.view.resize(camera.aspect,height);
    if(stereoOrigin && !looking)camera.quaternion.copy(interior.stereo.view.quaternion);
    fitView();camera.updateProjectionMatrix();editView?.resize();
    invalidate();
  }
  function dispose(discard=false) {
    if (disposed) return;
    disposed = true;
    if(!options.editor)leaveGarden();
    let clean=false;
    try {
      cancelApproach();
      clearInput();
      clearTimeout(weatherTimer);
      unsubscribeLight?.();
      clouds?.dispose();finishesQueue?.dispose();
      daylight?.dispose();
      listeners.abort();
      observer?.disconnect();
      cancelAnimationFrame(frame);
      stick?.dispose();
      cancelAnimationFrame(warmFrame);clearTimeout(settleTimer);dust?.dispose();
      delete host.dataset.distant;
      centre?.dispose();
      tour?.dispose();
      artwork?.dispose();
      releaseBake?.();
      grounds?.dispose();
      contactPass?.dispose();
      doorReflection?.dispose();floorReflection?.dispose();
      arcadeMirror?.dispose();filmHall?.dispose();arcade?.dispose();
      destinationRing?.geometry.dispose();
      destinationRing?.material.dispose();
      interior?.dispose();
      clean=true;
    } finally {
      canvas.remove();
      host.classList.remove("garden-opening");
      release(discard || !clean);
    }
  }
  function updateOcclusion(){
    opaqueMeshes.length=0;
    const gardenVisible=grounds.root.visible,arcadeVisible=arcade.group.visible;
    grounds.root.visible=arcade.group.visible=true;
    scene.updateMatrixWorld(true);
    scene.traverseVisible(mesh=>{
      for(let parent=mesh;parent;parent=parent.parent)
        if(parent.name==="lobby-exhibition" || parent.name==="lobby-corridor-door")return;
      if(!mesh.isMesh || mesh.userData.decorative || !mesh.geometry || !camera.layers.test(mesh.layers))return;
      const materials=Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if(!materials.every(m=>m?.visible && !m.transparent && m.opacity>0))return;
      if(mesh.geometry.type==="SphereGeometry" && materials.every(m=>m.side===T.BackSide))return;
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      let garden=false,underground=false;
      for(let p=mesh;p;p=p.parent){
        garden ||= p===grounds.root;
        underground ||= p===arcade.group;
      }
      opaqueMeshes.push({mesh,bounds,garden,underground});
    });
    grounds.root.visible=gardenVisible;arcade.group.visible=arcadeVisible;
  }
  function makeArcade(next){
    const layout=arcadePlan(next),key=JSON.stringify(layout);
    if(key===arcadeKey){arcade.art.refresh();return false;}
    if(arcade){
      if(looking?.door || (zone==="lobby" && below(camera.position)))cancelApproach();
      floorTargets=floorTargets.filter(m=>!arcade.floors.includes(m));
      arcadeMirror?.dispose();filmHall?.dispose();arcade.dispose();
      if(zone==="lobby" && camera.position.x<=lower.right){
        camera.position.x=clamp(camera.position.x,layout.left+.45,layout.right-.45);
        camera.position.z=clamp(camera.position.z,layout.back+.72,layout.front-.72);
      }
    }
    lower=layout;arcadeKey=key;
    arcade=buildArcade(T,scene,layout,invalidate,null,interior.sharedTexture);
    const film=layout.doors.find(d=>d.cinema);
    filmHall=film?buildAuditorium(T,arcade.group,film,layout.y):null;
    if(filmHall){
      arcade.floors.push(filmHall.floor);
      arcade.hits.push(...filmHall.hits);
    }
    floorTargets.push(...arcade.floors);
    arcadeMirror=createFloorReflection(T,renderer,scene,arcade.floors[0],invalidate,
      {strength:1.12,name:"arcade-floor",maxSize:480,edgeFade:.34});
    return true;
  }
  function setDoors(next,state="ready"){
    if(drag?.action?.startsWith("sign:")){
      const index=Number(drag.action.slice(5));
      const from=doors[index],to=next[index];
      if(!from || !to || from.showId!==to.showId || from.room!==to.room)drag.action=null;
    }
    doors=next;
    const rebuilt=makeArcade(next);
    if(rebuilt && drag?.action?.startsWith("arcade:"))drag.action=null;
    if(pendingReturn && state==="ready"){
      if(zone==="lobby" && camera.position.distanceToSquared(pendingReturn.place)<.01)
        landInArcade(pendingReturn.from);
      pendingReturn=null;
    }
    if(!interior.mountDirectory(doors,state) && !rebuilt)return;
    setPointerHighlight(null);
    updateOcclusion();
    invalidate();
  }
  try {
    daylight=gardenLighting(T,invalidate);
    clouds=previewClouds(T,daylight);
    renderer.setPixelRatio(options.editor?Math.min(devicePixelRatio,1.65):drawingRatio(quality?.value,compact,host.clientWidth,host.clientHeight,options.startZone!=="lobby"));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    interior = yield* buildLobbyInStages(T, scene, doors, {...plan, invalidate, finishesQueue,daylight,directoryState:options.directoryState});
    doorReflection=vestibuleReflection(T,renderer,scene,interior.corridorDoor,compact);
    floorReflection=createFloorReflection(T,renderer,scene,interior.reflectionFloor,invalidate);
    yield;
    grounds = yield* buildGroundsInStages(T,scene,{renderer,pavement:floorReflection?.pavement,halfWidth:plan.halfWidth,halfDepth:plan.halfDepth,
      panorama:interior.panorama,invalidate,daylight,sharedTexture:interior.sharedTexture,finishesQueue,
      onAllocate:partial=>{grounds=partial;},coats,primeLandscape:options.editor?null:primeLandscape});
    yield;
    // Take a fresh snapshot at the final task boundary. Otherwise a
    // directory delivered mid-build replaces a provisional corridor
    // while the GPU is still linking its materials.
    const catalogue=options.currentCatalogue?.();
    if(catalogue){
      doors=catalogue.doors;
      options={...options,directoryState:catalogue.directoryState,works:catalogue.works,previewWork:catalogue.previewWork};
      interior.mountDirectory(doors,options.directoryState);
    }
    if(!releaseBake)releaseBake=applyPavilionBake(T,scene,invalidate);
    floorTargets=[interior.reflectionFloor,...grounds.floors];
    stairSigns=["stairs-up","stairs-down","lower-down","lower-up","lower-upper","lower-return","lower-foyer"]
      .map(name=>scene.getObjectByName(name)).filter(Boolean);
    if(!options.editor)for(const {mesh,plate} of interior.sculptures)stairSigns.push(mesh,plate);
    for(const name of ["stair-tread","stair-riser","stair-edge","stair-inlay","lower-tread","lower-riser","lower-edge"])
      floorTargets.push(...scene.getObjectsByProperty("name",name));
    makeArcade(doors);
    walkPlan=connectWalk(interior,()=>lower);
    destinationRing=new T.Mesh(new T.RingGeometry(.112,.133,48),
      new T.MeshBasicMaterial({color:0xffedc9,transparent:true,opacity:.86,depthWrite:false}));
    destinationRing.rotation.x=-Math.PI/2;
    destinationRing.visible=false;
    scene.add(destinationRing);
    if(!options.editor){
      dust=atriumDust(T,scene);
      if(quality)listen(quality,"change",()=>{governor.reset();interiorQuality.reset();adjustedAt=-Infinity;invalidate();});
    }
    let lightPreview=options.lightPreview;
    const applyDaylight=sample=>{
      const time=new Date();
      if(lightPreview){
        const dusk=lightPreview==="dusk";
        time.setHours(dusk?18:21,dusk?55:0,0,0);
        restoreDaylight=()=>{lightPreview=null;restoreDaylight=null;applyDaylight(localDaylight());};
        sample=localDaylight(time,{...sample,rain:0,snow:0,mist:0,cloud:.14,weather:"晴朗"});
      }
      dayStrength=(1-sample.night)*Math.min(sample.sunPower,1);
      dust?.light(sample);
      daylight.update(sample);
      sunFrom.fromArray(sample.direction);
      sunTo.fromArray(localDaylight(new Date(+time+60000),sample).direction);
      solarTick=-1;
      interior.setDaylight(sample);
      grounds.setDaylight(sample);
      outdoorFog=.0036+.030*(sample.mist||0)+.0035*(sample.cloud||0)+.015*(sample.rain||0);
      scene.fog.color.setHex(sample.sky);
      host.dataset.season=sample.season || "";
      host.dataset.weather=sample.weather || "";
      scene.background.setHex(sample.sky);
      host.dataset.daylightPhase=sample.phase;
      invalidate();
    };
    fireflyWalk=()=>{
      if(disposed || zone!=="grounds" || entering)return;
      tour?.stop(false);clearInput();cancelApproach();
      lightPreview="night";
      applyDaylight(localDaylight());
      resetView(true,"fireflies");
      canvas.focus({preventScroll:true});
    };
    unsubscribeLight=subscribeDaylight(applyDaylight);
    updateOcclusion();
    building=false;
    host.append(canvas);
    setWorks(options.works || []);
    if(options.editor){
      // The invisible button hit areas must never catch a wall-placement ray.
      for(const sensor of interior.stereo.hits)sensor.layers.disableAll();
      interior.corridorDoor.hit.layers.disableAll();
      editView=options.editor({host,canvas,camera,artwork,listen,invalidate,interior,architecture:scene.getObjectByName('lobby-interior')});
    }else{
      tour=gardenTour(T,{land,
        enterPark:()=>walkToSurface({gate:true,object:grounds.floors[0],point:new T.Vector3(-2.37,0,mainDoor.z+22.4)}),
        onFoot:options.onFoot,onView:options.onView,leaveRidge,
        visitLobby:()=>{restoreDaylight?.();resetView(false);},
        resumeLook:(id,x,y)=>{drag={id,x,y,startX:x,startY:y,moved:true,action:null};},
        sensitivity:()=>preferences.turnSpeed,
        tapPath:e=>{
          if(pick(e)!=="floor")return;
          const hit=pickFloor();
          if(hit && tour.walk())walkToSurface(hit);
        },play:playSports,call:ridgeCall,host,canvas,camera,grounds,front:mainDoor.z,listen,invalidate,reduced:reducedMotion,
        blocked:(ndc,distance)=>{raycaster.setFromCamera(ndc,camera);return blockedAt(distance);},
        locked:()=>paused||disposed||zone!=="grounds"||Boolean(approach),
        reset:()=>{clearInput();cancelApproach();artwork?.clearFocus();}});
      stick = mobileControls(host, turn, () => paused || disposed || tour.active || Boolean(approach || stereoOrigin), {
        toggle: document.getElementById("lobbyGyro"),
        status: document.getElementById("lobbyGyroStatus")
      }, () => space ? "轉動視角" : preferences.pace);
      earlyInput = input=>{
        if (input.type === "entrylook") {
          if (Number.isFinite(input.dx) && Number.isFinite(input.dy)){
            if(tour.air)tour.adjust(input.dx*.0034*preferences.turnSpeed,input.dy*.00306*preferences.turnSpeed);
            else turn(-input.dx*.0034*preferences.turnSpeed,-input.dy*.00306*preferences.turnSpeed);
          }
        } else if (input.type === "keydown" || input.type === "keyup") {
          const event = {code:input.code, target:canvas, preventDefault(){}};
          if (input.type === "keydown") keydown(event);
          else keyup(event);
        }
      }
      listen(host,"stereostate",e=>{interior.stereo.update(e.detail);invalidate();});
      listen(host, "entrylook", e => earlyInput(e.detail));
      listen(canvas, "pointerdown", pointerdown);
      listen(canvas, "pointermove", pointermove);
      listen(canvas, "pointerleave", () => {if(hoverPosition)setPointerHighlight(null);});
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(canvas, type, pointerend);
      listen(host, "pointerdown", e => {
        if (e.target.closest(".walk-stick")) {
          setPointerHighlight(null);
          if(drag)drag.moved=true;
          cancelApproach();
        }
        invalidate();
      });
      listen(host, "pointermove", e => {
        if(!e.target.closest(".walk-stick") || !stick.held)return;
        if(stick.vector.lengthSq() && tour.active && !tour.walk())stick.release();
        invalidate();
      });
      listen(window, "keydown", keydown);
      listen(window, "keyup", keyup);
      listen(window, "blur", () => { clearInput(); if(!stereoOrigin)cancelApproach(); });
    }
    listen(document, "visibilitychange", () => {
      clearInput();
      if (document.hidden) { if(!stereoOrigin)cancelApproach(); cancelAnimationFrame(frame); frame = 0; }
      else invalidate();
    });
    listen(reducedMotion,"change",invalidate);
    listen(canvas, "webglcontextrestored", ()=>{interior.field.refresh();invalidate();});
    observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    if(!options.editor){
      // Use the same camera presets on first load, direct jumps and history
      // navigation. Keep the visitor's original walking spot for 回原位.
      visit=(target,leftSports)=>{
        const {startZone,gardenView,fromRoom}=target;
        centre?.dispose();
        resize();
        tour.stop(false);clearInput();cancelApproach();artwork?.clearFocus();
        pendingReturn=null;
        if(lightPreview!==target.lightPreview){
          lightPreview=target.lightPreview;
          restoreDaylight=null;
          applyDaylight(localDaylight());
        }
        const outdoors=startZone!=="lobby";
        const aerial=isGardenView(gardenView) || gardenView==="air";
        if(!outdoors || !aerial || zone!=="grounds")resetView(outdoors,gardenView);
        if(outdoors && aerial)tour.start("air",gardenView);
        if(outdoors && gardenView==="ring")tour.start("ring");
        if(!outdoors && gardenView==="upper")upperGallery();
        if(!outdoors && gardenView==="arcade"){
          landInArcade(fromRoom);
          if(fromRoom?.id && target.directoryState==="loading")
            pendingReturn={from:fromRoom,place:camera.position.clone()};
        }
        if(leftSports){
          canvas.focus({preventScroll:true});
          if(target.playSports)playSports(leftSports);
        }
      };
      visit(options);
      if(options.previewWork)approachArt(artwork?.entries.findIndex(e=>e.a.id===options.previewWork),true);
      prepareView();
    }
  } catch (error) {
    dispose(true);
    throw error;
  }finally{
    if(building && !disposed)dispose(true);
  }
  return { dispose,setWorks,editView,setDoors,setPaused,upperGallery,landInArcade,visit,
    park(){
      centre?.dispose();
      tour?.stop(false);
      cancelApproach();
      setPaused(true);
      leaveGarden();
    },
    acceptInput(){
      if(earlyInput)host.dispatchEvent(new CustomEvent("viewerready",{detail:earlyInput}));
    },
    enterDoor:enter,enterMuseum,exitMuseum,home,fireflyWalk,setEyeLevel,setViewAngles,
    leaveStereo(){return approachStereo(true);},
    setDialTick(fn){dialTick=fn;if(fn)invalidate();},
    dragDial(e,x,y){
      if(disposed || paused || !stick || stick.held || (tour?.active && !tour.walk()))return false;
      setPointerHighlight(null);cancelApproach();invalidate();
      return stick.takeDrag(e,x,y);
    },
    stepView(distance){if(!paused && !disposed && Number.isFinite(distance) && (!tour?.active || tour.walk())){cancelApproach();moveOrTurn(0,distance,1,false);}},
    get eyeLevel(){return {value:localEye(),min:.18,max:eyeLimit(camera.position),pitch:T.MathUtils.radToDeg(camera.rotation.x),pitchLimit:65};} };
}
