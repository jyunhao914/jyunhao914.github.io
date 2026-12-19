import {stream} from "./perimeter-garden.js?v=orbit116";

// Local coordinates share the same beds and waterline as the perimeter walk.
export function buildSculptures(T,root,{materials,daylight,barrier,ground}){
  const {sin,cos,PI}=Math,tau=2*PI;
  const {gardenNight:night,gardenWeather:weather}=daylight.uniforms;
  let seed=431;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function finish(options){
    const m=new T.MeshStandardMaterial(options);materials.push(m);return m;
  }
  function put(name,g,m,x,y,z){
    const obj=new T.Mesh(g,m);obj.name=name;obj.position.set(x,y,z);root.add(obj);return obj;
  }
  function batch(name,geometry,m,count,paint){
    const mesh=new T.InstancedMesh(geometry,m,count),o=new T.Object3D();
    mesh.name=name;
    for(let i=0;i<count;i++){
      const color=paint(o,i);
      o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
      if(color)mesh.setColorAt(i,color);
    }
    root.add(mesh);
    return mesh;
  }
  const basalt=finish({color:0x413e38,roughness:.65});
  const bronze=finish({color:0xcc8844,roughness:.29,metalness:.48,emissive:0x683714});
  const pearl=finish({color:0xe8dfcc,roughness:.34,metalness:.12,emissive:0x6b573e});
  // A continuous calligraphic stroke. The band turns through a full twist,
  // opening from a fine nib into a broad shoulder before returning to stone.
  const loop=new T.TorusGeometry(1,1,20,144);
  const xyz=loop.attributes.position;
  let bottom=Infinity;
  for(let j=0;j<=20;j++)for(let i=0;i<=144;i++){
    const t=i*tau/144,v=j*tau/20,angle=t+.42*sin(3*t);
    const w=(.32+.17*sin(2*t+.2)+.09*cos(3*t))*cos(v);
    const edge=.102*sin(v),r=1.68+w*cos(angle)-edge*sin(angle);
    const x=.58*sin(2*t-.5)+w*sin(angle)+edge*cos(angle);
    const y=r*sin(t)*1.06+.3*cos(t+.6);
    const z=r*cos(t)*1.38+.36*sin(t)*sin(t);
    xyz.setXYZ(j*145+i,x,y,z);bottom=Math.min(y,bottom);
  }
  loop.computeVertexNormals();
  bronze.onBeforeCompile=s=>{
    s.uniforms.twilight=night;
    s.fragmentShader="uniform float twilight;\n"+s.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 r=reflect(-normalize(inverseTransformDirection(vViewPosition,viewMatrix)),n);
      float horizon=smoothstep(.05,.32,r.y+.032*sin(19.*r.x));
      float spec=pow(max(0.,dot(r,normalize(vec3(-.2,.4,.9)))),15.);
      vec3 sheen=mix(vec3(.072,.043,.017),vec3(1.,.62,.28),horizon);
      outgoingLight+=sheen*(.62-.51*twilight)+vec3(1.,.72,.41)*spec;
      outgoingLight+=vec3(.35,.16,.07)*twilight*smoothstep(.1,.9,-n.y);
      #include <opaque_fragment>`);
  };
  put("garden-bronze",loop,bronze,-10,.295-bottom,-28);
  function plinth(x,z,w,d){
    barrier(x,z,w,d,.30);
    put("basalt-foot",new T.BoxGeometry(w-.15,.28,d-.15),basalt,x,.018,z);
    put("basalt-cap",new T.BoxGeometry(w,.14,d),basalt,x,.226,z);
    put("inset-brass",new T.BoxGeometry(w-.07,.019,d-.07),bronze,x,.151,z);
  }
  plinth(-10,-28,2.22,5.44);
  // North terrace: offset porcelain fins change silhouette as the viewer walks.
  plinth(0,-51.45,3.30,1.14);
  batch("north-fan",new T.CylinderGeometry(1,1,1,16),pearl,21,(o,i)=>{
    const k=i/20,h=.38+.78*sin(k*PI)+.76*Math.pow(sin(k*PI*1.34+.18),2);
    o.position.set((k-.5)*2.65,.29+h*.5,-51.45+.112*sin(k*tau));
    o.scale.set(.038,h,.31);o.rotation.y=(k-.5)*1.7;
    return new T.Color(i===5||i===17?0xc48d54:0xffffff);
  });
  // Layered border of seed heads, arching leaves and flowers. Individual
  // patches stay out of the path and grow from the sampled ground surface.
  const beds=[[-13,-34,3.2,1.08],[-6.7,-24,2.55,1.21],[-7,-32,1.58,.96],[-13.8,-24,1.92,.8],
    [-6.9,-51,2.85,.83],[6.4,-51,2.74,.87],[11.5,-18.8,2.54,1.16],[11.4,-35,2.31,.84],
    [13,3,1.48,1.23],[-11.9,6.58,1.74,1.17],[-10.85,11.67,.72,1.84]];
  const points=[],colors=[],faces=[],bloom=new T.Color(),leaf=new T.Color();
  function vertex(x,y,z,c,f){
    points.push(x,y,z);colors.push(c.r*f,c.g*f,c.b*f);
  }
  function blade(x,y,z,a,l,h,w,c){
    const u=sin(a),v=cos(a),start=points.length/3;
    vertex(x,y,z,c,.23);
    vertex(x+l*.38*u-w*v,y+h*.8,z+l*.38*v+w*u,c,.76);
    vertex(x+l*.38*u+w*v,y+h*.84,z+l*.38*v-w*u,c,.59);
    vertex(x+u*l,y+h,z+v*l,c,1);
    faces.push(start,start+1,start+2,start+1,start+3,start+2);
  }
  for(const [cx,cz,w,d] of beds){
    for(let i=0;i<105;i++){
      const a=rand()*tau,r=Math.sqrt(rand()),x=cx+r*w*cos(a),z=cz+r*d*sin(a),y=ground(x,z);
      const h=(.19+.66*rand())*(1-.62*r*r);
      leaf.setHex([0x869955,0x75924b,0x8b9c56,0x46572e,0x899057][i%5]);
      for(let j=0;j<6;j++)blade(x,y-.025,z,a+j*2.4,.18+rand()*.24,h*(.65+rand()*.49),.026+rand()*.045,leaf);
      if(rand()>.47)continue;
      blade(x,y,z,0,.02,h+.088,.01,leaf);
      bloom.setHex([0xfbf0ce,0xc3aed4,0xeab470,0xffecd8][i%4]);
      for(let j=0;j<5;j++)blade(x,y+h+.08,z+.02,a+j*tau/5,.03+rand()*.032,.028,.022,bloom);
    }
  }
  const bedsGeometry=new T.BufferGeometry();
  bedsGeometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  bedsGeometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  bedsGeometry.setIndex(faces);bedsGeometry.computeVertexNormals();
  const foliage=finish({vertexColors:true,side:T.DoubleSide});
  foliage.onBeforeCompile=s=>{
    s.uniforms.wind=daylight.uniforms.parkWind;
    s.vertexShader="uniform vec4 wind;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      transformed.xz+=max(0.,position.y)*wind.z*wind.xy*.048*sin(wind.w*2.+position.x+position.z);`);
  };
  put("flower-borders",bedsGeometry,foliage,0,0,0);
  // A single instanced body mesh with tapered fins and tail. The tail wave
  // increases towards the caudal fin, leaving the head almost stationary.
  const fish=new T.SphereGeometry(1,24,32);
  const coords=fish.attributes.position,marks=[];
  for(let i=0;i<coords.count;i++){
    const t=(1-coords.getY(i))/2,side=coords.getX(i),back=coords.getZ(i);
    const fin=Math.max(0,(t-.80)*5);
    const shape=(1-.88*t)*(1-.74*fin);
    let y=.083*back*shape,x=side*.084*shape;
    if(t>.81)y+=back*.18*fin;
    if(t>.34 && t<.43 && Math.abs(back)<.22)x*=1.9;
    coords.setXYZ(i,x,y,(.48-t)*.54);
    const marking=sin(t*27+3.7*side)+.42*sin(t*52-back*3);
    const c=new T.Color(t>.82?0xddd0a8:marking>.22?0xff5212:marking< -1.02?0x382d20:0xfff3d6);
    marks.push(c.r,c.g,c.b);
  }
  fish.setAttribute("color",new T.Float32BufferAttribute(marks,3));fish.computeVertexNormals();
  const skin=finish({vertexColors:true,roughness:.36,emissive:0x452309,emissiveIntensity:.37,side:T.DoubleSide});
  skin.onBeforeCompile=s=>{
    s.uniforms.wind=daylight.uniforms.parkWind;
    s.uniforms.twilight=night;
    s.fragmentShader="uniform float twilight;\n"+s.fragmentShader.replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.39,.31,.18)*twilight;`);
    s.vertexShader="uniform vec4 wind;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      transformed.x+=.071*pow(clamp(.41-position.z*2.,0.,1.),2.)*sin(5.8*wind.w+position.z*14.+instanceMatrix[3].x);`);
  };
  const koi=batch("brook-koi",fish,skin,12,(_,i)=>new T.Color([0xffffff,0xffbc66,0xf2eedd][i%3]));
  koi.frustumCulled=false;
  const body=finish({color:0x2d887e,metalness:.22,roughness:.49});
  const wing=finish({color:0xddeabd,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false});
  const flies=batch("dragonflies",new T.SphereGeometry(1,7,5),body,7,()=>{});
  const wings=batch("iridescent-wings",new T.CircleGeometry(1,9),wing,28,()=>{});
  flies.frustumCulled=wings.frustumCulled=false;
  const light=new T.MeshBasicMaterial({color:0xffea88});materials.push(light);
  const sparks=batch("fireflies",new T.IcosahedronGeometry(.01,0),light,80,()=>{});
  sparks.frustumCulled=false;
  const obj=new T.Object3D();
  const place=(mesh,i)=>{obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);};
  function swim(i,t){
    const a=i*2.39+t*(.23+.02*(i%5));
    const x=(i<7?13.88:21.78)+(1.16+.28*(i%4))*cos(a);
    const [z,r]=stream(x);
    return [x,z+r*.49*sin(a+.42*sin(a*3.))];
  }
  function update(camera,now,still){
    const t=still?0:now*.001,twilight=night.value,calm=weather.value.y<.42;
    bronze.emissiveIntensity=twilight*.58;pearl.emissiveIntensity=twilight*.82;
    const near=Math.hypot(camera.x-18,camera.z-(root.position.z-27),camera.y)<26;
    koi.visible=near;
    flies.visible=wings.visible=near && twilight<.42 && calm;
    sparks.visible=twilight>.25 && calm && camera.y<12;
    if(koi.visible){
      for(let i=0;i<koi.count;i++){
        const [x,z]=swim(i,t),[u,v]=swim(i,t+.12);
        obj.rotation.set(0,Math.atan2(u-x,v-z),0);
        obj.position.set(x,-.46+.06*sin(t*.7+i),z);
        obj.scale.setScalar(.72+.103*(i%5));
        place(koi,i);
      }
      koi.instanceMatrix.needsUpdate=true;
    }
    if(flies.visible){
      for(let i=0;i<flies.count;i++){
        const a=t*(.56+i*.04)+i*2.72,x=(i<4?14.35:21.32)+1.87*sin(a+.36*cos(2*a));
        const [mid,r]=stream(x),z=mid+r*.67*cos(a*1.41),y=.18+.2*sin(a*3.3)+.32*(i%3);
        obj.position.set(x,y,z);obj.rotation.set(0,a,0);obj.scale.set(.008,.008,.077);place(flies,i);
        for(let k=0;k<4;k++){
          const side=k%2?-1:1;
          obj.position.set(x+side*.041*cos(a),y+.012,z-side*.041*sin(a)+(k<2?-.018:.018));
          obj.rotation.set(-PI/2,a,side*(.26+.33*sin(t*37+i)), "YXZ");
          obj.scale.set(.056,.013,1);place(wings,i*4+k);
        }
      }
      flies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
    }
    if(sparks.visible){
      for(let i=0;i<sparks.count;i++){
        const [x,z,w,d]=beds[i%beds.length],a=1.44*i+.39*t;
        obj.position.set(x+w*cos(a),.25+.41*(1+sin(1.68*a)),z+d*sin(a*1.2));
        obj.scale.setScalar(.08+Math.max(0,cos(1.86*t+i*5.28))**3);
        place(sparks,i);
      }
      sparks.instanceMatrix.needsUpdate=true;
    }
  }
  // Moving wildlife never obstructs a click on the walk or glass doors.
  for(const mesh of [koi,flies,wings,sparks])mesh.userData.decorative=true;
  return update;
}
