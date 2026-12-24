// Metres in the garden's local frame. Each drift follows an edge of a bed,
// a gap in the tree canopy or a reach of the stream. Heights are above shore.
const beds=[
  // Oak clearing. Keep the air around the owl's eyes clear.
  [8.25,20.21,1.68,.74,29,.42,1.32],[10.96,20.25,1.47,.83,32,.39,1.33],
  [9.59,19.86,.64,.56,13,.28,.92],[10.2,22.63,2.14,1.15,54,.48,1.64],
  [8.7,24.7,3.42,1.93,76,.46,1.93],[12.4,27.2,4.1,1.52,58,.42,1.79],
  [9.2,18.4,.94,.76,5,.64,1.49],
  // Waterline, meadow and the dark margin of the woods behind the reeds.
  [14.3,-24.18,1.65,.82,30],[12.1,-27.6,1.35,2.16,39],[14,-30.06,2.0,.78,33],
  [21.45,-30.31,1.72,.84,36],[20.72,-24.11,1.39,.6,19],
  [23.94,-24.66,1.41,.89,32,.4,1.48],[25.36,-25.32,.96,1.13,59,.63,1.65],
  [26.19,-26.55,1.38,1.16,65,.74,1.83],[27.62,-27.44,1.37,1.21,58,.8,1.96],
  [28.12,-25.68,1.93,1.38,43,.56,1.82],[30.14,-29.28,2.09,1.94,92,.62,1.81],
  [32.26,-31.62,3.22,1.97,96,.64,1.93],[26.14,-23.45,1.44,.67,16,.61,1.46],
  // The occasional close crossing over the pavilion sill.
  [23.71,-23.18,.86,.49,5,1.12,1.68],[24.54,-23.67,.8,.62,7,.74,1.7],
  [-13,-34,3.2,1.08],[-6.7,-24,2.55,1.21],[-7,-32,1.58,.96],[-13.8,-24,1.92,.8],
  [-6.9,-51,2.85,.83],[6.4,-51,2.74,.87],[11.5,-18.8,2.54,1.16],[11.4,-35,2.31,.84],
  [13,3,1.48,1.23],[-11.9,6.58,1.74,1.17],[-10.85,11.67,.72,1.84]
];

export function makeFireflies(T,garden,{materials,ground,trees=[],night,weather}){
  const positions=[],traits=[],echoes=[];
  let seed=12731;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(const [cx,cz,w,d,count=13,low=.34,high=1.28] of beds){
    const trunks=trees.filter(o=>Math.abs(o.x-cx)<w+2 && Math.abs(o.z-cz)<d+2);
    for(let i=0,n=0;i<count*6 && n<count;i++){
      const angle=i*2.39996+.38*rand(),r=Math.sqrt(rand());
      const x=cx+w*r*Math.cos(angle),z=cz+d*r*Math.sin(angle);
      if(trunks.some(o=>(o.x-x)**2+(o.z-z)**2<(.41+o.height*.05)**2))continue;
      const y=Math.max(-.09,ground(x,z))+low+(high-low)*(.72*rand()+.28*rand());
      const a=rand()*6.28,b=n*2.39996+cx+cz*1.3,c=rand(),f=rand();
      function emit(reflection){
        positions.push(x,y,z);
        traits.push(a,b,c,f);
        echoes.push(reflection);
      }
      emit(0);
      if(z< -23 && z> -32 && x>10 && x<27.8)emit(1);
      n++;
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geo.setAttribute("traits",new T.Float32BufferAttribute(traits,4));
  geo.setAttribute("echo",new T.Float32BufferAttribute(echoes,1));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=1;
  const clock={value:0},strength={value:0},screenHeight={value:720};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
    uniforms:{clock,strength,screenHeight},
    vertexShader:`
      attribute vec4 traits;
      attribute float echo;
      uniform float clock,strength,screenHeight;
      varying vec4 optics;
      varying vec3 lens;
      void main(){
        float a=clock*(.42+.64*traits.z)+traits.x;
        float b=clock*(.27+.22*traits.w)+traits.y;
        vec3 p=position;
        p.x+=.324*sin(a)+.104*cos(2.4*b);
        p.z+=.224*cos(.83*a)+.106*sin(b);
        p.y+=.165*sin(a+b)+.072*cos(2.3*a);
        vec3 world=(modelMatrix*vec4(p,1.)).xyz;
        float range=distance(world,cameraPosition);
        float reach=smoothstep(.13,.46,range)*(1.-smoothstep(12.,20.,range));
        // Each glow rises and dies gradually. Nearby groups answer one
        // another at slightly different rates, leaving pockets of darkness.
        float phase=clock*(1.24+1.65*traits.w)+traits.y+.69*sin(a);
        float wave=.77+.23*sin(dot(position.xz,vec2(1.41,-.89))+.91*clock+traits.z);
        float flash=smoothstep(-.47,.78,cos(phase));
        float level=strength*reach*flash*wave*(.73+.46*traits.z);
        float motion=.17*sin(2.*a)+.16*cos(b);
        if(echo>.5){
          // Intersect the reflected ray with the actual stream plane. This
          // avoids drawing reflections through the bank or under the bridge.
          float wl=-.278;
          float fraction=(cameraPosition.y-wl)/max(.01,cameraPosition.y+world.y-2.*wl);
          vec3 mirror=vec3(world.x,2.*wl-world.y,world.z);
          world=mix(cameraPosition,mirror,fraction);
          float x=world.x-18.;
          float z=world.z-modelMatrix[3].z+27.-.88*sin(.52*x)-.39*sin(1.1*x);
          float wet=(3.43+.42*cos(world.x*2.13)-1.9*exp(-.16*x*x))*sqrt(max(0.,1.-x*x/67.24));
          float ripple=sin(11.*x+29.*z+2.6*clock);
          level*=.34*smoothstep(.12,.58,wet-abs(z))*smoothstep(1.2,1.45,abs(x))*(.65+.35*ripple);
          world.x+=.014*ripple;world.z+=.018*ripple;
        }
        vec4 view=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*view;
        // A focused insect subtends millimetres. Inside the focal distance
        // its light spreads into a soft disc. Scale everything with the
        // drawing buffer so density and size survive adaptive resolution.
        float focal=.5*projectionMatrix[1][1]*screenHeight;
        float blur=1.-smoothstep(.35,1.94,range);
        float diameter=(.012+.010*traits.z)*focal/max(.5,range)*(1.+.55*blur);
        float pixel=max(1.25,.00185*screenHeight);
        diameter=clamp(diameter,pixel,.049*screenHeight);
        float span=clamp(diameter*(4.8-2.45*blur),7.,108.);
        optics=vec4(level,blur,span/diameter,echo);
        lens=vec3(traits.w,motion,clock+traits.x);
        gl_PointSize=level<.012 ? 1. : span;
      }`,
    fragmentShader:`
      varying vec4 optics;
      varying vec3 lens;
      void main(){
        if(optics.x<.012)discard;
        vec2 p=(gl_PointCoord*2.-1.)*optics.z;
        p.x+=lens.y*p.y;
        p.y*=mix(.89+abs(lens.y)*.56,1.,optics.y);
        if(optics.w>.5){
          p.x+=.48*sin(7.*p.y+4.1*lens.z);
          p.y*=.45;
        }
        float r=length(p);
        float disc=1.-smoothstep(.59-optics.y*.21,1.21+optics.y*.23,r);
        float halo=.16*exp(-1.04*r*r)+.038*exp(-.19*r*r);
        float value=disc*(1.22-.24*optics.y)+halo;
        vec3 citron=mix(vec3(.31,1.,.004),vec3(1.,.92,.02),lens.x);
        gl_FragColor=vec4(citron,min(1.,optics.x*value));
        #include <colorspace_fragment>
      }`
  });
  materials.push(material);
  const sparks=new T.Points(geo,material);
  sparks.name="fireflies";
  sparks.visible=false;
  sparks.userData.decorative=true;
  sparks.raycast=()=>{};
  sparks.renderOrder=2;
  const size=new T.Vector2();
  sparks.onBeforeRender=renderer=>{screenHeight.value=renderer.getDrawingBufferSize(size).y;};
  garden.add(sparks);
  return {frame(eye,now,still){
    const wet=weather?.value;
    const calm=1-T.MathUtils.smoothstep(Math.max(wet?.y||0,wet?.z||0),.08,.42);
    strength.value=T.MathUtils.smoothstep(night.value,.21,.72)*calm;
    const z=eye.z-garden.position.z;
    sparks.visible=strength.value>.001 && garden.visible && eye.y>=0 && eye.y<12 &&
      beds.some(([x,b,w,d])=>(eye.x-x)**2+(z-b)**2<(20+Math.max(w,d))**2);
    clock.value=still ? 0 : now*.001;
  }};
}
