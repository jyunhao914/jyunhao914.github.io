// Elliptical planting beds in local garden metres. The first six follow
// the grove beyond the promenade and the next two flank the footbridge.
const beds=[
  [8.46,20.08,1.12,.69,10],[10.58,20.09,1.19,.76,12],
  [9.59,19.81,.57,.39,8],[10.06,22.86,.68,.77,8],
  [10.68,22.27,1.78,1.19,12],[9.27,24.27,2.53,1.27,14],
  [14.31,-24.18,1.65,.65,11],[21.5,-30.33,1.32,.76,11],
  [-13,-34,3.2,1.08],[-6.7,-24,2.55,1.21],[-7,-32,1.58,.96],[-13.8,-24,1.92,.8],
  [-6.9,-51,2.85,.83],[6.4,-51,2.74,.87],[11.5,-18.8,2.54,1.16],[11.4,-35,2.31,.84],
  [13,3,1.48,1.23],[-11.9,6.58,1.74,1.17],[-10.85,11.67,.72,1.84]
];

export function makeFireflies(T,garden,{materials,ground,trees=[],night,weather}){
  const positions=[],traits=[];
  let seed=12731;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(const [cx,cz,w,d,count=7] of beds){
    // Leave room for trunk lean and the entire flight radius, including
    // short side excursions. No updates to instance matrices during flight.
    const trunks=trees.filter(o=>Math.abs(o.x-cx)<w+2 && Math.abs(o.z-cz)<d+2);
    for(let i=0,n=0;i<count*6 && n<count;i++){
      const angle=i*2.39996+.38*rand(),r=Math.sqrt(rand());
      const x=cx+w*r*Math.cos(angle),z=cz+d*r*Math.sin(angle);
      if(trunks.some(o=>(o.x-x)**2+(o.z-z)**2<(.53+o.height*.059)**2))continue;
      positions.push(x,ground(x,z)+.57+.79*rand(),z);
      traits.push(rand()*6.28,n*2.39996+cx+cz*1.3,rand(),rand());
      n++;
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geo.setAttribute("traits",new T.Float32BufferAttribute(traits,4));
  const clock={value:0},strength={value:0};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
    uniforms:{clock,strength},
    vertexShader:`
      attribute vec4 traits;
      uniform float clock,strength;
      varying float lightLevel,warmth;
      void main(){
        float a=clock*(.52+.44*traits.z)+traits.x;
        float b=clock*.46+traits.y;
        vec3 p=position;
        p.x+=.22*sin(a)+.061*cos(2.4*b);
        p.z+=.19*cos(.83*a)+.077*sin(b);
        p.y+=.14*sin(a+b)+.055*cos(2.3*a);
        vec4 view=modelViewMatrix*vec4(p,1.);
        float range=length(view.xyz);
        float nearBed=smoothstep(.22,.79,range)*(1.-smoothstep(8.,14.,range));
        float phase=clock*(1.46+.94*traits.w)+traits.y+.48*sin(a);
        float flash=smoothstep(-.15,.90,cos(phase));
        lightLevel=strength*nearBed*flash*(.78+.31*traits.z);
        warmth=traits.w;
        gl_Position=projectionMatrix*view;
        float size=81.*max(1.65,projectionMatrix[1][1])/max(.5,-view.z);
        gl_PointSize=lightLevel<.003 ? 1. : clamp(size,23.,61.);
      }`,
    fragmentShader:`
      varying float lightLevel,warmth;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r2=dot(p,p);
        float core=exp(-r2*214.);
        float glow=.36*exp(-r2*35.)+.115*exp(-r2*5.);
        vec3 tint=mix(vec3(.34,1.,.026),vec3(1.,.88,.033),warmth);
        gl_FragColor=vec4(mix(tint,vec3(1.,1.,.54),core),min(1.,lightLevel*(1.5*core+glow)));
        #include <colorspace_fragment>
      }`
  });
  materials.push(material);
  const sparks=new T.Points(geo,material);
  sparks.name="fireflies";
  sparks.visible=false;
  sparks.userData.decorative=true;
  sparks.raycast=()=>{};
  garden.add(sparks);
  return {frame(eye,now,still){
    const wet=weather?.value;
    const calm=1-T.MathUtils.smoothstep(Math.max(wet?.y||0,wet?.z||0),.08,.42);
    strength.value=T.MathUtils.smoothstep(night.value,.21,.72)*calm;
    const z=eye.z-garden.position.z;
    sparks.visible=strength.value>.001 && garden.visible && eye.y>=0 && eye.y<12 &&
      beds.some(([x,b,w,d])=>(eye.x-x)**2+(z-b)**2<(15+Math.max(w,d))**2);
    clock.value=still ? 0 : now*.001;
  }};
}
