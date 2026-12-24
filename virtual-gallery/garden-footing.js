// Static contact shade, from local x=0..10, z=2..18 m. Bake once from the
// same faces visitors see. Direct sun and tree shade remain independent.
export function stoneShade(T,slabData,pebbles,rockData){
  const scale=48,w=10*scale,h=16*scale;
  const field=new Uint8Array(w*h),scratch=new Uint8Array(w*h);
  function project({p,idx},slabs){
    for(let i=0;i<idx.length;i+=3){
      const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
      if(p[a]<=0||p[a]>=9||p[a+2]<=0)continue;
      const low=Math.min(p[a+1],p[b+1],p[c+1]);
      if(!slabs && low>.21)continue;
      const ax=p[a]*scale-.5,az=(p[a+2]-2)*scale-.5;
      const bx=(p[b]-p[a])*scale,bz=(p[b+2]-p[a+2])*scale;
      const cx=(p[c]-p[a])*scale,cz=(p[c+2]-p[a+2])*scale;
      const det=bx*cz-bz*cx;
      if(Math.abs(det)<1e-7)continue;
      const left=Math.max(1,Math.ceil(ax+Math.min(0,bx,cx)));
      const right=Math.min(w-2,Math.floor(ax+Math.max(0,bx,cx)));
      const front=Math.max(1,Math.ceil(az+Math.min(0,bz,cz)));
      const back=Math.min(h-2,Math.floor(az+Math.max(0,bz,cz)));
      const ay=p[a+1]+.09,by=p[b+1]-p[a+1],cy=p[c+1]-p[a+1];
      for(let z=front;z<=back;z++)for(let x=left;x<=right;x++){
        const u=((x-ax)*cz-(z-az)*cx)/det,v=((z-az)*bx-(x-ax)*bz)/det;
        if(u<0||v<0||u+v>1)continue;
        // Overhangs lose occlusion with height. Low treads meet the
        // lawn around their entire perimeter and block it fully.
        const d=slabs?0:Math.max(0,(ay+by*u+cy*v)/.3);
        const k=z*w+x;
        field[k]=Math.max(field[k],255*(1-d*d));
      }
    }
  }
  // Separable binomial filters. Large rocks cut off more of the sky
  // than the small stones, so only they receive the widest penumbra.
  function soften(step){
    for(let i=step;i<field.length-step;i++)
      scratch[i]=(field[i-step]+2*field[i]+field[i+step]+2)>>2;
    const row=step*w;
    for(let i=row;i<field.length-row;i++)
      field[i]=(scratch[i-row]+2*scratch[i]+scratch[i+row]+2)>>2;
  }
  project(rockData,false);
  soften(1);soften(2);soften(4);
  // Keep the narrow contact core under the rock shoulder as well.
  project(rockData,false);
  project(slabData,true);
  soften(1);soften(2);
  for(const [x,z,rx,rz] of pebbles){
    const cx=x*scale-.5,cz=(z-2)*scale-.5,a=rx*scale,b=rz*scale;
    const left=Math.max(1,Math.ceil(cx-a)),right=Math.min(w-2,Math.floor(cx+a));
    const front=Math.max(1,Math.ceil(cz-b)),back=Math.min(h-2,Math.floor(cz+b));
    for(let j=front;j<=back;j++)for(let i=left;i<=right;i++){
      if(((i-cx)/a)**2+((j-cz)/b)**2<=1)field[j*w+i]=255;
    }
  }
  soften(1);
  const map=new T.DataTexture(field,w,h,T.RedFormat);
  map.name="stone-contact-shade";
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
