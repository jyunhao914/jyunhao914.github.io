// A perched collared scops owl. Measurements are cm from the upper surface
// of the branch. The feet stay planted as the body and head move above them.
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
  const n=512, down=new Uint8Array(n*n*4).fill(255);
  for(let row=0;row<8;row++)for(let col=0;col<8;col++){
    const x0=64*col+(row%2)*32+random()*15,y0=row*64+12*random();
    const lean=.32*(random()-.5),phase=random()*tau,shaftWidth=1.35+4*random();
    const tone=140+71*random(),fade=.82+.16*random();
    // Work outwards from the tip and overlap successive rows. Barbs
    // bend out from the shaft and carry short irregular transverse bars.
    for(let y=0;y<113;y++){
      const dx=x0+lean*y+1.9*sin(y*.057+phase);
      const shaft=shaftWidth*(.35+.65*smooth(y*.05))*(1+.23*sin(y*.21));
      for(let x=-44;x<=44;x++){
        const r=abs(x)/45,h=y-52*r*r;
        if(h<0)continue;
        const i=4*(((y+y0)&511)*n+((x+dx)&511));
        const line=y-.64*abs(x)-.008*x*x;
        const ray=sin(line*2+.88*sin(line*.48+phase));
        const edge=smooth((h+3*ray+random()*4)*.11)*smooth((1-r)*5);
        const streak=1-smooth((abs(x)-shaft+.7*sin(.37*y)+random()*2)*.42);
        const bar=pow(max(0,cos(line*.235+phase)),6);
        const stripe=bar*(.42+.21*sin(.47*y+phase))+.71*streak
          +.19*pow(max(0,sin(.53*line+.13*x+phase)),3);
        const stipple=.16*ray+.29*(random()-.5)+.13*sin(x*2.8+y*1.7);
        const value=tone*max(.13,1.05-stripe+stipple)+34*(1-smooth(h*.11));
        const alpha=edge*fade;
        down[i]=down[i+1]=down[i+2]=min(255,down[i]*(1-alpha)+value*alpha);
      }
    }
  }
  // Keep the original noise sequence for the Blender-baked vertices.
  seed=1068697880;
  const map=new T.DataTexture(down,n,n);
  map.anisotropy=4;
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
  const cream=0xf6e0bb, bark=0x89694c, ash=0xb09f8a, dark=0x49392e;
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
      const i=vertex(v.x,v.y,v.z,tint,repeats*k/count+.042*sin(a*3+.34*v.y)+.019*sin(a*7+.46*v.y),
        .078*v.y+.062*sin(a*5)+random()*.018);
      if(j && k)strip(i,count+1);
    }
    for(let k=0;k<tufts;k++){
      const j=Math.floor(random()*(rows.length-1)),a=tau*random();
      const base=point(rows[j],a), tip=point(rows[j+1],a);
      const u=.2+.71*random();
      const v=base.clone().lerp(tip,u);
      const dir=base.sub(tip).normalize().multiplyScalar(.38+random()*.51);
      const w=.023+.055*random();
      const color=paint(v,cos(a)).multiplyScalar(.56+.65*random());
      const i=vertex(v.x-w*cos(a),v.y,v.z+w*sin(a),color,k*.317,k*.149);
      vertex(v.x+w*cos(a),v.y,v.z-w*sin(a),color,k*.317+.021,k*.149);
      const lift=.27+.19*random();
      vertex(v.x+dir.x+lift*sin(a),v.y+dir.y*1.1,v.z+dir.z+lift*cos(a),color.clone().multiplyScalar(1.39),k*.317+.011,k*.149-.08);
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
      const w=step*(.49+.39*random()),l=length*(.76+.52*random());
      const base=y+.57*sin(5*a+y*.71)+.88*random(),tone=.65+.61*random();
      const u0=random(),v0=random();
      for(let row=0;row<4;row++){
        const t=row/3;
        for(let j=-2;j<=2;j++){
          const f=j*.5,angle=a+f*w*(1-.45*t*t)+lean*t;
          const depth=-.13+.50*sin(t*2.48)+.112*cos(f*3.1)-.59*(1-t)**3+.117*sin(13*a+y*.91);
          const tint=mix(palette[0],palette[1],.21+.69*abs(f)+.29*t)
            .multiplyScalar(1.14-.58*(1-abs(f))*(1-smooth((t-.64)*3)));
          const i=vertex((rx+depth)*sin(angle),base-l*t*(1-.28*f*f),mid+(rz+depth)*cos(angle),
            tint.multiplyScalar(tone*(.81+.27*t)),u0+f*.051,v0-.166*t);
          if(row&&j>-2)strip(i,5);
        }
      }
    }
  }
  const coverts=p.length/3;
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
  // Blend the normals of the small free vanes toward the mantle. Their
  // bottom edges would otherwise read as rows of overlapping hard scales.
  const mantle=bird.geometry.attributes;
  const normal=V(),surface=V();
  for(let i=coverts;i<mantle.position.count;i++){
    surface.fromBufferAttribute(mantle.position,i);
    surface.y=.42*(surface.y-16);
    surface.z+=1;
    normal.fromBufferAttribute(mantle.normal,i);
    // The covering strips run downwards, so their front normals point in.
    normal.lerp(surface.normalize().negate(),.56).normalize();
    mantle.normal.setXYZ(i,normal.x,normal.y,normal.z);
  }
  // Two toes curl each way around a branch of radius 4.2 cm.
  for(const side of [-1,1])for(const direction of [-1,1])for(const split of [-1,1]){
    const x=3.12*side, length=(direction>0 ? .84 : .7)+split*.08;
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
      const y=8.35+.79*sin(k*1.32+.67*s)-.19*k, x=7.56+.29*cos(k*1.66)+.12*s, z=1.7-k*.87;
      plumage([[2.25,1.41,1.6,z+1.23,5.75*s],[5.3,1.95,1.61,z+.84,6.24*s],
        [6.79,1.23,1.28,z,6.96*s],[y,.073,.061,z-.42,x*s]],11,
        (v,f)=>mix(dark,ash,clamp(f)*.71+.23+.13*sin(4*v.y+v.x*.19)),1);
    }
    // Soft concentric facial ruff. Feather shafts radiate from the eye.
    const radii=[[.01,7.02,dark],[.37,7.14,0x45342d],[.48,7.04,0x82624b],
      [.67,6.92,0xb89d78],[.8,6.63,cream],[.86,6.45,0x876347],
      [.94,6.23,0x584434],[1,5.42,ash]];
    for(let j=0;j<radii.length;j++)for(let k=0;k<=48;k++){
      const [r,d,color]=radii[j], a=tau*k/48, u=r*sin(a), v=r*cos(a);
      const x=2.69+u*(u<0?2.94:4.85);
      const y=2.32-v*(v>0?4.71:4.06)+.52*u;
      const z=d-u*1.48-u*u*.88+.051*sin(19*a+r*3.1);
      const tint=C(color).lerp(C(ash),.17+.16*cos(12*a)).multiplyScalar(.82+.62*random());
      const i=vertex(x*s,y,z,tint,3*k/48,r*.48+.046*sin(19*a));
      if(j&&k)strip(i,49);
    }
    // Short overlapping wisps catch the light across the cheek and brow.
    for(let k=0;k<552;k++){
      const a=tau*random(),r=.425+random()*.5,u=sin(a),v=cos(a);
      const x=2.69+r*u*(u<0?2.85:4.85),y=2.32-r*v*(v>0?4.71:4.06)+.52*r*u;
      const z=7.1-1.06*(r-.48)-r*u*1.48-(r*u)**2*.88;
      const tint=mix(dark,r<.79?cream:ash,random());
      const i=vertex(s*x,y,z,tint,k*.174,k*.119);
      vertex(s*(x+.081*v),y+.081*u,z,tint,k*.174+.016,k*.119);
      vertex(s*(x+.59*u),y-.63*v,z-.012-.22*u,tint,k*.174+.006,k*.119-.06);
      idx.push(i,i+1,i+2);
    }
    for(let j=0;j<3;j++){
      curve([[s*.45,2.69+j*.43,7.26],[s*2.88,3.96+j*.37,6.81],
        [s*5.32,4.54+j*.37,5.54],[s*7.41,5.96+j*.41,1.54]],
      t=>(.25+.12*j)*sin(.03+t*3.11),t=>mix(j===0?dark:ash,bark,t**2),8);
      for(let k=0;k<109;k++){
        const t=random(), x=.53+5.92*t, y=2.78+j*.43+2.38*t+.59*sin(t*PI)+.166*sin(k*2.34+j);
        const z=7.44+.48*sin(t*PI)-1.87*t*t+.114*sin(k*5.37);
        const tint=mix(j===0?dark:cream,ash,random()).multiplyScalar(.89+.66*random());
        const i=vertex(x*s,y,z,tint);
        vertex(x*s,y+.134,z,tint);
        vertex((x+.56)*s,y+.09+random()*.44,z+.09-.46*t,tint);
        idx.push(i,i+1,i+2);
      }
    }
  }
  fringe(36,7.94,6.71,.15,.84,2.36,[dark,ash]);
  fringe(30,7.51,6.78,.24,-.46,1.97,[0x65503a,cream]);
  const head=finish(bird,feather,0,24.22,1.25);
  // Stagger the free tips of the ear tufts and fleck the soft feathers
  // covering the cere. Extra barbs share one draw outside the baked cage.
  for(const side of [-1,1]){
    for(let j=0;j<460;j++){
      const a=tau*random(),t=random(),h=5.1+t*2.94;
      const x=6.04+t*1.56+(1.96-t*1.28)*sin(a);
      const z=.91-.38*t+(3.01-t*1.71)*cos(a);
      const tone=mix(dark,ash,random()).multiplyScalar(.82+.57*cos(a));
      const i=vertex(side*x,h,z,tone,t,a);
      vertex(side*(x+.14*cos(a)),h,z-.14*sin(a),tone,t+.018,a);
      vertex(side*(x+.42+.18*sin(a)),h+.5+.79*random(),z-.32+.09*cos(a),tone,t+.016,a+.095);
      idx.push(i,i+1,i+2);
    }
    for(let j=0;j<275;j++){
      const t=random(),x=.12+random()*(.85-.48*t);
      const y=3.14-t*1.81+.16*sin(17*x);
      const z=7.38+1.25*t-.32*x;
      const tone=mix(dark,ash,random());
      const i=vertex(side*x,y,z,tone,t,x);
      vertex(side*(x+.063),y,z,tone,t+.015,x);
      vertex(side*(x+.10),y-.23-.49*random(),z+.25-.46*t,tone,t+.01,x+.08);
      idx.push(i,i+1,i+2);
    }
  }
  for(let k=0;k<650;k++){
    const a=tau*random(),r=random();
    const x=5.76*r*sin(a),z=3.35*r*cos(a)-.69;
    const y=8.24-.59*r;
    const tone=mix(dark,bark,random()).multiplyScalar(.65+random());
    const i=vertex(x,y,z,tone,a,r);
    vertex(x+.107,y,z,tone,a+.012,r);
    vertex(x+.24*sin(a),y+.069+.247*random(),z-.74,tone,a+.009,r+.076);
    idx.push(i,i+1,i+2);
  }
  const tufts=finish(head);
  tufts.userData.overcoat=true;
  // Ear tufts flatten when the head dips, lifting at a new sound.
  for(const mesh of [head,tufts]){
    const g=mesh.geometry,pos=g.attributes.position;
    const delta=new T.BufferAttribute(new Float32Array(pos.count*3),3);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const amount=smooth((y-5.24)/3.8)*smooth((abs(x)-4.9)*.63)*smooth((5-z)*.6);
      delta.setXYZ(i,.29*amount*Math.sign(x),-1.14*amount,-1.26*amount);
    }
    g.morphTargetsRelative=true;
    g.morphAttributes.position=[delta];
    mesh.updateMorphTargets();
  }
  curve([[0,2.73,6.53],[0,1.35,7.89],[0,.55,8.57],[0,-.84,8.47]],
    t=>.62*(1-t**2.16),t=>mix(0xc7a77b,0x44362a,t**1.32),14);
  for(const s of [-1,1])oval(s*.43,1.19,8.19,.105,.188,.13,0x281d18,10);
  const bill=finish(head,horn);
  // The dark pupil and flecked iris share one cornea. The upper
  // surface catches a broken reflection of the canopy, while the brows
  // shade the iris and the lower edge catches stray reflected daylight.
  for(const s of [-1,1]){
    oval(2.66*s,0,-.26,1.57,1.58,.73,0x4e3321,24);
    for(let j=0;j<=20;j++){
      const r=1-j/20;
      for(let k=0;k<=64;k++){
        const a=tau*k/64,u=cos(a),v=sin(a);
        const x=r*u,y=r*v;
        const rim=smooth((r-.79)*5.2);
        const iris=mix(0xffc24d,0x443427,rim).multiplyScalar(1.32-.76*smooth(y+.38));
        const i=vertex(2.66*s+1.49*x,1.46*y,.18+.75*(1-r*r)-s*x*.15,iris,x,y);
        if(j&&k)strip(i,65);
      }
    }
  }
  const cornea=horn.clone();
  cornea.roughness=.24;
  materials.push(cornea);
  cornea.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 irisPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nirisPoint=uv;");
    shader.fragmentShader="varying vec2 irisPoint;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 irisXY=irisPoint;
      float irisR=length(irisXY);
      float irisA=atan(irisXY.y,irisXY.x+.00001);
      float slip=irisR+.006*sin(6.*irisA);
      float dilation=0.;
      #if NUM_HEMI_LIGHTS > 0
        float sky=dot(hemisphereLights[0].skyColor,vec3(.213,.715,.072));
        dilation=.165*(1.-smoothstep(.12,.85,sky));
      #endif
      float pupil=1.-smoothstep(.533,.571,slip-dilation);
      float fibres=sin(56.*irisA+3.*irisR+.47*sin(11.*irisA));
      float stroma=cos(96.*irisA+3.2*irisR-1.1*fibres);
      float pigment=.81+.16*sin(13.*irisA+5.*irisR)+.08*cos(34.*irisA-2.9*irisR);
      pigment+=.17*(fibres+.71*stroma)*(1.-smoothstep(.024,.104,fwidth(irisR)));
      float ring=1.-smoothstep(.012,.045,abs(slip-dilation-.602+.02*fibres));
      vec3 amber=diffuseColor.rgb*pigment*vec3(1.,.92,.84)*(1.-.31*ring);
      diffuseColor.rgb=mix(amber,vec3(.004,.003,.002),pupil);
    `).replace("#include <opaque_fragment>",`
      vec3 gaze=reflect(-normalize(vViewPosition),normal);
      float leaves=.54+.27*sin(12.*gaze.x+11.*gaze.y+1.5*sin(14.*gaze.y))+.18*sin(17.*gaze.x-19.*gaze.y+1.6*sin(5.*gaze.x));
      float opening=smoothstep(.28,.61,gaze.y+.13*leaves)*(1.-smoothstep(.59,.96,irisR));
      outgoingLight+=vec3(.036,.046,.064)*(.21+.79*leaves)*opening*(1.-4.1*dilation);
      #include <opaque_fragment>`);
  };
  const eyes=finish(head,cornea,0,2.35,7.025);
  eyes.name="眼睛";
  for(const s of [-1,1]){
    oval(2.66*s-.39,.33,.843+.039*s,.119,.098,.042,0xffffff,10);
    oval(2.66*s-.23,.41,.856+.023*s,.046,.055,.029,0xffffff,8);
  }
  finish(eyes,light);
  // The pupils remain round while the feathered lids sweep over the
  // convex lens. Both margins meet along the same gently curved crease.
  const span=32,depth=7;
  for(let lid=0;lid<4;lid++){
    for(let row=0;row<=depth;row++)for(let j=0;j<=span;j++){
      const u=j/span,t=row/depth,f=2*u-1;
      const pigment=mix(0x241913,0x968269,smooth(t*2.5)).multiplyScalar(.86+.15*sin(31*f));
      const i=vertex(0,0,0,pigment,.19+.39*u,.69+.19*t);
      if(j&&row)strip(i,span+1);
    }
  }
  const lids=finish(eyes);
  lids.name="眼瞼";
  lids.userData.overcoat=true;
  const geom=lids.geometry,attr=geom.attributes.position;
  attr.setUsage(T.DynamicDrawUsage);
  // Enclose the eye sockets at every stage of the blink.
  geom.boundingSphere=new T.Sphere(V(0,0,0),5);
  let prior=-1;
  function blinkTo(close){
    if(abs(prior-close)<.0001)return;
    prior=close;
    let offset=0;
    for(const side of [-1,1])for(const upper of [true,false]){
      for(let j=0;j<=span;j++){
        const x=2*j/span-1,q=Math.sqrt(max(0,1-x*x));
        const shut=-.19*q+.116*x;
        const open=(upper ? .765 : -.843)*q+.185*x;
        const margin=open+(shut-open)*close+(upper ? -.015 : .015);
        for(let row=0;row<=depth;row++){
          const t=row/depth;
          const y=margin*(1-t)+t*((upper ? 1.27 : -1.28)*q+.116*x);
          const w=x*(1.09+.16*t);
          const z=.287+.75*(1-w*w-y*y)-w*.15+.074*sin(PI*t);
          attr.setXYZ(offset+row*(span+1)+j,side*(2.66+1.49*w),1.46*y,z);
        }
      }
      offset+=(depth+1)*(span+1);
    }
    geom.computeVertexNormals();
    attr.needsUpdate=true;
  }
  function pose(time,distance,speed,interest,still,lookUp=0,vocal=0){
    const t=still?0:time;
    if(still)vocal=0;
    const glance=(a,b)=>smooth((t%12.4-a)*3.7)*smooth((b-t%12.4)*2.92);
    const scan=.69*glance(2.6,4.72)-.87*glance(8.22,10.66);
    const tilt=glance(5.8,7.63);
    const settle=glance(1.1,2.1)-.53*glance(6.34,7.41);
    const breathe=sin(t*2.08+.31*sin(t*.73));
    const earFold=.24+.16*settle+.36*tilt-.19*vocal-.13*abs(scan)+.08*breathe;
    head.morphTargetInfluences[0]=tufts.morphTargetInfluences[0]=clamp(earFold);
    // Small lateral parallax checks between long, stationary watches.
    const peer=glance(3.53,4.33)-glance(10.88,11.95);
    const yaw=still?0:interest+.066*sin(t*1.32)+scan*(1-abs(interest)*.78);
    const dip=still?0:-lookUp-.057*vocal+.033*sin(1.56*t)-.11*tilt;
    head.rotation.set(dip,yaw,.22*tilt+.04*sin(.9*t),"YXZ");
    head.position.x=.32*settle+.22*sin(yaw)+.91*peer;
    head.position.z=1.25+.32*settle+.08*breathe+.63*abs(peer)-.34*vocal;
    head.position.y=24.08+.106*breathe-.41*tilt+.18*settle+.31*vocal;
    bird.scale.x=1+.006*breathe;
    bird.rotation.y=.037*sin(yaw);
    bird.rotation.z=-.027*peer;
    bird.scale.z=1+.012*breathe+.024*vocal;
    const blink=min(abs(t%5.37-2.27),abs(t%8.16-5.35));
    const blinkAmount=1-smooth(max(0,blink-.019)*9.1);
    const narrow=.12*glance(3.9,4.81)+.09*tilt;
    blinkTo(max(narrow,blinkAmount));
    bill.rotation.x=-.021*vocal;
  }
  pose(0,0,0,0,true);
  return {root,pose};
}
