// The roof and its internal diffusers share a single setting-out grid.
// The coordinates are in the upper gallery, before the garden translation.
export const lights = [
  {x:-7.22,width:2.22,cols:2,rows:4},
  {x:.44,width:6.74,cols:6,rows:3},
  {x:6.47,width:1.02,cols:1,rows:4}
];

// Evaluate in scene-linear light. Daylight arriving at the glazing and
// the warm perimeter lamps have independent spectra and intensities.
export const lampGLSL=`
  vec3 lanternSky(){
    vec3 sky=(.67*vec3(.71,.86,1.08)+.33*gardenSky)*gardenAmbient;
    vec3 skyFlux=sky+gardenSun*gardenSunPower*max(.0,gardenRay.y)*.94;
    return mix(skyFlux,vec3(.40,.256,.14),gardenNight);
  }
  vec3 lanternWash(){
    return vec3(1.,.811,.607)*(.66+.29*gardenNight);
  }
  vec2 lanternCell(vec2 p,vec2 stepSize){
    return abs(fract(p/stepSize)-.5)*stepSize;
  }
  // Frosted laminate. The outer mullions are 1.20 metres above the
  // diffuser, so their penumbra moves with the outside sun. The lower
  // glazing bars remain in focus even when the roof is in shade.
  vec3 silkLight(vec3 point,vec3 gaze){
    vec2 q=point.xz-vec2(.44,-38.55),span=vec2(6.74,4.14),count=vec2(6.,3.);
    if(point.x< -5.){q.x=point.x+7.22;span.x=2.22;count=vec2(2.,4.);}
    if(point.x>5.){q.x=point.x-6.47;span.x=1.02;count=vec2(1.,4.);}
    vec2 cell=span/count;
    vec2 rim=span*.5-abs(q),p=q+span*.5;
    vec2 seat=cell*.5-lanternCell(p,cell);
    vec2 top=q+gardenRay.xz*1.20/max(.22,gardenRay.y);
    vec2 sunGap=span*.5-abs(top);
    float clear=smoothstep(-.26,.31,min(sunGap.x,sunGap.y));
    vec2 bar=cell*.5-lanternCell(top+.5*span,cell);
    float beam=clear*(.69+.31*smoothstep(.0,.14,min(bar.x,bar.y)));
    float gasket=.55+.45*smoothstep(.0,.14,min(seat.x,seat.y));
    float edge=.42+.58*smoothstep(.0,.33,min(rim.x,rim.y));
    vec2 ray=p+.24*gaze.xz/max(.32,abs(gaze.y));
    vec2 bent=cell*.5-lanternCell(ray,cell);
    float rail=.84+.16*smoothstep(.0,.105,min(bent.x,bent.y));
    vec3 sky=lanternSky()*1.36*edge*(.71+.29*gasket)*rail;
    sky+=gardenSun*gardenSunPower*beam*(.68+.59*gardenRay.y)*edge;
    vec3 led=vec3(1.,.68,.394)*(.055+.75*gardenNight)*(.28+.72*exp(-6.*min(seat.x,seat.y)));
    return (sky+led)*gasket;
  }
`;

export function roofLighting(texture){
  // In Blender, orthographic north is at the top of the image. The
  // browser flips the texture on upload. Never multiply by an unloaded map.
  const atlas=texture('lantern-transfer.webp',false,false);
  const ready={value:0};
  atlas.addEventListener('load',()=>{ready.value=1;});
  return shader=>{
    shader.uniforms.lanternField={value:atlas};
    shader.uniforms.lanternReady=ready;
    shader.fragmentShader='uniform sampler2D lanternField; uniform float lanternReady;\n'+shader.fragmentShader;
    return `
      if(p.z< -34.44 && p.y>3.49 && lanternReady>.5){
        vec2 st=(vec2(p.x,-p.z)-vec2(-9.72,34.45))/vec2(17.83,8.2);
        vec3 flux=texture2D(lanternField,st).rgb;
        flux*=flux;
        // The central and flanking rooflights were integrated separately
        // in Cycles. Screens, stools and display bases block different
        // parts of each source, including on the far side of a partition.
        vec3 cool=lanternSky()*(flux.r*6.75+flux.g*8.2);
        vec3 warm=lanternWash()*flux.b*6.8;
        reflectedLight.directDiffuse=vec3(0.);
        reflectedLight.indirectDiffuse=diffuseColor.rgb*(warm+cool+vec3(.046,.041,.038));
      }`;
  };
}
