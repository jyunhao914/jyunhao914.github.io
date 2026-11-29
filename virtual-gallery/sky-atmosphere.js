// All windows and reflections look into the same sky in world coordinates.
// The two halves of the single linear texture contain independent measurements
// from photographed hemispheres. Its sampler never treats these as sRGB colours.
const atlasURL = new URL("./materials/sky-cloud-atlas.webp?v=sky72",import.meta.url).href;
let shared;

function acquireAtlas(T,invalidate) {
  if (!shared) {
    const listeners=new Set();
    const asset={listeners,settled:false,loaded:false,texture:null};
    shared=asset;
    const finish=ok=>{
      asset.loaded=ok;
      asset.settled=true;
      for(const redraw of asset.listeners)redraw();
    };
    asset.texture=new T.TextureLoader().load(atlasURL,()=>finish(true),undefined,()=>finish(false));
    asset.texture.colorSpace=T.NoColorSpace;
    asset.texture.flipY=false;
    asset.texture.wrapS=T.RepeatWrapping;
  }
  const asset=shared;
  asset.listeners.add(invalidate);
  return {asset,release(){
    asset.listeners.delete(invalidate);
    if(!asset.listeners.size && shared===asset){shared=null;asset.texture.dispose();}
  }};
}

function moonAppearance(date,latitude) {
  const rad=Math.PI/180;
  // A mean synodic month sets the illuminated fraction. The approximate local
  // transit puts a waxing moon in the evening and a waning one in the morning.
  const cycles=(date.getTime()-Date.UTC(2000,0,6,18,14))/(29.530588853*86400000);
  const phase=(cycles-Math.floor(cycles))*2*Math.PI;
  const solarLongitude=(date.getTime()-Date.UTC(2000,2,20))/(365.2422*86400000)*2*Math.PI;
  const decl=Math.asin(Math.sin(23.44*rad)*Math.sin(solarLongitude+phase));
  const hour=(date.getHours()+date.getMinutes()/60-12)*Math.PI/12-phase;
  const lat=latitude*rad;
  return {
    x:-Math.cos(decl)*Math.sin(hour),
    y:Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(hour),
    z:Math.sin(lat)*Math.cos(decl)*Math.cos(hour)-Math.cos(lat)*Math.sin(decl),
    phase,
  };
}

export function createSkyUniforms(T,invalidate=()=>{}) {
  const uniforms={
    msAtlas:{value:null},msLoaded:{value:0},msBlue:{value:new T.Color(0x85b8df)},
    msSunColor:{value:new T.Color(0xffecdc)},msSunDir:{value:new T.Vector3(.5,.8,.3).normalize()},
    msMoonDir:{value:new T.Vector3(0,-1,0)},msMoonPhase:{value:0},
    msAir:{value:new T.Vector4(.08,0,0,0)},msDrift:{value:0},
  };
  const {asset,release}=acquireAtlas(T,()=>{
    uniforms.msLoaded.value=asset.loaded?1:0;
    invalidate();
  });
  uniforms.msAtlas.value=asset.texture;
  uniforms.msLoaded.value=asset.loaded?1:0;
  return {uniforms,get ready(){return asset.settled;},
    update(s){
      uniforms.msBlue.value.setHex(s.sky);
      uniforms.msSunColor.value.setHex(s.sun);
      uniforms.msSunDir.value.fromArray(s.direction).normalize();
      uniforms.msAir.value.set(s.cloud||0,s.mist||0,s.night||0,Math.max(s.rain||0,s.snow||0));
      // A full azimuthal revolution spans several days, wrapping continuously at the seam.
      uniforms.msDrift.value=((s.stamp%10080)+10080)%10080/10080;
      const moon=moonAppearance(new Date(),s.latitude ?? 24.15);
      uniforms.msMoonDir.value.set(moon.x,moon.y,moon.z);
      uniforms.msMoonPhase.value=moon.phase;
    },
    dispose:release,
  };
}

export const skyGLSL=`
uniform sampler2D msAtlas;
uniform float msLoaded,msMoonPhase,msDrift;
uniform vec3 msBlue,msSunColor,msSunDir,msMoonDir;
uniform vec4 msAir;
float msGrain(vec3 v) {
  vec3 cell=floor(v),f=fract(v); f=f*f*(3.-2.*f);
  vec3 k=vec3(53.,113.,37.); float n=dot(cell,k);
  return mix(mix(mix(fract(sin(n)*4375.1),fract(sin(n+k.x)*4375.1),f.x),
                 mix(fract(sin(n+k.y)*4375.1),fract(sin(n+k.x+k.y)*4375.1),f.x),f.y),
             mix(mix(fract(sin(n+k.z)*4375.1),fract(sin(n+k.x+k.z)*4375.1),f.x),
                 mix(fract(sin(n+k.y+k.z)*4375.1),fract(sin(n+k.x+k.y+k.z)*4375.1),f.x),f.y),f.z);
}
vec3 museumSky(vec3 worldRay) {
  vec3 d=normalize(worldRay);
  float up=clamp(d.y,0.,1.),horizon=pow(1.-up,3.);
  float cloud=msAir.x,mist=msAir.y,night=msAir.z,wet=msAir.w;
  float facing=max(0.,dot(d,msSunDir));
  float lowSun=(1.-smoothstep(.17,.72,msSunDir.y))*(1.-night);
  float silver=pow(facing,7.)*(1.-cloud*.68);
  vec2 uv=vec2(atan(d.z,d.x)*.1591549431+.5,acos(up)*.6366197724);
  float v=clamp(uv.y*.499,.001,.498);
  float fair,thin,storm,relief,fibre,stars=0.;
  if(msLoaded>.5) {
    vec3 data=texture2D(msAtlas,vec2(uv.x+msDrift+.08,v)).rgb;
    vec3 fine=texture2D(msAtlas,vec2(uv.x+msDrift+.08,v+.5)).rgb;
    vec2 upper=vec2(uv.x-msDrift+.21,v);
    fair=data.r; thin=texture2D(msAtlas,upper).g; storm=data.b;
    relief=fine.r; fibre=texture2D(msAtlas,upper+vec2(0.,.5)).g;
    if(night>.01)stars=texture2D(msAtlas,vec2(uv.x,v+.5)).b;
  } else {
    float n=.61*msGrain(d*14.)+.29*msGrain(d*31.)+.10*msGrain(d*74.);
    fair=smoothstep(.47,.70,n); thin=smoothstep(.45,.73,msGrain(d*22.));
    storm=n;relief=fair;fibre=thin;
  }
  float cover=smoothstep(.025,.80,fair)*( .47+.51*cloud );
  float veil=thin*(.42+.27*lowSun+.12*cloud);
  float deck=smoothstep(.41,.94,cloud);
  vec3 zenith=msBlue*mix(.77,.61,night);
  vec3 haze=mix(vec3(.65,.76,.85),msSunColor,.22+.58*lowSun);
  vec3 day=mix(zenith,haze,.83*horizon);
  day+=msSunColor*(.09*pow(facing,3.)+.30*silver)*(1.-deck);
  vec3 lit=mix(vec3(.82,.88,.96),msSunColor,.20+lowSun*(.40+.30*facing));
  vec3 under=mix(msBlue*.64+vec3(.17,.18,.20),vec3(.42,.31,.38),lowSun*.62);
  day=mix(day,lit*(.75+.32*fibre),clamp(veil,0.,.77));
  vec3 banks=mix(under,lit,smoothstep(.06,.94,relief))+
             msSunColor*silver*(.20+.38*lowSun)*(1.-smoothstep(.45,.93,fair));
  day=mix(day,banks,clamp(cover*1.22,0.,1.));
  vec3 overcast=mix(vec3(.16,.20,.26),vec3(.76,.79,.82),storm);
  overcast=mix(overcast,overcast*vec3(1.14,.86,.72),lowSun*(.24+.38*facing));
  day=mix(day,overcast,deck*(.77+.20*wet));
  float optical=clamp(.75*cover+.40*veil+.83*deck+.45*mist,0.,1.);
  float sunDisc=smoothstep(.99991,.999985,facing);
  day+=msSunColor*(sunDisc*2.5+pow(facing,180.)*.21)*(1.-optical)*(1.-optical);
  vec3 nightSky=mix(vec3(.006,.014,.033),vec3(.12,.13,.16),horizon*.90);
  nightSky+=vec3(.24,.28,.34)*stars*smoothstep(.08,.46,up)*(1.-optical);
  vec3 nightCloud=mix(vec3(.028,.041,.070),vec3(.127,.145,.18),relief);
  nightCloud+=vec3(.075,.036,.016)*horizon;
  nightSky=mix(nightSky,nightCloud,clamp(.82*cover+.51*veil,0.,.95));
  nightSky=mix(nightSky,mix(vec3(.026,.040,.062),vec3(.12,.14,.164),storm),deck*.92);
  if(msMoonDir.y>0.) {
    float md=max(0.,dot(d,msMoonDir)),brightness=.5-.5*cos(msMoonPhase);
    vec3 tangent=normalize(cross(vec3(0.,1.,.001),msMoonDir));
    vec2 disk=vec2(dot(d,tangent),dot(d,cross(msMoonDir,tangent)))/.0062;
    float radius=dot(disk,disk);
    if(md>.9998 && radius<1.12) {
      float nz=sqrt(max(0.,1.-radius));
      float terminator=disk.x*sin(msMoonPhase)-nz*cos(msMoonPhase);
      float moon=smoothstep(-.12,.12,terminator)*(1.-smoothstep(.78,1.1,radius));
      nightSky+=vec3(.86,.88,.81)*moon*(1.-optical);
    }
    nightSky+=vec3(.105,.13,.20)*brightness*pow(md,88.)*(1.-optical);
  }
  vec3 sky=mix(day,nightSky,night);
  vec3 fog=mix(vec3(.57,.62,.65),vec3(.084,.094,.109),night);
  return mix(sky,fog,clamp(mist*(.35+.56*horizon),0.,.91));
}
`;
