// A shoulder is a continuation of the flank. Open a socket in the
// ribcage, drop the old closed leg cap, and loft the skin between their
// two boundary loops. All operations are on the bind mesh, once per
// species. The cuff shares the exact morphs at each end and does not
// need an extra draw call or a per-frame geometry upload.
const {sin,cos,PI,abs,round,min,max}=Math;
const tau=PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=(i,n)=>(i%n+n)%n;

function socket(g,grid,joint){
  const {sides,pitch,rows,phase=0}=grid;
  const {x,radius,side}=joint;
  const p=g.attributes.position,index=g.index.array;
  const centre=111/360,spread=54/360;
  const edges=new Map(),keep=[];
  // Keep a directed border. The four corners of a removed cell are
  // ordered exactly as on the uncut loft, including the closing seam.
  const pairs=new Map();
  for(let k=0;k<index.length;k+=6){
    const i=index[k],j=index[k+1],a=index[k+2],b=index[k+4]===j?index[k+5]:index[k+4];
    if(i>=rows*pitch){
      for(let l=k;l<index.length;l++)keep.push(index[l]);
      break;
    }
    const sector=wrap(phase+((i%pitch)+.5)/sides,1);
    const arc=side===1?sector:1-sector;
    const d=((p.getX(i)+p.getX(j)+p.getX(a)+p.getX(b))*.25-x)/radius;
    const q=(arc-centre)/spread;
    if(d*d+q*q>=1){
      for(let l=k;l<min(k+6,index.length);l++)keep.push(index[l]);
      continue;
    }
    for(const [u,v] of [[i,j],[j,b],[b,a],[a,i]]){
      if(pairs.get(v)?.has(u))pairs.get(v).delete(u);
      else{if(!pairs.has(u))pairs.set(u,new Set());pairs.get(u).add(v);}
    }
  }
  for(const [u,vs] of pairs)for(const v of vs)edges.set(u,v);
  let start,first=-Infinity;
  for(const k of edges.keys()){
    const dist=p.getX(k)-radius*abs(wrap(phase+(k%pitch)/sides,1)-(side===1?centre:1-centre));
    if(dist>first){first=dist;start=k;}
  }
  const rim=[];
  let i=start;
  while(i!==undefined&&rim.length<=edges.size){
    rim.push(i);i=edges.get(i);
    if(i===start)break;
  }
  if(rim.length<5||rim.length!==edges.size||i!==start)throw Error('Invalid shoulder contour');
  g.setIndex(keep);
  return rim;
}

// Grow typed attributes in one pass. Reuse most of the original leg
// buffers, including toe and ankle positions and all IK weights.
function extend(T,body,part,joints,giant){
  const g=part.geometry,torso=body.geometry,keep=[];
  const old=g.attributes.position.count;
  let count=old;
  const rows=5;
  for(const joint of joints){
    joint.start=count;
    count+=rows*joint.rim.length;
  }
  for(let i=0;i<g.index.count;i+=3){
    const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
    const k=min(a,b,c);
    if(!joints.some(j=>k>=j.base&&k<j.base+j.cut*j.pitch))keep.push(a,b,c);
  }
  const grow=attr=>{
    const data=new Float32Array(count*attr.itemSize);
    data.set(attr.array);
    return new T.BufferAttribute(data,attr.itemSize);
  };
  for(const name in g.attributes)g.setAttribute(name,grow(g.attributes[name]));
  for(const name in g.morphAttributes)g.morphAttributes[name]=g.morphAttributes[name].map(grow);
  const blank=()=>new T.BufferAttribute(new Float32Array(count*3),3);
  const p=g.attributes.position,t=torso.attributes.position;
  const col=g.attributes.color,coat=torso.attributes.color;
  const morph=g.morphAttributes.position,targets=torso.morphAttributes.position;
  const active=[];
  const start=morph.length;
  for(const [k,a] of targets.entries()){
    if(!joints.some(j=>j.rim.some(i=>abs(a.getX(i))+abs(a.getY(i))+abs(a.getZ(i))>0)))continue;
    active.push(k);morph.push(blank());
  }
  // The long-necked animal also shifts each scapula relative to
  // its ribcage, independently of the four elbow and knee solves.
  if(giant)morph.push(blank(),blank(),blank());
  const common=[];
  for(const joint of joints){
    const {rim,sides,pitch,side,base,cut,phase=0,radius}=joint;
    const n=rim.length,ring=base+pitch*cut;
    // Both legs were lofted downwards, with the same winding. Mirroring
    // the bottom loop again on the left made a half-twist in the armpit
    // and exposed the landscape between the shoulder and the elbow.
    const bottom=i=>ring+wrap(i-round(phase*sides),sides);
    const top=(i,r)=>joint.start+wrap(i,n)+n*r;
    for(let i=0;i<n;i++){
      const b=rim[i],s=i*sides/n,j=Math.floor(s),v=s-j,l=bottom(j),h=bottom(j+1);
      const u=side*tau*i/n,lift=max(0,sin(u)),belly=max(0,-sin(u));
      for(let row=0;row<rows;row++){
        const f=row/rows,k=top(i,row),a=1-f*f*(3-2*f);
        const arc=sin(PI*f);
        const x=mix(t.getX(b),mix(p.getX(l),p.getX(h),v),f);
        const y=mix(t.getY(b),mix(p.getY(l),p.getY(h),v),f);
        const z=mix(t.getZ(b),mix(p.getZ(l),p.getZ(h),v),f);
        const bulge=radius*arc*(.29*lift-.066*belly);
        p.setXYZ(k,x+.128*radius*arc*cos(u),y-.108*radius*arc*(1-lift),z+side*bulge);
        const shade=1-.09*arc*belly;
        for(let c=0;c<3;c++){
          const idx=3*k+c;
          col.array[idx]=shade*mix(coat.array[3*b+c],mix(col.array[3*l+c],col.array[3*h+c],v),f);
          for(let d=0;d<start;d++){
            const m=morph[d].array;
            m[idx]=(1-a)*mix(m[3*l+c],m[3*h+c],v);
          }
          for(let d=0;d<active.length;d++)morph[start+d].array[idx]=a*targets[active[d]].array[3*b+c];
          if(giant)morph[start+active.length+c].array[idx]=a;
        }
        if(!row)common.push([b,k]);
        if(row){
          const q=top(i+1,row);
          keep.push(k-n,q-n,k,q-n,q,k);
        }
      }
    }
    // Join loops with unequal sample counts without cracks or inverted
    // winding at the medial edge.
    let i=0,j=0;
    while(i<n||j<sides){
      const b=top(i,rows-1),l=bottom(j);
      if((i+1)*sides<=(j+1)*n)keep.push(b,top(++i,rows-1),l);
      else keep.push(b,bottom(++j),l);
    }
  }
  g.setIndex(keep);
  // A circular cut in a regular cross-section grid has small stair
  // steps. Fair the whole join across both meshes, keeping its outermost
  // neighbours and the elbow fixed. This also rounds the axillary fold.
  const map=new Map(common);
  const links=Array.from({length:count-old},()=>new Set());
  function connect(a,b){
    if(a>=old&&a<count)links[a-old].add(b);
    if(b>=old&&b<count)links[b-old].add(a);
  }
  for(const mesh of [g,torso]){
    const arr=mesh.index.array;
    for(let i=0;i<arr.length;i+=3){
      let a=arr[i],b=arr[i+1],c=arr[i+2];
      if(mesh===torso){
        if(!map.has(a)&&!map.has(b)&&!map.has(c))continue;
        a=map.get(a)??a+count;b=map.get(b)??b+count;c=map.get(c)??c+count;
      }
      connect(a,b);connect(b,c);connect(c,a);
    }
  }
  const coord=new Float32Array(links.length*3);
  for(let pass=0;pass<8;pass++){
    for(let q=0;q<links.length;q++){
      const around=links[q];
      let x=0,y=0,z=0;
      for(const j of around){
        const v=j>=count?t:p,i=j>=count?j-count:j;
        x+=v.getX(i);y+=v.getY(i);z+=v.getZ(i);
      }
      coord[3*q]=mix(p.getX(q+old),x/around.size,.624);
      coord[3*q+1]=mix(p.getY(q+old),y/around.size,.624);
      coord[3*q+2]=mix(p.getZ(q+old),z/around.size,.624);
    }
    p.array.set(coord,3*old);
  }
  for(const [i,j] of common)t.setXYZ(i,p.getX(j),p.getY(j),p.getZ(j));
  g.computeVertexNormals();
  // Preserve seam normals already processed on the other legs.
  const revised=new T.BufferGeometry().setIndex(torso.index);
  revised.setAttribute("position",t);
  revised.computeVertexNormals();
  const partial=revised.attributes.normal;
  const ng=g.attributes.normal,nt=torso.attributes.normal;
  const normal=new T.Vector3(),limb=new T.Vector3();
  for(const [i,j] of common){
    normal.fromBufferAttribute(partial,i).add(limb.fromBufferAttribute(ng,j)).normalize();
    nt.setXYZ(i,normal.x,normal.y,normal.z);ng.setXYZ(j,normal.x,normal.y,normal.z);
  }
  if(g.morphAttributes.normal){
    const normals=g.morphAttributes.normal;
    const sample=new T.BufferGeometry().setIndex(g.index);
    const points=p.clone();
    sample.setAttribute("position",points);
    for(let k=0;k<morph.length;k++){
      const normal=normals[k]??blank();
      for(let j=0;j<p.array.length;j++)points.array[j]=p.array[j]+morph[k].array[j];
      sample.computeVertexNormals();
      const source=sample.attributes.normal;
      for(let j=3*old;j<p.array.length;j++)normal.array[j]=source.array[j]-ng.array[j];
      normals[k]=normal;
    }
    for(const [i,j] of common){
      for(let k=0;k<normals.length;k++){
        const src=torso.morphAttributes.normal?.[active[k-start]];
        normals[k].setXYZ(j,src?.getX(i)??0,src?.getY(i)??0,src?.getZ(i)??0);
      }
    }
  }
  part.updateMorphTargets();
  return {start,active};
}

export function connectSkin(T,root,pose){
  const giant=root.name==="brachiosaurus";
  const body=root.children.findIndex(o=>o.userData.spineGrid);
  if(body<0)return pose;
  const parts=[],torso=root.children[body],g=torso.geometry;
  const roll=g.morphAttributes.position.length;
  if(giant){
    // Encode the three small thoracic rotations as linearized skin
    // deltas. This places the socket and the neighbouring flank in the
    // same coordinate frame as the planted foot.
    const p=g.attributes.position,normal=g.attributes.normal;
    for(const [src,attr] of [[p,"position"],[normal,"normal"]]){
      for(let axis=0;axis<3;axis++){
        const d=new T.BufferAttribute(new Float32Array(p.count*3),3);
        for(let i=0;i<p.count;i++){
          const x=src.getX(i),y=src.getY(i),z=src.getZ(i);
          if(!axis)d.setXYZ(i,0,-z,y);
          if(axis===1)d.setXYZ(i,z,0,-x);
          if(axis===2)d.setXYZ(i,-y,x,0);
        }
        g.morphAttributes[attr].push(d);
      }
    }
    torso.updateMorphTargets();
  }
  for(const [i,mesh] of root.children.entries()){
    const joints=mesh.userData.skinJoints;
    if(!joints)continue;
    for(const joint of joints)joint.rim=socket(g,torso.userData.spineGrid,joint);
    parts.push({i,...extend(T,torso,mesh,joints,giant)});
  }
  function animate(t,call,motion,instance=root){
    pose(t,call,motion,instance);
    const trunk=instance.children[body],w=trunk.morphTargetInfluences;
    if(giant){
      w[roll]=trunk.rotation.x;w[roll+1]=trunk.rotation.y;w[roll+2]=trunk.rotation.z;
      trunk.rotation.set(0,0,0);
    }
    for(const {i,start,active} of parts){
      const mesh=instance.children[i],v=mesh.morphTargetInfluences;
      for(let j=0;j<active.length;j++)v[start+j]=w[active[j]];
      if(giant){
        const k=start+active.length;
        v[k]=trunk.position.x-mesh.position.x;
        v[k+1]=trunk.position.y-mesh.position.y;
        v[k+2]=trunk.position.z-mesh.position.z;
      }
    }
  }
  animate(0,0,{});
  return animate;
}
