// Sliding pairs park in front of the fixed sidelights. The clear 4.8 m
// opening and the visitor's passage use the same centre and threshold.
export function gardenDoors(T,root,materials,panorama){
  const metal=new T.MeshStandardMaterial({color:0x514a41,metalness:.66,roughness:.32});
  const glass=new T.MeshPhysicalMaterial({color:0xa2c0bf,roughness:.075,metalness:.13,clearcoat:.92,
    transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide});
  const reflection=panorama.clone();reflection.mapping=T.EquirectangularReflectionMapping;
  glass.envMap=reflection;glass.envMapIntensity=.48;
  const stripe=new T.MeshStandardMaterial({color:0xe1ddd2,transparent:true,opacity:.52,depthWrite:false});
  const sensor=new T.MeshStandardMaterial({color:0x182228,roughness:.16});
  materials.push(metal,glass,stripe,sensor);
  function part(parent,mat,x,y,z,w,h,d){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  part(root,metal,0,3.505,.09,7.23,.22,.175);
  part(root,sensor,0,3.46,.09,.28,.068,.235);
  part(root,metal,0,.005,.12,4.80,.01,.125);
  const leaves=[];
  for(const side of [-1,1])for(let i=0;i<2;i++){
    const leaf=new T.Group();leaf.name="automatic-entry-glass";leaf.position.z=.098+i*.056;root.add(leaf);
    const body=part(leaf,glass,0,1.705,0,1.187,3.29,.013);body.renderOrder=1;
    for(const y of [.055,3.349])part(leaf,metal,0,y,0,1.20,.079,.043);
    for(const x of [-.593,.593])part(leaf,metal,x,1.70,0,.014,3.22,.022);
    for(const y of [1.12,1.17]){
      const band=part(leaf,stripe,0,y,0,1.166,.011,.015);band.renderOrder=2;
    }
    for(const end of [-1,1])part(leaf,metal,.46*end,3.391,0,.097,.069,.050);
    leaves.push({leaf,side,i});
  }
  let open=0,last;
  function frame(position,depth,now,reduced){
    if(panorama.image && !reflection.image){reflection.image=panorama.image;reflection.needsUpdate=true;}
    const distance=Math.abs(position.z-depth);
    const trigger=Math.abs(position.x)<3.2 && distance<4.35;
    const target=trigger?1:0,step=Math.min(.16,Math.max(0,(now-(last??now))/1000));
    last=now;
    // Even a low refresh rate or a restored camera cannot put the eye inside a leaf.
    const next=reduced?target:trigger?Math.max(1-T.MathUtils.smoothstep(distance,.72,3.2),Math.min(1,open+step*1.32)):Math.max(0,open-step*.81);
    const moving=next!==open;open=next;
    for(const {side,i,leaf} of leaves)leaf.position.x=side*T.MathUtils.lerp(.60+1.20*i,3.01,T.MathUtils.smoothstep(open,0,1));
    return moving;
  }
  return {frame,get opening(){return T.MathUtils.smoothstep(open,0,1);},dispose:()=>reflection.dispose()};
}
