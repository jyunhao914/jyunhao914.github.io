// All dimensions below are in cm, measured from the sitting surface. Independent
// parts are batched by joint so the fingers, coat and face cost no extra draws.
export function makeMacaque(T, {materials, textures, juvenile = false}) {
  const root = new T.Group(), body = new T.Group();
  root.add(body);
  body.scale.setScalar(.01);
  root.name = juvenile ? '臺灣獼猴幼猴' : '臺灣獼猴';
  const coat = new T.MeshStandardMaterial({vertexColors:true, roughness:.91, side:T.DoubleSide});
  const cornea = new T.MeshStandardMaterial({vertexColors:true, roughness:.22});
  materials.push(coat, cornea);
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const C = value => new T.Color(value);
  const {sin,cos,PI} = Math;
  let seed = juvenile ? 819 : 302;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Tiled undercoat: overlapping, slightly curved hairs. The last row
  // is neutral so the palms, eyes and bare skin can share the material.
  const size=256, pattern=new Uint8Array(size*size*4).fill(255);
  for(let i=0;i<13000;i++) {
    const x=random()*size, y=random()*size;
    const value=90+random()*165, n=4+random()*22;
    const slant=(random()-.5)*3+Math.sin(y*.098)*1.65;
    for(let j=0;j<n;j++) {
      const u=Math.floor(x+slant*j/n+cos(j*.18)*.47+size)%size;
      const v=Math.floor(y+j)%size;
      if(v===0) continue;
      const k=4*(v*size+u), alpha=(1-j/n)*.95;
      pattern[k]=pattern[k+1]=pattern[k+2]=pattern[k]*(1-alpha)+value*alpha;
    }
  }
  const fur=new T.DataTexture(pattern,size,size);
  fur.generateMipmaps=true;
  fur.wrapS=fur.wrapT=T.RepeatWrapping;
  fur.magFilter=T.LinearFilter;
  fur.minFilter=T.LinearMipmapLinearFilter;
  fur.needsUpdate=true;
  textures.push(fur);
  coat.map=fur;
  const clamp = a => Math.max(0,Math.min(1,a));
  const mix = (a,b,t) => C(a).lerp(C(b),clamp(t));
  const brown = juvenile ? 0x776051 : 0x776757, light = juvenile ? 0xd5ba92 : 0xc5b89f;
  const dark = juvenile ? 0x42342a : 0x53483f, skin = juvenile ? 0xd79d7d : 0xbb7b68;
  const paw = 0x624b40;
  let p=[], c=[], uv=[], index=[];
  function vertex(v,color,u=0,w=.5/256) {
    uv.push(u,w);
    p.push(v.x,v.y,v.z);
    c.push(color.r,color.g,color.b);
    return c.length/3-1;
  }
  function finish(parent,x=0,y=0,z=0,material=coat) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    g.computeVertexNormals();
    const part = new T.Mesh(g,material);
    parent.add(part);
    part.position.set(x,y,z);
    p=[]; c=[]; uv=[]; index=[];
    return part;
  }
  // Each ring is [height, half width, half depth, depth offset, lateral offset].
  // The same surface supplies interpolated roots for the guard hairs.
  function shape(rows,color,sides=16,count=0,length=0,sweep=-1,sculpt) {
    const repeat=Math.max(1,Math.round(Math.max(...rows.map(r=>r[1]))*.37));
    function point(r,a) {
      const v=V((r[4]||0)+r[1]*sin(a),r[0],(r[3]||0)+r[2]*cos(a));
      if(sculpt)sculpt(v);
      return v;
    }
    function tint(v,a) {
      return typeof color === 'function' ? color(v,cos(a)) : C(color);
    }
    for(let j=0;j<rows.length;j++) {
      for(let k=0;k<=sides;k++) {
        const a=2*PI*k/sides, v=point(rows[j],a);
        const i=vertex(v,tint(v,a).multiplyScalar((count?1.23:.97)+random()*.07),
          count?repeat*k/sides:0,count?v.y/15+.03*sin(a*4):.5/256);
        if(j&&k)index.push(i-sides-2,i-sides-1,i-1,i-1,i-sides-1,i);
      }
    }
    for(let k=0;k<count;k++) {
      const j=Math.floor(random()*(rows.length-1)), a=random()*2*PI;
      const v=point(rows[j],a).lerp(point(rows[j+1],a),random());
      const base=tint(v,a), tip=base.clone().multiplyScalar(.71+random()*.97);
      const d=length*(.28+random()*.86);
      const lean=.07+random()*.41, w=.052+.125*random();
      const dir=typeof sweep==='function' ? sweep(v,a) : V(.06,sweep,0);
      dir.x+=sin(a)*lean+random()*.36-.18;
      dir.z+=cos(a)*lean+random()*.36-.18;
      const side=V(cos(a)*w,0,-sin(a)*w);
      const i=vertex(v.clone().sub(side),base);
      vertex(v.clone().add(side),base);
      v.addScaledVector(dir,d);
      if(rows[0][0]>=0) v.y=Math.max(.1,v.y);
      vertex(v,tip);
      index.push(i,i+1,i+2);
    }
  }
  function oval(x,y,z,rx,ry,rz,color,n=12) {
    const rows=[];
    for(let k=0;k<=n/2;k++){
      const a=PI*(2*k/n-.5);
      rows.push([y+ry*sin(a),rx*cos(a),rz*cos(a),z,x]);
    }
    shape(rows,color,n);
  }
  function line(points,radius,color,n=6){
    const curve = new T.CatmullRomCurve3(points.map(a=>V(...a)));
    const seg=(points.length-1)*3;
    const frame=curve.computeFrenetFrames(seg,false);
    for(let j=0;j<=seg;j++){
      const t=j/seg, center=curve.getPointAt(t);
      const r=typeof radius==='function'?radius(t):radius;
      for(let k=0;k<n;k++){
        const a=2*PI*k/n;
        const v=center.clone().addScaledVector(frame.normals[j],cos(a)*r)
          .addScaledVector(frame.binormals[j],sin(a)*r);
        const i=vertex(v,C(color).multiplyScalar(.82+.18*cos(a)));
        const next=k===n-1?i+1-n:i+1;
        if(j)index.push(i-n,next-n,i,i,next-n,next);
      }
    }
  }

  // Rounded back and pale breast. Hind legs fold around the belly.
  shape([[.3,5,6,-3],[2,10,9,-3],[6,12,10,-3],[13,12,12,-2],[21,11,11,-2],
    [29,10,10,-1],[34,10,9,0],[38,8.7,8,1],[42,7,6,3],[46,5,4,4]],
    (v,f)=>mix(brown,light,(f-.45)*2).multiplyScalar(.59+clamp(v.y/26)*.33),
    24,2300,3.25,(v,a)=>V(sin(a)*.1,-1,-.3));
  line([[0,6,-10],[3,2.3,-14],[12,1.7,-15],[23,1.4,-13],[30,1.15,-8],
    [32,.96,0],[29,.76,5],[25,.55,6]], t=>2.1-1.65*t,dark,12);
  for(const s of [-1,1]){
    shape([[0,2,6,0,9*s],[2,5,9,1,9*s],[6,6,10,2,10*s],[12,5.6,9,4,11*s],
      [18,5,7,8,12*s],[22,4.5,5,11,12*s],[25,3.2,3.6,11,12*s],[26,.2,.2,11,12*s]],
      (v,f)=>mix(dark,brown,v.y/20+f*.15),16,630,2.7);
    shape([[1,3,3,9,11*s],[5,3.2,4,10,12*s],[13,4.7,4.5,12,12*s],
      [19,4.8,4.8,12,12*s],[22,3.5,3.5,12,12*s]],(v,f)=>mix(dark,brown,v.y/20),14,390,2.3);
    oval(11*s,1.7,13,3.1,1.65,5.4,paw);
    for(let k=-2;k<=2;k++){
      const x=(11+k*1.06)*s, end=21.8-Math.abs(k)*.75;
      line([[x,1.6,15],[x,1.2,18],[x-s*.7,.7,end]],.56,paw);
      oval(x-s*.7,.71,end,.5,.44,.48,0x423934,8);
    }
  }
  finish(body);

  // The muzzle projects beyond a recessed mask. Crown and whisker tufts
  // follow different hair directions, leaving the bare skin exposed.
  shape([[-4.7,2.1,2,3],[-3.4,5.6,5,2],[-.3,7.4,7.5,.7],[3.8,8.2,8.4],
    [7.3,8,8.1,-.3],[9.8,6.8,6.9,-.5],[11.6,5.1,5.4,-.4],[12.8,2.3,3,0],[13,0,0]],
    (v,f)=>mix(light,juvenile?0x41372f:brown,v.y*.13+(1-f)*.35),24,1400,2.1,
    (v,a)=>v.y>8?V(.45*sin(a),.45,-1.15):V(.33*sin(a),-.8,-.9));
  shape([[-3.8,1,1.4,7.7],[-3.3,2.5,2.8,7.7],[-1.9,3.66,3.94,7.9],
    [-.5,3.9,4.4,7.7],[1.2,3.85,4.1,7.7],[2.5,4.3,3.12,7.2],[3.8,5.1,2.7,6.65],[5.2,5.5,2.6,6.5],
    [6.55,5.84,2.8,6.15],[7.5,5.1,2.4,5.6],[8.75,2.9,1.5,5.5]],
    (v,f)=>mix(0x93594b,skin,f*.85+.12).multiplyScalar(v.y>6?.76:1),24);
  shape([[5.96,3.5,1.06,7.85],[6.3,4.9,1.65,7.74],
    [6.86,5.76,2,7.37],[7.55,5.92,2.3,6.46],[8.8,5.47,2.36,5.31],
    [9.5,4.47,2.12,4.38]], (v,f)=>mix(dark,juvenile?0x403026:brown,
    (v.y-6.31)*.71),22,420,1.23,(v,a)=>V(.44*sin(a),v.y<6.9?-.52:.58,v.y<6.9?.11:-.67),v=>{
      const arch=Math.abs(sin(v.x*.61));
      v.y+=.82*arch-.26;
      v.z+=.27*arch-.13;
    });
  for(const s of [-1,1]){
    oval(7.75*s,4.1,1.55,2.1,2.8,1.27,0xa26d57);
    oval(8*s,4.2,2.06,1.33,1.93,.94,0x643b33);
    line([[7.8*s,2.3,2.5],[9*s,4.2,2.9],[8.7*s,5.9,2.8],[7.6*s,6,2.6]],.31,skin);
    shape([[-3,1,1,3,5*s],[0,2.2,2.7,3.9,5.3*s],[3,2.3,2.6,4.4,5.4*s],
      [5.3,1.8,2.6,4.2,5.75*s],[7,1,1.2,4.7,5.7*s]],(v,f)=>mix(brown,light,f+.18),
      14,540,2.4,()=>V(s*.51,-.85,-.42));
    oval(2.44*s,5.15,7.93,2.38,1.61,1.16,0x8b513e,16);
    line([[s*1.3,4.82,9.22],[s*2.6,4.27,9.04],[s*3.94,4.94,8.62]],.14,0xac6b57);
    line([[s*1.2,5.03,9.14],[s*2.5,5.62,9.12],[s*3.93,5.35,8.64]],.17,0x673727);

    oval(.68*s,1.2,11.6,.99,.67,.76,0xaf6f60);
    oval(.77*s,1.12,12.26,.41,.21,.15,0x482d28,10);
  }
  line([[-3,-1.4,10.34],[-1.85,-1.4,11.49],[0,-1.29,11.98],[1.85,-1.4,11.49],[3,-1.4,10.34]],.116,0x533328);
  const head=finish(body,0,43.6,5.1);
  if(juvenile)head.scale.setScalar(1.09);
  for(const s of [-1,1]){
    oval(s*2.58,0,0,1.23,.74,.64,0x241919,16);
    oval(s*2.49,0,.47,.73,.7,.3,0x754024,14);
    oval(s*2.49,.04,.68,.51,.58,.2,0x120e0a,12);
    oval(s*2.49+.23,.3,.83,.13,.135,.115,0xfff4dc,10);
  }
  const eyes=finish(head,0,5,8.59,cornea);

  // Two-link IK keeps the supporting hand planted while the other briefly
  // rises to touch the muzzle. Both elbows bend outside the knees.
  const arms=[];
  const upperLength=17.5, lowerLength=18.5;
  for(const s of [-1,1]){
    shape([[-20,0,0],[-18,3,3],[-13,3.65,3.8],[-7,4.4,4.2],[-1,4.7,4.7],
      [2,4.2,4.2],[4,2,2],[4.5,0,0]],(v,f)=>mix(brown,light,.16*f+v.y*.012),
      16,610,3.1);
    const upper=finish(body,s*8.5,34,s>0?.9:1.85);
    shape([[-19,1.69,1.69],[-16,2.12,2.19],[-9,3,3.05],[-3,3.64,3.65],
      [0,3.35,3.35],[2,2.4,2.4],[3,0,0]],v=>mix(dark,brown,1+v.y/19),
      14,430,2.3);
    const lower=finish(body);
    oval(0,-1.52,0,2,2.93,1.42,paw);
    for(let k=0;k<4;k++){
      const x=(k-1.5)*.88;
      const extent=6.9-Math.abs(k-1.2)*.63;
      line([[x,-3,0],[x*1.15,-4.69,.16],[x*1.05,-extent,1.14]],.46,paw);
      oval(x*1.05,-extent,1.14,.42,.45,.4,0x4b3430,8);
    }
    line([[1.3*s,-1,.28],[2.21*s,-2.3,.61],[2.3*s,-3.5,1.28]],.57,paw);
    const hand=finish(body);
    const shoulder=upper.position, down=V(0,-1,0);
    const axis=V(), elbow=V(), aim=V(), wrist=V();
    arms.push(lift=>{
      wrist.set(s*(s>0?4.6:3.5),6.56+s*.034,s>0?18.4:14.9);
      if(lift>0){
        aim.set(s*3.4,-5.1,16.12).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position);
        wrist.lerp(aim,lift);
        wrist.z+=sin(PI*lift)*6;
      }
      axis.subVectors(wrist,shoulder);
      const length=axis.length();
      axis.normalize();
      const along=(length*length+upperLength**2-lowerLength**2)/(2*length);
      elbow.set(s*.75,-.38-lift*1.4,.83);
      elbow.addScaledVector(axis,-elbow.dot(axis)).normalize();
      elbow.multiplyScalar(Math.sqrt(Math.max(0,upperLength**2-along**2))).addScaledVector(axis,along).add(shoulder);
      lower.position.copy(elbow);
      upper.quaternion.setFromUnitVectors(down,aim.subVectors(elbow,shoulder).normalize());
      lower.quaternion.setFromUnitVectors(down,aim.subVectors(wrist,elbow).normalize());
      hand.position.copy(wrist);
      hand.rotation.set(-.3-3.41*lift,s*.17,s*(.13-.1*lift));
    });
  }

  function pose(time,distance,speed,interest,still,lookUp=0) {
    const t=still ? 0 : time+(juvenile?3.12:0);
    if(still)interest=0;
    const cycle=t%(juvenile?8.92:10.7);
    const smooth=x=>clamp(x)**2*(3-2*clamp(x));
    const touch=smooth((cycle-3.6)/1.14)*smooth((6.43-cycle)/1.28);
    const gaze=.74*Math.tanh(1.4*sin(.73*t)+.55*sin(1.81*t));
    head.rotation.set(.035+.12*sin(t*1.09)+touch*(.34+.04*sin(t*12))-lookUp*.69*(1-touch),
      (gaze*(1-Math.abs(interest))+.76*interest)*(1-touch*.83),.075*cos(t)-.08*touch,'YXZ');
    head.position.y=43.6+.18*sin(t*2.4)-touch;
    eyes.scale.y=1-.98*smooth((.11-Math.abs((t%3.61)-2.2))/.085);
    arms[0](0);
    arms[1](touch);
  }
  pose(0,0,0,0,true);
  return {root,pose};
}
