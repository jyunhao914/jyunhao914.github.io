import {buildStereo,stereoFootprint} from "./lobby-stereo.js?v=stereo114";

// All sizes are metres. The same footprints are used to build the furniture,
// its contact with the floor, and the clearance used by the first-person visitor.
export const furnitureObstacles=Object.freeze([
  {x:-3.23,z:-3.848,yaw:0,width:3.36,depth:.70,radius:.07},
  {x:4.99,z:.94,yaw:-Math.PI/2,width:2.52,depth:.57,radius:.044},
  stereoFootprint
]);

export function buildSeating(T,root,{texture,materials,stoneMap,stoneNormal,shell}){
  function finish(settings){
    const m=new T.MeshStandardMaterial(settings);materials.push(m);return m;
  }
  const walnutMap=texture("mount/walnut-color.webp"),ashMap=texture("mount/ash-color.webp");
  const walnut=finish({color:0x6b503d,map:walnutMap,roughness:.52});
  const ash=finish({color:0xa48b6b,map:ashMap,roughness:.55});
  const footStone=finish({color:0x928879,map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.12,.12),roughness:.66});
  const deep=finish({color:0x373a34,roughness:.61});
  const brass=finish({color:0x998569,metalness:.36,roughness:.39});
  const diffuser=finish({color:0xe2cd9e,emissive:0xf1cf91,emissiveIntensity:.70,roughness:.58});
  const weave=texture("mount/linen-color.webp"),weaveRelief=texture("mount/linen-normal.webp",false);
  const upholstery={map:weave,normalMap:weaveRelief,normalScale:new T.Vector2(.32,.32),roughness:.91};
  const pad=finish({...upholstery,color:0x686d60});
  function group(name,shape){
    const item=new T.Group();item.name=name;item.position.set(shape.x,0,shape.z);item.rotation.y=shape.yaw;root.add(item);return item;
  }
  function add(parent,g,m,x,y,z){
    const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  // The veneer is laid in metres, including the returns, so it follows the
  // furniture when the bench is turned.
  function grainUV(g,m){
    if(!m.map)return g;
    const pos=g.getAttribute("position"),norm=g.getAttribute("normal"),uv=g.getAttribute("uv");
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const along=Math.abs(norm.getX(i))>.77 ? z : x;
      const across=Math.abs(norm.getY(i))>.62?z:y;
      if(m.map===weave)uv.setXY(i,along/.56,across/.56);
      else if(m.map===stoneMap)uv.setXY(i,along/.83,across/.83);
      else uv.setXY(i,(along+.42)/1.84,across/.42);
    }
    return g;
  }
  function block(parent,m,x,y,z,w,h,d){return add(parent,grainUV(new T.BoxGeometry(w,h,d),m),m,x,y,z);}
  function slab(parent,m,x,bottom,z,w,h,d,r,bevel=.004){
    const a=w/2,b=d/2,shape=new T.Shape();
    r=Math.min(r,a-.002,b-.002);
    shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
    shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);shape.lineTo(-a+r,b);
    shape.quadraticCurveTo(-a,b,-a,b-r);shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
    const geom=new T.ExtrudeGeometry(shape,{depth:h-2*bevel,curveSegments:5,bevelEnabled:true,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1});
    geom.rotateX(-Math.PI/2);return add(parent,grainUV(geom,m),m,x,bottom+bevel,z);
  }
  function floorContact(parent,w,d,opacity){
    const extW=w+.91,extD=d+.91;
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
      uniforms:{outer:{value:new T.Vector2(extW,extD)},halfSize:{value:new T.Vector2(w/2-.045,d/2-.045)},strength:{value:opacity}},
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 vUv;uniform vec2 outer,halfSize;uniform float strength;
        void main(){vec2 q=abs((vUv-.5)*outer)-halfSize;
          float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-.045;
          float alpha=strength*exp(-max(0.,sd)*12.)*(1.-smoothstep(.27,.43,sd));
          gl_FragColor=vec4(.004,.003,.002,alpha);
          #include <colorspace_fragment>
        }`
    });materials.push(mat);
    const sheet=add(parent,new T.PlaneGeometry(extW,extD),mat,0,.005,0);
    sheet.rotation.x=-Math.PI/2;sheet.raycast=()=>{};sheet.renderOrder=2;
  }
  // Batch each piece of furniture by finish to keep draw calls low.
  function batchJoinery(parent){
    parent.updateWorldMatrix(true,true);
    const inverse=parent.matrixWorld.clone().invert(),batches=new Map(),original=[];
    parent.traverse(o=>{
      if(!o.isMesh || o.material.transparent)return;
      const g=o.geometry;g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
      if(!batches.has(o.material))batches.set(o.material,{position:[],normal:[],uv:[],indices:[]});
      const b=batches.get(o.material),offset=b.position.length/3;
      for(const key of ["position","normal","uv"])b[key].push(...g.getAttribute(key).array);
      if(g.index)for(const i of g.index.array)b.indices.push(i+offset);
      else for(let i=0;i<g.attributes.position.count;i++)b.indices.push(i+offset);
      original.push(o);
    });
    for(const o of original){o.removeFromParent();o.geometry.dispose();}
    for(const [m,b] of batches){
      const geo=new T.BufferGeometry();
      for(const [key,stride] of [["position",3],["normal",3],["uv",2]])geo.setAttribute(key,new T.Float32BufferAttribute(b[key],stride));
      geo.setIndex(b.indices);geo.computeBoundingSphere();add(parent,geo,m,0,0,0);
    }
  }
  // A low reading bench occupies the old rear bay. The plinth is recessed
  // on every side and carries its own shielded light along the underside.
  const seat=group("atrium-window-seat",furnitureObstacles[0]);
  floorContact(seat,3.22,.63,.44);
  slab(seat,deep,0,.01,0,3.01,.065,.46,.057);
  slab(seat,footStone,0,.075,0,3.05,.182,.49,.040);
  slab(seat,diffuser,0,.257,0,3.09,.012,.51,.034,.002);
  slab(seat,walnut,0,.269,0,3.36,.094,.70,.071,.007);
  slab(seat,brass,0,.363,0,3.316,.007,.66,.056,.001);
  const welt=finish({color:0x514739,roughness:.81});
  const linen=finish({...upholstery,color:0x9c9380});
  // Bevelling expands an extrusion on both sides. Leave a narrow seam and
  // run the upholstery piping against the finished edge of each cushion.
  for(const x of [-1.094,0,1.094]){
    slab(seat,linen,x,.37,.018,1.041,.088,.567,.042,.020);
    block(seat,welt,x,.411,.322,.956,.003,.003);
    const rest=slab(seat,linen,x,.447,-.273,1.053,.313,.094,.029,.015);
    rest.rotation.x=-.115;
  }
  batchJoinery(seat);
  const flutes=group("atrium-walnut-screen",{x:-3.3,z:-4.527,yaw:0});
  const honey=finish({color:0x745b48,map:walnutMap,roughness:.52});
  const screen=finish({color:0x321f18,roughness:.84});
  block(flutes,screen,0,1.51,0,4.78,2.99,.028);
  const count=55,pitch=4.73/count;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*pitch;
    const fin=block(flutes,Math.sin(i*23.1)>.77?walnut:honey,x,1.495,.055,pitch*.68,2.86,.088);
    const uv=fin.geometry.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getY(j)*.186+i*.156,uv.getX(j)*3.7);
  }
  block(flutes,brass,0,2.978,.116,4.77,.062,.28);
  block(flutes,diffuser,0,2.943,.142,4.69,.015,.025);
  block(flutes,deep,0,.065,.069,4.77,.13,.127);
  batchJoinery(flutes);
  const coveFill={value:0};
  // The wall washer falls away down the depth of each timber return.
  for(const m of [honey,walnut]){
    m.onBeforeCompile=shader=>{
      shell.install(shader,shell.flutes);
      shader.uniforms.receptionNight=coveFill;
      shader.fragmentShader="uniform float receptionNight;\n"+shader.fragmentShader;
      shader.vertexShader="varying vec3 flutedPoint;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nflutedPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
      shader.fragmentShader="varying vec3 flutedPoint;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 localNormal=inverseTransformDirection(normal,viewMatrix);
        float hemi=clamp(.42+.52*localNormal.z+.23*localNormal.x,0.,1.);
        float wash=exp(-abs(2.96-flutedPoint.y)*1.64);
        float reveal=smoothstep(-4.511,-4.429,flutedPoint.z);
        float seatShade=1.-.64*(1.-smoothstep(.59,.95,flutedPoint.y))*(1.-smoothstep(1.5,1.86,abs(flutedPoint.x+3.23)));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.78,.57)*hemi*(.33+wash*4.15);
        if(flutedPoint.z< -4.39){
          vec4 room=shellExposure(flutedPoint);
          float fade=mix(seatShade,.12+.88*room.r*room.r,room.a)*(.27+.73*reveal);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.88,.95,1.)*(room.g*3.6+room.b)*(.9-.8*receptionNight);
          reflectedLight.indirectDiffuse*=fade;
          reflectedLight.directDiffuse*=fade;
        }
      `);
    };
    m.customProgramCacheKey=()=>"fluted-walnut";
  }
  const bench=group("museum-lobby-bench",furnitureObstacles[1]);
  floorContact(bench,2.34,.48,.24);
  // A continuous oak apron carries three independent upholstered seat pads.
  // The stone feet stop short of the ends and are set back from the visitor.
  for(const x of [-.81,.81]){
    slab(bench,deep,x,.008,0,.234,.026,.376,.025);
    slab(bench,footStone,x,.034,0,.219,.30,.382,.026);
  }
  slab(bench,ash,0,.334,0,2.52,.081,.57,.051);
  for(const x of [-.817,0,.817])slab(bench,pad,x,.416,.002,.782,.053,.503,.048,.012);
  for(const x of [-.817,0,.817])block(bench,welt,x,.437,.266,.686,.003,.003);
  slab(bench,diffuser,0,.328,0,2.35,.006,.412,.027,.001);
  batchJoinery(bench);
  // Concealed cove light continues across the two seating bays at night.
  for(const finish of [linen,ash,deep,footStone,pad,brass]){
    const compile=finish.onBeforeCompile;
    finish.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.receptionFill=coveFill;
      shader.vertexShader="varying vec3 seatPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nseatPoint=(modelMatrix*vec4(position,1.)).xyz;");
      shader.fragmentShader="uniform float receptionFill; varying vec3 seatPoint;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",
        `#include <lights_fragment_end>
         vec3 facing=inverseTransformDirection(normal,viewMatrix);
         reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.69,.43)*receptionFill*(.21+.34*max(0.,facing.z));
         ${finish.map===weave?`
           float crease=exp(-18.*abs(seatPoint.z+4.056))*exp(-12.*abs(seatPoint.y-.45));
           float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
           reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.99,.83,.68)*(.19+.43*max(0.,facing.y)+.18*edge);
           reflectedLight.indirectDiffuse*=1.-.72*crease;
           reflectedLight.directDiffuse*=1.-.69*crease;`:""}
         ${finish===footStone?`
           float shade=.36+.64*smoothstep(.0,.16,seatPoint.y);
           reflectedLight.directDiffuse*=shade;
           reflectedLight.indirectDiffuse*=shade;
           float lip=seatPoint.x>0. ? .33:.256;
           float under=exp(-14.*abs(seatPoint.y-lip));
           reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.63,.31)*under*1.6;`:""}`);
    };
    finish.customProgramCacheKey=()=>finish.uuid+"-cove";
  }
  const stereo=buildStereo(T,{group,add,block,slab,finish,floorContact,batchJoinery,stone:footStone,walnutMap,brass,deep});
  return {stereo,adjustSeating(night){coveFill.value=night;}};
}
