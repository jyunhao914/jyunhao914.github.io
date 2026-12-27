// Closed, crowned cushions. Work in a single flat pattern and turn the
// back pads upright afterwards. Concentrate samples around the rolled
// hems. Use the same mould at every cut edge so the cover never opens up.
export function seatCushion(T,x,z,width,height,depth,back=false,dress){
  const a=width/2,b=depth/2,c=height/2,r=Math.min(.031,c*.8);
  const g=new T.BoxGeometry(2,2,2,back?52:28,8,16);
  const {position,normal,uv}=g.attributes;
  const seed=11*x+7*z;
  const clamp=T.MathUtils.clamp;
  for(let i=0;i<position.count;i++){
    const u=Math.sin(position.getX(i)*Math.PI/2);
    const v=Math.sin(position.getZ(i)*Math.PI/2);
    const h=Math.sin(position.getY(i)*Math.PI/2);
    const X=a*u,Y=c*h,Z=b*v;
    const cx=clamp(X,r-a,a-r),cy=clamp(Y,r-c,c-r),cz=clamp(Z,r-b,b-r);
    const k=r/Math.hypot(X-cx,Y-cy,Z-cz);
    const fill=Math.max(0,(1-u*u)*(1-v*v));
    // Two hand-pulled points draw the back panel into soft, radial folds.
    const pinch=Math.abs(X)-.247;
    const tuck=back ? .024*Math.exp(-270*(pinch*pinch+1.4*Z*Z)) : 0;
    const crown=((back ? .024 : .013)*Math.sqrt(fill)-tuck)*Math.max(0,h);
    const fold=.0024*Math.sin(47*X+seed+4*v)*Math.cos(19*X-9*v)*v*v
      +.0019*Math.cos(45*Z-3*u+seed)*u*u;
    const loft=back ? .010 : .005;
    const px=cx+(X-cx)*k+u*loft*(1-v*v)*(1-h*h);
    const pz=cz+(Z-cz)*k+v*loft*(1-u*u)*(1-h*h);
    const py=cy+(Y-cy)*k+crown+fold*Math.max(0,h);
    position.setXYZ(i,px,py,pz);
    // Run the weave over the top and down the folded returns.
    const end=Math.abs(normal.getX(i))>.5,side=Math.abs(normal.getZ(i))>.5;
    uv.setXY(i,(end?pz:px)/.152+seed,(side||end?py:pz)/.152+seed*.47);
  }
  dress?.(g,width,height,depth,x,back);
  g.computeVertexNormals();
  return g;
}

// Cut the cord along the actual halfway ring of the boxing, including
// the bulge in the stuffing. Its inner half beds into the two panels.
export function seatPiping(T,pad){
  const {position:p}=pad.attributes,outline=[];
  for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i))<1e-7){
    const x=p.getX(i),z=p.getZ(i);
    outline.push({x,z,angle:Math.atan2(z,x)});
  }
  outline.sort((a,b)=>a.angle-b.angle);
  const points=outline.filter((v,i)=>!i||v.angle!==outline[i-1].angle);
  const n=points.length,pos=[],uv=[],norm=[],index=[];
  let distance=0;
  for(let i=0;i<=n;i++){
    const prev=points[(i+n-1)%n],next=points[(i+1)%n],v=points[i%n];
    const dx=next.z-prev.z,dz=prev.x-next.x,len=Math.hypot(dx,dz);
    if(i)distance+=Math.hypot(v.x-prev.x,v.z-prev.z);
    // Only the outward part of this 5 mm cord is exposed.
    for(let j=0;j<=5;j++){
      const a=(j/5-.5)*Math.PI*1.26;
      const x=dx/len*Math.cos(a),z=dz/len*Math.cos(a),y=Math.sin(a);
      pos.push(v.x+.0025*x,.0025*y,v.z+.0025*z);
      norm.push(x,y,z);
      uv.push(distance/.152,j*.013);
      if(i<n&&j<5){
        const k=i*6+j;
        index.push(k,k+1,k+6,k+1,k+7,k+6);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(norm,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  return g;
}
