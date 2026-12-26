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
  const sensor=new T.MeshStandardMaterial({color:0x182228,roughness:.16});
  materials.push(metal,sensor);
  const doors=new T.Group();doors.name="portico-sliding-doors";root.add(doors);
  function part(parent,mat,x,y,z,w,h,d){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  part(doors,metal,0,3.505,.09,7.23,.22,.175);
  part(doors,sensor,0,3.46,.09,.28,.068,.235);
  part(doors,metal,0,.005,.12,4.80,.01,.125);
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
    for(const y of [.055,3.349])part(leaf,metal,0,y,0,1.20,.079,.043);
    for(const x of [-.593,.593])part(leaf,metal,x,1.70,0,.014,3.22,.022);
    for(const end of [-1,1])part(leaf,metal,.46*end,3.391,0,.097,.069,.050);
    leaves.push({leaf,side,i});
  }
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
