// The garden's two paved walks meet the stepping path at an angle. Set
// individual treads between them, clear of the pebble lip of the dry court.
// x, z, transverse and longitudinal half spans in metres, rotation in radians.
const treads=[
  [2.02,4.92,.407,.312,.27], [2.29,5.62,.445,.276,-.21],
  [2.05,6.26,.385,.331,.18], [2.07,6.99,.414,.309,.32],
  [1.72,7.61,.487,.316,.48], [1.60,8.32,.336,.292,.17],
  [1.25,8.94,.412,.301,.29], [.99,9.61,.448,.308,.41],
  [.75,10.30,.35,.290,.09], [.88,11.00,.429,.322,-.12],
  [.86,11.73,.476,.337,-.31], [1.17,12.39,.375,.270,-.44],
  [1.30,13.04,.445,.312,-.23], [1.71,13.65,.389,.307,-.47],
  [1.90,14.34,.469,.296,-.15], [2.26,14.98,.389,.312,-.28],
  [2.39,15.74,.494,.342,-.09]
];

export function buildSlabs(T,data,ground){
  const {p,n,uv,idx,color}=data;
  let seed=93711;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const {sin,cos,PI}=Math;
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  // Share normals across chipped edges. Equal face weights keep the small
  // worn arrises from being overwhelmed by the broad horizontal surfaces.
  function face(i,j,k){
    idx.push(i,j,k);
    a.fromArray(p,3*i);b.fromArray(p,3*j);c.fromArray(p,3*k);
    b.sub(a).cross(c.sub(a)).normalize();
    for(const v of [i,j,k]){
      n[3*v]+=b.x;n[3*v+1]+=b.y;n[3*v+2]+=b.z;
    }
  }
  for(const [x,z,w,d,angle] of treads){
    const start=p.length/3,y=ground(x,z),level=.029+.037*random();
    const slopeX=.079*(random()-.5),slopeZ=.058*(random()-.5);
    const tone=.65+.58*random(),warmth=.17*(random()-.5);
    function vertex(dx,dz,height,value,rim=0){
      p.push(x+dx,y+height+dx*slopeX+dz*slopeZ,z+dz);
      // The rock finish is triplanar. Use the spare UVs for height above
      // local soil and proximity to the fractured shoulder instead.
      n.push(0,0,0);uv.push(height+dx*slopeX+dz*slopeZ,rim);
      const light=tone*value;
      color.push(light*(1+warmth),light,light*(.98-1.4*warmth));
    }
    vertex(0,0,level,1);
    // Intersect radial lines with a different set of fracture planes on
    // every slab. A few small recesses interrupt the straighter split faces.
    const count=6+Math.floor(random()*4),phase=random()*2*PI;
    const cuts=Array.from({length:count},(_,i)=>{
      const theta=phase+2*PI*(i+.32*random())/count;
      return [cos(theta),sin(theta),.74+.24*random()];
    });
    const ribs=28,rings=6,cx=cos(angle),sz=sin(angle);
    for(let i=0;i<ribs;i++){
      const t=2*PI*(i+.31*random())/ribs,ux=cos(t),uz=sin(t);
      let r=1;
      for(const [nx,nz,h] of cuts){
        const dot=ux*nx+uz*nz;
        if(dot>0)r=Math.min(r,h/dot);
      }
      const scar=random()**7;
      r*=1-.087*scar-.044*random();
      const dx=r*(w*ux*cx-d*uz*sz);
      const dz=r*(d*uz*cx+w*ux*sz);
      const rough=.008*(random()-.5);
      const split=.5+.5*cos(3*t+phase);
      const wear=.016+.037*random()+.081*scar+.047*split;
      const chip=.002+.009*scar+.007*split;
      const shoulder=level+rough-chip;
      // A worn walking surface rolls over the shoulder to a damp, buried
      // skirt. Its open bottom perimeter is also the lawn exclusion outline.
      vertex(dx*.48,dz*.48,level+.002+.35*rough,1.025,.17);
      vertex(dx*(1-1.84*wear),dz*(1-1.84*wear),level+rough,1,.45);
      vertex(dx*(1-.71*wear),dz*(1-.71*wear),shoulder,.96,.72);
      vertex(dx*(1-.17*wear),dz*(1-.17*wear),shoulder-.006-.011*scar,.81,.9);
      vertex(dx*.998,dz*.998,Math.min(.009+rough,shoulder-.021),.56,1);
      vertex(dx,dz,-.043,.28,1);
    }
    for(let i=0;i<ribs;i++){
      const j=start+1+i*rings,k=start+1+((i+1)%ribs)*rings;
      face(start,k,j);
      for(let r=1;r<rings;r++){
        face(j+r-1,k+r-1,j+r);
        face(k+r-1,k+r,j+r);
      }
    }
    for(let i=start;i<p.length/3;i++)a.fromArray(n,3*i).normalize().toArray(n,3*i);
  }
}
