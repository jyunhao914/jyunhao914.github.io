import {makeCat} from "./garden-cat.js?v=wildlife125";
import {makeMacaque} from "./garden-macaque.js?v=wildlife125";

// Forest side of the ring path, just inside the oak canopy. Reserve the
// animals' footprint before planting to keep tufts out of their hands.
const clearing={x:9.63,z:20.11};
export function reserveClearing(barrier){
  barrier(clearing.x,clearing.z,.92,.62);
}

// Walk each side of a path and round the ends, using the distance along
// the curve (not a clock) to keep footfalls in step even as the cat slows.
function patrol(T,centre,near,far){
  const points=[];
  function point(side,z){points.push(new T.Vector3(centre(z)-side,-.001,z));}
  for(const sign of [1,-1]){
    const a=sign>0?near:far,b=sign>0?far:near;
    point(sign*.5,a);point(sign*.57,(a+b)*.5);point(sign*.51,b);
    point(sign*.34,b+sign*.39);point(0,b+sign*.51);point(-sign*.35,b+sign*.36);
  }
  const curve=new T.CatmullRomCurve3(points,true);
  const length=curve.getLength(),ahead=new T.Vector3();
  return (root,distance)=>{
    const u=(distance%length)/length;
    curve.getPointAt(u,root.position);
    curve.getTangentAt(u,ahead);
    root.rotation.y=Math.atan2(ahead.x,ahead.z);
  };
}

// Keep short-range contact even under the bridge rails or a cloudy sky.
// The directional silhouette is drawn separately in the garden sun pass.
function addContact(T,{root,paws},materials){
  const feet=paws || [-1,1].map(side=>new T.Vector3(side*.11,0,.146));
  // Paw vectors are live references into the gait. A raised paw loses
  // contact gradually, while the belly casts a wider, softer patch.
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    uniforms:{feet:{value:feet}},
    defines:{FEET:feet.length},
    vertexShader:`
      varying vec2 contactXZ;
      void main(){
        contactXZ=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 contactXZ;
      uniform vec3 feet[FEET];
      float falloff(vec2 p){
        float v=max(0.,1.-dot(p,p));
        return v*v*v;
      }
      void main(){
        #if FEET == 4
          float shade=.32*falloff(contactXZ/vec2(.27,.47));
          vec2 size=vec2(.052,.083);
        #else
          float shade=.64*falloff((contactXZ-vec2(0.,.025))/vec2(.285,.27));
          vec2 size=vec2(.082,.127);
        #endif
        for(int i=0;i<FEET;i++){
          vec3 foot=feet[i];
          float contact=.69*(1.-smoothstep(.0,.037,foot.y));
          shade+=(1.-shade)*contact*falloff((contactXZ-foot.xz)/size);
        }
        gl_FragColor=vec4(0.,0.,0.,shade);
      }`
  });
  materials.push(material);
  const patch=new T.Mesh(new T.PlaneGeometry(.58,paws ? .96 : .60),material);
  patch.rotation.x=-Math.PI/2;
  patch.position.y=.001;
  root.add(patch);
}

export function gardenWildlife(T,garden,{materials,textures,pathCenter,lightField,night,ambient,ground}){
  const colony=new T.Group();
  colony.name="garden-wildlife";
  garden.add(colony);
  const animals=[],hits=[];
  const troop=new T.Vector3(clearing.x,ground(clearing.x,clearing.z)+.27,
    garden.position.z+clearing.z);
  const hitMaterial=new T.MeshBasicMaterial({visible:false});
  materials.push(hitMaterial);
  // Ground lamps spill warm light onto fur, fading toward the cool sky
  // colour away from the path. Never brighten pupils or whiskers.
  function lightCoat(material,root,inGrove){
    const lamp={value:new T.Color()};
    material.onBeforeCompile=shader=>{
      shader.uniforms.walkLight=lamp;
      shader.fragmentShader="uniform vec3 walkLight;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",
        "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*walkLight;");
    };
    return ()=>{
      const {x,z}=root.position;
      const d2=Math.min((x+3.51)**2+(z-11.4)**2,(x+2.5)**2+(z-6.6)**2,
        (Math.abs(x-18)-1.15)**2+(Math.abs(z+27)-3.5)**2);
      const power=.32/(1+.57*d2);
      lamp.value.setRGB(.064+power,.091+.61*power,.138+.32*power).multiplyScalar(night.value);
      // Reflected skylight from the clearing between the tree and the path.
      if(inGrove)lamp.value.addScalar(.17*ambient.value);
    };
  }
  function add(model,route,offset=0){
    const {root,pose}=model;
    colony.add(root);
    addContact(T,model,materials);
    const finishes=new Set();
    root.traverse(o=>{
      // The lobby's stationary obstruction cache cannot follow joint motion.
      o.userData.decorative=true;
      if(o.material?.isMeshStandardMaterial)finishes.add(o.material);
    });
    const lighting=[];
    for(const m of finishes){
      if(m.map)lighting.push(lightCoat(m,root,!route));
      lightField?.receive(m,false);
    }
    const hit=new T.Mesh(route?new T.BoxGeometry(.23,.39,.54):new T.BoxGeometry(.34,.57,.34),hitMaterial);
    hit.position.set(0,route ? .22 : .283,.035);
    hit.userData.animal=hits.length;
    root.add(hit);hits.push(hit);
    lightField?.castMoving(root);
    if(route)route(root,0);
    pose(offset,0,0,0,true);
    let time=offset,distance=0,interest=0,speed=0,lastPose=-1;
    let pause=0,lookUp=0;
    function frame(eye,dt,still){
      const dx=eye.x-root.position.x,dz=eye.z-garden.position.z-root.position.z;
      const range=Math.hypot(dx,dz),view=Math.hypot(range,eye.y-root.position.y);
      root.visible=view<39;
      if(!root.visible)return;
      for(const light of lighting)light();
      if(still)return;
      pause=Math.max(0,pause-dt);
      time+=dt;
      if(route){
        // Alternate a stroll with short, irregular pauses. Yield to a
        // visitor approaching the nose, but allow walking past either side.
        const yaw=root.rotation.y,front=dx*Math.sin(yaw)+dz*Math.cos(yaw);
        const clearance=front>0?T.MathUtils.smoothstep(range,.80,1.64):1;
        const pace=.48+.09*Math.cos(.71*time);
        const go=pause>0 ? 0 : T.MathUtils.smoothstep(Math.sin(.59*time)+.24*Math.sin(.86*time),-.33,.19);
        speed+=(pace*go*clearance-speed)*(1-Math.exp(-5*dt));
        distance+=speed*dt;
        route(root,distance);
      }
      const yaw=root.rotation.y;
      const bearing=Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),dz*Math.cos(yaw)+dx*Math.sin(yaw));
      const watch=(1-T.MathUtils.smoothstep(range,1.5,5))*(1-T.MathUtils.smoothstep(Math.abs(bearing),1.47,2.3));
      const follow=1-Math.exp(-4*dt);
      const height=root.position.y+(route ? .30 : .45*root.scale.y);
      const elevation=T.MathUtils.clamp(Math.atan2(eye.y-height,range),-.25,.42);
      interest+=(T.MathUtils.clamp(bearing,-1,1)*watch-interest)*follow;
      lookUp+=(elevation*watch-lookUp)*follow;
      // Pose distant animals less frequently, without slowing their paths.
      if(time-lastPose>=(view>19 ? .12 : view>9 ? .049 : 0)){
        pose(time,distance,speed,interest,false,lookUp);
        lastPose=time;
      }
    }
    animals.push({frame,observe(){
      pause=8;
      const target=hit.getWorldPosition(new T.Vector3());
      if(!route)target.copy(troop);
      return target;
    }});
  }
  add(makeCat(T,{materials,textures,coat:"ginger"}),patrol(T,pathCenter,10.52,12.38),1.7);
  add(makeCat(T,{materials,textures,coat:"silver"}),patrol(T,()=>18,-29.46,-24.54),7.8);
  for(const juvenile of [false,true]){
    const model=makeMacaque(T,{materials,textures,juvenile});
    const {root}=model;
    const x=clearing.x+(juvenile ? -.22 : .22),z=clearing.z+(juvenile ? -.072 : .072);
    root.position.set(x,ground(x,z),z);
    root.rotation.y=Math.PI+(juvenile ? -.22 : .61);
    if(juvenile)root.scale.setScalar(.73);
    add(model);
  }
  let previous;
  function frame(eye,now,still){
    const dt=T.MathUtils.clamp((now-(previous??now))*.001,0,.12);
    previous=now;
    if(!garden.visible || eye.y<0)return;
    for(const animal of animals)animal.frame(eye,dt,still);
  }
  function groveView(camera){
    camera.position.set(troop.x-.94,.96,troop.z-2.36);
    camera.lookAt(troop);
  }
  return {frame,hits,groveView,nearGrove:eye=>eye.distanceToSquared(troop)<16,observe:i=>animals[i].observe()};
}
