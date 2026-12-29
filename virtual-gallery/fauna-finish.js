import {computeNormals} from "./geometry-normals.js?v=light191";

// Blender material relief, refined sika surfaces and short-range occlusion.
// The scene starts with its existing, fully animated procedural rigs.
const kits=new WeakMap();
const asset=name=>new URL("./materials/fauna-"+name+"?v=light138",import.meta.url).href;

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
  // TypedArray.from with a mapper first materializes every component
  // as a JS number. Decode directly into the GPU arrays, and evaluate
  // the colour transfer only once for each possible source byte.
  const shades=new Float32Array(256);
  for(let i=0;i<256;i++)shades[i]=(i/255)**2;
  function decode(n){
    const q=take(Int16Array,n),out=new Float32Array(n);
    for(let j=0;j<n;j++)out[j]=q[j]*.0001;
    return out;
  }
  for(const [name,parts] of Object.entries(header)){
    header[name]=parts.map(([count,indices],i)=>{
      const part={count};
      if(indices){
        part.positions=decode(count*3);
        if(i===0)part.uv=decode(count*2);
        part.indices=take(Uint16Array,indices);
        const rgb=take(Uint8Array,count*3),gain=i===0?4:1;
        part.colors=new Float32Array(rgb.length);
        for(let j=0;j<rgb.length;j++)part.colors[j]=shades[rgb[j]]*gain;
      }else part.shade=take(Uint8Array,count);
      offset+=offset%2;
      return part;
    });
  }
  if(offset!==bytes.byteLength)throw Error("Incomplete wildlife asset");
  return header;
}

// Each guard hair is a single opaque tapered triangle. Append the locks
// to the original mesh so their shadows follow it without extra draw calls.
function coatTips(T,geometry,bytes,stag){
  const n=3*5550;
  if(bytes.byteLength!==2*n*14)return;
  const start=stag?0:14*n;
  const count=geometry.attributes.position.count;
  const join=(field,size,src,decode)=>{
    const data=new Float32Array((count+n)*size);
    data.set(geometry.attributes[field].array);
    for(let i=0;i<src.length;i++)data[count*size+i]=decode(src[i]);
    geometry.setAttribute(field,new T.BufferAttribute(data,size));
  };
  join("position",3,new Int16Array(bytes,start,n*3),x=>x*.0001);
  join("normal",3,new Int8Array(bytes,start+n*6,n*3),x=>x/127);
  join("color",3,new Uint8Array(bytes,start+n*9,n*3),x=>(x/127.5)**2);
  join("uv",2,new Uint8Array(bytes,start+n*12,n*2),x=>x/255);
  const old=geometry.index.array,index=new Uint16Array(old.length+n);
  index.set(old);
  for(let j=0;j<n;j++)index[old.length+j]=count+j;
  geometry.setIndex(new T.BufferAttribute(index,1));
}

// Shape keys act in head space. The soft ear tips swivel about their
// roots independently. Keep the muzzle and both antlers stationary.
function expressions(T,mesh){
  const g=mesh.geometry,p=g.attributes.position;
  const motions=Array.from({length:3},()=>new Float32Array(p.count*3));
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),side=Math.abs(z);
    if(x<-.034 && y>.072 && y<.208 && side>.069){
      const amount=T.MathUtils.smoothstep(y,.072,.19);
      const ear=motions[z<0?0:1];
      ear[i*3]=-.032*amount;
      ear[i*3+1]=-.052*amount;
      ear[i*3+2]=Math.sign(z)*.019*amount;
    }
    if(x>.051 && x<.108 && side>.074 && y>.005 && y<.044)
      motions[2][3*i+1]=(.025-y)*.93*T.MathUtils.smoothstep(side,.074,.082);
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=motions.map(a=>new T.BufferAttribute(a,3));
}

// The coat and feather scans are 512 px square. The first draw can
// precede their downloads. Seed the shared source at its final dimensions
// so transformed UV copies never upload an empty or differently sized map.
// A failed request leaves the same fine, low-contrast relief in place.
function fibreUnderlay(down){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#888";ctx.fillRect(0,0,512,512);
  let seed=down?79:43;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let layer=0;layer<4;layer++){
    ctx.beginPath();
    ctx.strokeStyle=layer%2?"rgba(0,0,0,.18)":"rgba(255,255,255,.22)";
    for(let i=0;i<700;i++){
      const x=random()*512,y=random()*512,len=(down?8:13)+random()*28;
      const slope=down?(x%72<36?-.43:.43):.14*Math.sin(x*Math.PI/64+y*Math.PI/128);
      const dx=len*(slope+.14*random()-.07);
      const ox=x+dx<0?512:x+dx>512?-512:0;
      for(let j=0;j<=(ox?1:0);j++)for(let k=0;k<=(y+len>512?1:0);k++){
        const a=x+j*ox,b=y-k*512;
        ctx.moveTo(a,b);ctx.lineTo(a+dx,b+len);
      }
    }
    ctx.stroke();
  }
  return canvas;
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
          if(disposed)return;
          for(const map of maps.values())if(map.source===base.source)map.needsUpdate=true;
          update();
        });
        texture.image=fibreUnderlay(file==="down");
        texture.needsUpdate=true;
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
  const hairs=fetch(asset("sika.bin"),{signal:controller.signal})
    .then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
  // A shared response can finish the three sika rigs in the same
  // microtask checkpoint. Give the camera an opportunity to render
  // between complete rigs; never expose a partly updated animal.
  let sculpting=Promise.resolve();
  function sculpt(root,bendNeck){
    const meshes=[];
    root.traverse(o=>{if(o.isMesh && !o.userData.overcoat)meshes.push(o);});
    const deer=root.name.startsWith("sika-");
    Promise.all([baked,deer?hairs:null]).then(async ([pack,locks])=>{
      const parts=pack?.[root.name];
      if(disposed || !parts || parts.length!==meshes.length)return;
      if(deer){
        const slot=sculpting.then(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
        sculpting=slot;
        await slot;
        if(disposed)return;
      }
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
          else if(deer){
            const tex=new Float32Array(part.count*2);
            for(let v=0;v<part.count;v++){
              tex[v*2]=(part.positions[3*v]+.27*part.positions[3*v+1]-.17*part.positions[3*v+2])*5.4;
              tex[v*2+1]=(part.positions[3*v+1]+.59*part.positions[3*v+2])*6.1;
            }
            geometry.setAttribute("uv",new T.BufferAttribute(tex,2));
          }else geometry.deleteAttribute("uv");
          geometry.deleteAttribute("normal");
          computeNormals(geometry);
          if(deer && i===0){
            if(locks)coatTips(T,geometry,locks,root.name==="sika-stag");
            bendNeck?.(geometry);
          }
          if(deer && i===2)expressions(T,meshes[i]);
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
