// In angular coordinates, a lightly frosted track lens has a broad core,
// rounded field stop and a very faint skirt. Use the same distribution on
// the paint and in the blocked-light calculation, including the 12 m cutoff.
export const wallBeam=`
  float wallBeam(float alignment,float cutoff){
    float x=max(0.,1.-alignment)/max(.00015,1.-cutoff);
    return smoothstep(0.,.58,alignment)*
      (2.15*exp(-1.62*x-2.18*x*x)+.21*exp(-1.4*x));
  }
`;

// Evaluate the neighbouring track heads in the plane of each hanging. A
// painting can interrupt the light from another work, even with its own
// lamp off. Keep the two strongest contributions, irrespective of list order.
export function adjacentBeams(T,entries){
  const runs=new Map(),receivers=[];
  for(const {a,mount,lamps,light} of entries){
    const wall=a.wall||0,theta=(a.rotate||0)*Math.PI/180;
    const c=Math.cos(theta),s=Math.sin(theta),depth=.07+(a.z||0);
    const spec=mount.userData.spec;
    const cast=mount.getObjectByName("mount-cast");
    if(!cast)continue;
    const local=v=>new T.Vector3(a.x+c*v.x-s*v.y,a.y+s*v.x+c*v.y,depth+v.z);
    if(!runs.has(wall))runs.set(wall,[]);
    const lampsOnWall=runs.get(wall);
    const center=local(cast.userData.origin);
    center.z=0;
    receivers.push({mount,cast,center,c,s,lampsOnWall,spec,depth});
    for(const lamp of lamps||[light]){
      if(!lamp?.intensity)continue;
      const position=local(lamp.position);
      const axis=local(lamp.target.position).sub(position).normalize();
      lampsOnWall.push({mount,position,axis,power:lamp.intensity,cutoff:Math.cos(lamp.angle)});
    }
  }
  const ray=new T.Vector3();
  for(const {mount,cast,center,c,s,lampsOnWall,spec,depth} of receivers){
    const u=cast.material.uniforms;
    if(!u.crossSource)continue;
    const candidates=[];
    const reach=Math.min(1.7,.5*Math.hypot(spec.width,spec.height));
    for(const source of lampsOnWall){
      if(source.mount===mount||source.position.z<=depth+spec.frontZ+.08)continue;
      const distance=ray.subVectors(center,source.position).length();
      if(distance>reach+12)continue;
      const dot=ray.dot(source.axis)/distance;
      const angle=Math.max(0,Math.acos(Math.min(1,dot))-Math.atan2(reach,distance));
      const radius=(1-Math.cos(angle))/Math.max(.00015,1-source.cutoff);
      const score=source.power*source.position.z*Math.exp(-1.6*radius)/(distance**3);
      if(score>.012)candidates.push({source,score});
    }
    candidates.sort((a,b)=>b.score-a.score);
    const count=Math.min(2,candidates.length);
    u.crossCount.value=count;
    const lift=Math.max(0,depth+spec.frontZ);
    const offset=cast.position.clone().sub(cast.userData.origin);
    const scale=u.magnification.value;
    let border=.042+u.roll.value.x;
    function intoFrame(out,v,w){
      out.set(v.x*c+v.y*s,v.y*c-v.x*s,v.z,w);
    }
    for(let i=0;i<count;i++){
      const {source:{position,axis,power,cutoff}}=candidates[i];
      intoFrame(u.crossSource.value[i],ray.subVectors(position,center),power);
      intoFrame(u.crossAxis.value[i],axis,cutoff);
      const slope=lift/(position.z-lift);
      const lamp=u.crossSource.value[i];
      border=Math.max(border,.04+u.roll.value.x+Math.abs(offset.x+lamp.x*slope)+.5*spec.width*Math.max(0,1+slope-scale),
        .04+Math.abs(offset.y+lamp.y*slope)+.5*spec.height*Math.max(0,1+slope-scale));
    }
    // The plane encloses both projections. Expand its geometry via scale,
    // keeping the local projection coordinates in metres and culling valid.
    const b=u.border.value=Math.min(.68,border);
    const geometry=cast.geometry.parameters;
    cast.scale.set(scale*(u.size.value.x+2*b)/geometry.width,scale*(u.size.value.y+2*b)/geometry.height,1);
    cast.visible=lift<.35 && depth+spec.faceZ>0 && ((u.strength.value>0 && -u.fromLamp.value.z>lift) || count>0);
  }
}
