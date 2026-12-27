// Backfill the actual quarry-cut walk. Its sides follow the straight chord
// between cuts, not the curve used to set out the centre of each row.
export function pathFoundation(batch,centre,width){
  const {p,n,idx,color,uv}=batch;
  let seed=827;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function vertex(x,y,z,nx,ny,nz,tone,vertical=false){
    p.push(x,y,z);n.push(nx,ny,nz);
    // Mapping only the horizontal footprint stretches the visible
    // riser as the direction of the path changes.
    if(vertical)uv.push(z*1.8,y*1.8);
    else uv.push(x*1.4+z*.31,z*1.4+y*2.4);
    color.push(tone,tone*.95,tone*.88);
  }
  function quad(points,nx,ny,nz,tone){
    const i=p.length/3;
    for(const pt of points)vertex(...pt,nx,ny,nz,tone,ny<1);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  // Bed washed gravel below the lip of the drain. Weathered shoulders
  // lead into a shallow sloping crown, so the pebbles read in silhouette
  // even from a cat's eye level. Keep them in the same ground batch.
  function pebble(x,z,r){
    const first=p.length/3,angle=rand()*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle);
    const a=r*(.89+.33*rand()),b=r*(.61+.31*rand()),height=.006+.01*rand();
    const tone=.69+.59*rand(),slope=.4*(rand()-.5),sides=r<.02?5:6;
    const tilt=.12+rand()*.23,l=Math.hypot(1,tilt);
    for(let j=0;j<sides;j++){
      const angle=(j+.33*(rand()-.5))*Math.PI*2/sides;
      const u=Math.cos(angle),v=-Math.sin(angle),rad=.84+.27*rand();
      const dx=rad*(c*a*u-s*b*v),dz=rad*(s*a*u+c*b*v);
      const nx=c*u-s*v,nz=s*u+c*v;
      vertex(x+dx,-.065,z+dz,.96*nx,.28,.96*nz,tone*.46);
      const k=.54+.18*rand(),y=-.064+height*(1+slope*u-.10*rand());
      vertex(x+k*dx,y,z+k*dz,tilt*nx/l,1/l,tilt*nz/l,tone);
      const i=first+2*j,next=first+2*((j+1)%sides);
      idx.push(i,next,next+1,i,next+1,i+1);
      if(j>0&&j<sides-1)idx.push(first+1,i+1,next+1);
    }
  }
  // Keep the planting line on the built edge of the drain. The
  // smooth setting-out curve can differ by several cm at the bends.
  const rows=[],lip=.099;
  function section(z0,z1){
    const at=(z,side)=>centre(z)+side*width(z)*.5;
    const row={z0,z1};
    rows.push(row);
    // Mortar continues through the four millimetre joints. The outside
    // edge is set back under the nosing so no vertical faces coincide.
    quad([[at(z0,-1),-.047,z0],[at(z1,-1),-.047,z1],
          [at(z1,1),-.047,z1],[at(z0,1),-.047,z0]],0,1,0,.52);
    for(const side of [-1,1]){
      const a=at(z0,side),b=at(z1,side),slope=(b-a)/(z1-z0),inv=side/Math.hypot(1,slope);
      row[side]={edge:a+side*lip,slope,inv};
      const point=(offset,y,t)=>[a+(b-a)*t+side*offset,y,z0+(z1-z0)*t];
      function strip(offset,y,end,top,nx,ny){
        const points=[point(offset,y,0),point(offset,y,1),point(end,top,1),point(end,top,0)];
        quad(side<0?points.reverse():points,nx*inv,ny,-nx*slope*inv,ny===1?.62:.83);
      }
      strip(-.003,-.047,-.003,-.18,1,0);
      // The bedding stays behind a dressed stone border. Its two
      // bevels catch light at grazing angles above the sloping turf.
      strip(-.004,-.064,.086,-.064,0,1);
      strip(.086,-.065,.086,-.058,-1,0);
      strip(.086,-.058,.088,-.056,-Math.SQRT1_2,Math.SQRT1_2);
      strip(.088,-.056,.096,-.056,0,1);
      strip(.096,-.056,lip,-.059,Math.SQRT1_2,Math.SQRT1_2);
      strip(lip,-.059,lip,-.18,1,0);
      if(z1<3.65||z0>24)continue;
      for(let row=0;row<2;row++){
        for(let z=z0+rand()*.035;z<z1;){
          const r=.014+.01*rand();
          if(z>=3.69&&(z<=16.19||z>=18.81)){
            const [x]=point(.021+row*.04+(rand()-.5)*.012,0,(z-z0)/(z1-z0));
            pebble(x,z,r);
          }
          z+=1.9*r+.006*rand();
        }
      }
    }
  }
  section.border=(x,z)=>{
    for(const row of rows){
      if(z<row.z0 || z>row.z1)continue;
      const l=row[-1],r=row[1],t=z-row.z0;
      return Math.max((x-l.edge-t*l.slope)*l.inv,(x-r.edge-t*r.slope)*r.inv);
    }
    return Infinity;
  };
  return section;
}
