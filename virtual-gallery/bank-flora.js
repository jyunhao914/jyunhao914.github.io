import {computeNormals} from "./geometry-normals.js?v=light191";
import {treeSway} from "./garden-occlusion.js?v=nature200";

// Use the actual two triangles of lawnGeometry. The analytical channel
// falls much faster than the mesh at some corners of the bank, especially
// at the lake where its lattice changes from 25 cm to a full metre.
export function bankSoil(ground,x,z){
  const dx=x>=9&&x<27?.25:1,dz=z>=-33&&z< -21?.25:1;
  const X=Math.floor(x/dx)*dx,Z=Math.floor(z/dz)*dz;
  const u=(x-X)/dx,v=(z-Z)/dz;
  const b=ground(X+dx,Z),c=ground(X,Z+dz);
  return u+v<=1?ground(X,Z)*(1-u-v)+b*u+c*v:
    ground(X+dx,Z+dz)*(u+v-1)+b*(1-v)+c*(1-u);
}

// Marginal aquatics: an irregular fringe of rushes, flowering flags and
// Nymphaea. The beds are separate batches so two can usually be culled.
export function bankFlora(T,root,{materials,daylight,ground,trees}){
  const compact=matchMedia("(pointer:coarse)").matches;
  const V=T.Vector3,C=T.Color,up=new V(0,1,0),{cos,sin,PI}=Math;
  let seed=46186931;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const axis=a=>new V(cos(a),0,sin(a));
  const soil=(x,z)=>bankSoil(ground,x,z);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.64,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    const {gardenSun,gardenSunPower,gardenAmbient,gardenRay,parkWind,gardenWeather}=daylight.uniforms;
    Object.assign(shader.uniforms,{gardenSun,gardenSunPower,gardenAmbient,gardenRay,parkWind,gardenWeather});
    shader.vertexShader=`
      varying vec2 tissue;
      attribute vec2 strand;
      attribute float bend;
      uniform vec4 parkWind;
    `+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      tissue=strand;
      ${treeSway}
    `);
    shader.fragmentShader=`
      uniform vec3 gardenSun,gardenRay;
      uniform float gardenSunPower,gardenAmbient;
      uniform vec4 gardenWeather;
      varying vec2 tissue;
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      // A waxy, fine longitudinal rib with pale fibres alongside. Filter
      // before it falls beneath a pixel, including in the water mirror.
      float blade=step(-.01,tissue.y);
      float across=abs(tissue.x);
      float detail=1.-smoothstep(.048,.41,fwidth(tissue.x));
      float fibres=.04*cos(across*23.+tissue.y)+.03*cos(across*51.);
      float midrib=.22*exp(-27.*across);
      float margin=.27*smoothstep(.92,1.,across);
      diffuseColor.rgb*=1.+detail*blade*(fibres+midrib+margin);
      // Fine radial lines and a softly scalloped edge on iris falls.
      if(tissue.y< -3.5){
        // Radial veins fork as the pad spreads over the water.
        float r=length(vec2(tissue.x,tissue.y+5.));
        float angle=atan(tissue.y+5.,tissue.x+.00001);
        float a=10.*angle+.33*sin(5.*angle+6.*r);
        float vein=pow(.5+.5*cos(a),29.)+.46*pow(.5+.5*cos(a*2.+r*7.),18.)*r;
        diffuseColor.rgb*=1.+detail*(.26*vein+.037*sin(29.*r+3.*cos(a)));
        float worn=smoothstep(.78,1.,r+.058*cos(17.*angle)+.031*cos(33.*angle));
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.25,.95,.64),worn*detail);
      }else if(tissue.y< -1.5){
        // Pigment follows the veins down the pendant outer lobes. Filter
        // the lines before they merge, leaving the bright yellow signal.
        bool fall=tissue.y> -2.75;
        float t=(-tissue.y-(fall?2.:3.))*2.;
        float flow=tissue.x*(12.+11.*t)+.46*sin(11.*t+6.*tissue.x);
        float fine=flow*2.8+sin(18.*t+flow);
        float rib=pow(.5+.5*cos(flow),7.)+.39*pow(.5+.5*cos(fine),4.);
        float base=(1.-smoothstep(.22,.91,t))*(1.-smoothstep(.18,.98,across));
        float border=smoothstep(.85,1.,across);
        vec3 pigment=diffuseColor.rgb;
        pigment*=mix(vec3(.51,.33,.81),vec3(1.02,.87,1.04),smoothstep(.01,.85,t));
        pigment*=1.+detail*(.16*border-.32*rib+.059*sin(fine*2.));
        if(fall){
          // The white patch flares just beyond the signal. The narrow
          // dark-blue capillaries on it remain visible from either side.
          float A=across+.032*cos(fine)+.05*sin(flow*1.9+5.*t);
          float throat=1.-smoothstep(.34,.66,length(vec2(.88*A,t-.24)));
          pigment=mix(pigment,vec3(.88,.81,.88)*(1.-detail*.67*rib),.95*throat);
          float gold=1.-smoothstep(.115,.19,length(vec2(A,1.25*(t-.555))));
          pigment=mix(pigment,vec3(.95,.49,.025)*(1.-detail*.19*rib),gold);
        }else pigment+=base*vec3(.105,.06,.085);
        diffuseColor.rgb=pigment;
      }
      // A folded leaf only catches the glint on one side of the rib.
      float flank=1.+detail*(.19*tissue.x+.05*cos(tissue.x*9.));
      diffuseColor.rgb*=mix(vec3(1.),vec3(flank)*(1.-.19*gardenWeather.y),blade);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.68,.73),gardenWeather.z*.56*blade);
    `).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      vec3 leafNormal=inverseTransformDirection(normal,viewMatrix);
      float light=clamp(-dot(leafNormal,gardenRay),0.,1.);
      vec3 through=diffuseColor.rgb*mix(vec3(1.,.96,.87),vec3(1.24,1.07,.48),blade);
      reflectedLight.directDiffuse+=through*gardenSunPower*gardenSun*(.08+.69*light);
      reflectedLight.indirectDiffuse+=through*gardenAmbient*(.28+.15*leafNormal.y);
      reflectedLight.directSpecular*=.28+.31*gardenWeather.y;
    `);
  };
  materials.push(mat);
  const arrays=()=>({position:[],color:[],bend:[],strand:[],index:[]});
  let bed=arrays();
  function point(p,ink,lum,bend,rib=0,u=-1){
    bed.position.push(p.x,p.y,p.z);
    bed.color.push(lum*ink.r,lum*ink.g,lum*ink.b);
    bed.strand.push(rib,u);
    return bed.bend.push(bend)-1;
  }
  function finish(name){
    const g=new T.BufferGeometry();
    for(const [key,n] of [["position",3],["color",3],["bend",1],["strand",2]])
      g.setAttribute(key,new T.Float32BufferAttribute(bed[key],n));
    g.setIndex(bed.index);computeNormals(g);g.computeBoundingSphere();
    g.boundingSphere.radius+=.14;
    const mesh=new T.Mesh(g,mat);
    mesh.name=name;mesh.userData.decorative=true;
    mesh.raycast=()=>{};root.add(mesh);
    bed=arrays();
    return mesh;
  }
  // Tapered, hollow-backed lamina. New leaves start upright while older
  // blades outside the fan curl back over the stems of younger shoots.
  function blade(p,a,h,reach,droop,width,ink,roll,shade,n=compact?5:8){
    const dir=axis(a),side=axis(a+PI*.5);
    const flex=h*(.26+.27*droop);
    let previous=point(p,ink,.17,0,0,0);
    for(let j=1;j<n;j++){
      const t=j/n,weight=t*t;
      const mid=p.clone().addScaledVector(dir,reach*t*(.41+.59*t));
      mid.y+=h*t*(1.11-.11*t-droop*weight);
      mid.addScaledVector(side,roll*reach*.33*weight);
      const w=width*(.8+.12*sin(4*t))*(1.-.73*weight*weight)*Math.min(1,t*4);
      const skew=roll*t*1.16+sin(t*4.+a)*.30;
      const bright=shade*(.32+t*.72)*(.81+.19*sin(a+t*5));
      const index=bed.bend.length;
      for(let k=-1;k<=1;k++){
        const pos=mid.clone().addScaledVector(side,k*w*cos(skew));
        pos.addScaledVector(dir,w*(sin(skew)*k+.28*k*k));
        pos.y+=w*(.17*k*k+droop*k*sin(skew)*t);
        point(pos,ink,bright*(1.15-.29*k*k+.12*k),weight*flex,k,t);
      }
      if(j===1)bed.index.push(previous,index,index+1,previous,index+1,index+2);
      else for(let k=0;k<2;k++){
        const i=index+k;
        bed.index.push(i-3,i,i-2,i-2,i,i+1);
      }
      previous=index;
    }
    const tip=p.clone().addScaledVector(dir,reach).addScaledVector(side,roll*reach*.33);
    tip.y+=h*(1-droop);
    const k=point(tip,ink,shade*1.18,flex,0,1);
    bed.index.push(previous,k,previous+1,previous+1,k,previous+2);
  }
  const sage=new C(0x718539),ochre=new C(0xe6a127),rust=new C(0x713c20),amber=new C(0xa25e2b);
  function stem(p,a,h,cat){
    const dir=axis(a),flex=h*.193,lean=h*(.061+.235*random());
    const n=compact?4:6;
    const profile=cat?[[0,.0047],[.32,.0041],[.64,.0034],[.78,.003],[.79,.012],
      [.932,.0125],[.945,.005],[.951,.0017],[1,.0003]]:
      [[0,.0042],[.38,.0033],[.72,.0028],[1,.0025]];
    let head;
    for(let j=0;j<profile.length;j++){
      const [u,w]=profile[j];
      head=p.clone().addScaledVector(dir,lean*u*u);head.y+=h*u;
      const k=bed.bend.length;
      for(let i=0;i<n;i++){
        const pos=head.clone().addScaledVector(axis(i*PI*2/n),w);
        const ink=cat&&j>=4&&j<=6?(j<6?rust:amber):sage;
        point(pos,ink,.42+.74*u,flex*u*u);
        if(j){
          const b=k+i,c=k+(i+1)%n;
          bed.index.push(b-n,b,c-n,c-n,b,c);
        }
      }
    }
    return {head,flex};
  }
  // Six tepals. A narrow claw supports the wide, recurved outer falls;
  // the inner standards rise around the throat. Sample near the turned
  // rims more densely to retain a rounded silhouette at the viewing path.
  function iris(head,flex,a,r,tint){
    const front=head.z>3&&head.x<0;
    const rows=compact?(front?7:6):(front?12:9);
    const phase=sin(100*head.x+72*head.z),hue=tint.clone();
    for(let i=0;i<6;i++){
      const f=a+i*PI/3+.15*sin(5*i+phase),fall=i%2===0;
      const dir=axis(f),side=axis(f+PI*.5);
      // A narrow upright lobe needs fewer strips than a spreading fall.
      const half=compact?(fall&&front?2:1):(front?(fall?4:2):2),columns=half*2+1;
      const reach=r*(.92+.21*random());
      const width=r*(fall?.55:.34)*(.96+.12*sin(f+phase));
      const curl=.93+.18*sin(f*5+phase);
      const rise=fall?.32:.92;
      const code=fall?-2:-3;
      hue.copy(tint).multiplyScalar((fall?.94:1.14)+.1*sin(f*6+phase));
      const start=point(head,hue,.52,flex,0,code);
      for(let j=1;j<=rows;j++){
        const t=sin(j/rows*PI*.5),belly=sin(PI*t);
        const span=width*(.128*belly+sin(PI*t**(fall?1.86:1.47))**.54);
        // The last third turns downwards and back on itself, never
        // narrowing abruptly to a diamond at the lip.
        const run=fall?1.27*t-.43*t**4:.32*t+.19*belly+.095*t*phase;
        const lift=rise*t+(fall?.235:.034)*belly-(fall?.72*curl*t**3:0);
        const q=head.clone().addScaledVector(dir,reach*run).addScaledVector(up,r*lift);
        q.addScaledVector(side,r*.071*sin(f*3+phase)*t*t);
        const b=bed.bend.length;
        if(j===rows){
          point(q,hue,1.05,flex,0,code-.5);
          for(let m=1;m<columns;m++)bed.index.push(b-columns+m-1,b,b-columns+m);
          break;
        }
        for(let m=0;m<columns;m++){
          const k=m/half-1,v=k*k;
          const roll=sin(13*t+f+phase+6*k),ripples=.095*sin(8*k+18*t+f)+.053*sin(18*k-13*t+phase);
          const frill=v*t*ripples;
          const fold=span*((fall?.13:.43)*v+.24*k*roll+frill);
          const pos=q.clone().addScaledVector(side,span*k*(1+frill));
          // Curl normal to the petal, so the lip has relief even from
          // below. The curled line of the flank carries through to the tip.
          pos.y+=fold*(fall?1.-.87*t:.19)+span*frill;
          pos.addScaledVector(dir,(fall?t:-1)*fold);
          point(pos,hue,(.63+.48*t)*(1+.12*v+.14*k*roll),flex,k,code-.5*t);
          if(m===0)continue;
          const edge=b+m;
          if(j===1)bed.index.push(start,edge-1,edge);
          else bed.index.push(edge-columns-1,edge-1,edge-columns,edge-columns,edge-1,edge);
        }
      }
    }
    // A hooded petaloid style arches over each signal. Keep the light
    // edge separate from the darker standards behind it.
    for(let i=0;i<3;i++){
      const f=a+2*PI*i/3,dir=axis(f),side=axis(f+PI*.5);
      const steps=compact?3:5;
      for(let j=0;j<=steps;j++){
        const u=j/steps,mid=head.clone().addScaledVector(dir,r*.56*u);
        mid.y+=r*(u*.39+.14*sin(PI*u));
        const span=r*(.03+.114*u);
        for(let k=-1;k<=1;k++){
          const pos=mid.clone().addScaledVector(side,k*span);
          pos.y+=span*(.35-.48*k*k+.39*k*k*u**7);
          const b=point(pos,tint,.86+u*.6+k*.11,flex);
          if(j&&k>-1)bed.index.push(b-4,b-1,b-3,b-3,b-1,b);
        }
      }
    }
  }
  function lilyBloom(head,flex,a,r,tint){
    const n=compact?11:16,count=compact?4:6;
    for(let i=0;i<n;i++){
      const f=a+i*2.39996,outer=i<n*.54;
      const dir=axis(f),side=axis(f+PI*.5);
      const rise=(outer?.36:.82)*(1+.17*sin(7*f));
      const reach=r*(outer?1:.73)*(.82+.25*random());
      const origin=point(head,ochre,.83,flex);
      for(let j=1;j<=count;j++){
        const t=j/count,w=r*.21*(.12+.88*sin(PI*t)**.84);
        const q=head.clone().addScaledVector(dir,reach*t);
        q.y+=r*(rise*t-.12*sin(PI*t));
        for(let k=-1;k<=1;k++){
          const twist=sin(5*t+f);
          const pos=q.clone().addScaledVector(side,k*w);
          pos.y+=w*((outer?.13:.32)*k*k+.37*k*twist);
          pos.addScaledVector(dir,-w*k*k*.06);
          const yellow=t<=.51&&k===0&&outer;
          const intensity=(.47+.71*t)*(1+.22*k*k+.14*twist*k);
          const edge=point(pos,yellow?ochre:tint,intensity,flex,k);
          if(k===-1)continue;
          if(j===1)bed.index.push(origin,edge-1,edge);
          else bed.index.push(edge-4,edge-1,edge-3,edge-3,edge-1,edge);
        }
      }
    }
  }
  const rush=new C(0x35583c),lime=new C(0x92a248);
  const petals=[0x7975cc,0x9783db,0xe6ddf9,0x6861af].map(c=>new C(c));
  function clump(x,z,height,style,phase,colour){
    const p=new V(x,soil(x,z)-.021,z),n=compact?7:10;
    const ink=rush.clone().lerp(lime,.035+.37*random());
    const fan=z>3&&x<0;
    // The offsets change within a rhizome. Use only the current plant
    // seed here; turning detail down must not move the next patch.
    const family=sin(x*37.6-z*7.9),accent=ink.clone();
    const offset=.24*random();
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,roll=sin(i*2.31+phase);
      const a=style===1?phase+i*PI+.52*roll:phase+i*2.4+.25*family;
      const h=height*(.73+.41*random());
      const spread=h*(.13+u*(style===1?.27:.57)+offset*.29);
      accent.copy(ink).lerp(lime,.065*(1+roll));
      accent.r*=.87+.23*u+.13*family;
      accent.b*=1.27-.33*u;
      const width=(.009+offset*.031)*(style===2?.63:1);
      blade(p,a,h,spread,u*(style===1?.47:.84),width,accent,roll,.71+.46*random(),fan?(compact?6:9):(compact?5:8));
    }
    // Consume the same growth samples on the reduced geometry path:
    // the location and colour of the next flower are device independent.
    for(let i=n;i<10;i++){random();random();}
    if(style===2)stem(p,phase,height*1.34,true);
    if(style===1){
      const {head,flex}=stem(p,phase,height*1.09,false);
      iris(head,flex,phase,.052+.022*random(),colour);
    }
  }
  const pads=[],floating=[],ivory=new C(0xffeed1),rose=new C(0xe99fa7);
  function lily(x,z,size,angle,opening){
    // A radial slit opens up the rim. A corrugated, curled edge sits
    // above the opaque water plane and never occupies the same depth.
    if(soil(x,z)>-.29||pads.some(p=>(x-p.x)**2+(z-p.z)**2<(size+p.r)**2*.89))return;
    pads.push({x,z,r:size});
    const centre=new V(x,-.201,z),n=compact?14:24;
    const ink=rush.clone().lerp(lime,random()*.75);
    // Keep the pad cluster's existing seed sequence, including flowers
    // screened by the timber deck, without growing through its joists.
    if(x-size*1.03<34.23 && z-size*1.03<-.15 && z+size*1.03> -3.85){
      if(opening){random();random();}
      return;
    }
    const footprint={x,z,r:size,rim:[]};
    floating.push(footprint);
    const start=point(centre,ink,.62,.002,0,-5);
    for(let j=0;j<=n;j++){
      const t=j/n,a=angle+t*6.031;
      const dir=axis(a);
      const r=size*(.93+.054*sin(a*3)+.031*cos(7*a));
      footprint.rim.push([r*.99*dir.x,r*.99*dir.z]);
      for(let i=0;i<2;i++){
        const pos=centre.clone().addScaledVector(dir,r*(i?.99:.45));
        pos.y+=r*(i?.048+.031*sin(4*a):.013);
        point(pos,ink,(i?1.01:.84)*(.95+.09*sin(a*9)),.004,dir.x*(i?1:.45),-5+dir.z*(i?1:.45));
      }
      const k=bed.bend.length-2;
      if(j)bed.index.push(start,k,k-2,k-2,k,k-1,k-1,k,k+1);
    }
    if(opening){
      centre.y+=.006;
      lilyBloom(centre,.002,angle,.079+.022*random(),random()<.61?ivory:rose);
      // A warm, raised heart peeks between the inner whorl.
      for(let j=0;j<12;j++){
        const a=angle+j*2.4,r=.019*Math.sqrt(j/12);
        const tip=centre.clone().addScaledVector(axis(a),r);
        tip.y+=.034-.009*j/12;
        const b=point(centre,ochre,.71,.002);
        point(tip.clone().addScaledVector(axis(a+1.57),.005),ochre,1.11,.002);
        point(tip.clone().addScaledVector(axis(a-1.57),.005),ivory,.91,.002);
        bed.index.push(b,b+1,b+2);
      }
    }
  }
  // Locate the contour of the water plane on the mesh. The lake is
  // irregular and the eastern end of the stream flattens into a terrace.
  function shore(x,z,dx,dz,level,span){
    let inside=0,outside=span;
    for(let i=0;i<11;i++){
      const mid=(inside+outside)*.5;
      if(soil(x+mid*dx,z+mid*dz)<level)inside=mid;else outside=mid;
    }
    return [x+outside*dx,z+outside*dz];
  }
  const trunks=trees.filter(t=>t.x>30&&t.x<50&&t.z<5&&t.z> -10);
  for(const [az,span,n,kind] of [[.21,.33,11,2],[.84,.29,9,1],[1.16,.31,14,0],[1.57,.37,16,1],
    [1.97,.21,9,2],[2.23,.31,12,1],[2.52,.26,10,0],[3.63,.34,12,2],
    [4.06,.29,11,0],[4.93,.38,15,2],[5.71,.4,14,1]]){
    const tint=petals[Math.floor(4*random())];
    for(let j=0;j<n;j++){
      const a=az+span*(random()-.5),dx=cos(a),dz=sin(a)*.59;
      const [X,Z]=shore(40,-2,dx,dz,-.208,9.6);
      const t=(random()-.21)*.83,x=X+t*dx,z=Z+t*dz;
      if((z<-.12&&z> -3.92&&x<34.35)||trunks.some(o=>Math.hypot(x-o.x,z-o.z)<.29))continue;
      const high=soil(x,z);
      if(high<-.294||z>3.97||z< -8.89)continue;
      const scale=(.26+random()*.33)*(kind===2?1.28:1);
      clump(x,z,scale,random()<.47?kind:0,a+sin(j*2.4),tint);
    }
  }
  for(const az of [.49,1.47,2.13,2.61,3.91,5.88]){
    const [x,z]=shore(40,-2,cos(az),.59*sin(az),-.208,9.6);
    for(let j=0;j<19;j++){
      const a=2.4*j,t=Math.sqrt(random()),d=.7+random()*.46;
      lily(x-d*cos(az)+.74*t*cos(a),z-d*sin(az)+.59*t*sin(a),.089+.103*random(),a,j%5===0);
    }
  }
  // A short sedge skirt between the tree knees, with taller groups of
  // flowering reeds at changes of depth. Each plant starts on an actual
  // terrain triangle. Keep the viewing platform and lawn approaches clear.
  const streamSeed=seed;
  seed=184612;
  const straw=new C(0xb89354),sedge=new C(0x8da448),lower=new C(0x485738);
  for(const [az,spread,H,count] of [
    [.37,.53,.38,23],[.99,.22,.55,19],[1.7,.54,.29,25],[2.42,.42,.36,19],
    [3.88,.49,.63,38],[4.36,.34,.42,22],[4.84,.43,.62,28],[5.26,.39,.77,34],
    [5.58,.39,.25,23],[5.94,.38,.48,29]
  ]){
    for(let j=0;j<count;j++){
      const a=az+(random()-.5)*spread,dx=cos(a),dz=.59*sin(a);
      const [X,Z]=shore(40,-2,dx,dz,-.208,9.6);
      const d=(random()-.34)*.87,x=X+d*dx,z=Z+d*dz;
      if(x<34.43&&z> -4.03&&z<.03)continue;
      const y=soil(x,z);
      if(y<-.29||y>-.059||trunks.some(t=>(x-t.x)**2+(z-t.z)**2<.068))continue;
      const p=new V(x,y-.021,z),h=H*(.39+.73*random())*(.85+.15*cos(a*33.));
      const ink=lower.clone().lerp(sedge,random());
      // Narrow, arched leaves emerge in fans. The older, dry leaves
      // curve out over the water, young leaves stand nearly upright.
      for(let i=0;i<6;i++){
        const u=(i+.4)/6,heading=a+i*2.399+random(),roll=2*random()-1;
        const q=h*(.78+random()*.55),dry=random()<.24*u;
        if(compact&&i%3===0)continue;
        const w=(.008+.009*u)*(.73+h);
        blade(p,heading,q,q*(.11+.54*u),.12+.67*u*u,w,dry?straw:ink,roll,.95,compact?3:4);
      }
      if(j%5===0&&h>.34)stem(p,a,h*1.41,true);
    }
  }
  seed=streamSeed;
  finish("cypress-water-garden").userData.pads=floating;
  for(const [z0,span,n] of [[-29.2,1.23,14],[-27.35,1.28,10],[-25.13,.87,9]]){
    for(let j=0;j<n;j++){
      const z=z0+span*(random()-.5);
      if(soil(19.5,z)>-.28)continue;
      const [x]=shore(19.5,z,1,0,-.278,3);
      clump(x+.58*(random()-.23),z,.23+.26*random(),j%3===0?1:0,2.4*j,petals[j%3]);
    }
  }
  finish("rill-water-garden");
  for(const [x,z,dx,dz,n] of [[-5.19,5.16,.23,.87,9],[-4.94,7.5,.34,1.08,14],
    [-5.1,10.21,.265,1.3,11],[-7.92,14.42,.94,.25,11]]){
    for(let i=0;i<n;i++){
      const X=x+dx*(random()*2-1),Z=z+dz*(random()*2-1);
      clump(X,Z,.22+.21*random(),i%3?0:1,2.4*i,petals[i%3+1]);
    }
  }
  finish("forecourt-water-garden");
}
