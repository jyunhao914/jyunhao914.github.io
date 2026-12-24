import {lowerStairs} from "./lower-stairs.js?v=walk120";
import {buildArcade} from "./exhibition-arcade.js?v=lighting121";
import * as T from "./vendor/three.module.js";
import {passageWidth,passageHeight,passageLength} from "./gallery-passage.js?v=walk120";
import {planter} from "./interior-planting.js?v=walk120";

// A shallow sound lock between the gallery and the shared underground arcade.
// Use room-local coordinates throughout. The doors retract behind the lining.
export function buildVestibule(scene,passage,texture,textures){
  const half=passageWidth/2,h=passageHeight,d=passageLength;
  const root=new T.Group();
  root.name="gallery-passage";
  root.position.set(passage.x,0,passage.side*passage.size.depth);
  if(passage.side>0)root.rotation.y=Math.PI;
  scene.add(root);
  const bronze=new T.MeshStandardMaterial({color:0x9c7952,metalness:.52,roughness:.37});
  const dark=new T.MeshStandardMaterial({color:0x282622,metalness:.23,roughness:.54});
  const lamp=new T.MeshBasicMaterial({color:new T.Color(0xffda96).multiplyScalar(2.1)});
  const walnut=new T.MeshStandardMaterial({color:0x79442a,roughness:.47,
    map:texture("mount/walnut-color.webp",true),normalMap:texture("mount/walnut-normal.webp"),normalScale:new T.Vector2(.17,.17)});
  const limestone=new T.MeshStandardMaterial({color:0x9e998e,roughness:.71,map:texture("stone-color.webp",true)});
  const paving=new T.MeshStandardMaterial({color:0x7d766f,roughness:.49,map:limestone.map});
  const barriers=[],screens=[],opening={value:0};
  function block(material,w,height,length,x,y,z,parent=root){
    const geom=new T.BoxGeometry(w,height,length);
    const {position:p,normal:n,uv}=geom.attributes;
    if(material.map)for(let i=0;i<p.count;i++){
      const across=Math.abs(n.getX(i))>.5?p.getZ(i)+z:p.getX(i)+x;
      const along=Math.abs(n.getY(i))>.5?p.getZ(i)+z:p.getY(i)+y;
      // Match the vertically grained walnut on the arcade side.
      if(material===walnut)uv.setXY(i,across/1.10,along/3.1);
      else uv.setXY(i,across/1.45,along/1.45);
    }
    const mesh=new T.Mesh(geom,material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  for(const mat of [limestone,walnut,bronze,paving]){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.opening=opening;
      shader.vertexShader="varying vec3 vHall;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nvHall=(modelMatrix*vec4(position,1.)).xyz;");
      shader.fragmentShader="varying vec3 vHall; uniform float opening;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 hall=vHall-vec3(${passage.x.toFixed(4)},0.,${root.position.z.toFixed(4)});
        float edge=abs(1.10-abs(hall.x)),head=abs(2.55-hall.y);
        float roomEnd=abs(hall.z);
        float baseAO=.47+.53*smoothstep(.01,.43,hall.y+abs(inverseTransformDirection(normal,viewMatrix).y));
        float cove=exp(-1.46*head-4.6*edge)+.47*exp(-4.*hall.y-8.*edge);
        float pool=exp(-.76*abs(hall.x)-.54*head);
        vec3 warmth=vec3(1.,.89,.77)*(.16+1.06*cove+.71*pool+.29*exp(-2.*roomEnd));
        // The opening admits light from the arcade. Widen the penumbra
        // with distance from the moving bronze edges on the threshold.
        float throwDistance=abs(1.60-roomEnd);
        float radius=.018+throwDistance*.27;
        float slit=opening*(1.-smoothstep(-radius,radius,abs(hall.x)-opening*1.02));
        warmth+=vec3(.79,.68,.53)*slit*exp(-.92*throwDistance);
        reflectedLight.indirectDiffuse+=warmth*diffuseColor.rgb;
        reflectedLight.indirectDiffuse*=baseAO;
        reflectedLight.indirectSpecular+=warmth*(.006+.063*metalnessFactor);
      `);
    };
  }
  // Continuous threshold, slip-resistant stone and brass guide tracks.
  const floor=block(paving,2*half,.08,d,0,-.04,-d/2);
  floor.name="gallery-passage-floor";floor.receiveShadow=true;
  for(const z of [.008,-d+.06,-d+.085])block(bronze,2*half,.004,.011,0,.002,z);
  const leaves=[];
  for(const k of [-1,1]){
    barriers.push(block(limestone,.11,h,d-.04,k*(half+.055),h/2,-d/2-.01));
    barriers.push(block(dark,.15,h+.145,.051,k*(half+.065),(h+.145)/2,.082));
    block(bronze,.034,h+.112,.018,k*(half+.013),(h+.112)/2,.114);
    block(bronze,.016,h,.18,k*(half-.004),h/2,.016);
    block(bronze,.026,.087,d,k*(half-.012),.043,-d/2);
    block(lamp,.024,.012,d-.17,k*(half-.093),h-.009,-d/2);
    block(dark,.082,h,.085,k*(half-.04),h/2,-d+.075);
    const leaf=new T.Group();leaf.name="gallery-return-leaf";root.add(leaf);leaves.push(leaf);
    block(bronze,half-.004,h-.02,.062,k*half/2,h/2,-d,leaf).castShadow=true;
    block(walnut,half-.08,h-.1,.013,k*half/2,h/2,-d+.037,leaf);
    block(lamp,.015,h-.102,.005,k*.048,h/2,-d+.047,leaf);
  }
  barriers.push(block(dark,2*half+.28,.15,.14,0,h+.075,.038));
  block(bronze,2*half+.06,.028,.017,0,h+.014,.114);
  block(dark,2*half,.08,d,0,h+.04,-d/2);
  block(dark,2*half,.09,.084,0,h-.043,-d+.074);
  block(dark,.16,.034,.092,0,h-.102,-d+.1);
  block(lamp,.028,.007,.002,0,h-.105,-d+.147);
  // A built-in wayfinding fascia is legible even in a low custom room.
  const canvas=document.createElement("canvas");canvas.width=1152;canvas.height=288;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#241f19";ctx.fillRect(0,0,1152,288);
  ctx.fillStyle=ctx.strokeStyle="#ffe3ac";ctx.lineWidth=14;
  ctx.beginPath();ctx.moveTo(282,202);ctx.lineTo(282,82);
  ctx.moveTo(225,141);ctx.lineTo(282,78);ctx.lineTo(339,141);ctx.stroke();
  ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.font='600 176px "PingFang TC","Noto Sans TC",sans-serif';
  ctx.fillText("展 廊",667,153);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;textures.push(map);
  const sign=new T.Mesh(new T.PlaneGeometry(1.12,.28),new T.MeshBasicMaterial({map,toneMapped:false}));
  sign.position.set(0,h-.013,.145);sign.name="gallery-return-sign";root.add(sign);
  block(bronze,1.16,.318,.063,0,h-.013,.108);
  screens.push(sign);
  // Even when open the whole threshold is a target. The real jambs and
  // room partitions occlude it so an oblique tap never crosses a solid wall.
  const gate=block(dark,half*2,h-.15,.009,0,(h-.15)/2,-d+.056);
  gate.visible=false;gate.name="gallery-return-door";screens.push(gate);
  // Register the same arcade plan against this threshold. Look through
  // the leaves and the facing hall, stair and terminating wall all align.
  const plan=passage.arcade.plan,requested=passage.arcade.door;
  const opposite=new T.Group();root.add(opposite);
  const door=plan?.doors.find(a=>a===requested || (a.showId===requested?.showId && a.room===requested?.room));
  let arcade;
  if(door){
    opposite.rotation.y=-door.side*Math.PI/2;
    opposite.position.set(door.side*door.z,-plan.y,-d-door.side*door.x);
    arcade=buildArcade(T,opposite,plan,null,door);
    if(door.side<0)stairView(block,opposite,limestone,paving,bronze,walnut,lamp);
    else block(limestone,.16,3.17,3.01,plan.right+.13,plan.y+1.52,lowerStairs.z,opposite);
  }else{
    // Direct links to unlisted shows may not have a corresponding bay.
    block(paving,12,.09,5.4,0,-.045,-d-2.70,opposite);
    block(limestone,12,3.45,.1,0,1.72,-d-5.4,opposite);
    block(dark,12,.14,5.45,0,3.47,-d-2.7,opposite);
    for(const k of [-1,1]){
      block(dark,.2,3.5,5.5,k*5.98,1.73,-d-2.73,opposite);
      block(limestone,5,3.45,.12,k*(half+2.5),1.72,-d-.107,opposite);
    }
  }
  opposite.visible=false;
  let value=0;
  return {screens,barriers,floor,dispose(){arcade?.dispose();},update(t){
    if(t===value)return;
    value=opening.value=t;opposite.visible=t>0;
    for(const [j,leaf] of leaves.entries())leaf.position.x=(j?1:-1)*(half-.07)*t;
    return true;
  }};
}

// Two flights are visible from below. The second flight disappears behind
// the first soffit. Share the walkable stair profile and merge all risers.
function stairView(block,parent,stone,paving,bronze,wood,lamp){
  const {front,back,z,left,end,floor,head,count,tread,flights,landing}=lowerStairs;
  const rise=-floor/flights,run=tread*count,angle=Math.atan2(rise,run);
  const length=Math.hypot(run,rise),span=front-back,top=end+run*2+landing;
  const slab=(m,w,h,d,x,y,v=z)=>block(m,w,h,d,x,floor+y,v,parent);
  slab(paving,end-left,.10,span,(left+end)/2,-.05);
  slab(wood,end-left+.08,.10,span,(left+end)/2,head+.05);
  slab(stone,.16,head+.24,span,top+.07,2*rise+head/2);
  for(const side of [-1,1]){
    const edge=z+side*span/2;
    slab(stone,top-left+.12,head+2*rise+.18,.12,(left+top)/2,head/2+rise,edge+side*.05);
    slab(lamp,end-left+.03,.025,.036,(left+end)/2,head-.03,edge-side*.144);
  }
  const section=new T.Shape();section.moveTo(end,0);
  for(let f=0;f<2;f++){
    const x=end+f*(run+landing),y=f*rise;
    if(f){
      section.lineTo(x,y);
      slab(wood,landing+.08,.10,span,x-landing/2,head+.05+y);
    }
    slab(wood,length+.11,.10,span,x+run/2,head+.05+rise/2+y).rotation.z=angle;
    for(const side of [-1,1]){
      const edge=z+side*span/2;
      slab(bronze,length+.06,.05,.048,x+run/2,.93+rise/2+y,edge-side*.10).rotation.z=angle;
      slab(lamp,length+.06,.025,.036,x+run/2,head-.03+rise/2+y,edge-side*.144).rotation.z=angle;
      if(f){
        slab(bronze,landing,.05,.048,x-landing/2,.93+y,edge-side*.10);
        slab(lamp,landing,.025,.036,x-landing/2,head-.03+y,edge-side*.144);
      }
    }
    for(let i=0;i<count;i++){
      const h=y+(i+1)*rise/count;
      section.lineTo(x+tread*i,h);section.lineTo(x+tread*(i+1),h);
    }
  }
  section.lineTo(top,-.10);section.lineTo(end,-.10);section.closePath();
  const flight=new T.Mesh(new T.ExtrudeGeometry(section,{depth:span,bevelEnabled:false}),paving);
  flight.position.set(0,floor,back);parent.add(flight);
}

// A planted well between adjacent underground galleries. A diffuse roof
// lights the limewashed retaining wall and foliage without a false horizon.
export function lightCourt(scene,passage,texture,daylight){
  const {width:w,depth:l,theme}=passage.size;
  const study=theme==="calligraphy",z=study?0:-4.5,span=study?2*l:4.92;
  const group=new T.Group();group.name="gallery-light-court";group.position.set(-w,0,z);scene.add(group);
  const count=Math.min(10,Math.max(2,Math.floor(span/2.18)));
  const spacing=span/count;
  const plaster=new T.MeshStandardMaterial({color:0x9cacae,map:texture("limestone-color.webp",true),roughness:.84});
  plaster.onBeforeCompile=shader=>{
    shader.uniforms.level=daylight.skyLevel;
    shader.uniforms.outsideLight=daylight.windowRGB;
    shader.uniforms.courtSun=daylight.sunDir;
    shader.uniforms.courtDirect=daylight.sunLevel;
    shader.vertexShader="varying vec3 well;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nwell=(modelMatrix*vec4(position,1.)).xyz;");
    // Sample the same PCF result as the key. Only the west face of the
    // light well sees sun past the parapet. Never project across the roof.
    const lights=T.ShaderChunk.lights_fragment_begin.replace(
      /directLight\.color \*= ([^;]+getShadow\( directionalShadowMap[^;]+);/,
      "directLight.color *= (wellVisibility = $1);");
    shader.fragmentShader="varying vec3 well;uniform float level,courtDirect;uniform vec3 courtSun,outsideLight;\n"+shader.fragmentShader
      .replace("#include <map_fragment>",`#include <map_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(.62,.54,.41),.52);`)
      .replace("#include <lights_fragment_begin>","float wellVisibility=1.;\n"+lights)
      .replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      float along=well.z-(${z.toFixed(3)});
      float joint=abs(fract(along/1.17)-.5);
      float corner=max(0.,${(span/2).toFixed(3)}-abs(along));
      float shade=(.43+.57*smoothstep(.33,1.58,well.y))*(.56+.44*smoothstep(.02,.69,corner));
      shade*=1.-.40*(1.-smoothstep(0.,.002+fwidth(joint),joint))*min(1.,.007/max(.001,fwidth(joint)));
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      float rise=max(0.,5.605-well.y);
      vec2 roof=vec2(well.x+${w.toFixed(4)},along)+courtSun.xz*rise/max(.06,courtSun.y);
      float opening=min(min(-.16-roof.x,roof.x+3.42),${(span*.5-.14).toFixed(3)}-abs(roof.y));
      float key=smoothstep(-.22,.22,opening)*max(0.,dot(n,courtSun))*courtDirect;
      float rim=.16+.84*smoothstep(.3,2.1,well.y);
      float sky=level*exp(.54*(well.y-2.5))*rim*(.61+.51*wellVisibility);
      float offset=mod(along+${(span*.5).toFixed(4)},${spacing.toFixed(5)})-${(spacing*.5).toFixed(5)};
      float spread=.24+.30*max(0.,well.y-.44);
      float uplight=exp(-1.55*offset*offset/(spread*spread))/(1.+.27*well.y*well.y);
      vec3 wash=outsideLight*(sky*.87+key*1.33*wellVisibility)
        +vec3(1.,.73,.40)*uplight*(.28+2.88*(1.-level));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*wash;
      reflectedLight.indirectDiffuse*=shade*(.5+.5*level);
      reflectedLight.directDiffuse*=.34+.34*level;
    `);
  };
  const dark=new T.MeshStandardMaterial({color:0x464035,roughness:.8});
  const glass=new T.MeshStandardMaterial({color:0xb6d1df,emissive:0xc5d7e1,emissiveIntensity:.76,roughness:.42});
  function block(m,x,y,z,a,b,c){
    const g=new T.BoxGeometry(a,b,c);
    const {uv,position:p}=g.attributes;
    if(m.map)for(let j=0;j<p.count;j++)uv.setXY(j,(p.getX(j)+p.getZ(j))/1.6,p.getY(j)/1.6);
    const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.receiveShadow=true;group.add(mesh);
  }
  block(plaster,-3.52,2.84,0,.2,5.80,span);
  for(const side of [-1,1])block(plaster,-1.87,2.84,side*(span-.14)/2,3.34,5.80,.14);
  block(glass,-1.87,5.67,0,3.42,.13,span);
  block(plaster,-1.87,-.06,0,3.82,.09,span);
  block(dark,-2.45,.21,0,1.95,.45,span-.03);
  block(plaster,-1.51,.26,0,.12,.56,span-.03);
  // Stagger short runs of ash fins against the stone. Their return edges,
  // grain and cast shade all move in parallax behind the living canopy.
  const fins=[];
  const segments=Math.max(1,Math.floor(span/4.6));
  for(let k=0;k<segments;k++){
    const center=(k+.62+.10*Math.sin(k*4.1))*span/segments-span/2;
    const amount=7+(k*3)%5;
    for(let j=0;j<amount;j++)fins.push(center+(j-amount*.5)*.093);
  }
  const timber=new T.MeshStandardMaterial({map:texture("mount/veneer/ash_veneer_Diffuse.webp",true),
    color:0x917957,roughness:.74});
  const slats=new T.InstancedMesh(new T.BoxGeometry(.12,5.10,.045),timber,fins.length);
  const m=new T.Matrix4(),uv=slats.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*2.55,uv.getX(i)*.067);
  fins.forEach((position,i)=>{
    slats.setMatrixAt(i,m.makeTranslation(-3.36,3.0,position));
    slats.setColorAt(i,new T.Color().setScalar(.75+.25*Math.cos(i*3.58)));
  });
  slats.name="light-court-baffles";slats.castShadow=slats.receiveShadow=true;
  slats.computeBoundingSphere();group.add(slats);
  for(let i=0;i<count;i++){
    // Set each root ball below the common bed, with an irregular understory.
    const t=(i+.51+.12*Math.sin(i*4.9))*span/count-span/2;
    const scale=1.57+.39*Math.cos(i*1.67+.88);
    const place=(x,z,seed,k,tall)=>{
      const tree=planter(T,group,x,.435-.44*k,z,seed,k,tall);
      tree.mesh.castShadow=tree.mesh.receiveShadow=true;
      return tree.group;
    };
    place(-2.62+.17*Math.cos(i*2.3),t,107+i*3,scale,true).rotation.y=i*1.78;
    if(!study||i%2===0)place(-2.05,t+.54,77+i,1+.36*Math.sin(2.7*i+.72),false);
  }
}
