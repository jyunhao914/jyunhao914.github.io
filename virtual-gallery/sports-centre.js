import {courtAudio} from "./sports-acoustics.js?v=reserve171";
import {sportsLight} from "./sports-light.js?v=speed165";
// The directory is usable even when a single room is slow or unavailable.
function room(src,entry){
  let ready;
  return ()=>ready??=import(src).then(module=>module[entry]).catch(error=>{
    ready=null;
    src=src.split("&")[0]+"&retry="+Date.now();
    throw error;
  });
}
const basketball=room("./sports-court.js?v=speed165","basketball");
const lanesGame=room("./sports-lanes.js?v=speed165","lanesGame");
const racketGame=room("./sports-rackets.js?v=speed165","racketGame");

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
export function sportsCentre(engine,ui,leave){
  // Direct links don't need a renderer until a court is chosen. Start
  // loading on pointer/key intent; never build a game for a hover.
  const getEngine=typeof engine==="function"?engine:()=>engine;
  if(typeof engine?.catch==="function")engine.catch(()=>{});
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
  const rooms=ui.querySelector(".sport-directory"),stage=ui.querySelector(".sport-play");
  const score=stage.querySelector("output"),tip=stage.querySelector(".sport-hint");
  let lighting,current,renderer,request,session,scene,closed=false;
  function clear(){
    cancelAnimationFrame(request);session?.abort();
    lighting?.dispose();lighting=null;
    const assets=new Set();
    scene?.traverse(o=>{
      if(o.isInstancedMesh)assets.add(o); // instance buffers are separate from geometry
      if(o.geometry)assets.add(o.geometry);
      for(const m of [].concat(o.material||[])){
        assets.add(m);
        for(const item of Object.values(m))if(item?.isTexture)assets.add(item);
      }
    });
    for(const item of assets)item.dispose();
    scene=null;
  }
  function releaseRenderer(){
    if(!renderer)return;
    renderer.domElement.remove();
    renderer.dispose();
    if(!renderer.getContext().isContextLost())renderer.forceContextLoss();
    renderer=null;
  }
  function dispose(){
    if(closed)return;
    closed=true;clear();releaseRenderer();
    leave();
  }
  function choose(){
    clear();stage.hidden=true;rooms.hidden=false;
    ui.querySelector('[data-game="'+current+'"]')?.focus();
  }
  async function play(id){
    clear();current=id;rooms.hidden=true;stage.hidden=false;
    stage.dataset.room=id;
    const [,name,,,load]=disciplines.find(([key])=>key===id);
    stage.querySelector("b").textContent=name;
    session=new AbortController();
    const {signal}=session;
    let tick,prev,elapsed=0,awake=false;
    function wake(){
      if(awake||signal.aborted||document.hidden)return;
      // Exclude the time spent waiting for a serve from the simulation.
      prev=performance.now();awake=true;
      request=requestAnimationFrame(tick);
    }
    const trackPointer=id==="table"||id==="pickle"||id==="badminton";
    const listen=(target,type,fn,opts)=>target.addEventListener(type,e=>{
      fn(e);
      if(type!=="pointermove"||trackPointer||e.buttons)wake();
    },{...opts,signal});
    const hud=(points,hint,done=false)=>{
      if(score.textContent!==points)score.textContent=points;
      if(tip.textContent!==hint)tip.textContent=hint;
      stage.classList.toggle("sport-done",done);
    };
    const reset=stage.querySelector("[data-reset]");
    function fail(error){
      if(signal.aborted)return;
      clear();releaseRenderer();
      hud("","球場暫時無法顯示，請重試或選其他館。",true);
      reset.textContent="重試";reset.focus({preventScroll:true});
      console.warn(error);
    }
    reset.textContent="重玩";
    if(renderer)renderer.domElement.style.visibility="hidden";
    hud("","球場載入中…");
    stage.querySelector("[data-rooms]").focus({preventScroll:true});
    try{
      const [T,init]=await Promise.all([getEngine(),load()]);
      if(signal.aborted)return;
      if(renderer?.getContext().isContextLost())releaseRenderer();
      if(!renderer){
        renderer=new T.WebGLRenderer({antialias:true,alpha:false});
        stage.prepend(renderer.domElement);
      }
      const canvas=renderer.domElement;
      listen(canvas,"webglcontextlost",fail);
      canvas.style.visibility="";
      canvas.tabIndex=0;canvas.setAttribute("aria-label",name);canvas.focus({preventScroll:true});
      scene=new T.Scene();
      const camera=new T.PerspectiveCamera(50,1,.012,130);
      let resized=false,width=0,height=0,density=0;
      let scale=1,samples=0,slow=0,fast=0,recovery=0;
      const mode=document.getElementById("quality")?.value||"自動";
      const auto=mode==="自動",smooth=mode==="流暢";
      function resize(){
        const w=Math.max(stage.clientWidth,1),h=Math.max(stage.clientHeight,1);
        const native=Math.min(smooth?1:1.65,devicePixelRatio,Math.sqrt((smooth?1_500_000:4_200_000)/(w*h)));
        const ratio=native*Math.max(Math.min(.85/native,.78),scale);
        if(width!==w||height!==h||density!==ratio){
          width=w;height=h;density=ratio;
          renderer.setDrawingBufferSize(w,h,density);
        }
        camera.aspect=w/h;camera.updateProjectionMatrix();
        resized=false;
      }
      resize();
      const observer=new ResizeObserver(()=>{
        if(width!==stage.clientWidth||height!==stage.clientHeight){resized=true;wake();}
      });
      listen(window,"resize",()=>resized=true);
      observer.observe(stage);signal.addEventListener("abort",()=>observer.disconnect());
      const impact=courtAudio(id,camera,signal);
      const args=[scene,camera,canvas,hud,listen,impact,wake];
      const update=id==="basketball"?init(T,...args):init(T,id,...args);
      lighting=sportsLight(T,id,scene,renderer);
      // Change only the pixel budget, never game speed. A single expensive
      // startup frame must not lower quality. Recover slowly to avoid
      // reallocating the back buffer during every rally.
      function adapt(ms){
        if(ms<=0||ms>110)return;
        if(ms>25)slow++;
        if(ms<19)fast++;
        if(++samples<32)return;
        let next=scale;
        if(slow>=20)next=Math.max(.55,scale-.16);
        recovery=fast>=29?recovery+1:0;
        if(recovery>=6)next=Math.min(1,scale+.06);
        if(next!==scale){scale=next;resized=true;recovery=0;}
        samples=slow=fast=0;
      }
      let minute;
      tick=now=>{
        if(signal.aborted)return;
        if(document.hidden){awake=false;return;}
        try{
          const dt=Math.min(.075,Math.max(0,(now-prev)/1000));
          if(auto&&!resized)adapt(now-prev);
          if(resized)resize();
          prev=now;elapsed+=dt;
          const moving=update(dt,elapsed);
          minute=Math.floor(Date.now()/60000);
          const pending=lighting.render(camera,now);
          renderer.render(scene,camera);
          awake=Boolean(moving||pending);
          if(awake)request=requestAnimationFrame(tick);
        }catch(error){fail(error);}
      };
      // Changing local daylight, restoring a tab, loading the window
      // texture and resizing still repaint a completely idle court.
      const clock=setInterval(()=>{
        if(!awake&&Math.floor(Date.now()/60000)!==minute)wake();
      },1000);
      signal.addEventListener("abort",()=>clearInterval(clock),{once:true});
      listen(document,"visibilitychange",()=>{
        if(document.hidden){cancelAnimationFrame(request);awake=false;}
        else resized=true;
      });
      awake=true;prev=performance.now();tick(prev);
    }catch(error){fail(error);}
  }
  function warm(e){
    const id=e.target.closest("[data-game]")?.dataset.game;
    if(!id||closed||rooms.hidden)return;
    const load=disciplines.find(item=>item[0]===id)?.[4];
    if(load)Promise.all([getEngine(),load()]).catch(()=>{});
  }
  rooms.addEventListener("pointerover",warm);
  rooms.addEventListener("pointerdown",warm);
  rooms.addEventListener("keydown",warm);
  ui.addEventListener("cancel",e=>{e.preventDefault();if(stage.hidden)dispose();else choose();});
  ui.addEventListener("click",e=>{
    const button=e.target.closest("button");
    if(!button)return;
    if(button.dataset.game)play(button.dataset.game);
    if(button.hasAttribute("data-back"))dispose();
    if(button.hasAttribute("data-rooms"))choose();
    if(button.hasAttribute("data-reset"))play(current);
  });
  ui.querySelector("[data-game]").focus({preventScroll:true});
  return {dispose};
}
