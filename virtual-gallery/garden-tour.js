// The ground camera follows the centreline of the perimeter promenade.
// Air and ground tours are deliberately separate from the gallery's walking rig.
export function gardenTour(T,{host,canvas,camera,front,grounds,listen,invalidate,reset,locked,reduced}){
  const {clamp,lerp,degToRad}=T.MathUtils;
  const ui=document.createElement("div");
  ui.className="garden-navigation";
  const glyphs={
    ring:"M20 7a9 6 0 1 0 1 8M20 3v5h-5M12 9v6M9 12h6",
    air:"M2 10l10-6 10 6-10 6zM3 15l9 5 9-5",
    prev:"m15 6-6 6 6 6",next:"m9 6 6 6-6 6",
    play:"m7 5 12 7-12 7z",pause:"M8 5v14M16 5v14",
    near:"M5 12h14M12 5v14",far:"M5 12h14",exit:"M5 5l14 14M19 5 5 19"
  };
  const svg=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>';
  const button=(id,label,text="")=>'<button type="button" data-garden="'+id+'" title="'+label+'" aria-label="'+label+'">'+svg(id)+text+'</button>';
  ui.innerHTML='<div class="garden-modes" role="group" aria-label="園區視角">'+
    button("ring","環館導覽","環館")+button("air","鳥瞰園區","鳥瞰")+'</div>'+
    '<div class="garden-transport" role="group" aria-label="環景控制" hidden>'+
    button("prev","上一個視角")+button("pause","暫停環繞")+button("next","下一個視角")+
    button("far","拉遠")+button("near","拉近")+button("exit","結束導覽","返回")+'</div>';
  host.append(ui);
  const key=name=>ui.querySelector('[data-garden="'+name+'"]');
  const transport=ui.querySelector(".garden-transport");
  const points=[[0,17.5],[9,17.5],[15,17.5],[17.2,16.7],[18,14.5],[18,8],[18,-2],[18,-15],
    [18,-27],[18,-40],[18,-49],[18,-52],[17.2,-54.2],[15,-55],[8,-55],[0,-55],[-9,-55],
    [-15,-55],[-17.2,-54.2],[-18,-52],[-18,-45],[-18,-33],[-18,-22],[-18,-10],[-18,0],
    [-18,9],[-18,14.5],[-17.2,16.7],[-15,17.5],[-8,17.5]];
  const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z+front)),true);
  path.arcLengthDivisions=500;
  const length=path.getLength(),stops=[0,4,7,8,10,15,20,21.45,23,26].map(i=>i/points.length);
  const aim=new T.Vector3(),pos=new T.Vector3(),look=new T.Vector3();
  const origin={pos:new T.Vector3(),rot:new T.Quaternion()};
  const touches=new Map();
  let mode="",auto=false,angle=0,pitch=0,zoom=1,dist=0,pinch=0;
  const mod=n=>(n%1+1)%1;
  function setAuto(value){
    auto=value;
    const btn=key("pause");
    btn.innerHTML=svg(auto?"pause":"play");
    btn.title=auto?"暫停環繞":"自動環繞";
    btn.setAttribute("aria-label",btn.title);
    invalidate();
  }
  function sync(){
    const air=mode==="air";
    if(mode)host.dataset.tour=mode;
    else delete host.dataset.tour;
    key("air").setAttribute("aria-pressed",String(air));
    key("ring").setAttribute("aria-pressed",String(mode==="ring"));
    key("near").hidden=key("far").hidden=!air;
    transport.hidden=!mode;
    key("exit").setAttribute("aria-label",air?"回到地面":"結束環館導覽");
    canvas.focus({preventScroll:true});invalidate();
  }
  function place(dt=0){
    if(mode==="air"){
      if(auto)angle+=dt*.132;
      // Fit the oblique rectangular footprint inside both axes, including
      // the near corners. A portrait screen needs a longer diagonal view.
      const aspect=camera.aspect;
      const lens=clamp(55/aspect**.44,43,67);
      if(camera.fov!==lens){camera.fov=lens;camera.updateProjectionMatrix();}
      const sin=Math.sin(angle),cos=Math.cos(angle),tan=Math.tan(degToRad(lens/2));
      // A constant orbital radius prevents the building pulsing larger and
      // smaller as its diagonal changes. Keep above the tallest canopy.
      const radius=clamp((Math.max(32/aspect,21+9*Math.sin(pitch))/tan+10)*zoom,Math.max(32,12/Math.sin(pitch)),160);
      aim.set(-1.2,2.1,front-22.7);
      camera.position.set(sin*Math.cos(pitch),Math.sin(pitch),cos*Math.cos(pitch)).multiplyScalar(radius).add(aim);
      camera.lookAt(aim);
    }else if(mode==="ring"){
      if(auto)dist=mod(dist+dt*3.15/length);
      path.getPointAt(dist,pos);
      path.getPointAt(mod(dist+6/length),look);
      const side=T.MathUtils.smoothstep(Math.abs(pos.x),9,18);
      const entry=T.MathUtils.smoothstep(pos.z-front,-8,8);
      const z=clamp(look.z,front-46,front-.65);
      aim.set(lerp(look.x*.3,pos.x*.13,side),lerp(3.45,2.85,side),z);
      aim.x+=3*entry*(1-side);
      const local=pos.z-front;
      // Settle the sight line on the brook, then the two sculpture courts.
      if(pos.x>14){
        const pond=1-T.MathUtils.smoothstep(Math.abs(local+27),.4,8);
        aim.lerp(look.set(13.5,-.28,front-27.6),pond);
      }else if(pos.x< -14){
        const bronze=1-T.MathUtils.smoothstep(Math.abs(local+28),1,10);
        aim.lerp(look.set(-10,1.62,front-28),bronze);
      }
      if(local< -51)aim.lerp(look.set(0,1.34,front-51.45),1-T.MathUtils.smoothstep(Math.abs(pos.x),.7,11));
      pos.y=1.64+(grounds.heightAt?.(pos.x,pos.z)??0);
      camera.position.copy(pos);camera.lookAt(aim);
    }
  }
  function dissolve(){
    if(!reduced.matches)canvas.animate([{filter:"brightness(.32)"},{filter:"brightness(1)"}],{duration:310,easing:"ease-out"});
  }
  function stop(fade=true){
    if(!mode)return;
    if(mode==="air"){
      camera.position.copy(origin.pos);camera.quaternion.copy(origin.rot);
      if(fade)dissolve();
    }
    touches.clear();mode="";auto=false;sync();
  }
  function start(next){
    if(locked())return;
    if(mode===next){stop();return;}
    if(mode)stop(false);
    reset();
    mode=next;
    origin.pos.copy(camera.position);origin.rot.copy(camera.quaternion);
    if(mode==="air"){
      angle=camera.aspect<.8?.42:.67;pitch=camera.aspect<.8?.87:.65;zoom=1;
    }else{
      let nearest=Infinity;
      for(let i=0;i<120;i++){
        path.getPointAt(i/120,pos);
        const delta=pos.distanceToSquared(origin.pos);
        if(delta<nearest){dist=i/120;nearest=delta;}
      }
    }
    setAuto(next==="ring" && !reduced.matches);sync();place();dissolve();
  }
  function adjust(dx,dy){
    if(auto)setAuto(false);
    angle-=dx;pitch=clamp(pitch+dy,.29,1.54);
    invalidate();
  }
  function magnify(scale){
    zoom=clamp(zoom*scale,.5,1.48);
    invalidate();
  }
  function jump(delta){
    if(mode==="air")adjust(-delta*Math.PI/4,0);
    else {
      const t=path.getUtoTmapping(dist);
      const target=delta>0?stops.find(v=>v>t+.007)??0:stops.findLast(v=>v<t-.007)??stops.at(-1);
      const lengths=path.getLengths();
      dist=lengths[Math.round(target*(lengths.length-1))]/length;
      dissolve();invalidate();
    }
  }
  const actions={ring:()=>start("ring"),air:()=>start("air"),prev:()=>jump(-1),next:()=>jump(1),
    pause:()=>setAuto(!auto),near:()=>magnify(.82),far:()=>magnify(1/.82),exit:()=>stop()};
  for(const [name,fn] of Object.entries(actions))listen(key(name),"click",()=>{if(!locked()){fn();canvas.focus({preventScroll:true});}});
  const separation=()=>{
    const [a,b]=touches.values();
    return a&&b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):0;
  };
  listen(canvas,"pointerdown",e=>{
    if(mode!=="air" || locked() || e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    pinch=separation();canvas.style.cursor="grabbing";
  });
  listen(canvas,"pointermove",e=>{
    const p=touches.get(e.pointerId);
    if(!p || locked())return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(touches.size>1){const d=separation();if(pinch)magnify(pinch/d);pinch=d;}
    else adjust(dx*4.6/canvas.clientWidth,dy*1.9/canvas.clientHeight);
  });
  for(const name of ["pointerup","lostpointercapture","pointercancel"])listen(canvas,name,e=>{
    if(touches.delete(e.pointerId) && !touches.size)canvas.style.cursor="grab";
  });
  listen(canvas,"wheel",e=>{
    if(mode!=="air" || locked())return;
    e.preventDefault();magnify(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.036:.0014),-.3,.3)));
  });
  function keydown(e){
    if(!mode)return false;
    if(e.code==="Escape"){stop();return true;}
    if(e.code==="Space"){if(!e.repeat)setAuto(!auto);return true;}
    if(mode!=="air")return false;
    switch(e.code){
      case "KeyA":case "ArrowLeft":adjust(.068,0);break;
      case "KeyD":case "ArrowRight":adjust(-.068,0);break;
      case "ArrowUp":case "KeyW":adjust(0,.05);break;
      case "ArrowDown":case "KeyS":adjust(0,-.05);break;
      case "PageUp":case "KeyE":case "Equal":magnify(.925);break;
      case "PageDown":case "KeyQ":case "Minus":magnify(1.08);break;
      default:return false;
    }
    return true;
  }
  return {start,stop,place,keydown,get air(){return mode==="air";},get active(){return Boolean(mode);},
    get running(){return auto;},dispose(){delete host.dataset.tour;ui.remove();}};
}
