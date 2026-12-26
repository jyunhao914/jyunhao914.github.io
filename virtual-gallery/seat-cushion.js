// Closed, crowned cushions. Work in a single flat pattern and turn the
// back pads upright afterwards. Concentrate samples around the rolled
// hems. Use the same mould at every cut edge so the cover never opens up.
export function seatCushion(T,x,z,width,height,depth,back=false){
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
    uv.setXY(i,(end?pz:px)/.245+seed,(side||end?py:pz)/.245+seed*.47);
  }
  g.computeVertexNormals();
  return g;
}
