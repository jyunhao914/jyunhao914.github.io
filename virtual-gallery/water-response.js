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
