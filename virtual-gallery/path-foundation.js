// Backfill the actual quarry-cut walk. Its sides follow the straight chord
// between cuts, not the curve used to set out the centre of each row.
export function pathFoundation(batch,centre,width){
  const {p,n,idx,color,uv}=batch;
  let seed=827;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function vertex(x,y,z,nx,ny,nz,tone){
    p.push(x,y,z);n.push(nx,ny,nz);uv.push(x*1.4+z*.31,z*1.4+y*2.4);
    color.push(tone,tone*.95,tone*.88);
  }
  function quad(points,nx,ny,nz,tone){
    const i=p.length/3;
    for(const pt of points)vertex(...pt,nx,ny,nz,tone);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  // Chip-sized exposed aggregate in a recessed linear drain. A shared
  // mesh and fixed seed keep the gravel still and the garden seed intact.
  function chip(x,z){
    const first=p.length/3,angle=rand()*6.28,r=.008+.012*rand();
    const shade=.42+.64*rand(),lift=.005+rand()*.013;
    vertex(x+r*.21,-.059+lift,z,0,1,0,shade);
    for(let j=0;j<5;j++){
      const a=angle-j*1.256637,b=Math.sin(a),c=Math.cos(a);
      vertex(x+c*r,-.065,z+b*r*1.23,c*.8,.60,b*.8,shade*.66);
      idx.push(first,first+j+1,first+(j+1)%5+1);
    }
  }
  return function section(z0,z1){
    const at=(z,side)=>centre(z)+side*width(z)*.5;
    // Mortar continues through the four millimetre joints. The outside
    // edge is set back under the nosing so no vertical faces coincide.
    quad([[at(z0,-1),-.047,z0],[at(z1,-1),-.047,z1],
          [at(z1,1),-.047,z1],[at(z0,1),-.047,z0]],0,1,0,.52);
    for(const side of [-1,1]){
      const a=at(z0,side),b=at(z1,side),slope=(b-a)/(z1-z0),inv=side/Math.hypot(1,slope);
      const point=(offset,y,t)=>[a+(b-a)*t+side*offset,y,z0+(z1-z0)*t];
      function strip(offset,y,end,top,nx,ny){
        const points=[point(offset,y,0),point(offset,y,1),point(end,top,1),point(end,top,0)];
        quad(side<0?points.reverse():points,nx*inv,ny,-nx*slope*inv,ny===1?.62:.83);
      }
      strip(-.003,-.047,-.003,-.18,1,0);
      strip(-.004,-.061,.099,-.061,0,1);
      strip(.099,-.061,.099,-.18,1,0);
      if(z1<3.65||z0>24)continue;
      for(let row=0;row<3;row++){
        for(let z=z0+rand()*.03;z<z1;z+=.026+rand()*.022){
          if(z<3.69||z>16.19&&z<18.81)continue;
          const [x]=point(.017+row*.029+(rand()-.5)*.012,0,(z-z0)/(z1-z0));
          chip(x,z);
        }
      }
    }
  };
}
