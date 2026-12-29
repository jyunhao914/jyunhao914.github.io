// Slopes are in world metres. Two staggered lattices of impacts, with each
// centre far enough from the cell boundary for the last ring to die inside it.
// Filter the wave packet at grazing angles before it becomes sub-pixel noise.
export const waterResponse=`
  vec3 dropWave(vec2 uv,float clock,float footprint){
    vec2 cell=floor(uv);
    vec3 h=fract(cell.xyx*vec3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    vec3 seed=fract((h.xxy+h.yzz)*h.zyx);
    // A given patch receives successive drops at different points.
    // Change the centre only while both ends of the envelope are zero.
    float phase=clock*(.73+.41*seed.z)+seed.y*13.51;
    float t=fract(phase);
    vec2 delta=fract(uv)-(.279+.442*fract(seed.xy+floor(phase)*vec2(.618034,.414214)));
    float r=length(delta);
    float packet=r-.33*t;
    float pulse=smoothstep(0.,.04,t)*(1.-smoothstep(.26,.78,t))*
      (1.-smoothstep(.19,.275,r))*exp(-420.*packet*packet);
    float ridge=sin(99.*packet);
    // Uneven fragments of sky and bank light along the moving crest.
    float broken=.69+.31*cos(33.*delta.x+49.*delta.y+seed.z*9.);
    float crown=(1.-smoothstep(.008,.044,abs(r-.21*t)))*(1.-smoothstep(.0,.18,t))*smoothstep(0.,.025,t);
    float visible=pulse*(1.-smoothstep(.014,.058,footprint))*(.23+.77*seed.z);
    // Only the near side of the crest catches the same patch of sky.
    float sheen=.55+.40*dot(vec2(.67,.74),delta/max(.01,r));
    return vec3(delta/max(.01,r)*ridge,max(0.,ridge)*sheen*broken)*visible+
      vec3(0.,0.,crown*.93*(1.-smoothstep(.026,.082,footprint)));
  }
  vec3 rainWave(vec2 p,float footprint){
    if(gardenWeather.y<.001 || footprint>.04)return vec3(0.);
    vec3 x=dropWave(p*1.85,parkWind.w*1.72,footprint*1.85);
    vec3 y=dropWave(mat2(.80,.60,-.60,.80)*p*2.37+17.68,parkWind.w*2.31,footprint*2.37);
    y.xy=mat2(.80,-.60,.60,.80)*y.xy;
    // Fast, small impacts interrupt the long waves in the foreground.
    vec3 z=dropWave(p.yx*4.56+vec2(3.6,-6.1),parkWind.w*3.5,footprint*4.56);
    return (x+.83*y+.84*z.yxz)*gardenWeather.y;
  }
`;

// The garden renderer replaces this fallback when the live sunlight depth
// atlas is available. Standalone previews can still run without a renderer.
export const waterExposure=`
  vec2 waterExposure(vec3 p){return vec2(1.);}
`;

// Off-axis water captures share one target. Domain is in world metres,
// including a filter border beyond the coping and the sides of the stream.
export function waterView(T){
  return {waterImage:{value:null},waterDepth:{value:null},waterDepthScale:{value:0},waterDomain:{value:new T.Vector4(0,0,1,1)},
    waterEye:{value:new T.Vector3()},waterWeight:{value:0}};
}
export const waterOptics=`
  uniform sampler2D waterImage;
  uniform highp sampler2D waterDepth;
  uniform float waterDepthScale;
  uniform vec4 waterDomain;
  uniform vec3 waterEye;
  uniform float waterWeight;
  vec4 shoreView(vec3 p,vec3 r){
    if(waterWeight<.001)return vec4(0.);
    // A ripple displaces a distant treetop much farther than the lip of
    // a stone at the waterline. Project both limits onto the capture:
    // origin is the water point, origin+delta the ray at infinity.
    vec2 origin=(p.xz-waterDomain.xy)/waterDomain.zw+.5;
    float h=p.y-waterEye.y;
    vec2 delta=(waterEye.xz-p.xz+h*r.xz/max(.028,r.y))/waterDomain.zw;
    // The capture looks straight up, near plane at the water. Its own
    // hardware depth is (1 - h / z) / (1 - h / far), so a single
    // multiply gives the interpolation weight without reconstructing z.
    // Start at the surface, then correct at the reprojected hit. Contact
    // points stay put even when reusing a frame during a walk.
    float t=textureLod(waterDepth,origin,0.).r*waterDepthScale;
    vec2 uv=origin+delta*t;
    float u=textureLod(waterDepth,uv,0.).r*waterDepthScale;
    // At a silhouette favour the nearer layer. Otherwise a passing wave
    // could pull a whole strip of the sky in front of a low bank.
    float hit=mix(u,min(t,u),smoothstep(.12,.48,abs(t-u)));
    uv=origin+delta*hit;
    vec2 edge=abs(uv-.5);
    float valid=1.-smoothstep(.44,.495,max(edge.x,edge.y));
    vec3 sampleRGB=texture2D(waterImage,uv).rgb;
    return vec4(sampleRGB,valid*waterWeight*smoothstep(.0,.088,r.y));
  }
  float waterFresnel(float cosine){
    // Unpolarised reflectance at an air/water interface, including the
    // change in viewing angle for the transmitted ray.
    float c=clamp(cosine,0.,1.),q=sqrt(.777+c*c);
    float s=(c-q)/(c+q);
    float p=(1.777*c-q)/(1.777*c+q);
    return .5*(s*s+p*p);
  }
`;
export const waterCurrent=`
  vec3 currentNoise(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return fract((q.xxy+q.yzz)*q.zyx);
  }
  // Continuous value noise, advected with the flow. The three channels
  // are independent so foam patches do not repeat along each wave crest.
  vec3 current(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(currentNoise(i),currentNoise(i+vec2(1,0)),f.x),
      mix(currentNoise(i+vec2(0,1)),currentNoise(i+vec2(1)),f.x),f.y);
  }
`;

// A compact height strip in the water plane's UVs. Match the diagonals of
// lawnGeometry, including the coarser metre squares at the cypress pond.
// Ground is sampled on that lattice only once, never in the frame loop.
export function waterBed(T,ground,x,z,w,d,level,step){
  const width=Math.ceil(w*16),height=Math.ceil(d*16),data=new Uint8Array(width*height);
  const x0=Math.floor((x-w/2)/step),z0=Math.floor((z-d/2)/step);
  const cols=Math.ceil(w/step)+2,rows=Math.ceil(d/step)+2;
  const terrain=new Float32Array(cols*rows);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)
    terrain[j*cols+i]=level-ground((x0+i)*step,(z0+j)*step);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const u=(x+((i+.5)/width-.5)*w)/step-x0,v=(z+(.5-(j+.5)/height)*d)/step-z0;
    const a=Math.floor(u),b=Math.floor(v),k=b*cols+a,s=u-a,t=v-b;
    const h=s+t<1 ? terrain[k]*(1-s-t)+terrain[k+1]*s+terrain[k+cols]*t :
      terrain[k+cols+1]*(s+t-1)+terrain[k+cols]*(1-s)+terrain[k+1]*(1-t);
    // Keep both sides of the waterline in the filter; 1 unit = 3 mm.
    data[j*width+i]=Math.max(0,Math.min(255,Math.round(h*333+40)));
  }
  const map=new T.DataTexture(data,width,height,T.RedFormat);
  map.minFilter=map.magFilter=T.LinearFilter;
  map.name="garden-water-depth";map.needsUpdate=true;
  return map;
}
