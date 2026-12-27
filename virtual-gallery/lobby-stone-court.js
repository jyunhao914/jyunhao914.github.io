import {outcropBatch} from "./garden-outcrops.js?v=land159";

export const stoneCourt=Object.freeze({x:5.09,z:-1.78,width:.72,depth:2.10,height:.56,radius:.035});

// The recessed tray and the carved transom share the same ebonised oak.
export function buildStoneCourt(T,root,{materials,texture}){
  const court=new T.Group();
  court.name="lobby-tsuboniwa";
  court.position.set(stoneCourt.x,0,stoneCourt.z);
  root.add(court);
  function finish(props){
    const m=new T.MeshStandardMaterial(props);
    materials.push(m);
    return m;
  }
  function set(group,g,m,x=0,y=0,z=0){
    const mesh=new T.Mesh(g,m);
    mesh.position.set(x,y,z);
    mesh.userData.decorative=true;
    mesh.raycast=()=>{};
    group.add(mesh);
    return mesh;
  }
  const oak=finish({map:texture("mount/walnut-color.webp"),color:0x9b8369,roughness:.63});
  const stock=new Map();
  function box(group,x,y,z,w,h,d){
    if(!stock.has(group))stock.set(group,[]);
    stock.get(group).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  box(court,0,.033,0,.665,.066,2.04);
  box(court,0,.074,0,.72,.043,2.10);
  const stone=finish({map:texture("outcrop-color.webp"),normalMap:texture("outcrop-normal.webp",false),roughness:.93,vertexColors:true});
  stone.map.flipY=stone.normalMap.flipY=false;
  const data={p:[],n:[],uv:[],color:[],idx:[]};
  const place=outcropBatch(T,data);
  place(1,.035,.14,-.48,.195,.447,.252,-.19,-.094);
  place(5,-.105,.127,-.25,.143,.171,.168,.24,.12,.8);
  place(2,.094,.121,-.13,.097,.104,.137,.52,0,.71);
  place(0,-.055,.12,.586,.178,.178,.223,.58,.18);
  place(4,.115,.114,.51,.084,.119,.117,.03);
  for(let i=1;i<data.p.length;i+=3)data.p[i]=Math.max(.065,data.p[i]);
  // Desaturate the ochre scan in the shaded alcove. Anchor the bases in
  // the moss and attenuate the lower faces receiving less skylight.
  for(let i=0;i<data.p.length;i+=3){
    const d=T.MathUtils.smoothstep(data.p[i+1],.095,.23);
    data.color[i]*=.3+.35*d;
    data.color[i+1]*=.37+.49*d;
    data.color[i+2]*=.46+.65*d;
  }
  const g=new T.BufferGeometry();
  for(const [name,key,size] of [["position","p",3],["normal","n",3],["uv","uv",2],["color","color",3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data[key],size));
  g.setIndex(data.idx);
  set(court,g,stone);
  // The ripples are evaluated in metres, then filtered by their pixel
  // footprint. This avoids moiré across the lobby and in floor reflections.
  const gravel=finish({map:texture("limestone-color.webp"),roughness:.94});
  gravel.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
      vec2 bed=(vMapUv-.5)*vec2(.683,-2.063);
      float bank=min(length((bed-vec2(.01,-.396))*vec2(1.,.737))-.21,
                     length((bed-vec2(-.027,.571))*vec2(1.,.83))-.158);
      float ripple=(bed.x+.061*sin(6.8*bed.y))*27.;
      float courses=mix(bank*29.,ripple,smoothstep(.077,.147,bank));
      float wave=cos(courses*6.28318)*(1.-smoothstep(.16,.55,fwidth(courses)));
      float grit=fract(sin(dot(floor(bed*470.),vec2(7.3,53.77)))*3287.47);
      grit=mix(grit,.5,smoothstep(.4,1.4,470.*length(fwidth(bed))));
      float edge=min(.3415-abs(bed.x),1.0315-abs(bed.y));
      diffuseColor.rgb*=(1.03+.18*wave+.31*(grit-.5))*(.19+.81*smoothstep(.008,.104,bank))*(.68+.32*smoothstep(0.,.038,edge));
    `);
  };
  set(court,new T.PlaneGeometry(.683,2.063),gravel,0,.097,0).rotation.x=-Math.PI/2;
  const moss=new T.PlaneGeometry(.65,1.83,44,115),p=moss.attributes.position,colors=[];
  let seed=7129;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=-p.getY(i);
    const k=Math.min(Math.hypot(x-.017,(z+.394)*.71)-.246,Math.hypot(x+.03,(z-.569)*.80)-.195);
    const bump=.013*Math.cos(z*33+x*18)+.008*Math.sin(z*28-x*47)+.012*random();
    const h=.1*Math.min(1,(-k+bump)*8)+bump;
    p.setZ(i,Math.max(-.014,h));
    const shade=(.51+.34*Math.sin(x*27+z*12)+random()*.4)*(.64+.36*Math.min(1,h*19));
    colors.push(.067*shade,.094*shade,.019*shade);
  }
  moss.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  moss.computeVertexNormals();
  const cushion=finish({map:texture("lichen-color.webp"),roughness:1,vertexColors:true});
  cushion.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`
      vec3 lichen=texture2D(map,vMapUv*vec2(2.5,6.)).rgb;
      diffuseColor.rgb*=.55+2.5*lichen;
    `);
  };
  set(court,moss,cushion,0,.097,0).rotation.x=-Math.PI/2;

  // Backlit paper with three cut ridgelines, each on a separate depth.
  const ranma=new T.Group();
  ranma.name="lobby-kasumi-ranma";
  ranma.position.set(3.04,3.666,-3.046);
  root.add(ranma);
  const paper=finish({map:texture("plaster-color.webp"),color:0xc3aa82,roughness:.9,emissive:0xaf8651});
  set(ranma,new T.PlaneGeometry(3.84,.538),paper);
  set(ranma,new T.CircleGeometry(.139,48),finish({color:0xe6a961,emissive:0xaf5320,roughness:.76}),.733,.057,.006);
  for(let j=0;j<3;j++){
    const shape=new T.Shape();
    shape.moveTo(-1.91,-.264);
    for(let k=0;k<=195;k++){
      const u=k/195,x=(u-.5)*3.82;
      const h=.078-.096*j+.074*Math.cos(5*x+j*1.91)+.036*Math.sin(x*8.5+j)+.016*Math.sin(29*x+j)+.012*(random()-.5);
      shape.lineTo(x,Math.max(-.25,h-.034));
    }
    shape.lineTo(1.91,-.264);shape.closePath();
    const color=[0xab9f82,0x726f5f,0x444b43][j];
    set(ranma,new T.ShapeGeometry(shape),finish({color,emissive:color,emissiveIntensity:.42,roughness:1}),0,0,.012+j*.006);
  }
  for(const d of [-1,1]){
    box(ranma,0,d*.27,0,3.88,.04,.074);
    box(ranma,d*1.92,0,0,.04,.50,.074);
    for(let i=0;i<6;i++)box(ranma,d*(1.864-i*.047),0,.031,.014,.50,.011);
  }
  // Batch the trim by room location so the glass and mirrored floor
  // passes can also cull the entire garden or lintel in a single test.
  for(const [group,pieces] of stock){
    const trim=new T.InstancedMesh(new T.BoxGeometry(),oak,pieces.length);
    pieces.forEach((m,i)=>trim.setMatrixAt(i,m));
    trim.name=group.name+"-trim";
    trim.userData.decorative=true;
    trim.raycast=()=>{};
    trim.geometry.addEventListener("dispose",()=>trim.dispose());
    group.add(trim);
  }
}
