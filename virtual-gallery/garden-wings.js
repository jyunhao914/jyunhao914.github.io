import {sportsRoof,conservatory} from "./district-roofs.js?v=retry185";
import {waterView,waterOptics,waterCurrent,waterResponse,waterExposure,waterBed} from "./water-response.js?v=nature200";
import {glasshousePlants} from "./garden-tropics.js?v=nature200";
import {flowerBed} from "./garden-blossom.js?v=nature200";
import {gardenShader} from "./garden-lighting.js?v=retry185";

// Frame the real stand of trees through a circular opening. The screen
// stands just inside the glazing so its reveal reads from both sides.
function moonWindow(T,root,{block,material,ashlar,timber,bronze},hall){
  const square=new T.Shape();
  square.moveTo(-2,-2);square.lineTo(2,-2);square.lineTo(2,2);square.lineTo(-2,2);square.closePath();
  const eye=new T.Path();
  eye.absarc(0,0,1.72,0,2*Math.PI,true);square.holes.push(eye);
  const rim=new T.Shape();
  rim.absarc(0,0,1.76,0,2*Math.PI,false);
  const reveal=new T.Path();
  reveal.absarc(0,0,1.65,0,2*Math.PI,true);rim.holes.push(reveal);
  function inset(shape,depth,finish){
    const g=new T.ExtrudeGeometry(shape,{curveSegments:48,depth,bevelSegments:2,
      bevelThickness:.009,bevelSize:.009});
    const face=new T.Mesh(g,finish);
    face.rotation.y=Math.PI/2;face.position.set(-46.9,2.34,hall);
    root.add(face);
  }
  inset(square,.092,material({vertexColors:false,color:0xeeddbd,map:ashlar.map,roughness:.92}));
  inset(rim,.17,material({vertexColors:false,color:0xa47c57,map:timber.map,roughness:.68}));
  for(const side of [-1,1]){
    const z=hall+side*3.4;
    block(ashlar,-46.86,2.34,z,.107,4,2.8,1.13);
    for(let j=0;j<=7;j++){
      const post=j===0||j===7;
      block(timber,-46.758,2.34,hall+side*(2+j*.4),post?.15:.055,4.18,post?.126:.036,1.41,true);
    }
    for(let i=1;i<10;i++)block(timber,-46.762,.34+i*.4,z,.06,.033,2.8,1.54);
    for(let j=0;j<6;j++)block(timber,-46.87,2.34,hall+side*(5.14+.5*j),.102,4.08,.063,1.35,true);
  }
  block(bronze,-46.821,.15,hall,.29,.3,15.87);
  for(const y of [.34,4.34])block(timber,-46.813,y,hall,.25,.134,15.87,1.26);
}

// Leaf margins sit just millimetres above the pond. The coarse light
// atlas has insufficient depth precision there. Stamp their footprints
// once in the same UV frame as the bed, without any extra draw passes.
function lilyShelter(T,surface,pads){
  const {width,height}=surface.image,w=width*2,h=height*2;
  // Rasterise the same slit and scalloped margin as the leaf mesh.
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const g=canvas.getContext("2d");
  g.fillStyle="white";g.strokeStyle="white";g.lineJoin="round";
  g.lineWidth=1.25;
  for(const {x,z,rim} of pads){
    const u=(x-40)*32+w*.5,v=(-2-z)*32+h*.5;
    g.beginPath();g.moveTo(u,v);
    for(const [dx,dz] of rim)g.lineTo(u+dx*32,v-dz*32);
    g.closePath();g.fill();g.stroke();
  }
  const rgba=g.getImageData(0,0,w,h).data;
  const values=new Uint8Array(w*h);
  for(let i=0;i<values.length;i++)values[i]=rgba[4*i+3];
  const map=new T.DataTexture(values,w,h,T.RedFormat);
  map.minFilter=map.magFilter=T.LinearFilter;
  map.name="water-lily-shelter";map.needsUpdate=true;
  return map;
}

// Both buildings use the same joinery, limestone and lighting as the museum.
// Their walls and the accessible paving share the garden's collision map.
export function buildWings(T,root,kit){
  const {block,barrier,ashlar,pale,timber,dark,bronze,lampLens,material,materials,textures,lamps}=kit;
  const {glass:window,views}=kit.envelope;
  const white=material({color:0xeee8d8,roughness:.86});
  const copper=material({color:0xaa552a,roughness:.52});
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
      // Continuous walking surface. Filter the 8 mm mortar joints in
      // screen space instead of exposing strips of turf between slabs.
      block(pale,x+(horizontal?f*width:0),-.074,z+(horizontal?0:f*depth),
        horizontal?width/n:width,.144,horizontal?depth:depth/n,.92+.053*Math.cos(3.17*i),false,horizontal?"x":"z");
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
  const pads=root.getObjectByName("cypress-water-garden")?.userData.pads??[];
  const leafCover=lilyShelter(T,lakeBed,pads);
  textures.push(lakeBed,leafCover);
  const pond=new T.ShaderMaterial({
    uniforms:{...kit.daylight.uniforms,...waterView(T),canopy:{value:kit.surroundings},bedMap:{value:lakeBed},leafCover:{value:leafCover}},
    vertexShader:`varying vec3 worldPoint;varying vec2 bankUv;
      void main(){worldPoint=(modelMatrix*vec4(position,1.)).xyz;bankUv=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);}`,
    fragmentShader:gardenShader+waterOptics+waterCurrent+waterResponse+waterExposure+`
      varying vec3 worldPoint;
      varying vec2 bankUv;
      uniform sampler2D canopy,bedMap,leafCover;
      void main(){
        vec3 eye=normalize(cameraPosition-worldPoint);
        vec2 p=worldPoint.xz;
        float t=parkWind.w,footprint=length(fwidth(p));
        float depth=max(0.,(texture2D(bedMap,bankUv).r*255.-40.)*.003);
        float pad=texture2D(leafCover,bankUv).r*(1.-smoothstep(.057,.18,footprint));
        float shelter=smoothstep(.004,.26,depth)*(1.-pad);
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
        vec2 exposure=waterExposure(worldPoint);
        vec3 rain=rainWave(p,footprint)*(1.-pad);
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
        // Submerged stones and organic deposits stay anchored to the bed.
        // Only the refracted sightline walks across them as the water moves.
        vec3 silt=current(bottom*14.5);
        vec3 sediment=current(bottom*2.7);
        float contact=smoothstep(.001,.065,depth);
        float glint=pow(clamp(dot(ray,gardenRay),0.,1.),380.)*gardenSunPower;
        float pebbles=.45+1.1*silt.y+.21*sediment.z;
        if(path<.32 && fine>.01){
          vec3 chips=current(bottom*76.+.44*silt.xy);
          pebbles*=1.+fine*(chips.x-.5)*1.25*(1.-smoothstep(.18,.32,path));
        }
        vec3 bed=mix(vec3(.066,.057,.022),vec3(.179,.122,.059),sediment.x)*pebbles;
        // Short paths reveal the bank. Red light attenuates first in the
        // deeper centre, where the indirect fill from the crowns dominates.
        vec3 transmission=exp(-path*vec3(9.4,6.3,7.5));
        vec3 tint=mix(vec3(.013,.040,.034)*(.72+.5*sediment.g),bed,transmission);
        vec3 water=tint*(gardenAmbient*exposure.y+.28*exposure.x*gardenSunPower*gardenSun)
          *(.43+.57*contact);
        // A near leaf shadow darkens the bed, not the reflected sky.
        float scatter=(.041+.036*gust.x)*shelter;
        water=mix(water,trees*(.69+.31*contact),grazing+(1.-grazing)*scatter);
        water+=gardenSun*.69*glint*contact*exposure.x+gardenAmbient*rain.z*vec3(.11,.15,.17);
        gl_FragColor=vec4(water*(1.-.44*pad),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  materials.push(pond);
  const surface=new T.Mesh(new T.PlaneGeometry(19,12),pond);
  surface.rotation.x=-Math.PI/2;surface.position.set(40,-.208,-2);
  surface.name="cypress-pond";root.add(surface);
  // Planks span two submerged bents. Recess the ends of the supporting
  // joists behind the fascia and bolt each rail to the outer stringer.
  for(let i=0;i<14;i++){
    const x=31.25+i*.22;
    block(timber,x,-.037,-2,.215,.107,3.6,.92+.15*Math.cos(i*2.14));
    for(const z of [-3.48,-.52])for(const dx of [-.061,.061])
      block(bronze,x+dx,.017,z,.011,.002,.011);
  }
  for(const z of [-3.65,-2,-.35])
    block(timber,32.66,-.17,z,3.02,.16,.135,.54);
  for(const z of [-3.65,-.35]){
    block(bronze,32.63,.42,z,2.93,.043,.047);
    block(timber,32.63,.461,z,2.98,.041,.083,1.06);
    for(const x of [31.25,32.62,34]){
      block(timber,x,-.435,z,.143,.685,.143,.48,true);
      block(bronze,x,.20,z,.056,.41,.056);
      block(bronze,x,.029,z,.109,.024,.108);
      block(bronze,x,.363,z,.066,.028,.066,.72);
    }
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
  sportsRoof(T,root,kit,court);
  block(timber,-26,3.95,court,4.3,.24,9.65);
  block(bronze,-25.96,4.26,court,4.48,.54,9.78);
  for(let i=0;i<4;i++)block(lampLens,-24.65-i*.76,3.818,court,.047,.03,7.58);
  const sports=sign(-23.71,4.25,court,"運動中心","S P O R T S   C E N T R E",4.55);
  sports.name="sports-centre";
  path(-27.64,-7,.87,4.45);
  for(let j=-3;j<=3;j++)block(copper,-25.05,-.001,court+j*.13,3.6,.014,.059);

  // Walk-in conservatory with a clear central aisle and a pitched glass roof.
  const hall=-36;
  conservatory(T,root,kit,hall);
  // Keep the flagstones level across the full aisle. The dark margins
  // and narrow timber inlay guide visitors without a raised threshold.
  for(let i=0;i<12;i++){
    block(pale,-25.875-(i+.5)*21.35/12,-.091,hall,21.35/12,.18,3.58,
      .91+.062*Math.cos(4.56*i),false,"x");
  }
  for(const side of [-1,1]){
    const z=hall+8*side;
    block(pale,-36.55,-.091,hall+side*5.045,21.35,.18,5.99,.79);
    block(bronze,-36.55,-.091,hall+side*1.92,21.35,.18,.26);
    block(timber,-36.55,-.012,hall+side*1.92,21.35,.034,.15,1.21);
    block(ashlar,-36.5,.256,z,21,.56,.24);
    barrier(-36.5,z,21,.2);
    barrier(-26,hall+side*4.8,.22,6.4);
    block(bronze,-26,2.37,hall+side*1.6,.19,4.86,.21);
    for(let j=1;j<4;j++)block(bronze,-26,2.34,hall+side*(1.6+j*1.6),.12,4.68,.085);
    for(let i=0;i<=10;i++){
      const x=-26-i*2.1;
      block(bronze,x,2.31,z,.114,4.68,.139);
    }
    for(let i=0;i<5;i++)block(bronze,-36.5,7.6-.75*i,hall+2*i*side,21.3,.093,.091);
    for(let i=0;i<4;i++){
      const z1=hall+side*(1+i*2);
      const postTop=7.6-.375*Math.abs(z1-hall),sill=i===0?4.34:0;
      block(bronze,-47,(postTop+sill)*.5,z1,.13,postTop-sill,.1);
    }
    for(const x of [-28,-34,-40,-46])block(timber,x,2.28,z-side*.15,.28,4.67,.23,1,true);
  }
  moonWindow(T,root,kit,hall);
  barrier(-46.88,hall,.4,16);
  block(bronze,-26,4.51,hall,.25,.41,16.55);
  block(bronze,-26,3.5,hall,.21,.13,3.49);
  sign(-25.82,4.23,hall,"室內花園","G L A S S H O U S E",3.75);
  const plots=[];
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const x=-30-i*6.25,z=hall+side*3.83;
    plots.push([x,z,4.5,3.21]);barrier(x,z,4.5,3.21);
    for(const dx of [-1.83,1.83]){
      const Z=z-side*1.78,X=x+dx;
      lamps.push([X,Z]);
      barrier(X,Z,.24,.24,.63);
      block(ashlar,X,.154,Z,.23,.31,.23,.72);
      block(lampLens,X,.459,Z,.166,.266,.166);
      for(const y of [.313,.605])block(timber,X,y,Z,.244,.04,.244,.92);
      for(const u of [-.09,.09])for(const v of [-.09,.09])
        block(bronze,X+u,.459,Z+v,.019,.268,.019);
      block(bronze,X,.459,Z,.183,.012,.183);
    }
  }
  const raisedBeds=flowerBed(T,root,kit,plots);
  glasshousePlants(T,root,kit,raisedBeds);
  const door=new T.Mesh(new T.PlaneGeometry(4.6,3.82),new T.MeshBasicMaterial({visible:false,side:T.DoubleSide}));
  door.name="sports-door";door.rotation.y=Math.PI/2;door.position.set(-27.52,1.91,court);
  materials.push(door.material);root.add(door);
  return [door,sports];
}
