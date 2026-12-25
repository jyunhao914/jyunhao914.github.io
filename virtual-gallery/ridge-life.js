import {makeBrachiosaurus} from "./brachiosaurus.js?v=ridge132";
import {makePteranodon} from "./pteranodon.js?v=ridge132";
import {ridge,herd} from "./ridge-habitat.js?v=ridge132";
import {ridgeBiped} from "./ridge-bipeds.js?v=ridge132";
import {armoredHerbivore} from "./armored-herbivores.js?v=ridge132";

// The animals occupy the far clearing, in the same coordinate space as
// the trees. Keep picking separate from floor and navigation targets.
export function ridgeLife(T,garden,materials,daylight,lightField){
  const {sin,cos,atan2,hypot}=Math;
  const habitat=new T.Group();
  habitat.name="prehistoric-ridge";
  habitat.userData.decorative=true;
  garden.add(habitat);
  habitat.position.set(ridge.x,ridge.y,ridge.z);
  const longneck=makeBrachiosaurus(T,materials);
  const land=[{...ridge,...longneck}];
  habitat.add(longneck.root);
  for(const site of herd){
    const build=["triceratops","stegosaurus","ankylosaurus"].includes(site.id)?armoredHerbivore:ridgeBiped;
    const animal={...site,...build(T,materials,site.id)};
    animal.root.position.set(site.x-ridge.x,site.y-ridge.y,site.z-ridge.z);
    animal.root.rotation.y=site.turn;
    habitat.add(animal.root);
    land.push(animal);
  }
  // Sky light along the exposed spine softens into green reflected
  // light at the belly. At night the cool rim is strongest towards the sky.
  const lightSkin=shader=>{
    Object.assign(shader.uniforms,daylight.uniforms);
    shader.fragmentShader="uniform float gardenAmbient,gardenNight;uniform vec3 gardenSky;\n"+shader.fragmentShader
      .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        vec3 axis=inverseTransformDirection(normal,viewMatrix);
        float fresnel=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.);
        float openSky=smoothstep(-.62,.85,axis.y);
        vec3 skylight=mix(vec3(.38,.43,.27),vec3(.8,.84,.98)+.23*gardenSky,openSky);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*skylight*(.32*gardenAmbient+.11*gardenNight);
        vec3 moonlight=vec3(.38,.63,1.)*gardenNight;
        reflectedLight.indirectDiffuse+=moonlight*diffuseColor.rgb*(.08+.33*openSky);
        reflectedLight.indirectSpecular+=skylight*fresnel*.038*gardenAmbient+
            moonlight*(.012+.065*fresnel)*(.3+.7*openSky);
      `);
  };
  // Two distinct orbits. The nearer animal can cross the farther one's
  // sightline without either wing sweeping through the other animal.
  const flights=[
    {a:24,b:13,cx:-2,cz:2,height:16.2,phase:-.63,speed:.32,scale:1},
    {a:20,b:9,cx:2,cz:-29,height:18.6,phase:2.28,speed:.36,scale:.92}
  ];
  for(const flight of flights){
    const {root,pose}=makePteranodon(T,materials);
    Object.assign(flight,{id:"pteranodon",label:"無齒翼龍",voice:"wing",flying:true,length:8,angle:.93,pitch:.36});
    root.scale.setScalar(flight.scale);
    habitat.add(root);
    flight.root=root;flight.pose=pose;
  }
  // Open turns at the ends of the ellipse and ride the updraft on the
  // long pass. Derive yaw, pitch and roll from the same flight path.
  function soar(f,t,reaction){
    const {a,b,cx,cz,height,speed,phase,pose,root}=f;
    const u=t*speed+phase, theta=u-.088*sin(2*u);
    const w=speed*(1-.176*cos(2*u)),s=sin(theta),c=cos(theta);
    const vx=a*c*w,vz=-b*s*w;
    const y=height+.81*sin(2*theta+.3)+.53*sin(.77*t+phase);
    const vy=1.62*w*cos(2*theta+.3)+.4081*cos(.77*t+phase);
    const airspeed=hypot(vx,vz);
    const bank=-atan2(a*b*w*w*w,9.81*airspeed);
    root.position.set(cx+a*s,y,cz+b*c);
    root.rotation.set(bank+.08*sin(t*1.1+phase),-atan2(vz,vx),atan2(vy,airspeed),"YZX");
    root.position.y+=.96*reaction;
    pose(t+phase*2,Math.max(reaction,.87*T.MathUtils.smoothstep(sin(1.48*u+phase),.15,.9)));
  }
  lightField?.castMoving(habitat,true);
  const skins=new Set();
  habitat.traverse(o=>{
    if(!o.isMesh)return;
    o.userData.decorative=true;
    if(o.material.isMeshStandardMaterial)skins.add(o.material);
  });
  for(const material of skins){
    material.onBeforeCompile=lightSkin;
    lightField?.receive(material);
  }
  const animals=land.concat(flights);
  for(const a of animals){
    a.targets=a===land[0]?[[0,4.4,2.5],[5,9,.85],[9,14,1]]:a.flying?[[0,0,.6]]:[[0,a.height*.54,a.height*.35]];
  }
  const bounds=new T.Box3(new T.Vector3(-35,-6,-43),new T.Vector3(35,26,22));
  bounds.translate(habitat.position).translate(garden.position);
  let time=0,last,held=false;
  function frame(now,still,frustum){
    const dt=last===undefined?0:Math.max(0,Math.min(.12,(now-last)*.001));
    last=now;
    const visible=garden.visible && (!frustum||frustum.intersectsBox(bounds));
    habitat.visible=visible;
    if(!visible || (still && held))return false;
    held=still;
    if(!still)time+=dt;
    for(const [i,a] of animals.entries()){
      // Ease up briskly, hold the pose, then return to browsing.
      const t=time-(a.called??-10);
      const reaction=still?0:T.MathUtils.smoothstep(t,0,.47)*(1-T.MathUtils.smoothstep(t,1,2.6));
      if(a.flying)soar(a,time,reaction);
      else a.pose(time+i*5.7,reaction);
    }
    return true;
  }

  // Pick actual posed triangles, including the moving jaw and wingtips.
  // A small extra target around distant heads and bodies helps on phones.
  const ray=new T.Raycaster(),hits=[],point=new T.Vector3();
  function pick(camera,ndc,height,blocked){
    if(!habitat.visible||!height)return null;
    ray.setFromCamera(ndc,camera);
    let nearest=Infinity,found=null,best=1,depth=0;
    for(const a of animals){
      if(!a.root.visible)continue;
      hits.length=0;
      a.root.traverse(o=>{if(o.isMesh)T.Mesh.prototype.raycast.call(o,ray,hits);});
      for(const hit of hits)if(hit.distance<nearest){nearest=hit.distance;found=a;}
      if(nearest<Infinity)continue;
      const targets=a.targets;
      for(const [x,y,r] of targets){
        point.set(x,y,0).applyMatrix4(a.root.matrixWorld);
        if(ray.ray.direction.dot(point.sub(camera.position))<=0)continue;
        const distance=point.length(),radius=distance*30/(height*camera.projectionMatrix.elements[5]);
        if(radius<r*.65)continue;
        const score=ray.ray.distanceToPoint(point.add(camera.position))/(r+radius);
        if(score<best){found=a;best=score;depth=distance;}
      }
    }
    return found && !blocked(ndc,nearest<Infinity?nearest:depth)?found:null;
  }
  return {animals,frame,pick,react(a){a.called=time;}};
}

// Broad, feathered contact shadows follow the size and bearing of each
// animal under cloud cover as well as in direct light.
const herdShade=herd.map(a=>{
  const c=Math.cos(a.turn).toFixed(4),s=Math.sin(a.turn).toFixed(4);
  return `{
    vec2 delta=p.xz-vec2(${a.x.toFixed(3)},${a.z.toFixed(3)});
    if(dot(delta,delta)<100.){
      mat2 bearing=mat2(${c},${s},-(${s}),${c});
      vec2 size=vec2(${(a.length*.33).toFixed(3)},${(a.height*.5).toFixed(3)});
      float contact=length((bearing*delta)/size);
      groundAO*=mix(.13,1.,smoothstep(.08,1.,contact));
    }
  }`;
}).join("\n");

// Contact beneath the four staggered feet and soft projection of the
// torso onto the lawn.
export const ridgeShade=`
  if(p.z< -63.){
    ${herdShade}
    reflectedLight.indirectDiffuse+=vec3(.05,.112,.188)*diffuseColor.rgb*
      gardenNight*smoothstep(63.,78.,-p.z)*smoothstep(.13,.94,inverseTransformDirection(normal,viewMatrix).y);
  }
  vec2 clearing=p.xz-vec2(${ridge.x.toFixed(2)},${ridge.z.toFixed(2)});
  if(max(abs(clearing.x),abs(clearing.y))<18.){
    float front=distance(clearing,vec2(2.49+.24*sign(clearing.y),.84*sign(clearing.y)));
    float back=distance(clearing,vec2(-2.19-.31*sign(clearing.y),.92*sign(clearing.y)));
    float sole=min(front,back*.91);
    float belly=length(clearing/vec2(4.7,2.5));
    groundAO*=mix(.28,1.,smoothstep(.36,1.02,sole))*mix(.52,1.,smoothstep(0.,1.,belly));
  }
`;
