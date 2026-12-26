// Blender material relief, refined sika surfaces and short-range occlusion.
// The scene starts with its existing, fully animated procedural rigs.
const kits=new WeakMap();
const asset=name=>new URL("./materials/fauna-"+name+"?v=blend135",import.meta.url).href;

// The header names rigs and records vertex and index counts in traversal
// order. Only sika head, neck and torso surfaces change topology.
// Moving limbs, whiskers and eyelids retain their original morph targets.
function unpack(bytes){
  const length=new DataView(bytes).getUint32(0,true);
  const header=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)));
  let offset=4+length;
  function take(ArrayType,n){
    const data=new ArrayType(bytes,offset,n);
    offset+=data.byteLength;
    return data;
  }
  for(const [name,parts] of Object.entries(header)){
    header[name]=parts.map(([count,indices],i)=>{
      const part={count};
      if(indices){
        const decode=n=>Float32Array.from(take(Int16Array,n),x=>x*.0001);
        part.positions=decode(count*3);
        if(i===0)part.uv=decode(count*2);
        part.indices=take(Uint16Array,indices);
        part.colors=Float32Array.from(take(Uint8Array,count*3),x=>(x/255)**2);
      }else part.shade=take(Uint8Array,count);
      offset+=offset%2;
      return part;
    });
  }
  if(offset!==bytes.byteLength)throw Error("Incomplete wildlife asset");
  return header;
}

export function animalFinish(T,textures,invalidate){
  // The same rig builders run under Node to generate Blender's inputs.
  if(typeof document==="undefined")return;
  if(kits.has(textures))return kits.get(textures);
  const maps=new Map(),sources=new Map();
  let disposed=false;
  const controller=new AbortController();
  const update=()=>{if(!disposed)invalidate?.();};
  function surface(material,kind,scale){
    if(!maps.has(kind)){
      const file=kind==="down"?"down":"fur";
      if(!sources.has(file)){
        const texture=new T.TextureLoader().load(asset(file+".webp"),base=>{
          for(const map of maps.values())if(map.source===base.source)map.needsUpdate=true;
          update();
        });
        texture.anisotropy=4;
        texture.wrapS=texture.wrapT=T.RepeatWrapping;
        texture.addEventListener("dispose",()=>{disposed=true;controller.abort();});
        sources.set(file,texture);textures.push(texture);
      }
      let map=sources.get(file);
      if(kind==="tabby"||kind==="flank"){
        map=map.clone();textures.push(map);
        if(kind==="tabby")map.repeat.set(3,4);
        else{map.rotation=Math.PI/2;map.repeat.set(4,6);}
      }
      maps.set(kind,map);
    }
    material.bumpMap=maps.get(kind);
    material.bumpScale=scale;
  }

  const baked=fetch(asset("surfaces.bin"),{signal:controller.signal})
    .then(r=>r.ok?r.arrayBuffer():Promise.reject(Error("Wildlife surfaces unavailable")))
    .then(unpack).catch(()=>null);
  function sculpt(root){
    const meshes=[];
    root.traverse(o=>{if(o.isMesh)meshes.push(o);});
    baked.then(pack=>{
      const parts=pack?.[root.name];
      if(disposed || !parts || parts.length!==meshes.length)return;
      for(const [i,part] of parts.entries()){
        const geometry=meshes[i].geometry;
        if(part.shade){
          const color=geometry.attributes.color;
          if(color.count!==part.count)continue;
          for(let j=0;j<part.count;j++){
            const shade=part.shade[j]/255;
            color.setXYZ(j,color.getX(j)*shade,color.getY(j)*shade,color.getZ(j)*shade);
          }
          color.needsUpdate=true;
        }else{
          // Shadows and the visible rig reference the same BufferGeometry.
          // Release uploaded buffers before swapping the attribute arrays.
          geometry.dispose();
          geometry.setIndex(new T.BufferAttribute(part.indices,1));
          geometry.setAttribute("position",new T.BufferAttribute(part.positions,3));
          geometry.setAttribute("color",new T.BufferAttribute(part.colors,3));
          if(part.uv)geometry.setAttribute("uv",new T.BufferAttribute(part.uv,2));
          else geometry.deleteAttribute("uv");
          geometry.deleteAttribute("normal");
          geometry.computeVertexNormals();
          geometry.computeBoundingSphere();
        }
        meshes[i].userData.blenderSurface=true;
      }
      update();
    });
  }
  const kit={surface,sculpt};
  kits.set(textures,kit);
  return kit;
}
