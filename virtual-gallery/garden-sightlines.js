// The garden uses large indexed meshes, some spanning an entire valley.
// For each camera keep consecutive *visible* runs of the same index buffer.
// No proxy copies of the leaves, changes to winding, or per-frame uploads.
// The picking mesh, exporter, sunlight and reflections see the same surfaces.
const terrain=new Set(["central-highlands","woodland-foothills","distant-timber"]);
const planting=new Set(["woodland-canopy","woodland-branches","garden-understory","garden-flower-beds",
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
  const density=land?64:size>45?32:size>17?16:8;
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
  return {tiles,index:g.index,point,first:new Int32Array(tiles.length),last:new Int32Array(tiles.length)};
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
  function added({child}){if(child.name==="central-highlands")register(child);}
  root.addEventListener("childadded",added);
  function draw(camera,scene,g,mat,o,group){
    const chunks=meshes.get(g);
    if(!chunks || group || mat.wireframe || g.index!==chunks.index || g.attributes.position!==chunks.point ||
       g.drawRange.start || Number.isFinite(g.drawRange.count) || camera.isArrayCamera)
      return previous.apply(this,arguments);
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(camera.userData.floorAperture)pv.premultiply(camera.userData.floorAperture);
    mvp.multiplyMatrices(pv,o.matrixWorld);
    view.setFromProjectionMatrix(mvp);
    // The floor uses a tilted near plane. Its logarithmic depth buffer
    // replaces the oblique far plane, so never clip against that plane.
    if(camera.isPerspectiveCamera)view.planes[4].constant=Infinity;
    const {tiles,first,last}=chunks;
    let runs=0;
    for(let i=0;i<tiles.length;i++){
      const cell=tiles[i];
      if(!view.intersectsBox(cell.box))continue;
      // A fresh draw costs more than a small gap of invisible triangles.
      // Join short gaps. Never approximate a visible tile as invisible.
      if(runs && cell.start-last[runs-1]<=2700)last[runs-1]=cell.end;
      else {first[runs]=cell.start;last[runs]=cell.end;runs++;}
    }
    for(let i=0;i<runs;i++){
      range.start=first[i];range.count=last[i]-first[i];
      previous.call(this,camera,scene,g,mat,o,range);
    }
  }
  renderer.renderBufferDirect=draw;
  return ()=>{
    root.removeEventListener("childadded",added);
    if(renderer.renderBufferDirect===draw)renderer.renderBufferDirect=previous;
  };
}
