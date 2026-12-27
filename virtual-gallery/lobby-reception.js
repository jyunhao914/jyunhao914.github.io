import {seatCushion,seatPiping} from "./seat-cushion.js?v=sight151";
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
  const scan=part=>texture("mount/veneer/walnut_veneer_"+part+".webp",part==="Diffuse");
  const sawn={map:scan("Diffuse"),normalMap:scan("nor_gl"),roughnessMap:scan("Rough"),
    normalScale:new T.Vector2(.52,.52),roughness:.93};
  sawn.map.anisotropy=sawn.normalMap.anisotropy=sawn.roughnessMap.anisotropy=4;
  const walnut=finish({...sawn,color:0xbdbac0});
  walnut.name="reading-room-walnut";
  const ash=finish({color:0xf7e5cf,map:ashMap,roughness:.58});
  ash.name="reading-room-ash";
  const footStone=finish({color:0x928879,map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.12,.12),roughness:.66});
  const deep=finish({color:0x373a34,roughness:.61});
  const brass=finish({color:0x998569,metalness:.36,roughness:.39});
  brass.name="reading-room-brass";
  const diffuser=finish({color:0xe2cd9e,emissive:0xf1cf91,emissiveIntensity:.70,roughness:.58});
  const weave=texture("mount/linen-color.webp"),weaveRelief=texture("mount/linen-normal.webp",false);
  weave.anisotropy=weaveRelief.anisotropy=4;
  const upholstery={map:weave,normalMap:weaveRelief,normalScale:new T.Vector2(.54,.54),roughness:.93};
  const pad=finish({...upholstery,color:0x858d74});
  pad.name="reading-room-wool";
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
      if(m.map===sawn.map){
        // The long grain follows the seat rail, including the rounded
        // upper lip. Keep a different cut of the board on the return.
        const side=Math.abs(norm.getX(i))>.77;
        uv.setXY(i,(side?z:y-z)/.89+.271,(side?y:x)/1.23+.071);
      }else if(m.map===weave)uv.setXY(i,along/.21,across/.21);
      else if(m.map===ashMap){
        const end=Math.abs(norm.getX(i))>.77;
        uv.setXY(i,(end?z:x)/1.72+.39,(end?y:y-z)/.29);
      }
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
    sheet.name="furniture-contact";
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
  // A low reading bench carries a shielded light along the underside.
  const seat=group("atrium-window-seat",furnitureObstacles[0]);
  floorContact(seat,3.22,.63,.61);
  // A floating timber engawa. Two inset
  // limestone trestles carry a recessed stretcher and shadow line.
  for(const x of [-1.04,1.04]){
    slab(seat,deep,x,.002,0,.182,.026,.464,.010);
    slab(seat,footStone,x,.028,0,.20,.222,.49,.010);
    floorContact(seat,.205,.49,.69,.24,x);
  }
  slab(seat,deep,0,.201,-.045,2.99,.048,.233,.012);
  slab(seat,ash,0,.250,0,3.09,.010,.522,.011,.001);
  slab(seat,diffuser,0,.253,.278,3.062,.016,.022,.003,.001);
  slab(seat,brass,0,.239,.295,3.077,.030,.009,.003,.001);
  slab(seat,ash,0,.269,0,3.36,.094,.70,.021,.005);
  for(const x of [-1.04,1.04])block(seat,walnut,x,.316,.3505,.036,.031,.003);
  slab(seat,brass,0,.363,0,3.316,.007,.66,.056,.001);
  const linen=finish({...upholstery,color:0xaaa189});
  linen.name="window-seat-linen";
  // A back pad cannot stand up by itself. Tilt the continuous walnut
  // rail with the pads, resting it on the metal deck inside the footprint.
  const rake=Math.PI/2-.115,backZ=-.25,backY=.597;
  const support=new T.Group();
  support.position.set(0,backY,backZ);support.rotation.x=rake;seat.add(support);
  slab(support,walnut,0,-.078,.036,3.301,.019,.364,.016,.003);
  slab(support,brass,0,-.059,.036,3.267,.002,.361,.012,.0008);
  // The recessed apron below the rail carries a narrow brass reveal.
  slab(seat,deep,0,.260,.003,3.28,.009,.652,.051,.001);
  slab(seat,brass,0,.263,.003,3.285,.004,.658,.051,.001);
  // Deform the actual fill, leaving the pinned seam and base untouched.
  // Slack shortens near the tucked corners. Using unrotated coordinates
  // keeps the peaks in the same place in reflections and sun shadows.
  function dress(g,width,height,depth,x,back){
    const p=g.attributes.position,uv=g.attributes.uv;
    const phase=x*7.16+(back?1.2:0),wide=width/2,deep=depth/2;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getZ(i),h=p.getY(i),u=a/wide,v=b/deep;
      const free=T.MathUtils.smoothstep(h,0,height*.415);
      const end=Math.max(.0,wide-Math.abs(a)),side=Math.max(.0,deep-Math.abs(b));
      // Cloth gathered towards the piping, alternating between ends.
      const edge=Math.exp(-11*end)+.71*Math.exp(-15*side);
      const fold=.0038*edge*Math.cos(41*a+phase+7*v)*Math.sin(36*b-5*u+phase);
      const weight=back ? .0038 : .0093;
      const dip=weight*Math.exp(-3.8*((u-.12*Math.sin(phase))**2+v*v));
      const roll=.0035*Math.sin(9*a-2*b+phase)*Math.cos(14*b+phase)*Math.max(0,1-u*u);
      const pin=back?T.MathUtils.smoothstep(Math.hypot(Math.abs(a)-.247,b),.013,.048):1;
      p.setY(i,h+free*pin*(fold+roll-dip));
      uv.setXY(i,uv.getX(i)*.71,uv.getY(i)*.71);
    }
    g.computeVertexNormals();
  }
  function cushion(parent,material,x,y,z,width,height,depth,back=false){
    const g=seatCushion(T,x,z,width,height,depth,back),c=height*.5;
    dress(g,width,height,depth,x,back);
    const pad=add(parent,g,material,x,y,z);
    const piping=seatPiping(T,g);
    // Lay the cord on the bias so its yarn winds around the welt.
    const uv=piping.attributes.uv;
    for(let j=0;j<uv.count;j++){
      const s=uv.getX(j),t=uv.getY(j);
      uv.setXY(j,.66*s-.56*t,.56*s+.66*t);
    }
    add(pad,piping,material,0,0,0);
    if(back){
      pad.rotation.x=rake;
      for(const knot of [-.247,.247]){
        const button=new T.SphereGeometry(.009,12,6);
        button.scale(1,.59,1);
        add(pad,grainUV(button,material),material,knot,c-.001,0);
      }
    }
  }
  for(const x of [-1.094,0,1.094]){
    cushion(seat,linen,x,.414,.018,1.077,.088,.594);
    cushion(seat,linen,x,backY,backZ,1.065,.114,.31,true);
  }
  batchJoinery(seat);
  const flutes=group("atrium-walnut-screen",{x:-3.3,z:-4.527,yaw:0});
  const honey=finish({...sawn,color:0xfff9f4});
  const heart=finish({...sawn,color:0xf9e9d8});
  // Three bays share the old rail and its clear hanging plane. Recess
  // the quiet lime panel behind the work and flank it with backlit
  // paper screens. The fine paired muntins stand proud of the paper.
  const coveFill={value:0};
  const screen=finish({color:0xe2d7bd,map:weave,roughness:.95});
  const plaster=finish({color:0xcfc3aa,map:stoneMap,roughness:.92});
  const half=2.365,alcove=1.294,span=half-alcove;
  block(flutes,plaster,0,1.51,.057,alcove*2,2.99,.047);
  for(const side of [-1,1]){
    const x=side*(half+alcove)/2;
    block(flutes,screen,x,1.51,.014,span,2.99,.028);
    for(const y of [.31,.86,1.41,1.96,2.51,2.59])
      block(flutes,ash,x,y,.042,span,.018,.028);
  }
  screen.onBeforeCompile=shader=>{
    shader.uniforms.receptionNight=coveFill;
    shader.vertexShader="varying vec2 paperPos;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\npaperPos=position.xy;");
    shader.fragmentShader="uniform float receptionNight;varying vec2 paperPos;\n"+shader.fragmentShader
      .replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        float across=abs(paperPos.x)-${alcove};
        float border=min(across,${span}-across);
        float reveal=min(border,min(paperPos.y-.13,2.94-paperPos.y));
        float wick=.31+.69*smoothstep(.0,.175,reveal);
        float shade=exp(-abs(paperPos.y-2.49)*1.75);
        vec3 light=vec3(1.,.855,.66)*(1.40+.45*shade+.21*receptionNight);
        reflectedLight.indirectDiffuse=diffuseColor.rgb*wick*light;
        reflectedLight.directDiffuse*=.25*wick;
      `);
  };
  const sticks=[];
  for(const side of [-1,1]){
    // A stopped pair beside each of the heavier structural mullions.
    for(let i=0;i<=6;i++){
      const x=alcove+span*i/6;
      sticks.push([side*x,(i===0||i===6) ? .026 : .014]);
      if(i===0||i===5)sticks.push([side*(x+.047),.009]);
      if(i===6||i===1)sticks.push([side*(x-.047),.009]);
    }
  }
  // Mill the vertical edges to a 3.5 mm radius. Unroll each stick in
  // metres so the same streaks turn the corner with the wood. Keep caps
  // flat, with independent normals, under the cove and at the skirting.
  function upright(i){
    const [location,w]=sticks[i],d=w>.02?.044:.022,r=.0035,h=1.43;
    const rounding=10,circumference=4*rounding;
    const pos=[],norm=[],uv=[],idx=[];
    let length=0;
    const phase=(i*.1673)%1,origin=(i*.3827)%1;
    for(let j=0;j<=circumference;j++){
      const corner=Math.floor((j%circumference)/rounding),theta=(corner+j%rounding/(rounding-1))*Math.PI*.5;
      const nx=Math.cos(theta),nz=Math.sin(theta);
      const x=(corner===0||corner===3?w-r:r-w)+nx*r;
      const z=(corner<2?d-r:r-d)+nz*r;
      if(j)length+=Math.hypot(x-pos[pos.length-3],z-pos[pos.length-1]);
      for(const y of [-h,h]){
        pos.push(x,y,z);norm.push(nx,0,nz);uv.push(phase+length/.835,origin+y/1.38);
      }
      if(j<circumference){const k=2*j;idx.push(k,k+1,k+2,k+1,k+3,k+2);}
    }
    for(const sign of [-1,1]){
      const start=pos.length/3;
      for(let j=0;j<circumference;j++){
        const x=pos[j*6],z=pos[j*6+2];
        pos.push(x,sign*h,z);norm.push(0,sign,0);uv.push(x/.83,z/.83);
        if(j>1)idx.push(start,start+j-(sign<0?1:0),start+j-(sign>0?1:0));
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("normal",new T.Float32BufferAttribute(norm,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
    add(flutes,g,Math.sin(i*23.1)>.77?heart:honey,location,1.495,.099-d);
  }
  for(let i=0;i<sticks.length;i++)upright(i);
  block(flutes,ash,0,2.978,.116,4.77,.062,.28);
  block(flutes,diffuser,0,2.943,.142,4.69,.015,.025);
  block(flutes,deep,0,.065,.069,4.77,.13,.127);
  batchJoinery(flutes);
  // The wall washer falls away down the depth of each timber return.
  for(const m of [honey,heart]){
    m.onBeforeCompile=shader=>{
      shell.install(shader,shell.flutes);
      shader.uniforms.receptionNight=coveFill;
      shader.fragmentShader="uniform float receptionNight;\n"+shader.fragmentShader;
      shader.vertexShader="varying vec3 flutedPoint;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nflutedPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
      shader.fragmentShader="varying vec3 flutedPoint;\n"+shader.fragmentShader
        .replace("#include <map_fragment>",`
          #include <map_fragment>
          // Heartwood and pale sapwood vary by stick. Keep the tint
          // continuous around each rounded edge and both returns.
          float stave=floor((flutedPoint.x+3.3)*7.47+.5);
          float cutTone=fract(stave*(.713+stave*.0347)+.453);
          float fibre=dot(diffuseColor.rgb,vec3(.26,.65,.09));
          vec3 sawn=mix(vec3(1.4,1.,.69),vec3(1.26,1.,.78),cutTone);
          diffuseColor.rgb=mix(diffuseColor.rgb,sawn*fibre,.81)*(1.26+.42*cutTone);
        `).replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 localNormal=inverseTransformDirection(normal,viewMatrix);
        float hemi=clamp(.42+.52*localNormal.z+.23*localNormal.x,0.,1.);
        float drop=max(.008,2.936-flutedPoint.y);
        float wash=exp(-drop*2.18);
        float along=min(flutedPoint.x+5.645,-.955-flutedPoint.x);
        // Integrate visibility of the finite light strip at each end.
        wash*=.5+.5*along*inversesqrt(along*along+.0036+drop*drop*.42);
        float well=smoothstep(-4.511,-4.429,flutedPoint.z);
        float lip=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),4.);
        vec3 oil=vec3(1.,.84,.63)*(.057+.34*wash)*well;
        reflectedLight.indirectSpecular+=oil*lip*(.3+.7*max(0.,localNormal.z));
        float reveal=well*(.62+.38*max(0.,localNormal.z));
        float seatShade=1.-.64*(1.-smoothstep(.59,.95,flutedPoint.y))*(1.-smoothstep(1.5,1.86,abs(flutedPoint.x+3.23)));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.78,.57)*hemi*(.43+wash*4.73);
        if(flutedPoint.z> -4.39 && flutedPoint.x<0.){
          float inset=smoothstep(-3.575,-3.493,flutedPoint.z);
          reflectedLight.indirectDiffuse*=.53+.47*inset;
        }
        if(flutedPoint.z< -4.39){
          vec4 room=shellExposure(flutedPoint);
          float fade=mix(seatShade,.27+.73*room.r*room.r,room.a)*(.54+.46*reveal);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.88,.95,1.)*(room.g*3.6+room.b)*(.9-.8*receptionNight);
          reflectedLight.indirectDiffuse*=fade;
          reflectedLight.directDiffuse*=fade;
          reflectedLight.directSpecular*=fade;
          reflectedLight.indirectSpecular*=fade;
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
    slab(bench,footStone,x,.040,0,.219,.278,.382,.026);
    slab(bench,deep,x,.318,0,.214,.006,.377,.024,.001);
    slab(bench,brass,x,.034,0,.224,.006,.387,.027,.0008);
  }
  slab(bench,ash,0,.334,0,2.52,.081,.57,.051);
  slab(bench,deep,0,.328,0,2.467,.006,.541,.046,.001);
  slab(bench,brass,0,.324,0,2.46,.004,.536,.046,.001);
  for(const x of [-.817,0]){
    cushion(bench,pad,x,.442,.002,.796,.054,.519);
  }
  // The end table is integrated into the existing bench footprint, keeping
  // both the walking clearance and the hanging surface behind it intact.
  slab(bench,deep,.817,.415,0,.709,.017,.452,.021,.002);
  slab(bench,walnut,.817,.432,0,.786,.041,.519,.026,.005);
  slab(bench,brass,.817,.451,0,.796,.003,.529,.027,.001);
  // Layer the paper sections between cloth boards. A rounded back projects
  // beyond the trimmed block, with a pressed hinge and a fine foil rule.
  const paper=finish({color:0xe1d5bd,roughness:.96});
  paper.name="reading-room-paper";
  const cover=finish({...upholstery,color:0x183b3c});
  const binding=finish({...upholstery,color:0x8c5039});
  const book=(x,z,w,d,h,angle,base,cloth)=>{
    const volume=new T.Group();volume.position.set(x,base,z);volume.rotation.y=angle;
    bench.add(volume);
    for(const y of [0,h-.0023])slab(volume,cloth,0,y,0,w,.0023,d,.003,.00052);
    block(volume,paper,.001,h/2,0,w-.008,h-.0046,d-.006);
    const spine=new T.CylinderGeometry(1,1,d,16);
    spine.rotateX(Math.PI/2);spine.scale(.0042,h/2,1);
    add(volume,grainUV(spine,cloth),cloth,-w/2+.002,h/2,0);
    block(volume,deep,-w/2+.011,h+.00013,0,.0012,.00026,d-.003);
    block(volume,brass,-w/2+.015,h+.00017,0,.0006,.0003,d-.003);
    floorContact(volume,w,d,.58,.084);
    return volume;
  };
  book(.728,.006,.234,.293,.026,-.031,.473,binding);
  const top=book(.719,.017,.218,.276,.022,.119,.499,cover);
  // Two ribbon ends emerge from between leaves and bend over the fore edge.
  function ribbon(parent,cloth,x,y,z){
    const path=new T.QuadraticBezierCurve3(new T.Vector3(x,y,z-.006),
      new T.Vector3(x+.001,y+.002,z+.017),new T.Vector3(x+.005,y-.008,z+.023));
    const strip=new T.PlaneGeometry(.006,1,1,10),pos=strip.attributes.position;
    path.getPoints(10).forEach(({x,y,z},i)=>{
      pos.setXYZ(2*i,x-.003,y,z);pos.setXYZ(2*i+1,x+.003,y,z-.001);
    });
    strip.computeVertexNormals();
    add(parent,grainUV(strip,cloth),cloth,0,0,0);
  }
  ribbon(top,binding,.054,.009,.138);
  const companion=book(1.013,-.035,.162,.218,.018,-.035,.473,linen);
  ribbon(companion,cover,.027,.009,.109);
  // Print both covers on a single sheet for a single joinery batch.
  const sheet=document.createElement("canvas");sheet.width=1024;sheet.height=640;
  const ctx=sheet.getContext("2d");
  ctx.fillStyle="#173838";ctx.fillRect(0,0,512,640);
  ctx.fillStyle="#d5bd8a";ctx.font='500 36px "Songti TC",serif';
  ctx.fillText("館 藏 選 輯",43,79);
  ctx.font='15px Georgia,serif';ctx.fillText("S E L E C T E D    W O R K S",46,113);
  ctx.fillRect(46,137,413,2);
  ctx.fillStyle="#e0bc86";ctx.beginPath();ctx.arc(336,294,62,0,Math.PI*2);ctx.fill();
  for(let i=0;i<7;i++){
    ctx.fillStyle=["#abc3b5","#84aca2","#668b84","#396869","#245353","#13373c","#0c2c30"][i];
    ctx.beginPath();ctx.moveTo(0,316+i*38);
    for(let x=0;x<=512;x++)ctx.lineTo(x,314+i*38+Math.sin(.012*x+.84*i)*47+
      16*Math.sin(.028*x+4.5*i)+6*Math.sin(.068*x+3*i)+1.8*Math.sin(.27*x));
    ctx.lineTo(512,640);ctx.lineTo(0,640);ctx.fill();
  }
  ctx.fillStyle="#972e20";ctx.fillRect(566,472,69,69);
  ctx.fillStyle="#f0dbad";ctx.font='36px serif';ctx.fillText("印",583,517);
  ctx.fillStyle="#273c3c";ctx.font='500 69px "Songti TC",serif';
  Array.from("展覽手記").forEach((c,i)=>ctx.fillText(c,819,122+i*78));
  ctx.fillRect(800,61,3,465);
  const face=new T.CanvasTexture(sheet);face.colorSpace=T.SRGBColorSpace;face.anisotropy=4;
  textures.push(face);
  const print=finish({map:face,alphaTest:.48,normalMap:weaveRelief,normalScale:new T.Vector2(.31,.31),roughness:.77});
  print.name="reading-room-letterpress";
  function jacket(parent,w,d,x,y,offset){
    const geo=new T.PlaneGeometry(w,d),uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,offset+.001+uv.getX(i)*.498);
    add(parent,geo,print,x,y,0).rotation.x=-Math.PI/2;
  }
  jacket(top,.191,.264,.009,.02252,0);
  jacket(companion,.134,.192,.009,.01852,.5);
  // Recess the source behind a continuous lip, clear of both stone feet.
  slab(bench,diffuser,0,.314,.22,2.316,.010,.024,.004,.001);
  slab(bench,brass,0,.298,.24,2.34,.026,.012,.004,.002);
  batchJoinery(bench);
  // Concealed cove light continues across the two seating bays at night.
  for(const finish of [linen,ash,deep,footStone,pad,brass,paper,cover,binding,print,walnut]){
    const compile=finish.onBeforeCompile;
    finish.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.receptionFill=coveFill;
      field.solar(shader);
      shader.uniforms.seatSun=period.uniforms.gardenSun;
      shader.uniforms.seatPower=period.uniforms.gardenSunPower;
      shader.uniforms.seatRay=period.uniforms.gardenRay;
      shader.vertexShader="varying vec3 seatPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nseatPoint=(modelMatrix*vec4(position,1.)).xyz;");
      if(finish===print){
        shader.uniforms.bookCloth={value:weave};
        shader.fragmentShader="uniform sampler2D bookCloth;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
          #include <map_fragment>
          vec3 linen=texture2D(bookCloth,vMapUv*vec2(1.78,1.22)).rgb;
          float ink=1.-smoothstep(.11,.61,diffuseColor.r);
          diffuseColor.rgb*=mix(vec3(1.),(.4+.84*linen),.32+.6*ink);`);
      }
      if(finish===linen||finish===pad){
        // Blend the regular warp with a second, more loosely spaced
        // weft. Both use mipmapped samples, even at grazing angles.
        shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
          vec3 warp=texture2D(map,vMapUv).rgb;
          vec3 slub=texture2D(map,mat2(1.381,.073,-.11,.741)*vMapUv).rgb;
          vec3 homespun=mix(warp,slub,.28);
          diffuseColor.rgb*=clamp((homespun-.725)*1.60+.725,.26,1.09);`);
      }
      shader.fragmentShader="uniform float receptionFill; uniform vec3 seatRay,seatSun; uniform float seatPower; varying vec3 seatPoint;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",
        `#include <lights_fragment_end>
         vec3 facing=inverseTransformDirection(normal,viewMatrix);
         float lit=sunVisibility(seatPoint,facing,max(0.,dot(facing,seatRay)));
         reflectedLight.directDiffuse*=.28+.72*lit;
         reflectedLight.directSpecular*=lit;
         reflectedLight.indirectDiffuse+=diffuseColor.rgb*seatSun*seatPower*8.23*atriumBounce(seatPoint,facing);
         reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.69,.43)*receptionFill*(.21+.34*max(0.,facing.z));
         ${[cover,binding,paper,print,walnut].includes(finish)?`
           // Local downlight catches the covers and the table, including at night.
           float reading=max(0.,dot(facing,vec3(-.42,.87,-.24)));
           reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.87,.71)*reading*(.41+.69*receptionFill);
           ${finish===paper?`
             float section=(seatPoint.y-.4753)/.00165;
             float fade=1.-smoothstep(.15,.9,fwidth(section));
             float leaves=.84+.105*fade*sin(section*6.283);
             reflectedLight.indirectDiffuse*=leaves;
             reflectedLight.directDiffuse*=leaves;`:""}
         `:""}
         ${finish===pad||finish===linen?`
           bool rear=seatPoint.x<0.;
           if(rear && seatPoint.y<.47){
             // Muted sage zabuton below undyed linen bolsters.
             reflectedLight.indirectDiffuse*=vec3(.51,.72,.67);
             reflectedLight.directDiffuse*=vec3(.51,.72,.67);
           }
           float crease=rear?exp(-14.*abs(seatPoint.z+4.032))*exp(-13.*abs(seatPoint.y-.465)):0.;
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
           if(rear && height>.11)band=(seatPoint.z+4.098)*.9934+(seatPoint.y-.597)*.11475;
           float aa=max(.0001,fwidth(band));
           float thread=(1.-smoothstep(.0014,.0022+aa,abs(band)))*min(1.,.003/aa);
           float rim=exp(-abs(band)*145.)-.68*thread;
           // A line of short lockstitches is just visible at arm's length.
           // Suppress the repeating structure below its Nyquist limit.
           float stitch=across/.0046,rate=fwidth(stitch);
           float stitchLine=abs(abs(band)-.0051);
           float sewn=(1.-smoothstep(.00047,.00089+aa,stitchLine))*min(1.,.001/aa);
           rim+=sewn*(.22+.21*(1.-smoothstep(.23,.50,rate))*cos(stitch*6.283));
           float key=max(0.,dot(facing,vec3(.42,.68,.60)));
           // The overhead cove subtends a finite angle. Its return and
           // the shade under the stereo are strongest at the nearby ends.
           float flank=rear ? min(seatPoint.x+4.91,-1.55-seatPoint.x) : min(seatPoint.z+.32,1.345-seatPoint.z);
           float soft=mix(.72,1.,smoothstep(0.,.43,flank));
           float bounce=rear ? .33*smoothstep(-3.92,-3.59,seatPoint.z) : .23*(1.-smoothstep(4.76,4.95,seatPoint.x));
           float side=rear ? 1.-smoothstep(-4.92,-3.22,seatPoint.x) : smoothstep(.2,1.42,seatPoint.z);
           reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.99,.89,.74)*(.06+.51*key+.4*edge+.42*side+bounce);
           reflectedLight.indirectDiffuse*=soft;
           // A thin specular lobe along the nap, visible mostly on the
           // rounded returns when looking down the length of the seat.
           reflectedLight.indirectSpecular+=diffuseColor.rgb*edge*(.34+.31*key);
           float shade=(1.-.77*min(1.,crease))*(1.-gapShade)*(1.-.34*surround)*(1.-.62*rim);
           reflectedLight.indirectDiffuse*=shade;
           reflectedLight.directDiffuse*=shade;`:""}
         ${finish===ash||finish===brass||finish===walnut?`
           // Distance to the boxing overhang. A penumbra on the timber
           // tightens into contact at the cushion base, following the
           // actual widths and gaps of the three and two-pad seats.
           bool bay=seatPoint.x<0.;
           vec2 local=bay ? seatPoint.xz-vec2(-3.23,-3.83) : vec2(seatPoint.z-.94,4.988-seatPoint.x);
           float span=bay ? 1.094 : .817;
           float index=clamp(floor(local.x/span+.5),-1.,bay?1.:0.);
           vec2 q=abs(local-vec2(index*span,0.))-(bay?vec2(.5065,.265):vec2(.375,.2365));
           float distanceToPad=length(max(vec2(0.),q))+min(max(q.x,q.y),0.)-(bay?.032:.023);
           if(!bay){
             vec2 q2=abs(local-vec2(.817,-.002))-vec2(.367,.2335);
             distanceToPad=min(distanceToPad,length(max(q2,vec2(0.)))-.026);
           }
           float below=max(0.,(bay?.37:.415)-seatPoint.y);
           float edge=exp(-78.*max(.0,distanceToPad)-66.*below);
           float occlusion=seatPoint.y>(bay?.371:.416)?1.:1.-.53*edge;
           reflectedLight.indirectDiffuse*=occlusion;
           reflectedLight.indirectSpecular*=occlusion;
           reflectedLight.directDiffuse*=occlusion;
         `:""}
         ${finish===brass?`
           if(seatPoint.y<.363){
             // Glancing highlights on the machined lip facing the floor
             // and the accent bands at the foot of the limestone supports.
             float reveal=smoothstep(.13,.73,seatPoint.x<0.?facing.z:-facing.x);
             reflectedLight.indirectSpecular+=vec3(.57,.32,.12)*(.08+.29*reveal)*(.76+.44*receptionFill);
           }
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
           float toward=seatPoint.x>0.? -facing.x : facing.z;
           float under=exp(-13.*abs(seatPoint.y-lip))*smoothstep(-.22,.89,toward);
           reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.63,.31)*under*(1.36+1.83*receptionFill);`:""}`);
    };
    finish.customProgramCacheKey=()=>finish.uuid+"-cove";
  }
  const stereo=buildStereo(T,{group,add,block,slab,finish,floorContact,batchJoinery,stone:footStone,walnutMap,brass,deep});
  return {stereo,adjustSeating(night){coveFill.value=night;}};
}
