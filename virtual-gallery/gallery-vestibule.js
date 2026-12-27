import {wellSection,wellOpening,courtVisibility} from "./west-aperture.js?v=court154";
import {lowerStairs,buildLowerStairs} from "./lower-stairs.js?v=zen179";
import {buildAuditorium} from "./auditorium.js?v=zen179";
import {buildArcade} from "./exhibition-arcade.js?v=pass190";
import * as T from "./vendor/three.module.js";
import {passageWidth,passageHeight,passageLength} from "./gallery-passage.js?v=walk120";
import {courtGarden} from "./court-garden.js?v=court154";

// A shallow sound lock between the gallery and the shared underground arcade.
// The view back into the arcade stays open at every distance.
export function buildVestibule(scene,passage,texture,textures){
  const half=passageWidth/2,h=passageHeight,d=passageLength;
  const root=new T.Group();
  root.name="gallery-passage";
  root.position.set(passage.x,0,passage.side*passage.size.depth);
  if(passage.side>0)root.rotation.y=Math.PI;
  scene.add(root);
  const bronze=new T.MeshStandardMaterial({color:0x9c7952,metalness:.52,roughness:.37});
  const dark=new T.MeshStandardMaterial({color:0x393632,metalness:.33,roughness:.39});
  const lamp=new T.MeshBasicMaterial({color:new T.Color(0xffda96).multiplyScalar(2.1)});
  const walnut=new T.MeshStandardMaterial({color:0x906849,roughness:.57,
    map:texture("mount/walnut-color.webp",true),normalMap:texture("mount/walnut-normal.webp"),normalScale:new T.Vector2(.17,.17)});
  const limestone=new T.MeshStandardMaterial({color:0x999895,roughness:.71,map:texture("stone-color.webp",true),
    normalMap:texture("stone-normal.webp"),normalScale:new T.Vector2(.24,.24)});
  const paving=new T.MeshStandardMaterial({color:0x777677,roughness:.48,map:limestone.map,
    normalMap:limestone.normalMap,normalScale:new T.Vector2(.17,.17)});
  const barriers=[],screens=[];
  function block(material,w,height,length,x,y,z,parent=root){
    const geom=new T.BoxGeometry(w,height,length);
    const {position:p,normal:n,uv}=geom.attributes;
    if(material.map)for(let i=0;i<p.count;i++){
      const across=Math.abs(n.getX(i))>.5?p.getZ(i)+z:p.getX(i)+x;
      const along=Math.abs(n.getY(i))>.5?p.getZ(i)+z:p.getY(i)+y;
      // Match the vertically grained walnut on the arcade side.
      if(material===walnut)uv.setXY(i,across/1.10,along/2.1);
      else uv.setXY(i,across/1.45,along/1.45);
    }
    const mesh=new T.Mesh(geom,material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  for(const mat of [limestone,walnut,bronze,paving,dark]){
    const timber=mat===walnut,metal=mat===bronze || mat===dark;
    mat.customProgramCacheKey=()=>"vestibule-"+(timber?"timber":metal?"metal":"stone");
    mat.onBeforeCompile=shader=>{
      shader.uniforms.revealOrigin={value:root.position};
      shader.vertexShader="varying vec3 vHall;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nvHall=(modelMatrix*vec4(transformed,1.)).xyz;");
      if(timber)shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
        // Individually cut boards offset in the direction of the grain.
        float cut=floor((vHall.x-revealOrigin.x)/.098+.5);
        vec2 boardUv=vMapUv+fract(vec2(.38197,.2741)*cut);
        diffuseColor.rgb*=textureGrad(map,boardUv,dFdx(vMapUv),dFdy(vMapUv)).rgb*(.91+.18*fract(cut*.418));
      `);
      shader.fragmentShader="varying vec3 vHall;uniform vec3 revealOrigin;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 hall=vHall-revealOrigin;
        float edge=abs(${half.toFixed(3)}-abs(hall.x)),head=abs(${h.toFixed(3)}-hall.y);
        float travel=abs(hall.z),endDist=${d.toFixed(3)}-travel;
        vec3 axis=inverseTransformDirection(normal,viewMatrix);
        float across=abs(axis.y);
        // Recessed light strips run between the two reveals. Integrate
        // the visible length at this point instead of lighting the box ends.
        float radius=.10+head*.52;
        float a=travel-.085,b=endDist-.085;
        float strip=.5*(a/length(vec2(a,radius))+b/length(vec2(b,radius)));
        float coving=exp(-1.06*head-5.3*abs(edge-.093))*strip;
        float fromHall=exp(-1.4*abs(endDist));
        float fromRoom=exp(-1.6*travel);
        float corner=mix(min(hall.y-.081,head),edge-.023,across);
        float contact=(.43+.57*smoothstep(-.012,.19,corner))
          *(.57+.43*smoothstep(-.02,.20,min(travel-.071,endDist-.11)));
        vec3 spill=vec3(.26,.25,.24)+vec3(1.,.84,.66)*(2.32*coving+.39*fromHall)+vec3(.29,.28,.28)*fromRoom;
        // Diffuse bounce under the soffit and a soft threshold, no
        // black band across the open walking line.
        float openFloor=(1.-smoothstep(.0,.15,hall.y))*across*smoothstep(.02,.31,edge);
        spill+=vec3(.16,.15,.14)*openFloor;
        contact=mix(contact,1.,.87*openFloor);
        ${timber?`
          float seam=abs(fract(hall.x/.098)-.5);
          float aa=max(.001,.5*fwidth(seam));
          float joint=(1.-smoothstep(.033-aa,.055+aa,seam))*min(1.,.1/aa);
          spill*=1.-.82*joint;
        `:metal?`
          vec3 ray=reflect(normalize(vHall-cameraPosition),axis);
          // Reflected roof strip and cross-hall wall wash on brushed bronze.
          float glint=exp(-16.*abs(ray.y-.67))+exp(-21.*abs(ray.y+.49))*.40;
          float brass=smoothstep(.35,.51,metalnessFactor);
          float groove=abs(abs(hall.x)-(${half.toFixed(3)}-.044));
          float lip=(1.-smoothstep(.001,.003+fwidth(groove),groove))*min(1.,.004/max(.001,fwidth(groove)));
          glint+=lip*(1.-brass)*smoothstep(.11,.8,travel)*.52;
          reflectedLight.indirectSpecular+=vec3(.44,.30,.15)*(glint+.14*max(.0,ray.y))*(.42+.58*brass);
          contact=.73+.27*contact;
        `:""}
        reflectedLight.directDiffuse*=.14;
        reflectedLight.indirectDiffuse=(reflectedLight.indirectDiffuse*.19+spill*diffuseColor.rgb)*contact;
        reflectedLight.indirectSpecular+=spill*(.004+.067*metalnessFactor)*contact;
      `);
    };
  }
  // Continuous threshold, slip-resistant stone and brass guide tracks.
  const floor=block(paving,2*half,.08,d,0,-.04,-d/2);
  floor.name="gallery-passage-floor";floor.receiveShadow=true;
  for(const z of [.008,-d+.06,-d+.085])block(bronze,2*half,.004,.011,0,.002,z);
  for(const k of [-1,1]){
    barriers.push(block(limestone,.11,h,d-.04,k*(half+.055),h/2,-d/2-.01));
    barriers.push(block(dark,.15,h+.145,.051,k*(half+.065),(h+.145)/2,.082));
    block(bronze,.034,h+.112,.018,k*(half+.013),(h+.112)/2,.114);
    block(bronze,.016,h,.18,k*(half-.004),h/2,.016);
    block(bronze,.026,.087,d,k*(half-.012),.043,-d/2);
    block(lamp,.024,.012,d-.17,k*(half-.093),h-.009,-d/2);
    block(dark,.082,h,.085,k*(half-.04),h/2,-d+.075);
  }
  // Drop the lintel reveal below the timber soffit. Its underside
  // must not compete with either the lining or the threshold ceiling.
  barriers.push(block(dark,2*half+.28,.152,.14,0,h+.074,.038));
  block(bronze,2*half+.06,.028,.017,0,h+.012,.114);
  block(walnut,2*half,.08,d,0,h+.039,-d/2);
  block(dark,2*half,.09,.084,0,h-.043,-d+.074);
  block(dark,.16,.034,.092,0,h-.102,-d+.1);
  block(lamp,.028,.007,.002,0,h-.105,-d+.147);
  // A built-in wayfinding fascia is legible even in a low custom room.
  const canvas=document.createElement("canvas");canvas.width=1152;canvas.height=288;
  const ctx=canvas.getContext("2d");
  const patina=ctx.createLinearGradient(0,0,1152,288);
  patina.addColorStop(0,"#24221e");patina.addColorStop(.45,"#39362e");patina.addColorStop(1,"#181714");
  ctx.fillStyle=patina;ctx.fillRect(0,0,1152,288);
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
  // The full open threshold is a target. The real jambs and
  // room partitions occlude it so an oblique tap never crosses a solid wall.
  const gate=block(dark,half*2,h-.15,.009,0,(h-.15)/2,-d+.056);
  gate.visible=false;gate.name="gallery-return-door";screens.push(gate);
  // Register the facing hall and stair against the same threshold as the lobby.
  const plan=passage.arcade.plan,requested=passage.arcade.door;
  const opposite=new T.Group();root.add(opposite);
  const door=plan?.doors.find(a=>a===requested || (a.showId===requested?.showId && a.room===requested?.room));
  let arcade,cinema;
  if(door){
    opposite.rotation.y=-door.side*Math.PI/2;
    opposite.position.set(door.side*door.z,-plan.y,-d-door.side*door.x);
    arcade=buildArcade(T,opposite,plan,null,door,texture);
    arcade.art.update(door.z,passage.arcade.preparedRoom);
    const film=plan.doors.find(d=>d.cinema);
    if(film && film!==door)cinema=buildAuditorium(T,arcade.group,film);
    if(door.side<0)stairView(opposite,arcade,walnut,texture,textures);
    else block(limestone,.16,3.17,3.01,plan.right+.13,plan.y+1.52,lowerStairs.z,opposite);
  }else{
    // Direct links to unlisted shows may not have a corresponding bay.
    const returnStone=paving.clone();
    returnStone.customProgramCacheKey=limestone.customProgramCacheKey;
    returnStone.onBeforeCompile=limestone.onBeforeCompile;
    block(returnStone,12,.09,5.4,0,-.045,-d-2.70,opposite);
    block(limestone,12,3.45,.1,0,1.72,-d-5.4,opposite);
    block(dark,12,.14,5.45,0,3.47,-d-2.7,opposite);
    for(const k of [-1,1]){
      block(dark,.2,3.5,5.5,k*5.98,1.73,-d-2.73,opposite);
      block(limestone,5,3.45,.12,k*(half+2.5),1.72,-d-.107,opposite);
    }
  }
  return {screens,barriers,floor,dispose(){cinema?.dispose();arcade?.dispose();}};
}

// The gallery is a rotated view of the lobby. Keep the actual stair
// stringers, light slots, round rails and nosings in lobby coordinates.
function stairView(parent,arcade,walnut,texture,textures){
  const stairs=new T.Group();
  stairs.name="gallery-return-stairs";
  parent.add(stairs);
  const finish=arcade.group.getObjectByName("arcade-masonry").material.uniforms;
  const stoneMap=texture("limestone-color.webp",true);
  const stoneNormal=texture("limestone-normal.webp");
  const standard=props=>new T.MeshStandardMaterial(props);
  const jambFinish=standard({color:0x34312d,metalness:.41,roughness:.43});
  const lightLens=standard({color:0xdec9aa,emissive:0xffdda6,emissiveIntensity:1.18,roughness:.58});
  const cube=new T.BoxGeometry(1,1,1),{position,normal}=cube.attributes;
  const batches=new Map();
  function box(mat,w,h,d,x,y,z){
    if(x>lowerStairs.right+.1)return;
    if(!batches.has(mat))batches.set(mat,{p:[],n:[],t:[],i:[]});
    const data=batches.get(mat),start=data.p.length/3,stone=mat.map===stoneMap;
    for(let i=0;i<position.count;i++){
      const X=x+w*position.getX(i),Y=y+h*position.getY(i),Z=z+d*position.getZ(i);
      data.p.push(X,Y,Z);
      const u=Math.abs(normal.getX(i))>.5?Z:X,v=Math.abs(normal.getY(i))>.5?Z:Y;
      data.t.push(u/(stone?.86:1.96),v/(stone?.64:1.96));
    }
    data.n.push(...normal.array);
    for(const i of cube.index.array)data.i.push(start+i);
  }
  const signs=[];
  buildLowerStairs(T,stairs,{box,standard,material:(Type,props)=>new Type(props),textures:signs,
    vein:finish.stone.value,surface:finish.relief.value,stoneMap,stoneNormal,
    walnut:walnut.map,walnutNormal:walnut.normalMap,jambFinish,lightLens});
  cube.dispose();
  for(const [mat,data] of batches){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(data.p,3));
    geo.setAttribute("normal",new T.Float32BufferAttribute(data.n,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(data.t,2));
    geo.setIndex(data.i);
    stairs.add(new T.Mesh(geo,mat));
  }
  // The upper foyer signage belongs to a different level. Keep only
  // the reassurance plaque visible from the underground approach.
  for(const sign of [...stairs.children])if(sign.userData.signAction && sign.name!=="lower-up"){
    sign.removeFromParent();sign.geometry.dispose();sign.material.dispose();
  }
  const surfaces=new Set(stairs.children.map(m=>m.material));
  for(const map of signs){
    if(stairs.children.some(m=>m.material.map===map))textures.push(map);
    else map.dispose();
  }
  for(const mat of surfaces){
    if(!mat.isMeshStandardMaterial || mat===jambFinish || mat===lightLens)continue;
    const shade=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+"-through-gallery";
    mat.onBeforeCompile=shader=>{
      shade(shader);
      // Every batch has its origin at the lobby datum. Evaluate the
      // lower-stairs light field, normal and viewing angle in that frame.
      shader.vertexShader=shader.vertexShader.replace("lowerP=(modelMatrix*vec4(position,1.)).xyz;","lowerP=position;");
      shader.uniforms.hallFrame={value:stairs.matrixWorld};
      shader.fragmentShader="uniform mat4 hallFrame;\n"+shader.fragmentShader
        .replace("inverseTransformDirection(normal,viewMatrix)","inverseTransformDirection(normal,viewMatrix*hallFrame)")
        .replace("normalize(cameraPosition-p)","inverseTransformDirection(normalize(vViewPosition),viewMatrix*hallFrame)");
    };
  }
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
  const shadeMap=courtGarden(group,span,texture,daylight);
  plaster.addEventListener("dispose",()=>shadeMap.dispose());
  plaster.onBeforeCompile=shader=>{
    shader.uniforms.wellShade={value:shadeMap};
    shader.uniforms.level=daylight.skyLevel;
    shader.uniforms.outsideLight=daylight.windowRGB;
    shader.uniforms.courtSun=daylight.sunDir;
    shader.uniforms.courtDirect=daylight.sunLevel;
    shader.vertexShader="varying vec3 well;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nwell=(modelMatrix*vec4(position,1.)).xyz;");
    // Sample the same PCF result as the key. Only the west face of the
    // light well sees sun past the parapet. Never project across the roof.
    shader.fragmentShader="uniform sampler2D wellShade;varying vec3 well;uniform float level,courtDirect;uniform vec3 courtSun,outsideLight;\n"+shader.fragmentShader
      .replace("#include <map_fragment>",`#include <map_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(.62,.54,.41),.52);`)
      .replace("#include <lights_fragment_begin>",courtVisibility(T.ShaderChunk.lights_fragment_begin))
      .replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      float along=well.z-(${z.toFixed(3)});
      float joint=abs(fract(along/1.17)-.5);
      float corner=max(0.,${(span/2).toFixed(3)}-abs(along));
      float shade=(.43+.57*smoothstep(.33,1.58,well.y))*(.56+.44*smoothstep(.02,.69,corner));
      float canopy=texture2D(wellShade,vec2(.5+along/${span.toFixed(4)},well.y/5.6)).r;
      float wallDistance=well.x+${(w+wellSection.far).toFixed(4)};
      shade*=mix(1.,.31+.69*canopy,1.-smoothstep(.14,1.3,wallDistance));
      shade*=1.-.40*(1.-smoothstep(0.,.002+fwidth(joint),joint))*min(1.,.007/max(.001,fwidth(joint)));
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 roomPoint=well,sunDir=courtSun;
      ${wellOpening(w,span*.5,z)}
      float key=wellSun*max(0.,dot(n,courtSun))*courtDirect;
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
  glass.onBeforeCompile=shader=>{
    shader.uniforms.wellDay=daylight.skyLevel;
    shader.uniforms.wellSky=daylight.windowRGB;
    shader.fragmentShader="uniform float wellDay;uniform vec3 wellSky;\n"+shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",`#include <emissivemap_fragment>
      totalEmissiveRadiance*=vec3(.026,.038,.060)+wellDay*wellSky*2.8;`);
  };
  function block(m,x,y,z,a,b,c){
    const g=new T.BoxGeometry(a,b,c);
    const {uv,position:p}=g.attributes;
    if(m.map)for(let j=0;j<p.count;j++)uv.setXY(j,(p.getX(j)+p.getZ(j))/1.6,p.getY(j)/1.6);
    const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.receiveShadow=true;group.add(mesh);
  }
  const {top,near,far,end}=wellSection;
  const mid=-(near+far)/2;
  block(plaster,-far-.10,2.84,0,.2,5.80,span);
  for(const side of [-1,1])block(plaster,mid,2.84,side*(span-end)/2,far-near+.08,5.80,end);
  block(glass,mid,top+.065,0,far-near+.16,.13,span);
  block(plaster,mid,-.06,0,far-near+.56,.09,span);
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
}
