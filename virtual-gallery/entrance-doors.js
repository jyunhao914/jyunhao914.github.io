// Sliding pairs park in front of the fixed sidelights. The clear 4.8 m
// opening and the visitor's passage use the same centre and threshold.
export function gardenDoors(T,root,materials,glass,daylight){
  const metal=new T.MeshStandardMaterial({color:0x514a41,metalness:.51,roughness:.32});
  metal.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,daylight.uniforms);
    shader.fragmentShader="uniform vec3 gardenSky;uniform float gardenNight;\n"+shader.fragmentShader
      .replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 env=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec3 returnLight=mix(vec3(.060,.046,.036),gardenSky,smoothstep(-.32,.54,env.y));
        float edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        reflectedLight.indirectSpecular+=returnLight*(.052+.24*edge);
        reflectedLight.indirectDiffuse+=vec3(.039,.027,.018)*gardenNight;
      `);
  };
  // Recessed optical head, brushed aluminium guide rails and EPDM seals.
  // The joints move with their respective leaves. Batch once per moving
  // part and finish, including the small rounds on the exposed long edges.
  const rubber=new T.MeshStandardMaterial({color:0x221e1a,roughness:.78});
  const satin=new T.MeshStandardMaterial({color:0xb19d7f,roughness:.38,metalness:.57});
  satin.onBeforeCompile=metal.onBeforeCompile;
  const sensor=new T.MeshStandardMaterial({color:0x152329,roughness:.11,metalness:.18});
  sensor.onBeforeCompile=metal.onBeforeCompile;
  const lamp=new T.MeshStandardMaterial({color:0x1a4c45,emissive:0x519982});
  metal.name="portico-anodised";rubber.name="portico-seals";satin.name="portico-brushed";
  sensor.name="portico-optical";lamp.name="portico-signal";
  materials.push(metal,rubber,satin,sensor,lamp);
  const doors=new T.Group();doors.name="portico-sliding-doors";root.add(doors);
  const batches=new Map();
  function append(parent,mat,g,x,y,z){
    if(!batches.has(parent))batches.set(parent,new Map());
    const pieces=batches.get(parent);
    if(!pieces.has(mat))pieces.set(mat,{p:[],n:[],idx:[]});
    const {p,n,idx}=pieces.get(mat),base=p.length/3;
    g.translate(x,y,z);
    p.push(...g.attributes.position.array);
    n.push(...g.attributes.normal.array);
    for(const i of g.index.array)idx.push(i+base);
    g.dispose();
  }
  function part(parent,mat,x,y,z,w,h,d,r=0){
    const steps=r?3:1;
    const g=new T.BoxGeometry(w,h,d,steps,steps,steps);
    if(r){
      // Move the two interior grid lines up to the fillets. Keep the
      // broad flat portions planar rather than inflating the whole box.
      const {position,normal}=g.attributes;
      const half=new T.Vector3(w,h,d).multiplyScalar(.5);
      const v=new T.Vector3(),c=new T.Vector3(),q=new T.Vector3();
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i);
        for(const a of ["x","y","z"]){
          c[a]=Math.sign(v[a])*(half[a]-r);
          q[a]=Math.abs(v[a])>half[a]*.7?Math.sign(v[a]):0;
        }
        q.normalize();v.copy(c).addScaledVector(q,r);
        position.setXYZ(i,v.x,v.y,v.z);normal.setXYZ(i,q.x,q.y,q.z);
      }
    }
    append(parent,mat,g,x,y,z);
  }
  // Two independent guides directly below the leaf centre lines. At rest
  // the shoes are 5.5 mm above the threshold and overlap the nylon guides.
  part(doors,rubber,0,.003,.126,7.222,.006,.158);
  for(const [z,d] of [[.070,.046],[.126,.046],[.182,.046]]){
    part(doors,satin,0,.0078,z,7.222,.0044,d,.0015);
    for(const side of [-1,1])part(doors,metal,0,.0103,z+side*.017,7.218,.0009,.0018);
  }
  part(doors,rubber,0,3.523,.09,7.228,.181,.170);
  for(const side of [-1,1]){
    for(const i of [-1,0,1]){
      part(doors,metal,2.41*i,3.511,.09+side*.087,2.407,.206,.014,.004);
      part(doors,satin,2.41*i,3.59,.09+side*.094,2.407,.003,.0017);
    }
    part(doors,metal,0,3.411,.09+side*.08,7.23,.034,.017,.003);
    const z=.09+side*.108;
    part(doors,rubber,0,3.493,z,.266,.073,.044,.017);
    part(doors,metal,0,3.512,z+side*.012,.265,.036,.045,.012);
    const lens=new T.SphereGeometry(1,24,10);
    lens.scale(.107,.028,.029);
    append(doors,sensor,lens,0,3.48,z+side*.019);
    part(doors,lamp,0,3.507,z+side*.035,.019,.003,.002);
  }
  for(const z of [.098,.154])part(doors,rubber,0,3.431,z,7.22,.017,.042);
  // One optical surface per laminate. Rendering the two sides of a box
  // separately used to tint the lobby twice. The lip distances are measured
  // in the moving panel's own coordinates, even as the panels overlap.
  const pane=new T.PlaneGeometry(1.187,3.29);
  const edge=[];
  for(let i=0;i<4;i++){
    const u=pane.attributes.uv.getX(i),v=pane.attributes.uv.getY(i);
    edge.push(u*1.187,v*3.29,(1-u)*1.187,(1-v)*3.29);
  }
  pane.setAttribute("lip",new T.Float32BufferAttribute(edge,4));
  const leaves=[];
  for(const side of [-1,1])for(let i=0;i<2;i++){
    const leaf=new T.Group();leaf.name="automatic-entry-glass";leaf.position.z=.098+i*.056;doors.add(leaf);
    const body=new T.Mesh(pane,glass);body.position.y=1.705;body.renderOrder=1+i;leaf.add(body);
    for(const y of [.055,3.349]){
      part(leaf,metal,0,y,0,1.199,.079,.043,.003);
      for(const sign of [-1,1]){
        part(leaf,satin,0,y-.024,sign*.0217,1.191,.003,.0012);
        part(leaf,rubber,0,y+(y<1?.04:-.04),sign*.006,1.166,.006,.006);
      }
    }
    for(const end of [-1,1]){
      part(leaf,metal,.593*end,1.70,0,.013,3.22,.022,.002);
      part(leaf,metal,.46*end,3.391,0,.097,.069,.046);
      part(leaf,rubber,.46*end,.015,0,.09,.012,.008);
      part(leaf,satin,.593*end,1.70,.011,.003,3.19,.0018);
      for(const sign of [-1,1]){
        const screw=new T.CylinderGeometry(.0045,.0045,.0015,12).rotateX(Math.PI/2);
        append(leaf,satin,screw,end*.552,.066,sign*.0218);
      }
    }
    leaves.push({leaf,side,i});
  }
  for(const [parent,pieces] of batches)for(const [mat,{p,n,idx}] of pieces){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setAttribute("normal",new T.Float32BufferAttribute(n,3));
    g.setIndex(idx);
    const piece=new T.Mesh(g,mat);
    piece.name=mat.name;
    parent.add(piece);
  }
  batches.clear();
  let open=0,speed=0,last,previousDistance,holdUntil=-Infinity;
  function frame(position,depth,now,reduced){
    const distance=Math.abs(position.z-depth-.12);
    const elapsed=(now-(last??now))/1000;
    const approach=elapsed>0 && elapsed<.25 ? ((previousDistance??distance)-distance)/elapsed : 0;
    previousDistance=distance;last=now;
    // An approaching runner reaches the threshold sooner. Keep the door
    // open for someone who pauses at the edge of the sensor or turns back.
    const inLane=Math.abs(position.x)<3.2 && position.y<3.65;
    if(inLane && distance<4.35+T.MathUtils.clamp(approach*.62,0,3.35))holdUntil=now+1050;
    const target=now<=holdUntil?1:0;
    lamp.emissiveIntensity=target?1.65:.29;
    const prior=open;
    if(reduced){open=target;speed=0;}
    else{
      // Limit the acceleration even on a reversal. Start braking when
      // the remaining travel matches the motor's stopping distance.
      const accel=target?3.8:2.25;
      for(let t=Math.min(.2,elapsed);t>0;t-=1/90){
        const dt=Math.min(t,1/90),delta=target-open;
        const wanted=Math.sign(delta)*Math.min(target ? .91 : .56,Math.sqrt(2*accel*Math.abs(delta)));
        speed+=T.MathUtils.clamp(wanted-speed,-accel*dt,accel*dt);
        open=T.MathUtils.clamp(open+speed*dt,0,1);
        if(open===0 || open===1)speed=0;
      }
      // A jump to the doorway or a stalled frame must still clear the visitor.
      if(inLane)open=Math.max(open,1-T.MathUtils.smoothstep(distance,.83,3.85));
    }
    const moving=open!==prior;
    for(const {side,i,leaf} of leaves)leaf.position.x=side*T.MathUtils.lerp(.60+1.20*i,3.01,open);
    return moving;
  }
  return {frame,get opening(){return open;}};
}
