// Reuse uniform cells across the garden, its reflected image and the glazed roof.
export function gardenLighting(T) {
  const uniforms={
    gardenLeaf:{value:new T.Color()}, gardenWeather:{value:new T.Vector4()},
    gardenSky:{value:new T.Color()}, gardenSun:{value:new T.Color()}, gardenWindow:{value:new T.Color()},
    gardenRay:{value:new T.Vector3()}, gardenSunPower:{value:1}, gardenAmbient:{value:1}, gardenNight:{value:0}
  };
  return {uniforms, update(sample) {
    uniforms.gardenLeaf.value.setHex(sample.foliage??0x82915f);
    uniforms.gardenWeather.value.set(sample.cloud||0,sample.rain||0,sample.snow||0,sample.mist||0);
    uniforms.gardenSky.value.setHex(sample.sky);
    uniforms.gardenSun.value.setHex(sample.sun);
    uniforms.gardenWindow.value.setHex(sample.window);
    uniforms.gardenRay.value.fromArray(sample.direction);
    uniforms.gardenSunPower.value=sample.sunPower;
    uniforms.gardenAmbient.value=sample.ambientPower;
    uniforms.gardenNight.value=sample.night;
  }};
}

// The park photograph already has daylight baked in. Separate its bright sky
// from the darker tree canopy so the horizon can glow while leaves fall into shade.
export const gardenShader=`
uniform vec4 gardenWeather;
uniform vec3 gardenLeaf,gardenSky, gardenSun, gardenWindow, gardenRay;
uniform float gardenSunPower, gardenAmbient, gardenNight;
float gardenNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 t=vec4(dot(cell,vec2(127.1,311.7)))+vec4(0.,127.1,311.7,438.8);
  vec4 n=fract(sin(t)*43758.5453);
  return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
}
vec3 gardenRadiance(vec3 rgb, vec3 view) {
  float lum=dot(rgb,vec3(.2126,.7152,.0722));
  float openSky=smoothstep(.27,.91,lum)*smoothstep(-.08,.24,view.y);
  vec3 skyHue=gardenSky/max(.025,max(gardenSky.r,max(gardenSky.g,gardenSky.b)));
  vec3 sunHue=gardenSun/max(.025,max(gardenSun.r,max(gardenSun.g,gardenSun.b)));
  vec3 leafHue=gardenLeaf/max(.02,dot(gardenLeaf,vec3(.2126,.7152,.0722)));
  float leafMask=smoothstep(.004,.075,rgb.g-rgb.b)*(1.-openSky);
  rgb=mix(rgb,lum*leafHue,.68*leafMask);
  rgb=mix(rgb,vec3(lum*.74+.15),gardenWeather.z*.38*leafMask);
  vec3 leaves=rgb*mix(.028,1.,pow(gardenAmbient,1.7))
              *mix(skyHue, sunHue,.17+.45*gardenSunPower);
  vec3 sky=gardenSky*(.64+.50*lum);
  float facing=pow(max(0.,dot(normalize(view),gardenRay)),5.);
  sky+=gardenSun*sqrt(gardenSunPower)*facing*(1.-gardenNight)*(.12+.54*(1.-gardenRay.y));
  if(gardenWeather.x>.04 && view.y>.025){
    vec2 p=view.xz/max(.11,view.y+.065)*1.6;
    float cloud=.65*gardenNoise(p)+.35*gardenNoise(p*2.6+vec2(4.,2.));
    sky*=mix(1.,.76+.55*cloud,gardenWeather.x);
  }
  vec3 scene=mix(leaves,sky,openSky);
  // Scattering lifts distant silhouettes and removes hard cloud contrast without
  // changing the incident energy already supplied by the weather model.
  return mix(scene,gardenSky*(.58+.24*max(0.,view.y)),gardenWeather.w*.63+gardenWeather.x*.085);

}
`;
