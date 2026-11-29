import {createSkyUniforms,skyGLSL} from "./sky-atmosphere.js?v=sky72";
// Reuse uniform cells across the garden, its reflected image and the glazed roof.
export function gardenLighting(T,invalidate) {
  const atmosphere=createSkyUniforms(T,invalidate);
  const maskState={value:0};
  const mask=new T.TextureLoader().load(new URL("./materials/garden-sky-mask.webp",import.meta.url).href,
    ()=>{maskState.value=1;invalidate();},undefined,()=>{maskState.value=-1;invalidate();});
  mask.wrapS=T.RepeatWrapping;

  const uniforms={
    ...atmosphere.uniforms, gardenSkyMask:{value:mask}, gardenMaskState:maskState,

    gardenLeaf:{value:new T.Color()}, gardenWeather:{value:new T.Vector4()},
    gardenSky:{value:new T.Color()}, gardenSun:{value:new T.Color()}, gardenWindow:{value:new T.Color()},
    gardenRay:{value:new T.Vector3()}, gardenSunPower:{value:1}, gardenAmbient:{value:1}, gardenNight:{value:0}
  };
  return {uniforms,get ready(){return atmosphere.ready && maskState.value!==0;},dispose(){atmosphere.dispose();mask.dispose();}, update(sample) {
    atmosphere.update(sample);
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

// The optical matte is registered to the tree photograph. Sky directions are
// world-space even when the reflected tree image includes finite parallax.
export const gardenUniformGLSL=`
uniform vec4 gardenWeather;
uniform vec3 gardenLeaf,gardenSky,gardenSun,gardenWindow,gardenRay;
uniform float gardenSunPower,gardenAmbient,gardenNight;
`;
export const gardenShader=skyGLSL+gardenUniformGLSL+`
uniform sampler2D gardenSkyMask;
uniform float gardenMaskState;
vec3 gardenRadiance(vec3 rgb, vec3 view, vec2 treeUv) {
  float skyGap=gardenMaskState>.5?texture2D(gardenSkyMask,treeUv).r:
    smoothstep(.30,.85,dot(rgb,vec3(.2126,.7152,.0722)))*smoothstep(-.08,.24,view.y);
  vec3 sky=museumSky(normalize(view));
  // Remove the white daylight originally mixed into translucent leaf edges
  // before compositing them against the current sky, especially at night.
  vec3 foreground=max(vec3(0.),(rgb-skyGap*vec3(.77,.80,.82))/max(.035,1.-skyGap));
  rgb=mix(rgb,foreground,.79);
  float lum=dot(rgb,vec3(.2126,.7152,.0722));
  vec3 skyHue=gardenSky/max(.025,max(gardenSky.r,max(gardenSky.g,gardenSky.b)));
  vec3 sunHue=gardenSun/max(.025,max(gardenSun.r,max(gardenSun.g,gardenSun.b)));
  vec3 leafHue=gardenLeaf/max(.02,dot(gardenLeaf,vec3(.2126,.7152,.0722)));
  float leafMask=smoothstep(.004,.075,rgb.g-rgb.b);
  rgb=mix(rgb,lum*leafHue,.48*leafMask);
  rgb=mix(rgb,vec3(lum),.62*gardenNight);
  rgb=mix(rgb,vec3(lum*.74+.15),gardenWeather.z*.38*leafMask);
  vec3 leaves=rgb*mix(.028,1.,pow(gardenAmbient,1.7))*
    mix(skyHue,sunHue,.17+.45*gardenSunPower);
  leaves*=1.-.40*gardenNight*smoothstep(.0,.24,view.y);
  leaves=mix(leaves,gardenSky*(.58+.24*max(0.,view.y)),gardenWeather.w*.63+gardenWeather.x*.085);
  return mix(leaves,sky,skyGap);
}
`;
