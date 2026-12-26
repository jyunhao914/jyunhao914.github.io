import {waterView,waterOptics,waterCurrent,waterResponse,waterBed} from "./water-response.js?v=stride152";
import {glasshousePlants} from "./garden-tropics.js?v=alive137";
import {flowerBed} from "./garden-blossom.js?v=stride152";
import {gardenShader} from "./garden-lighting.js?v=garden84";

// Both buildings use the same joinery, limestone and lighting as the museum.
// Their walls and the accessible paving share the garden's collision map.
export function buildWings(T,root,kit){
  const {block,barrier,ashlar,pale,timber,dark,bronze,lampLens,material,materials,textures,lamps}=kit;
  const {glass:window,views}=kit.envelope;
  const white=material({color:0xeee8d8,roughness:.86});
  const copper=material({color:0xaa552a,roughness:.52});
  const glass=material({color:0xb2d7d2,roughness:.15,transparent:true,opacity:.16,
    depthWrite:false,side:T.DoubleSide});
  function sign(x,y,z,title,sub,w){
    const c=document.createElement("canvas");c.width=1024;c.height=256;
    const g=c.getContext("2d");
    g.fillStyle="#142f2e";g.fillRect(0,0,1024,256);
    g.fillStyle="#efb875";g.fillRect(38,31,6,194);
    g.font='600 106px system-ui,sans-serif';g.fillStyle="#fff5df";g.textAlign="center";
    g.fillText(title.split("").join(" "),525,138);
    g.fillStyle="#efbc80";g.font="500 35px system-ui,sans-serif";g.fillText(sub,525,211);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const m=new T.MeshBasicMaterial({map,toneMapped:false});materials.push(m);textures.push(map);
    const board=new T.Mesh(new T.PlaneGeometry(w,w*.25),m);board.position.set(x,y,z);
    board.rotation.y=Math.PI/2;root.add(board);return board;
  }
  function path(x,z,width,depth){
    const horizontal=width>depth,n=Math.ceil(Math.max(width,depth)/1.5);
    for(let i=0;i<n;i++){
      const f=(i+.5)/n-.5;
      block(pale,x+(horizontal?f*width:0),-.074,z+(horizontal?0:f*depth),
        horizontal?width/n-.008:width,.144,horizontal?depth:depth/n-.008,.92+.053*Math.cos(3.17*i));
    }
  }
  for(const z of [6,-46])path(44.8,z,50.8,3.2);
  for(const x of [30,51,69])path(x,-20,2.4,48.8);
  path(40.5,-33,18.6,2.2);
  for(const z of [6,-46])for(let x=23;x<69;x+=8){
    const Z=z+(z===6?1.85:-1.85);
    block(bronze,x,.175,Z,.13,.48,.13);block(lampLens,x,.38,Z,.14,.069,.14);
    lamps.push([x,Z]);barrier(x,Z,.13,.13);
  }
  // Reflect the actual cypress stand and gallery deck. At aerial distances
  // the shared capture fades to the same moving sky as the foreground pool.
  const lakeBed=waterBed(T,kit.ground,40,-2,19,12,-.208,1);
  textures.push(lakeBed);
  const pond=new T.ShaderMaterial({
    uniforms:{...kit.daylight.uniforms,...waterView(T),canopy:{value:kit.surroundings},bedMap:{value:lakeBed}},
    vertexShader:`varying vec3 worldPoint;varying vec2 bankUv;
      void main(){worldPoint=(modelMatrix*vec4(position,1.)).xyz;bankUv=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);}`,
    fragmentShader:gardenShader+waterOptics+waterCurrent+waterResponse+`
      varying vec3 worldPoint;
      varying vec2 bankUv;
      uniform sampler2D canopy,bedMap;
      void main(){
        vec3 eye=normalize(cameraPosition-worldPoint);
        vec2 p=worldPoint.xz;
        float t=parkWind.w,footprint=length(fwidth(p));
        float depth=max(0.,(texture2D(bedMap,bankUv).r*255.-40.)*.003);
        float shelter=smoothstep(.004,.26,depth);
        float fine=1.-smoothstep(.01,.11,footprint);
        vec2 D=parkWind.xy;
        float alongWind=dot(p,D);
        vec2 drift=D*parkWind.z;
        vec3 gust=current(.83*p-.25*t*drift);
        vec3 ripple=current(mat2(6.2,4.6,-4.6,6.2)*(p-.39*t*drift)+gust.xy*1.71);
        vec3 capillary=current(38.*p+1.53*ripple.xy-t*vec2(1.4,2.2));
        float fetch=dot(p,vec2(2.3,3.9))+.92*gust.y;
        float wake=dot(p,vec2(-7.,4.9))+2.4*gust.z;
        vec2 slope=vec2(.42,.79)*.008*sin(fetch-4.6*t)+
          vec2(-.86,.52)*.007*sin(wake-7.13*t)+D*.009*sin(alongWind*14.-t*9.3+ripple.z);
        slope+=(ripple.xy-.5)*.021+fine*(capillary.xy-.5)*.016;
        slope*=(.23+.77*shelter)*(.32+parkWind.z*1.12)*(.69+.57*gust.x);
        vec3 rain=rainWave(p,footprint);
        vec3 N=normalize(vec3(slope.x+.075*rain.x,1.,slope.y+.075*rain.y));
        vec3 ray=reflect(-eye,N);
        vec2 q=mat2(-.407,-.913,.913,-.407)*ray.xz;
        vec2 uv=crownRay(vec2(fract(atan(q.y,-q.x)/6.283185),asin(clamp(ray.y,-1.,1.))/3.141593+.5));
        vec4 shore=shoreView(worldPoint,ray);
        vec3 trees=shore.a>.999?shore.rgb:mix(gardenRadiance(texture2D(canopy,uv,.44).rgb,ray,uv),shore.rgb,shore.a);
        float grazing=waterFresnel(dot(N,eye));
        vec3 through=refract(-eye,N,.751);
        float path=depth/max(.1,-through.y);
        vec2 bottom=p+through.xz*path;
        vec3 silt=current(bottom*14.5);
        float fleck=.41+.44*silt.y+.34*gust.z+.25*fine*capillary.y;
        float glint=pow(clamp(dot(ray,gardenRay),0.,1.),380.)*gardenSunPower;
        float shallows=exp(-path*10.);
        vec3 tint=mix(vec3(.014,.043,.036),vec3(.135,.097,.047)*fleck,shallows);
        float contact=smoothstep(.001,.055,depth);
        vec3 water=tint*gardenAmbient*(.52+.39*gust.z+.21*silt.z)*(.33+.67*contact);
        float scatter=(.061+.068*gust.x)*shelter;
        water=mix(water,trees*(.72+.28*contact),grazing+(1.-grazing)*scatter);
        water+=gardenSun*.69*glint*contact+gardenAmbient*rain.z*vec3(.11,.15,.17);
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  materials.push(pond);
  const surface=new T.Mesh(new T.PlaneGeometry(19,12),pond);
  surface.rotation.x=-Math.PI/2;surface.position.set(40,-.208,-2);
  surface.name="cypress-pond";root.add(surface);
  for(let i=0;i<14;i++)block(timber,31.25+i*.22,-.061,-2,.215,.155,3.6,.89+.11*Math.cos(i));
  for(const z of [-3.65,-.35]){
    block(bronze,32.63,.42,z,2.93,.043,.047);
    for(const x of [31.25,32.62,34])block(bronze,x,.04,z,.06,.83,.06);
  }
  path(-23.25,-7,7.9,5.6);
  path(-22.65,-36,6.7,4.4);

  // Recessed glazed sports entrance under a cantilevered timber canopy.
  const court=-7;
  barrier(-39.5,court,22.8,28,8.7);
  block(ashlar,-39.6,3.95,court,23,8.4,28);
  // Keep the exterior plane behind the door pulls. Each face uses the
  // same glass and shared reflection budget as the gallery across the path.
  views.register("E",-27.927,court-13.44,court+13.44,.035,7.73);
  for(let j=-12;j<12;j++)for(let k=0;k<2;k++){
    const bottom=k?3.93:.035,top=k?7.73:3.91;
    block(window,-27.90,(top+bottom)/2,court+(j+.5)*1.12,.05,top-bottom,1.10,10+3.5*Math.cos(5*j+k));
  }
  block(bronze,-27.84,3.92,court,.11,.087,26.88,.72);
  for(let j=-12;j<=12;j++){
    block(bronze,-27.84,3.86,court+j*1.12,.12,7.72,.066);
    if(Math.abs(j)<4)continue;
    for(const offset of [-.26,.26])block(timber,-27.56,4.22,court+j*1.12+offset,.55,7.43,.13,.92+.1*Math.sin(j),true);
  }
  for(const side of [-1,1]){
    for(const y of [.56,3.92,7.81])
      block(bronze,-27.78,y,court+side*8.65,.2,.118,9.2,.64);
    block(ashlar,-27.59,3.97,court+side*13.86,1.37,8.14,.82);
    views.register(side<0?"N":"S",court+side*14.068,-50,-29,4.35,7.25);
    for(let i=0;i<21;i++)
      block(window,-49.5+i,5.8,court+side*14.06,.98,2.9,.12,i%7+.61);
    for(const y of [4.32,7.28])block(bronze,-39.5,y,court+side*14.13,21.13,.085,.27);
    for(let i=0;i<22;i++)block(bronze,-50+i,5.8,court+side*14.16,.08,2.94,.11);
    block(timber,-27.2,1.89,court+side*3.09,1.65,3.9,1.63,.91,true);
    barrier(-27.25,court+side*3.09,1.6,1.63);
    block(lampLens,-26.35,1.87,court+side*2.64,.026,3.45,.056);
    block(bronze,-27.55,1.37,court+side*.23,.12,1.04,.048);
    block(white,-27.8,1.27,court+side*1.18,.016,.025,2.24);
  }
  block(bronze,-39.18,8.18,court,24.86,.32,29.42);
  for(const side of [-1,1]){
    block(bronze,-39.18,8.41,court+side*14.47,24.47,.16,.074,.66);
    block(bronze,-39.18+side*12.2,8.41,court,.074,.16,28.90,.66);
  }
  for(let i=0;i<5;i++){
    for(const side of [-1,1]){
      block(bronze,-39.3,8.49,court-10+i*5+side*1.11,15.17,.28,.068,.74);
      block(bronze,-39.3+side*7.51,8.49,court-10+i*5,.08,.28,2.19,.74);
    }
    block(window,-39.3,8.46,court-10+i*5,15,.27,2.2);
    for(let j=0;j<10;j++)block(bronze,-46.5+j*1.6,8.61,court-10+i*5,.06,.045,2.26);
  }
  block(timber,-26,3.95,court,4.3,.24,9.65);
  block(bronze,-25.96,4.26,court,4.48,.54,9.78);
  for(let i=0;i<4;i++)block(lampLens,-24.65-i*.76,3.818,court,.047,.03,7.58);
  const sports=sign(-23.71,4.25,court,"運動中心","S P O R T S   C E N T R E",4.55);
  sports.name="sports-centre";
  path(-27.64,-7,.87,4.45);
  for(let j=-3;j<=3;j++)block(copper,-25.05,-.001,court+j*.13,3.6,.014,.059);

  // Walk-in conservatory with a clear central aisle and a pitched glass roof.
  const hall=-36;
  block(pale,-36.55,-.091,hall,21.35,.18,16.08);
  for(const side of [-1,1]){
    const z=hall+8*side;
    block(glass,-36.5,2.31,z,21,4.68,.035);
    block(ashlar,-36.5,.256,z,21,.56,.24);
    barrier(-36.5,z,21,.2);
    block(glass,-26,2.31,hall+side*4.8,.035,4.68,6.4);
    barrier(-26,hall+side*4.8,.22,6.4);
    block(bronze,-26,2.37,hall+side*1.6,.19,4.86,.21);
    for(let j=1;j<4;j++)block(bronze,-26,2.34,hall+side*(1.6+j*1.6),.12,4.68,.085);
    const panel=new T.Mesh(new T.BoxGeometry(21.35,.044,8.72),new T.MeshStandardMaterial({
      color:0xace5e0,transparent:true,opacity:.205,depthWrite:false,roughness:.1}));
    materials.push(panel.material);
    panel.rotation.x=side*Math.atan2(3,8);panel.position.set(-36.5,6.1,hall+4*side);root.add(panel);
    for(let i=0;i<=10;i++){
      const x=-26-i*2.1;
      block(bronze,x,2.31,z,.114,4.68,.139);
      const rafter=new T.Mesh(new T.BoxGeometry(.14,.17,8.76),
        new T.MeshStandardMaterial({color:0x344239}));
      materials.push(rafter.material);rafter.rotation.x=panel.rotation.x;
      rafter.position.set(x,6.1,hall+4*side);root.add(rafter);
    }
    for(let i=0;i<5;i++)block(bronze,-36.5,7.6-.75*i,hall+2*i*side,21.3,.093,.091);
    for(let i=0;i<4;i++){
      const z1=hall+side*(1+i*2);
      block(bronze,-47,(7.6-.375*Math.abs(z1-hall))*.5,z1,.13,7.6-.375*Math.abs(z1-hall),.1);
    }
    for(const x of [-28,-34,-40,-46])block(timber,x,2.28,z-side*.15,.28,4.67,.23,1,true);
  }
  block(glass,-47,2.31,hall,.04,4.68,16);barrier(-47,hall,.15,16);
  block(bronze,-26,4.51,hall,.25,.41,16.55);
  block(glass,-26,3.94,hall,.05,.86,3.22);
  block(bronze,-26,3.5,hall,.21,.13,3.49);
  for(const x of [-26,-47]){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute([x,4.6,hall-8,x,4.6,hall+8,x,7.6,hall],3));
    g.setAttribute("color",new T.Float32BufferAttribute(Array(9).fill(1),3));g.computeVertexNormals();
    root.add(new T.Mesh(g,glass));
  }
  sign(-25.82,4.23,hall,"室內花園","G L A S S H O U S E",3.75);
  const plots=[];
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const x=-30-i*6.25,z=hall+side*3.83;
    plots.push([x,z,4.5,3.21]);barrier(x,z,4.5,3.21);
    for(const dx of [-1.83,1.83]){
      block(bronze,x+dx,.34,z-side*1.78,.068,.73,.068);
      block(lampLens,x+dx,.62,z-side*1.78,.11,.1,.11);
    }
  }
  flowerBed(T,root,kit,plots);
  glasshousePlants(T,root,kit);
  const door=new T.Mesh(new T.PlaneGeometry(4.6,3.82),new T.MeshBasicMaterial({visible:false,side:T.DoubleSide}));
  door.name="sports-door";door.rotation.y=Math.PI/2;door.position.set(-27.52,1.91,court);
  materials.push(door.material);root.add(door);
  return [door,sports];
}
