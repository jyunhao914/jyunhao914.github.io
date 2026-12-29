import {adjacentBeams} from "./wall-optics.js?v=room158";
import * as T from "./vendor/three.module.js";

// Turn the collet, clamping collar and release button as one profile.
const turned=(profile,n=14)=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n);
export const gripperGeometry=()=>turned([[0,-.50],[.37,-.50],[.48,-.44],[.48,.08],
  [.43,.09],[.43,.15],[.50,.16],[.50,.25],[.43,.29],[.27,.29],[.27,.43],[.19,.5],[0,.5]]);

// A 2.4 mm cable can fall below a single sample. Give it partial pixel
// coverage far away, and resolve the steel strands only at close range.
export function cableShader(shader){
  shader.vertexShader="varying float helix;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
    #include <begin_vertex>
    mat4 cableMatrix=modelViewMatrix;
    #ifdef USE_INSTANCING
      cableMatrix*=instanceMatrix;
    #endif
    vec4 axis=cableMatrix*vec4(0.,position.y,0.,1.);
    transformed.xz*=clamp(-axis.z*.63,1.,4.6);
    helix=uv.x*6.+position.y*length(cableMatrix[1].xyz)*420.;
  `);
  shader.fragmentShader="varying float helix;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
    #include <color_fragment>
    diffuseColor.rgb*=1.+.27*sin(helix*6.283185)*(1.-smoothstep(.25,.79,fwidth(helix)));
  `);
}

// The optics live in lamp space. The shade masks the source at grazing
// angles. Only the reflector sees the source outside the direct beam.
// Use one instanced material for each surface, including unlit fixtures.
function opticalSurface(mesh,mirror){
  mesh.material.name=mesh.name;
  mesh.material.customProgramCacheKey=()=>mesh.name;
  mesh.material.onBeforeCompile=shader=>{
    const decl="varying vec3 lightCone;\n";
    shader.vertexShader=decl+shader.vertexShader.replace("#include <project_vertex>",`
      #include <project_vertex>
      vec3 beamDir=normalize(-(modelViewMatrix*instanceMatrix)[1].xyz);
      lightCone=vec3(position.xz,dot(beamDir,normalize(-mvPosition.xyz)));
    `);
    // Instance colour encodes source radiance, not the colour of the metal.
    shader.fragmentShader=decl+shader.fragmentShader.replace("#include <color_fragment>","")
      .replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        float radius=length(lightCone.xy)*2.;
        float incidence=max(0.,lightCone.z);
        ${mirror?`
          float band=abs(radius-(.69+.23*incidence));
          float facets=cos(24.*atan(lightCone.x,lightCone.y));
          float returnLight=(.19+.50*incidence+1.44*exp(-24.*band))*(1.+.18*facets);
        `:`
          float rings=radius*96.;
          float fresnel=cos(rings)*(1.-smoothstep(.75,3.14,fwidth(rings)));
          float returnLight=(.96+.09*fresnel-.45*smoothstep(.82,1.,radius))
            *(.86+4.2*pow(incidence,4.)+2.35*exp(-3.*radius));
        `}
        totalEmissiveRadiance+=vColor.rgb*returnLight;
      `);
  };
}

// Soft reflection of the ceiling on the powder coat, with a narrow highlight
// along rolled edges. Normal and view are both in view space.
function graphite(shader){
  shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`
    #include <lights_fragment_end>
    vec3 reflected=reflect(-normalize(vViewPosition),normal);
    float altitude=dot(reflected,viewMatrix[1].xyz);
    float strip=exp(-abs(altitude-.46)*10.);
    float sheen=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
    reflectedLight.indirectSpecular+=vec3(1.,.93,.82)*(.004+.031*strip+.041*sheen)
      *(.54+.46*smoothstep(-.44,.14,altitude));
  `);
}

// Local x runs along a wall, y is vertical and positive z points into the room.
// Hardware lives in this basis, independently of the tilt of an individual frame.
export function hangingSystem(scene,theme,halfWidth,halfDepth,ceiling,entries) {
  const vaulted=theme==="ink" || !theme;
  const railY=vaulted?3.77:ceiling-.117;
  const trackY=Math.min(railY-.024,3.79);
  const batches=new Map(),transform=new T.Object3D();
  const wallLength=wall=>2*((wall%2?halfDepth:halfWidth)-.072);
  const steel={color:0xa3a69e,metalness:.51,roughness:.40};
  const dark={color:0x292924,metalness:.34,roughness:.52};
  const brass={color:0xb8a075,metalness:.58,roughness:.39};
  const cylinder=()=>new T.CylinderGeometry(.5,.5,1,14);
  const bar=()=>new T.BoxGeometry();
  const down=new T.Vector3(0,-1,0);
  const color=new T.Color();
  function pool(name,shape,finish,capacity){
    const material=new T.MeshStandardMaterial(finish);
    const mesh=new T.InstancedMesh(shape(),material,capacity);
    mesh.name=name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;
    scene.add(mesh);batches.set(name,mesh);
    return mesh;
  }
  const n=Math.max(1,entries.length);
  const wires=entries.reduce((sum,{a})=>sum+Math.max(2,Math.ceil(a.width/2)+2),0);
  const rail=pool("gallery-picture-rail",bar,{...steel,color:0x817d6f},8);
  const track=pool("gallery-light-track",bar,dark,12+n*2);
  const posts=pool("gallery-track-stems",cylinder,dark,128+8*n);
  // The lower ash runner stands 33 mm off the finished plaster. Seat the
  // 32 mm pin ahead of that face, with the collet on its forward shoulder.
  const pinDepth=.050,cableZ=pinDepth+.010;
  const stud=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
  const socket=pool("rail-slider",()=>turned([[0,-.5],[.30,-.5],[.37,-.43],
    [.37,-.23],[.30,-.21],[.30,-.12],[.43,-.10],[.48,-.04],[.48,.02],
    [.425,.04],[.425,.11],[.48,.13],[.48,.39],[.40,.50],[0,.50]],18),brass,wires);
  const cable=pool("picture-wire",cylinder,{...steel,emissive:0x888a83,emissiveIntensity:.33},wires);
  cable.material.onBeforeCompile=cableShader;
  // Spread the shadow across a narrow strip. A solid rectangular
  // shadow appears to be a second cable when seen from the side.
  const penumbra=()=>{
    const g=new T.PlaneGeometry(1,1,6,1);
    const alpha=[0,.13,.61,1,.61,.13,0],rgba=[];
    for(let i=0;i<g.attributes.position.count;i++)rgba.push(1,1,1,alpha[i%7]);
    g.setAttribute("color",new T.Float32BufferAttribute(rgba,4));
    return g;
  };
  const shade=pool("picture-wire-penumbra",penumbra,{color:0x1c1916,transparent:true,
    vertexColors:true,opacity:.17,depthWrite:false},wires);
  const ferrule=pool("picture-gripper",gripperGeometry,{...steel,roughness:.28},wires*2);
  const hook=pool("picture-hook",bar,brass,wires*2);
  // Aluminium extrusion with a rolled lip, two retaining grooves and a
  // rear heat sink. The front is open up to the reflector, never capped.
  const hood=()=>turned([[.432,-.5],[.478,-.5],[.5,-.489],[.5,-.188],[.467,-.182],
    [.467,-.157],[.498,-.154],[.498,.19],[.47,.195],[.47,.207],[.498,.212],
    ...Array.from({length:5},(_,i)=>{
      const y=.226+i*.044;
      return [[.498,y],[.44,y+.006],[.44,y+.021],[.498,y+.026]];
    }).flat(),[.498,.451],[.46,.485],[.403,.5],[.28,.5],[.28,.484],[0,.484],
    [0,-.39],[.298,-.39],[.432,-.5]],36);
  const lamp=pool("gallery-light-head",hood,{color:0x454545,metalness:.41,roughness:.42},n+10);
  const trim=pool("gallery-light-rim",()=>turned([[.421,-.5],[.481,-.5],[.5,-.31],[.5,.34],[.48,.5]],36),
    {...steel,color:0x9c896c,roughness:.29},n+10);
  const reflector=pool("gallery-light-reflector",()=>turned([[.50,-.50],[.45,-.39],
    [.399,-.16],[.366,.13],[.339,.5]].reverse(),48),{...steel,color:0x9b9588,roughness:.23},n+10);
  const lens=pool("gallery-light-lens",()=>turned([[0,-.5],[.22,-.44],[.398,-.25],[.5,-.07],
    [.5,.40],[0,.40]],48),{color:0x564d42,roughness:.19},n+10);
  opticalSurface(lens,false);opticalSurface(reflector,true);
  for(const o of [lamp,track,posts,trim])o.material.onBeforeCompile=graphite;
  const bases=[0,1,2,3].map(wall=>{
    const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),wall*Math.PI/2);
    const offset=new T.Vector3(0,0,-(wall%2?halfWidth:halfDepth)+.06).applyQuaternion(rotation);
    return {rotation,offset};
  });
  function put(pool,wall,x,y,z,w,h,d,q){
    // A width edit can turn a small hanging into a multi-point long roll.
    if(pool.count>=pool.instanceMatrix.count){
      const old=pool.instanceMatrix.array;
      pool.dispose();
      pool.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array(old.length*2),16);
      pool.instanceMatrix.array.set(old);
      if(pool.instanceColor){
        const rgb=pool.instanceColor.array;
        pool.instanceColor=new T.InstancedBufferAttribute(new Float32Array(rgb.length*2),3);
        pool.instanceColor.array.set(rgb);
      }
      pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    const {rotation,offset}=bases[wall];
    transform.position.set(x,y,z).applyQuaternion(rotation).add(offset);
    transform.quaternion.copy(rotation);
    if(q)transform.quaternion.multiply(q);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    pool.setMatrixAt(pool.count++,transform.matrix);
  }
  // The curator adjusts a single optical centre. A landscape or a long
  // roll needs overlapping cones, but a large collection must not grow an
  // unbounded number of WebGL light uniforms. Allocate extra heads to the
  // widest uncovered spans first. Do not move the artwork or edit its data.
  const ranges=new Map(),reach=2.07;
  function prepare(align){
    const jobs=entries.map(entry=>{
      const {a,mount}=entry,{w,h}=mount.userData.spec;
      const width=w>h*1.18 && Math.abs(a.rotate||0)<10 && a.type==="圖片"?w:0;
      return {entry,width,count:1};
    });
    for(let spare=Math.min(10,18-jobs.length);spare>0;spare--){
      let next=null,span=2.09;
      for(const j of jobs)if(j.width/j.count>span){next=j;span=j.width/j.count;}
      if(!next)break;
      next.count++;
    }
    ranges.clear();
    for(const {entry,count,width} of jobs){
      const {a,light,g,mount,face}=entry,wall=a.wall||0;
      const spots=entry.lamps??=[light];
      if(count===1 && light.target!==face)g.remove(light.target);
      while(spots.length>count){
        const spot=spots.pop();
        g.remove(spot,spot.target);
        spot.dispose();
      }
      while(spots.length<count){
        const spot=new T.SpotLight();
        spots.push(spot);
        g.add(spot,spot.target);
      }
      const limit=wallLength(wall)/2-.24;
      const span=width/count,angle=(a.rotate||0)*Math.PI/180;
      const c=Math.cos(angle),s=Math.sin(angle);
      const origin=light.position.clone();
      // Compensate for the adjacent cone at the centre of each bay.
      const dz=origin.z-mount.userData.spec.faceZ;
      const length=Math.hypot(origin.x,origin.y,dz);
      const edge=Math.cos(light.angle),core=Math.cos(light.angle*(1-light.penumbra));
      let overlap=0;
      if(count>1)for(let k=1;k<count;k++){
        const d=Math.hypot(length,k*span);
        const t=T.MathUtils.smoothstep(length/d,edge,Math.max(edge+.00001,core));
        overlap+=t*(length/d)**3;
      }
      const ends=ranges.get(wall)||{lo:Infinity,hi:-Infinity};
      ranges.set(wall,ends);
      const mask=mount.getObjectByName("mount-cast")?.material;
      if(mask && (mask.defines.MULTI_LENS||1)!==count){
        if(count>1){
          mask.defines.MULTI_LENS=count;
          mask.uniforms.offsetPower={value:spots.map(()=>new T.Vector4())};
          mask.uniforms.lensRay={value:spots.map(()=>new T.Vector3())};
        }else{
          delete mask.defines.MULTI_LENS;
          delete mask.uniforms.offsetPower;
          delete mask.uniforms.lensRay;
        }
        mask.needsUpdate=true;
      }
      spots.forEach((spot,i)=>{
        const aim=(i-(count-1)/2)*span;
        spot.name="gallery-optic";
        spot.userData.bay=aim;
        spot.userData.panelWidth=count>1?span:0;
        spot.color.copy(light.color);
        spot.angle=light.angle;spot.penumbra=light.penumbra;spot.distance=light.distance;
        const neighbours=(i>0?1:0)+(i+1<count?1:0);
        spot.intensity=a.power/(1+overlap*neighbours);
        spot.position.copy(origin);
        spot.position.x+=aim;
        if(count===1)spot.target=face;
        else{
          if(spot.target===face){spot.target=new T.Object3D();g.add(spot.target);}
          spot.target.position.set(aim,0,mount.userData.spec.faceZ);
        }
        let x=a.x+spot.position.x*c-spot.position.y*s;
        const dx=T.MathUtils.clamp(x,-limit,limit)-x;
        spot.position.x+=dx*c;spot.position.y-=dx*s;
        const drop=Math.max(0,a.y+spot.position.x*s+spot.position.y*c-trackY+.16);
        spot.position.x-=drop*s;spot.position.y-=drop*c;
        if(mask && count>1){
          const offset=spot.position.clone().sub(origin);
          mask.uniforms.offsetPower.value[i].set(offset.x,offset.y,offset.z,spot.intensity);
          mask.uniforms.lensRay.value[i].subVectors(spot.target.position,spot.position).normalize();
        }
        x+=dx;
        ends.lo=Math.min(ends.lo,x-.145);ends.hi=Math.max(ends.hi,x+.145);
      });
      // The rail end can constrain a head. Align the local cast with the
      // final position, or with the shared centre of a multiple-head array.
      align?.(mount,a,railY,count===1?light.position:origin,pinDepth);
    }
    adjacentBeams(T,entries);
    for(const [wall,e] of ranges){
      const end=wallLength(wall)/2-.16;
      const joint=end+.172-reach;
      e.lo=ranges.has((wall+1)%4)?Math.min(e.lo,-joint):-end;
      e.hi=ranges.has((wall+3)%4)?Math.max(e.hi, joint):end;
      run(wall,wallLength(wall),e.lo,e.hi);
    }
  }
  function run(wall,length,lo,hi) {
    put(rail,wall,0,railY,.036,length,.036,.072);
    put(track,wall,0,railY-.012,.073,length,.009,.004);
    put(track,wall,0,railY-.018,cableZ,length,.002,.013);
    // Butt the sections into a cast connector, clear of the power slot.
    const corners=[];
    for(const side of [-1,1]){
      if(!ranges.has((wall+(side<0?1:3))%4))continue;
      const x=side*(length/2+.012-reach);
      corners.push(x);
      if(side>0)put(track,wall,x,trackY,reach,.102,.058,.102);
    }
    function section(a,b){
      if(b-a<.001)return;
      put(track,wall,(a+b)/2,trackY,reach,b-a,.042,.054);
      for(const side of [-1,1]){
        put(track,wall,(a+b)/2,trackY-.024,reach+side*.018,b-a,.006,.018);
        put(rail,wall,(a+b)/2,trackY-.0215,reach+side*.008,b-a,.002,.002);
      }
    }
    let start=lo;
    for(const x of corners){section(start,x-.05);start=x+.05;}
    section(start,hi);
    const steps=Math.max(1,Math.ceil((hi-lo)/2.68));
    for(let i=0;i<=steps;i++){
      const x=lo+.12+(hi-lo-.24)*i/steps;
      const roofX=wall%2?halfWidth-.06-reach:Math.abs(x);
      const top=vaulted?5.18-1.33*((roofX-3)/3)**2:ceiling-.06;
      const span=top-trackY;
      if(span>.025){
        put(posts,wall,x,trackY+span/2,reach,.014,span,.014);
        put(posts,wall,x,trackY+.031,reach,.031,.023,.031);
      }
      if(span>.025 && (theme==="main" || theme==="calligraphy")){
        put(posts,wall,x,top-.006,reach,.076,.013,.076);
        put(posts,wall,x,top-.018,reach,.031,.019,.031);
      }
    }
  }
  function wire(wall,x,y,z,lights,scroll=false) {
    const high=railY-.018;
    if(y>=high || Math.abs(x)>wallLength(wall)/2-.01)return;
    // The collet bears on the crown of the scroll pin. Recessing it in
    // the centre would cut through both the polished face and the cord.
    const grip=y+(scroll ? .023:.022);
    const base=Math.min(high-.005,grip);
    put(socket,wall,x,railY-.026,cableZ,.028,.020,.028);
    put(cable,wall,x,(base+high)/2,cableZ,.0024,high-base,.0024);
    // Project the wire onto the wall from the nearest active lens.
    // For a vertical wire this is a scaled vertical segment with a
    // constant penumbra. Project in wall coordinates, even on a return.
    let source,nearest=Infinity;
    for(const light of lights){
      const distance=Math.abs(x-light.x);
      if(distance<nearest){nearest=distance;source=light;}
    }
    if(source){
      const slope=(cableZ-.0018)/Math.max(.12,source.z-cableZ);
      const low=base+(base-source.y)*slope,top=Math.min(railY,high+(high-source.y)*slope);
      if(top>low)put(shade,wall,x+(x-source.x)*slope,(low+top)/2,.0018,
        .006+.092*slope,top-low,1);
    }
    put(ferrule,wall,x,grip,cableZ,.014,.027,.014);
    put(ferrule,wall,x,railY-.039,cableZ,.013,.013,.013);
    if(scroll){
      // Support the back of the raised pin on a through-stud.
      put(posts,wall,x,y,.018,.014,.036,.014,stud);
    }else{
      // Bridge above the top edge, turning down only at the rear. Even
      // a thin board must not have a visible hook across its front face.
      put(hook,wall,x,y+.007,(z+cableZ)/2,.011,.005,Math.abs(z-cableZ)+.006);
      put(hook,wall,x,y-.003,z-.005,.011,.021,.005);
    }
  }
  function update(align) {
    for(const mesh of batches.values())mesh.count=0;
    prepare(align);
    for(const {a,lamps,mount} of entries) {
      const wall=a.wall||0,s=mount.userData.spec;
      const dz=.07+(a.z||0),theta=(a.rotate||0)*Math.PI/180,c=Math.cos(theta),sn=Math.sin(theta);
      const xw=(x,y)=>a.x+x*c-y*sn,yw=(x,y)=>a.y+x*sn+y*c;
      const lights=lamps.filter(light=>light.intensity>0).map(({position:p})=>({
        x:xw(p.x,p.y),y:yw(p.x,p.y),z:dz+p.z
      }));
      const hanging=mount.getObjectByName("scroll-suspension");
      if(hanging?.visible){
        const pin=hanging.getObjectByName("scroll-pin").position;
        wire(wall,xw(pin.x,pin.y),yw(pin.x,pin.y),.026,lights,true);
      }else{
        const count=a.width<3.4 ? 2 : Math.ceil(a.width/2)+1;
        const side=Math.min(.25,s.width*.15);
        for(let i=0;i<count;i++){
          const x=s.left+side+(s.width-2*side)*i/(count-1),y=s.top-.003;
          wire(wall,xw(x,y),yw(x,y),dz+(s.isScroll?s.faceZ:s.backZ)+.003,lights);
        }
      }
      // Keep the lens below the lighting track, swivelling about its rear
      // hinge. Moving a spotlight also moves its shoe and the optical origin.
      for(const light of lamps){
        const lx=light.position.x,ly=light.position.y,x=xw(lx,ly),y=yw(lx,ly),z=dz+light.position.z;
        const axis=new T.Vector3(xw(light.userData.bay,0)-x,yw(light.userData.bay,0)-y,dz+s.faceZ-z).normalize();
        const rotation=new T.Quaternion().setFromUnitVectors(down,axis);
        const offset=z-reach;
        if(Math.abs(offset)>.005)put(track,wall,x,trackY-.026,reach+offset/2,.043,.028,Math.abs(offset)+.03);
        put(track,wall,x,trackY-.042,z,.132,.056,.067);
        const drop=trackY-.052-y;

        function piece(mesh,distance,diameter,length){
          put(mesh,wall,x+distance*axis.x,y+distance*axis.y,z+distance*axis.z,diameter,length,diameter,rotation);
        }
        // Trunnion axis stays horizontal even at extreme azimuths.
        const axle=new T.Vector3(-axis.z,0,axis.x);
        if(axle.lengthSq()<1e-8)axle.set(1,0,0);
        axle.normalize();
        const hinge=new T.Quaternion().setFromUnitVectors(down,axle);
        const swivel=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(-axle.z,axle.x));
        put(track,wall,x,trackY-.066,z,.142,.011,.057);
        put(posts,wall,x,trackY-.077,z,.034,.017,.034);
        const brace=.046*Math.sqrt(Math.max(0,1-axis.y*axis.y))+.0715*Math.abs(axis.y)+.008;
        const pivot=Math.min(brace,drop-.005);
        if(drop>pivot)put(posts,wall,x,y+(pivot+drop)/2,z,.018,drop-pivot,.018);
        put(track,wall,x,y+pivot,z,.107,.010,.019,swivel);
        for(const side of [-1,1]){
          const px=x+axle.x*.05*side,pz=z+axle.z*.05*side;
          put(track,wall,px,y+pivot/2,pz,.007,pivot,.019,swivel);
          put(posts,wall,px,y,pz,.025,.017,.025,hinge);
          put(trim,wall,px+axle.x*.009*side,y,pz+axle.z*.009*side,.014,.003,.014,hinge);
        }
        piece(lamp,.005,.092,.153);
        piece(trim,.080,.094,.006);
        piece(reflector,.076,.081,.012);
        piece(lens,.070,.056,.004);
        color.copy(light.color).multiplyScalar(Math.min(1.5,light.intensity/9));
        lens.setColorAt(lens.count-1,color);
        reflector.setColorAt(reflector.count-1,color);
      }
    }
    for(const mesh of batches.values()){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  }
  return {update,trackY,railY,ranges,dispose(){for(const mesh of batches.values())mesh.dispose();}};
}
