import * as T from "./vendor/three.module.js";

// Keep public URLs on their synchronous path. An editor can supply a
// per-file resolver, and an old scene must drop its late replies.
export function artworkSource(resolveSource,disposed){
  return function request(url,apply,failed){
    function ready(src){
      if(disposed())return;
      if(typeof src!=="string" || !src || src.startsWith("urn:vg-media:")){
        failed?.();
        return;
      }
      apply(src);
    }
    if(!resolveSource)return ready(url);
    Promise.resolve().then(()=>disposed()?null:resolveSource(url)).then(ready,()=>{
      if(!disposed())failed?.();
    });
  };
}

// All pieces share the same coordinates and transform. The uncut plane
// remains the raycast target, including over a loaded tile or reading crop.
// Bounds are fractions of the source measured from its upper left.
function patch(face,rects,detail) {
  const {width,height}=face.geometry.parameters;
  const pos=[],uv=[],idx=[];
  for(const [l,t,r,b] of rects){
    if(r<=l || b<=t)continue;
    const n=pos.length/3;
    for(const [x,y] of [[l,b],[r,b],[r,t],[l,t]]){
      pos.push((x-.5)*width,(.5-y)*height,0);
      if(!detail)uv.push(x,1-y);
    }
    if(detail)uv.push(0,0,1,0,1,1,0,1);
    idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function section(face,name,rects,texture){
  const m=face.material.clone();
  m.visible=true;
  if(texture){
    m.map=m.emissiveMap=texture;
    m.color.setHex(0xffffff);
  }
  const mesh=new T.Mesh(patch(face,rects,!!texture),m);
  mesh.name=name;
  face.add(mesh);
  return mesh;
}

// A pending or failed download retains its own slice of the overview.
export function rollSurface(face,count){
  const tiles=new Map();
  let overview;
  function refresh(){
    if(!tiles.size)return;
    face.material.visible=false;
    const rest=[];
    for(let i=0;i<count;i++)if(!tiles.has(i))rest.push([i/count,0,(i+1)/count,1]);
    if(overview)remove(overview);
    overview=rest.length ? section(face,"artwork-preview",rest) : null;
  }
  function fill(texture,index){
    if(tiles.has(index))return;
    const tile=section(face,"artwork-tile",[[index/count,0,(index+1)/count,1]],texture);
    tile.userData.tile={index,count};
    tiles.set(index,tile);
    refresh();
  }
  return {refresh,fill};
}

function remove(mesh){
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
}

// A 3 x 3 grid avoids T-junctions as the reading window moves. The centre
// is the original-resolution crop, the eight other cells use the overview.
export function readingSurface(face,texture,rect,original){
  const {width:w,height:h}=original;
  const l=rect.x/w,t=rect.y/h,r=(rect.x+rect.w)/w,b=(rect.y+rect.h)/h;
  const rest=[];
  for(const [x0,x1] of [[0,l],[l,r],[r,1]])for(const [y0,y1] of [[0,t],[t,b],[b,1]]){
    if(x0!==l || y0!==t)rest.push([x0,y0,x1,y1]);
  }
  const crop=section(face,"artwork-original-region",[[l,t,r,b]],texture);
  crop.userData.sourceRect=rect;
  const overview=section(face,"artwork-preview",rest);
  function show(on){
    face.material.visible=!on;
    crop.visible=overview.visible=on;
  }
  show(true);
  return {rect,show,dispose(){
    show(false);
    remove(crop);remove(overview);texture.dispose();
  }};
}
