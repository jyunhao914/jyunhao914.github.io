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
    // Differentiate before rotating the cut. A fragment quad that
    // crosses the door sill must never see a ten-metre texture jump.
    vec2 dx=dFdx(lobbyPoint.xz),dy=dFdy(lobbyPoint.xz);
    if(turnSlab){dx=dx.yx;dy=dy.yx;}
    vec2 pixelSize=max(abs(dx)+abs(dy),vec2(.00025));
    // Integrate the 3 mm grout line over each pixel footprint. At glancing
    // angles several texels straddle a joint and can see both slabs.
    vec2 band=vec2(.0015);
    vec2 seam=clamp((band+.5*pixelSize-edge)/pixelSize,0.,1.)-
              clamp((-band+.5*pixelSize-edge)/pixelSize,0.,1.);
    float joint=1.-(1.-seam.x)*(1.-seam.y);
    // Small integer hash also reproduced in the offline mesh export.
    float seed=mod(slab.x*31.+slab.y*57.+slab.x*slab.y*13.,251.);
    vec2 ids=mod((seed+vec2(17.,37.))*(seed+vec2(71.,3.)),251.)/251.;
    float polish=ids.y;
    vec2 cutScale=vec2(.306,.151);
    vec2 strip=vec2(.018+.65*ids.y,(floor(ids.x*6.)+.5)/6.-.0755);
    vec2 cut=strip+inside*cutScale;
    vec2 du=dx*(cutScale/moduleSize),dv=dy*(cutScale/moduleSize);
    vec3 bed=textureGrad(map,cut,du,dv).rgb;
    // Read the same mineral in two frequency bands. Rebase every slab
    // independently. Explicit gradients keep the cut from becoming a wide
    // mip seam, including where the corridor changes direction.
    vec2 localStone=inside*moduleSize;
    vec2 mmScale=vec2(1.62,1.44);
    vec2 microUV=localStone*mmScale+ids.yx;
    vec3 mineralBed=textureGrad(map,microUV,dx*mmScale,dy*mmScale).rgb;
    float grain=mineralBed.g;
    float sheetBlend=smoothstep(.0,.065,abs(fract(microUV.y*6.+.5)-.5))*
      smoothstep(.0,.019,abs(fract(microUV.x+.5)-.5));
    grain=mix(.081,grain,sheetBlend);
    float fleck=smoothstep(.095,.202,grain);
    float quartz=smoothstep(.063,.150,bed.g*.41+grain*.59);
    float mica=smoothstep(.014,.065,grain);
    // Warm honed granite. Retain the individual mineral cuts under the
    // skylight instead of letting the mirror dominate at eye level.
    vec3 body=bed*vec3(.84,.79,.71)+vec3(.211,.190,.157);
    vec3 tone=mix(vec3(.93,.971,1.02),vec3(1.053,1.009,.958),ids.x);
    body*=tone*(.89+.19*polish+.14*quartz)*(.795+.153*mica+.58*grain);
    diffuseColor.rgb=diffuse*(body+vec3(.026,.025,.023)*fleck);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.051,.046),joint);
  `).replace("#include <roughnessmap_fragment>",`
    float cutRoughness=textureGrad(roughnessMap,cut,du,dv).g;
    float traffic=turnSlab?abs(paving.y-1.85):abs(paving.x-.19);
    float wear=(1.-smoothstep(.26,1.95,traffic))*.015;
    float roughnessFactor=clamp(.285+.063*polish+.25*(cutRoughness-.53)+.025*quartz-.031*fleck-wear,.247,.396);
    roughnessFactor=mix(roughnessFactor,.72,joint);
  `).replace("#include <normal_fragment_maps>",`
    vec2 width=.0025+.55*pixelSize;
    vec2 roll=(1.-smoothstep(vec2(0.),width,edge))*(.0025/width)*sign(inside-.5);
    vec2 mineral=textureGrad(normalMap,cut,du,dv).rg*2.-1.;
    // Fine cleavages catch light. The broad relief of a cut rock is lost
    // when the face is polished, so suppress long undulations.
    vec2 flecks=textureGrad(normalMap,microUV,dx*mmScale,dy*mmScale).rg*2.-1.;
    vec2 slope=mineral*.031+flecks*(.055*sheetBlend)+.079*roll;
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
