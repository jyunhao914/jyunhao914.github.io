import {wallBeam} from "./wall-optics.js?v=room158";
import {hangCord} from "./scroll-rig.js?v=stride152";
import {veneers,grainTile,railColor} from "./frame-material.js?v=touch100";
import * as T from "./vendor/three.module.js";
import {mountSpec,scrollBands,handscrollBands,albumPanels,mirrorBands,frameProfiles} from "./mount-spec.js?v=touch100";

// Average colours sampled from the mounting textiles and wood, visible during the first draw.
const mountColours={"ash":"#dadada", "brocade":"#e0e0e0", "brush":"#f1f1f1", "cotton":"#efefef", "floral-twill":"#e6e6e6", "linen":"#dedede", "mottled-paper":"#ede8d9", "oak":"#d8d8d8", "plain-silk":"#ededed", "teak":"#dbdbdb", "walnut":"#dadada"};
const woodMaps={"白橡木":"oak","胡桃木":"walnut","梣木":"ash","柚木":"teak"};
const veneerMaps=new Map(Object.values(veneers).map(scan=>[scan.id,scan]));
const weaveMaps={"織錦":"brocade","素絹":"plain-silk","花綾":"floral-twill","細麻":"linen"};
// Each tile spans a measured length and width. A mitred corner changes the grain direction.
const period={walnut:[1.22,.14],oak:[2.65,.255],ash:[2.45,.25],teak:[1.34,.185],
  "mottled-paper":[.28,.28],sand:[.055,.055],hammer:[.092,.092],reed:[.08,.08],brush:[.25,.06],linen:[.079,.079],cotton:[.073,.073],"plain-silk":[.064,.064],"floral-twill":[.13,.13],brocade:[.41,.416]};

const matScans={"棉紙":"cotton","亞麻":"linen","雲紋紙":"mottled-paper","粗織麻布":"linen",...weaveMaps};
function matPitch(name,scale){
  const factor=name==="細麻"?.52:name==="粗織麻布"?2.15:1;
  return period[matScans[name]].map(v=>v*scale*factor);
}

// Seamless height fields in mitre-local coordinates. Both the diffuse and
// tangent-space maps come from the same surface, so highlights follow the relief.
function relief(kind,channel){
  const n=256,heights=new Float32Array(n*n),pixels=new Uint8Array(n*n*4);
  let seed=1837;
  function noise(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  const wrap=(x,y)=>(y & 255)*n+(x & 255);
  if(kind==="braid"){
    // Fine diagonal strands, continuous across both edges and mipmapped
    // to a neutral tone when the hanging wire is subpixel.
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=j*2*Math.PI/n;
      heights[j*n+i]=1.54*Math.pow(.5+.5*Math.cos(4*a-6*b),5)
        +.38*Math.cos(12*a-18*b)+.28*Math.sin(21*a+19*b)+noise()*.16;
    }
  }else if(kind==="hammer"){
    for(let i=0;i<260;i++){
      const x=noise()*n,y=noise()*n,r=7+noise()*10;
      for(let j=-17;j<=17;j++)for(let k=-17;k<=17;k++){
        const u=Math.round(x)+k,v=Math.round(y)+j,d=((u-x)**2+(v-y)**2)/r**2;
        if(d<1)heights[wrap(u,v)]=1.45*(1-d);
      }
    }
  }else for(let i=0;i<n*n;i++)heights[i]=kind==="reed"?Math.sin(Math.floor(i/n)*Math.PI/8):noise()*.48;
  for(let i=0;i<heights.length;i++){
    const x=i%n,y=Math.floor(i/n);
    if(channel==="normal"){
      const dx=heights[wrap(x+1,y)]-heights[wrap(x-1,y)],dy=heights[wrap(x,y+1)]-heights[wrap(x,y-1)];
      const k=127/Math.hypot(dx,dy,1);
      pixels.set([128+k*dx,128+k*dy,128+k,255],4*i);
    }else{
      const light=clampedTone(232-heights[i]*19);
      pixels.set([light,light,light,255],4*i);
    }
  }
  function clampedTone(v){return Math.min(255,Math.max(0,Math.round(v)));}
  const tex=new T.DataTexture(pixels,n,n);
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
// The artwork is the front of its support. An extra front only 0.08 mm
// behind it can win the depth test across whole tiles of a distant print.
// Keep the back and all four physical edges, including in shadow passes.
function openSupport(w,h,d){
  const geo=new T.BoxGeometry(w,h,d);
  const front=geo.groups.find(group=>group.materialIndex===4);
  const indices=geo.index.array;
  geo.setIndex([...indices.slice(0,front.start),...indices.slice(front.start+front.count)]);
  geo.clearGroups();
  return geo;
}

function spacerInset(s){return Math.min(.018,s.w*.07,s.h*.07,s.floatLift);}

// Verify each assembled mount once, before it reaches the GPU. New templates
// and imported settings must also leave the picture opening clear. Retain
// sides, backs, transparent glazing and the reveal under a raised box print.
// The movable hanging rig is positioned separately, above the mount in align().
function protectOpening(group,s){
  const bounds=new T.Box3(),opening=new T.Box3(),tri=new T.Triangle();
  const {a,b,c}=tri;
  const eps=Math.max(1,s.w,s.h)*1e-6;
  let removed=0;
  for(const mesh of group.children){
    if(!mesh.isMesh || mesh.material.transparent)continue;
    const g=mesh.geometry, p=g.attributes.position, idx=g.index?.array;
    const inset=eps+(mesh.name==="box-backboard" ? spacerInset(s) : 0);
    opening.min.set(-s.w/2+inset,-s.h/2+inset,s.panelWallZ-eps);
    opening.max.set(s.w/2-inset,s.h/2-inset,s.frontZ+eps);
    mesh.updateMatrix();
    if(!g.boundingBox)g.computeBoundingBox();
    if(!bounds.copy(g.boundingBox).applyMatrix4(mesh.matrix).intersectsBox(opening))continue;
    const count=idx?.length??p.count;
    let keep;
    for(let i=0;i<count;i+=3){
      const u=idx?idx[i]:i,v=idx?idx[i+1]:i+1,w=idx?idx[i+2]:i+2;
      a.fromBufferAttribute(p,u).applyMatrix4(mesh.matrix);
      b.fromBufferAttribute(p,v).applyMatrix4(mesh.matrix);
      c.fromBufferAttribute(p,w).applyMatrix4(mesh.matrix);
      const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
      const side=area>0 ? T.FrontSide : T.BackSide;
      if(area && (mesh.material.side===side || mesh.material.side===T.DoubleSide) &&
          opening.intersectsTriangle(tri)){
        keep??=Array.from({length:i},(_,j)=>idx?idx[j]:j);
        removed++;
      }else if(keep)keep.push(u,v,w);
    }
    if(keep){g.setIndex(keep);g.clearGroups();}
  }
  return removed;
}

function putMesh(group,name,geometry,material) {
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  return mesh;
}
function shapeBuffer() {
  const pos=[],uv=[],colors=[],rounded=[];
  return {
    quad(p,t,shade=1,normals) {
      if(normals)rounded.push({start:pos.length/3,normals});
      for(const i of [0,1,2,0,2,3]) {
        const tone=Array.isArray(shade)?shade[i]:shade;
        pos.push(...p[i]); uv.push(...t[i]); colors.push(tone,tone,tone);
      }
    },
    geometry() {
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      g.computeVertexNormals();
      // Smooth only the main length. Keep the two halves of the mitre
      // channels faceted so they still catch light separately.
      for(const {start,normals} of rounded){
        let j=start;
        for(const i of [0,1,2,0,2,3])g.attributes.normal.setXYZ(j++,...normals[i]);
      }
      return g;
    }
  };
}
// The cutter rounds the arrises, not the whole strip. Work in metres so a
// thin metal extrusion and a thick piece of timber have different edge radii.
// Retain the measured envelope and the authored sweep of the curved mouldings.
function easedRail(profile,width,depth,radius){
  const rows=[];
  const tangent=(a,b)=>new T.Vector2((b[0]-a[0])*width,(b[1]-a[1])*depth);
  function add(pt,t,i){
    rows.push([pt[0],pt[1],t.y,t.x,i]);
  }
  for(let i=0;i<profile.length;i++){
    const p=profile[i],prev=profile[i-1],next=profile[i+1];
    if(!prev || !next){
      add(p,tangent(prev||p,next||p).normalize(),i);
      continue;
    }
    const a=tangent(prev,p),b=tangent(p,next);
    const cap=.42*Math.min(a.length(),b.length());
    const cos=a.normalize().dot(b.normalize());
    const mid=a.clone().add(b).normalize();
    // Treat the closely spaced facets of an arc as samples of one curve.
    if(cos>.96 || cap<.00003){
      add(p,mid,i);
      continue;
    }
    const reach=Math.min(cap,radius*Math.sqrt((1-cos)/Math.max(.01,1+cos)));
    const start=[p[0]-reach*a.x/width,p[1]-reach*a.y/depth];
    const end=[p[0]+reach*b.x/width,p[1]+reach*b.y/depth];
    add(start,a,i);
    const crown=prev[1]<p[1] && next[1]<p[1] && p[1]>=.96;
    add(crown?p:[.5*p[0]+.25*(start[0]+end[0]),.5*p[1]+.25*(start[1]+end[1])],mid,i);
    add(end,b,i);
  }
  return rows;
}
function mitredRing(outerW,outerH,width,depth,baseZ,profile,tile,floating=false,veneer,radius=0) {
  const shape=shapeBuffer();
  const signs=[[-1,-1],[1,-1],[1,1],[-1,1]];
  const rounded=radius && easedRail(profile,width,depth,radius);
  const sections=rounded || profile;
  function vertex(corner,[inset,z]) {
    const [x,y]=signs[corner];
    return [x*(outerW/2-inset*width),y*(outerH/2-inset*width),baseZ+z*depth];
  }
  for(let side=0;side<4;side++) {
    const end=(side+1)%4, length=side%2 ? outerH : outerW;
    // A rail comes from one strip. Unroll the bevel and the rebate on
    // that strip, with a different cut for each side of the frame.
    const cuts=veneer?.id==="teak_veneer" ? [.22,.43,.62,.85] : [.14,.39,.63,.87];
    let across=veneer ? cuts[side]*tile[1]-.94*depth-width/2 : (side*.27+.07)*tile[1];
    for(let i=1;i<sections.length;i++) {
      const a=sections[i-1],b=sections[i], next=across+Math.hypot((a[0]-b[0])*width,(a[1]-b[1])*depth);
      const along=side*.293;
      // Ease the two cut ends into a shallow V. The corner is part of
      // the rail mesh so a grazing light can catch either half of the join.
      const shade=floating && (b[4]??i)>=6 ? .21 : 1;
      const run=Math.min(.00095,width*.055,depth*.085,(length-width*2)*.04);
      const axis=side%2,sign=side<2?1:-1;
      function cut(endCut,profilePoint,across,bevel){
        const p=vertex(endCut?end:side,profilePoint),d=bevel?run:0;
        p[axis]+=sign*(endCut?-d:d);
        if(!bevel)p[2]-=Math.min(run*.49,profilePoint[1]*depth*.1);
        const u=profilePoint[0]*width+d;
        return {p,uv:[along+(endCut?length-u:u)/tile[0],across/tile[1]]};
      }
      const strips=width>.001 && run>.00003 ? [[false,false],[false,true],[true,true],[true,false]] : [[false,false],[true,false]];
      const rows=strips.map(([endCut,bevel])=>[cut(endCut,a,across,bevel),cut(endCut,b,next,bevel)]);
      for(let j=1;j<rows.length;j++){
        const pts=[rows[j-1][0],rows[j][0],rows[j][1],rows[j-1][1]];
        const tint=k=>shade*(rows.length===4&&!strips[k][1] ? .43 : 1);
        let normals;
        if(rounded && j===rows.length/2){
          const [x,y]=signs[side];
          const oriented=([,,out,z])=>[axis?x*out:0,axis?0:y*out,z];
          const na=oriented(a),nb=oriented(b);
          normals=[na,na,nb,nb];
        }
        shape.quad(pts.map(v=>v.p),pts.map(v=>v.uv),[tint(j-1),tint(j),tint(j),tint(j-1)],normals);
      }
      across=next;
    }
  }
  const geometry=shape.geometry();
  if(veneer?.vertical){
    const uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,1-uv.getY(i),uv.getX(i));
  }
  return geometry;
}
// The bevel follows the actual opening. A zero-width side has no front or
// cut edge, and neighbouring strips still meet the two corners exactly.
function cutMat(s,tile,bevel) {
  const shape=shapeBuffer(), base=s.backZ+.0002, top=s.faceZ+bevel;
  const loop=(l,r,b,t,z)=>[[-s.w/2-l,-s.h/2-b,z],[s.w/2+r,-s.h/2-b,z],
    [s.w/2+r,s.h/2+t,z],[-s.w/2-l,s.h/2+t,z]];
  const outer=[s.matLeft,s.matRight,s.matBottom,s.matTop];
  // Stop the inner cut at the paper. A return below the paper is hidden
  // by its support and can bleed over a miniature when viewed far away.
  const rings=[loop(...outer,base),loop(...outer,top),
    loop(...outer.map(x=>Math.min(x,bevel)),top),loop(0,0,0,0,s.faceZ)];
  for(let i=0;i<4;i++) {
    if(![s.matBottom,s.matRight,s.matTop,s.matLeft][i])continue;
    const j=(i+1)%4;
    for(let k=1;k<rings.length;k++) {
      const a=rings[k-1],b=rings[k];
      const quad=[a[i],a[j],b[j],b[i]];
      shape.quad(quad,quad.map(([x,y,z])=>[(x+(i%2?z:0))/tile[0],(y+(i%2?0:z))/tile[1]]),
        k===3 ? [1.13,1.13,.73,.73] : 1);
    }
  }
  return shape.geometry();
}
function panel(w,h,z,tile) {
  const g=new T.PlaneGeometry(w,h);
  const {position,uv}=g.attributes;
  for(let i=0;i<position.count;i++) uv.setXY(i,position.getX(i)/tile[0],position.getY(i)/tile[1]);
  g.translate(0,0,z);
  return g;
}

// Cut one sheet into disjoint rectangles. The picture owns the opening
// even with zero/asymmetric margins. Decorative inlays replace cloth at
// the same surface, so there is no second print-sized triangle behind it.
function cutSheet(s,bounds,cuts,emit,step=Infinity) {
  const [l,r,b,t]=bounds;
  const regions=cuts.slice().reverse();
  function axis(min,max,half,lo,hi) {
    const stops=[min,max,-half,half,...cuts.flatMap(p=>[p[lo],p[hi]])];
    if(Number.isFinite(step))for(let i=1;i*step<max-min;i++)stops.push(min+i*step);
    return [...new Set(stops.filter(v=>v>=min && v<=max).map(Math.fround))].sort((a,b)=>a-b);
  }
  const xs=axis(l,r,s.w/2,"l","r"),ys=axis(b,t,s.h/2,"b","t");
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
    const x=(xs[i-1]+xs[i])/2,y=(ys[j-1]+ys[j])/2;
    if(Math.abs(x)<s.w/2 && Math.abs(y)<s.h/2)continue;
    const patch=regions.find(p=>x>p.l && x<p.r && y>p.b && y<p.t);
    emit(patch,[[xs[i-1],ys[j-1]],[xs[i],ys[j-1]],[xs[i],ys[j]],[xs[i-1],ys[j]]]);
  }
}
function openPanel(hole,rect,z,tile) {
  const shape=shapeBuffer(),{x,y,w,h}=rect;
  cutSheet(hole,[x-w/2,x+w/2,y-h/2,y+h/2],[],(_,points)=>{
    shape.quad(points.map(([u,v])=>[u,v,z]),points.map(([u,v])=>[(u-x)/tile[0],(v-y)/tile[1]]));
  });
  return shape.geometry();
}

// Project the lip onto the recess in the mount's own coordinates.
// A moving lamp changes the cast edge while ambient occlusion stays put.
// No shadow pass or transparent overlay is needed on top of the picture.
function shadeRecess(group,s){
  const lamp={value:new T.Vector4(0,1.65,2,1)};
  group.userData.recessLamp=lamp;
  const aperture={value:new T.Vector4(s.frameX,s.frameY,s.innerW/2,s.innerH/2)};
  // The inner edge of a stepped or swept rail may be *behind* the mat.
  // Keep only ridges that can eclipse the previous one going outwards.
  const ridges=[];
  for(const [x,z] of frameProfiles[s.profile].slice(0,-1).reverse()){
    const height=s.backZ+z*s.depth;
    if(!ridges.length || height>ridges.at(-1).y)
      ridges.push(new T.Vector2((1-x)*s.frameWidth,height));
  }
  const levels=ridges.length;
  const limit=Math.max(...Object.values(frameProfiles).map(profile=>profile.length));
  while(ridges.length<limit)ridges.push(ridges.at(-1));
  const done=new Set();
  for(const {name,material} of group.children){
    if(!["matboard","mat-liner","box-backboard","mirror-ends","mirror-sides"].includes(name) || done.has(material))continue;
    done.add(material);
    const prior=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+"-framing-recess";
    material.onBeforeCompile=function(shader,renderer){
      prior.call(this,shader,renderer);
      Object.assign(shader.uniforms,{recessLamp:lamp,recessOpening:aperture,
        railSteps:{value:ridges},railCount:{value:levels}});
      const shared=`
        varying vec3 recessPoint;
        varying vec4 railBounds;
        varying float railReach;
        uniform vec4 recessLamp,recessOpening;
      `;
      // Intersect the projected rectangles at each vertex. Each mat plane
      // sees one aperture; its cost is independent of the screen resolution.
      shader.vertexShader=shared+`
        uniform vec2 railSteps[${limit}];
        uniform int railCount;
      `+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        recessPoint=vec3(position.xy-recessOpening.xy,position.z);
        vec2 lightCentre=recessLamp.xy-recessOpening.xy;
        railBounds=vec4(100.);
        railReach=0.;
        for(int i=0;i<railCount;i++){
          vec2 ridge=railSteps[i];
          float rise=max(0.,ridge.y-position.z);
          float slope=rise/max(.05,recessLamp.z-ridge.y);
          vec2 halfSpan=(recessOpening.zw+ridge.x)*(1.+slope);
          vec2 shift=lightCentre*slope;
          railBounds=min(railBounds,vec4(halfSpan-shift,halfSpan+shift));
          railReach=max(railReach,rise-ridge.x);
        }
      `);
      shader.fragmentShader=shared+shader.fragmentShader.replace("#include <opaque_fragment>",`
        vec2 pMat=recessPoint.xy;
        vec2 gapMat=max(vec2(.00001),recessOpening.zw-abs(pMat));
        vec2 castMat=min(railBounds.xy-pMat,railBounds.zw+pMat);
        float penumbra=.00035+.055*railReach/max(.15,recessLamp.z-recessPoint.z);
        vec2 blurMat=penumbra+fwidth(pMat)*.67;
        vec2 visibleMat=smoothstep(-blurMat,blurMat,castMat);
        // Integrate both orthogonal returns rather than darkening along
        // the nearest edge only. This keeps corner shading continuous.
        vec2 cosineMat=gapMat*inversesqrt(gapMat*gapMat+railReach*railReach);
        vec2 skyMat=.61+.39*cosineMat;
        float directMat=.48*clamp(recessLamp.w,0.,1.);
        outgoingLight*=mix(skyMat.x*skyMat.y,visibleMat.x*visibleMat.y,directMat);
        #include <opaque_fragment>
      `);
    };
  }
}

// Bring a join, the cut opening and a portion of the image into one shot.
// Compute this in artwork space so it also works on returns and rotated pieces.
export function mountCorner(g,s,aspect) {
  const reach=s.right-s.w/2,rise=s.top-s.h/2;
  const x=s.w/2+reach*.4,y=s.h/2+rise*.36;
  const distance=Math.max(.205,(rise+.085)*1.21,(reach+.085)*1.21/Math.max(.15,aspect));
  const at=g.localToWorld(new T.Vector3(x,y,s.faceZ));
  const eye=g.localToWorld(new T.Vector3(x-distance*.36,y-distance*.18,s.frontZ+distance));
  return {eye,at};
}

// The reflection probe is at standing height in the middle of the room.
// Correct its lookup direction for each point on a rail or cover, so a
// highlight moves across the mitre instead of tracking the visitor's head.
function projectRoom(material,room){
  if(!room)return;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+"-local-room";
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.frameRoom={value:room};
    shader.vertexShader="varying vec3 railPoint;\n"+shader.vertexShader.replace(
      "#include <project_vertex>","#include <project_vertex>\nrailPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
    const lighting=T.ShaderChunk.envmap_physical_pars_fragment.replace(
      "reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );",`$&
      vec3 side=mix(vec3(-1.),vec3(1.),step(vec3(0.),reflectVec));
      vec3 surface=side*frameRoom;
      surface.y=max(0.,surface.y);
      vec3 times=(surface-railPoint)*side/max(vec3(.0001),abs(reflectVec));
      float lengthToWall=max(.0,min(times.x,min(times.y,times.z)));
      vec3 lookup=railPoint+reflectVec*lengthToWall-vec3(0.,1.7,0.);
      reflectVec=normalize(mix(normalize(lookup),reflectVec,smoothstep(.26,.79,roughness)));`);
    shader.fragmentShader="varying vec3 railPoint; uniform vec3 frameRoom;\n"+
      shader.fragmentShader.replace("#include <envmap_physical_pars_fragment>",lighting);
  };
}

export function mountRenderer(renderer,onTextureLoad,westWindow,room,uploads) {
  const textures=new Map(), loader=new T.ImageLoader(), anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
  function map(kind,channel) {
    const key=kind+"-"+channel;
    if(!textures.has(key) && ["hammer","sand","reed","braid"].includes(kind)){
      const texture=relief(kind,channel);
      if(channel==="color")texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=anisotropy;textures.set(key,texture);
    }
    if(!textures.has(key)) {
      const veneer=veneerMaps.get(kind);
      const suffix={color:"Diffuse",normal:"nor_gl",rough:"Rough"};
      const file=veneer ? "mount/veneer/"+kind+"_"+suffix[channel]+".webp" : kind==="brocade" && channel!=="color" ? key+".webp" : "mount/"+key+".webp";
      const swatch=document.createElement("canvas");
      swatch.width=swatch.height=1;
      const ink=swatch.getContext("2d");
      ink.fillStyle=channel==="normal" ? "#8080ff" : channel==="color" ? (veneer?.mean||mountColours[kind]||"#ffffff") : "#dddddd";
      ink.fillRect(0,0,1,1);
      const texture=new T.Texture(swatch);
      texture.needsUpdate=true;
      if(uploads)uploads.surface(file,texture,onTextureLoad);
      else loader.load(new URL("./materials/"+file,import.meta.url).href,image=>{
        if(textures.get(key)!==texture)return;
        texture.dispose();
        texture.image=image;
        texture.needsUpdate=true;
        onTextureLoad?.();
      });
      if(channel==="color")texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=anisotropy; textures.set(key,texture);
    }
    return textures.get(key);
  }
  function surface(kind,strength) {
    if(!kind)return {};
    const props={map:map(kind,"color"),normalMap:map(kind==="mottled-paper"?"cotton":kind,"normal"),normalScale:new T.Vector2(strength,strength)};
    if(kind==="brocade" || kind==="floral-twill" || veneerMaps.has(kind) || Object.values(woodMaps).includes(kind))props.roughnessMap=map(kind,"rough");
    return props;
  }
  function cloth(kind,color,gloss=.15) {
    const twill=kind==="floral-twill";
    const sheen=twill ? .62 : kind==="linen" ? .12 : .45;
    const m=new T.MeshPhysicalMaterial({...surface(kind,kind==="brocade" ? 1.14 : kind==="linen" ? .93 : .69),color,
      roughness:.93-gloss*.42,sheen,sheenRoughness:twill ? .47 : .58,
      sheenColor:new T.Color(color), envMapIntensity:.63,
      ...(twill ? {anisotropy:.32,anisotropyRotation:Math.PI/4} : {})});
    // The neutral scan has almost constant albedo. Its registered gloss scan
    // holds the damask pattern. A warp and a weft reflect in different directions.
    const damask=kind==="brocade";
    m.customProgramCacheKey=()=>"silk-"+kind;
    m.onBeforeCompile=shader=>{
      if(kind==="linen"){
        // Keep the warp, weft and relief registered on the same scan.
        // A slight change of tension bends the threads over centimetres.
        const normal=T.ShaderChunk.normal_fragment_maps.replaceAll("vNormalMapUv","linenUV");
        shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
          vec2 linenUV=vMapUv+.011*sin(vMapUv.yx*1.32+sin(vMapUv*2.63))+.004*sin(vMapUv.yx*6.71);
          vec3 weave=texture2D(map,linenUV).rgb;
          // Reject low-frequency light left in the scanned tile. With
          // long sheets those values become a repeating grid of squares.
          vec3 ground=textureLod(map,linenUV,3.2).rgb;
          weave=vec3(.786)+weave-ground;
          float coverage=1.-smoothstep(.28,.70,max(fwidth(linenUV.x),fwidth(linenUV.y))*64.);
          diffuseColor.rgb*=mix(vec3(.786),weave,.90*coverage);
        `).replace("#include <normal_fragment_maps>",normal.replace("mapN.xy *= normalScale;",
          "mapN.xy *= normalScale*(.27+.61*coverage);"));
      }
      if(damask){
        // Float the satin motif a fraction of a millimetre above the
        // backing. Use surface derivatives so a rolled hem lights like
        // the hanging panel, even at a glancing angle.
        shader.fragmentShader=shader.fragmentShader.replace("#include <normal_fragment_maps>",`
          #include <normal_fragment_maps>
          vec3 dx=-dFdx(vViewPosition),dy=-dFdy(vViewPosition);
          vec3 sx=cross(dy,normal),sy=cross(normal,dx);
          float area=dot(sx,dx);
          vec3 relief=(sx*dFdx(figure)+sy*dFdy(figure))*sign(area)/max(1.e-9,abs(area));
          normal=normalize(normal-relief*.00049);
        `);
      }
      shader.fragmentShader=shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        vec2 loom=vMapUv*vec2(${period[kind][0]},${period[kind][1]});
        // Use one yarn family per axis. Independent periodic thread
        // patterns would beat against the scan as the visitor moves.
        vec2 grain=loom*${kind==="linen"?"vec2(796.,804.)":"vec2(1220.,1580.)"};
        vec2 warp=grain+.31*sin(loom.yx*79.)+.88*sin(loom.yx*24.+sin(loom*16.));
        vec2 visibility=1.-smoothstep(vec2(.17),vec2(.56),fwidth(warp));
        // Slubs are thicker sections of individual yarns. Vary the
        // weight of neighbouring threads without repeating checkers.
        vec2 yarn=floor(warp);
        vec2 fraction=fract(warp);
        vec4 seed=fract((yarn.xyxy+vec4(0.,0.,1.,1.))*vec4(.1031,.11369,.1031,.11369));
        seed=fract(seed*(seed+31.57)*(seed+19.91))-.5;
        vec2 slub=mix(seed.xy,seed.zw,fraction*fraction*(3.-2.*fraction));
        float felt=dot(slub*visibility,vec2(.86,.68));
        diffuseColor.rgb*=.976+${kind==="linen"?".118":".124"}*felt;
        roughnessFactor+=.093*felt;
        ${damask ? `
          float figure=clamp((texelRoughness.g-.718)*1.56,-.18,.26);
          float glint=pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(vViewPosition)))),.95);
          // Glossy satin floats change orientation above the matte
          // ground. Fine threads catch light across the woven motifs.
          float strand=dot(sin(6.283185*warp)*visibility,vec2(.58,.42));
          diffuseColor.rgb*=vec3(.969,.964,.953)+figure*(.97-2.19*glint)+.091*strand;
          roughnessFactor=clamp(roughnessFactor-1.06*figure+.06*strand,.32,.9);
        ` : ""}
      `);
    };
    return m;
  }
  function matFinish(name,color,vertices=false){
    const kind=matScans[name];
    const m=["brocade","plain-silk","floral-twill","linen"].includes(kind) ? cloth(kind,color) :
      new T.MeshStandardMaterial({...surface(kind,.34),color,roughness:.96});
    m.vertexColors=vertices;
    return m;
  }
  function boxInterior(g,s) {
    const width=s.innerW,height=s.innerH;
    // The riser occupies the opening. Retain the visible reveal underneath
    // a floating sheet, but never put a second board behind flush paper.
    const inset=spacerInset(s);
    const blockW=s.w-2*inset,blockH=s.h-2*inset;
    const floor=s.isMirror ? {x:0,y:0,w:s.w,h:s.h} : {x:s.frameX,y:s.frameY,w:width,h:height};
    if(floor.w>blockW || floor.h>blockH){
      putMesh(g,"box-backboard",openPanel({w:blockW,h:blockH},floor,s.boxFloorZ,matPitch(s.matMaterial,s.matScale)),
        matFinish(s.matMaterial,s.matColor));
    }
    // Ring normals on the interior face point into the cavity; offset the joints by 0.2 mm.
    const lining=.0002, returnDepth=s.glassZ-s.boxFloorZ;
    putMesh(g,"box-liner",mitredRing(width+2*lining,height+2*lining,lining,returnDepth,s.boxFloorZ,
      [[0,1],[1,1],[1,0]],matPitch(s.linerMaterial,s.matScale)),matFinish(s.linerMaterial,s.linerColor,true));
    if(s.floatLift>0) {
      const block=putMesh(g,"box-spacer",openSupport(blockW,blockH,s.floatLift),
        new T.MeshStandardMaterial({color:s.matColor,roughness:.96}));
      // The riser sides can be less than one pixel wide at a grazing angle.
      // At an MSAA edge, extrapolating their log depth to a pixel centre
      // outside the triangle can pull them through the sheet. Interpolate
      // inside the covered samples, preserving visibility from the side.
      block.material.onBeforeCompile=shader=>{
        for(const stage of ["vertex","fragment"]){
          const key="logdepthbuf_pars_"+stage;
          shader[stage+"Shader"]=shader[stage+"Shader"].replace("#include <"+key+">",
            T.ShaderChunk[key].replace("varying float vFragDepth","centroid varying float vFragDepth"));
        }
      };
      block.position.z=s.boxFloorZ+s.floatLift/2;
    }
    const edge=putMesh(g,"artwork-support",openSupport(s.w,s.h,s.paperThickness),
      new T.MeshStandardMaterial({color:0xc8bca6,roughness:.91}));
    edge.position.z=s.faceZ-s.paperThickness/2;
    const margin=Math.max(s.matLeft,s.matRight,s.matTop,s.matBottom);
    if(margin>0 && s.floatLift>0) {
      const spread=Math.min(margin/5,.0017+s.floatLift*.42);
      const shadow=softShadow(g,"box-paper-shadow",s.w,s.h,spread,.36,
        s.boxFloorZ+Math.min(.0003,s.floatLift/2),Math.min(spread,s.floatLift*.24));
      shadow.renderOrder=1;
    }
  }
  function glazing(g,s) {
    if(s.glazing==="無罩")return;
    const anti=s.glazing==="低反射玻璃";
    // A thin dielectric surface on the glazing rebate. Fresnel rises as the viewer walks past.
    const glass=new T.MeshPhysicalMaterial({color:0xe6e9e9,metalness:0,ior:anti?1.52:1.49,roughness:anti ? .145 : .068,
      clearcoat:anti?.18:1,clearcoatRoughness:anti ? .16 : .04,envMapIntensity:anti ? .84 : 1.32,
      transparent:true,opacity:anti ? .009 : .042,depthWrite:false});
    // The nearby windows have appreciable parallax. Trace the reflected
    // ray to the actual bays, sharing the wall's daylight and court geometry.
    glass.customProgramCacheKey=()=>westWindow?"glazing-west":"glazing-room";
    glass.onBeforeCompile=shader=>{
      if(westWindow) {
        const {plane,halfLength,pitch,openingWidth,tint,level}=westWindow;
        shader.uniforms.glassBays={value:new T.Vector4(plane,halfLength,pitch,openingWidth)};
        shader.uniforms.courtColour=tint;
        shader.uniforms.courtLight=level;
        shader.fragmentShader="#define WEST_COURT\nuniform vec4 glassBays; uniform vec3 courtColour; uniform float courtLight;\n"+shader.fragmentShader;
      }
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        float angle=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float residual=smoothstep(.005,.04,opacity);
        diffuseColor.a+=mix(.26,.42,residual)*pow(angle,4.);
        #ifdef USE_ENVMAP
          vec3 room=getIBLRadiance(normalize(vViewPosition),normal,.155);
          outgoingLight=mix(outgoingLight,room*1.45,.83);
          diffuseColor.a+=mix(.014,.068,residual)*smoothstep(.33,1.,max(room.r,room.g));
        #endif
        #ifdef WEST_COURT
          vec3 eye=normalize(vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          vec3 pt=cameraPosition-inverseTransformDirection(eye,viewMatrix)*length(vViewPosition);
          float run=(pt.x-glassBays.x)/max(.04,-ray.x);
          vec2 hit=pt.yz+ray.yz*run;
          float bay=mod(hit.y+glassBays.y,glassBays.z)-.5*glassBays.z;
          float edge=min(.5*glassBays.w-.075-abs(bay),min(hit.x-1.274,2.904-hit.x));
          edge=min(edge,glassBays.y-abs(hit.y));
          float softness=.014+.004*run;
          float pane=smoothstep(-softness,softness,edge)*smoothstep(.08,.24,-ray.x);
          pane*=.35+.65*smoothstep(.008,.028+softness,abs(bay+.15*glassBays.w));
          float glint=pane*clamp(courtLight,0.,1.)*smoothstep(1.2,2.95,hit.x);
          outgoingLight=mix(outgoingLight,courtColour*1.65,glint);
          diffuseColor.a+=glint*(opacity+mix(.031,.075,residual)*angle);
        #endif
        outgoingLight*=mix(mix(vec3(.86,.96,1.),vec3(.94,1.,.90),angle),vec3(1.),residual);
        #include <opaque_fragment>`);
    };
    projectRoom(glass,room);
    const cover=putMesh(g,"frame-glazing",panel(s.innerW,s.innerH,s.glassZ,[1,1]),glass);
    cover.renderOrder=2; cover.castShadow=cover.receiveShadow=false;
    cover.raycast=()=>{};
    // Polished edge in the rebate, no second surface across the artwork.
    const thickness=Math.min(.003,Math.max(0,(s.glassZ-s.faceZ)*.65));
    if(thickness>.0002){
      const edge=new T.MeshStandardMaterial({color:0x94afa4,metalness:.18,roughness:.17,transparent:true,opacity:.38,depthWrite:false});
      const strip=putMesh(g,"glazing-edge",mitredRing(s.innerW,s.innerH,.0007,thickness,s.glassZ-thickness,
        [[0,0],[0,1],[1,1],[1,0]],[1,1]),edge);
      strip.position.set(s.frameX,s.frameY,0);
      strip.castShadow=strip.receiveShadow=false;strip.raycast=()=>{};
    }
  }
  function board(g,s) {
    const t=s.boardThickness, metal=s.boardMaterial==="鋁複合板", ply=s.boardMaterial==="木質板";
    if(s.wallStandoff>0) {
      const inset=Math.min(.065,s.w*.16,s.h*.16);
      const cleat=putMesh(g,"board-cleat",openSupport(s.w-2*inset,s.h-2*inset,s.wallStandoff),
        new T.MeshStandardMaterial({color:0x383b3a,metalness:.42,roughness:.74}));
      cleat.position.z=s.panelWallZ+s.wallStandoff/2;
    }
    const geo=openSupport(s.w,s.h,t);
    const edge=new T.MeshStandardMaterial({color:s.boardEdgeColor,roughness:metal ? .56 : ply ? .80 : .97,metalness:metal ? .19 : 0});
    if(metal || ply) {
      const uniforms={panelThickness:{value:t},panelSkin:{value:Math.min(.0003,t*.12)}};
      edge.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,uniforms);
        shader.vertexShader="varying float edgeZ;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nedgeZ=position.z;");
        shader.fragmentShader="varying float edgeZ;uniform float panelThickness;uniform float panelSkin;\n"+shader.fragmentShader.replace("#include <color_fragment>",
          metal ? `#include <color_fragment>
            float d=panelThickness*.5-abs(edgeZ),aa=max(.00001,fwidth(edgeZ));
            float skin=1.-smoothstep(panelSkin-aa,panelSkin+aa,d);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.56,.57),skin*.82);` :
          `#include <color_fragment>
            float z=edgeZ/.0013,coverage=1.-smoothstep(.15,.65,fwidth(z));
            diffuseColor.rgb*=1.-coverage*(.08+.075*cos(6.283185*z));`);
      };
      edge.customProgramCacheKey=()=>metal ? "acm-cut" : "ply-cut";
    }
    const support=putMesh(g,"board-support",geo,edge);
    support.position.z=s.backZ+t/2;
    if(!s.isAcrylic)return;
    const gloss=s.surfaceSheen, rough=.35-.315*gloss;
    const acrylic={metalness:0,ior:1.49,roughness:rough,clearcoat:1,
      clearcoatRoughness:rough*.7,envMapIntensity:.8+1.4*gloss,transparent:true,depthWrite:false};
    const polish=new T.MeshPhysicalMaterial({...acrylic,color:0xd1e2e1,opacity:.55,side:T.DoubleSide});
    const bevel=Math.min(.0004,s.acrylicThickness*.085);
    const edges=putMesh(g,"acrylic-edges",mitredRing(s.w,s.h,bevel,s.acrylicThickness,s.faceZ,
      [[0,0],[0,1-bevel/s.acrylicThickness],[1,1]],[1,1]),polish);
    edges.renderOrder=1;
    const cover=new T.MeshPhysicalMaterial({...acrylic,color:0xdce6e5,opacity:.006+.023*gloss});
    // One reflection pass uses the same room probe as the frames. A directly viewed print stays clear.
    cover.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        diffuseColor.a+=.16*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        #include <opaque_fragment>`);
    };
    const face=putMesh(g,"acrylic-face",panel(s.w,s.h,s.frontZ,[1,1]),cover);
    face.renderOrder=2;
    for(const clear of [edges,face]){clear.castShadow=clear.receiveShadow=false;clear.raycast=()=>{};}
  }
  function frame(g,s) {
    const {w,h,mat,frameWidth:f,faceZ,backZ,depth}=s;
    // A solid support is visible along the edges when the work is hung without a frame.
    if(s.isBox)boxInterior(g,s);
    else {
      const boardDepth=Math.max(.0004,faceZ-backZ);
      const board=putMesh(g,"artwork-support",openSupport(w,h,boardDepth),
        new T.MeshStandardMaterial({color:mat ? s.matColor : "#a49a82",roughness:.9}));
      board.position.z=faceZ-boardDepth/2;
    }
    if(s.isMirror) {
      const kind=weaveMaps[s.silkPattern],pitch=period[kind], silk=cloth(kind,s.silkColor);
      const z=s.isBox ? s.boxFloorZ : faceZ;
      mirrorBands(s,(color,x,y,width,height,layer,part)=>{
        const geo=panel(width,height,z,pitch);
        const uv=geo.attributes.uv;
        // The two ends come from a separately cut strip across the grain.
        if(part==="ends")for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)+.22,-uv.getX(i));
        putMesh(g,"mirror-"+part,geo.translate(x,y,0),silk);
      });
      if(!s.isBox && !f) {
        const skin=Math.min(.004,depth);
        const base=putMesh(g,"mirror-support",openSupport(s.innerW,s.innerH,skin),
          new T.MeshStandardMaterial({color:s.silkColor,roughness:.86}));
        base.position.z=z-skin/2;
      }
    } else if((s.matLeft || s.matRight || s.matTop || s.matBottom) && !s.isBox) {
      // Two separately cut bevels. The lower board sits inside the outer
      // opening. Keep the front of both layers below the glazing rebate.
      const edge=s.linerWidth;
      const zRoom=Math.max(0,(s.glazing==="無罩"?s.frontZ:s.glassZ)-s.faceZ-.00025);
      const thickness=Math.min(s.matBevel,zRoom/(edge?2:1));
      function cut(name,spec,material,color){
        const margins=[spec.matLeft,spec.matRight,spec.matTop,spec.matBottom].filter(x=>x>0);
        if(!margins.length)return 0;
        const bevel=Math.min(thickness,Math.min(...margins)*.46);
        putMesh(g,name,cutMat(spec,matPitch(material,s.matScale),bevel),matFinish(material,color,true));
        return bevel;
      }
      const raised=edge?cut("mat-liner",{...s,matTop:edge,matBottom:edge,matLeft:edge,matRight:edge},
        s.linerMaterial,s.linerColor):0;
      cut("matboard",{...s,w:s.w+2*edge,h:s.h+2*edge,faceZ:s.faceZ+raised,
        matTop:s.matTop-edge,matBottom:s.matBottom-edge,matLeft:s.matLeft-edge,matRight:s.matRight-edge},
        s.matMaterial,s.matColor);
    }
    if(f){frameRail(g,s);shadeRecess(g,s);}
    if(s.frameX || s.frameY) {
      for(const name of ["frame-rail","frame-glazing","box-liner"]) {
        const part=g.getObjectByName(name);
        if(part)part.position.set(s.frameX,s.frameY,part.position.z);
      }
    }
  }
  function frameRail(g,s){
    const {frameWidth:f,backZ,depth}=s;
    glazing(g,s);
    const metal=s.frame==="金屬框",film=s.surfaceCover==="包膜",gloss=s.surfaceSheen;
    const veneer=s.woodGrain ? veneers[s.woodSpecies] : null;
    const filmMaps={"素色":null,"髮絲紋":"brush","織紋":"linen"};
    const grain={"原材紋理":"brush","髮絲紋":"brush","霧砂":"sand","槌目":"hammer","細凹槽":"reed","素面":null};
    const kind=veneer?.id ?? (film ? filmMaps[s.filmPattern] : grain[s.railTexture]);
    const tile=veneer ? grainTile(s) : (period[kind] || [1,1]).map(v=>v*s.railScale);
    const metalRough={"鋁合金":.70,"黃銅":.63,"不鏽鋼":.53,"黑鈦":.55,"紅銅":.61,"香檳鋁":.68}[s.metalFinish];
    const roughTop=metal && !film ? metalRough : .89;
    const reliefStrength=veneer ? (film ? .22 : .64)*s.grainRelief : film ? .24 : ["reed","hammer"].includes(kind) ? .95 : (metal ? .38 : .51);
    // Patina warms the finish and softens the lacquer. No baked scratches,
    // plank seams or painted wear on a new frame.
    const age=s.frameAge;
    const stain=new T.Color(railColor(s));
    const m=new T.MeshPhysicalMaterial({...surface(kind,reliefStrength),
      color:stain,vertexColors:true,roughness:Math.min(1,roughTop-(roughTop-.13)*gloss+.16*age),
      metalness:film ? (kind==="brush" ? .58 : .02) : metal ? .88-.25*age : .025,
      clearcoat:(film ? .54+.42*gloss : metal ? .06 : .15+.47*gloss)*(1-.68*age),
      clearcoatRoughness:.64-.58*gloss+.20*age,
      // The sheen stretches down the grain on each separate rail.
      anisotropy:kind==="brush" ? .45 : veneer&&!film ? .34 : 0,
      anisotropyRotation:veneer?.vertical ? Math.PI*.5 : 0,
      envMapIntensity:metal && !film ? 1.72 : 1.05});
    m.customProgramCacheKey=()=>veneer ? "rail-veneer" : "rail-"+String(kind);
    if(veneer)m.onBeforeCompile=shader=>{
      // Widen dark fibres by sampling across them and narrow them by
      // favouring lighter neighbours. Leave the physical pitch untouched.
      const width=s.grainWidth-1;
      const shift=(1.42+1.58*Math.abs(width))/2048;
      shader.uniforms.grainStep={value:new T.Vector2(veneer.vertical?shift:0,veneer.vertical?0:shift)};
      shader.uniforms.grainMean={value:new T.Color(veneer.mean)};
      shader.uniforms.grainTone={value:new T.Vector2(width,s.grainStrength*(1+.2*age))};
      shader.fragmentShader="uniform vec2 grainStep, grainTone;\nuniform vec3 grainMean;\n"+
        shader.fragmentShader.replace("#include <map_fragment>",`
          vec3 wood = texture2D(map,vMapUv).rgb;
          vec3 a = texture2D(map,vMapUv-grainStep).rgb;
          vec3 b = texture2D(map,vMapUv+grainStep).rgb;
          if (grainTone.x != 0.0) {
            vec3 edge = grainTone.x > 0.0 ? min(wood,min(a,b)) : max(wood,max(a,b));
            wood = mix(wood,edge,abs(grainTone.x)*.92);
          }
          // Carry the pores of the actual veneer through the stain.
          // The difference decays naturally into the same mip level.
          vec3 pore=(wood-.5*(a+b))/grainMean;
          vec3 fibre=wood/grainMean-1.;
          diffuseColor.rgb*=clamp(1.+(fibre+.8*pore)*grainTone.y,.39,1.8);
        `).replace("#include <roughnessmap_fragment>",`
          #include <roughnessmap_fragment>
          float valley=dot(fibre+1.6*pore,vec3(.23,.68,.09));
          roughnessFactor=clamp(roughnessFactor-.104*grainTone.y*valley,.12,.98);
        `);
    };
    else if(kind)m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
        #include <map_fragment>
        diffuseColor.rgb*=clamp(1.+(sampledDiffuseColor.rgb-vec3(${kind==="brush"?".86":".70"}))*.83,.52,1.33);
      `);
    };
    // Fine finish undulations follow the grain under the varnish.
    if(veneer && m.normalMap){
      m.clearcoatNormalMap=m.normalMap;
      m.clearcoatNormalScale.copy(m.normalScale).multiplyScalar(.18+.16*age);
      m.clearcoatRoughnessMap=m.roughnessMap;
    }
    projectRoom(m,room);
    putMesh(g,"frame-rail",mitredRing(s.width,s.height,f,depth,backZ,
      frameProfiles[s.profile],tile,s.profile==="浮框",veneer,metal&&!film?.00055:.00135),m);
  }
  function scroll(g,s) {
    const sw=s.scrollWidth, h=s.h, z=s.faceZ, top=s.head, foot=s.foot;
    const kind=weaveMaps[s.silkPattern], tile=period[kind];
    const cuts=[];
    scrollBands(s,(color,x,y,w,h)=>cuts.push({color,l:x-w/2,r:x+w/2,b:y-h/2,t:y+h/2}));
    function ribbon(l,r,b,t,tone){
      if(r>l && t>b)cuts.push({l,r,b,t,tone,color:s.silkColor});
    }
    const selvedge=Math.min(.0045,s.mat*.33);
    for(const side of [-1,1]){
      const line=side*(sw/2-selvedge/2), lip=side*(s.w/2+selvedge*.5);
      ribbon(line-selvedge/2,line+selvedge/2,foot,top,.62);
      ribbon(lip-selvedge/2,lip+selvedge/2,-h/2,h/2,1.24);
      const x=side*(s.w/2+selvedge*1.4);
      ribbon(x-selvedge*.32,x+selvedge*.32,-h/2,h/2,.44);
    }
    const inner=Math.min(.006,s.topBorder/3,s.bottomBorder/3);
    ribbon(-sw/2,sw/2,h/2,h/2+inner,1.25);
    ribbon(-sw/2,sw/2,h/2+inner,h/2+1.5*inner,.49);
    ribbon(-sw/2,sw/2,-h/2-inner,-h/2,1.15);
    ribbon(-sw/2,sw/2,-h/2-1.5*inner,-h/2-inner,.44);
    const strips=new Map();
    const step=Math.max(.012,sw/54,s.scrollHeight/94);
    // Gravity tensions the sheet between the batten and lower roller.
    // Let the unbacked margins curl, with zero displacement at the paper
    // seam and at the roller so the image can always remain a flat scan.
    const smooth=x=>T.MathUtils.smoothstep(x,0,1);
    const give=Math.min(.006,s.depth*.19,.011*sw);
    function drape(x,y){
      const sideGap=Math.abs(x)-s.w/2,endGap=Math.abs(y)-h/2;
      const free=smooth(Math.max(sideGap,endGap)/.061);
      const slack=smooth(Math.min(top-y,y-foot)/.082);
      const edge=Math.max(0,sw/2-Math.abs(x));
      const curl=Math.exp(-edge/.029)*(.84+.23*Math.sin(y*8.1+2*x));
      const pull=Math.exp(-Math.min(top-y,y-foot)/.164);
      const ripple=Math.sin(33*x+.74*Math.sin(y*4.2))+.31*Math.sin(x*56+y*7.1);
      const sag=Math.cos(x*5.7+y*2.8);
      return give*free*slack*(.34*ripple*pull-.92*curl+.32*sag);
    }
    cutSheet(s,[-sw/2,sw/2,foot,top],cuts,(patch,points)=>{
      const color=patch?.color||s.silkColor;
      if(!strips.has(color))strips.set(color,shapeBuffer());
      const tones=[],uv=[];
      const corners=points.map(([x,y])=>{
        const edge=sw/2-Math.abs(x),end=Math.min(top-y,y-foot);
        const seam=Math.exp(-edge/.011),fold=Math.exp(-end/.023);
        const ripple=Math.sin(48*x+.72*Math.sin(y*4.7))+.4*Math.sin(x*102+y*3.2);
        tones.push((patch?.tone||1)*(1.-.19*seam-.29*fold+.011*ripple));
        uv.push([(x+.043)/tile[0],(y+.142)/tile[1]]);
        return [x,y,z+drape(x,y)];
      });
      strips.get(color).quad(corners,uv,tones);
    },step);
    for(const [color,strip] of strips){
      const silk=cloth(kind,color);silk.vertexColors=true;
      const sheet=strip.geometry(),{position,normal}=sheet.attributes;
      // A single continuous normal across separately cut bands keeps
      // glancing light from picking out the tessellation of the cloth.
      const delta=.003;
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i);
        normal.setXYZ(i,drape(x-delta,y)-drape(x+delta,y),drape(x,y-delta)-drape(x,y+delta),2*delta);
      }
      sheet.normalizeNormals();
      putMesh(g,color===s.silkColor?"scroll-silk":"scroll-bands",sheet,silk);
    }
    const radius=s.rodDiameter/2;
    if(radius<=0)return;
    const copper=s.rodMaterial==="銅軸",lacquer=s.rodMaterial==="漆軸";
    const shaft=new T.MeshPhysicalMaterial({...surface(copper ? "brush" : lacquer ? null : woodMaps[s.woodSpecies],.29),
      color:s.rodColor,roughness:copper ? .36 : lacquer ? .19 : .48,metalness:copper ? .84 : .03,
      clearcoat:lacquer ? .93 : .28,clearcoatRoughness:lacquer ? .12 : .37,envMapIntensity:1.25});
    // Turn the spindle along the grain of the stock. Lathe defaults pack
    // a whole plank into a few cm and stretch the texture at every bead.
    function turnedUV(geo,r){
      if(lacquer)return geo;
      const {uv,position}=geo.attributes,[along,across]=period[copper?"brush":woodMaps[s.woodSpecies]]||period.walnut;
      for(let i=0;i<uv.count;i++){
        const u=uv.getX(i);
        uv.setXY(i,.325+position.getY(i)/along,.47+(u-.5)*2*Math.PI*r/across);
      }
      return geo;
    }
    const crossbar=turnedUV(new T.CylinderGeometry(s.battenHeight/2,s.battenHeight/2,sw,20),s.battenHeight/2).rotateZ(Math.PI/2);
    const batten=putMesh(g,"scroll-batten",crossbar,shaft);
    batten.position.set(0,top,z+.001);
    // Seam at the back, match the warp and the pattern phase exactly at
    // the lower tangent. +Y on the cylinder becomes -X after rotation.
    const roller=putMesh(g,"scroll-roller",new T.CylinderGeometry(radius,radius,sw,40,1,false,-Math.PI),cloth(kind,s.silkColor));
    const uv=roller.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      uv.setXY(i,((.5-v)*sw+.043)/tile[0],(foot+.142+(u-.5)*2*Math.PI*radius)/tile[1]);
    }
    roller.rotation.z=Math.PI/2;
    // The textile continues around the front of the roller.
    roller.position.set(0,foot,Math.max(s.backZ+radius,z-radius));
    const fittings=new T.MeshStandardMaterial({color:0xb39560,metalness:.69,roughness:.4});
    const cords=new T.MeshStandardMaterial({...surface("braid",1.24),color:0xb59961,roughness:.62});
    const suspension=new T.Group();
    suspension.name="scroll-suspension";
    suspension.visible=false;
    g.add(suspension);
    const pinProfile=[[0,-.5],[.011,-.5],[.011,-.43],[.010,-.395],[.007,-.36],[.006,-.31],
      [.006,.17],[.007,.205],[.0105,.24],[.011,.27],[.011,.32],[.01035,.35],[.011,.38],
      [.011,.41],[.010,.46],[.007,.485],[.004,.49],[.003,.46],[.002,.436],[0,.436]];
    const hook=putMesh(suspension,"scroll-pin",new T.LatheGeometry(pinProfile.map(([r,t])=>new T.Vector2(r,t)),32),fittings);
    hook.rotation.x=Math.PI/2;
    for(const side of [-1,1]){
      const ring=putMesh(g,"scroll-collar",new T.CylinderGeometry(radius*.845,radius*.845,Math.min(.005,.13*s.finialLength),24),fittings);
      ring.rotation.z=Math.PI/2;
      ring.position.set(side*(sw*.5+s.finialLength*.072),foot,roller.position.z);
      const eyelet=putMesh(suspension,"scroll-eyelet",new T.TorusGeometry(.008,.0026,10,24),fittings);
      eyelet.position.set(side*sw*.31,top+s.battenHeight*.5+.006,z);
    }
    const cord=putMesh(suspension,"braided-cord",new T.BufferGeometry(),cords);
    cord.userData.eyes=suspension.children.filter(m=>m.name==="scroll-eyelet").map(m=>m.position);
    const contour=[[0,.0],[.73,0],[.81,.035],[.82,.14],[.74,.18],[.70,.22],
      [.69,.27],[.70,.36],[.82,.48],[.88,.59],[.90,.69],[.90,.76],[.89,.79],
      [.82,.82],[.815,.845],[.856,.86],[.85,.91],[.81,.95],[.74,.984],[.64,1],
      [.57,1],[.55,.972],[.52,.965],[.49,.988],[.45,.993],[0,.993]];
    for(const side of [-1,1]) {
      const tip=putMesh(g,"scroll-finial-"+(side<0?"left":"right"),turnedUV(new T.LatheGeometry(
        contour.map(([r,x])=>new T.Vector2(radius*r,x*s.finialLength)),40),radius*.82),shaft);
      tip.rotation.z=-side*Math.PI/2;
      tip.position.set(side*sw/2,foot,roller.position.z);
    }
  }
  function album(g,s) {
    const coverStock=Math.min(.006,s.depth*.28), paperZ=s.faceZ, c=s.albumCover;
    const clothCover=cloth("linen",s.albumCoverColor), paper=new T.MeshStandardMaterial({
      ...surface("cotton",.29),color:s.albumLeafColor,roughness:.94,side:T.DoubleSide});
    const binding=putMesh(g,"album-cover",openSupport(c.w,c.h,coverStock),clothCover);
    binding.position.set(c.x,c.y,s.backZ+coverStock/2);
    const leaf=s.albumLeaves[0];
    putMesh(g,"album-cover-rim",openPanel(leaf,c,s.backZ+coverStock,period.linen),clothCover);
    const edges=paper.clone();
    edges.side=T.FrontSide;
    paper.vertexColors=true;
    // Individual folded leaves leave fine, optically filtered horizontal lines in the exposed edge.
    edges.onBeforeCompile=shader=>{
      shader.vertexShader="varying float bookZ;varying float bookEdge;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nbookZ=position.z;bookEdge=1.-abs(normal.z);");
      shader.fragmentShader="varying float bookZ;varying float bookEdge;\n"+shader.fragmentShader.replace("#include <color_fragment>",
        `#include <color_fragment>
        float line=bookZ/.00078, visibility=1.-smoothstep(.18,.76,fwidth(line));
        diffuseColor.rgb*=1.-bookEdge*visibility*(.10+.085*cos(6.283185*line));`);
    };
    for(const p of s.albumLeaves) {
      const blockBase=s.backZ+coverStock,blockHeight=Math.max(.0005,paperZ-blockBase);
      const block=putMesh(g,"album-block",openSupport(p.w,p.h,blockHeight),edges);
      block.position.set(p.x,p.y,blockBase+blockHeight/2);
      if(p.kind==="art"){
        if(s.mat>0){
          const rim=openPanel(s,p,paperZ,period.cotton);
          putMesh(g,"album-leaf",rim,paper);
        }
        continue;
      }
      const geom=new T.PlaneGeometry(p.w,p.h,28,24);
      const {position,uv}=geom.attributes,tones=[];
      for(let i=0;i<position.count;i++) {
        const x=position.getX(i), y=position.getY(i);
        let elevation=0;
        if(p.kind==="wing") {
          // The open concertina is viewed flat at the painting, with lifted concertina folds at both sides.
          const t=.5+p.side*x/p.w;
          elevation=Math.min(.050,p.w*.19)*t;
        } else if(p.kind==="facing") {
          const t=s.albumStyle==="蝴蝶裝" ? x/p.w+.5 : y/p.h+.5;
          elevation=-Math.min(.003,s.depth*.08)*(1-t)**4+.006*Math.sin(Math.PI*t);
        }
        const seamDistance=p.kind==="wing" ? p.w/2+p.side*x :
          s.albumStyle==="蝴蝶裝" ? p.w/2+x : p.h/2+y;
        const tone=1-.23*Math.exp(-seamDistance/.021);
        tones.push(tone,tone,tone);
        position.setXYZ(i,p.x+x,p.y+y,paperZ+elevation);
        uv.setXY(i,(x+p.x+.03)/period.cotton[0],(y+p.y)/period.cotton[1]);
      }
      geom.setAttribute("color",new T.Float32BufferAttribute(tones,3));
      geom.computeVertexNormals();
      putMesh(g,p.kind==="wing" ? "album-fold" : "album-leaf",geom,paper);
    }
    albumPanels(s,(color,x,y,w,h,layer,name)=>{
      if(name!=="hinge")return;
      const horizontal=s.albumStyle==="推篷裝";
      const r=s.albumGap*.47;
      const joint=putMesh(g,"album-hinge",new T.CylinderGeometry(r,r,horizontal ? w : h,16),
        new T.MeshStandardMaterial({...surface("linen",.4),color:new T.Color(s.albumCoverColor).lerp(new T.Color(s.albumLeafColor),.42),roughness:.91}));
      if(horizontal)joint.rotation.z=Math.PI/2;
      joint.position.set(x,y,paperZ-r*1.3);
    });
  }
  function handscroll(g,s) {
    const kind=weaveMaps[s.silkPattern], tile=period[kind], z=s.faceZ;
    const grand=s.handscrollStyle==="大鑲手卷";
    const paper=(color)=>new T.MeshStandardMaterial({...surface("cotton",.32),roughness:.96,color});
    const patches=new Map(),cuts=[];
    handscrollBands(s,(color,x,y,w,h,layer,part,material)=>{
      cuts.push({l:x-w/2,r:x+w/2,b:y-h/2,t:y+h/2,layer,part,color,material});
    });
    cuts.sort((a,b)=>a.layer-b.layer);
    const ground={part:"ground",color:grand?s.silkColor:s.matColor,material:grand?"silk":"cotton"};
    cutSheet(s,[s.sheetLeft,s.sheetRight,-s.handHeight/2,s.handHeight/2],cuts,(patch,corners)=>{
      const {part,color,material}=patch||ground;
      if(!patches.has(part))patches.set(part,{shape:shapeBuffer(),color,material});
      const pitch=part==="head" ? [.19,.19] : material==="silk" ? tile : period.cotton;
      patches.get(part).shape.quad(corners.map(([x,y])=>[x,y,z]),
        corners.map(([x,y])=>[(x+.073)/pitch[0],(y+.102)/pitch[1]]));
    });
    for(const [name,p] of patches) {
      const material=p.material==="silk" ? cloth(kind,p.color) : paper(p.color);
      if(name==="head")material.map=map("mottled-paper","color");
      putMesh(g,"handscroll-"+name,p.shape.geometry(),material);
    }
    const radius=s.coreRadius,H=s.handHeight,zAxis=z-radius+.0006;
    const copper=s.rodMaterial==="銅軸", lacquer=s.rodMaterial==="漆軸";
    const shaft=new T.MeshPhysicalMaterial({...surface(copper ? "brush" : lacquer ? null : woodMaps[s.woodSpecies],.29),
      color:s.rodColor,roughness:lacquer ? .18 : .43,metalness:copper ? .84 : .02,
      clearcoat:lacquer ? .92 : .27,clearcoatRoughness:.26});
    const core=putMesh(g,"handscroll-core",
      new T.CylinderGeometry(radius,radius,H+2*s.endProjection,32),shaft);
    core.position.set(s.sheetLeft-radius,0,zAxis);
    const wrap=putMesh(g,"handscroll-cover-end",
      new T.CylinderGeometry(radius*.72,radius*.72,H,32),cloth(kind,s.accentColor));
    const uvs=wrap.geometry.attributes.uv;
    for(let i=0;i<uvs.count;i++)uvs.setXY(i,uvs.getX(i)*2*Math.PI*radius*.72/tile[0],uvs.getY(i)*H/tile[1]);
    wrap.position.set(s.sheetRight,0,z-radius*.72+.0005);
  }
  function softShadow(g,name,w,h,spread,strength,z,offset=0,roller=null) {
    const projection=name==="mount-cast";
    const border=projection ? .032+(roller?.finialLength||0):spread*3;
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{
      ...(projection?{fromLamp:{value:new T.Vector3()},axis:{value:new T.Vector3()},
        cone:{value:new T.Vector2()},magnification:{value:1},
        crossCount:{value:0},crossSource:{value:[new T.Vector4(),new T.Vector4()]},
        crossAxis:{value:[new T.Vector4(),new T.Vector4()]},originShift:{value:new T.Vector2()},relief:{value:0},
        roll:{value:new T.Vector2(roller?.finialLength||0,(roller?.rodDiameter||0)/2)}}:{}),
      size:{value:new T.Vector2(w,h)},border:{value:border},spread:{value:spread},strength:{value:strength}},
      vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 p;
      void main(){
        p=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
      fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec2 p;uniform vec2 size;uniform float spread;uniform float border;uniform float strength;
      ${projection?`
      uniform vec3 fromLamp,axis;
      uniform vec2 cone,roll;
      uniform float magnification,relief;
      uniform vec2 originShift;
      uniform vec4 crossSource[2],crossAxis[2];
      uniform int crossCount;
      ${wallBeam}
      float trackLux(vec3 ray,vec3 aim,float cutoff,float power){
        float r2=max(.01,dot(ray,ray));
        vec3 dir=ray*inversesqrt(r2);
        float range=clamp(1.-r2*r2/(144.*144.),0.,1.);
        return wallBeam(dot(aim,dir),cutoff)*max(0.,-dir.z)*power*range*range/r2;
      }

      #ifdef MULTI_LENS
        uniform vec4 offsetPower[MULTI_LENS];
        uniform vec3 lensRay[MULTI_LENS];
      #endif
      `:""}
      float boxEdge(vec2 q){
        return length(max(q,0.))+min(max(q.x,q.y),0.);
      }
      ${projection?`
      float silhouette(vec2 at,float blur,float pixelFootprint){
        float d=boxEdge(abs(at)-size*.5);
        if(roll.y>0.)d=min(d,boxEdge(abs(at+vec2(0.,size.y*.5))-vec2(size.x*.5+roll.x,roll.y)));
        // Directly image the lens and its broader frosted collar. The
        // penumbra opens as the work stands farther off the wall.
        float core=blur+pixelFootprint;
        float rim=3.6*blur+pixelFootprint;
        return 1.-.64*smoothstep(-core,core,d)-.36*smoothstep(-rim,rim,d);
      }
      `:""}
      void main(){
        #include <logdepthbuf_fragment>
        vec2 at=p*(size+2.*border);
        float d=boxEdge(abs(at)-size*.5);
        ${projection?`
        vec3 ray=fromLamp+vec3(at*magnification,0.);
        float pixelFootprint=.53*length(fwidth(at));
        float sum=0.,shade=0.;
        #ifdef MULTI_LENS
        for(int i=0;i<MULTI_LENS;i++){
          vec4 lens=offsetPower[i];
          vec3 r=ray-lens.xyz;
          float lux=trackLux(r,lensRay[i],cone.x,lens.w);
          vec2 q=at+lens.xy*((magnification-1.)/magnification);
          float blur=spread*min(3.,length(r)/max(.16,-r.z));
          shade+=lux*silhouette(q,blur,pixelFootprint);
          sum+=lux;
        }
        #else
        sum=trackLux(ray,axis,cone.x,strength);
        shade=sum*silhouette(at,spread*min(3.,length(ray)/max(.16,-ray.z)),pixelFootprint);
        #endif
        vec2 receiver=originShift+at*magnification;
        for(int i=0;i<2;i++){
          if(i>=crossCount)break;
          vec4 lens=crossSource[i];
          vec3 r=vec3(receiver,0.)-lens.xyz;
          float lux=trackLux(r,crossAxis[i].xyz,crossAxis[i].w,lens.w);
          float t=relief/lens.z;
          vec2 q=mix(receiver,lens.xy,t);
          float blur=(.00072+.071*t)*min(3.,length(r)/lens.z);
          shade+=lux*silhouette(q,blur,pixelFootprint);
          sum+=lux;
        }
        float a=.63*shade/(2.22+sum);
        gl_FragColor=vec4(.003,.004,.006,a);
        `:`
        float a=strength*(1.-smoothstep(-spread,spread*2.,d));gl_FragColor=vec4(.004,.003,.002,a);
        `}
        #include <colorspace_fragment>
      }`});
    const shadow=putMesh(g,name,new T.PlaneGeometry(w+border*2,h+border*2),material);
    shadow.castShadow=shadow.receiveShadow=false;
    shadow.position.set(offset,-offset*1.7,z);
    return shadow;
  }
  function contact(g,s,a) {
    const openScroll=s.isScroll;
    const w=openScroll ? s.scrollWidth : s.width,h=openScroll ? s.scrollHeight : s.height;
    const spread=.003+Math.min(.08,Math.max(0,.07+s.backZ+(a.z||0))*.59+s.depth*.105);
    const wallZ=s.isBoard ? s.panelWallZ+.00018 : -.067;
    const shadow=softShadow(g,"mount-contact",w,h,spread,.24,wallZ-(a.z||0));
    shadow.userData.wallZ=wallZ;
    shadow.position.x+=(s.left+s.right)/2;
    if(!openScroll)shadow.position.y+=(s.top+s.bottom)/2;
    if(openScroll)shadow.position.y+=(s.head+s.foot)/2;
    const cast=softShadow(g,"mount-cast",w,h,.004,0,wallZ,0,openScroll?s:null);
    cast.userData.origin=shadow.position.clone();
  }

  // Project the front edge onto the wall from the actual spot. No shadow
  // textures or scene-wide shadow updates while dragging a grouped hanging.
  function align(group,a,ceiling,source,pinDepth=.016) {
    group.userData.recessLamp?.value.set(source.x,source.y,source.z,Math.min(1,(a.power??17)/14));
    const s=group.userData.spec,shadow=group.getObjectByName("mount-contact"),cast=group.getObjectByName("mount-cast");
    const wallZ=-.07-(a.z||0),lift=Math.max(0,s.frontZ-wallZ);
    // On a flush 1 mm panel, fixed offsets would project the shadow in
    // front of the artwork. Keep both shadow planes inside the air gap.
    const gap=Math.max(0,s.faceZ-wallZ);
    shadow.position.z=wallZ+Math.min(.001,gap*.23);
    cast.position.copy(cast.userData.origin);
    cast.position.z=wallZ+Math.min(.0016,gap*.4);
    const beam=Math.min(.16,lift/Math.max(.2,source.z-s.frontZ));
    cast.position.x-=beam*(source.x-cast.userData.origin.x);
    cast.position.y-=beam*(source.y-cast.userData.origin.y);
    cast.scale.set(1+beam,1+beam,1);
    const u=cast.material.uniforms;
    u.fromLamp.value.copy(cast.position).sub(source);
    u.relief.value=lift;
    u.originShift.value.set(cast.position.x-cast.userData.origin.x,cast.position.y-cast.userData.origin.y);
    u.axis.value.set(-source.x,-source.y,s.faceZ-source.z).normalize();
    const angle=T.MathUtils.degToRad(Math.max(1,Math.min(89,a.angle??34)));
    u.cone.value.set(Math.cos(angle),Math.cos(angle*.15));
    u.magnification.value=1+beam;
    // Finite lens radius, projected into the unscaled mask coordinates.
    u.spread.value=.00072+.071*beam/(1+beam);
    u.strength.value=Math.max(0,a.power??17);
    shadow.material.uniforms.strength.value=.275/(1+Math.max(0,s.backZ-wallZ)*13);
    shadow.visible=gap>0 && lift<.35;
    cast.visible=shadow.visible && source.z>s.frontZ && u.strength.value>0;
    const rig=group.getObjectByName("scroll-suspension");
    if(!rig)return;
    const rise=Math.min(.162,s.scrollWidth*.149,ceiling-a.y-s.head-.073);
    rig.visible=rise>.036 && Math.abs(a.rotate||0)<.1 && lift<.22;
    if(!rig.visible)return;
    const pin=rig.getObjectByName("scroll-pin"),tip=new T.Vector3(0,s.head+rise,wallZ+pinDepth);
    pin.position.copy(tip);
    pin.scale.y=.032;
    const cord=rig.getObjectByName("braided-cord");
    // Lights and lateral position may change without changing the rig.
    if(!cord.userData.seat?.equals(tip)){
      cord.geometry.dispose();
      cord.geometry=hangCord(cord.userData.eyes,tip);
      cord.userData.seat=tip;
    }
  }
  function build(a) {
    const s=mountSpec(a), group=new T.Group();
    group.name="mount"; group.userData.spec=s;
    if(s.isBoard)board(group,s);
    else if(s.isAlbum)album(group,s);
    else if(s.isHandscroll)handscroll(group,s);
    else if(s.isScroll)scroll(group,s);
    else frame(group,s);
    group.userData.clearedFaces=protectOpening(group,s);
    contact(group,s,a);
    return group;
  }
  return {build,align,dispose(){for(const texture of textures.values())texture.dispose();textures.clear();}};
}

export function disposeMount(group) {
  const materials=new Set();
  group.traverse(o=>{o.geometry?.dispose(); if(o.material)materials.add(o.material);});
  for(const m of materials)m.dispose();
  group.removeFromParent();
}
