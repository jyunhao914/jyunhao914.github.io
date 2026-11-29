import * as T from "./vendor/three.module.js";
import { publicRenderer } from "./public-renderer.js?v=return66";
import { mobileControls } from "./mobile-controls.js?v=lobby35";
import { buildMuseumGrounds } from "./museum-grounds.js?v=sky72";
import {createFloorReflection} from "./lobby-floor-reflection.js?v=glass60";
import { buildLobby } from "./lobby-interior.js?v=sky72";

import {gardenLighting} from "./garden-lighting.js?v=sky72";
import {subscribeDaylight} from "./museum-daylight.js?v=daylight71";

const eyeHeight = 1.60;
const arrivalPitch = .085;
const receptionX=1.05, receptionPitch=.021;
const receptionSetback=()=>matchMedia("(orientation:portrait)").matches ? -2.05 : .68;
const movementKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD"]);
const clamp = T.MathUtils.clamp;
const shortestTurn = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

// Integrate short acceleration and braking ramps around a steady walking speed.
function walkingProgress(t) {
  const ramp = .18;
  if (t < ramp) return t*t / (2*ramp*(1-ramp));
  if (t > 1-ramp) return 1 - (1-t)*(1-t) / (2*ramp*(1-ramp));
  return (t-ramp/2)/(1-ramp);
}
function doorCoordinates(pos, door) {
  const x = pos.x - door.x, z = pos.z - door.z;
  return { depth:x*door.nx+z*door.nz, offset:x*door.nz-z*door.nx };
}
function atDoor(door, depth, offset=0) {
  return new T.Vector3(door.x+depth*door.nx+offset*door.nz,eyeHeight,door.z+depth*door.nz-offset*door.nx);
}


export function createLobby(host, doors, onEnter, options = {}) {
  const plan = {halfWidth:5.7,halfDepth:5.9};
  const mainDoor = {x:0,z:plan.halfDepth,nx:0,nz:1,yaw:0,width:4.8};
  const mainExit = {...mainDoor,nz:-1,yaw:Math.PI};
  const clearRadius = .16, opening = mainDoor.width/2-clearRadius;
  const scene = new T.Scene();
  scene.background=new T.Color(0xc5ddec);
  scene.fog=new T.FogExp2(0xc5ddec,0);
  const camera = new T.PerspectiveCamera(61, 1, .06, Math.max(85, 4 * Math.hypot(plan.halfDepth, plan.halfWidth) + 35));
  camera.rotation.order = "YXZ";
  const {renderer,release}=publicRenderer(T,host,{antialias:true,powerPreference:"high-performance"});
  const canvas = renderer.domElement;
  let openingFrame=options.startZone!=="lobby";
  host.classList.toggle("garden-opening",openingFrame);
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "展場大廳");
  canvas.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown ArrowLeft ArrowRight W A S D Enter R");
  const listeners = new AbortController();
  const listen = (target, type, handler) => target.addEventListener(type, handler, {signal: listeners.signal});
  const keys = new Map();
  const raycaster = new T.Raycaster(), point = new T.Vector2();
  const opaqueMeshes=[],intersectionPoint=new T.Vector3(),obstructions=[];
  let floorReflection, unsubscribeLight, weatherTimer;
  let outdoorFog=0;
  let daylight;
  let interior, grounds, stick, observer, zone;
  let disposed = false, paused = false, entering = false, space = false;
  let drag = null, dirty = true, frame = 0, last = 0;
  let approach = null, hoverPosition=null, hovered=null;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function invalidate() {
    dirty = true;
    if (!frame && !disposed && !paused && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function clearInput() {
    keys.clear();
    space = false;
    stick?.release();
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = null;
    setPointerHighlight(null);
    canvas.style.cursor = "grab";
  }
  function setPaused(value) {
    if (disposed) return;
    clearInput();
    if (value) cancelApproach();
    clearTimeout(weatherTimer);
    paused = Boolean(value);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!paused) invalidate();
  }
  function syncZone() {
    const next = camera.position.z > plan.halfDepth ? "grounds" : "lobby";
    if(next!==zone) {
      zone=next;
      options.onZone?.(zone);
    }
  }
  function fitView() {
    // A vertical phone can read the full entry façade from the forecourt.
    // On the walk inside, the wider architectural view eases into eye level.
    const wide=clamp(T.MathUtils.radToDeg(2*Math.atan(Math.tan(.449)/camera.aspect)),48,91);
    const blend=T.MathUtils.smoothstep(camera.position.z-plan.halfDepth,1.2,8);
    // A portrait frame takes in the left counter and the right-hand enfilade
    // together. Open the lens only once the visitor is within the foyer.
    const interiorWidth=clamp(T.MathUtils.radToDeg(2*Math.atan(.79/camera.aspect)),61,70);
    const inside=T.MathUtils.smoothstep(plan.halfDepth-camera.position.z,0,.92);
    const fov=T.MathUtils.lerp(T.MathUtils.lerp(61,wide,blend),interiorWidth,inside);
    if(Math.abs(fov-camera.fov)>.005) { camera.fov=fov; camera.updateProjectionMatrix(); }
  }
  function receptionYaw(position) {
    return Math.atan2(position.x+.14,position.z+3.05);
  }
  function cancelApproach() {
    if (!approach) return;
    approach = null;
    options.onTravel?.(false);
    invalidate();
  }
  function routeThroughDoor(route,start,door,finishDepth) {
    const {depth,offset} = doorCoordinates(start,door);
    const finish = atDoor(door,-finishDepth);
    if (depth > .80 || Math.abs(offset) > door.width/2-.13) {
      // The approach curve and its tangent are inside the room. Its final line
      // passes through the open doorway along the actual wall normal.
      const landingDepth = Math.min(1.5, Math.max(.58,depth*.33));
      const landing = atDoor(door,landingDepth);
      const control = atDoor(door,landingDepth+Math.min(2.2,Math.max(.40,depth*.30)));
      route.add(new T.QuadraticBezierCurve3(start,control,landing));
      start = landing;
    }
    route.add(new T.LineCurve3(start,finish));
    return finish;
  }
  function startApproach(kind, door) {
    if (disposed || paused || entering || !door) return false;
    if (approach?.kind===kind && approach.door===door) return true;
    cancelApproach();
    clearInput();
    const route = new T.CurvePath();
    let start = camera.position.clone();
    if(zone==="grounds" && start.x>opening && start.z<mainDoor.z+3.6) {
      const clear=new T.Vector3(start.x,eyeHeight,mainDoor.z+3.6);
      route.add(new T.LineCurve3(start,clear));
      start=clear;
    }
    if(kind==="grounds" && interior.lobbyRoute) {
      for(const bend of interior.lobbyRoute(start,atDoor(mainExit,1.65))) {
        const next=new T.Vector3(bend.x,eyeHeight,bend.z);
        route.add(new T.LineCurve3(start,next));start=next;
      }
    }
    let finish=routeThroughDoor(route,start,door,kind==="museum" ? 1.65 : .85);
    const look=atDoor(door,-2.4);
    if(kind==="grounds") {
      const end=new T.Vector3(2.15,eyeHeight,plan.halfDepth+9.5);
      route.add(new T.QuadraticBezierCurve3(finish,atDoor(mainExit,-4.8),end));
      finish=end;
    }
    const targetYaw=Math.atan2(camera.position.x-look.x,camera.position.z-look.z);
    const turnAngle=Math.abs(shortestTurn(targetYaw-camera.rotation.y));
    approach = {
      kind,door,route,finish,look,lead:Math.max(0,turnAngle-.55)*.47,elapsed:0,arrived:false,
      seconds:Math.max(.82,route.getLength()/2.6+.36),turnTime:Math.max(.48,turnAngle*.61),
      yaw:camera.rotation.y,targetYaw:camera.rotation.y,pitch:camera.rotation.x,reduced:reducedMotion.matches
    };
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
    return startApproach("museum",mainDoor);
  }
  function exitMuseum() {
    if(zone!=="lobby")return false;
    return startApproach("grounds",mainExit);
  }
  function advanceApproach(dt) {
    const step = approach;
    step.elapsed += dt;
    if (step.reduced) {
      // Keep the original, fully rendered view in place for the destination's
      // short scene dissolve. Reduced motion avoids both the pan and a blank frame.
      step.arrived = step.elapsed >= .09;
      if(step.arrived) {
        camera.position.copy(step.finish);
        if(step.kind==="museum"){camera.position.x=receptionX;camera.position.z+=receptionSetback();}
        const yaw=step.kind==="museum" ? receptionYaw(camera.position) : Math.atan2(step.finish.x,step.finish.z-plan.halfDepth);
        camera.rotation.set(step.kind==="museum" ? receptionPitch : 0,yaw,0,"YXZ");
      }
    } else {
      const t = clamp((step.elapsed-step.lead)/step.seconds,0,1);
      step.route.getPoint(walkingProgress(t),camera.position);
      const depth=mainDoor.z-camera.position.z;
      let aim = Math.atan2(camera.position.x-step.look.x,camera.position.z-step.look.z);
      if(step.kind==="museum" && camera.position.z<mainDoor.z) {
        // Visitors turn towards reception after they have crossed the garden elevation.
        const inside=T.MathUtils.smoothstep(mainDoor.z-camera.position.z,.02,1.65);
        camera.position.x+=receptionX*inside;
        camera.position.z+=receptionSetback()*inside;
        aim+=shortestTurn(receptionYaw(camera.position)-aim)*inside;
      } else if(step.kind==="grounds") {
        const outside = camera.position.z-mainDoor.z;
        const facadeYaw = Math.atan2(camera.position.x,Math.max(1,outside));
        // Walk out looking along the path, then gradually look back at the façade.
        const turnBack=T.MathUtils.smoothstep(outside,1.4,9.1);
        if(outside>0) aim=Math.PI+(facadeYaw-Math.PI)*turnBack;
      }
      step.targetYaw += shortestTurn(aim-step.targetYaw);
      const turn = T.MathUtils.smoothstep(step.elapsed,0,step.turnTime);
      camera.rotation.y = T.MathUtils.lerp(step.yaw,step.targetYaw,turn);
      const pitch=step.kind==="museum" ? T.MathUtils.lerp(arrivalPitch,receptionPitch,T.MathUtils.smoothstep(depth,0,1.65))*T.MathUtils.smoothstep(depth,-.3,1.65) : 0;
      camera.rotation.x = T.MathUtils.lerp(step.pitch,pitch,turn);
      step.arrived = t >= 1 && turn >= 1;
    }
    dirty = true;
  }
  function resetView(outdoors) {
    if (outdoors) {
      const phone=matchMedia("(max-width:700px), (pointer:coarse) and (max-height:550px)").matches;
      camera.position.set(phone ? 10.6 : 10.5,eyeHeight,plan.halfDepth+(phone ? 23.6 : 20.7));
      camera.lookAt(phone ? -2.30 : -2.15,phone ? 3.47 : 4.05,plan.halfDepth+.36);
    } else {
      camera.position.set(receptionX,eyeHeight,plan.halfDepth-1.65+receptionSetback());
      camera.rotation.set(receptionPitch,receptionYaw(camera.position),0,"YXZ");
    }
    camera.updateMatrixWorld();
    syncZone();
    fitView();
    invalidate();
  }
  function home() {
    if (disposed) return;
    clearInput();
    cancelApproach();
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
  function walk(side, forward) {
    const pos = camera.position, yaw = camera.rotation.y;
    const dx = Math.cos(yaw) * side - Math.sin(yaw) * forward;
    const dz = -Math.sin(yaw) * side - Math.cos(yaw) * forward;
    let x = pos.x + dx;
    const z = pos.z + dz, entranceZ=mainDoor.z;
    if(Math.abs(pos.z-entranceZ)<.33 && Math.abs(pos.x)<=opening+.0001)
      x=clamp(x,-opening,opening);
    if(zone==="grounds") {
      const nextX=clamp(x,-2.35,13);
      if(grounds.canWalk(nextX,pos.z,clearRadius))pos.x=nextX;
      const nextZ=clamp(z,Math.abs(pos.x)<opening+.0001 ? entranceZ-.33 : entranceZ+.22,entranceZ+27);
      if(grounds.canWalk(pos.x,nextZ,clearRadius))pos.z=nextZ;
      syncZone();invalidate();return;
    }
    if(z>entranceZ-.33 && Math.abs(x)<=opening) {
      pos.x=x;pos.z=z;syncZone();invalidate();return;
    }
    const nextX=clamp(x,-plan.halfWidth+.33,plan.halfWidth-.33);
    const nextZ=clamp(z,-plan.halfDepth-4+.27,plan.halfDepth-.33);
    const next=interior.constrainLobbyStep?.(pos.x,pos.z,nextX,nextZ) || {x:nextX,z:nextZ};
    pos.x=next.x;pos.z=next.z;
    invalidate();
  }
  function direction(code) {
    if (code === "ArrowUp" || code === "KeyW") return [0, 1];
    if (code === "ArrowDown" || code === "KeyS") return [0, -1];
    return code === "ArrowLeft" || code === "KeyA" ? [-1, 0] : [1, 0];
  }
  function moveOrTurn(side, forward, amount, rotate) {
    if (rotate) turn(-side * amount, forward * amount);
    else walk(side * amount, forward * amount);
  }
  function tick(now) {
    // A nonzero frame ID suppresses duplicate requests from input applied in this tick.
    if (disposed || paused || document.hidden) { frame = 0; return; }
    const elapsed = Math.max(0, (now-last)/1000), dt = Math.min(.045,elapsed);
    last = now;
    if (approach?.arrived) {
      // Keep one complete frame at the destination before switching scenes.
      approach=null;
      options.onTravel?.(false);
      frame = 0;
      if (!disposed && !paused) invalidate();
      return;
    }
    if (approach) advanceApproach(Math.min(.12,elapsed));
    let side = 0, forward = 0;
    for (const [code, key] of keys) {
      const axis = direction(code);
      const speed = code.startsWith("Arrow") ? .47 : 1.45;
      const amount = dt * (space ? .78 : speed);
      side += axis[0] * amount;
      forward += axis[1] * amount;
      key.travel += amount;
      if (key.turn !== space) key.mixed = true;
    }
    const joy = stick?.vector;
    if (joy) {
      const amount = dt * (space ? .78 : 1.45);
      side += joy.x * amount;
      forward -= joy.y * amount;
    }
    const length = Math.hypot(side, forward);
    if (length && !approach) {
      const limit = Math.min(1, dt * (space ? .78 : 1.45) / length);
      moveOrTurn(side, forward, limit, space);
    }
    if (disposed || paused) { frame = 0; return; }
    const drifting=grounds?.precipitation.frame(now) && zone==="grounds" && !reducedMotion.matches;
    if (dirty) {
      dirty=false;
      camera.updateMatrixWorld();
      syncZone();fitView();
      if(hoverPosition)updateHover(pick(hoverPosition));
      // The live canopy can use the procedural sky while its cloud atlas loads.
      // Keep the photographic opening still until the complete first view is ready.
      interior.garden.visible=Boolean(interior.panorama.image);
      const skyReady=interior.garden.visible && daylight.ready;
      scene.fog.density=zone==="grounds" ? outdoorFog : 0;
      floorReflection?.render(camera,zone==="lobby",now);
      renderer.render(scene,camera);
      if(openingFrame && (skyReady || interior.panorama.userData.loadFailed || approach || drag?.moved || keys.size || joy?.lengthSq() || zone==="lobby")){
        openingFrame=false;
        host.classList.remove("garden-opening");
      }
    }
    const needsFrame=dirty || approach || keys.size || joy?.lengthSq();
    frame = !disposed && !paused && !document.hidden && needsFrame ? requestAnimationFrame(tick) : 0;
    clearTimeout(weatherTimer);
    if(!frame && drifting && !disposed && !paused && !document.hidden)
      weatherTimer=setTimeout(invalidate,42);
  }
  function keydown(e) {
    if (paused || disposed || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    const active = e.target.closest?.("input,select,textarea,button,a,summary,[contenteditable=true]");
    if (active && !active.closest(".walk-stick") && active.getClientRects().length) return;
    const rect=host.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom<=0 || rect.top>=innerHeight) return;
    if(movementKeys.has(e.code) || e.code==="Space" || e.code==="Enter")setPointerHighlight(null);
    if (approach && movementKeys.has(e.code)) {
      if (e.repeat) {e.preventDefault();return;}
      cancelApproach();
    }
    if (e.code === "Escape" && approach) {e.preventDefault();cancelApproach();return;}
    if (e.code === "Space") {
      e.preventDefault();
      space = true;
    } else if (movementKeys.has(e.code)) {
      e.preventDefault();
      if (!keys.has(e.code)) keys.set(e.code, {start: performance.now(), travel: 0, turn: space, mixed: false});
      invalidate();
    } else if (!e.repeat && e.code === "Enter" && !approach) {
      if(zone==="grounds" ? enterMuseum() : activate(pickAt(point.set(0,0))))e.preventDefault();
    } else if (!e.repeat && e.code === "KeyR") { e.preventDefault(); home(); }
  }
  function keyup(e) {
    if (e.code === "Space") { space = false; return; }
    const key = keys.get(e.code);
    if (!key) return;
    keys.delete(e.code);
    if (!key.mixed && key.turn === space && performance.now() - key.start < 175) {
      const [side, forward] = direction(e.code);
      moveOrTurn(side, forward, Math.max(0, (space ? .078 : .14) - key.travel), space);
    }
  }
  function blockedAt(distance) {
    // Stop the occlusion ray just before the sign so its own letters do not block it.
    raycaster.far=Math.max(0,distance-.008);
    const ray=raycaster.ray,limitSquared=raycaster.far*raycaster.far;
    let blocked=false;
    for(const {mesh,bounds} of opaqueMeshes) {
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
    return pickAt(point.set(2 * (e.clientX - bounds.left) / bounds.width - 1, 1 - 2 * (e.clientY - bounds.top) / bounds.height));
  }
  function pickAt(screenPoint) {
    camera.updateMatrixWorld();
    raycaster.setFromCamera(screenPoint, camera);
    const targets=zone==="grounds" ? grounds.hits : interior.signHits;
    const hit=raycaster.intersectObjects(targets,false)[0];
    if(!hit || blockedAt(hit.distance))return null;
    return zone==="grounds" ? "entrance" : hit.object.userData.signAction;
  }
  function activate(action) {
    if(action==="entrance")return enterMuseum();
    if(action==="first-hall")return enter(0);
    if(action==="directory"){options.onDirectory?.();return true;}
    if(action?.startsWith("sign:"))return enter(Number(action.slice(5)));
    return false;
  }
  function updateHover(hit) {
    if(hit===hovered)return;
    hovered=hit;
    interior?.highlightSign(hit);
    canvas.style.cursor=hit==null ? "grab" : "pointer";
    invalidate();
  }
  function setPointerHighlight(position) {
    hoverPosition=position;
    updateHover(position ? pick(position) : null);
  }
  function pointerdown(e) {
    if (paused || disposed || e.button !== 0 || !e.isPrimary) {
      if (drag) drag.moved = true;
      return;
    }
    canvas.focus({preventScroll: true});
    setPointerHighlight(null);
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,
      moved:false,action:pick(e)};
    invalidate();
  }
  function pointermove(e) {
    if(paused || disposed)return;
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
    turn(-(e.clientX - drag.x) * .0034, -(e.clientY - drag.y) * .0034);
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
    else if(action===pick(e))activate(action);
  }
  function resize() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!(width && height)) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    fitView();camera.updateProjectionMatrix();
    invalidate();
  }
  function dispose(discard=false) {
    if (disposed) return;
    disposed = true;
    let clean=false;
    try {
      cancelApproach();
      clearInput();
      clearTimeout(weatherTimer);
      unsubscribeLight?.();
      daylight?.dispose();
      listeners.abort();
      observer?.disconnect();
      cancelAnimationFrame(frame);
      stick?.dispose();
      grounds?.dispose();
      floorReflection?.dispose();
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
    scene.updateMatrixWorld(true);
    scene.traverseVisible(mesh=>{
      if(!mesh.isMesh || !mesh.geometry || !camera.layers.test(mesh.layers))return;
      const materials=Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if(!materials.every(m=>m?.visible && !m.transparent && m.opacity>0))return;
      if(mesh.geometry.type==="SphereGeometry" && materials.every(m=>m.side===T.BackSide))return;
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      opaqueMeshes.push({mesh,bounds});
    });
  }
  function setDoors(next){
    doors=next;
    if(!doors.length || interior.signHits.length)return;
    interior.mountDirectory(doors);
    updateOcclusion();
    invalidate();
  }
  try {
    daylight=gardenLighting(T,invalidate);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    interior = buildLobby(T, scene, doors, {...plan, invalidate, daylight});
    floorReflection=createFloorReflection(T,renderer,scene,interior.reflectionFloor,invalidate);
    grounds = buildMuseumGrounds(T,scene,{halfWidth:plan.halfWidth,halfDepth:plan.halfDepth,panorama:interior.panorama,invalidate,daylight});
    unsubscribeLight=subscribeDaylight(sample=>{
      daylight.update(sample);
      interior.setDaylight(sample);
      grounds.setDaylight(sample);
      outdoorFog=.0015+.032*(sample.mist||0)+.0035*(sample.cloud||0);
      scene.fog.color.setHex(sample.sky);
      host.dataset.season=sample.season || "";
      host.dataset.weather=sample.weather || "";
      scene.background.setHex(sample.sky);
      host.dataset.daylightPhase=sample.phase;
      invalidate();
    });
    updateOcclusion();
    host.append(canvas);
    stick = mobileControls(host, turn, () => paused || disposed || Boolean(approach), {
      toggle: document.getElementById("lobbyGyro"),
      status: document.getElementById("lobbyGyroStatus")
    });
    function earlyInput(input) {
      if (input.type === "entrylook") {
        if (Number.isFinite(input.dx) && Number.isFinite(input.dy)) turn(-input.dx * .0034, -input.dy * .0034);
      } else if (input.type === "keydown" || input.type === "keyup") {
        const event = {code:input.code, target:canvas, preventDefault(){}};
        if (input.type === "keydown") keydown(event);
        else keyup(event);
      }
    }
    listen(host, "entrylook", e => earlyInput(e.detail));
    listen(canvas, "pointerdown", pointerdown);
    listen(canvas, "pointermove", pointermove);
    listen(canvas, "pointerleave", () => {if(hoverPosition)setPointerHighlight(null);});
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(canvas, type, pointerend);
    listen(host, "pointerdown", e => {
      if (e.target.closest(".walk-stick")) {
        setPointerHighlight(null);
        cancelApproach();
      }
      invalidate();
    });
    listen(host, "pointermove", e => { if (e.target.closest(".walk-stick") && e.buttons) invalidate(); });
    listen(window, "keydown", keydown);
    listen(window, "keyup", keyup);
    listen(window, "blur", () => { clearInput(); cancelApproach(); });
    listen(document, "visibilitychange", () => {
      clearInput();
      if (document.hidden) { cancelApproach(); cancelAnimationFrame(frame); frame = 0; }
      else invalidate();
    });
    listen(reducedMotion,"change",invalidate);
    listen(canvas, "webglcontextrestored", invalidate);
    observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    resetView(options.startZone!=="lobby");
    host.dispatchEvent(new CustomEvent("viewerready", {detail:earlyInput}));
  } catch (error) {
    dispose(true);
    throw error;
  }
  return { dispose,setDoors,setPaused,enterDoor:enter,enterMuseum,exitMuseum,home };
}
