// The garden's two paved walks meet the stepping path at an angle. Set
// individual treads between them, clear of the pebble lip of the dry court.
// x, z, transverse and longitudinal half spans in metres, rotation in radians.
const treads=[
  [2.00,4.92,.532,.347,.18], [2.31,5.62,.376,.306,-.29],
  [2.03,6.26,.484,.316,.09], [2.13,6.99,.365,.337,.41],
  [1.68,7.61,.555,.328,.34], [1.68,8.32,.331,.290,.11],
  [1.35,8.97,.433,.307,.26], [.96,9.61,.535,.334,.26],
  [.67,10.30,.345,.290,.19], [.93,11.00,.402,.337,-.22],
  [.81,11.73,.551,.352,-.09], [1.20,12.39,.334,.301,-.37],
  [1.25,13.04,.412,.321,-.14], [1.76,13.65,.438,.344,-.55],
  [1.84,14.34,.534,.326,-.06], [2.30,14.98,.358,.314,-.40],
  [2.35,15.74,.595,.348,-.13]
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
  for(const [index,[x,z,w,d,angle]] of treads.entries()){
    // Split each pair on its perpendicular bisector, pulling back
    // 4 cm on either side so even the long corners keep a turf joint.
    const bounds=[];
    for(const neighbour of [treads[index-1],treads[index+1]]){
      if(!neighbour)continue;
      const u=neighbour[0]-x,v=neighbour[1]-z,len=Math.hypot(u,v);
      bounds.push([u/len,v/len,.5*len-.04]);
    }
    const start=p.length/3,y=ground(x,z),level=.041+.035*random();
    const slopeX=.079*(random()-.5),slopeZ=.058*(random()-.5);
    const tone=.69+.49*random(),warmth=.23*(random()-.5);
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
    // A stone cleaves along a few bedding planes. Vary their rake
    // independently and crop a corner or two. Narrow stones are worn
    // rounder than the broad split slabs at the changes of direction.
    const phase=random()*2*PI,round=w<.41;
    const cuts=[[1,.31*random()-.14,.93],[-1,.38*random()-.17,.97],
      [.34*random()-.17,1,.95],[.39*random()-.16,-1,.94]];
    for(const u of [-1,1])for(const v of [-1,1]){
      const t=.38+.84*random();
      cuts.push([u*cos(t),v*sin(t),(round?.78:.84)+random()*(round?.24:.38)]);
    }
    const ribs=28,rings=6,cx=cos(angle),sz=sin(angle);
    for(let i=0;i<ribs;i++){
      const t=2*PI*(i+.25*random())/ribs,ux=cos(t),uz=sin(t);
      const ax=w*ux*cx-d*uz*sz,az=d*uz*cx+w*ux*sz;
      let r=round?1.03:1.31;
      for(const [nx,nz,h] of cuts)if(ux*nx+uz*nz>0)r=Math.min(r,h/(ux*nx+uz*nz));
      for(const [nx,nz,h] of bounds)if(ax*nx+az*nz>0)r=Math.min(r,h/(ax*nx+az*nz));
      const scar=random()**6;
      r*=1-.067*scar-.028*random();
      const dx=r*ax,dz=r*az;
      const rough=.013*(random()-.5);
      const split=.5+.5*cos(3*t+phase);
      const wear=(round?.038:.012)+.027*random()+.072*scar+.024*split;
      const chip=.003+.015*scar+.009*split;
      const flake=.006*cos(2*t+phase)+.003*sin(5*t+phase);
      const shoulder=level+rough-chip;
      // A worn walking surface rolls over the shoulder to a damp, buried
      // skirt. Its open bottom perimeter is also the lawn exclusion outline.
      vertex(dx*.48,dz*.48,level+.002+.35*rough+flake,1.025,.17);
      vertex(dx*(1-1.84*wear),dz*(1-1.84*wear),level+rough+.47*flake,1,.45);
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
