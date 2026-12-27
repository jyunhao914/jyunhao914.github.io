// Anchors use metres relative to the entrance. Only project a handful of
// points, never raycast the full canopy for pointer motion.
const places=[
  ["lobby","進入大廳",0,2.65,.52],
  ["estate","晴嵐山莊",81,3,5],
  ["gate","園區大門",-2.37,4.34,31],
  ["street","門外街景",1.6,.5,38.2],
  ["sports","運動中心",-32,7,-7],
  ["glasshouse","室內花園",-35,6,-36],
  ["fountain","噴泉池畔",-7.26,1.32,9],
  ["karesansui","枯山水",6,.68,8.3],
  ["cherry","櫻花步道",28,3,6],
  ["stream","溪橋茶亭",19,2.2,-26],
  ["flowers","戶外花園",36,1,-24],
  ["orchard","果園",68,2,-8],
  ["courtyard","北側庭院",-3,1,-55],
  ["summit","後山觀景台",-83,56,-80],
  ["falls","瀑布",-70,22,-57],
  ["creek","溪流",-52,10,-58],
  ["ridge","恐龍區",0,14,-84],
  ["cypress","落羽松水池",39,1.5,-4.2],
  ["plum","梅花園",36,1.8,-33],
  ["gold","黃花風鈴木",32,3,-46]
];
const estate=[
  ["parlour","迎賓客廳",118,7.6,-38],["watercourt","水舞花園",118,1,-12],
  ["pool","映山泳池",145,1,-3],["putting","高爾夫果嶺",91,1,-6],
  ["onsen","松風湯屋",143,4.8,-22],["roses","玫瑰花廊",93,3.6,6]
];
export function gardenMarkers(T,ui,camera,front,listen,visit){
  const layer=document.createElement("nav");
  layer.className="park-pins";layer.setAttribute("aria-label","點選地點前往");
  const pins=[...places,...estate].map(([id,name,x,y,z])=>{
    const button=document.createElement("button");
    button.type="button";button.dataset.place=id;
    button.textContent=name;
    button.setAttribute("aria-label",id==="lobby"?name:"前往"+name);
    listen(button,"click",()=>visit(id));
    layer.append(button);
    return {id,button,anchor:new T.Vector3(x,y,z+front),width:name.length*15+27};
  });
  ui.append(layer);layer.hidden=true;
  const last=new T.Matrix4(),vp=new T.Matrix4(),ndc=new T.Vector3();
  // Preserve the gate pin if two markers coincide on a small screen.
  const streetPins=["gate","street","lobby"].map(id=>pins.find(p=>p.id===id));
  const estatePins=pins.slice(places.length),parkPins=pins.slice(0,places.length);
  let previous,oldWidth,oldHeight;
  function update(view,moving){
    // The dino and roof views are for close inspection, not wayfinding.
    if(view==="ridge"||view==="roof"){layer.hidden=true;return;}
    layer.classList.toggle("in-motion",moving);
    const h=ui.clientHeight,width=ui.clientWidth;
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!layer.hidden && previous===view && width===oldWidth && h===oldHeight && vp.equals(last))return;
    if(previous!==view)for(const pin of pins)pin.button.hidden=true;
    layer.hidden=false;previous=view;oldWidth=width;oldHeight=h;last.copy(vp);
    const busy=[],narrow=width<600,short=h<480;
    const max=narrow||short?3:view==="arrival"?4:7;
    const close=(view==="arrival"||view==="forecourt") && camera.position.z>front+5;
    const rear=camera.position.z<front-5;
    for(const p of view==="boulevard"?streetPins:view==="estate"?estatePins:parkPins){
      if(view==="mountain" && !["summit","falls","creek"].includes(p.id)){p.button.hidden=true;continue;}
      ndc.copy(p.anchor).applyMatrix4(vp);
      const x=(ndc.x+1)*width/2,y=(1-ndc.y)*h/2;
      const span=p.width/2+(narrow?4:9);
      const nearby=["karesansui","fountain","lobby"].includes(p.id);
      const show=busy.length<max && ndc.z>0 && ndc.z<1 && x>=span && x<=width-span &&
        y>(short?104:124) && y<h-(width<=640?128:short?69:86) && (!close || nearby) && !(rear && nearby) &&
        !busy.some(b=>Math.abs(b.x-x)<b.span+span && Math.abs(b.y-y)<63);
      p.button.hidden=!show;
      if(!show)continue;
      p.button.style.transform="translate3d("+Math.round(x)+"px,"+Math.round(y)+"px,0) translate(-50%,-100%)";
      busy.push({x,y,span});
    }
  }
  return {update,hide(){layer.hidden=true;}};
}
