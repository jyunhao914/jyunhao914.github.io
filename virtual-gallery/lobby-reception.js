import {buildStereo,stereoFootprint} from "./lobby-stereo.js?v=stereo114";

// All sizes are metres. The same footprints are used to build the furniture,
// its contact with the floor, and the clearance used by the first-person visitor.
export const furnitureObstacles=Object.freeze([
  {x:-3.23,z:-3.848,yaw:0,width:3.36,depth:.70,radius:.07},
  {x:4.99,z:.94,yaw:-Math.PI/2,width:2.52,depth:.57,radius:.044},
  stereoFootprint
]);

export function buildSeating(T,root,{texture,materials,textures,stoneMap,stoneNormal,shell,field,period}){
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
  const upholstery={map:weave,normalMap:weaveRelief,normalScale:new T.Vector2(.55,.55),roughness:.89};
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
  function floorContact(parent,w,d,opacity,scale=1,x=0){
    // Scale the corner radius, falloff and depth bias with the casting object.
    w/=scale;d/=scale;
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
    const sheet=add(parent,new T.PlaneGeometry(extW,extD),mat,x,.005*scale,0);
    sheet.scale.setScalar(scale);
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
  floorContact(seat,3.22,.63,.61);
  slab(seat,deep,0,.002,0,3.01,.073,.46,.057);
  slab(seat,footStone,0,.075,0,3.05,.182,.49,.040);
  slab(seat,diffuser,0,.257,0,3.09,.012,.51,.034,.002);
  slab(seat,walnut,0,.269,0,3.36,.094,.70,.071,.007);
  slab(seat,brass,0,.363,0,3.316,.007,.66,.056,.001);
  const linen=finish({...upholstery,color:0xa79b86});
  // Closed, crowned cushions. Work in a single flat pattern and turn the
  // back pads upright afterwards. Concentrate samples around the rolled
  // hems. Use the same mould at every cut edge so the cover never opens up.
  function cushion(parent,material,x,y,z,width,height,depth,back=false){
    const a=width/2,b=depth/2,c=height/2,r=Math.min(.031,c*.8);
    const g=new T.BoxGeometry(2,2,2,back?52:28,8,16);
    const {position,normal,uv}=g.attributes;
    const seed=11*x+7*z;
    const clamp=T.MathUtils.clamp;
    for(let i=0;i<position.count;i++){
      const u=Math.sin(position.getX(i)*Math.PI/2);
      const v=Math.sin(position.getZ(i)*Math.PI/2);
      const h=Math.sin(position.getY(i)*Math.PI/2);
      const X=a*u,Y=c*h,Z=b*v;
      const cx=clamp(X,r-a,a-r),cy=clamp(Y,r-c,c-r),cz=clamp(Z,r-b,b-r);
      const k=r/Math.hypot(X-cx,Y-cy,Z-cz);
      const fill=Math.max(0,(1-u*u)*(1-v*v));
      // Two hand-pulled points draw the back panel into soft, radial folds.
      const pinch=Math.abs(X)-.247;
      const tuck=back ? .024*Math.exp(-270*(pinch*pinch+1.4*Z*Z)) : 0;
      const crown=((back ? .024 : .013)*Math.sqrt(fill)-tuck)*Math.max(0,h);
      const fold=.0024*Math.sin(47*X+seed+4*v)*Math.cos(19*X-9*v)*v*v
        +.0019*Math.cos(45*Z-3*u+seed)*u*u;
      const loft=back ? .010 : .005;
      const px=cx+(X-cx)*k+u*loft*(1-v*v)*(1-h*h);
      const pz=cz+(Z-cz)*k+v*loft*(1-u*u)*(1-h*h);
      const py=cy+(Y-cy)*k+crown+fold*Math.max(0,h);
      position.setXYZ(i,px,py,pz);
      // Run the weave over the top and down the folded returns.
      const end=Math.abs(normal.getX(i))>.5,side=Math.abs(normal.getZ(i))>.5;
      uv.setXY(i,(end?pz:px)/.245+seed,(side||end?py:pz)/.245+seed*.47);
    }
    g.computeVertexNormals();
    const pad=add(parent,g,material,x,y,z);
    if(back){
      pad.rotation.x=Math.PI/2-.115;
      for(const knot of [-.247,.247]){
        const button=new T.SphereGeometry(.009,12,6);
        button.scale(1,.59,1);
        add(pad,grainUV(button,material),material,knot,c-.001,0);
      }
    }
  }
  for(const x of [-1.094,0,1.094]){
    cushion(seat,linen,x,.414,.018,1.077,.088,.594);
    cushion(seat,linen,x,.597,-.274,1.065,.114,.31,true);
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
        if(flutedPoint.z> -4.39 && flutedPoint.x<0.){
          float inset=smoothstep(-3.575,-3.493,flutedPoint.z);
          reflectedLight.indirectDiffuse*=.53+.47*inset;
        }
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
  floorContact(bench,2.34,.48,.32);
  // A continuous oak apron carries the two seat pads and the end table.
  // The stone feet stop short of the ends and are set back from the visitor.
  for(const x of [-.81,.81]){
    slab(bench,deep,x,.002,0,.234,.032,.376,.025);
    floorContact(bench,.233,.38,.71,.24,x);
    slab(bench,footStone,x,.034,0,.219,.30,.382,.026);
  }
  slab(bench,ash,0,.334,0,2.52,.081,.57,.051);
  for(const x of [-.817,0]){
    cushion(bench,pad,x,.442,.002,.796,.054,.519);
  }
  // The end table is integrated into the existing bench footprint, keeping
  // both the walking clearance and the hanging surface behind it intact.
  slab(bench,deep,.817,.415,0,.709,.017,.452,.021,.002);
  slab(bench,walnut,.817,.432,0,.786,.041,.519,.026,.005);
  slab(bench,brass,.817,.451,0,.796,.003,.529,.027,.001);
  const paper=finish({color:0xe8dfcc,roughness:.96});
  const cover=finish({color:0x17383a,roughness:.76});
  const binding=finish({color:0x925131,roughness:.79});
  const book=(x,z,w,d,h,angle,base,cloth)=>{
    const volume=new T.Group();volume.position.set(x,base,z);volume.rotation.y=angle;
    bench.add(volume);
    block(volume,cloth,0,.001,0,w,.002,d);
    block(volume,paper,0,h/2,0,w-.005,h-.004,d-.006);
    block(volume,cloth,0,h-.001,0,w,.002,d);
    block(volume,cloth,-w/2+.001,h/2,0,.003,h,d);
    block(volume,brass,-w*.41,h+.00019,0,.0009,.0003,d-.003);
    return volume;
  };
  const stack=book(.728,.006,.234,.293,.026,-.031,.473,binding);
  floorContact(stack,.234,.293,.55,.108);
  const top=book(.719,.017,.218,.276,.022,.119,.499,cover);
  const sheet=document.createElement("canvas");sheet.width=512;sheet.height=640;
  const ctx=sheet.getContext("2d");
  ctx.fillStyle="#183638";ctx.fillRect(0,0,512,640);
  ctx.fillStyle="#d4be88";ctx.font='500 35px "Songti TC",serif';
  ctx.fillText("館 藏 選 輯",40,81);
  ctx.fillRect(42,108,412,2);
  ctx.strokeStyle="#bca36d";ctx.lineWidth=1.7;
  for(let i=0;i<25;i++){
    ctx.beginPath();ctx.moveTo(40,393+6*i);ctx.bezierCurveTo(150,383+3*i,122+6*i,188,454,179+9*i);ctx.stroke();
  }
  const face=new T.CanvasTexture(sheet);face.colorSpace=T.SRGBColorSpace;face.anisotropy=4;
  textures.push(face);
  const leaf=add(top,new T.PlaneGeometry(.188,.243),finish({map:face,roughness:.81}),.006,.0226,0);
  leaf.rotation.x=-Math.PI/2;
  // A linen-bound companion volume sits beside the stack.
  const companion=book(1.013,-.035,.162,.218,.018,-.035,.473,linen);
  floorContact(companion,.162,.218,.48,.074);
  block(companion,deep,.027,.01845,-.027,.052,.0008,.106);
  block(companion,brass,.027,.019,-.061,.032,.0005,.002);
  block(companion,brass,.027,.019,-.048,.018,.0005,.002);
  slab(bench,diffuser,0,.328,0,2.35,.006,.412,.027,.001);
  batchJoinery(bench);
  // Concealed cove light continues across the two seating bays at night.
  for(const finish of [linen,ash,deep,footStone,pad,brass]){
    const compile=finish.onBeforeCompile;
    finish.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.receptionFill=coveFill;
      field.solar(shader);
      shader.uniforms.seatRay=period.uniforms.gardenRay;
      shader.vertexShader="varying vec3 seatPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nseatPoint=(modelMatrix*vec4(position,1.)).xyz;");
      shader.fragmentShader="uniform float receptionFill; uniform vec3 seatRay; varying vec3 seatPoint;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",
        `#include <lights_fragment_end>
         vec3 facing=inverseTransformDirection(normal,viewMatrix);
         float lit=sunVisibility(seatPoint,facing,max(0.,dot(facing,seatRay)));
         reflectedLight.directDiffuse*=.28+.72*lit;
         reflectedLight.directSpecular*=lit;
         reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.69,.43)*receptionFill*(.21+.34*max(0.,facing.z));
         ${finish.map===weave?`
           bool rear=seatPoint.x<0.;
           float crease=rear?exp(-14.*abs(seatPoint.z+4.056))*exp(-13.*abs(seatPoint.y-.465)):0.;
           float height=seatPoint.y-(rear ? .37 : .415);
           float gapShade=.41*exp(-max(0.,height)*58.);
           float surround=rear?1.-smoothstep(-4.12,-3.57,seatPoint.z):smoothstep(4.73,5.26,seatPoint.x);
           float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
           if(rear && height>.11){
             vec2 dart=vec2(abs(mod(seatPoint.x+3.777,1.094)-.547)-.247,seatPoint.y-.603);
             float radius=length(dart);
             // Broad tension in the fill and four short tucks beside each knot.
             float pleat=min(abs(dart.x+.52*dart.y),abs(dart.x-.84*dart.y));
             float tie=.28*exp(-radius*24.)+.44*exp(-abs(radius-.009)*270.)+.46*exp(-pleat*250.-radius*43.);
             crease+=tie*mix(.39,1.,smoothstep(.005,.009,radius));
           }
           // A shallow shadow in the stitched return and the pad joints.
           float across=seatPoint.x<0.?seatPoint.x+3.23:seatPoint.z-.94;
           float pitch=seatPoint.x<0.?1.094:.817;
           float seam=pitch*abs(fract(across/pitch)-.5);
           crease=max(crease,.53*exp(-max(0.,seam-.007)*51.));
           // A narrow stitched channel circles the boxing. Fade the thread
           // when its width falls below a screen pixel.
           float band=height-(rear ? .044 : .027);
           if(rear && height>.11)band=(seatPoint.z+4.122)*.9934+(seatPoint.y-.597)*.11475;
           float aa=max(.0001,fwidth(band));
           float thread=(1.-smoothstep(.0014,.0022+aa,abs(band)))*min(1.,.003/aa);
           float rim=exp(-abs(band)*145.)-.68*thread;
           float key=max(0.,dot(facing,vec3(.42,.68,.60)));
           reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.99,.89,.74)*(.08+.65*key+.26*edge);
           float shade=(1.-.77*min(1.,crease))*(1.-gapShade)*(1.-.34*surround)*(1.-.62*rim);
           reflectedLight.indirectDiffuse*=shade;
           reflectedLight.directDiffuse*=shade;`:""}
         ${finish===brass?`
           if(seatPoint.x<0. && seatPoint.y<.38){
             float lip=smoothstep(-3.571,-3.518,seatPoint.z);
             reflectedLight.indirectDiffuse*=.27+.73*lip;
             reflectedLight.directDiffuse*=.28+.72*lip;
           }`:""}
         ${finish===footStone?`
           float shade=.24+.76*smoothstep(.0,.16,seatPoint.y);
           reflectedLight.directDiffuse*=shade;
           reflectedLight.indirectDiffuse*=shade;
           float lip=seatPoint.x>0. ? .33:.256;
           float under=exp(-19.*abs(seatPoint.y-lip));
           reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.63,.31)*under*(.76+.84*receptionFill);`:""}`);
    };
    finish.customProgramCacheKey=()=>finish.uuid+"-cove";
  }
  const stereo=buildStereo(T,{group,add,block,slab,finish,floorContact,batchJoinery,stone:footStone,walnutMap,brass,deep});
  return {stereo,adjustSeating(night){coveFill.value=night;}};
}
