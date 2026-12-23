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
  const socket=pool("rail-slider",bar,brass,wires);
  const cable=pool("picture-wire",cylinder,{...steel,emissive:0x888a83,emissiveIntensity:.33},wires);
  cable.material.onBeforeCompile=cableShader;
  const shade=pool("picture-wire-penumbra",bar,{color:0x1c1916,transparent:true,opacity:.12,depthWrite:false},wires);
  const ferrule=pool("picture-gripper",gripperGeometry,{...steel,roughness:.28},wires*2);
  const hook=pool("picture-hook",bar,brass,wires);
  // Recess the diffuser in a black baffle with a flared reflector.
  // The physical lip hides the emitter when viewed from the side.
  const hood=()=>turned([[.42,-.5],[.45,-.5],[.5,-.485],[.5,-.15],[.47,-.135],
    [.47,-.11],[.5,-.098],[.5,.45],[.44,.50],[.24,.50],[.24,.4],[0,.4],
    [0,-.31],[.32,-.31],[.42,-.5]],24);
  const lamp=pool("gallery-light-head",hood,dark,n);
  const trim=pool("gallery-light-rim",()=>turned([[.48,-.5],[.5,-.39],[.5,.39],[.48,.5]],24),{...steel,color:0x736c5c},n);
  const lens=pool("gallery-light-lens",cylinder,{color:0x281f19},n);
  lens.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=1.66*vColor.rgb;");
  };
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
  function run(wall,length,reach) {
    put(rail,wall,0,railY,.016,length,.036,.032);
    put(track,wall,0,railY-.012,.032,length,.009,.004);
    put(track,wall,0,trackY,reach,length-.32,.042,.054);
    const steps=Math.ceil(length/2.68);
    for(let i=0;i<=steps;i++){
      const x=(length-.58)*(i/steps-.5);
      const roofX=wall%2?halfWidth-.06-reach:Math.abs(x);
      const top=vaulted?5.18-1.33*((roofX-3)/3)**2:ceiling-.06;
      const span=top-trackY;
      if(span>.025)put(posts,wall,x,trackY+span/2,reach,.014,span,.014);
      if(span>.025 && (theme==="main" || theme==="calligraphy")){
        put(posts,wall,x,top-.006,reach,.076,.013,.076);
        put(posts,wall,x,top-.018,reach,.031,.019,.031);
      }
    }
  }
  function wire(wall,x,y,z) {
    const high=railY-.018;
    if(y>=high || Math.abs(x)>wallLength(wall)/2-.01)return;
    const base=Math.min(high-.005,y+.012);
    put(socket,wall,x,railY-.019,.025,.031,.032,.031);
    put(cable,wall,x,(base+high)/2,.026,.0024,high-base,.0024);
    put(shade,wall,x+.006,(base+high)/2-.012,.0018,.008,high-base,.0008);
    put(ferrule,wall,x,y+.012,.026,.014,.027,.014);
    put(ferrule,wall,x,railY-.039,.026,.013,.013,.013);
    put(hook,wall,x,y,(z+.026)/2,.011,.009,Math.max(.01,Math.abs(z-.026)+.006));
  }
  function update() {
    for(const mesh of batches.values())mesh.count=0;
    const reaches=new Map();
    for(const {a,light,mount} of entries) {
      const wall=a.wall||0,len=wallLength(wall),s=mount.userData.spec;
      const dz=.07+(a.z||0),theta=(a.rotate||0)*Math.PI/180,c=Math.cos(theta),sn=Math.sin(theta);
      const xw=(x,y)=>a.x+x*c-y*sn,yw=(x,y)=>a.y+x*sn+y*c;
      const reach=2.07;
      if(!reaches.has(wall)){run(wall,len,reach);reaches.set(wall,reach);}
      const hanging=mount.getObjectByName("scroll-suspension");
      if(hanging?.visible){
        const pin=hanging.getObjectByName("scroll-pin").position;
        wire(wall,xw(pin.x,pin.y),yw(pin.x,pin.y),.023);
      }else{
        const count=a.width<3.4 ? 2 : Math.ceil(a.width/2)+1;
        const side=Math.min(.25,s.width*.15);
        for(let i=0;i<count;i++){
          const x=s.left+side+(s.width-2*side)*i/(count-1),y=s.top-.003;
          wire(wall,xw(x,y),yw(x,y),dz+(s.isScroll?s.faceZ:s.backZ)+.003);
        }
      }
      // Keep the lens below the lighting track, swivelling about its rear
      // hinge. Moving a spotlight also moves its shoe and the optical origin.
      const lx=light.position.x,ly=light.position.y,x=xw(lx,ly),y=yw(lx,ly),z=dz+light.position.z;
      const axis=new T.Vector3(a.x-x,a.y-y,dz+s.faceZ-z).normalize();
      const rotation=new T.Quaternion().setFromUnitVectors(down,axis);
      const offset=z-reach;
      if(Math.abs(offset)>.005)put(track,wall,x,trackY-.026,reach+offset/2,.043,.028,Math.abs(offset)+.03);
      put(track,wall,x,trackY-.042,z,.132,.056,.067);
      const drop=trackY-.052-y;
      if(drop>0)put(posts,wall,x,y+drop/2,z,.018,drop,.018);
      function piece(mesh,distance,diameter,length){
        put(mesh,wall,x+distance*axis.x,y+distance*axis.y,z+distance*axis.z,diameter,length,diameter,rotation);
      }
      piece(lamp,.016,.092,.155);
      piece(trim,.082,.094,.009);
      piece(lens,.070,.062,.002);
      lens.setColorAt(lens.count-1,color.copy(light.color).multiplyScalar(Math.min(1,light.intensity/6)));
    }
    for(const mesh of batches.values()){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  }
  return {update,trackY,railY,dispose(){for(const mesh of batches.values())mesh.dispose();}};
}
