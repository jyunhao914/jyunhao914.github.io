import {curtainViews} from "./curtain-reflection.js?v=sky161";
import {lights} from "./roof-lantern.js?v=lantern143";
import {lowerStairs} from "./lower-stairs.js?v=zen179";
import {gardenShader} from "./garden-lighting.js?v=touch157";
import {stairs} from "./lobby-stairs.js?v=zen179";

// Clear opening above the two southern bays of the timber screen. Distances
// along the wall are measured from the main threshold, as on the exterior.
export const westWindow={start:-5.10+4.72/3,end:-.38,sill:2.68,head:3.47};

// All dimensions are metres relative to the glazed portico (+Z faces the garden).
// Wrap the foyer, passage and upper gallery separately to retain the two light courts.
// Reuse the garden batches, textures, solar position and the actual pedestrian barriers.
export function buildEnvelope(T,root,{w,d,block,softenEdges,woodland,texture,turf,barrier,materials,daylight,surroundings,
  ashlar,concrete,exposed,timber,bronze,dark,fascia,lampLens,rand}) {
  function footprint(left,right,back,front,h) {
    barrier((left+right)/2,(back+front)/2,right-left,front-back,h);
  }
  footprint(-6.12,6.12,-16.48,-.65,5);
  for(const side of [-1,1])barrier(side*4.26,-.205,3.72,.915,4.3);
  footprint(-13.16,-6,-21.7,-5.71,4.3);
  footprint(5.89,10.91,-16.66,-4.41,4);
  footprint(-2.68,6.90,-32,-16.35,3.68);
  // The first landing sits above the soil line inside this return.
  // Exterior coordinates are relative to the glazed entrance, not the atrium.
  const stairBack=lowerStairs.back-d-.24,stairFront=-16.27;
  footprint(-6.12,-2.30,stairBack,stairFront,3.49);
  // Cut only the turf under the two roofs, including the full width of
  // the underground wall. Keep grid vertices for the grass placement pass.
  if(turf){
    const points=turf.attributes.position,indices=turf.index.array,keep=[];
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      const x=(points.getX(a)+points.getX(b)+points.getX(c))/3;
      const z=(points.getZ(a)+points.getZ(b)+points.getZ(c))/3;
      if(x<0 && x> -9 && z>stairBack && z<stairFront)continue;
      keep.push(a,b,c);
    }
    turf.setIndex(keep);
  }
  footprint(-1.25,6.96,-40.65,-31.20,7.85);
  footprint(-11.60,9.83,-49.89,-37.44,7.90);

  // The glass outer skin protects a smaller windowless exhibition volume. Reflections
  // share the entrance sky and its moving trees. Looking into the cavity reveals
  // the downstand, vertical joints and a warm, oblique cove at night.
  const views=curtainViews(T,d);
  const glass=new T.ShaderMaterial({
    name:"pavilion-courtyard-glass",
    uniforms:{...daylight.uniforms,...views.uniforms,park:{value:surroundings}},
    vertexShader:`attribute vec4 edgeRun; varying vec4 borders; varying vec3 world,axis; varying float pane;
      attribute vec3 color;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        axis=mat3(modelMatrix)*normal; pane=color.r;borders=edgeRun;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:gardenShader+views.shade+`varying vec4 borders;varying vec3 world,axis; varying float pane;
      uniform sampler2D park;
      void main(){
        vec3 eye=normalize(cameraPosition-world), n=normalize(axis);
        vec3 tangent=abs(n.z)>.5?vec3(1.,0.,0.):vec3(0.,0.,1.);
        float u=dot(world,tangent);
        vec2 edgeRun=min(borders.xy,borders.zw);
        float rim=min(edgeRun.x,edgeRun.y);
        vec2 bow=(borders.xy-borders.zw)/max(vec2(.01),borders.xy+borders.zw);
        vec2 tilt=.0035*bow*sin(1.7*pane+.6)+.00085*sin(vec2(u,world.y)*6.1+pane);
        n=normalize(n+(n.y>.8?vec3(tilt.x,0.,tilt.y):tangent*tilt.x+vec3(0.,tilt.y,0.)));
        float incidence=clamp(dot(n,eye),.03,1.);
        vec3 ray=reflect(-eye,n);
        vec2 l=mat2(-.407,-.913,.913,-.407)*ray.xz;
        vec2 uv=crownRay(vec2(fract(atan(l.y,-l.x)/6.283185),asin(clamp(ray.y,-1.,1.))/3.141593+.5));
        vec3 reflection=gardenRadiance(texture2D(park,uv,.36).rgb,ray,uv);
        // Above the real tree crowns, the horizontal rooflights see open sky.
        if(n.y>.8)reflection=mix(reflection,museumSky(ray),smoothstep(.03,.28,ray.y));
        // In an aerial view the lower hemisphere is the shaded lawn,
        // not the crown photograph. Retain the live mirror when a
        // courtyard is near enough for its own capture.
        if(abs(n.y)<.5 && ray.y<-.11){
          float below=smoothstep(.11,.52,-ray.y);
          vec3 turf=vec3(.053,.078,.047)*gardenAmbient;
          reflection=mix(reflection,turf,.78*below);
        }
        reflection=gardenView0(reflection,world,axis,ray);
        reflection=gardenView1(reflection,world,axis,ray);
        float fresnel=.202+.71*pow(1.-incidence,4.);
        float dep=.94/max(.23,incidence);
        float y=world.y-eye.y*dep;
        float h=mod(y,3.87);
        float x=u-dot(eye,tangent)*dep;
        float joint=abs(fract(x*.37)-.5);
        float edge=smoothstep(.02,.064,joint)*smoothstep(.08,.43,h);
        float light=(.58+.38*cos(x*2.32+.11))*(.68+.32*cos(.76*x));
        float cove=.26+.87*exp(-abs(h-2.97)*1.78);
        vec3 inner=vec3(.017,.032,.033)*gardenAmbient+
          vec3(1.,.65,.33)*(.038+.78*gardenNight)*light*cove*edge;
        inner*=.69+.28*sin(1.5+pane*.39)+.04*cos(63.*x);
        if(abs(n.y)<.5){
          // Light in the service cavity is intercepted by the supporting
          // ceiling and spandrel before it reaches the inner wall.
          float sill=borders.y,head=borders.w;
          // The deep eave masks the brightest reflected sky along the
          // upper edge. The soffit remains warm when seen from below.
          float shade=1.-smoothstep(.0,.18,head-.88*max(ray.y,0.));
          reflection=mix(reflection,vec3(.158,.121,.084)*(.31*gardenAmbient+.23*gardenNight),.72*shade);
          float intercept=smoothstep(-.05,.05,sill-eye.y*dep)*smoothstep(-.05,.05,head+eye.y*dep);
          float rib=abs(fract((x+.11)*5.26)-.5);
          float stripe=1.-smoothstep(.0,.028+fwidth(x)*4.,rib);
          vec3 wall=mix(vec3(.36,.30,.214),vec3(.242,.236,.201),smoothstep(.73,.77,joint*2.));
          float ambient=.31+.28*light+.36*exp(-abs(h-3.)*3.);
          wall*=ambient*(.28+.64*smoothstep(.04,.34,joint))*(1.-.26*stripe);
          vec3 ceiling=vec3(.125,.106,.083)*(.64+.36*smoothstep(.01,.05,rib));
          float coveDistance=abs(sill-eye.y*dep);
          vec3 reveals=mix(ceiling,wall,intercept);
          vec3 toe=exp(-6.*coveDistance)*vec3(.37,.212,.11)*gardenNight;
          inner=inner*vec3(.78,.82,.85)+toe+reveals*(.33*gardenAmbient+.052*gardenNight);
          // Insulated unit with a recessed bronze spacer and a black
          // ceramic frit border. Integrate the narrow highlights at distance.
          float aa=clamp(fwidth(rim),.0005,.041);
          float gasket=1.-smoothstep(.009-aa*.5,.012+aa*.5,rim);
          float rebate=1.-smoothstep(.026-aa*.5,.028+aa*.5,rim);
          float glint=(1.-smoothstep(.0005,.0018+aa,abs(rim-.020)))*min(1.,.0025/aa);
          float seal=1.-.35*exp(-18.*rim);
          inner=mix(inner*seal,vec3(.013,.012,.010),rebate);
          reflection*=mix(seal,1.,.4);
          fresnel*=1.-.87*gasket;
          inner+=vec3(.42,.346,.279)*glint*(.19+gardenAmbient);
        }
        if(n.y>.8){
          // Sightlines through an insulated unit, down to the silk baffle
          // 1.2 m below. The upper bars cast a sun-dependent penumbra on
          // it, while the lower grid and inner walls move in parallax.
          vec2 span=borders.xy+borders.zw+vec2(.036);
          vec2 centre=vec2(world.x< -5.?-7.22:world.x>5.?6.47:.44,-38.55);
          vec2 halfBox=vec2(world.x< -5.?1.11:world.x>5.?.51:3.37,2.07);
          vec2 sight=eye.xz/max(.12,eye.y);
          vec2 foot=world.xz-centre-1.17*sight;
          vec2 box=halfBox-abs(foot);
          float well=min(box.x,box.y);
          vec2 daylightBeam=gardenRay.xz/max(.12,gardenRay.y);
          vec2 projected=foot+daylightBeam*1.2;
          vec2 dims=halfBox-abs(projected);
          vec2 shadow=abs(fract((projected+halfBox)/span+.5)-.5)*span;
          float sun=smoothstep(-.041,.061,min(dims.x,dims.y))*(.42+.58*smoothstep(.003,.079,min(shadow.x,shadow.y)));
          vec2 crossbar=abs(fract((foot+halfBox)/span+.5)-.5)*span;
          float aa=clamp(fwidth(rim),.001,.09);
          float beam=smoothstep(.014-aa*.55,.031+aa*.55,min(crossbar.x,crossbar.y));
          float edgeFade=smoothstep(.0,.44,well);
          // A faint comb of micro-louvres diffuses the sun in the day
          // and reveals warm bounced light after sunset.
          float comb=.965+.035*cos(foot.y*53.)*(1.-smoothstep(.018,.080,fwidth(foot.y)));
          vec3 panel=vec3(.179,.214,.21)*gardenAmbient+vec3(.31,.299,.28)*sun*gardenSunPower*max(.0,gardenRay.y);
          panel=mix(panel,vec3(1.,.615,.259)*(.54+.16*edgeFade),gardenNight);
          panel*=(.57+.43*edgeFade)*(.45+.55*beam)*comb;
          vec3 reveal=vec3(.083,.102,.105)*gardenAmbient+vec3(.23,.131,.066)*gardenNight;
          inner=mix(reveal,panel,smoothstep(-.02-aa,.03+aa,well));
          float rebate=smoothstep(.018-.45*aa,.027+.45*aa,rim);
          float spacer=1.-smoothstep(.0001,.002+aa*.6,abs(rim-.014));
          float contact=.38+.62*smoothstep(.007,.095,rim);
          inner=mix(vec3(.012,.015,.014),inner*contact,rebate)+vec3(.17,.159,.116)*spacer*min(.006/aa,1.)*gardenAmbient;
          float fall=clamp(.11+.015*pane+.59*pow(1.-incidence,4.),.1,.9);
          fresnel=mix(fall,.96,smoothstep(.58,.99,1.-incidence))*(.46+.54*rebate);
          reflection*=.79+.21*contact;
        }
        vec3 tint=mix(vec3(.60,.69,.69),vec3(.88,.92,.94),fresnel);
        gl_FragColor=vec4(mix(inner,reflection*tint,fresnel)+vec3(.004,.008,.009),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  glass.userData.dressed=true;
  // Matte zinc seams and dressed limestone. Dark joints and the light fall-off
  // under the coping are modelled in physical units rather than painted onto a map.
  const zinc=new T.MeshStandardMaterial({vertexColors:true,color:0x454b4a,roughness:.70,metalness:.21});
  zinc.userData.dressed=true;
  zinc.name="folded-zinc";
  // Matt weathered sheets are folded on both edges. Reuse their tiny
  // radius on caps and flashing, and keep rain streaks parallel to fall.
  function sheet(material,fold){
    material.customProgramCacheKey=()=>fold?"pitched-zinc":"folded-zinc";
    material.onBeforeCompile=s=>{
      if(!fold)softenEdges(s,material);
      Object.assign(s.uniforms,daylight.uniforms,{zincPatina:{value:concrete.map}});
      s.vertexShader="varying vec3 sheetP;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nsheetP=position;");
      s.fragmentShader=`varying vec3 sheetP;
        uniform sampler2D zincPatina;
        uniform vec4 gardenWeather;
        uniform vec3 gardenSky;
        uniform float gardenAmbient;
      `+s.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        vec2 p=sheetP.xz+vec2(.0,.83)*sheetP.y;
        float rain=gardenWeather.y;
        float sheet=texture2D(zincPatina,p*.258).r;
        float wash=texture2D(zincPatina,p*vec2(3.24,.29)).r;
        float dry=.86+.25*sheet+.23*wash;
        float x=sheetP.x;
        ${fold?`
          vec3 upNormal=inverseTransformDirection(normalize(vNormal),viewMatrix);
          float edge=abs(fract(x/.6+.5)-.5)*.6;
          float rank=fract(sin(floor(x/.6)*45.47)*1478.033);
          float seamLight=.49+.51*smoothstep(.007,.066,edge);
          dry*=mix(1.,seamLight*(.965+.087*rank),max(0.,upNormal.y));
        `:""}
        diffuseColor.rgb*=dry*(1.-.21*rain);
        roughnessFactor=clamp(.31+.18*sheet+.21*wash-.24*rain,.16,.72);
      `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        vec3 ray=reflect(normalize(-vViewPosition),normal);
        float sky=max(.0,inverseTransformDirection(ray,viewMatrix).y);
        reflectedLight.indirectSpecular+=gardenAmbient*gardenSky*sky*(.075+.15*rain)*vec3(.81,.95,1.);
      `);
    };
  }
  sheet(zinc,false);
  // The rear fins are oak sections with continuous grain. The underside of
  // each adjacent roof shades the upper joint. Keep guide lighting to the base.
  // Carry the pale oiled grain of the foyer to the external rain screen.
  // Only treat the entrance battens: other timber batches include paving,
  // railings and signs. Read the original cut across each narrow return.
  const joinery=timber.onBeforeCompile;
  timber.onBeforeCompile=function(shader,renderer){
    joinery.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 board=groundPoint-vec3(0.,0.,${d.toFixed(4)});
      bool fins=board.y>5.03 && abs(board.z-.34*board.x-.80)<.17 && abs(board.x)<14.1;
      bool porchScreen=board.y<3.61 && abs(board.z-.434)<.104 && abs(board.x)<5.71;
      if(fins||porchScreen){
        float split=dot(diffuseColor.rgb,vec3(.27,.63,.10));
        float heel=min(cutRun.y,cutRun.w);
        float shade=.64+.36*smoothstep(.01,.34,heel);
        vec3 cypress=vec3(1.37,1.,.65)*(split*1.23+.057);
        diffuseColor.rgb=mix(diffuseColor.rgb,cypress,.81)*shade;
      }
    `);
  };
  const oak=timber.clone();
  oak.userData.softSun=oak.userData.dressed=oak.userData.uprightOak=true;
  oak.name="oiled-oak-fins";
  oak.onBeforeCompile=shader=>{
    softenEdges(shader,oak);
    Object.assign(shader.uniforms,daylight.uniforms);
    shader.vertexShader="varying vec3 blade,bladeFacing;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nblade=position;bladeFacing=normal;");
    shader.fragmentShader=`varying vec3 blade,bladeFacing;uniform float gardenNight;uniform vec4 gardenWeather;
      `+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        // Match the pores, reflected highlights and grain across each arris.
        vec3 facing=abs(bladeFacing);
        float rain=gardenWeather.y;
        float fibre=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
        vec3 cypress=vec3(1.37,1.,.65)*(.055+.87*fibre);
        diffuseColor.rgb=mix(diffuseColor.rgb,cypress,.69)*(.89+.38*smoothstep(.09,.38,fibre))*(1.-.24*rain);
        roughnessFactor=mix(.27+.43*roughnessFactor,.26,rain);
      `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        float high=step(3.8,blade.y);
        float eave=high>.5?7.62:(blade.z< -16.3?3.5:3.87);
        float foot=abs(blade.y-mix(.14,3.93,high));
        float shade=(.42+.58*smoothstep(.06,.65,eave-blade.y))*(.58+.42*smoothstep(.0,.37,foot));
        float grainSide=.91+.09*max(facing.z,facing.y);
        reflectedLight.directDiffuse*=shade*grainSide;
        reflectedLight.indirectDiffuse*=shade;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.77,.45)*gardenNight*
          (.30+1.95*exp(-1.65*foot)+.73*exp(-3.*abs(eave-blade.y)));
      `);
  };
  oak.customProgramCacheKey=()=>"pavilion-oak";
  const stone=ashlar.clone();
  stone.userData.softSun=stone.userData.dressed=stone.userData.cladding=true;
  stone.name="courtyard-limestone";

  stone.onBeforeCompile=shader=>{
    softenEdges(shader,stone);
    Object.assign(shader.uniforms,daylight.uniforms);
    shader.vertexShader="varying vec3 skinP;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nskinP=position;");
    shader.fragmentShader=`varying vec3 skinP; uniform float gardenNight;uniform vec4 gardenWeather;
      `+shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
        float mineral=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
        vec3 tint=sampledDiffuseColor.rgb/max(.05,mineral);
        float worn=texture2D(map,vMapUv.yx*vec2(.76,.95)).r;
        mineral=mix(mineral,worn,.36);
        float rain=gardenWeather.y;
        diffuseColor.rgb=vec3(.554,.531,.493)*mix(vec3(1.),tint,.53)*vColor.rgb
          *(.707+.278*smoothstep(.15,.59,mineral))*(1.-.21*rain);`).replace(
        "#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        roughnessFactor=mix(.86-.19*mineral,.34,rain);`).replace(
        "#include <lights_fragment_end>",`#include <lights_fragment_end>
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        float u=abs(n.x)>.5?skinP.z:skinP.x;
        float h=skinP.y;
        float high=step(4.065,h);
        if(skinP.z< -31.20 && skinP.z> -38.36)high=1.;
        float band=mix(3.86,7.7,high);
        float ledge=abs(band-h);
        float ao=(.50+.50*smoothstep(.02,.53,ledge))*(.57+.43*smoothstep(.15,.85,h));
        reflectedLight.directDiffuse*=ao*(1.-.66*(1.-smoothstep(.12,.46,ledge)));
        reflectedLight.indirectDiffuse*=ao;
        float lamps=abs(fract((u+.6)/4.)-.5)*4.;
        float beam=.10+.32*h;
        float fade=exp(-pow(lamps/beam,2.)-.55*h)*smoothstep(.15,.45,h);
        reflectedLight.indirectDiffuse+=vec3(.98,.61,.29)*diffuseColor.rgb*gardenNight*(.064+1.75*fade);
      `);
  };
  stone.customProgramCacheKey=()=>"pavilion-ashlar";
  // The new horizontal rails are separated from the surveyed vertical
  // battens so the latter keep their baked per-face occlusion coordinates.
  const rail=new T.MeshStandardMaterial({map:timber.map,vertexColors:true,roughness:.66});
  rail.userData.dressed=true;
  rail.name="pavilion-cypress-eaves";
  rail.onBeforeCompile=s=>{
    softenEdges(s,rail);
    Object.assign(s.uniforms,daylight.uniforms);
    s.vertexShader="varying vec3 railPos;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nrailPos=position;");
    s.fragmentShader="uniform float gardenNight,gardenAmbient; varying vec3 railPos;\n"+s.fragmentShader
      .replace("#include <map_fragment>",`
        vec3 side=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
        bool across=side.x>.6 || (side.y>.6 && cutRun.x+cutRun.z<cutRun.y+cutRun.w);
        float lengthwise=across?railPos.z:railPos.x;
        float ring=side.y>.6?(across?railPos.x:railPos.z):railPos.y;
        vec3 fibre=texture2D(map,vec2(ring*1.57,lengthwise*.32)).rgb;
        float grain=dot(fibre,vec3(.27,.63,.1));
        diffuseColor.rgb=vec3(1.31,1.,.68)*(.125+.79*grain);
      `).replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        float bottom=1.-smoothstep(.0,.081,cutRun.y);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.85,.66)*
          ((.19+.22*side.y)*gardenAmbient+(.17+.66*bottom)*gardenNight);
      `);
  };
  materials.push(glass,zinc,stone,oak,rail);

  // Cross-wall coordinates: a and b run along a façade, projection is measured
  // outwards from its shear wall. Each reveal has a backing and a returned sill.
  function elevation(side,origin){
    const sign=side==="W"||side==="N"?-1:1,swap=side==="W"||side==="E";
    function bay(mat,a,b,y0,y1,offset,depth,tone=1){
      const along=(a+b)/2,normal=origin+sign*offset;
      block(mat,swap?normal:along,(y0+y1)/2,swap?along:normal,swap?depth:b-a,y1-y0,swap?b-a:depth,tone,mat===timber);
    }
    function stonework(a,b,y0=.18,y1=3.86){
      const nx=Math.max(1,Math.round((b-a)/1.57)),ny=Math.max(1,Math.round((y1-y0)/.82));
      bay(dark,a,b,y0,y1,-.05,.12,.50);
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        const u=a+(b-a)*i/nx,v=y0+(y1-y0)*j/ny;
        bay(stone,u+.004,u+(b-a)/nx-.004,v+.005,v+(y1-y0)/ny-.005,.041,.092,.9+.14*rand());
      }
      bay(bronze,a,b,y0-.045,y0+.005,.019,.14);
    }
    function curtain(a,b,y0=.23,y1=3.68,bays=Math.round((b-a)/1.48),ribs=0){
      views.register(side,origin,a,b,y0,y1);
      const span=(b-a)/bays;
      bay(fascia,a,b,y0-.12,y1+.10,-.073,.12,.44);
      for(let n=0;n<bays;n++){
        const u=a+n*span;
        bay(glass,u+.017,u+span-.017,y0,y1,.037,.03,rand()*9);
        if(ribs && (ribs===true || ribs(n,bays))) {
          for(const [bottom,height] of [[.21,.059],[.758,.038],[.851,.019]])
            bay(rail,u,u+span,y0+bottom,y0+bottom+height,.254,.043);
          for(let k=0;k<7;k++){
            const x=u+span*(k+.5)/7;
            bay(oak,x-.038,x+.038,y0+.052,y1-.055,.144,.19,.79+.32*rand());
            // Dark zinc shoes lift the timber clear of the drainage channel.
            for(const y of [y0+.056,y1-.056])
              bay(zinc,x-.042,x+.042,y-.028,y+.028,.144,.197,.59);
          }
        }
      }
      for(let n=0;n<=bays;n++){
        const u=a+n*span;
        bay(bronze,u-.022,u+.022,y0-.025,y1+.025,.018,.096,.66);
      }
      for(const y of [y0,y1])bay(bronze,a,b,y-.036,y+.036,.073,.19);
      // A deep transom over the reflective glass, returned into the
      // window caps and divided in a restrained shoji rhythm.
      if(y1-y0>2.85){
        const line=y1-.49;
        bay(rail,a,b,line-.028,line+.028,.135,.096);
        bay(rail,a,b,line-.097,line-.076,.107,.043);
        for(let i=0;i<bays;i++){
          const u=a+(i+.5)*span;
          for(const d of [-.057,.057])bay(rail,u+d-.013,u+d+.013,line+.028,y1-.022,.091,.044);
        }
      }
      bay(zinc,a-.02,b+.02,y0-.061,y0-.036,.116,.30);
      bay(bronze,a-.04,b+.04,y1+.036,y1+.10,.13,.34,.62);
    }
    function eaves(a,b,y,reach,rafters=true){
      // The rainscreen returns above the timber shadow gap. Keep the
      // hem and purlin continuous through the rafter tails.
      bay(zinc,a,b,y-.094,y,reach*.5,reach,1.08);
      bay(zinc,a,b,y-.163,y-.091,reach-.026,.075,.65);
      bay(rail,a+.036,b-.036,y-.156,y-.095,reach*.5-.045,reach-.09);
      bay(rail,a+.072,b-.072,y-.234,y-.148,reach-.163,.087);
      if(rafters){
        const count=Math.ceil((b-a-.24)/.72);
        for(let n=0;n<count;n++){
          const u=a+.12+(b-a-.24)*(n+.5)/count;
          bay(rail,u-.039,u+.039,y-.223,y-.149,reach*.5-.028,reach-.27,.77);
        }
      }
    }
    function reveal(a,b,y0,y1){
      bay(fascia,a,b,y0,y1,-.027,.10,.4);
      for(let i=0;i<Math.floor((y1-y0)/.095);i++){
        const y=y0+.053+i*.095;
        bay(bronze,a,b,y-.014,y+.014,.042,.08);
      }
    }
    function soffit(a,b,y){
      bay(dark,a,b,y-.17,y-.035,.054,.21,.27);
      bay(lampLens,a+.12,b-.12,y-.089,y-.074,.166,.018);
    }
    return {bay,stonework,curtain,reveal,soffit,eaves};
  }
  function slab(mat,l,r,b,f,y,h,tone=1){
    block(mat,(l+r)/2,y-h/2,(b+f)/2,r-l,h,f-b,tone);
  }
  // Low, drought-tolerant planting is held in shallow zinc trays behind
  // an unplanted gravel strip. Give the mat and mineral cover a continuous
  // texture in metres across the roof, independent of the tray proportions.
  const sedum=new T.MeshStandardMaterial({map:concrete.map,vertexColors:true,roughness:.92});
  const gravel=sedum.clone();
  // Shared plan of low occlusion below the raised rosettes. Map a
  // 3.6 cm desktop texel onto the actual roof, away from its outer masonry.
  const compact=matchMedia("(pointer:coarse)").matches;
  const size=compact?384:768;
  const shadeMap=new Uint8Array(size*size*2);
  const imprints=new T.DataTexture(shadeMap,size,2*size,T.RedFormat);
  imprints.minFilter=imprints.magFilter=T.LinearFilter;
  imprints.needsUpdate=true;
  sedum.addEventListener("dispose",()=>imprints.dispose());
  function imprint(x,z,radius){
    const u=(x+14)*size/28,v=(z+53)*size/28,r=Math.max(1.4,radius*size/28);
    for(let j=Math.floor(v-r);j<=v+r;j++)for(let i=Math.floor(u-r);i<=u+r;i++){
      const d=1-((j+.5-v)**2+(i+.5-u)**2)/(r*r);
      if(d>0)shadeMap[j*size+i]=Math.max(shadeMap[j*size+i],Math.round(255*d*d));
    }
  }
  sedum.map=woodland;
  sedum.userData.dressed=gravel.userData.dressed=true;
  sedum.name="roof-rosette-mat";gravel.name="roof-gravel";
  for(const m of [sedum,gravel]){
    m.customProgramCacheKey=()=>m===sedum?"pavilion-roof-mat":"pavilion-stone-chip";
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,daylight.uniforms);
      if(m===sedum)s.uniforms.rosetteMask={value:imprints};
      s.vertexShader="varying vec3 cap;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\ncap=position;");
      s.vertexShader="attribute vec4 edgeRun;varying vec4 border;\n"+
        s.vertexShader.replace("cap=position;","cap=position;border=edgeRun;");
      s.fragmentShader=`
        varying vec4 border;
        ${m===sedum?"uniform sampler2D rosetteMask;":""}
        varying vec3 cap;
        uniform vec3 gardenLeaf,gardenRay;
        uniform float gardenNight,gardenSunPower;
        uniform vec4 gardenWeather;
        float roofHash(vec2 q){
          vec3 v=fract(q.xyx*vec3(.1031,.1030,.0973));
          v+=dot(v,v.zyx+33.33);
          return fract((v.x+v.y)*v.z);
        }
        // Shade each tiny cluster from its curved flanks. Alternate
        // scales and orientations to break up a regular square lattice.
        float tuft(vec2 q,vec2 incident){
          vec2 cell=floor(q),f=fract(q)-.5;
          vec2 seed=vec2(roofHash(cell),roofHash(cell+127.3));
          f+=(seed-.5)*.36;
          float scale=.25+.22*seed.x;
          float d=dot(f,f)/(scale*scale);
          float dome=max(0.,1.-d);
          float sun=dot(f,incident)/scale;
          return (.53+.99*seed.y+.72*sun)*sqrt(dome);
        }
        float roofNoise(vec2 q){
          vec2 i=floor(q),uv=fract(q);
          uv=uv*uv*(3.-2.*uv);
          return mix(mix(roofHash(i),roofHash(i+vec2(1,0)),uv.x),
            mix(roofHash(i+vec2(0,1)),roofHash(i+1.),uv.x),uv.y);
        }
      `+
        s.fragmentShader.replace("#include <map_fragment>",`
          vec2 plan=cap.xz;
          float leaf=texture2D(map,plan*1.67).g;
          float patchTone=texture2D(map,plan*.297).r;
          float bed=texture2D(map,mat2(.8,.6,-.6,.8)*plan*.105).r;
          vec2 tray=min(border.xy,border.zw);
          vec2 light=gardenRay.xz;
          float aa=length(fwidth(plan));
          const mat2 twist=mat2(.8,.6,-.6,.8);
          float drift=roofNoise(plan*.87);
          vec2 warp=plan+.117*vec2(patchTone,drift);
          ${m===sedum?`
            float tile=roofNoise(warp*vec2(.71,.43));
            float seed=roofNoise(warp*3.54+tile*2.);
            float clover=roofNoise(plan*13.34);
            float reds=smoothstep(.64,.86,.55*tile+.44*seed+.1*clover);
            vec3 pigment=mix(vec3(.036,.066,.031),vec3(.132,.165,.052),smoothstep(.12,.79,.22*tile+.41*seed+.37*drift));
            pigment=mix(pigment,vec3(.20,.095,.044),reds*.76);
            vec2 small=plan+.165*vec2(seed,drift)+.097*vec2(clover,leaf);
            float cluster=tuft(twist*small*16.83,twist*light);
            float leaflets=tuft(small.yx*26.29,light.yx);
            pigment*=.69+.67*bed+.36*leaf+.34*clover+.21*drift;
            pigment*=mix(.68+.48*cluster+.52*leaflets,.931,smoothstep(.016,.104,aa));
            vec2 scatter=(plan+vec2(14.,53.))/vec2(28.,56.);
            float contact=texture2D(rosetteMask,scatter).r;
            float sun=texture2D(rosetteMask,scatter+light*.105/vec2(28.,56.)).r;
            pigment*=1.-.43*contact-.17*sun*min(1.,gardenSunPower);
            pigment*=.47+.53*smoothstep(.0,.13,min(tray.x,tray.y));
            pigment*=.82+.18*gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
          `:`
            vec2 chips=(plan+vec2(leaf,patchTone)*.09)*29.;
            float stone=tuft(chips,light)+.82*tuft(twist*chips*1.45,twist*light);
            vec3 pigment=mix(vec3(.206,.176,.133),vec3(.271,.257,.223),drift);
            pigment*=mix(.59+.67*stone,.95,smoothstep(.02,.065,aa))*(.49+.7*leaf+.33*patchTone);
            pigment*=.51+.49*smoothstep(.0,.15,min(tray.x,tray.y));
          `}
          diffuseColor.rgb=mix(pigment*(1.-.28*gardenWeather.y),vec3(.67,.69,.71),gardenWeather.z);
        `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
          vec2 slope=gardenRay.xz/max(.14,gardenRay.y);
          vec2 reach=plan+slope*max(.0,7.78-cap.y);
          float stepShade=1.-smoothstep(-.27,.37,max(abs(reach.x-2.87)-4.19,abs(reach.y+34.5)-3.49));
          float wingShade=1.-smoothstep(-.47,.63,max(abs(reach.y-.34*reach.x+2.)-3.,abs(reach.x+3.1)-11.15));
          vec2 lip=plan+slope*.21-vec2(.44,-44.45);
          float aboveLights=1.-smoothstep(-.02,.25,max(abs(lip.x)-3.61,abs(lip.y)-2.28));
          float shade=max(stepShade,max(wingShade,aboveLights));
          reflectedLight.directDiffuse*=1.-.73*shade*gardenSunPower;
          reflectedLight.indirectDiffuse*=1.-.38*shade*gardenSunPower;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.089,.113,.175)*gardenNight;
        `);
    };
    materials.push(m);
  }
  // Small raised sprays break the silhouette of the planted low roofs.
  // The upper gallery has only a low perimeter border around the glazing.
  const tips=[],tints=[];
  let seed=703;
  const randRoof=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function bed(l,r,b,f,h){
    slab(sedum,l,r,b,f,h+.145,.108);
    for(const x of [l,r])slab(zinc,x-.022,x+.022,b-.021,f+.021,h+.16,.118);
    for(const z of [b,f])slab(zinc,l+.022,r-.022,z-.022,z+.022,h+.16,.118);
    // A succulent mat grows out from runners in compact families. Hold
    // the larger leaves in relief with a cupped, shaded midrib. Preserve
    // the parent centres across the two detail levels.
    const area=(r-l)*(f-b);
    const plot=Array.from({length:Math.round(area*1.54)},()=>[
      l+.16+(r-l-.32)*randRoof(),b+.16+(f-b-.32)*randRoof(),randRoof()
    ]);
    const stroke=(a,shade,tint)=>{
      tips.push(a[0],a[1],a[2]);
      tints.push(tint.r*shade,tint.g*shade,tint.b*shade);
    };
    const dry=new T.Color(0xb86746),flower=new T.Color(0xf2ca67);
    const y=h+.144;
    for(const [cx,cz,age] of plot){
      const height=.052+.084*age,radius=.068+.085*age;
      const cluster=1+Math.floor(3.7*age);
      const hue=new T.Color(age<.31?0x8e9542:age<.74?0x66773b:0x7f974f);
      hue.lerp(dry,.86*Math.max(0,Math.sin(.89*cx+.77*cz)+.23*randRoof()-.38));
      for(let k=0;k<cluster;k++){
        const bearing=2.4*k+randRoof()*1.23+cx*3.71+cz*.46;
        const x=cx+Math.cos(bearing)*k*.102,z=cz+Math.sin(bearing)*k*.102;
        if(x-l<radius||r-x<radius||z-b<radius||f-z<radius)continue;
        const root=[x,y,z],s=.8+.4*randRoof();
        if(!compact||k<2)imprint(x,z,radius*1.39);
        for(let j=0;j<7;j++){
          const a=j*2.4+bearing,u=Math.cos(a),v=Math.sin(a);
          const w=(.136+.10*randRoof())*radius;
          const len=radius*(.65+.35*randRoof())*(1.-j*.083),rise=height*(.38+.58*randRoof()+.053*j);
          if(compact&&(k>=2||j>4))continue;
          const X=x+u*len*.54,Z=z+v*len*.54,Y=y+rise*.81;
          const L=[X-w*v,Y,Z+w*u],R=[X+w*v,Y,Z-w*u],end=[x+u*len,y+rise,z+v*len];
          const M=[X,Y-.35*w,Z];
          for(const [A,B,q] of [[L,root,1.], [end,L,1.2], [R,end,1.], [root,R,.86]]){
            stroke(A,A===root?.21:q*s,hue);stroke(B,B===root?.21:q*s,hue);stroke(M,.62*s,hue);
          }
        }
      }
      if(age>.93){
        // A few tips above the mat carry loose umbels.
        const base=[cx,y,cz],top=[cx+.03,y+.214,cz+.045];
        stroke(base,.42,hue);stroke([cx+.008,y,cz],.42,hue);stroke(top,1.27,hue);
        for(let k=0;k<9;k++){
          const u=.037*Math.sin(k*2.4),v=.039*Math.cos(k*2.4);
          const end=[top[0]+u,top[1]+.031+.023*randRoof(),top[2]+v];
          stroke(top,.48,flower);stroke(end,1.35,flower);stroke([end[0]-v*.36,end[1]-.013,end[2]+u*.36],1.,flower);
        }
      }
    }
  }
  function roof(l,r,b,f,h,finish="zinc"){
    slab(fascia,l,r,b,f,h-.025,.212,.56);
    slab(zinc,l+.035,r-.035,b+.035,f-.035,h,.067);
    if(finish==="zinc"){
      const count=Math.ceil((r-l)/.61);
      for(let i=1;i<count;i++){
        const x=l+(r-l)*i/count;
        slab(zinc,x-.012,x+.012,b+.19,f-.19,h+.043,.047,.73);
      }
    }else{
      slab(gravel,l+.19,r-.19,b+.19,f-.19,h+.054,.057);
      const margin=.73;
      if(finish==="green"){
        bed(l+margin,r-margin,b+margin,f-margin,h);
        const edge=l+.475,n=Math.floor((f-b-1.1)/.67);
        for(let i=0;i<n;i++)block(stone,edge,h+.07,b+.68+i*.67,.39,.055,.61,.82+.11*randRoof());
      }
    }
    for(const x of [l,r]){
      slab(bronze,x-.031,x+.031,b-.035,f+.035,h+.106,.151);
      slab(zinc,x-.046,x+.046,b-.034,f+.034,h+.12,.02,1.41);
    }
    for(const z of [b,f]){
      slab(bronze,l+.031,r-.031,z-.031,z+.031,h+.106,.151);
      slab(zinc,l+.046,r-.046,z-.046,z+.046,h+.12,.02,1.41);
      const line=z===b?b+.111:f-.111;
      slab(fascia,l+.04,r-.04,line-.067,line+.067,h+.006,.013,.39);
      for(const x of [l+.39,r-.39]){
        slab(dark,x-.13,x+.13,line-.07,line+.07,h+.018,.024,.3);
        for(let j=-3;j<=3;j++)block(zinc,x+j*.033,h+.024,line,.012,.011,.136);
      }
    }
  }
  function wing(l,r,b,f,h,stairOpening=false,westLink=false){
    // Thin opaque backing shells only. Keep the actual visitor rooms hollow.
    for(const x of [l,r]){
      if(westLink && x===r){
        slab(dark,x-.035,x+.035,b,stairBack,h-.19,h+.03,.43);
        slab(dark,x-.035,x+.035,stairFront,f,h-.19,h+.03,.43);
      }else slab(dark,x-.035,x+.035,b,f,h-.19,h+.03,.43);
    }
    slab(dark,l+.02,r-.02,b-.035,b+.035,h-.19,h+.03,.43);
    for(const [a,c] of (stairOpening?[[l+.02,1.43],[4.25,r-.02]]:[[l+.02,r-.02]]))
      slab(dark,a,c,f-.035,f+.035,h-.19,h+.03,.43);
    if(westLink){
      slab(bronze,l-.065,r+.065,b-.065,stairBack,.14,.31,.56);
      slab(bronze,l-.065,r+.065,stairFront,f+.065,.14,.31,.56);
      slab(bronze,l-.065,-9,stairBack,stairFront,.14,.31,.56);
    }else slab(bronze,l-.065,r+.065,b-.065,f+.065,.14,.31,.56);
  }

  // The foyer behind the south canopy rises into the original inclined clerestory.
  // Stand the new cladding clear of its open light court and northern glazing.
  const side=w+.20;
  for(const dir of ["E","W"]){
    const x=dir==="W"?-side:side,v=elevation(dir,x);
    if(dir==="W"){
      const {start,end,sill,head}=westWindow;
      v.stonework(-11.31,start,.135,4.30);
      v.stonework(start,end,.135,sill);
      v.stonework(start,end,head+.045,4.30);
      v.stonework(end,.025,.135,4.30);
    }else v.stonework(-11.31,.025,.135,4.30);
    v.bay(bronze,-11.32,.062,4.291,4.36,.04,.253);
    v.bay(fascia,-11.38,.082,-.115,.135,-.008,.12);
    v.bay(bronze,-11.39,.11,4.27,4.397,.018,.21);
    v.bay(zinc,-11.26,.11,4.299,4.327,-.18,.32);
    const south=elevation("S",.04),l=x<0?x-.066:w-.018;
    south.bay(concrete,l,l+.30,-.11,4.29,.006,.17);
  }
  // Weatherproof zinc cap to the original stone light scoop, pitched from the actual
  // edge of the courtyard to the head of the north window.
  const front=-d-5.39,back=-d-10.36,rise=2.49;
  const pos=[],idx=[];
  function face(...v){const i=pos.length/3;for(const p of v)pos.push(...p);idx.push(i,i+1,i+2);if(v.length===4)idx.push(i,i+2,i+3);}
  function fold(l,r,y){
    const p=(x,z,dy=0)=>[x,y+dy+(z===back?rise:0),z];
    face(p(l,front),p(r,front),p(r,back),p(l,back));
    for(const x of [l,r])face(p(x,front),p(x,back),p(x,back,-.06),p(x,front,-.06));
  }
  fold(-6.10,6.10,4.38);
  for(let j=-10;j<=10;j++)fold(.6*j-.013,.6*j+.013,4.423);
  for(const x of [-5.932,5.932]){
    face([x,4.37,front],[x,6.86,back],[x,4.05,back],[x,4.05,front]);
    block(exposed,x,2.06,(front+back)/2,.14,4.34,front-back+.01,.78);
    // Return the folded zinc down both cheeks. The sloping flashing
    // laps the vertical seams, terminating in a drip above the stone.
    const side=Math.sign(x);
    for(let k=0;k<9;k++){
      const z=back+(k+.5)*(front-back)/9;
      const top=4.33+rise*(front-z)/(front-back);
      block(zinc,x+side*.015,(4.255+top)/2,z,.038,top-4.255,.023);
    }
    const cap=x+side*.142;
    face([cap,4.395,front],[cap,6.885,back],[cap,6.744,back],[cap,4.254,front]);
    face([cap,4.395,front],[cap,6.885,back],[x,6.885,back],[x,4.395,front]);
    block(zinc,x,4.275,(front+back)/2,.193,.084,front-back+.03);
  }
  const shell=new T.BufferGeometry();
  shell.setAttribute("position",new T.Float32BufferAttribute(pos,3));shell.setIndex(idx);shell.computeVertexNormals();
  const folded=new T.MeshStandardMaterial({color:0x454b4a,roughness:.70,metalness:.22,side:T.DoubleSide});
  sheet(folded,true);
  materials.push(folded);
  const hood=new T.Mesh(shell,folded);hood.name="museum-north-light";root.add(hood);
  block(bronze,0,6.744,back,12.22,.257,.13);
  block(concrete,0,6.288,back+.042,11.87,.68,.127);
  // The east jamb shares the return of the working glass door below.
  block(exposed,-5.43,3.24,back+.035,1.09,6.75,.177);
  block(exposed,5.58,3.24,back+.035,.795,6.75,.177);
  block(exposed,5.04,4.96,back+.035,.30,3.31,.177);

  // Lower stone pavilions bookend the atrium. Return the timber screen
  // around the west opening and dress the outer jamb in limestone.
  // A recessed granite shoe carries the blade piers and the jambs down
  // from the entry floor to the lower grade around the garden rooms.
  for(const [x,width] of [[-w-5.06,1.36],[w+.97,1.74]])
    block(dark,x,-.073,x*.34-1.76,width+.015,.16,3.828,.51);
  block(fascia,-9.22,-.012,-5.8,6.99,.297,1.856,.6);
  block(bronze,-9.27,.151,-4.845,6.96,.051,.19);
  block(bronze,-9.17,3.555,-4.86,7.03,.095,.174);
  block(ashlar,-9.17,.142,-5.60,6.88,.055,1.34,.62);
  block(ashlar,-9.17,.163,-4.846,6.97,.048,.203,.81);
  block(bronze,-6.09,1.83,-4.82,.065,3.56,.072);
  block(lampLens,-9.2,3.54,-5.48,6.23,.034,.032);
  block(fascia,8.18,-.061,-2.6,4.79,.174,3.82);
  footprint(7.30,10.83,-.74,.24,.34);
  block(dark,-12.67,-.039,-5.8,.13,.252,1.84);
  const westFoyer=elevation("W",-5.995);
  westFoyer.curtain(-5.10,westWindow.start,.16,3.67,1,true);
  westFoyer.curtain(westWindow.start,westWindow.end,.16,westWindow.sill-.11,2,true);
  for(const z of [westWindow.start,(westWindow.start+westWindow.end)/2,westWindow.end]){
    westFoyer.bay(bronze,z-.022,z+.022,westWindow.sill,westWindow.head,.018,.096);
  }
  westFoyer.bay(bronze,westWindow.start,westWindow.end,westWindow.head-.03,westWindow.head+.045,.057,.189);
  elevation("W",-12.665).stonework(-6.71,-4.88,.12,3.59);
  footprint(-12.79,-6.04,-5.80,-4.78,3.61);
  wing(-12.82,-6.09,-21.34,-6.72,4.21,false,true);
  roof(-13.27,-5.99,-21.83,-6.46,4.21,"green");
  const west=elevation("W",-12.82);
  west.stonework(-21.38,-17.45);
  west.curtain(-17.45,-8.22,.23,3.71,6,(i)=>i===0||i>3);
  west.stonework(-8.22,-6.70);
  west.soffit(-21.3,-6.74,3.96);
  west.eaves(-21.89,-6.38,4.16,1.02);
  const gardenWest=elevation("N",-21.34);
  gardenWest.curtain(-12.86,-9.70,.23,3.7,2);
  gardenWest.stonework(-9.70,-6.05);
  gardenWest.eaves(-12.78,-6.05,4.16,.90);
  elevation("E",-6.09).stonework(-21.32,stairBack,.16,3.78);
  elevation("E",-6.09).reveal(stairBack,stairFront,3.49,4.01);
  // Lower, planted link caps the descending passage from the first floor.
  roof(-6.015,-2.74,stairBack-.25,stairFront+.035,3.49,"green");
  for(const [direction,v] of [["N",stairBack],["S",stairFront]]){
    const panel=elevation(direction,v);
    panel.stonework(-6.095,-2.30,.13,3.29);
    panel.bay(dark,-6.095,-2.30,-.17,.14,-.028,.133);
    panel.soffit(-6.095,-2.30,3.42);
  }
  elevation("S",-6.72).reveal(-12.76,-6.15,3.28,3.88);
  wing(6.01,10.56,-16.28,-4.54,4.03);
  roof(5.99,10.96,-16.73,-4.34,4.03,"green");
  const east=elevation("E",10.56);
  east.stonework(-16.33,-14.76,.17,3.77);
  east.eaves(-16.84,-4.14,3.97,.94);
  east.curtain(-14.76,-9.67,.20,3.65,3,true);
  east.stonework(-9.67,-4.54,.17,3.77);
  const gardenEast=elevation("N",-16.28);
  gardenEast.curtain(6.80,10.54,.21,3.64,3);

  // A low, glazed link leads to the two storey gallery. The deep brise-soleil
  // is more closely spaced along the west-facing side.
  for(const x of [-2.32,6.52]){
    const dir=x<0?"W":"E",v=elevation(dir,x);
    v.bay(fascia,-31.70,x<0?stairBack:-16.27,-.18,.15,-.025,.17);
    v.curtain(-31.61,x<0?stairBack:-16.31,.24,3.26,x<0?7:10,i=>x<0?(i<3||i>5):i<2);
    v.soffit(-31.62,-16.32,3.48);
    v.eaves(-31.67,x<0?stairBack:-16.31,3.61,.94);
    for(const z of [-31.60,-25.49,-16.38])v.bay(exposed,z-.098,z+.098,-.13,3.45,.168,.38);
  }
  elevation("N",-31.60).stonework(-2.40,1.36,.14,3.42);
  block(dark,-.52,-.024,-31.60,3.76,.24,.15);
  // The exterior is measured from the door, the stair from the atrium.
  // End the low roof against the south face of the taller stair enclosure.
  roof(-2.89,7.01,stairs.lowerWall-d+.21,-16.23,3.68,"green");

  // Stair enclosure has narrow punched windows and a recessed louvre return.
  const stair=elevation("W",-.90);
  const stairE=elevation("E",6.55);
  for(const v of [stair,stairE]){
    const a=-37.95,b=-31.415;
    v.stonework(a,b,.12,4.72);
    v.stonework(a,a+1.20,4.72,7.56);
    v.stonework(b-1.2,b,4.72,7.56);
    v.curtain(a+1.20,b-1.2,4.83,6.91,3,i=>i===0);
    v.reveal(a+1.20,b-1.2,7.05,7.57);
    v.bay(zinc,a+1.13,b-1.13,4.712,4.78,.117,.382);
    v.soffit(a,b,7.61);
  }
  for(const x of [-.9,6.55])block(dark,x,.02,-34.69,.14,.35,6.58);
  const nearStair=elevation("S",-31.43);
  nearStair.stonework(-.96,1.22,3.57,7.53);
  nearStair.curtain(1.22,6.63,3.81,7.47,4,i=>i>2);
  const ceiling=stairs.rise+stairs.upperHead;
  roof(-1.36,7.10,-37.98,-31.02,ceiling+.59);

  // A broad, overhanging lantern follows the upper gallery. The glass skin stands
  // in front of the insulated hanging walls and carries the same oak fins as the foyer.
  wing(-10.23,8.58,-48.93,-38.36,7.77,true);
  const north=elevation("N",-48.93);
  north.curtain(-10.26,-6.27,.21,3.49,3,true);
  north.stonework(-6.27,2.42,.14,3.52);
  north.curtain(2.42,8.59,.21,3.49,4);
  const south=elevation("S",-38.36);
  south.curtain(-10.21,-.76,.21,3.49,6,i=>i<2);
  south.stonework(6.55,8.59,.14,3.54);
  for(const x of [-10.23,8.58]){
    const v=elevation(x<0?"W":"E",x);
    v.stonework(-48.91,-43.36,.14,3.52);
    v.curtain(-43.36,-38.36,.21,3.49,3);
    for(const z of [-48.59,-39.08])v.bay(exposed,z-.23,z+.23,-.12,3.57,x<0?.41:.34,.94);
  }
  for(const [dir,z] of [["N",-49.34],["S",-37.96]]){
    const v=elevation(dir,z);
    if(dir==="N")v.curtain(-11.10,9.33,3.94,7.45,14,(i)=>i<3||i>=12);
    else {
      v.curtain(-11.10,-.89,3.94,7.45,7,i=>i>4);
      v.curtain(6.54,9.33,3.94,7.45,2,true);
    }
    v.soffit(-11.10,9.33,7.62);
    v.eaves(-12.25,10.48,7.84,1.21);
    if(dir==="N")v.eaves(-11.74,9.97,3.735,.83,false);
  }
  for(const [dir,x] of [["E",9.33],["W",-11.10]]){
    const v=elevation(dir,x);
    v.curtain(-49.34,-37.96,3.94,7.45,7,i=>i%6===0);
    v.soffit(-49.34,-37.96,7.62);
    v.eaves(-49.34,-37.96,7.84,1.15);
    v.eaves(-49.34,-37.96,3.735,.64,false);
  }
  // Keep the headroom of the stair flight clear, and the upper deck below
  // the finished indoor floor. Only the outermost 40 cm of fascia turns up.
  for(const [l,r,b,f] of [[-11.58,-5.12,-49.88,-37.46],[6.02,9.81,-49.88,-37.46],[-5.12,6.02,-49.88,-48.81],
    [-5.12,1.42,-48.81,-37.46],[4.26,6.02,-48.81,-37.46],[1.42,4.26,-48.81,-40.68]]){
    slab(fascia,l,r,b,f,3.51,.16,.38);
    slab(timber,l,r,b,f,3.36,.046,.61);
  }
  for(const [l,r,b,f] of [[-11.58,-10.07,-49.88,-37.46],[8.42,9.81,-49.88,-37.46],
    [-10.07,8.42,-49.88,-48.84],[-10.07,1.42,-38.41,-37.46],[4.26,8.42,-38.41,-37.46]]){
    slab(fascia,l,r,b,f,3.81,.31,.41);
    slab(bronze,l,r,b,f,3.82,.049,.69);
  }
  const level=ceiling+.67,centre=(stairs.top+stairs.upperBack)/2-d;
  roof(-11.60,9.83,-49.90,-37.44,level,"gallery");
  bed(-10.9,9.13,-49.18,centre-2.87,level);
  bed(-10.9,9.13,centre+2.87,-38.12,level);
  for(const [l,r] of [[-10.9,-9.16],[-5.39,-3.68],[4.53,5.27],[7.78,9.13]])
    bed(l,r,centre-2.61,centre+2.61,level);
  // Register each glazing module with the diffuser underneath. The centre
  // bay has six lights along the gallery and the narrower two have four
  // courses across its depth. A metal apron protects each insulated curb.
  for(const {x,width,cols:n,rows:m} of lights){
    block(fascia,x,level+.134,centre,width+.39,.181,4.53,.49);
    block(zinc,x,level+.258,centre,width+.31,.083,4.45,1.31);
    block(bronze,x,level+.311,centre,width+.19,.031,4.33);
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const u=x-width/2+(i+.5)*width/n,v=centre-2.07+(j+.5)*4.14/m;
      block(glass,u,level+.342,v,width/n-.036,.043,4.14/m-.036,randRoof()*12);
    }
    for(let i=0;i<=n;i++)block(zinc,x-width/2+i*width/n,level+.359,centre,.055,.076,4.21,1.33);
    for(let j=0;j<=m;j++)block(zinc,x,level+.357,centre-2.07+j*4.14/m,width+.075,.065,.05,1.24);
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.fragmentShader="uniform vec4 gardenWeather;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.37*gardenWeather.y),vec3(.61,.62,.62),gardenWeather.z);
    `);
  };
  materials.push(mat);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(tips,3));
  g.setAttribute("color",new T.Float32BufferAttribute(tints,3));g.computeVertexNormals();
  const planting=new T.Mesh(g,mat);
  planting.name="pavilion-roof-planting";planting.userData.decorative=true;
  root.add(planting);
  return {glass,views};
}
