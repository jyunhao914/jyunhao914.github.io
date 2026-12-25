// The crops are batched by row. Keep the original vertex range for a
// growing fruit only, so a full orchard needs no extra draw calls.
const storageKey="virtual-gallery.harvest.v1", ripening=30000;
export function orchardHarvest(T,orchard){
  const units=new Map(),growing=new Map();
  const point=new T.Vector3(),ray=new T.Raycaster(),local=new T.Ray(),inverse=new T.Matrix4();
  let count=0,last,previous={};
  try{previous=JSON.parse(sessionStorage.getItem(storageKey))||{};}catch{}
  function save(){
    const times=Object.fromEntries([...growing].map(([id,f])=>[id,f.pickedAt]));
    try{sessionStorage.setItem(storageKey,JSON.stringify({count,times}));}catch{}
  }
  function resize(f,size){
    if(f.size===size)return;
    const pos=units.get(f.id).patch.geometry.attributes.position;
    const start=f.first*3,end=f.end*3;
    const base=f.base??=pos.array.slice(start,end);
    if(size===1){
      pos.array.set(base,start);f.base=null;
    }else{
      const {x,y,z}=f.anchor;
      for(let i=start;i<end;i+=3){
        pos.array[i]=x+(base[i-start]-x)*size;
        pos.array[i+1]=y+(base[i-start+1]-y)*size;
        pos.array[i+2]=z+(base[i-start+2]-z)*size;
      }
    }
    // A culled row can be off camera for the entire growth cycle.
    // Keep just one pending upload until the renderer consumes it.
    const range=pos.updateRanges[0];
    if(range){
      const limit=Math.max(end,range.start+range.count);
      range.start=Math.min(start,range.start);range.count=limit-range.start;
    }else pos.addUpdateRange(start,end-start);
    pos.needsUpdate=true;
    f.size=size;
  }
  function update(now=Date.now()){
    let changed=false;
    for(const [id,f] of growing){
      const age=Math.max(0,now-f.pickedAt);
      if(age>=ripening){
        resize(f,1);f.pickedAt=0;growing.delete(id);changed=true;
      }else{
        const ratio=Math.max(0,(age-4000)/(ripening-4000));
        resize(f,ratio===0?0:.09+.9*ratio*ratio*(3-2*ratio));
      }
    }
    if(changed)save();
  }
  const now=Date.now();
  if(Number.isSafeInteger(previous.count)&&previous.count>0)count=previous.count;
  for(const patch of orchard.children){
    const pos=patch.geometry.attributes.position;
    patch.userData.fruits.forEach((f,i)=>{
      const box=new T.Box3(),id=patch.name+"-"+i;
      for(let j=f.first;j<f.end;j++)box.expandByPoint(point.fromBufferAttribute(pos,j));
      Object.assign(f,{id,box,center:box.getCenter(new T.Vector3()),label:patch.userData.label,pickedAt:0,size:1});
      units.set(id,{patch,f});
      const time=previous.times?.[id];
      if(Number.isFinite(time)&&time<=now&&now-time<ripening){
        f.pickedAt=time;growing.set(id,f);
        if(!last||time>=last.pickedAt)last=f;
      }
    });
  }
  update(now);
  function nearby(camera){
    const {x,y,z}=camera.position,dz=z-orchard.parent.position.z;
    return orchard.visible && x>54 && x<84 && dz>-50 && dz<12 && y<11;
  }
  function find(camera,ndc,height,touch=false){
    if(!nearby(camera)||!height)return;
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc,camera);
    const padding=(touch?14:6)*2/(height*camera.projectionMatrix.elements[5]);
    let closest,score=Infinity;
    for(const patch of orchard.children){
      if(!patch.visible)continue;
      patch.updateWorldMatrix(true,false);
      local.copy(ray.ray).applyMatrix4(inverse.copy(patch.matrixWorld).invert());
      if(local.origin.lengthSq()>19*19)continue;
      for(const f of patch.userData.fruits){
        const depth=point.subVectors(f.center,local.origin).dot(local.direction);
        if(depth<.03||depth>12)continue;
        // Work in local coordinates. Keep the original pick area while
        // fruit grows, so a second tap gives a countdown, not a second pick.
        const hit=local.intersectBox(f.box,point);
        const miss=hit?0:f.box.distanceToPoint(local.at(depth,point));
        if(miss>depth*padding)continue;
        const cost=miss?13+miss/depth:local.origin.distanceTo(hit);
        if(cost<score){closest=f.id;score=cost;}
      }
    }
    return closest;
  }
  function collect(id,camera){
    const unit=units.get(id);
    if(!unit)return;
    const now=Date.now();
    update(now);
    const {patch,f}=unit;
    last=f;
    if(f.pickedAt)return;
    f.pickedAt=now;growing.set(id,f);resize(f,0);
    count++;save();
    return {label:f.label,screen:f.center.clone().applyMatrix4(patch.matrixWorld).project(camera)};
  }
  return {update,nearby,find,collect,get count(){return count;},get last(){return last;},
    get seconds(){return last?.pickedAt?Math.max(0,Math.ceil((last.pickedAt+ripening-Date.now())/1000)):0;}};
}
