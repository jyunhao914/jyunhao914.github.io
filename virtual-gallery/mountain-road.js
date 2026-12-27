import {weatherOverTerrain} from "./highlands.js?v=sky161";

// The lower-resolution mobile forest has different triangles. Intersect the
// actual slope under both shoulders instead of assuming a common elevation.
function groundSampler(geometry,points){
  const a=geometry.attributes.position.array,ix=geometry.index.array;
  const bounds=points.reduce((b,p)=>[Math.min(b[0],p.x),Math.max(b[1],p.x),
    Math.min(b[2],p.z),Math.max(b[3],p.z)],[Infinity,-Infinity,Infinity,-Infinity]);
  const buckets=new Map(),cell=x=>Math.floor(x/8);
  for(let i=0;i<ix.length;i+=3){
    const j=3*ix[i],k=3*ix[i+1],l=3*ix[i+2];
    const x=a[j],z=a[j+2],x1=Math.min(x,a[k],a[l]),x2=Math.max(x,a[k],a[l]);
    if(x2<bounds[0]-4||x1>bounds[1]+4)continue;
    const z1=Math.min(z,a[k+2],a[l+2]),z2=Math.max(z,a[k+2],a[l+2]);
    if(z2<bounds[2]-4||z1>bounds[3]+4)continue;
    for(let u=cell(x1);u<=cell(x2);u++)for(let v=cell(z1);v<=cell(z2);v++){
      const key=u*256+v;
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push(i);
    }
  }
  function sample(x,z){
    const bucket=buckets.get(cell(x)*256+cell(z));
    if(!bucket)return NaN;
    for(const i of bucket){
      const j=3*ix[i],k=3*ix[i+1],l=3*ix[i+2];
      const dx=x-a[j],dz=z-a[j+2],ux=a[k]-a[j],uz=a[k+2]-a[j+2];
      const vx=a[l]-a[j],vz=a[l+2]-a[j+2],det=ux*vz-vx*uz;
      const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)
        return a[j+1]+u*(a[k+1]-a[j+1])+v*(a[l+1]-a[j+1]);
    }
    return NaN;
  }
  return {sample,buckets};
}

function alignment(T,geometry){
  // Both ends run out of sight behind the intervening ridgelines.
  const knots=[[-264,-147],[-252,-112],[-231,-90],[-216,-87],[-192,-99],[-167,-100],
    [-152,-105],[-146,-116],[-151,-127],[-161,-140],[-159,-150],[-148,-154],
    [-129,-145],[-119,-147],[-115,-157],[-123,-169],[-137,-181],[-137,-194],
    [-148,-203],[-161,-200],[-175,-191],[-191,-196],[-204,-188],[-207,-167]];
  const curve=new T.CatmullRomCurve3(knots.map(([x,z])=>new T.Vector3(x,0,z)));
  const length=curve.getLength(),n=Math.ceil(length/1.6),points=curve.getSpacedPoints(n);
  const {sample,buckets}=groundSampler(geometry,points),step=length/n;
  for(let i=0;i<=n;i++){
    const p=points[i],d=curve.getTangentAt(i/n);
    p.tx=d.x;p.tz=d.z;
    p.bed=sample(p.x,p.z);
    let high=p.bed;
    for(let w=-3.6;w<=3.61;w+=.6)high=Math.max(high,sample(p.x-w*p.tz,p.z+w*p.tx));
    if(!Number.isFinite(high))return null;
    p.y=high+1.55;
  }
  // Raise only the lower spans to limit the grade. Ease the crests and
  // valleys, allowing the deck to bridge the deep hollows between spurs.
  const rise=.061*step;
  for(let i=1;i<=n;i++)points[i].y=Math.max(points[i].y,points[i-1].y-rise);
  for(let i=n-1;i>=0;i--)points[i].y=Math.max(points[i].y,points[i+1].y-rise);
  const heights=points.map(p=>p.y);
  for(let i=0;i<=n;i++){
    let sum=0;
    for(let j=-6;j<=6;j++)sum+=heights[Math.min(n,Math.max(0,i+j))];
    points[i].y=sum/13+.55;
  }
  return {points,length,step,shade:bridgeShade(T,geometry,buckets,points)};
}

// The deck cuts off diffuse skylight. Use only the forest triangles under
// the road, widening and softening this occlusion as the spans rise.
function bridgeShade(T,terrain,buckets,points){
  const {position}=terrain.attributes,ix=terrain.index.array;
  const shade=new Float32Array(position.count),faces=new Set();
  for(const p of points){
    const width=6.3+.23*(p.y-p.bed);
    for(let u=Math.floor((p.x-width)/8);u<=Math.floor((p.x+width)/8);u++){
      for(let v=Math.floor((p.z-width)/8);v<=Math.floor((p.z+width)/8);v++){
        const bucket=buckets.get(u*256+v);
        if(!bucket)continue;
        for(const f of bucket){
          for(let k=f;k<f+3;k++){
            const i=ix[k],dx=position.getX(i)-p.x,dz=position.getZ(i)-p.z;
            const a=1-(dx*dx+dz*dz)/(width*width);
            if(a<=0)continue;
            shade[i]=Math.max(shade[i],a*a*3/width);
            faces.add(f);
          }
        }
      }
    }
  }
  const xyz=[],rgb=[],ids=[],remap=new Map();
  for(const f of faces)for(let k=f;k<f+3;k++){
    const i=ix[k];
    if(!remap.has(i)){
      remap.set(i,xyz.length/3);
      xyz.push(position.getX(i),position.getY(i),position.getZ(i));rgb.push(0,0,0,shade[i]);
    }
    ids.push(remap.get(i));
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  g.setAttribute("color",new T.Float32BufferAttribute(rgb,4));
  g.setIndex(ids);
  return g;
}

// Batch the deck, steel rails, markings, reflectors and all supports into a
// single indexed mesh. The survey is entirely in garden-local metres.
function batch(T){
  const xyz=[],rgb=[],lamps=[],index=[],palette=new Map();
  function face(a,b,c,d,tint,lamp=0){
    if(!palette.has(tint))palette.set(tint,new T.Color(tint));
    const col=palette.get(tint),start=xyz.length/3;
    for(const p of [a,b,c,d]){
      xyz.push(...p);rgb.push(col.r,col.g,col.b);lamps.push(lamp);
    }
    index.push(start,start+1,start+2,start+2,start+3,start);
  }
  function box(p,x,y,z,w,h,l,tint,lamp=0){
    const v=[];
    for(const level of [y-h/2,y+h/2]){
      for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])
        v.push(at(p,x+i*w/2,level,z+j*l/2));
    }
    for(let i=0;i<4;i++){
      const j=(i+1)%4;face(v[i],v[j],v[j+4],v[i+4],tint,lamp);
    }
    face(v[4],v[5],v[6],v[7],tint,lamp);
    face(v[3],v[2],v[1],v[0],tint,lamp);
  }
  function geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    g.setAttribute("lamp",new T.Float32BufferAttribute(lamps,1));
    g.setIndex(index);g.computeVertexNormals();
    return g;
  }
  return {face,box,geometry};
}
function at(p,w,h,s=0){return [p.x-w*p.tz+s*p.tx,p.y+h,p.z+w*p.tx+s*p.tz];}

function viaduct(T,{points,step}){
  const {face,box,geometry}=batch(T);
  const asphalt=0x464847,concrete=0x837f76,steel=0xa7aaa5,paint=0xd9d9c9;
  // Continuous paint is part of the pavement itself. There are no
  // overlapping decal planes to shimmer when seen from the lookout.
  const section=[[-3.6,-.51],[-3.6,.16,concrete],[-3.28,.16,concrete],
    [-3.28,0,0x686865],[-3.04,0,0x404142],[-2.88,0,paint],
    [-.17,0,asphalt],[-.05,0,0xe1aa49],[.05,0,asphalt],[.17,0,0xe1aa49],
    [2.88,0,asphalt],[3.04,0,paint],[3.28,0,0x404142],[3.28,.16,0x686865],
    [3.6,.16,concrete],[3.6,-.51,concrete],[2.21,-.89,0x535452],[-2.21,-.89,0x535452],[-3.6,-.51,0x535452]];
  const pitch=Math.round(15/step);
  const seated=p=>p&&p.y-p.bed<5;
  const cap=p=>face(at(p,-2.15,-.88),at(p,2.15,-.88),at(p,4.1,-12),at(p,-4.1,-12),0x484943);
  for(let i=0;i<points.length-1;i++){
    const p=points[i],q=points[i+1];
    function strip(x,y,w,h,tint){
      face(at(p,x,y),at(p,w,h),at(q,w,h),at(q,x,y),tint);
    }
    for(let j=1;j<section.length;j++){
      const [x,y]=section[j-1],[w,h,tint]=section[j];strip(x,y,w,h,tint);
    }
    for(const side of [-1,1]){
      const x=3.43*side;
      strip(x,.54,x,.79,steel);
      if(i%2===0)box(p,x,.46,0,.12,.66,.14,0x747876);
      if(i%6===0)box(p,x,.84,0,.17,.13,.19,0xffbc59,.29);
    }
    // At grade the concrete seats in a battered stone abutment.
    if(seated(p)&&seated(q)){
      for(const side of [-1,1]){
        face(at(p,side*2.15,-.88),at(p,side*4.1,-12),at(q,side*4.1,-12),at(q,side*2.15,-.88),0x484943);
      }
      if(!seated(points[i-1]))cap(p);
      if(!seated(points[i+2]))cap(q);
      continue;
    }
    if(i%pitch===0||i===points.length-2){
      const h=p.y-p.bed+1.8;
      box(p,0,-.99,0,5.28,.67,1.55,0x84837d);
      box(p,0,-1.25-h/2,0,1.92,h,1.49,0x67685f);
    }
  }
  return geometry();
}

function vehicle(T,paint){
  const {box,face,geometry}=batch(T),p={x:0,y:0,z:0,tx:0,tz:-1};
  box(p,0,.34,0,1.7,.32,4.05,0x202125);
  for(const side of [-1,1]){
    for(const z of [-1.27,1.27])box(p,.8*side,.32,z,.22,.56,.57,0x18191b);
    box(p,.58*side,.67,2.12,.43,.21,.06,0xffedbc,3.8);
    box(p,.58*side,.69,-2.12,.41,.19,.06,0xe13c27,1.55);
  }
  box(p,0,.67,0,1.78,.56,4.2,paint);
  const corners=(w,y,a,b)=>[at(p,-w,y,a),at(p,w,y,a),at(p,w,y,b),at(p,-w,y,b)];
  const sill=corners(.86,.95,-1.74,1.38),top=corners(.68,1.48,-1.12,.66);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face(sill[i],sill[j],top[j],top[i],0x354851);
  }
  face(...top,paint);
  return geometry();
}

function roadMaterial(T,daylight,beams){
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.uniforms.roadBeams={value:beams};
    weatherOverTerrain(s,daylight.uniforms.gardenWeather);
    s.vertexShader=`
      attribute float lamp;
      uniform vec3 gardenSky,gardenRay,gardenSun;
      uniform vec4 roadBeams[2];
      uniform vec4 gardenWeather;
      uniform float gardenSunPower,gardenAmbient,gardenNight;
    `+s.vertexShader.replace("#include <project_vertex>",`
      #include <project_vertex>
      vec3 slope=normalize(mat3(modelMatrix)*normal);
      vec3 sky=mix(vec3(.72,.84,.94),gardenSky,.32)*gardenAmbient;
      vec3 sun=gardenSun*gardenSunPower*max(dot(gardenRay,slope),0.);
      float light=mix(.15,1.,gardenNight);
      vColor.rgb*=((.41+.18*slope.y)*sky+.81*sun)*(1.-.57*gardenNight)+lamp*light;
      if(gardenNight>.02&&slope.y>.8){
        for(int i=0;i<2;i++){
          vec2 d=position.xz-roadBeams[i].xy;
          float ahead=dot(d,roadBeams[i].zw);
          float off=abs(dot(d,vec2(-roadBeams[i].w,roadBeams[i].z)));
          float falloff=smoothstep(1.,3.,ahead)*(1.-smoothstep(3.,14.,ahead));
          vColor.rgb+=vec3(.31,.25,.16)*gardenNight*falloff*(1.-smoothstep(.64,1.9+.16*max(ahead,0.),off));
        }
      }
      float d=max(0.,length(mvPosition.xyz)-36.);
      float air=1.-exp(-d*(.00137+d*.0000025));
      vec3 haze=mix(gardenSky,vec3(.58,.68,.74),.19*(1.-gardenNight));
      vColor.rgb=mix(vColor.rgb,haze*vec3(.42,.57,.73),air*.94);
    `);
  };
  return material;
}

export function mountainRoad(T,root,{daylight,materials}){
  let group,route,traffic,last,terrain,elapsed=0;
  const beams=[new T.Vector4(),new T.Vector4()];
  function build(){
    const slope=root.getObjectByName("woodland-foothills");
    if(!slope||slope.geometry===terrain)return;
    terrain=slope.geometry;
    route=alignment(T,terrain);
    if(!route)return;
    group=new T.Group();group.name="mountain-road";root.add(group);
    const material=roadMaterial(T,daylight,beams);materials.push(material);
    function add(geometry,name,surface=material){
      const mesh=new T.Mesh(geometry,surface);mesh.name=name;mesh.raycast=()=>{};group.add(mesh);return mesh;
    }
    const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    materials.push(shade);
    add(route.shade,"viaduct-shade",shade);
    add(viaduct(T,route),"valley-viaduct");
    traffic=[add(vehicle(T,0xe6e4d8),"uphill-car"),add(vehicle(T,0x994431),"downhill-car")];
  }
  return (eye,now,reduced)=>{
    const near=eye.y>24&&eye.x< -48&&eye.z-root.position.z< -39;
    if(near&&!group)build();
    if(!group)return;
    group.visible=near;
    if(near&&!reduced&&last!==undefined)elapsed+=Math.min(.1,(now-last)*.001);
    last=now;
    if(!near)return;
    const {points,length,step}=route;
    for(let i=0;i<traffic.length;i++){
      const car=traffic[i],side=i?-1:1;
      const distance=((i ? .62 : .46)*length+elapsed*(i?6.7:7.1))%length;
      const s=(i?length-distance:distance)/step,k=Math.min(points.length-2,Math.floor(s));
      const p=points[k],q=points[k+1],t=s-k;
      const dx=T.MathUtils.lerp(p.tx,q.tx,t),dz=T.MathUtils.lerp(p.tz,q.tz,t);
      car.position.lerpVectors(p,q,t);
      car.position.x-=1.47*side*dz;car.position.z+=1.47*side*dx;
      car.rotation.set(side*Math.atan2(q.y-p.y,step),Math.atan2(-side*dx,-side*dz),0,"YXZ");
      beams[i].set(car.position.x,car.position.z,side*dx,side*dz);
    }
  };
}
