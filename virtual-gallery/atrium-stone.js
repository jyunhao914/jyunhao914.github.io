// Six 768 x 144 strips of the same granite, photographed without grout.
// Each slab gets a stable cut from a strip, in the same coordinates for
// colour, relief and polish. Differentiate the continuous stone plane, not
// the atlas offsets, to avoid mip flashes at joints during a walk.
export function lobbyGranite(shader,doorZ,doorLeft){
  shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
    bool turnSlab=lobbyPoint.z<${doorZ.toFixed(4)};
    vec2 paving=turnSlab?vec2(lobbyPoint.z-(${doorZ.toFixed(4)}),lobbyPoint.x-${doorLeft.toFixed(4)}):lobbyPoint.xz;
    const vec2 moduleSize=vec2(1.85,1.05);
    vec2 course=paving/moduleSize;
    course.x+=.5*mod(floor(course.y),2.);
    vec2 slab=floor(course);
    vec2 inside=fract(course);
    vec2 edge=min(inside,1.-inside)*moduleSize;
    vec2 pixelSize=max(fwidth(paving),vec2(.00025));
    vec2 seam=(1.-smoothstep(.0012-.56*pixelSize,.0019+.56*pixelSize,edge))*min(vec2(1.),.0036/pixelSize);
    float joint=max(seam.x,seam.y);
    // Small integer hash also reproduced in the offline mesh export.
    float seed=mod(slab.x*31.+slab.y*57.+slab.x*slab.y*13.,251.);
    vec2 ids=mod((seed+vec2(17.,37.))*(seed+vec2(71.,3.)),251.)/251.;
    float polish=ids.y;
    vec2 cutScale=vec2(.306,.151);
    vec2 strip=vec2(.018+.65*ids.y,(floor(ids.x*6.)+.5)/6.-.0755);
    vec2 cut=strip+inside*cutScale;
    vec2 du=dFdx(paving)*(cutScale/moduleSize),dv=dFdy(paving)*(cutScale/moduleSize);
    vec3 bed=textureGrad(map,cut,du,dv).rgb;
    // Sub-grain from the same scan. The whole sheet is periodic only in
    // this fine pass. Suppress the ends of the strips and their cut lines.
    vec2 detail=paving*vec2(.563,.501)+vec2(.207,.056);
    float grain=texture2D(map,detail).g;
    float detailWeight=smoothstep(.01,.12,abs(fract(detail.y*6.+.5)-.5));
    grain=mix(.078,grain,detailWeight);
    float crystal=smoothstep(.081,.193,grain);
    vec3 body=bed*vec3(.264,.278,.286)+vec3(.022,.022,.022);
    body*=.90+.14*ids.x+.62*grain;
    diffuseColor.rgb=diffuse*(body+vec3(.012,.011,.010)*crystal);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016,.015,.014),joint);
  `).replace("#include <roughnessmap_fragment>",`
    float cutRoughness=textureGrad(roughnessMap,cut,du,dv).g;
    float wear=(1.-smoothstep(.38,2.05,abs(paving.x-.19)))*.018;
    float roughnessFactor=clamp(.175+.046*polish+.33*(cutRoughness-.53)+.013*crystal-wear,.144,.29);
    roughnessFactor=mix(roughnessFactor,.67,joint);
  `).replace("#include <normal_fragment_maps>",`
    // Both cut edges roll down into the filled joint. Average the 2.5 mm
    // bevel over pixel coverage, so it vanishes smoothly with distance.
    vec2 width=.0025+.55*pixelSize;
    vec2 roll=(1.-smoothstep(vec2(0.),width,edge))*(.0025/width)*sign(inside-.5);
    vec2 mineral=textureGrad(normalMap,cut,du,dv).rg*2.-1.;
    vec2 slope=mineral*.128+.048*roll;
    if(turnSlab)slope=slope.yx;
    normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
  `);
}

// Irradiance under a finite, downward-facing Lambertian strip. Integrate
// cos(theta)^2 / distance^2 along its length and limit it at the light trap.
export const stripLighting=`
  float stripPrimitive(float x){
    return atan(x)+x/(1.+x*x);
  }
  float stripLight(vec2 delta,float span,float height){
    float sq=height*height;
    float invR=inversesqrt(delta.y*delta.y+sq);
    float ends=stripPrimitive((delta.x+span)*invR)-stripPrimitive((delta.x-span)*invR);
    return ends*.31831*sq*height*invR*invR*invR;
  }
`;

export const benchLight=`
  if(abs(p.y)<.02 && p.z>-5. && p.z<3.8){
    // Bench U runs along the long edge. Positive V points into the room.
    vec2 sideUV=vec2(p.z-.94,4.99-p.x);
    vec2 backUV=p.xz-vec2(-3.23,-3.848);
    float light=0.;
    if(abs(sideUV.x)<2.45&&abs(sideUV.y)<1.62){
      vec2 foot=max(abs(vec2(abs(sideUV.x)-.81,sideUV.y))-vec2(.108,.18),0.);
      float open=smoothstep(.0,.097,length(foot));
      light+=stripLight(sideUV-vec2(0.,.22),1.158,.316)*open*smoothstep(.025,.205,sideUV.y);
    }
    if(abs(backUV.x)<2.67&&abs(backUV.y)<1.5){
      light+=stripLight(backUV-vec2(0.,.278),1.531,.253)*smoothstep(.232,.309,backUV.y);
    }
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*light*vec3(1.,.62,.31)*(1.12+1.54*gardenNight);
  }
`;
