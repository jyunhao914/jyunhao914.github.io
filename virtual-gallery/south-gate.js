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
    g.addColorStop(0,"#fff3cf");g.addColorStop(.46,"#f4d89e");g.addColorStop(1,"#bb8c4e");
    for(let i=0;i<value.length;i++){
      const x=first+i*advance;
      ctx.fillStyle="#744725";ctx.fillText(value[i],x+3,base+5);
      ctx.fillStyle=g;ctx.fillText(value[i],x,base);
    }
  }
  line("美術館園區",'600 158px "Songti TC","Noto Serif TC",serif',225,115);
  line("MUSEUM  GROUNDS",'500 45px Georgia,serif',59,253);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;textures.push(map);
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  materials.push(mat);
  for(const side of [-1,1]){
    const label=new T.Mesh(new T.PlaneGeometry(3.83,.696),mat);
    label.name=side===1?"museum-south-gate":"museum-gate-inside";
    label.position.set(axis,3.738,portal+side*1.626);
    if(side<0)label.rotation.y=Math.PI;
    root.add(label);
  }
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
  // Deep shadow lines separate the copper edge, soffit and timber lining.
  put(fascia,0,4.23,0,15.46,.29,4.26,.74);
  put(bronze,0,4.4,0,15.58,.078,4.38,1.5);
  put(fascia,0,4.47,0,15.34,.085,4.13,.68);
  put(ashlar,0,4.524,0,15.12,.035,3.9,.77);
  for(let i=-16;i<=16;i++)put(timber,0,4.045,i*.122,15.18,.09,.102,.74+.12*Math.cos(i*31));
  for(const s of [-1,1]){
    const sx=s*5.36;
    // Recessed blackened bronze frieze, lettered on both approaches.
    put(bronze,0,3.87,s*1.515,6.65,.99,.205,.48);
    put(timber,0,3.38,s*1.52,6.7,.035,.221,.94);
    put(lampLens,0,3.355,s*1.5,6.15,.013,.042);
    put(ashlar,sx,2,0,4.26,4.02,2.29,.92);
    put(bronze,sx,.105,0,4.41,.21,2.42,.64);
    for(const face of [-1,1]){
      for(let j=0;j<4;j++)for(let i=0;i<2;i++)
        put(ashlar,s*(4.34+2.09*i),.705+j*.943,face*1.201,2.08,.935,.115,.91+.09*Math.sin(i+j));
      // Narrow vertical lights beside a screen of quarter-sawn timber.
      put(fascia,s*3.93,2.115,face*1.352,1.66,3.77,.184,.65);
      for(let k=0;k<10;k++)put(timber,s*(3.205+k*.159),2.118,face*1.52,.088,3.77,.27,.9+.17*Math.cos(k*23),true);
      put(lampLens,s*4.79,2.05,face*1.28,.033,3.6,.044);
      put(bronze,s*6.31,1.63,face*1.28,.62,2.83,.046,.63);
      // Three brass fins echo the studio mark.
      for(let j=0;j<3;j++)put(timber,s*(6.15+.16*j),1.97-.052*j,face*1.329,.104,1.31-.105*j,.075,1.85,true);
    }
    put(bronze,s*3.147,2.02,0,.18,4.04,2.88,.62);
    // Short lit returns allow visitors to read the opening in silhouette.
    for(let k=0;k<15;k++)put(timber,s*3.044,2.026,(k-7)*.184,.045,3.94,.167,.68+.11*Math.sin(k),true);
    put(lampLens,s*2.95,4.001,0,.052,.025,2.85);
    put(bronze,s*2.19,.002,0,.018,.005,6.96,1.36);
    barrier(sx+axis,portal,4.65,3.29,4.48);
    lamps.push([sx+axis-s*2.64,portal+1.51]);
    for(let bay=0;bay<8;bay++){
      const x=s*(9.44+3.89*bay),y=bay===0?1.35:.92;
      put(concrete,x,y/2,0,3.88,y,.39,.83);
      put(bronze,x,y+.04,0,3.89,.08,.435,.72);
      put(bronze,x,1.866,0,3.89,.066,.17,.85);
      put(bronze,x+s*1.91,1,0,.102,1.97,.22,.9);
      for(let k=0;k<18;k++)put(timber,x+(k-8.5)*.216,(1.84+y)/2,0,.075,1.84-y,.135,.76,true);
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
