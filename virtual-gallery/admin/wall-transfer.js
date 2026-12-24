import {lobbyWalls} from "../lobby-walls.js?v=lighting121";
import {members, bounds, envelope} from "./wall-tools.js?v=stairs115";
import {shrinkToFit} from "./display-fit.js?v=stairs115";

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const overlaps=(a,b)=>a.left<b.right-.0001 && a.right>b.left+.0001 &&
  a.bottom<b.top-.0001 && a.top>b.bottom+.0001;

// All four normal gallery walls use the same local horizontal axis as gallery.layout.
// The lobby has individually measured runs, including tangent planes on the curved wall.
export function surfaces(room,size){
  if(!size)return lobbyWalls;
  return [0,1,2,3].map(wall=>{
    const side=wall%2,yaw=wall*Math.PI/2,d=(side?size.width:size.depth)-.06;
    const width=2*(side?size.depth:size.width)-.12;
    const windows=[];
    if(wall===1){
      if(size.westWindow){
        const {pitch,openingWidth,halfLength}=size.westWindow;
        for(let z=-halfLength+pitch/2;z<halfLength;z+=pitch)
          windows.push({left:-z-openingWidth/2,right:-z+openingWidth/2,bottom:1.19,top:2.98});
      }else if(!size.theme || size.theme==="ink"){
        windows.push({left:2.45,right:6.55,bottom:.42,top:3.54});
      }
    }
    return {name:room,wall,yaw,x:-d*Math.sin(yaw),z:-d*Math.cos(yaw),width,top:size.height,bottom:0,windows};
  });
}

// Intersect finite front faces first. Extending the original wall to infinity
// would trap the pointer there even after crossing a corner.
function intersect(ray,w,out=0){
  const s=Math.sin(w.yaw),c=Math.cos(w.yaw),o=ray.origin,d=ray.direction;
  const dot=s*d.x+c*d.z;
  if(dot>=-1e-5)return null;
  const t=((w.x-o.x)*s+(w.z-o.z)*c+out)/dot;
  if(t<=0)return null;
  // Wall placements, including the grab offset, use heights above the local floor.
  return {w,t,u:(o.x+t*d.x-w.x)*c-(o.z+t*d.z-w.z)*s,y:o.y+t*d.y-(w.floor||0)};
}
export function wallHit(ray,walls){
  let hit=null;
  for(const w of walls){
    const h=intersect(ray,w);
    if(h && Math.abs(h.u)<=w.width/2+.0001 && h.y>=w.bottom && h.y<=w.top && (!hit || h.t<hit.t))hit=h;
  }
  return hit;
}

export function placement(works,art,walls,grab){
  const group=members(works,art),source=walls.find(w=>w.wall===art.wall && w.name===art.room);
  const original=group.map(a=>({...a})),anchor=original[group.indexOf(art)];
  const box=envelope(group),x0=art.x,y0=art.y,cache=new Map();
  const other=works.filter(a=>!group.includes(a)).map(a=>({...bounds(a),room:a.room,wall:a.wall}));
  const grabU=grab ? grab.u-x0 : (box.left+box.right)/2-x0;
  const grabY=grab ? grab.y-y0 : (box.top+box.bottom)/2-y0;
  function copy(items){
    group.forEach((a,i)=>{
      for(const key of Object.keys(a))if(!Object.hasOwn(items[i],key))delete a[key];
      Object.assign(a,items[i]);
    });
  }
  const restore=()=>copy(original);
  function preview(hit){
    if(!hit)return "請移到可掛的牆面";
    const {w,u,y}=hit;
    const changed=w!==source;
    // Leave enough clearance for the adjoining wall and the hanging rail.
    const inset=w.windows && changed ? .15 : 0, half=w.width/2-inset;
    if(!cache.has(w)){
      const fits=(b,margin)=>b.right-b.left<=half*2-margin && b.top-b.bottom<=w.top-inset-w.bottom-margin;
      const plan=fits(box,0) ? {items:original,target:box,factor:1} :
        shrinkToFit(original,anchor,items=>{
          const b=envelope(items);
          return fits(b,.024) && b;
        });
      cache.set(w,plan);
    }
    const plan=cache.get(w);
    if(!plan)return "這面牆放不下整件作品";
    const {items,target:b,factor}=plan;
    const margin=factor<1 ? .012 : 0;
    const dx=clamp(u-grabU*factor-x0,-half-b.left+margin,half-b.right-margin);
    const dy=clamp(y-grabY*factor-y0,w.bottom-b.bottom+margin,w.top-inset-b.top-margin);
    const dest={left:b.left+dx,right:b.right+dx,bottom:b.bottom+dy,top:b.top+dy};
    if(w.windows?.some(b=>overlaps(dest,b)))return "這裡有窗，請移到實牆";
    if(other.some(b=>b.wall===w.wall && b.room===w.name && overlaps(dest,b)))return "這裡已有作品，請移到空位";
    copy(items);
    for(const a of group)Object.assign(a,{room:w.name,wall:w.wall,x:a.x+dx,y:a.y+dy});
    return "";
  }
  return {group,source,preview,restore};
}

export function wallTransfer({host,canvas,camera,works,size,cast,refresh,selected,select,commit,canMove,obstruction,resize}){
  const walls=surfaces(works[0].room,size);
  const widths=new Map(works.map(a=>[a,a.width]));
  function redraw(group){
    for(const a of group){
      if(widths.get(a)===a.width)continue;
      widths.set(a,a.width);
      resize?.(a);
    }
    refresh(group);
  }
  const toggle=document.createElement("button"),note=document.createElement("div");
  toggle.className="wall-aim";toggle.type="button";
  note.className="wall-feedback";note.setAttribute("role","status");
  host.append(toggle,note);
  let active,aiming=false,blocked="",timer,edgeFrame,edge=0,lastTime=0,point;
  function message(text,warning=false,once=false){
    clearTimeout(timer);
    note.classList.toggle("warning",warning);
    if(note.textContent!==text)note.textContent=text;
    if(once)timer=setTimeout(()=>message(""),2100);
  }
  function aim(value){
    aiming=value;
    toggle.textContent=value?"取消移掛":"點牆移掛";
    toggle.setAttribute("aria-pressed",String(value));
    host.classList.toggle("wall-aiming",value);
    message(value?"拖空牆轉身，點一下要掛的位置":"",false,value);
  }
  toggle.onclick=()=>aim(!aiming);
  aim(false);
  function outside(e,rect){
    return e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom;
  }
  function hit(event){
    if(outside(event,canvas.getBoundingClientRect()))return null;
    const ray=cast(event),h=wallHit(ray,walls);
    if(!h || (obstruction && obstruction(h.t)))return null;
    return h;
  }
  function begin(i,point3){
    const a=works[i],w=walls.find(w=>w.wall===a.wall && w.name===a.room);
    const c=Math.cos(w.yaw),s=Math.sin(w.yaw);
    const grab=point3 && {u:(point3.x-w.x)*c-(point3.z-w.z)*s,y:point3.y-(w.floor||0),
      out:(point3.x-w.x)*s+(point3.z-w.z)*c};
    active={...placement(works,a,walls,grab),grab,i,width:a.width};
    blocked="";
  }
  function draw(e){
    const h=hit(e);
    // Keep the exact point grabbed on the frame under the pointer, even in an oblique view.
    const p=h && active.grab && intersect(cast(e),h.w,active.grab.out);
    blocked=active.preview(p || h);
    if(blocked)active.restore();
    const other=h && h.w!==active.source;
    const reduced=works[active.i].width<active.width;
    message(blocked || (reduced?"放開等比縮小並移掛":other?"放開移到這面牆":""),!!blocked);
    redraw(active.group);
  }
  function stopEdge(){
    cancelAnimationFrame(edgeFrame);edge=0;
  }
  function turn(now){
    if(!edge || !active)return;
    if(now>lastTime){
      camera.rotation.y-=Math.min(45,now-lastTime)*.00125*edge;
      camera.updateMatrixWorld(true);lastTime=now;
      draw(point);
    }
    edgeFrame=requestAnimationFrame(turn);
  }
  function move(e){
    if(!active)return;
    point=e;
    const rect=canvas.getBoundingClientRect(),margin=Math.min(42,rect.width*.085);
    const side=outside(e,rect)?0:e.clientX<rect.left+margin?-1:e.clientX>rect.right-margin?1:0;
    if(side!==edge){
      stopEdge();
      if(side){
        edge=side;lastTime=performance.now()+270;
        edgeFrame=requestAnimationFrame(turn);
      }
    }
    draw(e);
  }
  function cancel(){
    stopEdge();
    if(active){active.restore();redraw(active.group);active=null;}
    aim(false);
  }
  function finish(e){
    if(!active)return;
    stopEdge();
    draw(e);
    const {group,i,source}=active;
    active=null;
    const a=works[i];
    if(blocked){
      select(selected());
      message(blocked+(aiming?"":"，已取消移動"),true,true);
      return;
    }
    const refocus=aiming || a.wall!==source.wall || a.room!==source.name;
    aim(false);
    select(i);
    commit(a,group,refocus);
  }
  return {begin,move,finish,cancel,
    get aiming(){return aiming && canMove();},
    tap(e){begin(selected());finish(e);}
  };
}
