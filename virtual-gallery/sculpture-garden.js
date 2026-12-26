import {streamGrasses} from "./stream-grasses.js?v=surface146";
import {stream} from "./perimeter-garden.js?v=surface146";
import {makeFireflies} from "./garden-fireflies.js?v=glow129";

// Local coordinates share the same beds and waterline as the perimeter walk.
export function buildSculptures(T,root,{materials,daylight,barrier,ground,trees}){
  const {sin,cos,PI}=Math,tau=2*PI;
  const {gardenNight:night,gardenWeather:weather}=daylight.uniforms;
  function finish(options){
    const m=new T.MeshStandardMaterial(options);materials.push(m);return m;
  }
  function put(name,g,m,x,y,z){
    const obj=new T.Mesh(g,m);obj.name=name;obj.position.set(x,y,z);root.add(obj);return obj;
  }
  function batch(name,geometry,m,count,paint){
    const mesh=new T.InstancedMesh(geometry,m,count),o=new T.Object3D();
    mesh.name=name;
    for(let i=0;i<count;i++){
      const color=paint(o,i);
      o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
      if(color)mesh.setColorAt(i,color);
    }
    root.add(mesh);
    return mesh;
  }
  const basalt=finish({color:0x413e38,roughness:.65});
  const bronze=finish({color:0xcc8844,roughness:.29,metalness:.48,emissive:0x683714});
  const pearl=finish({color:0xe8dfcc,roughness:.34,metalness:.12,emissive:0x6b573e});
  // A continuous calligraphic stroke. The band turns through a full twist,
  // opening from a fine nib into a broad shoulder before returning to stone.
  const loop=new T.TorusGeometry(1,1,20,144);
  const xyz=loop.attributes.position;
  let bottom=Infinity;
  for(let j=0;j<=20;j++)for(let i=0;i<=144;i++){
    const t=i*tau/144,v=j*tau/20,angle=t+.42*sin(3*t);
    const w=(.32+.17*sin(2*t+.2)+.09*cos(3*t))*cos(v);
    const edge=.102*sin(v),r=1.68+w*cos(angle)-edge*sin(angle);
    const x=.58*sin(2*t-.5)+w*sin(angle)+edge*cos(angle);
    const y=r*sin(t)*1.06+.3*cos(t+.6);
    const z=r*cos(t)*1.38+.36*sin(t)*sin(t);
    xyz.setXYZ(j*145+i,x,y,z);bottom=Math.min(y,bottom);
  }
  loop.computeVertexNormals();
  bronze.onBeforeCompile=s=>{
    s.uniforms.twilight=night;
    s.fragmentShader="uniform float twilight;\n"+s.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 r=reflect(-normalize(inverseTransformDirection(vViewPosition,viewMatrix)),n);
      float horizon=smoothstep(.05,.32,r.y+.032*sin(19.*r.x));
      float spec=pow(max(0.,dot(r,normalize(vec3(-.2,.4,.9)))),15.);
      vec3 sheen=mix(vec3(.072,.043,.017),vec3(1.,.62,.28),horizon);
      outgoingLight+=sheen*(.62-.51*twilight)+vec3(1.,.72,.41)*spec;
      outgoingLight+=vec3(.35,.16,.07)*twilight*smoothstep(.1,.9,-n.y);
      #include <opaque_fragment>`);
  };
  put("garden-bronze",loop,bronze,-10,.295-bottom,-28);
  function plinth(x,z,w,d){
    barrier(x,z,w,d,.30);
    put("basalt-foot",new T.BoxGeometry(w-.15,.28,d-.15),basalt,x,.018,z);
    put("basalt-cap",new T.BoxGeometry(w,.14,d),basalt,x,.226,z);
    put("inset-brass",new T.BoxGeometry(w-.07,.019,d-.07),bronze,x,.151,z);
  }
  plinth(-10,-28,2.22,5.44);
  // North terrace: offset porcelain fins change silhouette as the viewer walks.
  plinth(0,-51.45,3.30,1.14);
  batch("north-fan",new T.CylinderGeometry(1,1,1,16),pearl,21,(o,i)=>{
    const k=i/20,h=.38+.78*sin(k*PI)+.76*Math.pow(sin(k*PI*1.34+.18),2);
    o.position.set((k-.5)*2.65,.29+h*.5,-51.45+.112*sin(k*tau));
    o.scale.set(.038,h,.31);o.rotation.y=(k-.5)*1.7;
    return new T.Color(i===5||i===17?0xc48d54:0xffffff);
  });
  // All three populations share geometry within each batch. +Z is forward.
  // Elliptical sections follow the spine, and separate membranes meet it
  // along their roots so the fish keep their profile when seen from above.
  let positions=[],indices=[],colors=[],pigment=[];
  function vertex(x,y,z,paint,skin=0){
    const c=new T.Color(paint);
    positions.push(x,y,z);colors.push(c.r,c.g,c.b);pigment.push(skin);
    return pigment.length-1;
  }
  function section(rings,count,offset=0,skin=0){
    const base=pigment.length;
    for(const [z,rx,ry,y,paint] of rings){
      for(let k=0;k<count;k++){
        const a=k*tau/count;
        const i=vertex(offset+rx*cos(a),y+ry*sin(a),z,paint,skin);
        if(i<base+count)continue;
        const j=k===count-1?i-count+1:i+1;
        indices.push(i-count,i,j,j,j-count,i-count);
      }
    }
  }
  function panel(rows){
    let last;
    for(const row of rows){
      const a=vertex(...row[0]),b=vertex(...row[1]);
      if(last!=null)indices.push(last,last+1,a,a,last+1,b);
      last=a;
    }
  }
  function meshData(){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();
    positions=[];indices=[];colors=[];pigment=[];
    return g;
  }
  const pearlWhite=0xfaf5eb;
  section([
    [.252,.001,.001,-.008,0xc89372],[.247,.015,.011,-.006,0xe9d4ba],
    [.229,.030,.024,.003,pearlWhite],[.198,.042,.040,.003,pearlWhite],
    [.145,.051,.057,.005,pearlWhite],[.095,.055,.067,.006,pearlWhite],
    [.034,.052,.066,.006,pearlWhite],[-.035,.043,.055,.005,pearlWhite],
    [-.111,.027,.037,.004,pearlWhite],[-.161,.015,.021,.004,pearlWhite],
    [-.191,.011,.019,.005,pearlWhite],[-.214,.003,.008,.005,0xffd395]
  ],18,0,1);
  // Forked caudal fan. The two lobes are unequal and the tips sweep back.
  for(const side of [-1,1]){
    const eye=side*.034;
    section([[.216,.001,.001,.018,0x977037],[.208,.006,.007,.018,0x191a15],
      [.201,.006,.007,.018,0x111412],[.197,.001,.001,.018,0xd0a362]],8,eye);
    const rootFin=0xedb278,edge=0xe6dabe;
    for(const [width,z] of [[1,.126],[.64,-.036]]){
      panel([[.039,0,.039,-.006],[.061,-.016,.052,-.038],[.084,-.048,.067,-.069],[.085,-.072,.081,-.078]].map(
        ([a,b,c,d])=>[[a*width*side,-.023,z+b*width,rootFin],[c*width*side,-.033,z+d*width,edge]]));
    }
    const l=side>0?1:.82;
    panel([[0,-.177,.014,-.184],[0,-.211,.036,-.219],[0,-.238,.055,-.246],
      [.021,-.258,.066,-.274],[.052,-.29,.071,-.301]].map(([a,b,c,d])=>
      [[0,.005+side*a*l,b,rootFin],[-side*c*.059,.005+side*c*l,d,edge]]));
  }
  panel([[-.16,.022,.026],[-.102,.032,.053],[.002,.057,.086],[.04,.066,.099],[.064,.067,.071]]
    .map(([z,y,h])=>[[0,y,z,0xb3835d],[0,h,z-.021,0xf1cc93]]));
  const skinMask=new T.Float32BufferAttribute(pigment,1);
  const fish=meshData();
  fish.setAttribute("skinMask",skinMask);
  const shoal=12;
  fish.setAttribute("individual",new T.InstancedBufferAttribute(Float32Array.from({length:shoal},(_,i)=>i),1));
  const skin=finish({vertexColors:true,roughness:.44,side:T.DoubleSide});
  const motion={value:0};
  skin.onBeforeCompile=s=>{
    s.uniforms.elapsed=motion;
    s.uniforms.twilight=night;
    s.vertexShader="attribute float skinMask,individual; uniform float elapsed; varying vec4 coat;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      coat=vec4(position.x,position.z,individual,skinMask);
      float stroke=elapsed*(4.5+.91*cos(individual*8.))+individual*5.;
      float swing=pow(clamp((.16-position.z)*2.17,0.,1.),2.);
      float phase=stroke+position.z*12.;
      transformed.x+=swing*.076*sin(phase);
      transformed.z+=swing*.018*sin(phase)*sin(phase);`);
    s.fragmentShader="uniform float twilight; varying vec4 coat;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      if(coat.w>.5){
        vec2 p=coat.xy*34.;
        float seed=coat.z*9.31;
        float border=.19*sin(p.x*6.+seed)*cos(p.y*4.2)+.10*sin(dot(p,vec2(3.9,9.6)));
        float spotBoundary=sin(p.y*1.3+seed+.85*cos(1.54*p.x))+.68*cos(p.x*1.62+p.y*.67-seed)+border;
        float ink=cos(1.71*p.y+seed)+.76*sin(2.1*p.x-.78*p.y+seed)-border;
        float blush=smoothstep(.74,1.02,spotBoundary+.38);
        if(mod(coat.z,4.)<.5)blush=1.-smoothstep(.72,1.,length(p-vec2(0.,5.7)));
        vec3 vermilion=mod(coat.z,3.)<.5?vec3(.98,.39,.022):vec3(.93,.076,.009);
        vec3 colour=mix(diffuseColor.rgb,vermilion,blush);
        if(mod(coat.z,3.)>1.5)colour=mix(colour,vec3(.024,.029,.032),smoothstep(1.,1.23,ink));
        // Scale rims disappear when smaller than a pixel.
        vec2 sc=p*3.35;
        float fade=1.-smoothstep(.18,.52,length(fwidth(sc)));
        sc.x+=.5*mod(floor(sc.y),2.);
        colour*=1.-.14*fade*smoothstep(.34,.52,length(fract(sc)-.5));
        float gill=abs(p.y-5.62-.28*p.x*p.x);
        colour*=1.-.21*smoothstep(.69,1.22,abs(p.x))*(1.-smoothstep(.02,.075+fwidth(p.y)*.35,gill));
        diffuseColor.rgb=colour;
      }`).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.13,.15,.18)*twilight;`);
  };
  const koi=batch("brook-koi",fish,skin,shoal,()=>{});
  koi.frustumCulled=false;
  // Paired compound eyes, a deep thorax, slim segmented abdomen and legs.
  section([[.028,.0001,.0001,.002,0xa7d1ba],[.024,.007,.006,.002,0x466d60],
    [.019,.005,.005,0,0x112d27],[.013,.008,.008,0,0x549b85],
    [.008,.007,.007,0,0x17251f],[.004,.005,.005,0,0x588475]],10);
  for(let i=0;i<9;i++){
    const z=.004-i*.008,r=i<2?.0035:.0026;
    section([[z,r,r,0,0x0e241e],[z-.002,r,r,0,0x256263],
      [z-.007,r*.9,r*.9,0,0x57c5c7],[z-.008,r*.82,r*.82,0,0x122c27]],6);
  }
  for(const side of [-1,1]){
    section([[.029,.0001,.0001,.004,0x355744],[.0285,.002,.0025,.005,0x1d433b],
      [.0274,.0032,.0038,.005,0x638578],[.026,.004,.005,.005,0x8ab99b],
      [.024,.0044,.0056,.005,0x375b45],[.022,.004,.005,.005,0x14342d],
      [.019,.001,.001,.004,0x172d23]],14,side*.0045);
    for(let i=0;i<3;i++)panel([[.004,-.002,.013],[.009,-.008,.008],[.004,-.012,.019]]
      .map(([x,y,z])=>[[x*side,y,z-i*.004,0x261e18],[x*side,y,z-i*.004+.0009,0x261e18]]));
  }
  const body=finish({vertexColors:true,metalness:.35,roughness:.31,side:T.DoubleSide});
  const flies=batch("dragonflies",meshData(),body,7,(_,i)=>new T.Color(i%3?0xbef6ff:0xffda84));
  // Narrow amber pterostigma and dark leading vein on each membrane.
  const sections=[[0,.001],[.011,.005],[.029,.006],[.046,.0046],[.054,.002],[.056,.0001]];
  panel(sections.map(([x,w])=>[[x,0,-w,0xbbe2d4],[x,0,w,0xecfdff]]));
  panel(sections.map(([x,w])=>[[x,0,w,0x34322e],[x,0,w+(x===.046?.002:.0007),0x9b6342]]));
  for(let i=1;i<sections.length-2;i++){
    const [x,w]=sections[i],[x1,w1]=sections[i+1];
    for(let j=0;j<4;j++){
      const u=j/4,start=x+(x1-x)*u,r=w+(w1-w)*u;
      panel([[start,r],[start+.0027,-r*.92]].map(([a,b])=>[
        [a,.00004,b,0x35403a],[a+.00023,.00004,b,0x35403a]]));
    }
  }
  const wing=finish({vertexColors:true,transparent:true,opacity:.41,side:T.DoubleSide,depthWrite:false,roughness:.16});
  const wings=batch("iridescent-wings",meshData(),wing,28,()=>{});
  flies.frustumCulled=wings.frustumCulled=false;
  streamGrasses(T,root,{materials,daylight,ground,trees});
  const fireflies=makeFireflies(T,root,{materials,ground,trees,night,weather});
  const obj=new T.Object3D();
  const place=(mesh,i)=>{obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);};
  function swim(i,t){
    // A broad track, with variable speeds on each circuit. Sample on either
    // side of the centreline for a smooth tangent through the turns.
    const a=i*2.39+t*(.155+.023*(i%5))+.17*sin(.73*t+.87*i);
    const x=(i<7?14.25:21.63)+(1.34+.34*(i%4))*cos(a);
    const [z,r]=stream(x);
    return [x,z+r*(.38+.075*(i%4))*sin(a+.10*sin(2*a))];
  }
  function dart(i,t){
    const a=t*(.52+i*.044)+i*2.72,p=a+.52*sin(1.81*a);
    const x=(i<4?14.35:21.32)+1.87*sin(p);
    const [mid,r]=stream(x);
    return [x,mid+r*.67*cos(p*1.41)];
  }
  function update(camera,now,still){
    const t=still?0:now*.001,twilight=night.value,calm=weather.value.y<.42;
    bronze.emissiveIntensity=twilight*.58;pearl.emissiveIntensity=twilight*.82;
    const near=Math.hypot(camera.x-18,camera.z-(root.position.z-27),camera.y)<26;
    koi.visible=near;
    flies.visible=wings.visible=near && twilight<.42 && calm;
    fireflies.frame(camera,now,still);
    if(koi.visible){
      motion.value=t;
      for(let i=0;i<koi.count;i++){
        const [x,z]=swim(i,t),[u,v]=swim(i,t+.14),[p,q]=swim(i,t-.14);
        obj.rotation.set(-.057*cos(.5*t+i),Math.atan2(u-p,v-q),.05*sin(1.7*t+i),"YXZ");
        obj.position.set(x,-.496+.065*sin(t*.5+i),z);
        obj.scale.setScalar(.72+.103*(i%5));
        place(koi,i);
      }
      koi.instanceMatrix.needsUpdate=true;
    }
    if(flies.visible){
      for(let i=0;i<flies.count;i++){
        const [x,z]=dart(i,t),[u,v]=dart(i,t+.09),y=.21+.19*sin(t*1.9+i*2.6)+.28*(i%3);
        const yaw=Math.atan2(u-x,v-z),size=.85+.085*(i%4);
        obj.position.set(x,y,z);obj.rotation.set(.08*sin(t*1.9+i),yaw,.08*cos(t*3.+i),"YXZ");
        obj.scale.setScalar(size);place(flies,i);
        for(let k=0;k<4;k++){
          const side=k%2?-1:1,front=k<2,offset=front?.014:.006;
          const beat=.12+.45*sin(t*(93+i*3.7)+i+(front?0:1.78));
          obj.position.set(x+offset*size*sin(yaw),y+.005*size,z+offset*size*cos(yaw));
          obj.rotation.set(0,yaw+side*(front?-.10:.37),side>0?beat:PI-beat,"YXZ");
          obj.scale.set(size,size,size*(front?.89:1.24));place(wings,i*4+k);
        }
      }
      flies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
    }
  }
  // Moving wildlife never obstructs a click on the walk or glass doors.
  for(const mesh of [koi,flies,wings])mesh.userData.decorative=true;
  return update;
}
