import {createSkyUniforms,skyGLSL} from "./sky-atmosphere.js?v=garden84";

// Integrate the light crossing the solar disc once for the whole site. The
// top half of the sky atlas holds the two cloud layers in R and G. One texel
// at this resolution spans about 0.7 degrees, close to the disc's diameter.
// Keep a small CPU copy so mirrors, foliage and glass need no extra GPU pass.
function cloudTransmission(T,u){
  const width=512,height=128,{smoothstep,lerp}=T.MathUtils;
  let pixels;
  function layer(channel,rate,dx,dz,drift){
    const ray=u.msSunDir.value,shift=.22+.78*ray.y;
    const cycle=(u.msTravel.value*rate+.5)%1;
    function read(phase){
      const x=ray.x-dx*phase*shift,z=ray.z-dz*phase*shift;
      const a=(Math.atan2(z,x)/(2*Math.PI)+.5+drift)*width-.5;
      const b=T.MathUtils.clamp(Math.atan2(Math.hypot(x,z),ray.y)*.31767*height*2-.5,0,height-1);
      const i=Math.floor(a),j=Math.floor(b),left=i&(width-1),right=(i+1)&(width-1);
      function row(y){
        const start=y*width*4+channel;
        return lerp(pixels[start+4*left],pixels[start+4*right],a-i);
      }
      return lerp(row(j),row(Math.min(j+1,height-1)),b-j)/255;
    }
    // Same overlapping drift cycles as museumSky, including the wrap.
    return lerp(read((cycle+.5)%1-.5),read(cycle-.5),smoothstep(Math.min(cycle,1-cycle),.075,.425));
  }
  return ()=>{
    const {x:cloud,y:mist,z:night}=u.msAir.value;
    if(!u.msLoaded.value||night>=.9||cloud>=.9||pixels===null)return 1;
    if(!pixels){
      const image=u.msAtlas.value.image,canvas=document.createElement("canvas");
      canvas.width=width;canvas.height=height;
      try{
        const ctx=canvas.getContext("2d");
        ctx.imageSmoothingQuality="high";
        ctx.drawImage(image,0,0,image.width,image.height/2,0,0,width,height);
        pixels=ctx.getImageData(0,0,width,height).data;
      }catch{pixels=null;return 1;}
    }
    const {x,y}=u.msFlow.value,drift=u.msDrift.value;
    const fair=layer(0,.0125,x*.57,y*.57,drift+.08);
    const thin=layer(1,.0058,(.963*x-.269*y)*.49,(.269*x+.963*y)*.49,.21-drift);
    const low=(1-smoothstep(u.msSunDir.value.y,.17,.72))*(1-night);
    const cover=smoothstep(fair,.025,.80)*(.47+.51*cloud);
    const veil=thin*(.42+.27*low+.12*cloud);
    // The weather sample already attenuates a solid cloud deck and fog.
    // Only the passing banks modulate the remaining direct component.
    const contrast=(.38+.51*smoothstep(cloud,.02,.48))*(1-smoothstep(cloud,.5,.9))*(1-mist)*(1-night);
    return 1-contrast*(1-(1-.75*cover-.40*veil)**2);
  };
}

// Reuse uniform cells across the garden, its reflected image and the glazed roof.
export function gardenLighting(T,invalidate) {
  const atmosphere=createSkyUniforms(T,invalidate);
  const maskState={value:0};
  const mask=new T.TextureLoader().load(new URL("./materials/garden-sky-mask.webp",import.meta.url).href,
    ()=>{maskState.value=1;invalidate();},undefined,()=>{maskState.value=-1;invalidate();});
  mask.wrapS=T.RepeatWrapping;

  const uniforms={
    ...atmosphere.uniforms, parkWind:atmosphere.uniforms.msFlow, gardenSkyMask:{value:mask}, gardenMaskState:maskState,

    gardenLeaf:{value:new T.Color()}, gardenWeather:{value:new T.Vector4()},
    gardenSky:{value:new T.Color()}, gardenSun:{value:new T.Color()}, gardenWindow:{value:new T.Color()},
    gardenRay:atmosphere.uniforms.msSunDir, gardenSunPower:{value:1}, gardenBeam:{value:1},
    gardenAmbient:{value:1}, gardenNight:{value:0}
  };
  const transmission=cloudTransmission(T,uniforms);
  let power=1;
  function updateBeam(){
    uniforms.gardenBeam.value=transmission();
    uniforms.gardenSunPower.value=power*uniforms.gardenBeam.value;
  }
  function frame(now,still){
    atmosphere.frame(now,still);
    updateBeam();
  }
  return {uniforms,frame,get solarPower(){return power;},
    get ready(){return atmosphere.ready && maskState.value!==0;},
    dispose(){atmosphere.dispose();mask.dispose();}, update(sample) {
    atmosphere.update(sample);
    uniforms.gardenLeaf.value.setHex(sample.foliage??0x82915f);
    uniforms.gardenWeather.value.set(sample.cloud||0,sample.rain||0,sample.snow||0,sample.mist||0);
    uniforms.gardenSky.value.setHex(sample.sky);
    uniforms.gardenSun.value.setHex(sample.sun);
    uniforms.gardenWindow.value.setHex(sample.window);
    power=sample.sunPower;
    updateBeam();
    uniforms.gardenAmbient.value=sample.ambientPower;
    uniforms.gardenNight.value=sample.night;
  }};
}

// The optical matte is registered to the tree photograph. Sky directions are
// world-space even when the reflected tree image includes finite parallax.
export const gardenUniformGLSL=`
uniform vec4 gardenWeather,parkWind;
vec2 movingShade(vec2 metres){
  float cycle=dot(metres,parkWind.xy)*.77-parkWind.w*1.91;
  return parkWind.xy*parkWind.z*(.083*sin(cycle)+.036*sin(.66*metres.x+1.13*metres.y-parkWind.w*2.88));
}
uniform vec3 gardenLeaf,gardenSky,gardenSun,gardenWindow,gardenRay;
uniform float gardenSunPower,gardenAmbient,gardenNight;
`;
export const gardenShader=skyGLSL+gardenUniformGLSL+`
uniform sampler2D gardenSkyMask;
uniform float gardenMaskState;
// Distant canopy is a spherical impostor. Sample its cutout and colour
// on the same moving ray in the façade, pool and direct view. The sky
// remains in celestial coordinates, and stems on the horizon stay still.
vec2 crownRay(vec2 uv){
  float height=smoothstep(.505,.63,uv.y)*(1.-smoothstep(.91,1.,uv.y));
  vec2 ground=vec2(cos(uv.x*6.283185),sin(uv.x*6.283185));
  float tilt=dot(ground,parkWind.xy),t=parkWind.w;
  float phase=tilt*14.+uv.y*9.;
  float sway=.00066*sin(phase-1.73*t)+.00031*sin(phase*3.+.78*t);
  float tip=.00017*sin(phase*6.+uv.y*82.-4.8*t);
  return uv+height*parkWind.z*vec2(sway+tip,.57*sway+1.3*tip);
}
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
  // Transmission varies as foreground crowns pass over the far leaves.
  leaves*=1.+gardenSunPower*.16*leafMask*parkWind.z*sin(49.*view.x+17.*view.y-parkWind.w*1.37)*sin(91.*view.y+35.*view.z+2.37*parkWind.w);
  leaves*=1.-.40*gardenNight*smoothstep(.0,.24,view.y);
  leaves=mix(leaves,gardenSky*(.58+.24*max(0.,view.y)),gardenWeather.w*.63+gardenWeather.x*.085);
  return mix(leaves,sky,skyGap);
}
`;
