import * as T from "./vendor/three.module.js";

// Vary only the response to light. The same point on the support must
// have the same fibres when a thumbnail is replaced by an original crop.
// The projection is in metres, independent of UVs, tile count and zoom.
export function paperFinish(material,work){
  if(work.category==="攝影" || work.mount==="壓克力面裱"){
    material.roughness=.72;
    return;
  }
  material.customProgramCacheKey=()=>"print-surface";
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 stockPos; varying vec3 stockAxis;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      stockPos=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
      stockAxis=normalize(modelViewMatrix[0].xyz);
    `);
    shader.fragmentShader=`
      varying vec2 stockPos; varying vec3 stockAxis;
      vec2 fibreSlope(vec2 p){
        vec2 cell=floor(p);
        vec3 seed=fract(cell.xyx*vec3(.1031,.11369,.13787));
        seed+=dot(seed,seed.yzx+19.19);
        return fract((seed.xx+seed.yz)*seed.zy)-.5;
      }
    `+shader.fragmentShader.replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      vec2 across=stockPos*vec2(1150.,530.);
      vec2 along=stockPos*vec2(290.,790.);
      float footprint=max(fwidth(stockPos.x),fwidth(stockPos.y));
      vec2 slope=fibreSlope(across+.15*along)*(1.-smoothstep(.00055,.0018,footprint))
               +fibreSlope(along-.23*across)*(.80-.8*smoothstep(.0009,.0026,footprint));
      normal=normalize(normal+.068*(stockAxis*slope.x+cross(normal,stockAxis)*slope.y));
    `);
  };
}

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
  // Three's material.clone() intentionally drops shader callbacks.
  m.onBeforeCompile=face.material.onBeforeCompile;
  m.customProgramCacheKey=face.material.customProgramCacheKey;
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
  function fill(texture,index,replace){
    if(tiles.has(index))return;
    if(tiles.has(replace)){
      remove(tiles.get(replace));
      tiles.delete(replace);
    }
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
