import {turfPressure} from "./living-lawn.js?v=nature200";
import {animalFinish} from "./fauna-finish.js?v=motion194";
import {wildlifeLevel} from "./soundscape.js?v=call186";
import {catStages} from "./garden-cat.js?v=nature200";
import {makeOwl} from "./garden-owl.js?v=pass190";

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
  // The long straights and short turns have very different parametric
  // speeds. Sample by distance within each span, including every knot.
  curve.arcLengthDivisions=256*points.length;
  const length=curve.getLength(),ahead=new T.Vector3();
  return (root,distance,lead=0)=>{
    const u=(distance%length)/length;
    curve.getPointAt(u,root.position);
    curve.getTangentAt(((distance+lead)%length)/length,ahead);
    return Math.atan2(ahead.x,ahead.z);
  };
}

// All route points use the garden's local coordinates. Only the public
// walking and height queries take world Z, including the foyer offset.
function companion(T,root,route,origin,canWalk,heightAt){
  const {min,max,hypot,sin,cos,atan2}=Math,{clamp,smoothstep}=T.MathUtils;
  const state=root.userData.companion={mode:"patrol",range:0,speed:0,affection:0};
  const p=root.position,goal=new T.Vector3(),visitor=new T.Vector3(),last=new T.Vector3();
  const stop=new T.Vector3(),home=new T.Vector3(),guide=[],trail=[];
  const safe=(x,z)=>(z>.37 || Math.abs(x)>14) && canWalk(x,z+origin,.21);
  const gap=(a,b)=>hypot(b.x-a.x,b.z-a.z);
  function clear(a,b){
    const n=Math.ceil(gap(a,b)/.115);
    for(let i=1;i<=n;i++){
      if(!safe(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;
    }
    return true;
  }
  let yawRate=0,vx=0,vz=0,quiet=0;
  state.lookAhead=0;
  function steer(angle,dt){
    // The eyes pick up a turn before the shoulders load. Allow the
    // hindquarters to catch up without snapping to the final heading.
    const accel=11.2;
    for(let left=dt;left>0;left-=1/90){
      const step=min(left,1/90),d=angle-root.rotation.y;
      const delta=atan2(sin(d),cos(d));
      // Bound the angular speed and leave room to brake before
      // the desired bearing, even on a long frame.
      const desired=clamp(delta*5.2,-2.42,2.42);
      yawRate+=clamp(desired-yawRate,-accel*step,accel*step);
      root.rotation.y+=yawRate*step;
      state.lookAhead+=(clamp(delta,-.72,.72)-state.lookAhead)*(1-Math.exp(-15*step));
    }
    return cos(angle-root.rotation.y);
  }
  let patrolAt=0,speed=0,hold=0,waiting=false,side=1,walking=0,blocked=0;
  root.rotation.y=route(root,patrolAt);
  function observe(){
    // A click begins a camera move. Keep the target fixed until it arrives.
    waiting=true;hold=8;speed=0;
  }
  function move(eye,yaw,onFoot,selected,dt,t){
    visitor.set(eye.x,0,eye.z-origin);
    const range=gap(visitor,p);
    const facing=atan2(visitor.x-p.x,visitor.z-p.z);
    const homeRange=gap(visitor,home);
    // Estimate velocity in the ground plane. A teleport or a camera cut
    // must not send the cat chasing an imaginary fast-moving visitor.
    const sample=gap(last,visitor),blend=1-Math.exp(-7*dt);
    if(!dt || sample>max(.42,dt*6)){
      vx=vz=walking=0;
    }else{
      const rate=min(1/dt,3/max(.00001,sample));
      vx+=((visitor.x-last.x)*rate-vx)*blend;
      vz+=((visitor.z-last.z)*rate-vz)*blend;
      walking=hypot(vx,vz);
    }
    quiet=walking<.25 && sample<.04 ? quiet+dt : 0;
    last.copy(visitor);
    if(selected){
      stop.copy(visitor);waiting=false;hold=2.25;vx=vz=walking=0;
    }
    hold=max(0,hold-dt);
    if(!waiting && (!onFoot || gap(visitor,stop)>.12))hold=0;
    if(hold>0){state.mode="observe";yawRate=state.lookAhead=0;return 0;}

    // Freeze the patrol coordinate while away. Retain a sparse, reversible
    // trail of safe segments so the bridge rails and ponds also apply on
    // the way home, even when the visitor jumps to a distant camera.
    const close=range<=3.08 && onFoot && eye.y<3.7 && (!trail.length || homeRange<88);
    if(!trail.length && close && clear(p,visitor)){
      home.copy(p);trail.push(home.clone());guide.length=0;blocked=0;
      side=(p.x-visitor.x)*cos(yaw)-(p.z-visitor.z)*sin(yaw)<0?-1:1;
      state.mode="follow";
    }
    if(!trail.length){
      state.mode="patrol";
      const pace=.48+.09*cos(.71*t);
      const go=smoothstep(sin(.59*t)+.24*sin(.86*t),-.33,.19);
      // Rejoining the patrol from a visit can leave the cat facing the
      // opposite direction. Turn in place before taking the first stride.
      const align=steer(route(root,patrolAt,.18*speed),dt);
      speed+=(pace*go*smoothstep(align,.64,.96)-speed)*(1-Math.exp(-5*dt));
      // Exponential braking would keep advancing the root forever.
      // Finish the last fraction of a millimetre at rest instead.
      if(!go&&speed<.001)speed=0;
      patrolAt+=speed*dt;
      route(root,patrolAt);
      return speed;
    }
    if(!onFoot || range>8.5 || gap(visitor,home)>92 || blocked>2 || trail.length>96){
      state.mode="return";
    }else if(state.mode==="observe" || state.mode==="return" && close && blocked<2){
      state.mode="follow";
    }

    const returning=state.mode==="return";
    let tracking=false;
    if(returning){
      // Skip a redundant waypoint behind the paws when leaving the
      // visitor. A short segment inside a turn radius can cause circling.
      while(trail.length>1&&clear(p,trail.at(-2)))trail.pop();
      goal.copy(trail.at(-1));
      if(gap(p,goal)<1e-6){
        trail.pop();
        if(!trail.length){
          state.mode="patrol";speed=0;return 0;
        }
        goal.copy(trail.at(-1));
      }
    }else{
      // Walk at the visitor's flank. At rest approach the nearest shin
      // instead of circling whenever the visitor rotates the camera.
      const stride=smoothstep(walking,.06,.74);
      // When a visitor comes to rest, the muzzle can approach their
      // shin. Leave a wider lane next to a moving visitor.
      const radius=.316+.414*stride;
      const away=range>.12 ? facing+Math.PI : yaw+Math.PI;
      const dx=radius*sin(away),dz=radius*cos(away);
      goal.set(visitor.x+dx+stride*(side*.56*cos(yaw)+.36*sin(yaw)-dx),0,
        visitor.z+dz+stride*(.36*cos(yaw)-side*.56*sin(yaw)-dz));
      if(!safe(goal.x,goal.z))goal.set(visitor.x+dx,0,visitor.z+dz);
      // Keep samples of the visitor's route around obstacles. Discard
      // old corners as soon as a shortcut is completely walkable.
      if(clear(p,goal)){
        // Predict a moving flank instead of braking to a halt every time
        // the visitor's current position is caught. Test the entire chord
        // before looking ahead, including the inside of a bridge turn.
        if(stride>0){
          const x=goal.x+.45*vx*stride,z=goal.z+.45*vz*stride;
          if(clear(p,{x,z})){goal.set(x,0,z);tracking=true;}
        }
        guide.length=1;
        (guide[0]??=new T.Vector3()).copy(goal);
      }else{
        if((!guide.length || gap(guide.at(-1),visitor)>.23) && safe(visitor.x,visitor.z)){
          guide.push(visitor.clone());
          if(guide.length>42)guide.shift();
        }
        while(guide.length && gap(p,guide[0])<.08)guide.shift();
        if(guide.length && clear(p,guide[0]))goal.copy(guide[0]);
        else goal.copy(p);
      }
      const cuddle=quiet>.13 && range<.77 && range>.26;
      state.mode=cuddle?"cuddle":"follow";
      if((cuddle && range<.37) || (!tracking && gap(p,goal)<.05 && range<.85)){
        speed=0;blocked=0;
        // Settle once on this side. Moving the entire skeleton to
        // simulate affection repeatedly triggered empty corrective steps.
        steer(facing+side*.42,dt);
        return 0;
      }
    }
    const remaining=gap(p,goal);
    if(remaining<1e-6){speed=0;blocked+=dt;return 0;}
    if(!dt)return 0;
    const from=root.rotation.y;
    const align=steer(atan2(goal.x-p.x,goal.z-p.z),dt);
    const desired=(returning?min(1.19,.42+2*remaining):min(2.15,2.16*remaining+(tracking?0:.65*walking)))*smoothstep(align,.54,.97);
    speed+=clamp(desired-speed,-5*dt,3.2*dt);
    const length=min(remaining,speed*dt);
    // Sweep the shoulders about the loaded inner hind leg. The root
    // follows the chord of that arc, so the back paws cover much less
    // ground than the front ones, with no need to drag a planted pad.
    // Fade into a straight approach to land exactly on a trail point.
    const turn=root.rotation.y-from,mid=from+.5*turn;
    // Near a static target close the last few centimetres directly.
    // A goal crossing behind the head must never pull the cat backwards.
    const curve=max(1-smoothstep(align,.5,.97),smoothstep(remaining,.07,.35));
    const chord=2*sin(.5*turn)*smoothstep(remaining,.06,.32)*(1-smoothstep(align,.43,.959));
    const across=.085*chord,ahead=.039*Math.abs(chord)+length*curve;
    const dx=(goal.x-p.x)*length/remaining,dz=(goal.z-p.z)*length/remaining;
    let x=p.x+dx*(1-curve)+across*cos(mid)+ahead*sin(mid);
    let z=p.z+dz*(1-curve)-across*sin(mid)+ahead*cos(mid);
    // At a rail or a pond edge prefer a tighter pivot over stepping
    // outside the navigable strip. Keep the route back unobstructed.
    if(curve && (!safe(x,z) || (returning && !clear({x,z},goal)))){
      if(align<.7){speed=0;return 0;}
      x=p.x+dx;z=p.z+dz;
    }
    const travelled=hypot(x-p.x,z-p.z);
    if(travelled<1e-9)return 0;
    if(!safe(x,z)){speed=0;blocked+=dt;return 0;}
    if(!returning && (gap(trail.at(-1),p)>.42 || !clear(trail.at(-1),{x,z}))){
      while(trail.length>1 && clear(trail.at(-2),p))trail.pop();
      trail.push(p.clone());
    }
    blocked=0;
    p.set(x,heightAt(x,z+origin)-.001,z);
    return travelled/dt;
  }
  return {observe,state,step(eye,yaw,onFoot,selected,dt,t){
    state.speed=move(eye,yaw,onFoot,selected,dt,t);
    state.range=gap(visitor,p);
    const rub=state.mode==="cuddle"?1-smoothstep(state.speed,.04,.42):0;
    state.affection+=(rub-state.affection)*(1-Math.exp(-3.6*dt));
    return state.speed;
  }};
}

// Keep short-range contact even under the bridge rails or a cloudy sky.
// The directional silhouette is drawn separately in the garden sun pass.
function addContact(T,{root,paws,gait},materials,floor){
  const feet=paws;
  const soles=feet.map(()=>new T.Vector4());
  // Paw vectors are live references into the gait. A raised paw loses
  // contact gradually, while the belly casts a wider, softer patch.
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    uniforms:{feet:{value:feet},soles:{value:soles}},
    defines:{FEET:feet.length},
    vertexShader:`
      varying vec2 contactXZ;
      varying float groundLevel;
      void main(){
        contactXZ=vec2(position.x,-position.y);
        groundLevel=position.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 contactXZ;
      varying float groundLevel;
      uniform vec3 feet[FEET];
      uniform vec4 soles[FEET];
      float falloff(vec2 p){
        float v=max(0.,1.-dot(p,p));
        return v*v*v;
      }
      void main(){
        vec2 hip=.5*(feet[2].xz+feet[3].xz);
        vec2 chest=.5*(feet[0].xz+feet[1].xz);
        float shade=.28*falloff(contactXZ/vec2(.29,.50));
        shade+=(1.-shade)*.16*falloff((contactXZ-.45*chest)/vec2(.215,.255));
        shade+=(1.-shade)*.13*falloff((contactXZ-.45*hip)/vec2(.208,.236));
        for(int i=0;i<FEET;i++){
          // Rotate the toe and heel lobes with the planted foot, not the
          // turning torso. A step below a stone sees a wider penumbra.
          vec4 basis=soles[i];
          vec2 delta=contactXZ-feet[i].xz;
          vec2 pad=vec2(dot(delta,vec2(basis.x,-basis.y)),dot(delta,basis.yx));
          float gap=max(feet[i].y,basis.z-groundLevel);
          float load=1.-smoothstep(.001,.039,gap);
          float close=1.-smoothstep(.0,.113,gap);
          vec2 heel=pad+vec2(0.,.009);
          vec2 toe=pad-vec2(0.,.014);
          // Resolve the small occlusion directly beneath the toes.
          // The dense shadow detaches before the broader penumbra.
          float imprint=.78*falloff(heel/vec2(.029,.039))+
                        .66*falloff(toe/vec2(.030,.025));
          vec2 penumbra=vec2(.055,.072)*(1.58-.58*close);
          float soft=falloff((pad+vec2(0.,basis.w))/penumbra);
          shade+=(1.-shade)*(1.-smoothstep(.0,.016,gap))*imprint;
          shade+=(1.-shade)*(.34*load+.21*close)*soft;
        }
        gl_FragColor=vec4(0.,0.,0.,shade);
      }`
  });
  materials.push(material);
  const patch=new T.Mesh(new T.PlaneGeometry(.62,.96,12,18),material);
  patch.rotation.x=-Math.PI/2;
  patch.position.y=.001;
  patch.name="paw-contact";
  root.add(patch);
  // A regular grid would connect the paving to the lawn with a
  // sloping black sheet. Split only triangles that straddle a ledge.
  // Two copies of each crossing keep each side at its own ground level.
  const g=patch.geometry,grid=g.attributes.position,faces=g.index.array;
  const xyz=new Float32Array(grid.array.length+3+4*faces.length+feet.length*27);
  xyz.set(grid.array);
  const pos=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
  const indices=new T.BufferAttribute(new Uint16Array(3*faces.length+feet.length*18),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute("position",pos);g.setIndex(indices);
  g.deleteAttribute("normal");g.deleteAttribute("uv");
  g.boundingSphere=new T.Sphere(new T.Vector3(),.67);
  const splits=new Map();
  const {width,height:depth,widthSegments:nx,heightSegments:nz}=g.parameters;
  const anchors=new Map();
  let x0=Infinity,y0=Infinity,z0=Infinity,a0=Infinity,plain=false;
  const lastPaws=feet.map(()=>new T.Vector3());
  return ()=>{
    for(const [i,foot] of gait.feet.entries()){
      soles[i].set(Math.cos(foot.yaw),Math.sin(foot.yaw),foot.rise*.001,foot.fore?.006:.019);
    }
    const {x,y,z}=root.position,a=root.rotation.y;
    if(x===x0&&Math.abs(y-y0)<.00005&&z===z0&&a===a0
      &&(plain||feet.every((f,i)=>f.equals(lastPaws[i]))))return;
    const c=Math.cos(a),s=Math.sin(a);
    const height=(u,v)=>floor(x+u*c-v*s,z-u*s-v*c)-y;
    let count=grid.count,written=0,low=Infinity,high=-Infinity;
    for(let i=0;i<count;i++){
      const h=height(grid.getX(i),grid.getY(i));
      low=Math.min(low,h);high=Math.max(high,h);pos.setZ(i,h);
    }
    x0=x;y0=y;z0=z;a0=a;
    if(high-low<.0001){
      // Identical support on all four corners is the usual case.
      if(!plain){
        indices.array.set(faces);indices.needsUpdate=true;
        g.setDrawRange(0,faces.length);
      }
      plain=true;
      pos.clearUpdateRanges();pos.addUpdateRange(0,count*3);
      pos.needsUpdate=true;
      return;
    }
    plain=false;
    for(let i=0;i<feet.length;i++)lastPaws[i].copy(feet[i]);
    // Pin a surface sample to each paw on uneven ground. Otherwise
    // the centre of the shadow can sink below a convex stepping stone.
    anchors.clear();
    for(const foot of feet){
      const u=(foot.x/width+.5)*nx,v=(foot.z/depth+.5)*nz;
      const col=Math.floor(u),row=Math.floor(v);
      if(col<0||row<0||col>=nx||row>=nz||foot.y>.07)continue;
      const i=row*(nx+1)+col;
      const support=height(foot.x,-foot.z);
      if(Math.abs(pos.getZ(i)-support)<.0003&&Math.max(Math.abs(pos.getZ(i)-pos.getZ(i+1)),Math.abs(pos.getZ(i)-pos.getZ(i+nx+1)),
        Math.abs(pos.getZ(i)-pos.getZ(i+nx+2)))<.002)continue;
      const triIndex=2*(row*nx+col)+(u-col+v-row>1?1:0);
      anchors.set(3*triIndex,count);
      pos.setXYZ(count++,foot.x,-foot.z,support);
    }
    splits.clear();
    function edge(i,j){
      const key=i*pos.count+j;
      if(splits.has(key))return splits.get(key);
      let u=pos.getX(i),v=pos.getY(i),w=pos.getZ(i);
      let p=pos.getX(j),q=pos.getY(j),r=pos.getZ(j);
      const ascending=w<r,half=.5*(w+r);
      for(let k=0;k<7;k++){
        const m=.5*(u+p),n=.5*(v+q),h=height(m,n);
        if((h<half)===ascending){u=m;v=n;w=h;}
        else{p=m;q=n;r=h;}
      }
      if(count%2)count++;
      const first=count;
      pos.setXYZ(count++,u,v,w);pos.setXYZ(count++,p,q,r);
      splits.set(key,first);splits.set(j*pos.count+i,first+1);
      return first;
    }
    function tri(i,j,k){indices.array[written++]=i;indices.array[written++]=j;indices.array[written++]=k;}
    function cut(i,j,k){
      const left=edge(i,j),right=edge(i,k);
      tri(i,left,right);tri(left^1,j,k);tri(left^1,k,right^1);
    }
    function drape(i,j,k){
      const m=pos.getZ(i),n=pos.getZ(j),l=pos.getZ(k);
      const ij=Math.abs(m-n),jk=Math.abs(n-l),ki=Math.abs(l-m);
      if(Math.max(ij,jk,ki)<.014)tri(i,j,k);
      else if(jk<=ij&&jk<=ki)cut(i,j,k);
      else if(ki<=ij)cut(j,k,i);
      else cut(k,i,j);
    }
    for(let t=0;t<faces.length;t+=3){
      const i=faces[t],j=faces[t+1],k=faces[t+2],anchor=anchors.get(t);
      if(anchor===undefined)drape(i,j,k);
      else{drape(i,j,anchor);drape(j,k,anchor);drape(k,i,anchor);}
    }
    g.setDrawRange(0,written);
    pos.clearUpdateRanges();pos.addUpdateRange(0,count*3);
    indices.clearUpdateRanges();indices.addUpdateRange(0,written);
    pos.needsUpdate=indices.needsUpdate=true;
  };
}

export function gardenWildlife(...args){
  const steps=wildlifeStages(...args);
  let part;
  do{part=steps.next();}while(!part.done);
  return part.value;
}
export function* wildlifeStages(T,garden,{coats,materials,textures,invalidate,pathCenter,lightField,night,ambient,perch,canWalk=()=>true,heightAt=()=>0,pawFloor=()=>0,lawnAt}){
  const colony=new T.Group();
  colony.name="garden-wildlife";
  garden.add(colony);
  const animals=[],hits=[],voices=[];
  const press=turfPressure(garden);
  const finish=animalFinish(T,textures,invalidate);
  const focus=perch.clone().add(new T.Vector3(0,.186,garden.position.z));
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
      if(inGrove)lamp.value.addScalar(.23*ambient.value+.065*night.value);
    };
  }
  function add(model,route,offset=0){
    const {root,pose}=model;
    colony.add(root);
    finish?.sculpt(root);
    const groomed=new Set();
    root.traverse(o=>{
      const mat=o.material;
      if(mat?.map && !groomed.has(mat)){
        groomed.add(mat);
        finish?.surface(mat,route?(o.name==="tabby mask"||o.name==="coat"?"tabby":"fur"):"down",
          route?.27:.048);
      }
    });
    const groundContact=route && addContact(T,model,materials,pawFloor);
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
    const hit=new T.Mesh(route?new T.BoxGeometry(.23,.39,.54):new T.BoxGeometry(.29,.39,.27),hitMaterial);
    hit.position.set(0,route ? .22 : .18,route ? .035 : 0);
    const id=hits.length;
    hit.userData.animal=id;
    const voice=new T.Vector3();
    voices.push(voice);
    root.add(hit);hits.push(hit);
    lightField?.castMoving(root);
    const cat=route && companion(T,root,route,garden.position.z,canWalk,heightAt);
    pose(offset,0,0,0,true);
    if(cat)groundContact();
    let time=offset,distance=0,interest=0,speed=0,lastPose=-1,posedYaw=root.rotation.y;
    function touchGrass(){
      // Press in garden coordinates, at the four actual support points.
      // Ignore bare paving and bridge decks suspended above the grass.
      if(!cat || !lawnAt)return;
      for(const f of model.gait.feet){
        const h=Math.max(f.lift,f.y-lawnAt(f.x,f.z));
        if(h<.05)press(f.x,f.z,f.heading,.072,.09,1-T.MathUtils.smoothstep(h,.006,.05));
      }
    }
    let lookUp=0;
    function frame(eye,dt,still,visitorYaw,onFoot,chosen){
      const active=root.visible || (cat && cat.state.mode!=="patrol");
      if(!still && active){
        time+=dt;
        if(cat){
          const height=root.position.y;
          speed=cat.step(eye,visitorYaw,onFoot,chosen===id,dt,time);
          root.position.y=height;
          distance+=speed*dt;
        }
      }
      // Track the sound source after moving the animal.
      voice.copy(root.position).add(garden.position);
      voice.y+=route ? .31 : .235;
      const dx=eye.x-voice.x,dz=eye.z-voice.z;
      const range=Math.hypot(dx,dz),view=Math.hypot(range,eye.y-root.position.y);
      root.visible=view<39;
      if(!root.visible)return;
      for(const light of lighting)light();
      if(still){if(view<8)touchGrass();return;}
      const yaw=root.rotation.y;
      const bearing=Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),dz*Math.cos(yaw)+dx*Math.sin(yaw));
      const watch=(1-T.MathUtils.smoothstep(range,1.5,5))*(1-T.MathUtils.smoothstep(Math.abs(bearing),1.47,2.3));
      const follow=1-Math.exp(-4*dt);
      const height=root.position.y+(route ? .30 : .262);
      const elevation=T.MathUtils.clamp(Math.atan2(eye.y-height,range),-.25,cat ? .60 : .42);
      const anticipate=cat ? cat.state.lookAhead*(1-.82*watch) : 0;
      interest+=(T.MathUtils.clamp(bearing,-1,1)*watch+anticipate-interest)*follow;
      lookUp+=(elevation*watch-lookUp)*follow;
      // A distant animal can breathe at a lower update rate, but a
      // pivot moves the shoulders even with zero forward speed. Keep
      // the planted pads and their shadows in the same frame as the root.
      const moving=cat && (speed>0 || Math.abs(yaw-posedYaw)>1e-5);
      if(moving || (cat && view<12) || time-lastPose>=(view>19 ? .12 : view>9 ? .049 : 0)){
        pose(time,distance,speed,interest,false,lookUp,wildlifeLevel(id),cat?.state.affection);
        if(cat)groundContact();
        lastPose=time;posedYaw=yaw;
      }
      if(view<8)touchGrass();
    }
    animals.push({frame,observe(){
      cat?.observe();
      return route ? hit.getWorldPosition(new T.Vector3()) : focus.clone();
    }});
  }
  yield;
  add(yield* catStages(T,{materials,textures,coats,floor:pawFloor,coat:"ginger"}),patrol(T,pathCenter,10.52,12.38),1.7);
  yield;
  add(yield* catStages(T,{materials,textures,coats,floor:pawFloor,coat:"silver"}),patrol(T,()=>18,-29.46,-24.54),7.8);
  yield;
  const owl=makeOwl(T,{materials,textures,plumage:coats?.owl});
  owl.root.position.copy(perch);
  owl.root.rotation.y=Math.PI+.12;
  add(owl);
  coats?.done?.();
  let previous;
  function frame(eye,now,still,visitorYaw=0,onFoot=true,chosenAnimal=-1){
    const dt=T.MathUtils.clamp((now-(previous??now))*.001,0,.12);
    previous=now;
    if(!garden.visible || eye.y<0)return;
    for(const animal of animals)animal.frame(eye,dt,still,visitorYaw,onFoot,chosenAnimal);
  }
  function groveView(camera){
    camera.position.set(focus.x-.39,1.53,focus.z-2.03);
    camera.lookAt(focus.x,focus.y-.19,focus.z);
  }
  return {frame,hits,voices,groveView,nearGrove:eye=>eye.distanceToSquared(focus)<16,observe:i=>animals[i].observe()};
}
