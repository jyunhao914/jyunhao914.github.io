import * as T from "./vendor/three.module.js";

export function mobileControls(host, turn, suspended, gyro = {}) {
  const pad = document.createElement("div");
  pad.className = "pad walk-pad";
  pad.innerHTML = '<button class="walk-stick" type="button" aria-label="移動搖桿"><span class="walk-knob"></span></button>';
  const stick = pad.firstElementChild, knob = stick.firstElementChild;
  host.append(pad);
  const input = new T.Vector2(), vector = new T.Vector2();
  // Use displacement from the initial contact, independent of the small
  // visual knob. Keep room for deliberate low-speed motion on either hand.
  const deadZone=5;
  function response(distance) {
    const t = Math.min(1, Math.max(0,(distance-deadZone)/(reach-deadZone)));
    return t*(.12+.88*t);
  }
  let pointer = null, previous = null, listening = false, disposed = false, timer;
  let startX=0, startY=0, reach=56, travel=0, throttle=0;
  function release() {
    const id=pointer;
    pointer = null;
    if(id!==null && stick.hasPointerCapture(id))stick.releasePointerCapture(id);
    input.set(0,0);
    vector.set(0,0);
    throttle=0;
    knob.style.transform = "";
    pad.classList.remove("steering");
    pad.style.removeProperty("--throttle");
    previous = null;
  }
  function steer(e) {
    input.set(e.clientX-startX,e.clientY-startY);
    const distance=input.length();
    throttle=response(distance);
    vector.copy(input).multiplyScalar(throttle ? throttle/distance : 0);
    const offset=throttle ? travel*Math.min(1,(distance-deadZone)/(reach-deadZone))/distance : 0;
    knob.style.transform = 'translate('+input.x*offset+'px,'+input.y*offset+'px)';
    pad.style.setProperty("--throttle",Math.round(throttle*100)+"%");
  }
  stick.onpointerdown = e => {
    if(pointer!==null || e.button!==0)return;
    e.preventDefault();
    host.querySelector("canvas")?.focus({preventScroll:true});
    pointer=e.pointerId;
    startX=e.clientX;startY=e.clientY;
    travel=Math.max(0,(pad.clientWidth-knob.offsetWidth)/2-5);
    // A downward or outward drag must also be able to reach full speed.
    reach=Math.max(36,Math.min(e.pointerType==="mouse"?60:56,startX-2,innerWidth-startX-2,innerHeight-startY-2));
    stick.setPointerCapture(pointer);
    pad.classList.add("steering");
  };
  stick.onpointermove=e=>{if(pointer===e.pointerId) steer(e)};
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{if(pointer===e.pointerId) release()};
  function onVisibility(){if(document.hidden)release()}
  document.addEventListener("visibilitychange",onVisibility);

  const {toggle=document.getElementById("gyroTurn"), status=document.getElementById("gyroStatus")}=gyro;
  const direction=new T.Vector3(), rotation=new T.Euler();
  function sample(e) {
    if(![e.alpha,e.beta,e.gamma].every(Number.isFinite)) return;
    clearTimeout(timer);
    if(status && status.textContent!=="已啟用") status.textContent="已啟用";
    if(suspended() || document.hidden){previous=null;return}
    const rad=Math.PI/180;
    rotation.set(e.beta*rad,e.alpha*rad,-e.gamma*rad,"YXZ");
    direction.set(0,-1,0).applyEuler(rotation);
    const pitch=Math.asin(T.MathUtils.clamp(direction.y,-1,1)), yaw=Math.atan2(-direction.x,-direction.z);
    if(previous) {
      const dyaw=Math.atan2(Math.sin(yaw-previous.yaw),Math.cos(yaw-previous.yaw));
      if(Math.abs(dyaw)<.55 && Math.abs(pitch-previous.pitch)<.55)
        turn(Math.abs(direction.y)<.98 ? dyaw : 0,pitch-previous.pitch);
    }
    previous={yaw,pitch};
  }
  function disable() {
    clearTimeout(timer);
    window.removeEventListener("deviceorientation",sample);
    listening=false;previous=null;
    toggle?.setAttribute("aria-pressed","false");
  }
  async function toggleMotion() {
    if(listening){disable();status.textContent="已關閉";return}
    toggle.disabled=true;
    try {
      const sensor=window.DeviceOrientationEvent;
      if(!sensor) throw Error();
      if(typeof sensor.requestPermission==="function" && await sensor.requestPermission()!=="granted") throw Error();
      if(disposed)return;
      listening=true;previous=null;
      toggle.setAttribute("aria-pressed","true");
      status.textContent="等待感測器";
      window.addEventListener("deviceorientation",sample);
      timer=setTimeout(()=>{disable();status.textContent="未收到感測資料，可拖曳轉身"},3500);
    } catch { if(!disposed) status.textContent="未取得感測權限，可拖曳轉身"; }
    finally {if(!disposed)toggle.disabled=false;}
  }
  if(toggle){toggle.disabled=false;toggle.setAttribute("aria-pressed","false");status.textContent="已關閉";toggle.onclick=toggleMotion;}
  window.addEventListener("blur",release);
  return {vector,release,
    // Extra speed from a high cap comes in at the rim, so users can
    // still position themselves precisely with the speed slider at 8x.
    walkScale(maximum) {return Math.min(1,maximum)+Math.max(0,maximum-1)*throttle;},
    get readingAxis() { return Math.sign(input.x)*response(Math.abs(input.x)); },
    dispose(){
    document.removeEventListener("visibilitychange",onVisibility);
    disposed=true;disable();release();window.removeEventListener("blur",release);
    if(toggle)toggle.onclick=null;
    pad.remove();
  }};
}
