// Shared metres, yaw and collision outlines for the curator, walker and tour.
export const presets = {
  "東方當代書畫館":["#53594e","灰泥","木地板","軌道",3450,100,64,70],
  "日式極簡美術館":["#e4dfce","灰泥","木地板","平頂",4100,90,37,50],
  "現代白盒子展廳":["#f4f3ee","灰泥","石材","天窗",4900,114,58,62],
  "深色典藏展廳":["#373638","石材","石材","格柵",3250,68,72,88],
  "歐式古典畫廊":["#77594b","木飾面","木地板","格柵",3050,95,46,77],
  "攝影藝術展廳":["#797a79","灰泥","地磚","軌道",5200,98,32,65],
  "沉浸式影像展廳":["#262731","灰泥","地磚","平頂",4300,38,20,24],
  "日光花房":["#d5cbb9","灰泥","木地板","天窗",3900,106,48,58]
};
export function scheme(name){
  const [tint,wall,floor,ceiling,kelvin,ambient,reflection,wash]=presets[name];
  const style={tint,wall,floor,ceiling,kelvin,ambient,reflection,wash,rough:wall==="灰泥"?86:64,period:1.4,daylight:ceiling==="天窗"?100:40};
  if(name==="日光花房")return {...style,sunroom:true,daylight:115};
  return style;
}
export const objects={"隔牆":[3,.16,2.8],"獨立展牆":[2.4,.24,2.45],"轉角牆":[2,.16,2.5],"弧形牆":[3,.16,2.45],
  "長椅":[1.9,.55,.44],"玻璃展櫃":[1.4,.68,1.1],"圍欄":[1.9,.28,.78],"指引牌":[.68,.27,1.38]};
// A restored draft also drives geometry allocation. Reject malformed or
// unbounded dimensions before they reach the renderer or a published record.
export function validateSpaces(show){
  const between=(x,lo,hi)=>Number.isFinite(x) && x>=lo && x<=hi;
  const pos=p=>p && Number.isFinite(p.x) && Number.isFinite(p.z);
  for(const [room,s] of Object.entries(show.spaces||{})){
    if(!s || !between(s.width,4,300) || !between(s.depth,4,300) || !between(s.height,2.8,24) ||
      !between(s.period,.3,8) || !between(s.rough,5,100) || !between(s.reflection,0,100) ||
      !between(s.ambient,10,180) || !between(s.wash,0,180) || !between(s.daylight,0,150) ||
      !between(s.kelvin,2500,7000) || !/^#[a-f0-9]{6}$/i.test(s.tint) ||
      (s.entry && (!pos(s.entry) || !Number.isFinite(s.entry.yaw))) ||
      !Array.isArray(s.items) || s.items.some(b=>!pos(b) || !Object.hasOwn(objects,b.kind) ||
        !Number.isFinite(b.angle) || !between(b.w,.4,30) || !between(b.d,.1,4) || !between(b.h,.3,12)))
      throw Error(room+" 的尺寸、材質或設施資料有誤，請檢查空間設計。");
  }
  for(const placement of Object.values(show.layout||{})){
    const g=placement?.guide;
    if(!g)continue;
    if(!between(g.seconds,1,120) || !between(g.speed,.25,3) || !between(g.order,0,9999) ||
      (g.view && !pos(g.view)) || !Array.isArray(g.points) ||
      g.points.some(pt=>!pt || !between(pt.u,0,1) || !between(pt.v,0,1)))
      throw Error("請確認導覽速度、觀賞點和作品註記。");
  }
}
export function segments(item){
  const {kind,x,z,w,d,angle}=item,r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  function piece(dx,dz,len,a){
    return {...item,x:x+dx*c+dz*s,z:z+dz*c-dx*s,w:len,r:r+a};
  }
  if(kind==="轉角牆")return [piece(0,0,w,0),piece((w-d)/2,(w+d)/2,w,Math.PI/2)];
  if(kind!=="弧形牆")return [piece(0,0,w,0)];
  const radius=w/1.6;
  return Array.from({length:12},(_,i)=>{
    const a=(i-5.5)*1.6/12;
    return piece(radius*Math.sin(a),radius*(1-Math.cos(a)),(radius+d/2)*2*Math.tan(.8/12),-a);
  });
}
export function workPoint(a,size,offset=.22){
  const r=(a.wall||0)*Math.PI/2,t=(a.wall%2?size.width:size.depth)-offset-(a.z||0);
  return {x:Math.cos(r)*a.x-Math.sin(r)*t,z:-Math.sin(r)*a.x-Math.cos(r)*t};
}
export function circulation(size,items=[],padding=.27){
  const boxes=items.flatMap(segments).map(b=>({...b,c:Math.cos(b.r),s:Math.sin(b.r),u:b.w/2+padding,v:b.d/2+padding}));
  const local=(b,x,z)=>[(x-b.x)*b.c-(z-b.z)*b.s,(x-b.x)*b.s+(z-b.z)*b.c];
  const blocked=(x,z)=>boxes.some(b=>{
    const [u,v]=local(b,x,z);return Math.abs(u)<b.u && Math.abs(v)<b.v;
  });
  const inside=(x,z)=>Math.abs(x)<=size.width-.4 && Math.abs(z)<=size.depth-.4 && !blocked(x,z);
  const clamp=(x,w)=>Math.max(.4-w,Math.min(w-.4,x));
  function free(p){
    p.x=clamp(p.x,size.width);p.z=clamp(p.z,size.depth);
    if(!blocked(p.x,p.z))return true;
    for(let r=.08;r<12;r+=.08)for(let i=0;i<32;i++){
      const x=p.x+r*Math.cos(i*Math.PI/16),z=p.z+r*Math.sin(i*Math.PI/16);
      if(inside(x,z)){p.x=x;p.z=z;return true;}
    }
    return false;
  }
  function clear(a,p){
    return !boxes.some(b=>{
      const m=local(b,a.x,a.z),n=local(b,p.x,p.z);
      let lo=0,hi=1;
      for(let i=0;i<2;i++){
        const d=n[i]-m[i],edge=i?b.v:b.u;
        if(Math.abs(d)<1e-8){if(Math.abs(m[i])>=edge)return false;continue;}
        const x=(-edge-m[i])/d,y=(edge-m[i])/d;
        lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));
        if(hi<=lo)return false;
      }
      return true;
    });
  }
  const candidates=[];
  for(const b of boxes)for(const u of [-b.u-.025,b.u+.025])for(const v of [-b.v-.025,b.v+.025]){
    const x=b.x+u*b.c+v*b.s,z=b.z-u*b.s+v*b.c;
    if(inside(x,z))candidates.push({x,z});
  }
  // Visibility graph. A disconnected destination never falls back to crossing a wall.
  function route(a,p){
    if(clear(a,p))return [p];
    const nodes=[a,p,...candidates],dist=nodes.map(()=>Infinity),prev=[],done=new Set();
    dist[0]=0;
    while(true){
      let i=-1;
      for(let k=0;k<nodes.length;k++)if(!done.has(k) && dist[k]<(dist[i]??Infinity))i=k;
      if(i<0)return null;
      if(i===1){
        const path=[];while(i){path.unshift(nodes[i]);i=prev[i];}return path;
      }
      done.add(i);
      const u=nodes[i];
      nodes.forEach((v,j)=>{
        if(done.has(j))return;
        const alt=dist[i]+Math.hypot(u.x-v.x,u.z-v.z);
        if(alt<dist[j] && clear(u,v)){dist[j]=alt;prev[j]=i;}
      });
    }
  }
  return {boxes,inside,blocked,free,route,clear};
}

export function spaceWarnings(size,space,works){
  if(!space && !works.some(a=>a.guide?.view))return [];
  space??={items:[]};
  const errors=[],path=circulation(size,space.items),entry=space.entry;
  if(entry&&!path.inside(entry.x,entry.z))errors.push("入口落在設施或牆內，請在平面圖重新指定。");
  for(const b of path.boxes){
    if(Math.abs(b.x)+Math.abs(b.c)*b.u+Math.abs(b.s)*b.v>size.width ||
       Math.abs(b.z)+Math.abs(b.c)*b.v+Math.abs(b.s)*b.u>size.depth ||
       b.h>size.height-.18){errors.push(b.kind+" 太靠近展牆或天花板，請移位或縮小。");break;}
  }
  let origin=entry;
  for(const a of works){
    const pos=a.guide?.view || workPoint(a,size,1.6);
    if(!path.inside(pos.x,pos.z) || (origin&&!path.route(origin,pos)) || !path.clear(pos,workPoint(a,size,.4))){
      errors.push("〈"+a.title+"〉的觀賞位置或視線受阻，請調整設施或觀賞點。");break;
    }
    origin=pos;
  }
  return errors;
}

export function plan(canvas,size,works,items,selected,entry,eye,view){
  const g=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  const scale=Math.min((w-44)/size.width,(h-44)/size.depth)/2;
  g.clearRect(0,0,w,h);g.save();g.translate(w/2,h/2);g.scale(scale,scale);
  g.fillStyle="#f5f2e9";g.strokeStyle="#637673";g.lineWidth=5/scale;
  g.fillRect(-size.width,-size.depth,2*size.width,2*size.depth);
  g.strokeRect(-size.width,-size.depth,2*size.width,2*size.depth);
  for(const item of items)for(const b of segments(item)){
    g.save();g.translate(b.x,b.z);g.rotate(-b.r);
    g.fillStyle=item===selected?"#b26030":"#788987";g.fillRect(-b.w/2,-b.d/2,b.w,b.d);g.restore();
  }
  works.forEach((a,i)=>{
    const p=workPoint(a,size,.35);
    g.save();g.translate(p.x,p.z);g.rotate(-a.wall*Math.PI/2);
    g.fillStyle=a===selected?"#c15e21":"#164c52";
    const span=Math.max(a.width,12/scale);
    g.fillRect(-span/2,-4/scale,span,8/scale);
    g.restore();
  });
  function pin(p,color){
    if(!p)return;
    g.save();g.translate(p.x,p.z);g.scale(1/scale,1/scale);
    if(p.yaw!=null){
      g.rotate(-p.yaw*Math.PI/180);
      g.fillStyle=color+"45";g.beginPath();g.moveTo(0,0);g.arc(0,0,47,-2.14,-1);g.fill();
    }
    g.fillStyle=color;g.beginPath();g.arc(0,0,9,0,7);g.fill();g.strokeStyle="white";g.lineWidth=2;g.stroke();g.restore();
  }
  pin(entry,"#326b65");pin(view,"#8a60b8");pin(eye,"#ca5825");g.restore();
  return e=>{
    const rect=canvas.getBoundingClientRect();
    return {x:+(((e.clientX-rect.left)/rect.width-.5)*w/scale).toFixed(2),z:+(((e.clientY-rect.top)/rect.height-.5)*h/scale).toFixed(2)};
  };
}
