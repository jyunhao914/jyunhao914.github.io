import {basketball} from "./sports-court.js?v=herds133";
import {lanesGame} from "./sports-lanes.js?v=herds133";
import {racketGame} from "./sports-rackets.js?v=herds133";

const disciplines=[
  ["basketball","籃球場","十球投籃",'<circle cx="24" cy="24" r="18"/><path d="M11 11l26 26M11 37l26-26M6 23q17 0 17-17M25 42q0-17 17-17"/>',basketball],
  ["pickle","匹克球場","單打對戰",'<path d="M9 7q12-5 23 3v15l-8 7-5-1-9 11-5-4 10-11-6-5z"/><circle cx="36" cy="36" r="7"/><path d="M34 34h.2m3.4 3h.2M18 12v9m6-9v9"/>',racketGame],
  ["badminton","羽球館","單打對戰",'<path d="M8 30l17-25 7 4 5 4 5 7-25 18q-10 6-12-3zM13 27l8 8M17 30L32 9M20 32l17-19"/>',racketGame],
  ["table","桌球室","單打對戰",'<path d="M12 10q12-12 23-1t-1 23l-10 2-4-2-9 11-6-5 10-10q-11-9-3-18zM12 23l13 11"/><circle cx="38" cy="39" r="4"/>',racketGame],
  ["pool","撞球室","自由清檯",'<circle cx="19" cy="19" r="13"/><circle cx="19" cy="16" r="3"/><circle cx="19" cy="22" r="3.5"/><path d="M12 43l30-30"/><circle cx="36" cy="36" r="6"/>',lanesGame],
  ["bowling","保齡球館","十局挑戰",'<path d="M12 42Q6 33 13 21Q17 16 13 10a5 5 0 1 1 9 0q-4 6 0 11l2 5m-10-9h7m-8 4h9M12 42h10"/><circle cx="33" cy="33" r="10"/><path d="M30 29h.3m4-.3h.3M32 32h.3"/>',lanesGame]
];
// One short-lived renderer shared across all six rooms. The outdoor
// renderer stays paused while the visitor is playing.
export function sportsCentre(T,host,leave){
  const ui=document.createElement("dialog");
  ui.className="sport-house";ui.setAttribute("aria-label","運動中心");
  ui.innerHTML=`<div class="sport-directory">
    <header><div><span>SPORTS CENTRE</span><h2>運動中心</h2></div>
    <button data-back>回園區</button></header>
    <div class="sport-rooms">${disciplines.map(([id,title,desc,icon])=>`<button data-game="${id}">
      <svg aria-hidden="true" viewBox="0 0 48 48">${icon}</svg>
      <strong>${title}</strong><small>${desc}</small></button>`).join("")}</div></div>
    <div class="sport-play" hidden>
      <header><button data-rooms>‹ 選館</button><b></b><output></output><button data-reset>重玩</button></header>
      <div class="sport-hint" role="status"></div>
    </div>`;
  host.append(ui);
  const rooms=ui.querySelector(".sport-directory"),stage=ui.querySelector(".sport-play");
  const score=stage.querySelector("output"),tip=stage.querySelector(".sport-hint");
  let current,renderer,request,session,scene,closed=false;
  function clear(){
    cancelAnimationFrame(request);session?.abort();
    const assets=new Set();
    scene?.traverse(o=>{
      if(o.geometry)assets.add(o.geometry);
      for(const m of [].concat(o.material||[])){
        assets.add(m);
        for(const item of Object.values(m))if(item?.isTexture)assets.add(item);
      }
    });
    for(const item of assets)item.dispose();
    scene=null;
  }
  function dispose(){
    if(closed)return;
    closed=true;clear();renderer?.dispose();renderer?.forceContextLoss();
    ui.close();ui.remove();leave();
  }
  function choose(){
    clear();stage.hidden=true;rooms.hidden=false;
    ui.querySelector('[data-game="'+current+'"]')?.focus();
  }
  function play(id){
    clear();current=id;rooms.hidden=true;stage.hidden=false;
    const [,name,,,init]=disciplines.find(([key])=>key===id);
    stage.querySelector("b").textContent=name;
    session=new AbortController();
    const listen=(target,type,fn,opts)=>target.addEventListener(type,fn,{...opts,signal:session.signal});
    const hud=(points,hint,done=false)=>{
      score.textContent=points;tip.textContent=hint;
      stage.classList.toggle("sport-done",done);
    };
    try{
      if(!renderer){
        renderer=new T.WebGLRenderer({antialias:true,alpha:false});
        renderer.setPixelRatio(Math.min(1.65,devicePixelRatio));
        stage.prepend(renderer.domElement);
      }
      const canvas=renderer.domElement;
      canvas.tabIndex=0;canvas.setAttribute("aria-label",name);canvas.focus({preventScroll:true});
      scene=new T.Scene();
      const camera=new T.PerspectiveCamera(50,1,.012,130);
      function resize(){
        const w=Math.max(stage.clientWidth,1),h=Math.max(stage.clientHeight,1);
        renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
      }
      resize();
      const observer=new ResizeObserver(resize);
      observer.observe(stage);session.signal.addEventListener("abort",()=>observer.disconnect());
      const update=init===basketball?init(T,scene,camera,canvas,hud,listen):init(T,id,scene,camera,canvas,hud,listen);
      let prev=performance.now(),elapsed=0;
      function tick(now){
        const dt=Math.min(.075,Math.max(0,(now-prev)/1000));
        prev=now;elapsed+=dt;update(dt,elapsed);
        renderer.render(scene,camera);request=requestAnimationFrame(tick);
      }
      tick(prev);
    }catch(error){
      clear();hud("","球場載入失敗，請點重玩");console.error(error);
    }
  }
  ui.addEventListener("cancel",e=>{e.preventDefault();if(stage.hidden)dispose();else choose();});
  ui.addEventListener("click",e=>{
    const button=e.target.closest("button");
    if(!button)return;
    if(button.dataset.game)play(button.dataset.game);
    if(button.hasAttribute("data-back"))dispose();
    if(button.hasAttribute("data-rooms"))choose();
    if(button.hasAttribute("data-reset"))play(current);
  });
  ui.showModal();
  return {dispose};
}
