import * as T from "../vendor/three.module.js";
import {createLobby} from "../lobby.js?v=lobby93";
import {wallPoint,wallByName} from "../lobby-walls.js?v=lobby93";

// Use the actual lobby, including its furniture. All editing takes place in
// wall coordinates, so the same gesture also works on the curved returns.
export function gallery(host,works,onPick,onMove,unused,tools){
  const wall=wallByName.get(works[0]?.room || tools.room);
  if(!wall)throw Error("請選擇大廳牆面。");
  host.replaceChildren();
  const viewer=createLobby(host,[],()=>{},{startZone:"lobby",works,directoryState:"ready",editor});
  return {...viewer.editView,dispose:()=>viewer.dispose(true),setPaused:viewer.setPaused};

  function editor({canvas,camera,artwork,listen,invalidate}){
    canvas.setAttribute("aria-label",wall.name+"，拖曳作品調整掛位，雙指或滾輪縮放");
    canvas.removeAttribute("aria-keyshortcuts");
    const entries=artwork?.entries || [],ray=new T.Raycaster();
    const rulers=entries.length && tools.makeRulers(T,host,works,entries.map(e=>e.g),camera);
    const right=new T.Vector3(Math.cos(wall.yaw),0,-Math.sin(wall.yaw));
    const normal=new T.Vector3(Math.sin(wall.yaw),0,Math.cos(wall.yaw));
    const pointers=new Map();
    let selected=0,drag,pinch;
    const toolsBar=document.createElement("div");
    toolsBar.className="lobby-angles";
    for(const [text,action] of [["看整牆",()=>frame()],["正面",()=>frame(true)],["側看",()=>frame(true,true)]]){
      if(!works.length && text!=="看整牆")continue;
      const b=document.createElement("button");
      b.type="button";b.textContent=text;listen(b,"click",action);toolsBar.append(b);
    }
    host.append(toolsBar);
    function project(){
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);invalidate();
    }
    function frame(close=false,side=false){
      const a=close && works[selected], b=a && tools.bounds(a);
      const x=b?(b.left+b.right)/2:0, y=b?(b.bottom+b.top)/2:wall.top/2;
      const size=b?Math.max(b.top-b.bottom,(b.right-b.left)/camera.aspect,.34):
        Math.max(wall.top,wall.width/camera.aspect);
      const distance=Math.min(wall.retreat,size*(side ? .65 : 1)+.24);
      const shift=side?Math.min(1.1,distance*.65)*(x>0?-1:1):0;
      camera.position.copy(wallPoint(wall,x+shift,y,distance));
      const point=wallPoint(wall,x,y,.10+(a?.z||0));
      camera.lookAt(point.x,point.y,point.z);
      camera.zoom=1;
      camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(size*.59/(distance-.12-(a?.z||0)))),38,114);
      project();
    }
    function focus(i){
      if(!entries[i])return;
      selected=i;rulers.select(i);frame();
    }
    function cast(e){
      const rect=canvas.getBoundingClientRect();
      ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
      return ray;
    }
    function onPlane(e,depth){
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,new T.Vector3().copy(wallPoint(wall,0,0,depth)));
      return cast(e).ray.intersectPlane(plane,new T.Vector3());
    }
    function zoom(point,factor,from=point){
      const before=onPlane(from,.1);
      camera.zoom=T.MathUtils.clamp(camera.zoom*factor,.75,9);
      project();
      const after=onPlane(point,.1);
      if(before && after){camera.position.add(before.sub(after));project();}
    }
    listen(canvas,"wheel",e=>{
      e.preventDefault();
      zoom(e,Math.exp(-e.deltaY*(e.deltaMode ? .032 : .0016)));
    });
    function pair(){
      const [a,b]=pointers.values();
      return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,
        distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
    }
    function sync(){
      if(!artwork)return;
      artwork.sync();rulers.dirty();invalidate();
    }
    function end(cancel=false){
      const d=drag; drag=null;
      if(!d)return;
      if(cancel){d.move?.(0,0);sync();return;}
      if(d.moved)onMove(d.a,d.members);
      else onPick(d.a);
    }
    listen(canvas,"pointerdown",e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,e);
      if(pointers.size>1){end(true);pinch=pair();return;}
      if(!artwork)return;
      const hit=cast(e).intersectObjects(artwork.targets,false)[0];
      if(!hit)return;
      selected=artwork.targets.indexOf(hit.object);
      const {a,mount}=entries[selected],depth=.07+(a.z||0)+mount.userData.spec.frontZ;
      const members=tools.members(works,a);
      rulers.select(selected);invalidate();
      drag={a,members,depth,start:onPlane(e,depth),event:e,
        move:tools.canMove()?tools.movement(members,wall.width/2,wall.top,wall.bottom):null};
    });
    listen(canvas,"pointermove",e=>{
      if(!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,e);
      if(pointers.size>1){
        const next=pair();zoom(next,next.distance/pinch.distance,pinch);pinch=next;return;
      }
      if(!drag?.move || !drag.start)return;
      if(!drag.moved && Math.hypot(e.clientX-drag.event.clientX,e.clientY-drag.event.clientY)<3)return;
      const p=onPlane(e,drag.depth);
      if(!p)return;
      const delta=p.sub(drag.start);
      drag.moved=true;
      drag.move(delta.dot(right),delta.y);sync();
    });
    for(const type of ["pointerup","pointercancel","lostpointercapture"])listen(canvas,type,e=>{
      if(!pointers.delete(e.pointerId))return;
      pinch=pointers.size>1?pair():null;
      end(type!=="pointerup");
    });
    function update(id,work,rebuild=false){
      const e=entries.find(item=>item.a.id===id);
      if(!e)return;
      const {src,tiles}=e.a;
      Object.assign(e.a,work,{src,tiles});
      if(rebuild)artwork.makeMount(e);
      sync();
    }
    return {
      draw(){if(rulers)rulers.draw();},resize:()=>frame(),focus,
      updateLight:update,updateMount:(id,work)=>update(id,work,true),
      inspectMountEdge(id){selected=works.findIndex(a=>a.id===id);frame(true,true);},
      updatePlacements(list){
        for(const work of list){
          const a=works.find(o=>o.id===work.id);
          if(a)for(const key of ["x","y","z","rotate"])a[key]=work[key];
        }
        sync();
      }
    };
  }
}
