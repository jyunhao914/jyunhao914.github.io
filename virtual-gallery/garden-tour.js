import {mountainFloor,mountainHeight} from "./mountain-land.js?v=zen179";
import {manorPlaces,manorStops} from "./manor-plan.js?v=estate174";
import {manorGuide} from "./manor-guide.js?v=estate174";
import {landingAt} from "./garden-landing.js?v=hall180";
import {gardenMarkers} from "./garden-markers.js?v=estate174";
import {aerialViews,gardenStops,inReserve,lookout,mountainViews,gateViews,walkingViews} from "./garden-stops.js?v=zen179";
// The ground camera follows the centreline of the perimeter promenade.
// Air and ground tours are deliberately separate from the gallery's walking rig.
export function gardenTour(T,{host,canvas,camera,front,grounds,listen,invalidate,reset,locked,reduced,call,blocked,land,enterPark,onFoot,onView,leaveRidge,visitLobby,play,tapPath,sensitivity,resumeLook}){
  const {clamp,lerp,degToRad}=T.MathUtils;
  const ui=document.createElement("div");
  ui.className="garden-navigation";
  const glyphs={
    pins:"M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    down:"M12 3v13m-5-5 5 5 5-5M4 20h16",
    back:"M9 4 3 10l6 6M4 10h11a6 6 0 0 1 0 12h-4",
    basket:"M3 10h18l-2 10H5L3 10zm4 0 4-6m6 6-4-6M9 14v2m6-2v2",
    ring:"M20 7a9 6 0 1 0 1 8M20 3v5h-5M12 9v6M9 12h6",
    air:"M2 10l10-6 10 6-10 6zM3 15l9 5 9-5",
    prev:"m15 6-6 6 6 6",next:"m9 6 6 6-6 6",
    play:"m7 5 12 7-12 7z",pause:"M8 5v14M16 5v14",
    near:"M5 12h14M12 5v14",far:"M5 12h14",exit:"M5 5l14 14M19 5 5 19"
  };
  const svg=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>';
  const button=(id,label,text="")=>'<button type="button" data-garden="'+id+'" title="'+label+'" aria-label="'+label+'">'+svg(id)+text+'</button>';
  ui.innerHTML='<div class="garden-modes" role="group" aria-label="園區視角">'+
    button("air","鳥瞰園區","鳥瞰")+button("ring","環館導覽","環館")+button("pins","顯示地標","地標")+'</div>'+
    '<section class="garden-actions"><div class="garden-transport" role="group" aria-label="環景控制" hidden>'+
    button("prev","上一個視角")+button("pause","暫停環繞")+button("next","下一個視角")+
    button("far","拉遠")+button("near","拉近")+button("exit","結束導覽","返回")+'</div></section>';
  // Orbit the same landmarks used by the walking path, in garden coordinates.
  const views=[...aerialViews];
  const focus=document.createElement("select");
  focus.setAttribute("aria-label","鳥瞰位置");
  focus.className="garden-focus";focus.hidden=true;
  // The two native pickers share a camera but have separate options.
  // Keep the selected camera independent of each optgroup's DOM order.
  let activeIndex=0;
  const groups=[];
  function group(label){
    const g=document.createElement("optgroup");
    g.label=label;groups.push(g);return g;
  }
  function option(parent,id,label){
    const item=new Option(label);
    item.dataset.view=id;parent.append(item);
  }
  const aerial=group("鳥瞰視角");
  for(const view of views)if(!inReserve(view.id))option(aerial,view.id,view.label);
  let area=group("園區景點");
  for(const [id,{label}] of gateViews)option(area,id,label);
  for(const [id,label,eye,look] of gardenStops){
    // Orbit the bird's breast, wherever the host tree was planted.
    const perch=id==="scops" && grounds.root.getObjectByName("領角鴞");
    const target=perch?[perch.position.x,perch.position.y+.174,perch.position.z]:look;
    const [x,y,z]=target,v=new T.Vector3(...eye).sub(new T.Vector3(...target));
    const range=v.length();
    const tabby=id==="tabby"||id==="silver";
    const name=({tabby:"garden-tabby-ginger",silver:"garden-tabby-silver",eagle:"garden-eagle",butterfly:"butterfly",dragonfly:"dragonfly"})[id];
    const subject=name && grounds.root.getObjectByName(name);
    views.push({id,label,eye,target,subject,tabby,x,y,z,radius:range,pitch:Math.asin(v.y/range),angle:Math.atan2(v.x,v.z)});
    if(id==="tabby")area=group("生態觀察");
    option(area,id,label);
  }
  const crops=grounds.root.getObjectByName("garden-orchard").children;
  let cropIndex=0;
  function showCrop(view,delta){
    cropIndex=delta?(cropIndex+delta+crops.length)%crops.length:0;
    // Go down the west row and return along the east row.
    const k=cropIndex<5?cropIndex:14-cropIndex;
    const {position:{x,z},userData}=crops[k];
    const y=[1.53,1.83,1.58,.46,2.68,.98,.42,1.62,1.54,.68][k];
    view.eye=[69,1.57,z+2.28];view.target=[x,y,z];
    const v=new T.Vector3(...view.eye).sub(new T.Vector3(...view.target));
    Object.assign(view,{x,y,z,radius:v.length(),pitch:Math.asin(v.y/v.length()),angle:Math.atan2(v.x,v.z)});
    angle=view.angle;pitch=view.pitch;zoom=1;
    go.textContent=userData.label+"　·　從這裡散步";
  }
  const reserve=grounds.prehistoric;
  const manorOptions=group("晴嵐山莊");
  for(const {id,label} of manorStops)option(manorOptions,id,label);
  const mountainOptions=group("後山");
  for(const [id,{label}] of mountainViews)option(mountainOptions,id,label);
  option(group("獨立展區"),"ridge","恐龍區");
  const parkGroups=groups.splice(0);
  const panorama=group("恐龍區");
  const ridgeView=views.find(view=>view.id==="ridge");
  option(panorama,ridgeView.id,ridgeView.label);
  const species=group("史前山林");
  // Members of a species share a menu entry. A direct tap follows the one hit.
  for(const animal of reserve.animals){
    if(views.some(view=>view.id===animal.id))continue;
    views.push({id:animal.id,label:animal.label,animal,angle:animal.angle,pitch:animal.pitch});
    option(species,animal.id,animal.label);
  }
  function syncPicker(view){
    const dinosaur=inReserve(view.id);
    const options=dinosaur?groups:parkGroups;
    if(focus.firstChild!==options[0]){
      focus.replaceChildren(...options);
      focus.setAttribute("aria-label",dinosaur?"恐龍區觀察位置":"鳥瞰位置");
    }
    focus.value=view.label;
  }
  ui.querySelector(".garden-modes").prepend(focus);
  const go=document.createElement("button");
  go.type="button";go.className="garden-go";go.hidden=true;ui.querySelector(".garden-actions").append(go);
  const sports=document.createElement("button");
  sports.type="button";sports.className="garden-sports";sports.textContent="運動中心";
  ui.querySelector(".garden-modes").append(sports);
  const mountainBar=document.createElement("div");
  mountainBar.className="mountain-bar";mountainBar.hidden=true;
  mountainBar.setAttribute("role","group");mountainBar.setAttribute("aria-label","後山景點");
  ui.append(mountainBar);
  const names={gate:"回大門",street:"看車流",boulevard:"大門鳥瞰",enter:"走進園區",summit:"俯瞰園區",cloudsea:"雲海群峰",highway:"山谷公路",falls:"看瀑布",creek:"溪畔",trail:"下山",top:"登頂"};
  const sections={entry:["enter","street","boulevard"],street:["gate","boulevard"],top:["summit","cloudsea","highway","falls"],path:["top","falls","creek","trail"],start:["top","falls","creek"]};
  const estateGuide=manorGuide(ui,grounds.estate,listen,id=>{
    if(locked())return;
    if(typeof id==="object")return arrive(id);
    if(id==="estate"){start("air",id);onView?.(id);}
    else arrive(walkingViews.get(id));
  });
  let section;
  function setNearbyStops(x,z,walking){
    const estate=estateGuide.update(x,z,camera.position.y,walking,mode==="air"&&views[activeIndex].id==="estate");
    if(estate){
      section="estate";mountainBar.hidden=true;sports.hidden=true;return;
    }
    const next=!walking?"":z>=25.5?
      (Math.abs(x+2.37)<5.9 && (z<33 || Math.cos(camera.rotation.y)>0)?"entry":"street"):x< -77 && z>=-85.3 && z< -74?"top":
      x< -20 && z< -45 && mountainFloor(x,z)>.25?"path":
      x<=-16 && x>=-23 && Math.abs(z+46.7)<2.4?"start":"";
    if(section===next)return;
    section=next;
    mountainBar.hidden=!next;
    mountainBar.setAttribute("aria-label",z>=25.5?"園區入口":"後山景點");
    sports.hidden=!!mode || !!next;
    mountainBar.replaceChildren(...(sections[next]??[]).map(key=>{
      const b=document.createElement("button");
      b.type="button";b.dataset.mountain=key==="top"?"summit":key;b.textContent=names[key];
      return b;
    }));
  }
  listen(mountainBar,"click",e=>{
    const id=e.target.closest("[data-mountain]")?.dataset.mountain;
    if(locked()||!id)return;
    if(id==="enter"){if(enterPark())onFoot?.();return;}
    if(id==="boulevard"){start("air",id);onView?.(id);return;}
    arrive(walkingViews.get(id));
  });
  let atLookout=false;
  function setLookout(value){
    if(atLookout===value)return;
    atLookout=value;
    sports.textContent=value?"進入恐龍區":"運動中心";
  }
  function enterReserve(){
    if(locked()||mode)return false;
    start("air","ridge");
    onView?.("ridge");
    return true;
  }
  listen(sports,"click",()=>{
    if(locked())return;
    if(atLookout)enterReserve();else play();
  });
  // During observation the camera is not a pedestrian. Transfer back to
  // eye height only on a clear path to the cat's current position.
  const follow=new T.Vector3();
  function joinCat(view){
    const pet=view.subject.getWorldPosition(new T.Vector3());
    const distance=1.63,base=Math.atan2(camera.position.x-pet.x,camera.position.z-pet.z);
    for(let i=0;i<16;i++){
      const a=base+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/8;
      const dx=distance*Math.sin(a),dz=distance*Math.cos(a);
      let k=1;
      for(;k<=12;k++){
        if(!grounds.canWalk(pet.x+dx*k/12,pet.z+dz*k/12,.16))break;
      }
      if(k<=12)continue;
      const z=pet.z-grounds.root.position.z;
      stop(false);
      land({eye:[pet.x+dx,1.6,z+dz],target:[pet.x,pet.y+.21,z]});
      onFoot?.();dissolve();return;
    }
    message("附近沒有落腳處，等牠走到步道再試");
  }
  // Walking input takes over from ground-level views without first
  // restoring the aerial tour's origin. Keep the actual orbit bearing.
  function walkable(){
    if(mode==="ring")return true;
    const view=views[activeIndex];
    return mode==="air" && !!view.eye && view.id!=="eagle";
  }
  function walk(){
    if(!mode)return true;
    if(!walkable() || locked())return false;
    if(mode==="ring"){stop(false);return true;}
    const view=views[activeIndex];
    if(!land(view,true))return false;
    if(touches.size===1){
      const [[id,p]]=touches;
      if(!p.pinched)resumeLook(id,p.x,p.y);
    }
    stop(false,false);onFoot?.();
    return true;
  }
  const frontPath={eye:[-.65,1.6,13.2],target:[0,2.45,0]};
  const stepOut=id=>views.find(v=>v.id===id);
  const footStops={estate:manorPlaces.get("manor"),boulevard:gateViews.get("gate"),arrival:frontPath,campus:frontPath,forecourt:frontPath,highlands:frontPath,
    roof:stepOut("courtyard"),stream:{eye:[18,1.6,-24],target:[19.1,1.3,-28]},pavilions:stepOut("sports"),
    mountain:mountainViews.get("summit"),ridge:lookout};
  function arrive(site){
    if(locked())return;
    if(!site){message("請點選園區內的步道或地標");return;}
    if(site.destination==="sports"){setAuto(false);play();return;}
    stop(false,false);
    if(site.destination==="lobby")visitLobby();
    else {land(site);onFoot?.(site===lookout?"lookout":walkingViews.has(site.id)?site.id:undefined);}
    dissolve();
  }
  function descend(){
    const view=views[activeIndex];
    if(!mode || locked())return;
    // After circling the building, step out on the side currently in view.
    if(["arrival","campus","highlands"].includes(view.id)){
      if(Math.cos(angle)<-.72)return arrive(footStops.roof);
      if(Math.abs(Math.sin(angle))>.76){
        const side=Math.sign(Math.sin(angle));
        const z=view.id==="arrival"?5:-18;
        return arrive({eye:[side*18,1.6,z],target:[0,2,z-4]});
      }
    }
    if(footStops[view.id])return arrive(footStops[view.id]);
    if(!view.eye || view.id==="eagle")return;
    if(view.id==="sports"){play();return;}
    if(view.tabby)return joinCat(view);
    walk();
  }
  listen(go,"click",descend);
  const hint=document.createElement("output");
  hint.className="ridge-hint";hint.hidden=true;ui.append(hint);
  let hintTimer;
  function message(text){
    clearTimeout(hintTimer);
    hint.textContent=text;
    hint.hidden=!text;
    if(text)hintTimer=setTimeout(()=>{hint.hidden=true;},3600);
  }
  host.append(ui);
  const key=name=>ui.querySelector('[data-garden="'+name+'"]');
  key("pins").hidden=true;
  const transport=ui.querySelector(".garden-transport");
  function visitPlace(id){
    if(id==="lobby" || id==="sports")return arrive({destination:id});
    if(walkingViews.has(id))return arrive(walkingViews.get(id));
    if(id==="ridge" || id==="estate")return choose(id);
    const site=footStops[id]??stepOut(id);
    if(site?.eye)arrive(site);
  }
  const pins=gardenMarkers(T,ui,camera,front,listen,visitPlace);
  const points=[[0,17.5],[9,17.5],[15,17.5],[17.2,16.7],[18,14.5],[18,8],[18,-2],[18,-15],
    [18,-27],[18,-40],[18,-49],[18,-52],[17.2,-54.2],[15,-55],[8,-55],[0,-55],[-9,-55],
    [-15,-55],[-17.2,-54.2],[-18,-52],[-18,-45],[-18,-33],[-18,-22],[-18,-10],[-18,0],
    [-18,9],[-18,14.5],[-17.2,16.7],[-15,17.5],[-8,17.5]];
  const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z+front)),true);
  path.arcLengthDivisions=500;
  const length=path.getLength(),stops=[.69,4,7.35,8,10,15,20,21.45,24,29.2].map(i=>i/points.length);
  const aim=new T.Vector3(),pos=new T.Vector3(),look=new T.Vector3();
  const origin={pos:new T.Vector3(),rot:new T.Quaternion()};
  const touches=new Map();
  let mode="",auto=false,angle=0,pitch=0,zoom=1,dist=0,pinch=0,overlook=null;
  let markers=true,lastOverlook,firstFlight=false;
  const flightKeys=new Set();
  const flightDirections={
    ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1],
    KeyA:[1,0],KeyD:[-1,0],KeyW:[0,1],KeyS:[0,-1]
  };
  function release(code){
    if(code)flightKeys.delete(code);
    else flightKeys.clear();
  }
  const overview=()=>mode==="air" && Boolean(footStops[views[activeIndex]?.id]);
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
    const high=overview();
    host.toggleAttribute("data-overview",high);
    const view=views[activeIndex];
    const dinosaur=air && inReserve(view.id);
    if(!dinosaur && host.hasAttribute("data-reserve"))leaveRidge?.();
    if(dinosaur)host.dataset.reserve=view.id;
    else delete host.dataset.reserve;
    if(air)syncPicker(view);
    const campus=air && view.id==="campus";
    const label=dinosaur?"回園區":air?(campus?"前庭":"全園"):"鳥瞰";
    key("air").lastChild.textContent=label;
    key("air").title=dinosaur?"回園區":air?(campus?"回到前庭上空":"鳥瞰全園"):"鳥瞰園區";
    key("air").setAttribute("aria-label",key("air").title);
    key("pins").hidden=!high || ["ridge","roof"].includes(views[activeIndex].id);
    key("pins").setAttribute("aria-pressed",String(markers));
    key("pins").title=markers?"隱藏地標":"顯示地標";
    key("pins").setAttribute("aria-label",key("pins").title);
    if(!high||!markers)pins.hide();
    key("ring").hidden=air;
    key("prev").title=air?"向左環繞":"上一站";
    key("next").title=air?"向右環繞":"下一站";
    for(const k of ["prev","next"])key(k).setAttribute("aria-label",key(k).title);
    key("ring").setAttribute("aria-pressed",String(mode==="ring"));
    key("near").hidden=key("far").hidden=!air;
    sports.hidden=!!mode || !!section;
    go.hidden=!high && (!air || !views[activeIndex].eye || views[activeIndex].id==="eagle");
    if(high)go.innerHTML=svg("down")+(dinosaur?"到北側觀景台":view.id==="estate"?"漫步莊園":view.id==="boulevard"?"到園區大門":view.id==="mountain"?"登上觀景台":"落地步行");
    host.toggleAttribute("data-walkable",walkable());
    focus.hidden=!air;transport.hidden=!mode;
    key("exit").hidden=firstFlight && high;
    const back=air?"回原位":"結束環館";
    key("exit").title=back;key("exit").setAttribute("aria-label",back);
    key("exit").innerHTML=svg(air?"back":"exit")+back;
    canvas.focus({preventScroll:true});invalidate();
  }
  function place(dt=0){
    if(mode==="air"){
      const view=overlook??views[activeIndex];
      if(flightKeys.size && dt){
        if(locked())flightKeys.clear();
        for(const code of flightKeys){
          const [x,y]=flightDirections[code];
          adjust(x*dt*.8,y*dt*.55);
        }
      }
      if(auto)angle+=dt*(view.radius ? .095 : .115);
      // Fit the oblique rectangular footprint inside both axes, including
      // the near corners. A portrait screen needs a longer diagonal view.
      const aspect=camera.aspect;
      const animal=view.animal;
      // Widen the portrait lens before backing up. Pulling past the south
      // gate puts its roof between the eye and the landing path.
      const lens=view.id==="arrival"?clamp(57/aspect**.44,45,75):view.tabby?clamp(42/aspect**.36,31,59):view.subject?clamp(39/aspect**.43,30,55):view.eye?clamp(58/aspect**.37,48,75):animal?clamp(54/aspect**.7,40,93):clamp(55/aspect**.44,43,67);
      if(camera.fov!==lens){camera.fov=lens;camera.updateProjectionMatrix();}
      // From a façade stop, sweep across the court without sending the
      // orbit through the wall. Keep the eye outside the overhanging eave.
      const court=view.id==="courtyard",west=view.id==="westcourt";
      const deer=view.id==="deer";
      // Keep the visitor on the open side of the tree trunk.
      const orbit=view.id==="scops" ? view.angle+.87*Math.sin((angle-view.angle)*1.15)
        : court||west ? view.angle+(court?.89:.62)*Math.sin((angle-view.angle)*1.18)
        : deer ? angle-.72*(1-T.MathUtils.smoothstep(aspect,.48,.92))
        : animal?.flying?angle+animal.root.rotation.y:angle;
      const sin=Math.sin(orbit),cos=Math.cos(orbit),tan=Math.tan(degToRad(lens/2));
      // A constant orbital radius prevents the building pulsing larger and
      // smaller as its diagonal changes. Keep above the tallest canopy.
      // Allow room for the tail and forward motion in portrait as well.
      // Check both axes against the full spread through a bank, including
      // the outer primary on the camera side of a turn.
      const entry=view.id==="arrival";
      // A group needs horizontal breathing room even with a tall screen.
      // Keep the observer's actual landing point on the dry side of the pond.
      const groupWidth=deer?7.46:view.id==="doves"?6.19:0;
      const stopRadius=groupWidth ? Math.max(view.radius*(deer?1:1.1),Math.min(11.2,groupWidth/(2*tan*aspect))) : view.radius;
      // Keep portrait visitors above the street instead of pulling the
      // camera over the bookshop roof, which hides the nearer lanes.
      const framing=view.id==="estate"?view.radius*clamp(.71/aspect,1,1.34):view.id==="boulevard"?view.radius:view.id==="mountain"?view.radius*clamp(.53/aspect,1,1.24):entry ? view.radius*clamp(.92/aspect,1,1.082) : view.id==="eagle"?Math.max(1.35,1.44/aspect)/tan:
        view.tabby?Math.max(.41,.65/aspect)/tan:view.subject ? view.radius*(view.id==="dragonfly"?.31:.46) : view.eye ? stopRadius : animal ? Math.max(animal.length/(1.35*aspect), (animal.height||3)/1.06)/tan :
        view.radius ? view.radius*clamp(1/aspect,1,1.53) :
        Math.max(33/aspect,23+9*Math.sin(pitch))/tan+11;
      // The front approach is open. Gain height smoothly before an orbit
      // would cross the trees or the roof at either side of the forecourt.
      const minDistance=entry?15:view.tabby?Math.max(.70,.62*framing):view.subject?view.radius*.24:view.eye?view.radius*.52:animal?animal.length*.65:Math.max(view.radius?13:32,(13-view.y)/Math.sin(pitch));
      const radius=clamp(framing*zoom,view.id==="mountain"?41:minDistance,176);
      if(animal){
        animal.root.getWorldPosition(aim);
        if(!animal.flying){
          aim.y+=animal.height*.52;
          if(animal.id!=="brachiosaurus")aim.x-=Math.cos(animal.turn)*animal.length*.07;
        }
      }else if(view.subject){
        view.subject.getWorldPosition(aim);
        if(view.tabby){
          aim.y+=.235;
          follow.lerp(aim,dt>0?1-Math.exp(-12*dt):1);
          aim.copy(follow);
        }
        if(view.id==="eagle"){
          if(aim.y<2)aim.set(15,18,front+17);
          else aim.y+=.35;
        }
      }else aim.set(view.x,view.y,front+view.z);
      camera.position.set(sin*Math.cos(pitch),Math.sin(pitch),cos*Math.cos(pitch)).multiplyScalar(radius).add(aim);
      if(deer){
        // As the orbit nears the cypress line, turn the extra distance
        // into elevation above the pasture, keeping the subject's scale.
        const reach=camera.position.z-aim.z;
        if(reach>4.66){
          const clear=4.66+.97*Math.tanh((reach-4.66)/.97);
          camera.position.z=aim.z+clear;
          const rise=Math.sqrt((camera.position.y-aim.y)**2+reach*reach-clear*clear);
          const lift=T.MathUtils.smoothstep(reach,4.66,5.4);
          camera.position.y=lerp(camera.position.y,aim.y+rise,lift);
        }
      }
      if(overview()){
        const x=camera.position.x,z=camera.position.z-front;
        if(view.id==="estate")camera.position.y=Math.max(camera.position.y,14.5);
        if(z>56)camera.position.y=Math.max(camera.position.y,12);
        if(z>26 && z<35 && Math.abs(x)<12)camera.position.y=Math.max(camera.position.y,6.5);
        const floor=mountainFloor(x,z,-2.5);
        camera.position.y=Math.max(camera.position.y,mountainHeight(x,z)+6,(floor??-10)+3);
      }
      if(entry){
        const shelter=T.MathUtils.smoothstep(1-cos,.012,.19);
        camera.position.y=Math.max(camera.position.y,6.8+8.5*shelter);
      }
      if(court||west){
        if(court)camera.position.z=Math.min(front-50.65,camera.position.z);
        else camera.position.x=Math.min(-14.37,camera.position.x);
        camera.position.y=Math.max(.94,camera.position.y);
      }else if(view.tabby){
        // The cedar balustrades flank the footbridge. Roll the orbit up
        // inside them without jumping closer when the cat nears a rail.
        const deckZ=grounds.root.position.z-27;
        if(Math.abs(aim.z-deckZ)<3.64 && Math.abs(aim.x-18)<1.08){
          const x=camera.position.x-18;
          if(Math.abs(x)>.8){
            const limit=18+Math.sign(x)*(.8+.24*Math.tanh((Math.abs(x)-.8)/.24));
            const excess=(camera.position.x-aim.x)**2-(limit-aim.x)**2;
            camera.position.x=limit;
            camera.position.y=aim.y+Math.sqrt(Math.max(0,(camera.position.y-aim.y)**2+excess));
          }
        }
        const ground=grounds.heightAt(camera.position.x,camera.position.z);
        camera.position.y=Math.max(ground+.27,camera.position.y);
      }else if(view.eye)camera.position.y=Math.max(.26,camera.position.y);
      camera.lookAt(aim);
      if(overview() && markers)pins.update(view.id,auto||touches.size>0);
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
      if(local>9){
        const frontWeight=T.MathUtils.smoothstep(local,9,17.2);
        const gate=1-T.MathUtils.smoothstep(Math.abs(Math.abs(pos.x)-6.4),1,6.25);
        aim.lerp(pos.x>0?look.set(5,1,front+9):look.set(-7.3,.85,front+8),frontWeight*gate);
      }
      // Settle the sight line on the brook, then the two sculpture courts.
      if(pos.x>14){
        const pond=1-T.MathUtils.smoothstep(Math.abs(local+27),.4,8);
        aim.lerp(look.set(19.7,1,front-26.4),1-T.MathUtils.smoothstep(Math.abs(local+19),.8,6.7));
        aim.lerp(look.set(11.5,.54,front-27.4),pond);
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
  function stop(fade=true,restore=true){
    if(!mode)return;
    if(overview() && !inReserve(views[activeIndex].id))lastOverlook={id:views[activeIndex].id,angle,pitch,zoom,overlook};
    if(mode==="air" && restore){
      camera.position.copy(origin.pos);camera.quaternion.copy(origin.rot);
      if(fade)dissolve();
    }
    touches.clear();flightKeys.clear();mode="";auto=false;canvas.style.cursor="grab";
    message("");sync();
  }
  function start(next,preset){
    if(locked())return;
    if(mode===next){stop();return;}
    if(mode)stop(false);
    reset();
    firstFlight=preset==="arrival";
    mode=next;
    origin.pos.copy(camera.position);origin.rot.copy(camera.quaternion);
    if(mode==="air"){
      activeIndex=preset?Math.max(0,views.findIndex(view=>view.id===preset)):0;
      selectView();
      if(!preset && lastOverlook){
        activeIndex=views.findIndex(v=>v.id===lastOverlook.id);
        selectView();
        ({angle,pitch,zoom,overlook}=lastOverlook);
      }
      // A shared sightline over the pavilion. Selecting the fountain
      // in the menu still opens the original closer view of the water.
      if(preset==="forecourt"){
        overlook={...views[activeIndex],y:6.5,radius:37};
        angle=-.12;pitch=.25;
      }
    }else{
      let nearest=Infinity;
      for(let i=0;i<120;i++){
        path.getPointAt(i/120,pos);
        const delta=pos.distanceToSquared(origin.pos);
        if(delta<nearest){dist=i/120;nearest=delta;}
      }
    }
    setAuto(next==="ring" && !reduced.matches);sync();place();
    if(preset!=="arrival")dissolve();
  }
  function adjust(dx,dy){
    if(auto)setAuto(false);
    const view=views[activeIndex];
    const low=view.eye ? -.32 : view.animal ? .08 : view.id==="arrival" ? .12 :
      overlook ? .25 : view.id==="highlands" ? .095 : .29;
    angle-=dx;pitch=clamp(pitch+dy,low,1.54);
    invalidate();
  }
  function magnify(scale){
    zoom=clamp(zoom*scale,.5,1.48);
    invalidate();
  }
  function jump(delta){
    if(mode==="air" && views[activeIndex].id==="orchard"){
      picked.hidden=true;setAuto(false);showCrop(views[activeIndex],delta);place();dissolve();invalidate();
    }else if(mode==="air")adjust(-delta*Math.PI/4,0);
    else {
      const t=path.getUtoTmapping(dist);
      const target=delta>0?stops.find(v=>v>t+.007)??stops[0]:stops.findLast(v=>v<t-.007)??stops.at(-1);
      const lengths=path.getLengths();
      dist=lengths[Math.round(target*(lengths.length-1))]/length;
      dissolve();invalidate();
    }
  }
  function choose(id){
    if(mode!=="air" || locked())return;
    flightKeys.clear();
    const index=views.findIndex(view=>view.id===id);
    if(index<0)return;
    const updateRoute=id==="estate"||views[activeIndex].id==="estate"||id==="boulevard"||views[activeIndex].id==="boulevard"||inReserve(views[activeIndex].id)||inReserve(id)||id==="mountain"||views[activeIndex].id==="mountain";
    activeIndex=index;
    if(updateRoute)onView?.(id);
    setAuto(false);selectView();sync();place();dissolve();
  }
  listen(focus,"change",()=>{
    if(mode!=="air" || locked())return;
    const id=focus.selectedOptions[0]?.dataset.view;
    if(walkingViews.has(id))return arrive(walkingViews.get(id));
    choose(id);
  });
  function selectView(){
    overlook=null;
    host.toggleAttribute("data-walkable",walkable());
    const view=views[activeIndex],portrait=!view.radius && !view.animal && camera.aspect<.8;
    go.hidden=!view.eye||view.id==="eagle";
    go.textContent=view.tabby?"走到貓咪身邊":view.id==="sports"?"進入運動中心":"從這裡散步";
    if(view.id==="orchard")showCrop(view,0);
    if((view.id==="ridge"||view.id==="highlands"||view.animal||view.eye) && auto)setAuto(false);
    message(["cherry","plum","gold"].includes(view.id)?"盛花景觀 · 切換季節可看當季樹景":
      view.id==="ridge"?"輕點動物，近看牠的反應":
      view.id==="eagle"&&!view.subject.visible?"鷹在白天出沒":"");
    angle=portrait ? .42 : view.angle;pitch=portrait ? .87 : view.pitch;zoom=1;
  }
  function observe(animal,pan=0){
    if(locked() || !animal)return;
    const index=views.findIndex(v=>v.id===animal.id);
    views[index].animal=animal;
    if(mode!=="air")start("air",animal.id);
    else if(activeIndex!==index){
      activeIndex=index;selectView();sync();place();dissolve();
    }
    if(auto)setAuto(false);
    onView?.(animal.id);
    reserve.react(animal);
    call(animal.voice,pan);
    message(animal.label);
    invalidate();
  }
  const {harvest}=grounds;
  const tray=document.createElement("aside");
  tray.className="harvest-tray";tray.hidden=true;
  tray.innerHTML=svg("basket")+'<b></b><span></span>';
  const total=tray.querySelector("b"),status=tray.querySelector("span");
  const picked=document.createElement("output");
  picked.className="harvest-picked";picked.hidden=true;
  ui.append(tray,picked);
  let dismiss,wake;
  const inOrchard=()=>mode==="air"?views[activeIndex].id==="orchard":!mode && camera.position.x<78 && harvest.nearby(camera);
  function refreshHarvest(){
    if(!inOrchard()){
      if(!tray.hidden)tray.hidden=picked.hidden=true;
      return;
    }
    if(tray.hidden)tray.hidden=false;
    if(total.textContent!==String(harvest.count)){
      total.textContent=harvest.count;total.setAttribute("aria-label","已採收 "+harvest.count);
    }
    const seconds=harvest.seconds;
    const text=seconds?harvest.last.label+" · "+seconds+" 秒後成熟":"點水果採摘";
    if(status.textContent!==text)status.textContent=text;
    if(seconds && reduced.matches && !wake)wake=setTimeout(()=>{wake=0;invalidate();},1000);
  }
  function gather(id){
    if(locked()||!id)return false;
    if(auto)setAuto(false);
    const result=harvest.collect(id,camera);
    refreshHarvest();invalidate();
    if(result){
      const {screen,label}=result;
      picked.textContent=label+" +1";picked.hidden=false;
      picked.style.left=clamp(50*(1+screen.x),17,83)+"%";
      picked.style.top=clamp(50*(1-screen.y),19,92)+"%";
      for(const a of picked.getAnimations())a.cancel();
      if(!reduced.matches){
        picked.animate([{opacity:0,translate:"0 10px"},{opacity:1,translate:"0 0",offset:.13},
          {opacity:1,translate:"0 -12px",offset:.72},{opacity:0,translate:"0 -25px"}],{duration:1250,fill:"forwards"});
      }
      clearTimeout(dismiss);dismiss=setTimeout(()=>{picked.hidden=true;},1250);
    }
    return true;
  }
  const entranceRay=new T.Raycaster();
  function subjectAt(e){
    const rect=canvas.getBoundingClientRect();
    const x=2*(e.clientX-rect.left)/rect.width-1,y=1-2*(e.clientY-rect.top)/rect.height;
    if(inOrchard()){
      const fruit=harvest.find(camera,{x,y},rect.height,e.pointerType!=="mouse");
      return fruit?{fruit}:null;
    }
    const view=views[activeIndex];
    if(view.tabby){
      entranceRay.setFromCamera({x,y},camera);
      const hit=grounds.wildlife.hits.find(o=>o.parent===view.subject);
      return hit && entranceRay.intersectObject(hit,false).length?{cat:view}:null;
    }
    if(view.id==="sports"){
      const ndc={x,y};
      entranceRay.setFromCamera(ndc,camera);
      const [hit]=entranceRay.intersectObjects(grounds.sports,false);
      return hit && !blocked(ndc,hit.distance)?{sports:true}:null;
    }
    return inReserve(view.id)?reserve.pick(camera,{x,y},rect.height,blocked):null;
  }
  function leaveTour(){stop();onFoot?.();}
  const actions={ring:()=>start("ring"),air:()=>mode==="air" ? choose(views[activeIndex].id==="campus"?"arrival":"campus") : start("air"),
    pins:()=>{markers=!markers;sync();},prev:()=>jump(-1),next:()=>jump(1),
    pause:()=>setAuto(!auto),near:()=>magnify(.82),far:()=>magnify(1/.82),exit:leaveTour};
  for(const [name,fn] of Object.entries(actions))listen(key(name),"click",()=>{if(!locked()){fn();canvas.focus({preventScroll:true});}});
  const separation=()=>{
    const [a,b]=touches.values();
    return a&&b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):0;
  };
  // A drag or pinch can begin over text. Capture on the same canvas so
  // crossing a label never turns an orbit into an accidental landing.
  function press(e,place){
    if(mode!=="air" || locked() || e.button!==0)return;
    if(place)e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    // Capture the subject at press time so a passing wing can still be tapped.
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:0,place,subject:place?null:subjectAt(e)});
    if(touches.size>1)for(const p of touches.values()){p.subject=null;p.pinched=true;}
    pinch=separation();canvas.style.cursor="grabbing";
  }
  listen(canvas,"pointerdown",e=>press(e));
  listen(ui,"pointerdown",e=>{
    const place=e.target.closest("[data-place]")?.dataset.place;
    if(place)press(e,place);
  });
  listen(canvas,"pointermove",e=>{
    const p=touches.get(e.pointerId);
    if(mode!=="air"||locked())return;
    if(!p){
      if(e.pointerType==="mouse" && !touches.size)canvas.style.cursor=(!overview()||views[activeIndex].id==="ridge") && subjectAt(e)?"pointer":"grab";
      return;
    }
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;p.travel+=Math.hypot(dx,dy);
    if(p.travel<6)return;
    p.subject=null;
    if(touches.size>1){const d=separation();if(pinch)magnify(pinch/d);pinch=d;}
    else {
      const rate=sensitivity();
      adjust(dx*Math.min(4.6/canvas.clientWidth,.006)*rate,dy*1.9/canvas.clientHeight*rate);
    }
  });
  for(const name of ["pointerup","lostpointercapture","pointercancel"])listen(canvas,name,e=>{
    const p=touches.get(e.pointerId);
    if(!touches.delete(e.pointerId)||touches.size)return;
    canvas.style.cursor="grab";
    invalidate();
    if(locked()||name!=="pointerup"||p.pinched||p.travel>=6||Math.hypot(e.clientX-p.x,e.clientY-p.y)>=6)return;
    if(p.place)return visitPlace(p.place);
    if(!p.subject && overview()){
      const rect=canvas.getBoundingClientRect();
      const ndc={x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height};
      return arrive(landingAt(T,camera,ndc,grounds,front));
    }
    if(!p.subject && walkable())return tapPath(e);
    if(p.subject){
      if(p.subject.cat)return joinCat(p.subject.cat);
      if(p.subject.sports){play();return;}
      if(p.subject.fruit){gather(p.subject.fruit);return;}
      const rect=canvas.getBoundingClientRect();
      observe(p.subject,clamp(2*(p.x-rect.left)/rect.width-1,-1,1));
    }
  });
  listen(canvas,"wheel",e=>{
    if(mode!=="air" || locked())return;
    e.preventDefault();magnify(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.036:.0014),-.3,.3)));
  });
  function keydown(e){
    if(e.code==="Enter" && inOrchard()){
      if(!e.repeat)gather(harvest.find(camera,{x:0,y:0},canvas.clientHeight,true));
      return true;
    }
    if(!mode)return false;
    if(e.code==="Escape"){leaveTour();return true;}
    if(e.code==="Space"){if(!e.repeat)setAuto(!auto);return true;}
    if(mode!=="air")return false;
    if(views[activeIndex].id==="orchard" && ["ArrowLeft","ArrowRight"].includes(e.code)){
      if(!e.repeat)jump(e.code==="ArrowLeft"?-1:1);
      return true;
    }
    if(e.code==="Enter" && overview()){
      if(!e.repeat)descend();
      return true;
    }
    if(e.code==="Enter" && views[activeIndex].id==="sports"){
      if(!e.repeat && !locked())play();
      return true;
    }
    if(e.code==="Enter" && views[activeIndex].animal){
      if(!e.repeat)observe(views[activeIndex].animal);
      return true;
    }
    const direction=flightDirections[e.code];
    if(direction){
      if(!e.repeat){
        flightKeys.add(e.code);
        adjust(direction[0]*.04,direction[1]*.03);
      }
      return true;
    }
    switch(e.code){
      case "PageUp":case "KeyE":case "Equal":magnify(.925);break;
      case "PageDown":case "KeyQ":case "Minus":magnify(1.08);break;
      default:return false;
    }
    return true;
  }
  return {start,stop,walk,walkable,place,setLookout,setNearbyStops,enterReserve,adjust,keydown,release,observe,gather,refreshHarvest,get air(){return mode==="air";},get active(){return Boolean(mode);},
    get focusId(){return mode==="air"?views[activeIndex]?.id??"":mode||null;},
    get onRidge(){const view=views[activeIndex];return mode==="air" && (view.id==="ridge"||!!view.animal);},
    get running(){return auto||flightKeys.size>0;},dispose(){clearTimeout(dismiss);clearTimeout(wake);clearTimeout(hintTimer);delete host.dataset.tour;host.removeAttribute("data-walkable");host.removeAttribute("data-overview");host.removeAttribute("data-reserve");ui.remove();}};
}
