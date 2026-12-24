import * as T from "../vendor/three.module.js";
import {mountCorner} from "../mount-render.js?v=estate119";
import {createLobby} from "../lobby.js?v=lighting121";
import {wallPoint,wallByName} from "../lobby-walls.js?v=lighting121";
import {corridor} from "../lobby-corridor.js?v=lighting121";
import {stairs} from "../lobby-stairs.js?v=lighting121";

// Use the actual lobby, including its furniture. All editing takes place in
// wall coordinates, so the same gesture also works on the curved returns.
export function gallery(host,works,onPick,onMove,unused,tools){
  let wall=wallByName.get(tools.room || works[0]?.room);
  if(!wall)throw Error("請選擇大廳牆面。");
  host.replaceChildren();
  const viewer=createLobby(host,[],()=>{},{startZone:"lobby",works,directoryState:"ready",editor,resolveSource:tools.resolveSource});
  return {...viewer.editView,dispose(){viewer.editView.cancelTransfer();viewer.dispose(true);},setPaused:viewer.setPaused};

  function editor({canvas,camera,artwork,listen,invalidate,interior,architecture}){
    canvas.setAttribute("aria-label",wall.name+"，拖空牆轉身，在位置面板拖作品調整掛位，雙指或滾輪縮放視角");
    canvas.removeAttribute("aria-keyshortcuts");
    const entries=artwork?.entries || [],ray=new T.Raycaster();
    const rulers=entries.length && tools.makeRulers(T,host,works,entries.map(e=>e.g),camera);
    const transfer=entries.length ? tools.wallTransfer({
      host,canvas,camera,works,cast:e=>cast(e).ray,refresh:sync,canMove:tools.canMove,
      selected:()=>selected,select(i){selected=i;wall=entries[i].w;rulers.select(i);invalidate();},
      commit:onMove,obstruction:occluded
    }) : null;
    // Ignore recessed trim at the target itself, but never hang through a partition.
    function occluded(distance){
      const hit=ray.intersectObject(architecture,true)[0];
      return hit && hit.distance<distance-.14;
    }
    function constrain(){
      const p=camera.position;
      // The glass corridor continues past the former north limit. An editor
      // can jump straight to a wall, so constrain the whole preview position
      // before applying the same pier and reveal clearances used for walking.
      const clamp=T.MathUtils.clamp;
      if(wall.floor){
        p.set(clamp(p.x,stairs.upperLeft+.22,stairs.upperRight-.22),
          clamp(p.y,wall.floor+.22,wall.floor+stairs.upperHead-.16),
          clamp(p.z,stairs.upperBack+.22,stairs.top-.22));
        const safe=interior.constrainLobbyStep(p.x,p.z,p.x,p.z);
        p.x=safe.x;p.z=safe.z;
        return;
      }
      if(wall.z<=corridor.vestibuleBack){
        p.set(clamp(p.x,stairs.foyerLeft+.22,stairs.foyerRight-.22),
          clamp(p.y,.22,corridor.farHead-.16),clamp(p.z,stairs.lowerWall+.22,corridor.vestibuleBack-.22));
        return;
      }
      const passage=wall.z<corridor.doorZ && wall.x>=corridor.doorLeft;
      if(passage){
        const far=p.z<corridor.secondTurn.z;
        const left=far?corridor.farLeft:corridor.doorLeft;
        const right=far?corridor.farRight:corridor.doorRight;
        p.x=clamp(p.x,left+.2,right-.2);
        p.z=clamp(p.z,corridor.vestibuleBack+.2,corridor.doorZ-.25);
        p.y=clamp(p.y,.22,(far?corridor.farHead:corridor.nearHead)-.16);
      }
      const safe=interior.constrainLobbyStep(p.x,p.z,p.x,p.z);
      if(passage)p.set(safe.x,p.y,safe.z);
      else p.set(clamp(safe.x,-5.48,5.48),clamp(p.y,.22,3.4),clamp(safe.z,corridor.wallNorth+.34,5.6));
    }
    const pointers=new Map();
    let selected=0,drag,pinch;
    // Turn around the viewer’s eye, independent of hanging coordinates.
    function look(e){
      const dx=e.clientX-drag.event.clientX,dy=e.clientY-drag.event.clientY;
      if(!drag.moved && Math.hypot(dx,dy)<4)return;
      const step=(e.pointerType==="touch" ? T.MathUtils.clamp(2.1/canvas.clientWidth,.003,.0065) : .0034)/Math.max(1,camera.zoom);
      camera.rotation.y-=dx*step;
      camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-dy*step*.9,-1.13,1.13);
      drag.event=e;drag.moved=true;
      project();
    }
    const toolsBar=document.createElement("div");
    toolsBar.className="lobby-angles";
    for(const [text,action] of [["看整牆",()=>frame()],["對準作品",()=>frame(true)],["側看",()=>frame(true,true)]]){
      if(!works.length && text!=="看整牆")continue;
      const b=document.createElement("button");
      b.type="button";b.textContent=text;listen(b,"click",action);toolsBar.append(b);
    }
    host.append(toolsBar);
    function project(){
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);invalidate();
    }
    function frame(close=false,side=false){
      transfer?.cancel();
      const a=close && works[selected], b=a && tools.envelope(tools.members(works,a));
      const x=b?(b.left+b.right)/2:0, y=b?(b.bottom+b.top)/2:wall.top/2;
      const size=b?Math.max(b.top-b.bottom,(b.right-b.left)/camera.aspect,.34):
        Math.max(wall.top,wall.width/camera.aspect);
      const distance=Math.min(wall.retreat,size*(side ? .65 : 1)+.24);
      const shift=side?Math.min(1.1,distance*.65)*(x>0?-1:1):0;
      camera.position.copy(wallPoint(wall,x+shift,y,distance));
      constrain();
      const point=wallPoint(wall,x,y,.10+(a?.z||0));
      camera.lookAt(point.x,point.y,point.z);
      camera.zoom=1;
      camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(size*.59/(distance-.12-(a?.z||0)))),38,114);
      project();
    }
    function focus(i){
      if(!entries[i])return;
      selected=i;wall=entries[i].w;rulers.select(i);frame();
    }
    function cast(e){
      const rect=canvas.getBoundingClientRect();
      ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
      return ray;
    }
    function onPlane(e,depth){
      const normal=new T.Vector3(Math.sin(wall.yaw),0,Math.cos(wall.yaw));
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,new T.Vector3().copy(wallPoint(wall,0,0,depth)));
      return cast(e).ray.intersectPlane(plane,new T.Vector3());
    }
    function zoom(point,factor,from=point){
      const before=onPlane(from,.1);
      camera.zoom=T.MathUtils.clamp(camera.zoom*factor,.75,9);
      project();
      const after=onPlane(point,.1);
      // A wall behind the viewer, or almost edge-on, is not a safe zoom anchor.
      if(before && after && before.distanceTo(camera.position)<wall.retreat*2){
        camera.position.add(before.sub(after));constrain();project();
      }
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
    function end(cancel=false,event){
      const d=drag;drag=null;
      if(!d)return;
      if(d.move && d.moved && !cancel){transfer.finish(event);return;}
      if(d.move){transfer.cancel();rulers.select(selected);invalidate();}
      if(cancel || d.moved)return;
      if(transfer?.aiming){transfer.tap(event);return;}
      if(d.a){
        selected=d.index;wall=entries[selected].w;rulers.select(selected);invalidate();onPick(d.a);
      }
    }
    listen(window,"blur",()=>{end(true);pointers.clear();pinch=null;});
    listen(window,"keydown",e=>{
      if(e.key==="Escape"){end(true);transfer?.cancel();}
    });
    listen(canvas,"pointerdown",e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,e);
      if(pointers.size>1){end(true);pinch=pair();return;}
      const hit=!transfer?.aiming && artwork && cast(e).intersectObjects(artwork.targets,false)[0];
      if(!hit || occluded(hit.distance)){drag={event:e};return;}
      const index=artwork.targets.indexOf(hit.object),a=entries[index].a;
      drag={a,index,event:e,move:tools.canMove()};
      if(drag.move){
        rulers.select(index);invalidate();transfer.begin(index,hit.point);
      }
    });
    listen(canvas,"pointermove",e=>{
      if(!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,e);
      if(pointers.size>1){
        const next=pair();zoom(next,next.distance/pinch.distance,pinch);pinch=next;return;
      }
      if(!drag)return;
      if(!drag.move){look(e);return;}
      if(!drag.moved && Math.hypot(e.clientX-drag.event.clientX,e.clientY-drag.event.clientY)<4)return;
      drag.moved=true;
      transfer.move(e);
    });
    for(const type of ["pointerup","pointercancel","lostpointercapture"])listen(canvas,type,e=>{
      if(!pointers.delete(e.pointerId))return;
      pinch=pointers.size>1?pair():null;
      end(type!=="pointerup",e);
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
      draw(){if(rulers)rulers.draw();},resize:()=>frame(),focus,wholeWall:()=>frame(),cancelTransfer:()=>transfer?.cancel(),
      updateLight:update,updateMount:(id,work)=>update(id,work,true),
      inspectMountEdge(id){
        const i=entries.findIndex(e=>e.a.id===id);
        if(i<0)return;
        selected=i;
        const {g,mount,w}=entries[i],spec=mount.userData.spec;
        wall=w;
        if(spec.isBoard){frame(true,true);return;}
        const {eye,at}=mountCorner(g,spec,camera.aspect);
        camera.position.copy(eye);constrain();
        camera.zoom=1;camera.fov=64;camera.lookAt(at);project();
      },
      updatePlacements(list){
        for(const work of list){
          const a=works.find(o=>o.id===work.id);
          if(a)for(const key of ["x","y","z","rotate","room","wall","groupId"])a[key]=work[key];
        }
        sync();
      }
    };
  }
}
