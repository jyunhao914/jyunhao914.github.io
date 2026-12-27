// East lawn between the tea pavilion and the cherry walk. Coordinates are
// relative to the museum sill, as are the observation and landing points.
export const roost={x:24.7,z:-9.55};
const centreX=roost.x-.7,centreZ=roost.z+1.52;
const width=4.38,depth=3.35;
export function feedingGround(x,z,limit=1.003){
  const dx=(x-centreX)/width,dz=(z-centreZ)/depth;
  return dx*dx+dz*dz<limit*limit;
}

// A level bed of fine aggregate for the flock's feet, with a flush stone
// border. Reuse the walk's geometry batch, material and floor picking.
export function layFeedingGround({p,n,uv,color,idx}){
  const sections=68,step=2*Math.PI/sections;
  function point(a,r,h,tone){
    const x=centreX+width*r*Math.sin(a),z=centreZ+depth*r*Math.cos(a);
    p.push(x,h,z);n.push(0,1,0);
    uv.push(x*1.86,z*1.86);color.push(tone,tone*.97,tone*.89);
    return p.length/3-1;
  }
  const hub=point(0,0,-.001,1.07);
  // A worn centre, with darker mineral seams along the stone edge.
  function grit(angle,j){
    const r=.958*j/9;
    const shade=1.03+.11*Math.cos(7*r+3*angle)+.055*Math.sin(23*angle-14*r);
    return point(angle,r,-.001,shade*(1-.31*r**6));
  }
  for(let i=0;i<sections;i++){
    const a=i*step,b=a+step;
    let inner=hub;
    for(let j=1;j<=9;j++){
      const outer=grit(a,j);
      grit(b,j);
      idx.push(inner,outer,outer+1);
      if(j>1)idx.push(inner,outer+1,inner+1);
      inner=outer;
    }
    const stone=.68+.16*Math.sin(i*7.37);
    for(const [t,shade] of [[a,.39],[a+.002,stone],[b-.002,stone],[b,.39]]){
      point(t,.958,-.001,shade);
      point(t,.965,.004,shade*1.09);
      point(t,.995,.004,shade);
      point(t,1,-.009,shade*.8);
      point(t,1.003,-.105,shade*.51);
    }
    for(let j=0;j<3;j++)for(let r=0;r<4;r++){
      const l=inner+2+j*5+r;
      idx.push(l,l+1,l+6,l,l+6,l+5);
    }
  }
}
