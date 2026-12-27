// Two small pavilions across the boulevard. The site lends its stone,
// veneer and reflection maps. Lettering and book spines share one atlas.
function shopAtlas(T) {
  const sheet=document.createElement("canvas");
  sheet.width=sheet.height=1024;
  const c=sheet.getContext("2d");
  c.textAlign="center";
  for(const [y,name,caption,base] of [[0,"林 間 咖 啡","F O R E S T   C O F F E E","#233a33"],
    [256,"樸 石 書 房","S T O N E   B O O K S","#41322a"]]){
    c.fillStyle=base;c.fillRect(0,y,1024,256);
    c.fillStyle="#ffedc8";
    c.font='600 126px "Songti TC","Noto Serif TC",serif';c.fillText(name,512,y+147);
    c.font="42px Georgia,serif";c.fillText(caption,512,y+216);
  }
  const covers=["#dac9a1","#f8eccf","#a66e4d","#e4c589","#637061","#253b44","#97432a","#e7decc","#325556"];
  let seed=147;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  c.fillStyle="#211610";c.fillRect(0,512,1024,512);
  for(let shelf=0;shelf<6;shelf++){
    const y=512+(shelf+1)*84;
    c.fillStyle="#9f6941";c.fillRect(0,y-6,1024,6);
    let x=0;
    while(x<1024){
      const h=43+random()*31,w=4+random()*10;
      c.fillStyle=covers[Math.floor(random()*covers.length)];
      c.fillRect(x,y-6-h,w,h);c.fillStyle="#fde1b98f";c.fillRect(x,y-2-h,w,2);
      c.fillStyle="#1c120d75";c.fillRect(x+1,y-19,w-2,5);
      x+=w+1+random()**16*16;
    }
    const dark=c.createLinearGradient(0,y-84,0,y);
    dark.addColorStop(0,"#120904e5");dark.addColorStop(.5,"#240f0407");dark.addColorStop(1,"#1e100651");
    c.fillStyle=dark;c.fillRect(0,y-84,1024,84);
  }
  const texture=new T.CanvasTexture(sheet);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function shopGeometry(T,shop,build){
  const xyz=[],rgb=[],index=[],norm=[],uv=[],finish=[];
  const cube=new T.BoxGeometry(1,1,1),col=new T.Color();
  const {position:p,normal:n,uv:st}=cube.attributes;
  const centre=shop?19.5:-18;
  // Cut stock in metres. Styles 1 and 2 are stone and wood, 3 and 4
  // are the fascia and book stacks, 5 the apron, 6 an interior lamp.
  function box(x,y,z,w,h,d,tint,style=0,light=0,turn=0){
    const base=xyz.length/3,a=Math.cos(turn),b=Math.sin(turn);
    col.set(tint);
    for(const i of cube.index.array)index.push(base+i);
    for(let i=0;i<p.count;i++){
      const X=p.getX(i)*w,Z=p.getZ(i)*d,nx=n.getX(i),nz=n.getZ(i);
      xyz.push(centre+x+X*a-Z*b,y+p.getY(i)*h,z+X*b+Z*a);
      norm.push(nx*a-nz*b,n.getY(i),nx*b+nz*a);
      rgb.push(col.r,col.g,col.b);
      finish.push(style,light);
      const u=st.getX(i),v=st.getY(i);
      if((style===3 || style===4) && nz<0)
        uv.push(.004+.992*u,style===3?.756-shop*.25+v*.238:.012+v*.481);
      else{
        if(style===3||style===4)finish[finish.length-2]=0;
        uv.push((u*(nx?d:w)+x)*.47,(v*(n.getY(i)?d:h)+z)*.47);
      }
    }
  }
  function planter(x,z){
    box(x,.265,z,.76,.53,.69,0xb9afa1,1);
    box(x,.535,z,.69,.018,.63,0x363027);
    let seed=Math.abs(x)*7309|0;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    for(let j=0;j<72;j++){
      const a=j*2.4,b=Math.cos(a),c=Math.sin(a),span=.16+.42*rand();
      const height=.41+(1.-span)*(.48+rand()*.82);
      const start=xyz.length/3;
      col.set([0x637245,0x395637,0x586236,0x7c8a45][j%4]).multiplyScalar(.7+.65*rand());
      for(const [t,g,tip] of [[0,0,0],[.64,.071,0],[.69,-.071,0],[1,0,-.21*rand()]]){
        xyz.push(centre+x+b*span*t-c*g,.54+height*t+tip,z+c*span*t+b*g);
        norm.push(b*.8,.6,c*.8);
        rgb.push(col.r*t,col.g*t,col.b*t);
        uv.push(0,0);finish.push(0,.09);
      }
      for(const i of [0,1,2,1,3,2,0,2,1,1,2,3])index.push(start+i);
    }
  }
  build(box,planter);
  cube.dispose();
  const g=new T.BufferGeometry();
  for(const [k,data,size] of [["position",xyz,3],["color",rgb,3],["normal",norm,3],["uv",uv,2],["finish",finish,2]])
    g.setAttribute(k,new T.Float32BufferAttribute(data,size));
  g.setIndex(index);
  return g;
}

function storefront(T,shop,glass){
  const graphite=0x302f2a,oak=0xc89565,brass=0xa48a59,white=0xe9e4d6;
  const eave=shop?3.76:3.52,front=shop?62.1:62.7;
  const centre=shop?19.5:-18;
  return shopGeometry(T,shop,(box,planter)=>{
    const timber=(x,y,z,w,h,d,amount=.08)=>box(x,y,z,w,h,d,oak,2,amount);
    const lamp=(x,y,z,w,h,d)=>box(x,y,z,w,h,d,0xffe4ae,6,1);
    // One glazing sheet behind actual transoms and door pulls.
    function windows(x,y,z,w,h,bays){
      const offset=glass.position.length/3;
      for(const [dx,dy] of [[1,-1],[-1,-1],[-1,1],[1,1]])
        glass.position.push(centre+x+dx*w/2,y+dy*h/2,z);
      for(const k of [0,1,2,2,3,0])glass.index.push(offset+k);
      for(let i=0;i<=bays;i++)box(x-w/2+i*w/bays,y,z,.08,h,.124,graphite);
      for(const side of [-1,1])box(x,y+side*h/2,z,w,.095,.14,graphite);
    }
    // The near edge sits flush against the far footpath at z = 58.
    box(0,-.114,64.5,shop?19:20,.235,13,0xb7b5a8,5);
    box(0,.078,66.05,17.22,.15,8.9,0x65594e,1);
    box(0,1.91,70.22,16.8,3.66,.22,0xb09a7c,1,.33);
    for(const sign of [-1,1]){
      box(sign*8.3,1.9,66.18,.26,3.6,8.3,white,1);
      box(sign*8.44,.18,66.21,.084,.28,8.2,graphite);
      for(let i=0;i<16;i++)box(sign*8.45,1.97,63.04+.32*i,.21,3.25,.093,oak,2);
    }
    for(const x of shop?[-7.1,-2.24,1.97,6.43]:[-7.98,-1.94,4.1,7.75])planter(x,60.1);
    box(0,eave-.04,65.15,17.42,.18,10.6,0x92725b,2,.12);
    box(0,eave+.12,65.15,17.55,.15,10.81,graphite);
    box(0,eave-.19,59.87,17.46,.26,.16,graphite);
    lamp(0,eave-.231,60.02,17.12,.045,.064);
    for(const x of [-7.92,-2.87,2.9,7.92]){
      box(x,eave/2,60.89,.14,eave,.14,graphite);
      lamp(x,eave-.146,60.5,.73,.027,.12);
    }
    windows(0,eave/2+.03,front,16.42,eave-.29,10);
    box(0,2.59,front,16.46,.071,.16,graphite);
    for(const side of [-1,1])box(side*.105,1.3,front-.108,.041,.83,.063,brass);
    box(0,.046,front-.73,3.65,.086,1.34,0x8b8176,1);
    for(const side of [-1,1])box(side*1.07,1.47,front-.087,.094,2.75,.12,brass);
    lamp(0,2.82,front-.16,2.15,.043,.095);
    if(shop){
      // Recessed reading room with a screen of staggered cedar fins.
      box(0,4.04,65.39,17.52,.52,10.26,white,1);
      box(0,6.03,69.73,16.62,3.6,.2,0x807062,1,.14);
      for(const side of [-1,1])box(side*8.14,5.93,65.94,.5,3.61,8.1,white,1);
      windows(0,5.99,61.94,15.94,3.24,9);
      box(0,7.85,65.44,17.66,.53,10.37,white,1);
      box(0,8.145,65.45,17.72,.072,10.44,graphite);
      for(let i=0;i<46;i++){
        const x=i*.36-8.1;
        if(x>1.53 && x<5.75)continue;
        box(x,5.95,61.42,.099,3.33,.52,oak,2,0,-.51);
      }
      // The projecting white stone portal and timber soffit.
      for(const x of [-7.94,7.94])box(x,3.91,61.08,.65,7.56,1.62,white,1);
      lamp(0,7.543,61.22,15.57,.073,.1);
      for(const [y,back] of [[.32,64.3],[4.42,64.91]]){
        for(const x of [-5.34,.06,5.46]){
          const z=y<1 && x===.06?68.7:back;
          box(x,y+1.26,z,5.27,2.52,.42,0xffffff,4,.63);
          timber(x,y-.08,z,5.27,.18,.42);
          for(let i=0;i<=4;i++)timber(x-2.62+1.31*i,y+1.26,z-.24,.066,2.52,.17,.41);
          lamp(x,y+2.58,z-.31,5.1,.05,.045);
        }
      }
      for(const x of [-5.6,-2.45,2.45,5.6]){
        timber(x,.5,63.22,2.26,.84,.81,.47);
        box(x,.98,63.22,2.39,.13,.88,0xe1d2b7,1,.53);
      }
      for(let i=0;i<18;i++)timber(-7.42+i*.25,1.84,61.8,.16,3.41,.25);
      box(-5.27,2.44,61.57,4.36,1.09,.19,0xffffff,3,.62);
    }else{
      // A timber lantern pulls daylight into the lower café roof.
      box(-.72,4.23,66.45,13.84,1.13,6.35,0x66533c,2,.51);
      lamp(-.72,4.62,63.21,13.58,.096,.042);
      windows(-.72,4.23,63.04,13.66,.97,15);
      box(-.72,4.93,66.42,14.91,.33,7.99,graphite);
      for(let i=0;i<12;i++)box(-.72,5.12,62.56+.698*i,14.89,.056,.041,0x585950);
      for(let i=0;i<30;i++)timber(-8.09+i*.55,eave-.19,61.56,.088,.147,3.14);
      for(let i=0;i<23;i++)timber(3.2+i*.214,1.73,62.46,.163,3.34,.27);
      box(5.56,2.32,62.17,4.64,1.16,.17,0xffffff,3,.64);
      timber(-3.95,.68,64.38,5.66,1.05,.85,.45);
      box(-3.95,1.24,64.38,5.79,.09,.94,white,1,.48);
      for(let j=0;j<3;j++){
        const x=-5.62+j*.48;
        box(x,1.51,64.13,.39,.46,.41,0x353638,0,.64);
        box(x,1.77,64.13,.41,.085,.44,brass,0,.61);
      }
      for(let j=0;j<5;j++){
        box(-4.02+j*.62,.38,63.5,.05,.55,.05,graphite);
        timber(-4.02+j*.62,.68,63.5,.35,.072,.35,.25);
      }
      for(let i=0;i<3;i++){
        timber(-2.11,1.45+i*.55,66.3,9.5,.069,.44,.31);
        lamp(-2.11,1.4+i*.55,66.18,9.36,.022,.06);
        for(let j=0;j<23;j++)box(-6.54+j*.39,1.61+i*.55,66.19,.18,.23,.18,
          [0xdaceac,brass,graphite][(j+i)%3],0,.42);
      }
      for(let j=0;j<6;j++){
        const x=-6.21+1.55*j;
        box(x,2.92,63.72,.022,.86,.022,graphite);
        box(x,2.45,63.72,.41,.17,.41,brass,0,.32);
        lamp(x,2.34,63.72,.32,.074,.32);
      }
    }
    // Street-side furniture remains behind the public footpath.
    for(const x of shop?[-5.03,4.12]:[-6.38,-3.55,2.31,5.71]){
      if(shop){
        timber(x,.49,59.92,3.12,.12,.56);
        for(const end of [-1,1])box(x+end*1.25,.22,59.92,.23,.44,.46,graphite);
        continue;
      }
      box(x,.731,60.23,.83,.075,.78,white,1);
      box(x,.35,60.23,.096,.7,.096,graphite);
      box(x,.028,60.23,.46,.052,.46,graphite);
      for(const end of [-1,1]){
        const seat=x+end*.78;
        timber(seat,.46,60.23,.46,.07,.51);
        timber(seat+end*.22,.74,60.23,.054,.35,.51);
        for(const dz of [-.21,.21])for(const dx of [-.18,.18])
          box(seat+dx,.228,60.23+dz,.038,.45,.038,graphite);
      }
    }
  });
}

function shopsMaterial(T,daylight,stone,grain,atlas){
  const m=new T.MeshBasicMaterial({vertexColors:true});
  m.name="street-frontage-stock";
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms,{fStone:{value:stone},fWood:{value:grain},fPrint:{value:atlas}});
    const shared=`
      varying vec2 merch,stockUv;
      varying vec3 pointF,faceF;
      uniform vec3 gardenSky,gardenRay,gardenSun;
      uniform float gardenNight,gardenAmbient,gardenSunPower;
    `;
    s.vertexShader=shared+"attribute vec2 finish;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      merch=finish;stockUv=uv;pointF=position;faceF=normal;
    `);
    s.fragmentShader=shared+"uniform sampler2D fWood,fStone,fPrint;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float typeF=merch.x;
      vec3 c=diffuseColor.rgb;
      float cafe=1.-step(0.,pointF.x);
      float side=abs(pointF.x-mix(19.5,-18.,cafe));
      float inside=smoothstep(61.96+cafe*.6,62.46+cafe*.6,pointF.z);
      float edge=3.76-.24*cafe;
      float shadeF=inside;
      float floorF=pointF.y;
      if(pointF.y>edge){
        shadeF*=1.-smoothstep(.02,1.,abs(faceF.y));
        floorF-=edge;
      }
      if(typeF>.5 && typeF<1.5){
        c*=.5+.79*texture2D(fStone,stockUv).rgb;
        vec2 joints=vec2((pointF.z+pointF.x)*.43,pointF.y*.78);
        vec2 cut=abs(fract(joints+.5)-.5)/max(vec2(.0001),fwidth(joints));
        if(abs(faceF.y)<.2)c*=mix(.72,1.,smoothstep(0.,.65,min(cut.x,cut.y)));
      }else if(typeF>1.5 && typeF<2.5){
        c*=.43+.88*texture2D(fWood,stockUv).rgb;
      }else if(typeF>2.5 && typeF<4.5){
        c*=texture2D(fPrint,stockUv).rgb;
      }else if(typeF>4.5 && typeF<5.5){
        vec2 p=pointF.xz*vec2(.96,1.72);
        vec2 seam=abs(fract(p+.5)-.5)/max(vec2(.001),fwidth(p));
        c*=mix(.71,1.,smoothstep(0.,.56,min(seam.x,seam.y)))*(.62+.51*texture2D(fStone,p*.47).rgb);
        // Project each roof's overhang onto the pavement in the sun's direction.
        vec2 trace=pointF.xz+gardenRay.xz*edge/max(.06,gardenRay.y);
        shadeF=smoothstep(59.22,60.41,trace.y)*(1.-smoothstep(8.23,9.22,abs(trace.x-mix(19.5,-18.,cafe))));
        c*=1.-.45*smoothstep(59.5,61.81,pointF.z);
        // Short soft contact shadows keep benches and chairs grounded.
        float localX=pointF.x-mix(19.5,-18.,cafe);
        vec4 dx=abs(vec4(localX)-mix(vec4(-5.03,4.12,-5.03,4.12),vec4(-6.38,-3.55,2.31,5.71),cafe));
        float lateral=min(min(dx.x,dx.y),min(dx.z,dx.w));
        vec2 gap=vec2(max(0.,lateral-mix(1.28,.76,cafe)),pointF.z-mix(59.92,60.23,cafe));
        c*=.56+.44*smoothstep(.0,.58,length(gap));
      }
      vec3 sky=mix(vec3(.7,.82,.92),gardenSky,.29)*gardenAmbient;
      float direct=max(dot(faceF,gardenRay),0.)*(1.-.93*shadeF);
      float occlusion=1.-.43*shadeF;
      if(faceF.y<.1)occlusion*=.52+.48*smoothstep(0.,.69,floorF);
      vec3 light=(sky*(.48+.2*faceF.y)*occlusion+.81*gardenSun*gardenSunPower*direct)*(1.-.61*gardenNight);
      float lamp=merch.y*(.63+.44*gardenNight);
      if(typeF>5.5)lamp+=1.63;
      float soffit=abs(pointF.y-edge+.3);
      float glow=exp(-soffit*1.77-abs(pointF.z-61.)*.69);
      lamp+=.61*glow*gardenNight;
      if(typeF>4.5 && typeF<5.5)
        lamp+=.22*gardenNight*(1.-smoothstep(.3,3.2,abs(pointF.z-62.1)))*(1.-smoothstep(6.,8.5,side));
      diffuseColor.rgb=c*(light+lamp*vec3(1.,.72,.43));
    `);
  };
  return m;
}

function glazingMaterial(T,daylight,surroundings){
  const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false});
  m.name="street-frontage-glass";
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms,{fPanorama:{value:surroundings}});
    s.vertexShader="varying vec3 sightF;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      sightF=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
    `);
    s.fragmentShader=`
      uniform sampler2D fPanorama;
      uniform vec3 gardenSky;
      uniform float gardenAmbient,gardenNight;
      varying vec3 sightF;
    `+s.fragmentShader.replace("#include <color_fragment>",`
      vec3 r=normalize(sightF)*vec3(1.,1.,-1.);
      vec2 st=vec2(fract(atan(r.z,-r.x)/6.283185+.99999),asin(r.y)/3.141593+.5);
      vec3 reflected=texture2D(fPanorama,st).rgb*gardenAmbient;
      float fadeF=pow(1.-abs(r.z),4.);
      diffuseColor.rgb=mix(reflected*vec3(.60,.78,.82),gardenSky,.19)*(1.-.68*gardenNight);
      diffuseColor.a=.30-.19*gardenNight+.47*fadeF;
    `);
  };
  return m;
}

export function avenueFrontage(T,root,{daylight,materials,textures,stone,grain,surroundings}){
  const extent=new T.Box3(new T.Vector3(-28,-.3,58+root.position.z),new T.Vector3(29,8.28,71+root.position.z));
  let built=false;
  return (_eye,_now,_reduced,frustum)=>{
    if(built || (frustum && !frustum.intersectsBox(extent)))return;
    const atlas=shopAtlas(T),glass={position:[],index:[]};
    textures.push(atlas);
    const stock=shopsMaterial(T,daylight,stone,grain,atlas);
    const panes=glazingMaterial(T,daylight,surroundings);
    materials.push(stock,panes);
    for(const shop of [0,1]){
      const building=new T.Mesh(storefront(T,shop,glass),stock);
      building.name=shop?"avenue-bookshop":"avenue-cafe";
      building.raycast=()=>{};
      root.add(building);
    }
    const facade=new T.BufferGeometry();
    facade.setAttribute("position",new T.Float32BufferAttribute(glass.position,3));
    facade.setIndex(glass.index);
    const windows=new T.Mesh(facade,panes);
    windows.name="avenue-windows";windows.raycast=()=>{};root.add(windows);
    built=true;
  };
}
