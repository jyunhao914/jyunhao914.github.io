// Pockets of washed stone along the dry garden. All distances are in local
// metres. Keep one indexed surface per pebble in the existing masonry batch.
export function buildShingle(T,data,ground){
  const {p,n,color,uv,idx}=data,{sin,cos,hypot,PI}=Math;
  const stones=[],contacts=[];
  let seed=12835;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Local direction, half-length, spread and shift toward the bank. Leave
  // open runs of sand, particularly where the walk skirts the west edge.
  const pockets=[
    [-2.11,.37,.27,-.16],[-1.76,.29,.17,.03],[-1.16,.72,.37,.02],
    [-.41,.59,.31,-.09],[.06,.36,.21,.05],[.78,.61,.36,-.04],
    [1.17,.29,.17,.02],[1.89,.58,.32,-.05],[2.18,.31,.18,-.22]
  ];
  // Deposit the largest cobbles first. The finer tail of each patch spreads
  // farther into the bed and fills the spaces between the larger stones.
  for(const size of [2,1,0])for(const [centre,span,width,bias] of pockets){
    const count=Math.ceil(span*[45,21,8][size]);
    for(let i=0;i<count;i++){
      const a=[.009,.034,.087][size]+rand()**1.5*[.023,.045,.091][size];
      for(let trial=0;trial<6;trial++){
        const along=(rand()*2-1)*(1.41-.19*size);
        const t=centre+along*span/hypot(2.72*sin(centre),3.83*cos(centre));
        const dx=2.72*cos(t),dz=3.83*sin(t);
        // Invert the undulating boundary in living-lawn, before scattering.
        const wave=1.3*dx+1.17*dz;
        let r=1;
        for(let j=0;j<3;j++)r=1-.069*sin(r*wave);
        r+=(bias+width*((rand()*2-1)*(1-.33*Math.abs(along))-.47*(2-size)))/hypot(dx,dz);
        const x=5.32+dx*r,z=9.54+dz*r;
        if(x-a<3.5 || hypot(x-5.69,z-12.96)<.43+a)continue;
        if(stones.some(s=>(x-s.x)**2+(z-s.z)**2<(.9*(s.a+a))**2))continue;
        stones.push({x,z,a});
        break;
      }
    }
  }

  // A few scree pockets against the toes of the two central stone groups.
  for(const [cx,cz,dx,dz] of [[4.75,8.02,.49,.58],[5.86,8.72,.29,-.51],
    [5.57,11.16,-.36,.67],[6.52,11.39,.23,.44]]){
    for(let i=0;i<38;i++){
      const t=rand(),x=cx+dx*t+(rand()-.5)*.28,z=cz+dz*t+(rand()-.5)*.24;
      const a=.012+.103*rand()**3;
      if(stones.every(s=>(x-s.x)**2+(z-s.z)**2>(.79*(s.a+a))**2))stones.push({x,z,a});
    }
  }
  // Small fans of grit at the outside of the rake runs, where the
  // coarser chips collect. Keep seed changes out of the larger boulders.
  const resume=seed;
  for(const [cx,cz,rx,rz,t0,t1] of [
    [5.51,8.03,1,.87,1.42,2.26],[5.51,8.03,1,.85,2.87,3.64],
    [6.05,11.55,1.02,.82,3.45,4.46],[6.04,11.57,.99,.84,1.28,2.02],
    [7.07,9.32,.45,.49,1.81,4.28]
  ]){
    for(let j=0;j<57;j++){
      const t=t0+(t1-t0)*rand(),r=.88+.23*rand();
      const x=cx+rx*cos(t)*r,z=cz+rz*sin(t)*r;
      const a=.009+.059*rand()**4;
      if(stones.every(o=>(x-o.x)**2+(z-o.z)**2>(.91*(o.a+a))**2))stones.push({x,z,a});
    }
  }
  seed=resume;
  // A rolled shoulder, broader base and shallow crown. Blend the normals
  // across the entire cap, including the pole. The skirt ends under sand.
  const profiles=[
    [[1,-.4],[.73,.74]],
    [[.94,-.4],[1,.23],[.61,.85]],
    [[.94,-.4],[1,.15],[.86,.62],[.48,.92]]
  ];
  const u=new T.Vector3(),v=new T.Vector3(),normal=new T.Vector3();
  for(const {x,z,a} of stones){
    const size=a<.033?0:a<.087?1:2;
    const profile=profiles[size],sides=[5,9,15][size];
    const b=a*(.54+.41*rand()),h=a*(.32+.43*rand());
    const angle=PI*rand(),cs=cos(angle),sn=sin(angle);
    const y=ground(x,z)-h*(.03+.34*rand());
    const phase=rand()*2*PI,tilt=.49*rand()-.245;
    // Concentrate the chips around local shale, with occasional
    // pale quartz and blue slate. Keep one pair of samples per stone
    // so the contact footprints stay aligned with the sand.
    const mineral=rand(),warmth=.24*rand()-.116;
    const tone=.43+.76*mineral+.37*mineral**7;
    const slate=1-T.MathUtils.smoothstep(mineral,.03,.38);
    const start=p.length/3;
    function vertex(dx,dy,dz){
      const X=x+cs*dx-sn*dz,Z=z+sn*dx+cs*dz;
      const shade=tone*(.46+.54*T.MathUtils.smoothstep(dy,-.15,.69));
      p.push(X,y+h*(dy+tilt*dx/a),Z);
      uv.push(X,Z);
      color.push(shade*(1+warmth-.24*slate),shade,shade*(1.04-.96*warmth+.37*slate));
      n.push(0,0,0);
    }
    const first=idx.length;
    for(let j=0;j<profile.length;j++){
      const [radius,level]=profile[j];
      for(let k=0;k<sides;k++){
        const t=2*PI*k/sides;
        const wear=radius*(1+.077*cos(3*t+phase)+.039*sin(4*t-phase));
        vertex(a*(wear*cos(t)+.13*level),level,b*wear*sin(t));
        const i=start+j*sides+k,next=i-k+(k+1)%sides;
        if(j)idx.push(i-sides,i,next-sides,next-sides,i,next);
        if(j===profile.length-1)idx.push(i,start+profile.length*sides,next);
      }
    }
    vertex(a*.13,1,0);
    for(let j=first;j<idx.length;j+=3){
      const i=3*idx[j],k=3*idx[j+1],l=3*idx[j+2];
      u.fromArray(p,i);v.fromArray(p,k).sub(u);
      normal.fromArray(p,l).sub(u);
      v.cross(normal).normalize();
      for(let q=j;q<j+3;q++){
        const at=idx[q]*3;
        n[at]+=v.x;n[at+1]+=v.y;n[at+2]+=v.z;
      }
    }
    for(let j=start*3;j<n.length;j+=3)normal.fromArray(n,j).normalize().toArray(n,j);
    if(size)contacts.push([x,z,hypot(cs*a,sn*b),hypot(sn*a,cs*b)]);
  }
  return contacts;
}
