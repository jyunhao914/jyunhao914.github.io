// The garden uses large indexed meshes, some spanning an entire valley.
// For each camera keep consecutive *visible* runs of the same index buffer.
// No proxy copies of the leaves, changes to winding, or per-frame uploads.
// The picking mesh, exporter, sunlight and reflections see the same surfaces.
const terrain=new Set(["central-highlands","woodland-foothills","distant-timber","mountain-west-ridge","raked-court"]);
const planting=new Set(["woodland-undergrowth",
  "woodland-canopy","woodland-branches","garden-understory","garden-flower-beds",
  "forecourt-anemones","garden-outcrops","glasshouse-palm-and-fern","glasshouse-branches-and-blooms",
  "ridge-basalt-and-tree-ferns","ridge-cycads-ferns-and-rushes","trumpet-branches","cherry-branches","plum-branches"]);

// Interleave grid coordinates to keep adjacent cells close in the index stream.
function spread(n){
  n=(n|n<<4)&0x0f0f;
  n=(n|n<<2)&0x3333;
  return (n|n<<1)&0x5555;
}
function tile(T,g,land){
  const point=g.attributes.position;
  if(!g.index || point.itemSize!==3 || point.isInterleavedBufferAttribute ||
     point.normalized || g.index.count<18000 || g.groups.length || g.isInstancedBufferGeometry ||
     g.morphAttributes.position || g.drawRange.start || Number.isFinite(g.drawRange.count))return null;
  if(!g.boundingBox)g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  const size=Math.max(max.x-min.x,max.z-min.z);
  if(size<7)return null;
  const density=land?(size>100?64:16):size>45?32:size>17?16:8;
  const step=(density-.001)/(size*3);
  const v=point.array,index=g.index.array,keys=new Uint16Array(index.length/3);
  const ends=new Int32Array(density*density);
  for(let t=0;t<index.length;t+=3){
    const a=3*index[t],b=3*index[t+1],c=3*index[t+2];
    const x=(v[a]+v[b]+v[c]-min.x*3)*step;
    const z=(v[a+2]+v[b+2]+v[c+2]-min.z*3)*step;
    const key=spread(x|0)|spread(z|0)<<1;
    keys[t/3]=key;ends[key]+=3;
  }
  let total=0;
  for(let i=0;i<ends.length;i++){
    const n=ends[i];ends[i]=total;total+=n;
  }
  const sorted=new index.constructor(index.length);
  for(let i=0;i<keys.length;i++){
    const key=keys[i],to=ends[key],k=3*i;
    sorted[to]=index[k];sorted[to+1]=index[k+1];sorted[to+2]=index[k+2];
    ends[key]+=3;
  }
  // Bound the actual triangle vertices, including any crossing the tile
  // boundary. Keep a margin for the full wind displacement of the crown.
  const tiles=[];
  let start=0;
  for(const end of ends){
    if(end===start)continue;
    let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,n=Infinity,f=-Infinity;
    for(let i=start;i<end;i++){
      const offset=3*sorted[i],x=v[offset],y=v[offset+1],z=v[offset+2];
      if(x<l)l=x;if(x>r)r=x;if(y<b)b=y;if(y>t)t=y;if(z<n)n=z;if(z>f)f=z;
    }
    const box=new T.Box3(new T.Vector3(l,b,n),new T.Vector3(r,t,f)).expandByScalar(land?.07:.68);
    tiles.push({box,start,end});
    start=end;
  }
  if(tiles.length<2)return null;
  index.set(sorted);g.index.needsUpdate=true;
  const box=g.boundingBox.clone().expandByScalar(land?.07:.68);
  return {tiles,box,land,version:point.version,indexVersion:g.index.version,index:g.index,point,
    first:new Int32Array(tiles.length),last:new Int32Array(tiles.length)};
}

// Signed distance of the outermost corner of an axis-aligned box.
// Reverse the arguments for the corner closest to the negative side.
function farthest({normal:n,constant:d},l,h){
  return (n.x>=0?h.x:l.x)*n.x+(n.y>=0?h.y:l.y)*n.y+(n.z>=0?h.z:l.z)*n.z+d;
}

// Recover only the large, solid faces of the static architectural blocks.
// Every opening is preserved. Nothing is inferred from the building footprint.
function screens(T,renderer,root,atrium){
  const walls=[],active=[];
  const A=new T.Vector3(),B=A.clone(),C=A.clone(),D=A.clone();
  for(const o of [...root.children,...(atrium?.children??[])]){
    if(!["grounds","atrium"].includes(o.userData.pavilionBatch))continue;
    const g=o.geometry,p=g.attributes.position,idx=g.index?.array;
    if(!idx || g.groups.length || o.matrixWorld.determinant()<=0)continue;
    const matrix=o.matrixWorld.clone();
    for(let i=0;i+5<idx.length;i+=6){
      const k=idx[i];
      if(idx[i+1]!==k+2||idx[i+2]!==k+1||idx[i+3]!==k+2||idx[i+4]!==k+3||idx[i+5]!==k+1)continue;
      A.fromBufferAttribute(p,k).applyMatrix4(matrix);
      B.fromBufferAttribute(p,k+2).applyMatrix4(matrix);
      C.fromBufferAttribute(p,k+3).applyMatrix4(matrix);
      D.fromBufferAttribute(p,k+1).applyMatrix4(matrix);
      if(A.distanceToSquared(B)<4||A.distanceToSquared(D)<4)continue;
      const area=A.distanceTo(B)*A.distanceTo(D);
      if(area<13||!A.clone().add(C).equals(B.clone().add(D)))continue;
      const points=[A.clone(),B.clone(),C.clone(),D.clone()];
      const face=new T.Plane().setFromCoplanarPoints(A,B,C);
      walls.push({o,matrix,points,face,area,index:g.index,indexVersion:g.index.version,point:p,version:p.version,
        centre:A.clone().lerp(C,.5),
        box:new T.Box3().setFromPoints(points),sides:points.map(()=>new T.Plane())});
    }
  }
  const eye=new T.Vector3(),pv=new T.Matrix4(),f=new T.Frustum();
  let frame=-1,lastCamera;
  function prepare(camera,scene){
    if(camera.isArrayCamera || !camera.isPerspectiveCamera || renderer.getRenderTarget() || root.parent!==scene ||
       !scene?.visible || scene.overrideMaterial || renderer.clippingPlanes.length)return false;
    if(lastCamera===camera&&frame===renderer.info.render.frame)return active.length!==0;
    frame=renderer.info.render.frame;lastCamera=camera;
    active.length=0;
    eye.setFromMatrixPosition(camera.matrixWorld);
    f.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const wall of walls){
      const {o,face,box,points,centre,sides}=wall,g=o.geometry,m=o.material;
      const d=face.distanceToPoint(eye);
      if(d<camera.near+.1 || !f.intersectsBox(box) || !o.visible || !o.parent?.visible || !o.layers.test(camera.layers) ||
         o.parent.parent!==scene || !m.visible || m.transparent || !m.depthWrite || !m.colorWrite ||
         !m.isMeshStandardMaterial || m.wireframe || m.alphaHash || m.displacementMap ||
         m.side===T.BackSide || m.alphaTest || m.clippingPlanes || !wall.matrix.equals(o.matrixWorld) ||
         g.drawRange.start || Number.isFinite(g.drawRange.count) || g.index!==wall.index ||
         g.attributes.position!==wall.point || wall.index.version!==wall.indexVersion || wall.point.version!==wall.version)continue;
      const distance=eye.distanceTo(centre);
      wall.score=wall.area*d/(distance*distance*distance);
      if(wall.score<.004)continue;
      for(let i=0;i<4;i++){
        const side=sides[i].setFromCoplanarPoints(eye,points[i],points[(i+1)%4]);
        if(side.distanceToPoint(centre)>0)side.negate();
      }
      active.push(wall);
    }
    active.sort((a,b)=>b.score-a.score);
    if(active.length>28)active.length=28;
    return active.length!==0;
  }
  // Broad phase per draw. Only walls whose shadow volume intersects
  // the parent box need to be tested for the individual tiles. Stay
  // strictly inside one solid face, never join two partial occluders.
  const crossing=[];
  function classify({min:l,max:h}){
    crossing.length=0;
    next:for(const wall of active){
      if(farthest(wall.face,h,l)>=-.05)continue;
      let inside=farthest(wall.face,l,h)<-.05;
      for(let j=0;j<4;j++){
        const plane=wall.sides[j];
        if(farthest(plane,h,l)>=-.05)continue next;
        if(farthest(plane,l,h)>=-.05)inside=false;
      }
      if(inside)return true;
      crossing.push(wall);
    }
    return false;
  }
  function hidden({min:l,max:h},subset=active){
    check:for(const wall of subset){
      if(farthest(wall.face,l,h)>=-.05)continue;
      for(let j=0;j<4;j++)if(farthest(wall.sides[j],l,h)>=-.05)continue check;
      return true;
    }
    return false;
  }
  return {prepare,hidden,classify,crossing};
}

// The same geometry is also used by the separate sun and sky scenes.
// Use the renderer's normal group submission for each surviving run so
// the regular materials, depth variants and attributes remain in use.
export function gardenSightlines(T,renderer,root,grass){
  if(!renderer?.isWebGLRenderer)return;
  const meshes=new WeakMap(),pv=new T.Matrix4(),mvp=new T.Matrix4(),view=new T.Frustum();
  const previous=renderer.renderBufferDirect,range={start:0,count:0,materialIndex:0};
  function register(o){
    if(!o.isMesh || o.isInstancedMesh || o.material.transparent || o.userData.pavilionBatch)return;
    const land=terrain.has(o.name)||o===grass;
    if(!land&&!planting.has(o.name))return;
    const g=o.geometry;
    if(!meshes.has(g))meshes.set(g,tile(T,g,land));
  }
  root.traverse(register);
  // The far terrain arrives asynchronously.
  function added({child}){register(child);}
  root.addEventListener("childadded",added);
  const atrium=root.parent?.getObjectByName("lobby-interior");
  const sky=atrium?.getObjectByName("park-sky-and-canopy"),skyOrder=sky?.renderOrder;
  // The dome encloses the entire relief. Shade it last in the opaque
  // queue so the depth buffer can reject pixels already covered by land.
  if(sky)sky.renderOrder=24;
  const barriers=screens(T,renderer,root,atrium),world=new T.Box3();
  // A narrow maple or shrub can still contain tens of thousands of
  // individual leaves, even when the entire crown fits in one tile.
  const cut=[],single=new WeakMap(),offset=new T.Vector3();
  const furniture=new Set(["lower-handrail","gallery-handrail","upper-celadon","upper-bronze-fold",
    "upper-linen","ceramic-and-foliage","pier-metal-letters","pier-direction-letters"]);
  const herd=new WeakSet();
  root.getObjectByName("prehistoric-ridge")?.traverse(o=>{
    if(o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.material.transparent)herd.add(o);
  });
  const span=new T.Box3();
  function bounds(point){
    let entry=single.get(point);
    if(!entry || entry.version!==point.version){
      const box=new T.Box3().setFromBufferAttribute(point);
      single.set(point,entry={box,version:point.version});
    }
    return entry.box;
  }
  function hiddenSingle(g,o){
    const point=g.attributes.position;
    if(o.isInstancedMesh || o.isSkinnedMesh || !point || o.material.displacementMap)return false;
    const targets=g.morphAttributes.position;
    span.copy(bounds(point));
    if(targets?.length){
      // Each herd member uses different, sometimes negative joint
      // weights. Enclose every possible vertex of this exact pose.
      if(!g.morphTargetsRelative || !o.morphTargetInfluences)return false;
      for(let i=0;i<targets.length;i++){
        const weight=o.morphTargetInfluences[i];
        if(!Number.isFinite(weight))return false;
        if(!weight)continue;
        const {min,max}=bounds(targets[i]);
        span.min.addScaledVector(weight>0?min:max,weight);
        span.max.addScaledVector(weight>0?max:min,weight);
      }
    }
    span.applyMatrix4(o.matrixWorld).expandByScalar(furniture.has(o.name) ? .08 : herd.has(o) ? .16 : .68);
    return barriers.hidden(span);
  }

  function draw(camera,scene,g,mat,o,group){
    const chunks=meshes.get(g);
    if(!chunks && (furniture.has(o.name) || meshes.has(g) || herd.has(o)) &&
       barriers.prepare(camera,scene) && hiddenSingle(g,o))return;
    if(!chunks || group || mat.wireframe || g.index!==chunks.index || g.attributes.position!==chunks.point ||
       chunks.point.version!==chunks.version || chunks.index.version!==chunks.indexVersion ||
       g.drawRange.start || Number.isFinite(g.drawRange.count) || camera.isArrayCamera)
      return previous.apply(this,arguments);
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(camera.userData.floorAperture)pv.premultiply(camera.userData.floorAperture);
    mvp.multiplyMatrices(pv,o.matrixWorld);
    view.setFromProjectionMatrix(mvp);
    // The floor uses a tilted near plane. Its logarithmic depth buffer
    // replaces the oblique far plane, so never clip against that plane.
    if(camera.isPerspectiveCamera)view.planes[4].constant=Infinity;
    const {tiles,first,last,land,box}=chunks;
    cut.length=0;
    for(const plane of view.planes){
      if(farthest(plane,box.min,box.max)<0)return;
      if(farthest(plane,box.max,box.min)<0)cut.push(plane);
    }
    // Large valley grids are broken up by the frustum. In the park,
    // a window can expose just a few cells even with the whole bed in
    // the field of view. Most plant batches use just a translation.
    let occlude=false;
    const m=o.matrixWorld.elements;
    if(!land && barriers.prepare(camera,scene) && m[0]===1&&m[5]===1&&m[10]===1&&
        !m[1]&&!m[2]&&!m[4]&&!m[6]&&!m[8]&&!m[9]){
      offset.setFromMatrixPosition(o.matrixWorld);
      if(barriers.classify(world.copy(box).translate(offset)))return;
      occlude=barriers.crossing.length>0;
    }
    if(!cut.length && !occlude)return previous.apply(this,arguments);
    let runs=0,previousEdge=-Infinity,contiguous=false;
    next:for(let i=0;i<tiles.length;i++){
      const cell=tiles[i],{min,max}=cell.box;
      for(let j=0;j<cut.length;j++)if(farthest(cut[j],min,max)<0)continue next;
      // Do not reconnect runs already separated by a large frustum
      // gap, even if blocking another tile saved a draw elsewhere.
      if(cell.start-previousEdge>2700)contiguous=false;
      previousEdge=cell.end;
      if(occlude && barriers.hidden(world.copy(cell.box).translate(offset),barriers.crossing))continue;
      // A fresh draw costs more than a small gap of invisible triangles.
      // Join short gaps. Never approximate a visible tile as invisible.
      if(runs && contiguous && cell.start-last[runs-1]<=9000)last[runs-1]=cell.end;
      else {first[runs]=cell.start;last[runs]=cell.end;runs++;}
      contiguous=true;
    }
    for(let i=0;i<runs;i++){
      range.start=first[i];range.count=last[i]-first[i];
      previous.call(this,camera,scene,g,mat,o,range);
    }
  }
  renderer.renderBufferDirect=draw;
  return ()=>{
    if(sky)sky.renderOrder=skyOrder;
    root.removeEventListener("childadded",added);
    if(renderer.renderBufferDirect===draw)renderer.renderBufferDirect=previous;
  };
}
