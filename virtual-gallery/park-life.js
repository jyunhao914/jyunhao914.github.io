// Trees grow in metres in the forecourt coordinate system. Each scaffold,
// twig and folded leaf shares the deflection of its parent at their junction.
export function parkTrees(T,root,materials,daylight,rand,barrier){
  const V=T.Vector3,up=new V(0,1,0),east=new V(1,0,0);
  const bank=()=>({verts:[],tints:[],joints:[],faces:[]}),wood=bank(),leaves=bank();
  function push(b,p,tone,joint){
    b.verts.push(p.x,p.y,p.z);
    b.tints.push(tone.r,tone.g,tone.b);
    b.joints.push(...joint);
  }
  const mix=(a,b,t)=>a.clone().lerp(b,t);
  function limb(a,b,base,tip,hue,j0,j1,n=6){
    const axis=b.clone().sub(a).normalize(),left=new V().crossVectors(axis,Math.abs(axis.y)>.88?east:up).normalize();
    const out=new V().crossVectors(left,axis),start=wood.verts.length/3;
    for(let i=0;i<n;i++){
      const t=i/n*6.283,r=.91+.18*rand();
      const d=left.clone().multiplyScalar(r*Math.cos(t)).addScaledVector(out,r*Math.sin(t));
      const tone=hue.clone().multiplyScalar(.43+rand()*.78);
      push(wood,a.clone().addScaledVector(d,base),tone,j0);
      push(wood,b.clone().addScaledVector(d,tip),tone,j1);
      const x=start+2*i,y=start+2*((i+1)%n);
      wood.faces.push(x,x+1,y,x+1,y+1,y);
    }
  }
  function blade(a,angle,s,coat,joint){
    const span=(.12+.145*rand())*s,w=span*(.16+rand()*.119),bank=rand()*1.62-.81;
    const along=new V(Math.cos(angle),rand()*1.65-.94,Math.sin(angle)).normalize().multiplyScalar(span);
    const side=new V(-Math.sin(angle),bank,Math.cos(angle)).normalize().multiplyScalar(w);
    const base=leaves.verts.length/3;
    const shade=coat.clone().multiplyScalar(.48+.75*rand()),seed=rand()*6.28;
    for(const [t,l] of [[0,0],[.39,-1],[.46,0],[.39,1],[.73,-.72],[.73,.72],[1,0]]){
      const p=a.clone().addScaledVector(along,t).addScaledVector(side,l);
      p.y+=span*(.17*Math.sin(t*Math.PI)-.18*t*t-.055*Math.abs(l));
      push(leaves,p,shade.clone().multiplyScalar(.68+.44*t+.15*l),[joint[0],joint[1],seed,t]);
    }
    for(const i of [0,1,2,0,2,3,1,4,2,2,5,3,4,6,2,2,6,5])leaves.faces.push(base+i);
  }
  const bark=new T.Color(0x655442),twigs=new T.Color(0x685237);
  const fixed=[0,0,0,0];
  function tree(x,z,k,phase,willow=false){
    const base=new V(x,-.24,z),trunk=new V(x-.19*k,1.77*k,z+.06);
    const fork=new V(x+.01,3.25*k,z-.08);
    limb(base,trunk,.42*k,.27*k,bark,fixed,fixed,19);
    limb(trunk,fork,.29*k,.23*k,bark,fixed,fixed,17);
    barrier(x,z,.95*k,.95*k);
    for(let i=0;i<9;i++){
      const az=phase+i*2.40,high=i/9,span=k*(2.27+1.48*rand())*(1-high*.57);
      const direction=new V(Math.cos(az),0,Math.sin(az)),turn=new V(-direction.z,0,direction.x);
      const start=mix(trunk,fork,.44+.56*high),elbow=start.clone().addScaledVector(direction,span*.51);
      elbow.y+=k*(1.1+1.4*high);
      const end=fork.clone().addScaledVector(direction,span);
      end.y+=k*(1.3+3.66*high+rand()*.58);
      const j=[.16,az,0,0],knee=[.55,az,0,0];
      limb(start,elbow,.135*k,.082*k,bark,fixed,j,9);
      limb(elbow,end,.086*k,.042*k,bark,j,knee,7);
      for(let n=0;n<6;n++){
        const f=.34+n*.128,at=mix(elbow,end,f);
        const rootJoint=[.16+.39*f,az,0,0];
        const shoot=at.clone().addScaledVector(turn,(n%2?-1:1)*k*(.53+rand())).addScaledVector(direction,.24+.58*rand());
        shoot.y+=k*(rand()*1.51-(willow?1.58:.24));
        const bend=[.84,az,0,0];
        limb(at,shoot,.034*k,.012*k,twigs,rootJoint,bend,5);
        const leafTone=new T.Color(willow?0x9da85b:0x849543).lerp(new T.Color(0x344923),rand()*.94)
          .multiplyScalar(.54+high*.6+rand()*.35);
        for(let m=0;m<5;m++){
          const u=.34+m*.165,tip=mix(at,shoot,u),angle=m*2.4+az+rand()*.52;
          const node=tip.clone().addScaledVector(new V(Math.cos(angle),rand()-.25,Math.sin(angle)),k*(.28+rand()*.53));
          const twig=[rootJoint[0]+(.84-rootJoint[0])*u,az,0,0],bud=[1,az,0,0];
          limb(tip,node,.011*k,.0035*k,twigs,twig,bud,4);
          for(let l=0;l<(willow?9:16);l++){
            const v=.17+.83*l/(willow?8:15);
            blade(mix(tip,node,v),angle+l*2.39,Math.min(1.16,k*1.11),leafTone,[twig[0]+(1-twig[0])*v,az]);
          }
        }
      }
    }
  }
  tree(11.05,8.85,1.04,.23);
  tree(-11.42,9.36,.98,1.15);
  tree(-10.15,15.64,.71,2.84,true);
  // One draw for all trunks and one for all leaves. No texture cards or
  // alpha sorting; sunlit foliage stays sharp against a moving sky.
  for(const data of [wood,leaves]){
    const geo=new T.BufferGeometry(),leaf=data===leaves;
    geo.setAttribute("position",new T.Float32BufferAttribute(data.verts,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(data.tints,3));
    geo.setAttribute("hinge",new T.Float32BufferAttribute(data.joints,4));
    geo.setIndex(data.faces);geo.computeVertexNormals();geo.computeBoundingSphere();
    geo.boundingSphere.radius+=.46;
    const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:leaf ? .65 : .93});
    mat.customProgramCacheKey=()=>leaf?"crown":"bough";
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,daylight.uniforms);
      s.vertexShader="uniform vec4 parkWind; attribute vec4 hinge;\n"+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        float t=parkWind.w,run=dot(position.xz,parkWind.xy);
        float swing=sin(t*1.97-.74*run+hinge.y*.25)+.48*sin(t*2.96-1.1*position.y+.61*hinge.y);
        float flex=hinge.x*parkWind.z*(.88+.21*sin(.71*t+run*.37));
        transformed.xz+=parkWind.xy*(.105*flex*swing+.013*hinge.w*flex*sin(7.31*t+hinge.z));
        transformed.y+=flex*(.026*swing+.038*hinge.w*sin(t*6.24+hinge.z+run*.34));
      `);
      if(!leaf){
        s.vertexShader="varying vec3 barkPoint;\n"+s.vertexShader.replace("#include <project_vertex>",
          "#include <project_vertex>\nbarkPoint=position;");
        s.fragmentShader="varying vec3 barkPoint;\n"+s.fragmentShader.replace("#include <color_fragment>",`
          #include <color_fragment>
          vec2 fibre=barkPoint.xz*142.+barkPoint.y*vec2(3.,7.);
          float groove=sin(fibre.x+1.4*sin(.23*fibre.y))+sin(fibre.y+.8*sin(.43*fibre.x));
          float moss=sin(barkPoint.y*9.+fibre.x*.16)*sin(fibre.y*.073+barkPoint.y*5.);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.16,.096),.45*smoothstep(.4,1.,moss));
          diffuseColor.rgb*=(.95+.24*groove);
        `);
      }else{
        s.fragmentShader="uniform vec3 gardenLeaf,gardenSun,gardenRay; uniform vec4 gardenWeather;uniform float gardenSunPower,gardenAmbient;\n"+s.fragmentShader
          .replace("#include <color_fragment>",`#include <color_fragment>
            vec3 tint=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.2126,.7152,.0722)));
            diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.24,.69,.07))*tint,.62);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.76,.78),gardenWeather.z*.35);
          `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
            float back=max(0.,-dot(inverseTransformDirection(normal,viewMatrix),gardenRay));
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(gardenAmbient*.38)+gardenSun*gardenSunPower*back*.86);
          `);
      }
    };
    const mesh=new T.Mesh(geo,mat);
    mesh.name=leaf?"park-folded-leaves":"park-branches";
    root.add(mesh);materials.push(mat);
  }
}

// Articulated shoulders and wrists alternate recovery strokes with glides.
export function parkBirds(T,root,materials,daylight) {
  const geo=new T.BufferGeometry(),vertices=new T.BufferAttribute(new Float32Array(4*96*3),3);
  geo.setAttribute("position",vertices.setUsage(T.DynamicDrawUsage));
  const mat=new T.MeshBasicMaterial({color:0x282623,side:T.DoubleSide});
  const flock=new T.Mesh(geo,mat);
  flock.name="park-swifts";flock.frustumCulled=false;flock.visible=false;
  root.add(flock);materials.push(mat);
  let cursor=0;
  const face=(a,b,c)=>{for(const v of [a,b,c])vertices.setXYZ(cursor++,...v);};
  function swift(x,y,z,t,d,scale,i){
    const roll=.22*Math.sin(t*1.45+i*1.9)+.15;
    const lean=.18*Math.cos(t*.84+i)-.12,cos=Math.cos(roll),sin=Math.sin(roll);
    const v=(a,b,c)=>[x+d*scale*(a+c*lean),y+scale*(b*cos-c*sin),z+scale*(c*cos+b*sin-a*lean)];
    const nose=v(.26,.008,0),back=v(.042,.078,0),belly=v(.046,-.076,0),tail=v(-.22,0,0);
    const beat=t*(21.5+i*.87)+i*1.4,stroke=1.-T.MathUtils.smoothstep(Math.sin(t*1.93+2.26*i),-.24,.47);
    const lift=stroke*Math.sin(beat),wrist=stroke*Math.sin(beat-.79);
    for(const side of [-1,1]){
      const hip=v(-.052,0,side*.067),head=v(.144,.022,side*.051);
      face(nose,head,back);face(nose,head,belly);face(hip,head,back);face(hip,head,belly);
      face(tail,hip,back);face(tail,hip,belly);
      face(hip,v(-.38,-.052,side*.126),tail);face(hip,belly,tail);
      const reach=.89+.11*Math.cos(lift*1.65);
      const joint=v(.086,.046+.21*lift,side*.29*reach);
      const elbow=v(-.085,.023+.18*lift,side*.275*reach);
      const tip=v(-.21-.10*wrist,.074+.22*lift+.21*wrist,side*(.55-.064*Math.abs(wrist))*reach);
      const edge=v(-.15,.048+.20*lift+.12*wrist,side*.44*reach);
      face(head,joint,elbow);face(hip,elbow,head);face(joint,tip,edge);face(elbow,edge,joint);
    }
  }
  let climate;
  return {update(s){climate=s;},frame(still){
    const t=daylight.uniforms.parkWind.value.w;
    const period=t%133;
    const pass=period<40?0:period<87?1:2;
    const time=period-[0,40,87][pass],sign=pass===1?-1:1;
    const x=-37+time*(pass===1?6.3:7.55);
    flock.visible=!still && x<41 && !!climate && climate.night<.5 && climate.rain<.5 && climate.snow<.2 && climate.mist<.6;
    if(!flock.visible)return false;
    cursor=0;
    const count=pass===1?1:pass===2?4:3;
    for(let i=0;i<count;i++){
      const dx=(x-[0,3.4,5.1,9.2][i])*sign,alt=17.48+[0,.86,-.39,1.1][i]+pass*.57+.58*Math.sin(.94*time+i*.77);
      swift(dx,alt,-9.6+[0,1.85,-2.4,2.35][i]+Math.cos(.47*time+i)*2.1,t,sign,.81+.08*Math.sin(i*3.8),i);
    }
    geo.setDrawRange(0,cursor);vertices.needsUpdate=true;
    return true;
  }};
}
