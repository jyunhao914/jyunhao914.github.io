// A perched collared scops owl. Measurements are cm from the upper surface
// of the branch. The talons, mantle and folded wings form one stationary mesh.
export function makeOwl(T,{materials,textures}){
  const {PI,sin,cos,abs,max,min,pow}=Math, tau=2*PI;
  const clamp=x=>max(0,min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const C=v=>new T.Color(v), V=(...v)=>new T.Vector3(...v);
  const mix=(a,b,t)=>C(a).lerp(C(b),clamp(t));
  let seed=7591;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const root=new T.Group(), rig=new T.Group();
  rig.scale.setScalar(.01);
  root.add(rig);
  root.name="領角鴞";

  // Each row of covert feathers overlaps the next. Dark shafts taper towards
  // the tips, with staggered bars either side and a fine layer of pale barbs.
  const n=256, down=new Uint8Array(n*n*4).fill(255);
  for(let row=-1;row<6;row++){
    for(let col=0;col<8;col++){
      const x0=32*col+(row%2)*16+random()*10;
      const y0=42*row+random()*11, lean=random()*.54-.27;
      const tone=119+random()*113, thickness=2.1+random()*3.1;
      const speck=random(), bend=random()*3, phase=random()*PI;
      for(let y=0;y<70;y++){
        const bar=pow(abs(sin(y*.23+phase)),8);
        for(let x=-23;x<=23;x++){
          const r=abs(x)/24, h=y-r*r*31+random()*4;
          if(h<0)continue;
          const i=4*(((y+y0)&255)*n+((x+x0+y*lean+sin(y*.12)*bend)&255));
          const width=thickness*(.36+.64*sin(y*.061)+bar*.55);
          const shaft=clamp(width*clamp(h*.09)+random()*2-abs(x));
          const fade=.36+.64*clamp(h*.14);
          const stripe=bar*.29+pow(abs(sin((y-abs(x)*.53)*.22+phase)),6)*.45;
          const barb=sin((y-abs(x)*.78)*3)*.16;
          const shade=tone*(.82+.24*r+barb+random()*.28-stripe);
          const value=shade*(1-.87*shaft)+105*speck*clamp((10-h)*.21);
          down[i]=down[i+1]=down[i+2]=clamp((down[i]*(1-fade)+value*fade)/255)*255;
        }
      }
    }
  }
  const map=new T.DataTexture(down,n,n);
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.needsUpdate=true;
  textures.push(map);
  const feather=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.95,side:T.DoubleSide});
  const horn=new T.MeshStandardMaterial({vertexColors:true,roughness:.36});
  const light=new T.MeshBasicMaterial({color:0xfff8e3});
  materials.push(feather,horn,light);
  const cream=0xffefd0, bark=0x84634b, ash=0xb19d88, dark=0x48332e;
  let p=[],c=[],uv=[],idx=[];
  function vertex(x,y,z,color,u=0,v=0){
    p.push(x,y,z); c.push(color.r,color.g,color.b); uv.push(u,v);
    return p.length/3-1;
  }
  function strip(i,stride){
    idx.push(i-stride-1,i-stride,i-1,i-1,i-stride,i);
  }
  function finish(parent,material=feather,x=0,y=0,z=0){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setAttribute("color",new T.Float32BufferAttribute(c,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m=new T.Mesh(g,material);
    m.position.set(x,y,z);
    parent.add(m);
    p=[];c=[];uv=[];idx=[];
    return m;
  }
  // [height, lateral radius, depth radius, centre z, centre x]. A few free
  // barb tips extend beyond each silhouette to break up the smooth contour.
  function plumage(rows,count,paint,repeats,tufts=0){
    function point(row,a){
      const [y,rx,rz,z=0,x=0]=row;
      return V(x+rx*sin(a),y,z+rz*cos(a));
    }
    for(let j=0;j<rows.length;j++)for(let k=0;k<=count;k++){
      const a=(k/count-.5)*tau, v=point(rows[j],a);
      const tint=paint(v,cos(a)).multiplyScalar(1.1+random()*.22);
      const i=vertex(v.x,v.y,v.z,tint,repeats*k/count+.063*sin(a*3+.37*v.y),
        .075*v.y+.07*sin(a*5)+random()*.019);
      if(j && k)strip(i,count+1);
    }
    for(let k=0;k<tufts;k++){
      const j=Math.floor(random()*(rows.length-1)),a=tau*random();
      const base=point(rows[j],a), tip=point(rows[j+1],a);
      const u=.2+.71*random();
      const v=base.clone().lerp(tip,u);
      const dir=base.sub(tip).normalize().multiplyScalar(.56+random()*.65);
      const w=.054+.19*random();
      const color=paint(v,cos(a)).multiplyScalar(.74+.82*random());
      const i=vertex(v.x-w*cos(a),v.y,v.z+w*sin(a),color);
      vertex(v.x+w*cos(a),v.y,v.z-w*sin(a),color);
      vertex(v.x+dir.x+.37*sin(a),v.y+dir.y,v.z+dir.z+.37*cos(a),color);
      idx.push(i,i+1,i+2);
    }
  }
  // Rounded tapered curves for the nape tufts, digits and hooked beak.
  function curve(points,radius,tint,sides=7){
    const path=new T.CatmullRomCurve3(points.map(a=>V(...a)));
    const steps=(points.length-1)*3, frames=path.computeFrenetFrames(steps,false);
    for(let j=0;j<=steps;j++){
      const t=j/steps, mid=path.getPointAt(t), r=radius(t);
      for(let k=0;k<=sides;k++){
        const a=tau*k/sides;
        const v=mid.clone().addScaledVector(frames.normals[j],cos(a)*r)
          .addScaledVector(frames.binormals[j],sin(a)*r);
        const i=vertex(v.x,v.y,v.z,tint(t),k/sides,t);
        if(j&&k)strip(i,sides+1);
      }
    }
  }
  function oval(x,y,z,rx,ry,rz,tint,count=16){
    for(let j=0;j<=count/2;j++){
      const a=(j*2/count-.5)*PI;
      for(let k=0;k<=count;k++){
        const b=tau*(k/count-.5);
        const i=vertex(x+rx*cos(a)*sin(b),y+ry*sin(a),z+rz*cos(a)*cos(b),C(tint));
        if(j&&k)strip(i,count+1);
      }
    }
  }

  // Tail and layered primaries fold back and clear the perch.
  for(let j=-3;j<=3;j++){
    const x=j*1.43;
    plumage([[-3+abs(j)*.53,.1,.1,-16,x],[-2+abs(j)*.53,1.51,.53,-15,x],
      [6,1.86,.72,-9.2,x*.8],[14,1.35,.55,-4,x*.64]],8,
      v=>mix(0x554032,ash,.48+.47*sin(2.74*v.y)),1);
  }
  plumage([[2.3,.05,.05,-5],[3.8,3.8,4.8,-3.5],[6.8,6.2,7.4,-2.3],
    [11,7.5,8.7,-1.27],[17,7.8,8.8,-.4],[20,7.5,8.3,.06],
    [23,6.9,7,.4],[26,4.8,4.8,.75],[27.5,0,0,1]],32,(v,f)=>{
      const bib=smooth((f-.26)*1.49)*smooth((v.y-4)*.21);
      const collar=smooth((v.y-19)/2.4);
      return mix(bark,cream,bib*(.9-.19*collar)+.08).multiplyScalar(1-.52*smooth((v.y-19.35)*.38));
    },4,654);
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const x=s*(5.82+j*.51);
      plumage([[.39+j*.73,.08,.12,-13+j*.94,x*.77],
        [2.3+j*.72,.7,1.28,-11+j*.93,x*.9],[12,.88,2.24,-7.6+j*1.47,x],
        [20,.37,1.6,-3.1+j*1.13,x*.72]],9,v=>mix(dark,ash,.51+.47*cos(v.y*1.87)),1);
    }
    plumage([[5.5,.1,.1,-8.2,6.1*s],[9,1.85,3.4,-5.2,6.7*s],
      [14,2.37,5.3,-2,7.45*s],[18,2.45,5.5,-.6,7.35*s],
      [21,1.83,4.2,.24,6.55*s],[23,1,2.8,.56,5.82*s],[24,0,0,.38,5.7*s]],18,
      (v,f)=>mix(bark,cream,.09+.8*smooth((f-.75)*4)*smooth((v.y-10)*.24)),2,174);
    const x=3.12*s;
    plumage([[.45,1.18,1.15,0,x],[1.45,1.87,1.82,-.18,x],[4,2.54,3.51,-.63,x],
      [7.2,2.78,3.6,-.2,x],[10,2.1,2.1,-.8,x]],14,v=>mix(ash,cream,.21+v.y*.049),1,98);
  }
  const bird=finish(rig);
  // Two toes curl each way around a branch of radius 4.2 cm.
  for(const side of [-1,1])for(const direction of [-1,1])for(const split of [-1,1]){
    const x=3.12*side, length=(direction>0?.84:.7)+split*.08;
    const finger=t=>[x+split*(.37+.65*t),-4.2+4.55*cos(length*t),direction*4.55*sin(length*t)];
    curve([[x,1.76,0],finger(.06),finger(.56),finger(1)],t=>.51-.23*t,
      t=>mix(0xa47745,0xd7ad6e,.5+.45*sin(30*t)));
    const end=finger(1);
    curve([end,[end[0],end[1]-.42,end[2]+.32*direction],
      [end[0],end[1]-1.2,end[2]+.37*direction]],t=>.31*(1-t),t=>mix(0x513e30,0x1f1711,t));
  }
  finish(rig,horn);

  // Broad, flattened skull with an outward swept crest on either side.
  plumage([[-4.4,0,0,.2],[-3.6,4.6,4.9,.36],[-2,7.1,6.27,.56],
    [.6,7.97,6.61,.11],[3,8.36,6.83,0],[5,7.9,6.74,-.19],
    [6.82,6.48,5.22,-.45],[7.86,4.7,3.7,-.6],[8.3,0,0,-.77]],32,
    (v,f)=>mix(bark,cream,.11+.73*clamp((-v.y-.31)*.48)*max(f,0)),4,415);
  for(const s of [-1,1]){
    for(let k=0;k<4;k++){
      const y=10.67-.72*k, x=8.68+.06*k, z=1.7-k*1.12;
      plumage([[2.25,1.21,1.6,z+1.23,5.75*s],[5.3,1.95,1.61,z+.84,6.24*s],
        [7.32,1.36,1.04,z,7.42*s],[y,.05,.09,z-1.11,x*s]],11,
        (v,f)=>mix(dark,ash,clamp(f)*.83+.18),1);
    }
    // Soft concentric facial ruff. Feather shafts radiate from the eye.
    const radii=[[.01,7.02,dark],[.37,7.14,0x45342d],[.48,7.04,0x82624b],
      [.67,6.92,0xd6b992],[.8,6.63,cream],[.86,6.45,0x876347],
      [.94,6.23,0x584434],[1,5.42,ash]];
    for(let j=0;j<radii.length;j++)for(let k=0;k<=48;k++){
      const [r,d,color]=radii[j], a=tau*k/48, u=r*sin(a), v=r*cos(a);
      const x=2.69+u*(u<0?3.18:4.85);
      const y=2.32-v*(v>0?5.14:4.06)+.77*u;
      const z=d-u*1.48-u*u*.88;
      const tint=C(color).multiplyScalar(.98+.52*random());
      const i=vertex(x*s,y,z,tint,3*k/48,r*.59);
      if(j&&k)strip(i,49);
    }
    // Short overlapping wisps catch the light across the cheek and brow.
    for(let k=0;k<177;k++){
      const a=tau*random(),r=.48+random()*.41,u=sin(a),v=cos(a);
      const x=2.69+r*u*(u<0?3.18:4.85),y=2.32-r*v*(v>0?5.14:4.06)+.77*r*u;
      const z=7.1-.98*(r-.48)-r*u*1.48-(r*u)**2*.88;
      const tint=mix(ash,r<.79?cream:dark,random());
      const i=vertex(s*x,y,z,tint);
      vertex(s*(x+.13*v),y+.13*u,z,tint);
      vertex(s*(x+.83*u),y-.82*v,z-.14-.43*u,tint);
      idx.push(i,i+1,i+2);
    }
    for(let j=0;j<3;j++){
      curve([[s*.45,2.69+j*.48,7.26],[s*2.88,4.05+j*.49,6.96],
        [s*5.32,4.8+j*.61,6.01],[s*8.48,7.29+j*.82,1.54]],
      t=>.57*sin(.03+t*3.11),t=>mix(j===0?dark:cream,bark,t**2),8);
      for(let k=0;k<47;k++){
        const t=random(), x=.53+5.92*t, y=2.89+j*.52+2.54*t+.35*sin(t*PI);
        const z=7.35+.48*sin(t*PI)-1.91*t*t;
        const tint=mix(j===0?dark:cream,ash,random());
        const i=vertex(x*s,y,z,tint);
        vertex(x*s,y+.23,z,tint);
        vertex((x+.9)*s,y+.58+random()*.67,z+.16-.78*t,tint);
        idx.push(i,i+1,i+2);
      }
    }
  }
  const head=finish(bird,feather,0,24.22,1.25);
  curve([[0,2.36,6.19],[0,1.09,7.81],[0,.26,8.5],[0,-1.07,8.22]],
    t=>.73*(1-t**2.16),t=>mix(0xe5b968,0x50382b,t*t),12);
  finish(head,horn);
  for(const s of [-1,1]){
    oval(2.66*s,0,-.07,1.72,1.69,.79,0x241810,20);
    oval(2.66*s,0,.22,1.49,1.5,.72,0xc17121,20);
    oval(2.66*s,-.094,.39,1.39,1.35,.61,0xffbf46,20);
    oval(2.66*s,0,.63,1.055,1.1,.55,0x0f0c0a,20);
  }
  const eyes=finish(head,horn,0,2.35,7.2);
  for(const s of [-1,1]){
    oval(2.66*s-.32,.44,1.12,.197,.16,.083,0xffffff,8);
    oval(2.66*s+.11,.49,1.12,.079,.074,.062,0xffffff,8);
  }
  finish(eyes,light);
  function pose(time,distance,speed,interest,still,lookUp=0,vocal=0){
    const t=still?0:time;
    const glance=(a,b)=>smooth((t%12.4-a)*3.7)*smooth((b-t%12.4)*2.92);
    const scan=.76*glance(2.6,4.72)-.95*glance(8.22,10.66);
    const tilt=glance(5.8,7.63);
    const yaw=still?0:interest+.066*sin(t*1.32)+scan*(1-abs(interest)*.78);
    const dip=still?0:-lookUp-.057*vocal+.033*sin(1.56*t)-.11*tilt;
    head.rotation.set(dip,yaw,.22*tilt+.04*sin(.9*t),"YXZ");
    head.position.y=24.22+.086*sin(2.08*t)-.41*tilt;
    bird.scale.z=1+.007*sin(2.08*t)+.029*vocal;
    const blink=min(abs(t%5.37-2.27),abs(t%8.16-5.35));
    eyes.scale.y=.035+.965*smooth(blink*8.4);
  }
  pose(0,0,0,0,true);
  return {root,pose};
}
