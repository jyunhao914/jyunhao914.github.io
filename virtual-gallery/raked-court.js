import {computeNormals} from "./geometry-normals.js?v=light191";
// The sand and lawn share their material and the same sun / cloud receivers.
// Run a comb along the gravel in local metres. Across the tines the section
// changes rapidly, along them only the gardener's wrist and bank vary.
export function rakeCourt(T,soil,material,compact){
  const {sin,cos,hypot,PI}=Math;
  const {smoothstep:smooth}=T.MathUtils;
  const p=[],uv=[],indices=[],col=[],raised=[];
  const teeth=compact?4:6;
  const pitch=.092;
  const phase=Array.from({length:teeth},(_,i)=>.5+.5*cos(2*PI*i/teeth));
  let seed=2034427;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const edge=(x,z)=>hypot((x-5.32)/2.72,(z-9.54)/3.83)+.069*sin((z-9.54)*1.17+(x-5.32)*1.3);
  function point(x,z,height,tone,moss=false){
    const id=p.length/3;
    p.push(x,soil(x,z)+height,z);
    col.push(tone,tone,tone);
    // Only the moss cushions inside this bed use a negative second UV.
    uv.push(moss?height:x/1.67,moss?-1:z/1.67);
    raised.push(height>0);
    return id;
  }
  // Blend the skirt down through the bed. No doubled horizontal faces.
  // windrow is the extra rubble combed up along the edge of each ring.
  function furrow(x,z,i,amount,windrow=0){
    const wave=phase[i%teeth];
    const softness=.9+.07*sin(14.3*x-11.7*z)+.12*(rand()-.5);
    const profile=wave*(1.34-.34*wave);
    const height=amount*(.006+profile*.013*softness+windrow*.006+rand()*.0019)-.0036;
    return point(x,z,height,1+amount*(.146*(wave-.84)+.055*(rand()-.5)));
  }
  function strip(a,b,loop=false){
    const n=a.length;
    for(let j=0;j<(loop?n:n-1);j++){
      const next=(j+1)%n;
      const i=a[j],k=a[next],l=b[j],m=b[next];
      if(!raised[i]&&!raised[k]&&!raised[l]&&!raised[m])continue;
      indices.push(i,k,l,k,m,l);
    }
  }
  const islands=[[5.58,8.02,.91,1.13,.6],[6.04,11.56,.94,1.18,2.3]];
  function offset(t,spin){
    return .043*sin(3*t+spin)+.013*cos(6*t-spin)+.007*cos(10*t+spin);
  }
  const inner=.567,outer=inner+10*pitch;
  const radii=compact?86:122;
  for(const [x0,z0,sx,sz,spin] of islands){
    let last;
    for(let i=0;i<=10*teeth;i++){
      const r=inner+i*pitch/teeth;
      const row=[];
      for(let j=0;j<radii;j++){
        const t=2*PI*j/radii,ring=r+offset(t,spin)+.0024*sin(2*t+i*.24);
        const x=x0+ring*cos(t)/sx,z=z0+ring*sin(t)/sz;
        const fade=smooth(r+.06*sin(4*t+spin)+.027*cos(9*t),.67,.94)*
          (1-smooth(r,outer-.068,outer))*(1-smooth(edge(x,z),.906,.987));
        row.push(furrow(x,z,i,fade,smooth(r,outer-.18,outer-.035)));
      }
      if(last)strip(last,row,true);
      last=row;
    }
  }
  // At a meeting of the two patterns the long passes stop at the ring.
  // Offset the head slightly on each return pass without changing pitch.
  let last;
  const runs=compact?72:107;
  for(let i=0;i<=68*teeth;i++){
    const row=[],x0=2.12+i*pitch/teeth;
    for(let j=0;j<=runs;j++){
      const z=5.26+8.6*j/runs;
      const x=x0+.16*sin((z-9.54)*1.48)+.029*sin(z*2.77+x0*2.3)+.003*sin(7*z+2*x0);
      const rim=edge(x,z);
      let fade=1-smooth(rim,.91,.984);
      if(fade>0)for(const [cx,cz,sx,sz,spin] of islands){
        const dx=(x-cx)*sx,dz=(z-cz)*sz;
        const r=hypot(dx,dz);
        if(r<outer+.25)fade*=smooth(r-offset(Math.atan2(dz,dx),spin),outer+.014,outer+.12);
      }
      if(!i||i===68*teeth||!j||j===runs)fade=0;
      // The bed is flat in the raked area. End the mesh below it, also
      // where the turf starts to slope up away from the sand.
      row.push(fade>0?furrow(x,z,i,fade):point(x,z,-.0036,1));
    }
    if(last)strip(last,row);
    last=row;
  }
  // A sheltered, scalloped cushion at each rock group. Uneven pillows
  // spread from the moist north side into the gravel, with a few isolated
  // colonies near the roots. Boundary vertices tuck under the flat lawn.
  function bank(x0,x1,z0,z1,clumps){
    const nx=Math.ceil((x1-x0)/(compact?.045:.026)),nz=Math.ceil((z1-z0)/(compact?.045:.026));
    let column;
    for(let i=0;i<=nx;i++){
      const row=[],x=x0+(x1-x0)*i/nx;
      for(let j=0;j<=nz;j++){
        const z=z0+(z1-z0)*j/nz;
        const crinkle=sin(x*26+sin(z*22))*cos(14*z-3*x)+.38*cos(z*43-x*20);
        let h=-.01;
        for(const [u,v,w,d,peak] of clumps){
          const r2=((x-u)/w)**2+((z-v)/d)**2;
          if(r2>1.44)continue;
          const l=peak*Math.sqrt(Math.max(0,1-r2+.12*crinkle))-.01;
          // Soft union, preserving the cracks between small domes.
          const near=Math.max(0,.018-Math.abs(l-h));
          h=Math.max(l,h)+near*near/.072;
        }
        if(!i||!j||i===nx||j===nz)h=-.01;
        h+=.003*crinkle+.003*(rand()-.5);
        row.push(point(x,z,h,.70+.30*smooth(h,.012,.059)+.07*crinkle,true));
      }
      if(column)strip(column,row);
      column=row;
    }
  }
  bank(4.30,6.67,7.04,9.13,[
    [5.46,8.01,.88,.64,.108],[4.94,7.83,.50,.35,.081],[5.24,8.47,.54,.38,.092],
    [5.76,8.54,.39,.387,.076],[5.94,7.68,.37,.38,.089],[4.84,8.20,.395,.21,.063],
    [4.67,7.87,.184,.26,.087],[5.19,7.39,.44,.17,.063],[4.87,8.45,.26,.199,.044],
    [4.56,8.30,.102,.111,.039],[4.86,8.61,.11,.064,.053],[5.38,8.82,.167,.064,.051],
    [6.22,8.12,.25,.33,.061],[5.71,7.38,.29,.149,.051]
  ]);
  bank(4.89,8.14,7.23,12.58,[
    [6.18,11.58,.86,.61,.124],[5.58,11.74,.423,.425,.105],[5.32,11.42,.30,.22,.059],
    [5.42,11.22,.204,.215,.092],[5.7,11.12,.412,.232,.068],[6.31,11.19,.49,.44,.096],
    [6.96,11.6,.15,.216,.051],[5.59,12.14,.174,.113,.058],[6.08,12.16,.276,.145,.073],
    [7.06,9.31,.42,.43,.066],[7.31,9.69,.42,.58,.072],[7.45,10.34,.448,.529,.099],
    [7.62,7.97,.426,.595,.082],[7.37,8.53,.31,.269,.046],[6.84,9.56,.197,.177,.058]
  ]);
  // The curved boundaries and tree wells leave most of the rectangular
  // sampling domain unused. Pack referenced vertices in place. Even the
  // fine desktop bed then fits a single unsigned-short index buffer.
  const remap=new Uint32Array(raised.length);
  for(const i of indices)remap[i]=1;
  let used=0;
  for(let i=0;i<remap.length;i++){
    if(!remap[i])continue;
    for(let m=0;m<3;m++){
      p[3*used+m]=p[3*i+m];col[3*used+m]=col[3*i+m];
    }
    uv[2*used]=uv[2*i];uv[2*used+1]=uv[2*i+1];
    remap[i]=used++;
  }
  p.length=col.length=3*used;uv.length=2*used;
  for(let i=0;i<indices.length;i++)indices[i]=remap[indices[i]];
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("color",new T.Float32BufferAttribute(col,3));
  g.setIndex(indices);computeNormals(g);g.computeBoundingSphere();
  const sand=new T.Mesh(g,material);
  sand.name="raked-court";
  // Preserve the continuous ground underneath for walking and picking.
  sand.userData.decorative=true;
  sand.raycast=()=>{};
  // Index just these triangles in small cells. Paw contacts use the
  // actual interpolated surface, without an object per grain or triangle.
  const cells=new Map(),indicesAt=(x,z)=>Math.floor(x*8)+128*Math.floor(z*8);
  const xyz=g.attributes.position.array;
  for(let k=0;k<indices.length;k+=3){
    const a=3*indices[k],b=3*indices[k+1],c=3*indices[k+2];
    const left=Math.floor(8*Math.min(xyz[a],xyz[b],xyz[c])),right=Math.floor(8*Math.max(xyz[a],xyz[b],xyz[c]));
    const near=Math.floor(8*Math.min(xyz[a+2],xyz[b+2],xyz[c+2])),far=Math.floor(8*Math.max(xyz[a+2],xyz[b+2],xyz[c+2]));
    for(let z=near;z<=far;z++)for(let x=left;x<=right;x++){
      const cell=x+128*z;
      if(!cells.has(cell))cells.set(cell,[]);
      cells.get(cell).push(k);
    }
  }
  for(const [k,list] of cells)cells.set(k,new Uint32Array(list));
  sand.support=(x,z,h)=>{
    if(x<1.6||x>8.9||z<5||z>14)return h;
    const list=cells.get(indicesAt(x,z));
    if(!list)return h;
    const q=g.attributes.position.array,tri=g.index.array;
    for(const i of list){
      const a=3*tri[i],b=3*tri[i+1],c=3*tri[i+2];
      const dx=x-q[a],dz=z-q[a+2],ux=q[b]-q[a],uz=q[b+2]-q[a+2],vx=q[c]-q[a],vz=q[c+2]-q[a+2];
      const det=uz*vx-ux*vz,u=dz*vx-dx*vz,v=dx*uz-dz*ux;
      if(det>0&&u>=0&&v>=0&&u+v<=det)
        h=Math.max(h,q[a+1]+(u*(q[b+1]-q[a+1])+v*(q[c+1]-q[a+1]))/det);
    }
    return h;
  };
  return sand;
}
