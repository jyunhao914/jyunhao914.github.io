// Slopes are in world metres. Two staggered lattices of impacts, with each
// centre far enough from the cell boundary for the last ring to die inside it.
// Filter the wave packet at grazing angles before it becomes sub-pixel noise.
export const waterResponse=`
  vec3 dropWave(vec2 uv,float clock,float footprint){
    vec2 cell=floor(uv);
    vec3 h=fract(cell.xyx*vec3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    vec3 seed=fract((h.xxy+h.yzz)*h.zyx);
    vec2 delta=fract(uv)-(.28+.44*seed.xy);
    float r=length(delta);
    float t=fract(clock*(.73+.41*seed.z)+seed.y*13.51);
    float packet=r-.33*t;
    float pulse=smoothstep(0.,.04,t)*(1.-smoothstep(.26,.78,t))*
      (1.-smoothstep(.19,.275,r))*exp(-420.*packet*packet);
    float ridge=sin(116.*packet);
    float visible=pulse*(1.-smoothstep(.014,.058,footprint))*(.23+.77*seed.z);
    // Only the near side of the crest catches the same patch of sky.
    float sheen=.55+.40*dot(vec2(.67,.74),delta/max(.01,r));
    return vec3(delta/max(.01,r)*ridge,max(0.,ridge)*sheen)*visible;
  }
  vec3 rainWave(vec2 p,float footprint){
    if(gardenWeather.y<.001 || footprint>.04)return vec3(0.);
    vec3 x=dropWave(p*1.85,parkWind.w*1.72,footprint*1.85);
    vec3 y=dropWave(mat2(.80,.60,-.60,.80)*p*2.37+17.68,parkWind.w*2.31,footprint*2.37);
    y.xy=mat2(.80,-.60,.60,.80)*y.xy;
    return (x+.71*y)*gardenWeather.y;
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
  return {waterImage:{value:null},waterDomain:{value:new T.Vector4(0,0,1,1)},
    waterEye:{value:new T.Vector3()},waterWeight:{value:0}};
}
export const waterOptics=`
  uniform sampler2D waterImage;
  uniform vec4 waterDomain;
  uniform vec3 waterEye;
  uniform float waterWeight;
  vec4 shoreView(vec3 p,vec3 r){
    if(waterWeight<.001)return vec4(0.);
    // Intersect a short segment along the perturbed reflection ray, then
    // project it back from the last capture eye. This keeps architecture
    // registered during a pan and limits stretching at grazing angles.
    float reach=mix(2.4,6.5,smoothstep(.03,.64,r.y));
    vec3 q=p+reach*r;
    float rise=max(.04,q.y-waterEye.y);
    vec2 uv=(waterEye.xz+(q.xz-waterEye.xz)*(p.y-waterEye.y)/rise-waterDomain.xy)/waterDomain.zw+.5;
    vec2 edge=abs(uv-.5);
    float valid=1.-smoothstep(.44,.495,max(edge.x,edge.y));
    vec3 sampleRGB=texture2D(waterImage,uv).rgb;
    return vec4(sampleRGB,valid*waterWeight*smoothstep(-.03,.08,r.y));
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
