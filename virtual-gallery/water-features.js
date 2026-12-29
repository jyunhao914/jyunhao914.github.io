import {waterCurrent} from "./water-response.js?v=nature200";
// Three low aerating jets and a pair of broad spillways. Coordinates here
// are shared with the disturbance fields in the two receiving water shaders.
export const sprays=[[-7.27,5.95,.79],[-7.27,8.62,1.32],[-7.27,11.29,.79]];
export const plunge=[11.84,-27.02];
// The low frequency pressure wave is evaluated at launch in the jet,
// the mirrored plume and its transmitted shadow on the bottom.
export const jetFlow=`
  float pressure(float launch,float jet){
    return sin(5.4*launch+jet*2.1);
  }
`;
// Tangential fluctuations at launch keep the spray from tracing the same
// paths on every cycle. Each parcel retains this velocity all the way to
// the pool. Reuse the identical launch time for its splash and ripple.
const outletDrift=`
  vec2 jetDrift(float launch,float phase){
    vec2 a=vec2(13.3,17.2)*launch+vec2(11.13,19.7)*phase;
    return .052*sin(a)+.021*cos(a.yx*2.16);
  }
`;
export function runningWater(T,root,{daylight,materials}){
  const {parkWind,gardenNight,gardenAmbient,gardenSun,gardenSunPower}=daylight.uniforms;
  const uniforms={gardenRay:daylight.uniforms.gardenRay,parkWind,gardenNight,gardenAmbient,gardenSun,gardenSunPower,screenSize:{value:new T.Vector2(1024,640)}};
  let seed=428;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const tau=2*Math.PI;
  // Water emerges through the open core of each machined nozzle.
  const lip=[[.102,.032],[.102,.048],[.100,.051],[.097,.052],[.082,.052],
    [.079,.05],[.075,.05],[.072,.053],[.066,.057],[.066,.069],[.061,.073],
    [.052,.073],[.049,.069],[.049,.039]];
  const nozzle=new T.InstancedMesh(new T.LatheGeometry(lip.map(r=>new T.Vector2(...r)),32),
    new T.MeshStandardMaterial({color:0x816137,emissive:0x190f06,metalness:.68,roughness:.25}),sprays.length);
  // A narrow turned edge picks up the sky even without an environment map.
  nozzle.material.onBeforeCompile=shader=>{
    shader.uniforms.nozzleLight=gardenAmbient;
    shader.uniforms.nozzleNight=gardenNight;
    shader.uniforms.basinSky=root.getObjectByName("garden-reflecting-pool")?.material.uniforms.skyMap??{value:null};
    shader.vertexShader="varying vec3 turned;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nturned=position;");
    shader.fragmentShader="uniform float nozzleLight,nozzleNight; uniform sampler2D basinSky; varying vec3 turned;\n"+waterCurrent+shader.fragmentShader.replace(
      "#include <lights_fragment_end>",`#include <lights_fragment_end>
        float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float sky=inverseTransformDirection(normal,viewMatrix).y;
        vec3 gloss=vec3(.58,.42,.25)*nozzleLight+vec3(.46,.25,.09)*nozzleNight;
        float radius=length(turned.xz);
        float line=radius+turned.y;
        float brush=.5+.5*cos(line*3210.)*(1.-smoothstep(.0002,.0014,fwidth(line)));
        vec3 patina=current(110.*turned.xz+38.*turned.y);
        float wet=1.-smoothstep(.047,.063,turned.y+.009*(patina.x-.5));
        // Reflect the same world panorama as the water, independent of
        // camera yaw. The wet rim is smoother than the exposed brass.
        vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 q=mat2(-.407,-.913,.913,-.407)*r.xz;
        vec2 uv=vec2(fract(atan(q.y,-q.x)/6.283185),asin(clamp(r.y,-1.,1.))/3.141593+.5);
        vec3 trees=texture2D(basinSky,uv,2.-wet).rgb;
        vec3 above=mix(trees,vec3(.64,.77,.89),smoothstep(.12,.62,r.y));
        float band=smoothstep(.24,.74,r.y);
        float join=1.-.68*(1.-smoothstep(.0006,.0024,abs(radius-.078)));
        float age=.69+.36*patina.z+.18*brush;
        vec3 tint=mix(gloss,vec3(.16,.26,.21)*nozzleLight,.5*wet*patina.g);
        vec3 film=above*(.12+.29*max(0.,sky)+.18*wet)+vec3(.085,.069,.046)*band;
        reflectedLight.indirectDiffuse*=(.82-.28*wet)*age*join;
        reflectedLight.indirectSpecular+=tint*(film+(.048+.43*pow(1.-facing,4.))*(.4+.6*sky)
          +.16*nozzleNight*(.4+.6*r.y))*age*join;
      `);
  };
  nozzle.name="garden-aerators";
  sprays.forEach(([x,z],i)=>nozzle.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,z)));
  root.add(nozzle);materials.push(nozzle.material);
  const p=[],u=[],idx=[],src=[],motion=[],size=[],impacts=[],arc=[],parentFlight=[];
  // A small stream leaves a nozzle radially and falls outward under gravity.
  // Most of its water stays coherent for less than half the arc. The rest
  // breaks into drops; the two phases use the same flight time.
  function mist(x,y,z,dx,dy,dz,diameter,level,parent=-1){
    const seconds=(dy+Math.sqrt(Math.max(0,dy*dy+19.62*(y-level))))/9.81;
    const phase=rand();
    src.push(x,y,z);motion.push(dx,dy,dz,seconds);size.push(phase,diameter);
    // Secondary droplets begin exactly when a larger drop lands. Store
    // its phase and flight time to inherit the wind offset in the shader.
    parentFlight.push(parent<0?0:size[2*parent],parent<0?0:motion[4*parent+3]);
    // Follow a sparse subset of large droplets through the exact end of
    // their trajectory. Leave out the upper spillway's intermediate shelf.
    const impactSpeed=9.81*seconds-dy;
    if(parent<0 && level<.1 && diameter>.016 && impactSpeed>1.2 && size.length%28===0){
      impacts.push(x+dx*seconds,level+.002,z+dz*seconds);
      arc.push(phase,seconds,diameter,impactSpeed);
    }
  }
  for(const [jet,[x,z,h]] of sprays.entries()){
    const height=Math.sqrt(2*9.81*h),v=.21+.1*h,streams=[];
    for(let i=0;i<18;i++){
      // The inner shear layer keeps a fast, narrower core. Water leaving
      // the outside of the aerator entrains air and spreads into lower
      // lobes. Keep the speed distribution shared with the falling drops.
      const a=i*tau/18,dx=Math.cos(a),dz=Math.sin(a);
      const core=(i+jet)%3===0;
      const lift=height*(core ? .91+.11*rand() : .76+.19*rand());
      const pace=v*(core ? .14+.35*rand() : .73+.81*rand()),ring=core ? .015 : .032;
      streams.push({lift,pace,ring});
      const span=.018+.026*rand(),first=p.length/3;
      // Sample the early jet densely. Stretching a whole vertical
      // ribbon between sparse points makes laminar stripes up the plume.
      for(let j=0;j<=28;j++){
        // The returning spray already uses individual droplets. End the
        // sheet at the crest so it cannot draw angular loops against sky.
        const f=j/28,t=f*lift/9.81,r=ring+pace*t;
        for(const side of [-1,1]){
          // A strand fans with its neighbours, then contracts into drops
          // over the crest.
          const drift=side*span*(.62+f*(1.8-1.72*f));
          p.push(x+dx*r+dz*drift,.043+t*(lift-4.905*t),z+dz*r-dx*drift);
          u.push(f,side,rand()*.05+i+jet*18,t);
        }
        if(j){
          const k=first+j*2;
          idx.push(k-2,k-1,k,k-1,k+1,k);
        }
      }
    }
    const firstDrop=src.length/3;
    for(let i=0;i<1640;i++){
      // Most drops inherit the launch direction and speed of the nearest
      // sheet. The wider, slower spray comes from its entrained edges.
      const lane=rand()*18,nearest=Math.round(lane),strand=streams[nearest%18];
      const spread=i%5===0;
      const a=(nearest+(lane-nearest)*(spread ? 1.54 : .76))*tau/18,dx=Math.cos(a),dz=Math.sin(a);
      const lift=strand.lift+height*(rand()-.49)*(spread ? .23 : .098);
      const pace=strand.pace+v*(rand()-.34)*(spread ? 1.21 : .58);
      mist(x+dx*strand.ring,.047,z+dz*strand.ring,dx*pace,lift,dz*pace,.011+rand()*.016,.047);
    }
    for(let i=0;i<390;i++){
      const parent=firstDrop+4*i,age=motion[4*parent+3];
      const px=src[3*parent]+age*motion[4*parent],pz=src[3*parent+2]+age*motion[4*parent+2];
      mist(px,.047,pz,rand()-.5,.33+rand()*.94,rand()-.5,.010+rand()*.012,.047,parent);
    }
  }
  // Keep the two sites independently cullable. Unlike the aerated jets,
  // the continuous falls must write depth. Otherwise the contact lighting
  // projects the back of the stone shelf through the front of the sheet.
  function sheetGeometry(){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setAttribute("streamUV",new T.Float32BufferAttribute(u,4));
    g.setIndex(idx);
    g.computeBoundingSphere();g.boundingSphere.radius+=.15;
    p.length=u.length=idx.length=0;
    return g;
  }
  const curtain=sheetGeometry();
  // The flat portions of the sheets are the wet tops of the two stone
  // shelves. Time is zero at the lip, negative upstream, then ballistic.
  // The same streamwise coordinate carries ripples through the bend.
  function cascade(tier,start,lip,y,z,width,landing,level){
    const lanes=64,run=12,air=18,stride=run+air+1;
    const duration=Math.sqrt(2*(y-level)/9.81);
    const velocity=(landing-lip)/duration;
    for(let i=0;i<=lanes;i++){
      const s=i/lanes-.5;
      // An uneven sill gathers neighbouring threads into small tongues.
      const pace=velocity*(1+.042*Math.sin(s*26+tier)+.016*Math.sin(s*61)+.012*(rand()-.5)-.37*s*s);
      for(let j=-run;j<=air;j++){
        const f=Math.max(j,0)/air,age=j<0?(lip-start)*j/(run*velocity):duration*f;
        const x=lip+age*(j<0?velocity:pace);
        const k=p.length/3;
        p.push(x,y-4.905*(duration*f)**2,z+s*width*(1-.072*f));
        u.push(age,s*width,f,tier);
        if(i && j>-run)idx.push(k-stride-1,k-1,k,k-stride-1,k,k-stride);
      }
      // Drops torn from the free sheet inherit the velocity at separation.
      for(let j=0;j<5;j++){
        const t=duration*(.18+.62*rand()),x=lip+pace*t;
        mist(x,y-4.905*t*t,z+s*width*(1-.072*t/duration),
          pace+rand()*.43,-9.81*t,rand()*.33-.165,.005+rand()*.013,level);
      }
    }
    // Most splash stays in the hydraulic jump, only the occasional drop
    // escapes high above the foam. Keep both ends inside the wet shelf.
    for(let i=0;i<680;i++){
      const s=rand()-.5;
      mist(landing-.17*s*s+(rand()-.5)*.074,level,z+s*width*.94,
        rand()*1.17-.15,.28+rand()**1.6*1.77,(rand()-.5)*1.15,.009+.019*rand(),level);
    }
  }
  cascade(1,10.07,10.82,.808,-26.96,1.025,11.15,.218);
  cascade(2,10.86,11.45,.218,plunge[1],1.27,plunge[0],-.278);
  const falls=sheetGeometry(),drops=new T.BufferGeometry();
  drops.setAttribute("position",new T.Float32BufferAttribute(src,3));
  drops.setAttribute("speed",new T.Float32BufferAttribute(motion,4));
  drops.setAttribute("size",new T.Float32BufferAttribute(size,2));
  drops.setAttribute("parentFlight",new T.Float32BufferAttribute(parentFlight,2));
  drops.computeBoundingSphere();drops.boundingSphere.radius+=2;
  const light=`
    uniform float gardenAmbient,gardenNight,gardenSunPower;
    uniform vec3 gardenSun;
  `;
  // Share the garden sun atlas. The same daylight can reach the tip of a
  // stream while its nozzle is still in shade. Read at the moving vertex,
  // not at the source, and leave skylight and the recessed lamps intact.
  const sunProbe=`
    varying float exposure;
    #ifdef GARDEN_SUN_MAP
      uniform highp sampler2DShadow estateDepth;
      uniform mat4 estateSun;
    #endif
    float sunAt(vec3 world){
      #ifdef GARDEN_SUN_MAP
        vec3 q=.5+.5*(estateSun*vec4(world,1.)).xyz;
        if(all(lessThan(q,vec3(1.))) && all(greaterThan(q,vec3(0.))))
          return texture(estateDepth,q);
      #endif
      return 1.;
    }
  `;
  const scatter=`
    uniform vec3 gardenRay;
    varying float exposure;
    // Forward scattered sunlight is strongest looking into the sun.
    // At night the pool lamps illuminate the base more than the crown.
    vec3 aeration(float density,float specular,float facing,float rise){
      float forward=pow(max(0.,facing),8.);
      vec3 sky=vec3(.66,.79,.89)*gardenAmbient*(.24+.7*density);
      vec3 sun=gardenSun*gardenSunPower*exposure*
        ((.18+.52*forward)*density+(.82+1.45*forward)*specular);
      vec3 lamp=vec3(1.,.66,.33)*gardenNight*(.32+.69*density+.45*specular)/(1.+2.7*rise*rise);
      return sky+sun+lamp;
    }
  `;
  const ribbons=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms,
    vertexShader:sunProbe+jetFlow+`
      attribute vec4 streamUV;
      uniform vec4 parkWind;
      varying vec4 veil;
      varying vec3 world;
      void main(){
        vec3 point=position;
        float f=streamUV.x,k=floor(streamUV.z);
        // A fluctuation propagates up the stream with the parcel launched
        // at this time. At the lip displacement is identically zero.
        float launch=parkWind.w-streamUV.w;
        float pump=pressure(launch,floor(k/18.))+.55*cos(11.3*launch+1.1*k);
        float phase=k*3.7-16.*launch;
        point.y+=streamUV.w*(.094*pump+.045*sin(phase*.38)+.025*cos(phase*1.943));
        // Convect small vortices with the launch time. Neighbouring
        // filaments start together at the lip, then separate into spray.
        float eddy=launch*34.+k*5.7;
        vec2 wobble=vec2(sin(eddy),cos(eddy*.79))+.44*vec2(cos(eddy*1.81),sin(eddy*1.66));
        float fan=smoothstep(.01,.55,f);
        point.xz+=.15*streamUV.w*streamUV.w*parkWind.xy*parkWind.z+
          f*vec2(.027*sin(phase),.029*cos(phase*1.46))+
          fan*(.007+.009*f)*wobble;
        veil=streamUV;
        world=(modelMatrix*vec4(point,1.)).xyz;
        exposure=sunAt(world);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:light+scatter+waterCurrent+`
      uniform vec4 parkWind;
      varying vec4 veil;
      varying vec3 world;
      void main(){
        float f=veil.x,k=veil.z,age=veil.w-parkWind.w;
        vec3 filament=current(vec2(1.8*veil.y+8.*k,age*32.));
        vec3 rim=current(vec2(4.*veil.y+17.*k,age*94.)+filament.xy*1.8);
        vec3 grain=current(vec2(8.*veil.y+12.*k,age*193.)+rim.xy*2.8);
        float ridge=abs(veil.y+.69*(rim.y-.5)+.25*(grain.z-.5));
        float core=(1.-smoothstep(.20,.81,f))*(1.-ridge);
        // Let pockets open in the sheet as air entrainment breaks the
        // water into threads. Thin curved edges catch a narrow highlight.
        float beads=smoothstep(.26,.76,.51*filament.y+.49*rim.z);
        float thread=1.-smoothstep(.14,.99,ridge);
        float opacity=thread*(.11+.41*rim.g)*(.18+filament.r);
        opacity*=1.-smoothstep(.36,.95,f+.24*(filament.y-.5));
        opacity+=.22*max(0.,core)*(.18+1.45*filament.b);
        opacity+=.31*thread*beads*(1.-smoothstep(.36,.94,f));
        vec3 view=normalize(world-cameraPosition);
        // Small transparent voids, then glints on the curved air/water
        // boundary. Their spacing follows the launch, not the camera.
        float breakup=smoothstep(.29,.86,f);
        // Break up the film at a different height on each strand. Keep
        // a backlit veil between strong glints near the crest.
        float neck=.47*grain.g+.32*rim.y+.21*filament.y;
        opacity*=mix(.63+.71*grain.g,.16+1.32*smoothstep(.29,.72,neck),breakup);
        // Folds in translucent sheets reflect alternating dark and bright
        // bands before they break up. Keep the lips of these folds sharp.
        float facet=.52*rim.x+.28*filament.z+.30*grain.b+.15*ridge;
        float gloss=smoothstep(.66,.99,facet);
        float foam=(.13+.59*filament.x+.28*beads)*(.67+.74*smoothstep(.37,.78,facet));
        opacity+=thread*breakup*smoothstep(.53,.83,facet)*.83;
        // A corrugated cylindrical film reflects a narrow streak of sky
        // and a darker patch of garden on either side. Break it up with
        // entrained air instead of a constant milk-white filament.
        float theta=floor(k)*.34906585;
        vec2 outward=vec2(cos(theta),sin(theta));
        vec2 across=vec2(outward.y,-outward.x);
        float bend=clamp(veil.y+.93*(rim.g-.5)+.5*(grain.x-.5),-.98,.98);
        vec2 tilt=outward*sqrt(1.-bend*bend)+across*bend;
        vec3 n=normalize(vec3(tilt.x,-.07+(.62+f)*(rim.z-.5)+.59*(grain.y-.5),tilt.y));
        vec3 r=reflect(view,n);
        float sky=smoothstep(-.16,.44,r.y);
        float flash=pow(max(0.,dot(r,gardenRay)),83.);
        float air=smoothstep(.23,.86,.53*rim.x+.47*grain.y+.29*f);
        vec3 c=aeration(foam*(.26+.79*air)+.37*sky,gloss*gloss+flash*2.2,
                        dot(gardenRay,view),world.y);
        c*=.43+.66*air+.48*sky;
        opacity*=.74+.58*sky+.78*flash;
        float tip=f+.14*(filament.z-.5);
        gl_FragColor=vec4(c,min(.93,opacity*(1.-smoothstep(.71,1.,tip))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const brook=root.getObjectByName("garden-rill")?.material.uniforms;
  const sheet=new T.ShaderMaterial({
    transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...uniforms,gardenSky:daylight.uniforms.gardenSky,gardenRay:daylight.uniforms.gardenRay,
      panorama:brook?.panorama??{value:null}},
    vertexShader:sunProbe+waterCurrent+`
      attribute vec4 streamUV;
      uniform vec4 parkWind;
      varying vec4 veil;
      varying vec3 world;
      void main(){
        vec3 point=position;
        float t=parkWind.w;
        float lower=streamUV.w-1.,age=streamUV.x,s=streamUV.y;
        float air=streamUV.z;
        // Displace a parcel in its normal direction, strongest where
        // the upper fall entrains air and strikes the receiving shelf.
        vec3 wave=current(vec2(s*8.+lower*10.,(age-t)*4.6))-.5;
        float ripple=wave.x+.32*sin(57.*s+21.*(age-t)+wave.z);
        float bore=lower*exp(-76.*(age+.24)*(age+.24))*(1.-smoothstep(.40,.63,abs(s-.06)));
        point.y+=(1.-air)*(.009*ripple+bore*(.034+.056*wave.y+.013*ripple));
        point.x+=air*(.028*ripple+.013*wave.z);
        point.z+=air*(.018*wave.y+.005*ripple);
        veil=streamUV;
        world=(modelMatrix*vec4(point,1.)).xyz;
        exposure=sunAt(world);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:light+waterCurrent+`
      uniform sampler2D panorama;
      uniform vec3 gardenSky,gardenRay;
      uniform vec4 parkWind;
      varying vec3 world;
      varying float exposure;
      varying vec4 veil;
      void main(){
        float t=parkWind.w,f=veil.x,k=veil.z;
        float lower=veil.w-1.,s=veil.y;
        // The two lips have different widths and flight times. Noise
        // travels in seconds along each streamline, stretching as it falls.
        float travel=f-t;
        float side=s/mix(.5125,.635,lower);
        vec3 body=current(vec2(9.2*s+4.8*lower,4.1*travel));
        vec3 wake=current(vec2(33.*s+body.y*2.1,10.2*travel+.64*body.z));
        vec3 grain=current(vec2(94.*s+2.*wake.x,24.*travel+1.8*body.y));
        // Fade the smallest bubbles before they shimmer in the distance.
        float footprint=length(fwidth(vec2(s,f)));
        vec3 bead=mix(current(vec2(192.*s+grain.y,63.*travel+wake.z)),vec3(.5),
                      smoothstep(.003,.012,footprint));
        float freeEdge=abs(side)+.22*(body.x-.5)+.10*(wake.x-.5)+k*.16*(grain.y-.5);
        float edge=1.-smoothstep(.88,1.02,freeEdge);
        float offset=f+.24+.069*(body.g-.5);
        float strike=lower*exp(-95.*offset*offset);
        float entrained=strike*(1.-smoothstep(.71,.96,abs(side-.09)));
        float whitewater=entrained+.54*lower*exp(-3.5*max(0.,f+.23))*smoothstep(-.39,-.20,f);
        float fold=smoothstep(.0,.83,k+.22*(body.z-.5));
        float bubbles=.46*body.z+.52*wake.y+.51*grain.x+.43*bead.g;
        float air=smoothstep(.84,1.37,bubbles+.14*fold+.28*whitewater);
        float froth=clamp(.46*whitewater+air*(.24+fold)+.90*smoothstep(.72,.99,k+.22*(wake.x-.5)),0.,1.);
        // Reflect the same canopy as the brook. Fine ripples disturb
        // the normals across the sheet as well as along its trajectory.
        vec3 view=normalize(cameraPosition-world);
        vec2 tilt=(body.xy-.5)*.57+(wake.yz-.5)*.71+(grain.xy-.5)*.40;
        vec3 n=normalize(vec3(k*mix(3.68,2.55,lower)+tilt.x,1.+tilt.y,
            (tilt.y+.48*(bead.x-.5))*(1.+2.*k)));
        vec3 r=reflect(-view,n);
        vec2 q=mat2(-.407,-.913,.913,-.407)*r.xz;
        vec2 uv=vec2(fract(atan(q.y,-q.x)/6.283185),asin(clamp(r.y,-1.,1.))/3.141593+.5);
        vec3 trees=texture2D(panorama,uv,-.5).rgb;
        vec3 reflected=mix(trees,gardenSky,smoothstep(.36,.98,r.y))*gardenAmbient;
        float grazing=pow(1.-clamp(abs(dot(view,n)),0.,1.),4.);
        float sun=pow(clamp(dot(r,gardenRay),0.,1.),180.)*exposure*gardenSunPower;
        vec3 white=vec3(.70,.84,.91)*gardenAmbient+gardenSun*(.39*exposure*gardenSunPower)
                +vec3(.91,.57,.28)*gardenNight;
        vec3 bodyColor=vec3(.018,.052,.048)*gardenAmbient+vec3(.048,.027,.013)*gardenNight;
        vec3 surface=bodyColor+reflected*(.29+.91*grazing)+gardenSun*sun*.49;
        vec3 color=mix(surface,white*(.35+.73*bead.z+.17*grain.b),froth);
        float split=fold*(1.-smoothstep(.77,.96,k))*smoothstep(.51,.97,body.x*.52+wake.z*.69+grain.x*.21);
        float opacity=edge*clamp(.87+.19*grazing+.33*froth-.59*split,.13,.98);
        opacity*=smoothstep(-.46,-.32,f)*lower+(1.-lower)*smoothstep(-.79,-.53,f);
        if(opacity<.08)discard;
        gl_FragColor=vec4(color,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  // The garden's depth map is attached after the scene is assembled.
  // Read it at vertex rate without adding another light or render pass.
  function connectSun(shader){
    if(!brook?.estateDepth)return;
    shader.vertexShader="#define GARDEN_SUN_MAP\n"+shader.vertexShader;
    shader.uniforms.estateDepth=brook.estateDepth;
    shader.uniforms.estateSun=brook.estateSun;
  }
  const spray=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:sunProbe+outletDrift+`
      uniform vec3 gardenRay; uniform vec2 screenSize; uniform vec4 parkWind; attribute vec4 speed; attribute vec2 size,parentFlight;
      varying float sparkle; varying vec2 optics;
      varying vec4 streak;
      void main(){
        float t=fract(size.x+parkWind.w/speed.w)*speed.w;
        float parent=parentFlight.y;
        if(parent>0.){
          t=fract(parentFlight.x+parkWind.w/parent)*parent;
          if(t>speed.w){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        }
        vec3 p=position+speed.xyz*t;
        p.y-=4.905*t*t;
        p.xz+=.15*(t*t+parent*parent)*parkWind.xy*parkWind.z;
        // West of the origin the emitter is an aerator, not a spillway.
        vec2 launchDrift=vec2(0.);
        if(position.x<0.){
          launchDrift=jetDrift(parkWind.w-t-parent,parent>0.?parentFlight.x:size.x);
          p.xz+=launchDrift*(parent>0.?parent:t);
        }
        vec3 world=(modelMatrix*vec4(p,1.)).xyz;
        exposure=sunAt(world);
        optics=vec2(dot(normalize(world-cameraPosition),gardenRay),max(0.,world.y));
        vec4 point=viewMatrix*vec4(world,1.);
        // The returning spray catches reflected sky and highlights on
        // the back of each arc, where the sheet has already separated.
        float descent=step(3.,speed.y)*smoothstep(.4,.62,t/speed.w);
        sparkle=.48+.33*sin(size.x*61.+t*18.)+.074*descent;
        gl_Position=projectionMatrix*point;
        // Project instantaneous velocity through the same lens as the
        // scene. Keep falling drops streaked and apex drops nearly round.
        vec2 wind=.3*t*parkWind.xy*parkWind.z+(parent>0.?vec2(0.):launchDrift);
        vec4 v=projectionMatrix*modelViewMatrix*vec4(speed.xyz+vec3(wind.x,-9.81*t,wind.y),0.);
        float w=max(.01,gl_Position.w);
        vec2 velocity=(v.xy-gl_Position.xy*v.w/w)*.5*screenSize/w;
        float jet=position.x<0.?1.:0.;
        // A single exposure stretches the fast drops into fine filaments.
        // Near the camera the largest beads resolve first. Keep the lens
        // diameter distribution when the projected width reaches the cap.
        float bead=smoothstep(.010,.027,size.y);
        float span=min(13.+jet,(.010+.003*descent+.003*jet)*length(velocity));
        float width=clamp(size.y*(.23+(.028+.039*jet)*descent)*screenSize.y*projectionMatrix[1][1]/w,
                         1.,3.6+jet*(2.9*bead-2.1));
        gl_PointSize=width+span;
        streak=vec4(normalize(vec2(velocity.x,-velocity.y)+vec2(.001)),gl_PointSize/width,jet);
      }`,
    fragmentShader:light+scatter+`
      varying float sparkle; varying vec2 optics;
      varying vec4 streak;
      void main(){
        vec2 delta=gl_PointCoord-.5;
        vec2 q=vec2(dot(delta,streak.xy),dot(delta,vec2(streak.y,-streak.x))*streak.z);
        float weight=(1.-smoothstep(.008,.25,dot(q,q)))*inversesqrt(streak.z);
        float rim=smoothstep(.01,.15,dot(q,q));
        float glimmer=smoothstep(.59,.84,sparkle+.12*(q.x-q.y));
        vec3 c=aeration(.44+.54*rim+.32*sparkle,glimmer,optics.x,optics.y);
        float lens=smoothstep(.04,.28,abs(q.y)+.19*q.x);
        // The crown refracts a dark core and a pair of bright edges.
        // A glint sliding over the leading edge breaks up the streak.
        vec2 spot=q-vec2(.17+.13*sparkle,.20);
        float flash=1.-smoothstep(.003,.036,dot(spot,spot));
        c*=mix(1.,.54+1.06*lens+.63*glimmer+1.9*flash,streak.w);
        float alpha=.18+.49*sparkle+.20*glimmer+streak.w*(.08+.10*sparkle+.22*glimmer+.65*flash);
        gl_FragColor=vec4(c,min(1.,alpha*weight));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  // A single instanced pass on the water surface. At the instant a drop
  // reaches the basin, elapsed wraps to zero and the capillary wave starts.
  const rings=new T.InstancedBufferGeometry();
  // An annular splash rises above the pool just after contact, sharing
  // the instance, wind and launch clock of the following surface wave.
  // y=0 denotes its horizontal quad, y=1/2 the foot/lip of the crown.
  const stamp=[-1,0,-1,1,0,-1,1,0,1,-1,0,1],faces=[0,2,1,0,3,2];
  const sides=10;
  for(let i=0;i<sides;i++){
    const x=Math.cos(i*tau/sides),z=Math.sin(i*tau/sides);
    stamp.push(x,1,z,x,2,z);
    const a=4+2*i,b=4+2*((i+1)%sides);
    faces.push(a,b,a+1,a+1,b,b+1);
  }
  rings.setAttribute("position",new T.Float32BufferAttribute(stamp,3));
  rings.setIndex(faces);
  rings.setAttribute("impact",new T.InstancedBufferAttribute(new Float32Array(impacts),3));
  rings.setAttribute("arc",new T.InstancedBufferAttribute(new Float32Array(arc),4));
  rings.instanceCount=impacts.length/3;
  rings.computeBoundingSphere();
  rings.boundingSphere.radius=46;
  const crests=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms,
    vertexShader:sunProbe+outletDrift+`
      attribute vec3 impact;
      attribute vec4 arc;
      uniform vec4 parkWind;
      varying vec2 radial;
      varying float radius,energy;
      varying vec3 crown;
      void main(){
        float elapsed=fract(arc.x+parkWind.w/arc.y)*arc.y;
        float life=min(arc.y,.48);
        float strength=min(1.,arc.w*.19);
        float lift=.29+.45*strength;
        float height=elapsed*(lift-4.905*elapsed);
        bool raised=position.y>0.;
        if(elapsed>=life || (raised && (height<=0. || impact.x>=0.))){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        radius=elapsed*(.34+.11*strength);
        float extent=radius+.018;
        vec3 p=impact;
        // Match drift at the end of the arc. The wave centre stays at the
        // landing distance while the next drop starts at the nozzle.
        p.xz+=.15*arc.y*arc.y*parkWind.xy*parkWind.z;
        if(impact.x<0.)p.xz+=arc.y*jetDrift(parkWind.w-elapsed-arc.y,arc.x);
        if(p.y<0.)p.x+=elapsed*.27;
        radial=position.xz*extent;
        vec4 v=modelViewMatrix*vec4(p,1.);
        energy=arc.z*32.*(.45+.55*strength)*(1.-smoothstep(.05,life,elapsed))*
               (1.-smoothstep(5.,15.,-v.z));
        exposure=sunAt((modelMatrix*vec4(p,1.)).xyz);
        crown=vec3(0.,0.,step(0.,impact.y));
        if(raised){
          float edge=position.y-1.;
          float lobe=.88+.45*sin(dot(position.xz,vec2(8.3,11.6))+39.*arc.x);
          p.y+=height*lobe*edge;
          radial=position.xz*(radius+.16*arc.z+.47*height*edge*lobe);
          crown.xy=vec2(edge+1.,lobe);
        }
        p.xz+=radial;
        gl_Position=energy>.002?projectionMatrix*modelViewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:light+scatter+`
      varying vec2 radial;
      varying float radius,energy;
      varying vec3 crown;
      void main(){
        float d=length(radial)-radius;
        float blur=.0027+.68*fwidth(d);
        float crest=exp(-d*d/(blur*blur));
        float echo=exp(-(d+.032)*(d+.032)/(blur*blur));
        vec2 n=normalize(radial+vec2(.00001));
        float jet=crown.z;
        float brightness=clamp(.38+.13*jet+dot(n,vec2(.36,.21)),.05,1.);
        float alpha=(crest+.4*echo)*energy*min(.72+.09*jet,(.0028+.002*jet)/blur)*brightness;
        // A falling drop leaves a short-lived bright, aerated trail
        // inside the expanding front. It shares the parent's actual
        // impact position rather than a ring around the fountain.
        if(jet>.5 && crown.x<.5 && radius<.13){
          float tangle=sin(740.*radial.x+110.*radius)*cos(600.*radial.y-63.*radius);
          float front=1.-smoothstep(-.008,.005,d+.003*tangle);
          float pocket=front*smoothstep(-.068,-.018,d);
          float shimmer=1.-smoothstep(.001,.005,abs(d+.014+.006*tangle));
          float wash=(.16+.19*tangle)*pocket+.43*shimmer;
          alpha+=max(0.,wash)*energy*(1.-smoothstep(.04,.13,radius))*
                 (1.-smoothstep(.004,.012,blur));
        }
        if(crown.x>.5){
          float rim=smoothstep(1.66,1.97,crown.x);
          float edge=abs(dot(n,gardenRay.xz));
          brightness=.32+.53*rim+.47*edge;
          alpha=energy*(.27+.68*rim+.26*edge)*smoothstep(.54,1.11,crown.y);
        }
        gl_FragColor=vec4(aeration(brightness,.61*brightness,.0,.0),min(.94,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  for(const material of [sheet,ribbons,spray,crests])material.onBeforeCompile=connectSun;
  for(const [obj,name] of [[new T.Mesh(curtain,ribbons),"garden-water-jets"],[new T.Points(drops,spray),"garden-spray"],
      [new T.Mesh(falls,sheet),"garden-cascade"],[new T.Mesh(rings,crests),"garden-impact-rings"]]){
    obj.name=name;obj.renderOrder=obj.material===spray?3:2;obj.userData.decorative=true;obj.raycast=()=>{};
    if(obj.material===spray)obj.onBeforeRender=renderer=>renderer.getDrawingBufferSize(uniforms.screenSize.value);
    root.add(obj);materials.push(obj.material);
  }
}
