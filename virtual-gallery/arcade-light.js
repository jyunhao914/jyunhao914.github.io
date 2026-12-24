// Bake one atlas per public floor plan. Every transverse section has eight
// patches on each of the two walls, the stone paving and the ceiling.
// The transport kernel is translation invariant along the spine, so even
// a long arcade only stores irradiance, never a full patch-to-patch matrix.
const rows=8,cols=4*rows;
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
let previous;

function formFactors(width,head,dz){
  const patches=[];
  for(let face=0;face<4;face++)for(let j=0;j<rows;j++){
    const f=(j+.5)/rows,wall=face<2;
    const dir=face%2?-1:1;
    patches.push({
      x:wall?(face?width:0):width*f,
      y:wall?head*f:(face===2?0:head),
      nx:wall?dir:0,ny:wall?0:dir,
      area:(wall?head:width)*dz/rows
    });
  }
  const span=Math.ceil(4.6/dz);
  return patches.map(a=>{
    const links=[];
    let sum=0;
    for(let k=-span;k<=span;k++)for(let j=0;j<cols;j++){
      const b=patches[j],dx=b.x-a.x,dy=b.y-a.y;
      const cosA=a.nx*dx+a.ny*dy,cosB=-b.nx*dx-b.ny*dy;
      if(cosA<=0||cosB<=0)continue;
      const r2=dx*dx+dy*dy+(k*dz)**2;
      const weight=b.area*cosA*cosB/(Math.PI*r2*r2);
      if(weight<.00032)continue;
      links.push({offset:(k*cols+j)*3,weight});sum+=weight;
    }
    // Clamp near-corner quadrature to conserve energy.
    if(sum>1)for(const link of links)link.weight/=sum;
    return links;
  });
}

function irradiance(width,head,len,fixtures){
  const n=clamp(Math.ceil(len/.54),8,180),dz=len/n;
  const factors=formFactors(width,head,dz),size=n*cols*3;
  const albedo=new Float32Array(size),indirect=new Float32Array(size);
  let emitted=new Float32Array(size),bounce=new Float32Array(size);
  const stone=[.56,.50,.41],wood=[.14,.065,.032],metal=[.06,.048,.036];
  const plaster=[.74,.70,.64],paving=[.049,.044,.039];
  for(let k=0;k<n;k++){
    const z=(k+.5)*dz;
    for(let j=0;j<cols;j++){
      const side=j<rows?-1:1,wall=j<2*rows,ceiling=j>=3*rows;
      const at=(j%rows+.5)/rows,h=head*at;
      const kx=(k*cols+j)*3;
      let rho=wall?stone:ceiling?(Math.abs(at-.5)<.18?wood:plaster):paving;
      const lamp=Math.abs((z+.675)%1.35-.675);
      const beam=Math.exp(-((lamp/(.18+.42*(head-h)))**2)-((h-2.22)*.78)**2);
      let direct=wall ? .18+beam*1.24 : ceiling ? .35 : .44;
      if(wall){
        for(const f of fixtures){
          if(f.side!==side)continue;
          const delta=Math.abs(z-f.z)-f.radius;
          if(delta<0){
            rho=f.stair?stone:h>2.55?metal:wood;
            if(f.stair)direct=.36;
          }else if(!f.door&&delta<.45)direct+=.32*(1-delta/.45);
        }
        direct+=.92*Math.exp(-4.6*(head-h));
      }
      for(let c=0;c<3;c++){
        albedo[kx+c]=rho[c];
        emitted[kx+c]=rho[c]*direct*(1-.124*c);
      }
    }
  }
  // Irradiance reaching the patch, before multiplying by its own albedo.
  for(let pass=0;pass<3;pass++){
    for(let k=0;k<n;k++)for(let j=0;j<cols;j++){
      const offset=k*cols*3,id=offset+j*3;
      let r=0,g=0,b=0;
      for(const link of factors[j]){
        const src=offset+link.offset;
        if(src<0||src>=size)continue;
        r+=emitted[src]*link.weight;
        g+=emitted[src+1]*link.weight;
        b+=emitted[src+2]*link.weight;
      }
      indirect[id]+=r;indirect[id+1]+=g;indirect[id+2]+=b;
      bounce[id]=r*albedo[id];
      bounce[id+1]=g*albedo[id+1];
      bounce[id+2]=b*albedo[id+2];
    }
    [bounce,emitted]=[emitted,bounce];
  }
  return {n,indirect};
}

function bake(plan,head,features){
  const {left,right,front,back}=plan,len=front-back,w=right-left;
  const fixtures=features.map(f=>({...f,z:front-f.z}));
  const {n,indirect}=irradiance(w,head,len,fixtures);
  // The alpha channel is a higher resolution angular-visibility field.
  // For a long vertical return integrate the cosine-weighted visible arc
  // using the tangent to its outside edge. The blades have finite height.
  const lines=Math.min(2048,Math.ceil(len*36));
  const data=new Uint8Array(lines*cols*4);
  for(let k=0;k<lines;k++){
    const t=(k+.5)/lines,z=t*len,p=clamp(t*n-.5,0,n-1);
    const i=Math.floor(p),f=p-i;
    const contact=[1,1],blade=[1,1],foot=[1,1];
    for(const e of fixtures){
      const side=e.side>0?1:0;
      const u=z-e.z,edge=Math.abs(u)-e.radius;
      if(edge>1.25)continue;
      if(edge>=0){
        const d=Math.max(0,edge-(e.door ? .12 : 0));
        const depth=e.door ? .084 : .093;
        contact[side]*=.5+.5*d/Math.hypot(d,depth);
        foot[side]*=1-.31*Math.exp(-d*4);
      }else if(e.door)foot[side]*=e.stair?1.12:.79;
      if(!e.door)continue;
      const dz=Math.abs(u-e.radius-.19);
      if(dz<1)blade[side]*=1-.68*Math.exp(-Math.max(0,dz-.04)*4.6);
    }
    for(let j=0;j<cols;j++){
      const lo=(i*cols+j)*3,hi=lo+(i<n-1?cols*3:0),id=(k*cols+j)*4;
      const wall=j<rows*2,side=wall?j<rows?0:1:j%rows<rows/2?0:1;
      const at=(j%rows+.5)/rows;
      const h=head*at,dist=w*Math.min(at,1-at);
      const ao=wall?contact[side]*(1-(1-blade[side])*Math.exp(-((h-2.28)**2)*2.7))
        :1-(1-foot[side])*Math.exp(-dist*1.95);
      for(let c=0;c<3;c++)data[id+c]=Math.round(255*clamp(indirect[lo+c]*(1-f)+indirect[hi+c]*f));
      data[id+3]=Math.round(255*clamp(ao));
    }
  }
  return {data,lines};
}

export function arcadeIrradiance(T,plan,head,fixtures){
  const key=JSON.stringify([plan.front,plan.back,plan.left,plan.right,head,fixtures]);
  // Reuse the CPU result when moving between the room and its vestibule.
  // Each renderer still owns and disposes its own DataTexture.
  if(previous?.key!==key)previous={key,...bake(plan,head,fixtures)};
  const light=new T.DataTexture(previous.data,cols,previous.lines);
  light.magFilter=light.minFilter=T.LinearFilter;
  light.needsUpdate=true;
  return light;
}

// Project each moving leaf onto the receiving surface from the finite
// light in the acoustic reveal. Coordinates are local to the arcade.
export const arcadeLightingGLSL=`
  uniform sampler2D arcadeBounces;
  uniform vec4 arcadeSlide;
  vec4 indirectAt(float faceIndex,float u,float z){
    float s=(faceIndex*8.+clamp(u*8.,.5,7.5))/32.;
    return texture2D(arcadeBounces,vec2(s,(hall.z-z)/(hall.z-hall.w)));
  }
  float apertureLight(vec3 pos){
    if(arcadeSlide.z<=0.)return 0.;
    float distanceIn=(arcadeSlide.x-pos.x)*arcadeSlide.w+.067;
    float u=pos.z-arcadeSlide.y;
    if(distanceIn<.0||distanceIn>2.4||abs(u)>2.3)return 0.;
    vec2 delta=vec2(distanceIn+.36,2.43-pos.y);
    float at=.36/delta.x;
    float softness=.007+.25*(1.-at);
    float halfOpening=min(1.073,arcadeSlide.z);
    float slit=0.;
    for(int j=-1;j<=1;j++){
      float off=float(j)*.49;
      float q=abs(mix(off,u,at));
      float openArea=1.-smoothstep(max(.0,halfOpening-softness),halfOpening+softness,q);
      float r=length(vec3(delta,u-off));
      slit+=openArea*max(.0,delta.y)/(r*r*r+.0001);
    }
    return slit*smoothstep(.0,.15,halfOpening)*(1.-smoothstep(.48,2.3,distanceIn))
      *(1.-smoothstep(1.40,2.3,abs(u)));
  }
`;
