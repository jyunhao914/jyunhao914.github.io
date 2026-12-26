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
      const tone=127+random()*110, thickness=1.12+random()*3.12;
      const speck=random(), bend=random()*3, phase=random()*PI;
      for(let y=0;y<70;y++){
        const bar=pow(abs(sin(y*.23+phase)),8);
        for(let x=-23;x<=23;x++){
          const r=abs(x)/24, h=y-r*r*31+random()*4;
          if(h<0)continue;
          const i=4*(((y+y0)&255)*n+((x+x0+y*lean+sin(y*.12)*bend)&255));
          const width=thickness*(.36+.64*sin(y*.061)+bar*.55);
          const shaft=clamp(width*clamp(h*.09)+random()*1.46-abs(x-.97*sin(.28*y+phase)));
          const arrow=pow(max(0,cos(.51*(y-.62*abs(x))+phase)),8)*clamp(1-abs(x)*.067);
          const fade=.36+.64*clamp(h*.14);
          const stripe=bar*.29+pow(abs(sin((y-abs(x)*.53)*.22+phase)),6)*.45;
          const barb=sin((y-abs(x)*.78)*3)*.16;
          const shade=tone*(.82+.24*r+barb+random()*.28-stripe);
          const value=shade*(1-.78*shaft-.52*arrow)+89*speck*clamp((10-h)*.21);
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
  const cream=0xe9d3ad, bark=0x88674d, ash=0xa59380, dark=0x49392e;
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
      const i=vertex(v.x,v.y,v.z,tint,repeats*k/count+.103*sin(a*3+.49*v.y)+.04*sin(a*7+.57*v.y),
        .083*v.y+.091*sin(a*5)+random()*.032);
      if(j && k)strip(i,count+1);
    }
    for(let k=0;k<tufts;k++){
      const j=Math.floor(random()*(rows.length-1)),a=tau*random();
      const base=point(rows[j],a), tip=point(rows[j+1],a);
      const u=.2+.71*random();
      const v=base.clone().lerp(tip,u);
      const dir=base.sub(tip).normalize().multiplyScalar(.36+random()*.52);
      const w=.058+.124*random();
      const color=paint(v,cos(a)).multiplyScalar(.4+.73*random());
      const i=vertex(v.x-w*cos(a),v.y,v.z+w*sin(a),color);
      vertex(v.x+w*cos(a),v.y,v.z-w*sin(a),color);
      const lift=.31+.31*random();
      vertex(v.x+dir.x+lift*sin(a),v.y+dir.y*1.23,v.z+dir.z+lift*cos(a),color.clone().multiplyScalar(1.44));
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
      const spots=.115*sin(v.x*2.1+.48*v.y)+.072*sin(v.x*.59+2*v.y);
      const mottled=smooth((v.y-12)*.185)*(.26+.13*cos(1.61*v.y+.42*v.x));
      return mix(bark,cream,bib*(.96-.49*collar-mottled)+spots)
        .multiplyScalar((1-.61*smooth((v.y-18.3)*.37))*(.63+.37*smooth((v.y-4)*.26)));
    },4.64,2390);
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const x=s*(5.82+j*.51);
      plumage([[.39+j*.73,.08,.12,-13+j*.94,x*.77],
        [2.3+j*.72,.7,1.28,-11+j*.93,x*.9],[12,.88,2.24,-7.6+j*1.47,x],
        [20,.37,1.6,-3.1+j*1.13,x*.72]],9,v=>mix(dark,ash,.51+.47*cos(v.y*1.87)),1);
    }
    plumage([[5.5,.1,.1,-8.2,6.1*s],[9,1.85,3.4,-5.2,6.7*s],
      [14,2.37,5.3,-2,7.45*s],[16,2.49,5.55,-1.16,7.43*s],[18,2.4,5.35,-.6,7.29*s],
      [20,2.13,4.74,-.1,6.88*s],[21,1.9,4.2,.24,6.55*s],[23,1,2.8,.56,5.82*s],[24,0,0,.38,5.7*s]],18,
      (v,f)=>mix(dark,cream,.19+.7*smooth((f-.55)*3)*smooth((v.y-9)*.24)
        +.23*pow(max(0,sin(v.y*2.5+v.z*.66)),6)+.135*sin(v.z*1.36)),2.6,786);
    const x=3.12*s;
    plumage([[.45,1.18,1.15,0,x],[1.45,1.87,1.82,-.18,x],[4,2.54,3.51,-.63,x],
      [7.2,2.78,3.6,-.2,x],[10,2.1,2.1,-.8,x]],14,v=>mix(bark,cream,.19+v.y*.073).multiplyScalar(.48+.41*smooth((4-v.y)*.46)),1.7,214);
  }
  // Layer individual fans of feathers across the seams between the
  // shoulders, legs and the body. Their free ends follow the curvature
  // of the breast instead of lying on a flat sheet.
  function fringe(count,rx,rz,mid,y,length,palette,arc=PI){
    const step=2*arc/count;
    for(let k=0;k<count;k++){
      const a=(k+.5)*step-arc,lean=(random()-.5)*step*.53;
      const w=step*(.53+.28*random()),l=length*(.68+.44*random());
      const base=y+.29*sin(5*a)+.24*random(),tone=.71+.41*random();
      const u0=random(),v0=random();
      for(let row=0;row<4;row++){
        const t=row/3;
        for(let j=-2;j<=2;j++){
          const f=j*.5,angle=a+f*w*(1-.45*t*t)+lean*t;
          const depth=-.14+.55*sin(t*2.1)+.143*cos(f*3.1)-1.17*(1-t)**3;
          const tint=mix(palette[0],palette[1],.29+.52*abs(f)+.17*t);
          const i=vertex((rx+depth)*sin(angle),base-l*t*(1-.3*f*f),mid+(rz+depth)*cos(angle),
            tint.multiplyScalar(tone*(.71+.29*t)),u0+f*.038,v0-.16*t);
          if(row&&j>-2)strip(i,5);
        }
      }
    }
  }
  fringe(39,7.78,8.52,.07,20.84,1.95,[0x624938,ash]);
  fringe(35,7.64,8.59,.15,21.83,2.36,[dark,ash]);
  fringe(24,7.62,8.78,.16,22.64,2.44,[0x695042,0xb59672],1.62);
  fringe(27,7.67,8.66,-.39,17.51,1.9,[0xb69678,cream],1.61);
  fringe(29,7.58,8.75,-.82,15.86,1.87,[0xa68260,cream],1.6);
  fringe(29,7.52,8.72,-1.17,13.98,1.94,[0xb39575,cream],1.64);
  // Pale tips to the overlapping breast coverts. The wing fringe
  // follows a narrower arc than the scalloped underside.
  fringe(25,7.32,8.37,-1.66,11.93,2.1,[0x82604b,cream],1.88);
  fringe(23,6.92,8.16,-2,10.21,2.45,[0x6e4c33,cream],1.98);
  fringe(24,6.61,7.84,-2.22,8.62,2,[0x76543e,ash],1.88);
  const bird=finish(rig);
  // Two toes curl each way around a branch of radius 4.2 cm.
  for(const side of [-1,1])for(const direction of [-1,1])for(const split of [-1,1]){
    const x=3.12*side, length=(direction>0?.84:.7)+split*.08;
    const finger=t=>[x+split*(.37+.65*t),-4.2+4.55*cos(length*t),direction*4.55*sin(length*t)];
    curve([[x,1.76,0],finger(.06),finger(.56),finger(1)],t=>.56-.22*t,
      t=>mix(0x96735b,0xdcc198,.52+.47*sin(39*t)).multiplyScalar(.71+.29*cos(17*t)));
    const end=finger(1);
    curve([end,[end[0],end[1]-.42,end[2]+.32*direction],
      [end[0],end[1]-1.2,end[2]+.37*direction]],t=>.31*(1-t),t=>mix(0x513e30,0x1f1711,t));
  }
  finish(rig,horn);

  // Broad, flattened skull with an outward swept crest on either side.
  plumage([[-4.4,0,0,.2],[-3.6,4.6,4.9,.36],[-2,7.1,6.27,.56],
    [.6,7.97,6.61,.11],[3,8.36,6.83,0],[5,7.9,6.74,-.19],
    [6.82,6.48,5.22,-.45],[7.86,4.7,3.7,-.6],[8.3,0,0,-.77]],32,
    (v,f)=>mix(bark,cream,.11+.73*clamp((-v.y-.31)*.48)*max(f,0)),4.5,1160);
  for(const s of [-1,1]){
    for(let k=0;k<4;k++){
      const y=9.86-.57*k+.19*s*sin(k*3.87), x=8.27+.12*k, z=1.7-k*1.12;
      plumage([[2.25,1.41,1.6,z+1.23,5.75*s],[5.3,1.95,1.61,z+.84,6.24*s],
        [7.32,1.36,1.04,z,7.42*s],[y,.11,.14,z-1.11,x*s]],11,
        (v,f)=>mix(dark,ash,clamp(f)*.83+.18),1);
    }
    // Soft concentric facial ruff. Feather shafts radiate from the eye.
    const radii=[[.01,7.02,dark],[.37,7.14,0x45342d],[.48,7.04,0x82624b],
      [.67,6.92,0xb89d78],[.8,6.63,cream],[.86,6.45,0x876347],
      [.94,6.23,0x584434],[1,5.42,ash]];
    for(let j=0;j<radii.length;j++)for(let k=0;k<=48;k++){
      const [r,d,color]=radii[j], a=tau*k/48, u=r*sin(a), v=r*cos(a);
      const x=2.69+u*(u<0?3.18:4.85);
      const y=2.32-v*(v>0?5.14:4.06)+.77*u;
      const z=d-u*1.48-u*u*.88+.062*sin(19*a+r*3.1);
      const tint=C(color).lerp(C(ash),.17+.16*cos(12*a)).multiplyScalar(.82+.62*random());
      const i=vertex(x*s,y,z,tint,3*k/48,r*.59);
      if(j&&k)strip(i,49);
    }
    // Short overlapping wisps catch the light across the cheek and brow.
    for(let k=0;k<552;k++){
      const a=tau*random(),r=.36+random()*.56,u=sin(a),v=cos(a);
      const x=2.69+r*u*(u<0?3.18:4.85),y=2.32-r*v*(v>0?5.14:4.06)+.77*r*u;
      const z=7.1-.98*(r-.48)-r*u*1.48-(r*u)**2*.88;
      const tint=mix(dark,r<.79?cream:ash,random());
      const i=vertex(s*x,y,z,tint);
      vertex(s*(x+.067*v),y+.067*u,z,tint);
      vertex(s*(x+.65*u),y-.63*v,z-.062-.33*u,tint);
      idx.push(i,i+1,i+2);
    }
    for(let j=0;j<3;j++){
      curve([[s*.45,2.69+j*.48,7.26],[s*2.88,4.05+j*.49,6.96],
        [s*5.32,4.76+j*.54,6.01],[s*8.63,6.84+j*.78,1.54]],
      t=>.47*sin(.03+t*3.11),t=>mix(j===0?dark:cream,bark,t**2),8);
      for(let k=0;k<109;k++){
        const t=random(), x=.53+5.92*t, y=2.89+j*.52+2.54*t+.35*sin(t*PI);
        const z=7.35+.48*sin(t*PI)-1.91*t*t;
        const tint=mix(j===0?dark:cream,ash,random()).multiplyScalar(.68+.38*random());
        const i=vertex(x*s,y,z,tint);
        vertex(x*s,y+.069,z,tint);
        vertex((x+.56)*s,y+.32+random()*.55,z+.08-.48*t,tint);
        idx.push(i,i+1,i+2);
      }
    }
  }
  fringe(36,7.94,6.71,.15,.84,2.36,[dark,ash]);
  fringe(30,7.51,6.78,.24,-.46,1.97,[0x65503a,cream]);
  const head=finish(bird,feather,0,24.22,1.25);
  curve([[0,2.73,6.53],[0,1.35,7.64],[0,.55,8.69],[0,-.84,8.47]],
    t=>.67*(1-t**2.16),t=>mix(0xc79457,0x31221b,t**1.32),14);
  for(const s of [-1,1])oval(s*.43,1.19,8.19,.105,.188,.13,0x281d18,10);
  finish(head,horn);
  // The dark pupil and flecked iris share one cornea. The upper
  // surface catches a broken reflection of the canopy, while the brows
  // shade the iris and the lower edge catches stray reflected daylight.
  for(const s of [-1,1]){
    oval(2.66*s,0,-.18,1.66,1.64,.78,0x251e19,24);
    for(let j=0;j<=20;j++){
      const r=1-j/20;
      for(let k=0;k<=64;k++){
        const a=tau*k/64,u=cos(a),v=sin(a);
        const x=r*u,y=r*v;
        const shaft=.51+.32*cos(28*a+1.7*r)+.17*sin(37*a+.91*r);
        const fleck=smooth((r-.49)*10)*(.62*shaft+.25*sin(29*r)+.34);
        const rim=smooth((r-.80)*6.3);
        const pupil=smooth((.555-r+.013*sin(a*5))*19);
        const iris=mix(0xe58338,0xffdb77,fleck)
          .multiplyScalar(1.44-.86*smooth(y+.31))
          .lerp(C(0x291a15),rim)
          .lerp(C(0x090908),pupil);
        const sky=smooth((y-.14+.11*sin(29*x)+.032*sin(67*x))*7)*smooth((.86-r)*4);
        iris.lerp(C(0x9eafbd),.21*sky);
        const i=vertex(2.66*s+1.49*x,1.46*y,.18+.75*(1-r*r)-s*x*.15,iris);
        if(j&&k)strip(i,65);
      }
    }
  }
  const eyes=finish(head,horn,0,2.35,7.18);
  for(const s of [-1,1]){
    oval(2.66*s-.37,.37,.855+.034*s,.181,.154,.085,0xffffff,10);
    oval(2.66*s-.12,.44,.88,.067,.07,.052,0xffffff,8);
  }
  finish(eyes,light);
  function pose(time,distance,speed,interest,still,lookUp=0,vocal=0){
    const t=still?0:time;
    const glance=(a,b)=>smooth((t%12.4-a)*3.7)*smooth((b-t%12.4)*2.92);
    const scan=.69*glance(2.6,4.72)-.87*glance(8.22,10.66);
    const tilt=glance(5.8,7.63);
    const settle=glance(1.1,2.1)-.53*glance(6.34,7.41);
    const breathe=sin(t*2.08+.31*sin(t*.73));
    // Small lateral parallax checks between long, stationary watches.
    const peer=glance(3.53,4.33)-glance(10.88,11.95);
    const yaw=still?0:interest+.066*sin(t*1.32)+scan*(1-abs(interest)*.78);
    const dip=still?0:-lookUp-.057*vocal+.033*sin(1.56*t)-.11*tilt;
    head.rotation.set(dip,yaw,.22*tilt+.04*sin(.9*t),"YXZ");
    head.position.x=.32*settle+.22*sin(yaw)+.91*peer;
    head.position.z=1.25+.32*settle+.08*breathe+.63*abs(peer);
    head.position.y=24.08+.106*breathe-.41*tilt+.18*settle;
    bird.scale.x=1+.006*breathe;
    bird.rotation.y=.037*sin(yaw);
    bird.rotation.z=-.027*peer;
    bird.scale.z=1+.012*breathe+.024*vocal;
    const blink=min(abs(t%5.37-2.27),abs(t%8.16-5.35));
    eyes.scale.y=.035+.965*smooth(blink*8.4);
  }
  pose(0,0,0,0,true);
  return {root,pose};
}
