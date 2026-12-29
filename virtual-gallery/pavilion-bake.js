// Non-directional contact shadows from tools/blender/architecture.py.
// Require a complete vertex match before using any chart from the survey.
function chartKey(part,position){
  let signature=0;
  for(const v of position.array)
    signature=(Math.imul(signature,31)+Math.round(v*1000))>>>0;
  return part+"-"+position.count+"-"+signature;
}

export function applyPavilionBake(T,scene,invalidate){
  const abort=new AbortController();
  const image=new Image();
  const white=document.createElement("canvas");
  white.width=white.height=1;
  const ctx=white.getContext("2d");
  ctx.fillStyle="#fff";
  ctx.fillRect(0,0,1,1);
  // Compile once with the regular lighting. The neutral pixel stays in
  // place until the atlas AND its matching coordinates have both arrived.
  const map=new T.Texture(white);
  map.channel=1;
  map.flipY=false;
  map.generateMipmaps=false;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.name="Pavilion diffuse occlusion";
  map.needsUpdate=true;
  const targets=[];
  scene.traverse(o=>{
    const part=o.userData.pavilionBatch;
    if(!part)return;
    o.material.aoMap=map;
    o.material.aoMapIntensity=part==="atrium" ? .72 : .87;
    targets.push(o);
  });
  // Doors and railings share some finishes. Reserve (0,0), a white
  // corner of the atlas, for geometry without its own baked coordinates.
  scene.traverse(o=>{
    if(o.material?.aoMap!==map)return;
    const g=o.geometry;
    if(!g.attributes.uv1)
      g.setAttribute("uv1",new T.Uint16BufferAttribute(new Uint16Array(g.attributes.position.count*2),2,true));
  });
  image.decoding="async";
  image.fetchPriority="low";
  image.src=new URL("./materials/pavilion-ao.webp?v=court189",import.meta.url).href;
  const file=new URL("./materials/pavilion-uv.json?v=court189",import.meta.url);
  Promise.all([fetch(file,{signal:abort.signal}).then(r=>r.ok?r.json():null),image.decode()])
    .then(([atlas])=>{
      if(abort.signal.aborted||!atlas||image.naturalWidth!==2048||image.naturalHeight!==2048)return;
      for(const o of targets){
        const {position,uv1}=o.geometry.attributes;
        const data=atlas[chartKey(o.userData.pavilionBatch,position)];
        if(!data)continue;
        const bytes=atob(data);
        if(bytes.length!==position.count*4)continue;
        // The atlas stores little-endian UV pairs. Decode in place,
        // without materializing an intermediate array of boxed numbers.
        for(let i=0;i<bytes.length;i+=2)
          uv1.array[i>>1]=bytes.charCodeAt(i)|(bytes.charCodeAt(i+1)<<8);
        uv1.needsUpdate=true;
      }
      map.dispose();
      map.image=image;
      map.needsUpdate=true;
      invalidate();
    }).catch(()=>{/* Keep live lighting when the optional bake is unavailable. */});
  return ()=>{abort.abort();map.dispose();};
}
