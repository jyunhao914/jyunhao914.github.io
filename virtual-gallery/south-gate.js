// Coordinates relative to the main museum door. The walk follows the
// existing forecourt paving all the way to the opening in the perimeter.
export const axis=-2.37,portal=30.5;
export function onPavement(x,z,r=.16){
  if(z<26)return false;
  if(z>=34+r && z<=39-.21-r && Math.abs(x)<=76-r)return true;
  if(z>35)return false;
  if(z<=29.25-r)return Math.abs(x)<=26-r;
  if(z>=31.75+r)return Math.abs(x-axis)<5.95-r;
  return Math.abs(x-axis)<3.03-r;
}

function inscription(T,root,materials,textures){
  const c=document.createElement("canvas");
  c.width=1536;c.height=312;
  const ctx=c.getContext("2d");
  function line(value,font,advance,base){
    ctx.font=font;ctx.textAlign="center";ctx.textBaseline="middle";
    const first=(c.width-advance*(value.length-1))/2;
    const g=ctx.createLinearGradient(0,base-73,0,base+73);
    g.addColorStop(0,"#fffae5");g.addColorStop(.46,"#f3e4c6");g.addColorStop(1,"#cdb78e");
    for(let i=0;i<value.length;i++){
      const x=first+i*advance;
      ctx.fillStyle="#705740";ctx.fillText(value[i],x+3,base+5);
      ctx.fillStyle=g;ctx.fillText(value[i],x,base);
    }
  }
  line("美術館園區",'500 150px "Songti TC","Noto Serif TC",serif',243,118);
  line("MUSEUM  GROUNDS",'500 45px Georgia,serif',59,253);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;textures.push(map);
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  materials.push(mat);
  for(const side of [-1,1]){
    const label=new T.Mesh(new T.PlaneGeometry(3.83,.617),mat);
    label.name=side===1?"museum-south-gate":"museum-gate-inside";
    label.position.set(axis,3.634,portal+side*1.626);
    if(side<0)label.rotation.y=Math.PI;
    root.add(label);
  }
}

// Keep the standing seams inside the same 15.6 × 4.4 m target used by
// aerial landing. The short hips end directly over the stone returns.
function gateRoof(T,root,materials){
  const p=[],idx=[];
  function surface(...points){
    const i=p.length/3;
    for(const point of points)p.push(...point);
    idx.push(i,i+1,i+2);
    if(points.length===4)idx.push(i,i+2,i+3);
  }
  const ridge=5.6,run=2.18;
  const at=(x,z,h=0)=>[x,4.49+h-.36*Math.abs(z)/run,z];
  for(const s of [-1,1]){
    const end=ridge+run,z=s*run;
    surface(at(-end,z),at(end,z),at(ridge,0),at(-ridge,0));
    surface(at(s*end,z),at(s*end,-z),at(s*ridge,0));
    // The ridge rolls over both flanks. A folded edge covers each cut
    // panel seam all the way down the hip to the rain drip.
    for(const side of [-1,1])for(const edge of [-1,1]){
      const hip=(d,h)=>[side*(ridge+d),4.49+h-.36*d/run,z*d/run];
      const crease=(d,h)=>{const v=hip(d,h);v[0]+=.043*edge;return v;};
      surface(hip(0,.049),hip(run,.049),crease(run,-.004),crease(0,-.004));
    }
    for(let j=-12;j<=12;j++){
      const x=j*.6,stop=s*Math.max(.04,Math.abs(x)-ridge);
      for(const edge of [-1,1]){
        const f=x+.015*edge;
        surface(at(x,z,.033),at(x,stop,.033),at(f,stop),at(f,z));
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setIndex(idx);g.computeVertexNormals();
  let zinc=root.getObjectByName("museum-north-light")?.material;
  if(!zinc){
    zinc=new T.MeshStandardMaterial({color:0x454b4a,roughness:.70,metalness:.22,side:T.DoubleSide});
    materials.push(zinc);
  }
  const canopy=new T.Mesh(g,zinc);
  canopy.name="south-gate-zinc";
  canopy.position.set(axis,0,portal);
  root.add(canopy);
}

export function southGate(T,root,kit){
  const {block,barrier,lamps,materials,textures,ashlar,bronze,concrete,pale,timber,fascia,lampLens}=kit;
  const put=(mat,x,y,z,w,h,d,t=1,upright=false)=>block(mat,x+axis,y,portal+z,w,h,d,t,upright);
  // Forecourt slabs rise flush with the original path and street pavement.
  for(let i=0;i<10;i++)for(let j=0;j<7;j++){
    const x=(i-4.5)*1.2,z=j-3;
    put(pale,x,-.075,z,1.194,.15,.994,.94+.065*Math.sin(i*5+j*16));
  }
  put(bronze,0,-.17,0,12,.062,7);
  // Batch the cypress and the flashing with the main building.
  const beam=materials.find(m=>m.name==="pavilion-cypress-eaves")??timber;
  const zinc=materials.find(m=>m.name==="folded-zinc")??bronze;
  // Keep vertical members out of the museum's baked wall charts.
  const oak=materials.find(m=>m.name==="oiled-oak-fins");
  const post=oak?.clone()??timber;
  if(oak){
    post.name="south-gate-oak";
    post.onBeforeCompile=oak.onBeforeCompile;
    post.customProgramCacheKey=oak.customProgramCacheKey;
    materials.push(post);
  }
  gateRoof(T,root,materials);
  put(zinc,0,4.074,0,15.56,.12,4.36,.65);
  put(zinc,0,4.114,0,15.588,.038,4.39,1.12);
  put(zinc,0,4.495,0,11.32,.082,.135,.96);
  put(bronze,0,3.994,0,15.27,.058,4.13,.42);
  for(let i=-12;i<=12;i++)put(beam,0,3.957,i*.157,15.16,.066,.15);
  // Recess the middle rafters behind the sign, clear of the lettering.
  for(let i=-14;i<=14;i++)put(beam,i*.526,3.884,0,.072,.09,Math.abs(i)<5?2.84:4.174);
  for(const s of [-1,1]){
    const sx=s*5.36;
    // Set the inscription between two clear cypress rails, in shadow.
    put(bronze,0,3.62,s*1.515,6.43,.64,.205,.65);
    put(beam,0,3.309,s*1.53,6.44,.066,.242);
    put(beam,0,3.918,s*1.53,4.708,.05,.24);
    put(lampLens,0,3.278,s*1.5,6.13,.011,.042);
    put(ashlar,sx,1.95,0,4.26,3.91,2.29,.92);
    put(zinc,sx,.105,0,4.41,.21,2.42,.47);
    for(const face of [-1,1]){
      for(let j=0;j<4;j++)for(let i=0;i<2;i++)
        put(ashlar,s*(4.34+2.09*i),.671+j*.913,face*1.201,2.08,.907,.115,.91+.09*Math.sin(i+j));
      // A recessed paper lantern lights the outer bay of the lattice.
      // Keep all stiles above the stone plinth and behind the door line.
      put(fascia,s*3.93,2.048,face*1.352,1.68,3.64,.184,.65);
      // A charcoal spine supports each narrow wood slip. Its deeper
      // return stays dark even when the lights wash the fronts at night.
      for(let k=0;k<8;k++){
        const x=s*(3.183+k*.138);
        put(zinc,x,2.049,face*1.507,.057,3.59,.145,.54);
        put(post,x,2.049,face*1.605,.068,3.59,.055,1,true);
      }
      for(const y of [.28,1.03,2.47,3.791])put(beam,s*3.697,y,face*1.472,1.037,.042,.056);
      const u=s*4.47;
      for(const dx of [-.217,.217])put(post,u+dx,2.034,face*1.535,.079,3.634,.215,1,true);
      for(const y of [.301,1.166,2.786,3.786])put(beam,u,y,face*1.544,.42,.048,.161);
      put(lampLens,u,1.976,face*1.486,.367,1.58,.066,.82);
      put(zinc,u,1.976,face*1.532,.012,1.588,.026,.44);
      for(let j=-2;j<=2;j++)put(zinc,u,1.976+.27*j,face*1.533,.363,.014,.029,.49);
      for(const [y,h] of [[.735,.815],[3.285,.945]])for(const dx of [-.085,.085])
        put(post,u+dx,y,face*1.508,.024,h,.072,1,true);
      put(beam,s*5.875,3.74,face*1.309,3.128,.114,.127);
    }
    put(bronze,s*3.147,1.962,0,.18,3.924,2.88,.62);
    for(let k=0;k<15;k++)put(post,s*3.084,1.954,(k-7)*.184,.091,3.847,.18,.85+.08*Math.sin(k),true);
    put(zinc,s*2.95,3.881,0,.078,.097,2.855,.47);
    put(lampLens,s*2.95,3.824,0,.052,.025,2.85);
    put(bronze,s*2.19,.002,0,.018,.005,6.96,1.36);
    barrier(sx+axis,portal,4.65,3.29,4.48);
    lamps.push([sx+axis-s*2.64,portal+1.51]);
    for(let bay=0;bay<8;bay++){
      const x=s*(9.44+3.89*bay),y=bay===0?1.35:.92;
      put(concrete,x,y/2,0,3.88,y,.39,.83);
      put(zinc,x,y+.04,0,3.89,.08,.435,.72);
      put(zinc,x,1.872,0,3.89,.065,.32,.65);
      put(beam,x,1.809,0,3.89,.067,.226);
      put(bronze,x+s*1.91,.951,0,.102,1.896,.22,.9);
      for(let k=0;k<18;k++)put(post,x+(k-8.5)*.216,(1.85+y)/2,0,.064,1.69-y,.115,.76,true);
    }
    barrier(axis+s*23,portal,31.1,.45,1.86);
  }
  for(const side of [-1,1])for(const x of [15,42,69])barrier(x*side,38.34,.44,.44);
  inscription(T,root,materials,textures);
  // Keep the pedestrian picking surface separate from the geometry of
  // walls, canopies, benches and moving cars.
  const mat=new T.MeshBasicMaterial({visible:false,side:T.DoubleSide});materials.push(mat);
  const walk=new T.Mesh(new T.PlaneGeometry(152,5),mat);
  walk.name="south-sidewalk";walk.position.set(0,0,36.5);walk.rotation.x=-Math.PI/2;
  root.add(walk);
  return walk;
}
