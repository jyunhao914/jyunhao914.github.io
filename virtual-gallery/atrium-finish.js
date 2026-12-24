// Static shell only. Red stores distance-weighted ambient visibility, green and
// blue the square roots of the skylight and window view factors. The direct
// sun, changing sky, wall lamps and artwork are evaluated separately at runtime.
// The atlas uses the lobby's axes in metres, 36 texels/m, with padded borders.
export function atriumLight(T,texture){
  const atlas=texture("atrium-light.webp?v=glide123",false,false);
  atlas.generateMipmaps=false;
  atlas.flipY=false;
  atlas.minFilter=T.LinearFilter;
  // Multiple diffuse reflections traced against the same static triangle
  // shell. Channels separate neutral stone, wood, and the indirect cove wash.
  const returns=texture("atrium-return.webp?v=glide123",false,false);
  returns.generateMipmaps=false;
  returns.flipY=false;
  returns.minFilter=T.LinearFilter;
  const ready={value:0};
  atlas.addEventListener("load",()=>{ready.value=1;});
  function install(shader,projection){
    shader.uniforms.atriumLight={value:atlas};
    shader.uniforms.atriumReady=ready;
    shader.uniforms.atriumReturn={value:returns};
    shader.fragmentShader=`
      uniform sampler2D atriumLight,atriumReturn;
      vec3 shellReturn=vec3(0.);
      uniform float atriumReady;
      vec4 shellExposure(vec3 p){
        if(atriumReady<.5)return vec4(1.,0.,0.,0.);
        vec2 uv=vec2(-1.);
        float coverage=1.;
        ${projection}
        if(uv.x<0.)return vec4(1.,0.,0.,0.);
        vec3 sampleLight=texture2D(atriumLight,uv/vec2(1120.,860.)).rgb;
        vec3 transport=texture2D(atriumReturn,uv/vec2(1120.,860.)).rgb;
        shellReturn=coverage*transport*transport/3.4;
        return vec4(sampleLight.r,sampleLight.gb*sampleLight.gb,coverage);
      }
    `+shader.fragmentShader;
  }
  return {
    install,
    floor:`if(abs(p.y)<.002 && p.z>=-9.9)uv=vec2(3.,3.)+36.*(p.xz+vec2(5.7,9.9));`,
    ceiling:`if(abs(p.y-4.10)<.002)uv=vec2(421.,3.)+36.*(p.xz+vec2(5.7,5.39));`,
    passage:`if(abs(p.y-3.23)<.002)uv=vec2(839.,313.)+36.*(p.xz-vec2(.41,-9.9));`,
    masonry:`
      if(p.y>=0. && p.y<=4.10){
        if(abs(p.z+3.08)<.002)uv=vec2(839.,3.)+36.*(p.xy+vec2(.9,0.));
        else if(abs(p.z+3.72)<.002)uv=vec2(839.,158.)+36.*(p.xy+vec2(.9,0.));
        else if(abs(p.z-5.90)<.002)uv=vec2(421.,416.)+36.*(p.xy+vec2(5.7,0.));
        else if(abs(abs(p.x)-5.70)<.002 && p.z>=-9.3){
          // The wall patch ends where the clerestory rises and the stone
          // turns the corner. Blend into the continuous analytic lighting.
          uv=vec2(p.x>0.?3.:559.,579.)+36.*(p.zy+vec2(9.3,0.));
          coverage=smoothstep(-9.25,-8.88,p.z)*(1.-smoothstep(3.68,4.10,p.y));
        }
        else if(abs(p.x-.42)<.002 && p.y<3.23)uv=vec2(702.,734.)+36.*(p.zy+vec2(9.9,0.));
        else if(p.z<=-3.08 && p.z>=-3.72 && p.y<=3.29){
          vec2 jamb=vec2(0.,734.)+36.*(p.zy+vec2(3.72,0.));
          if(abs(p.x-1.10)<.002)uv=jamb+vec2(931.,0.);
          else if(abs(p.x-4.98)<.002)uv=jamb+vec2(961.,0.);
          else if(abs(p.x+.90)<.002)uv=jamb+vec2(991.,0.);
        }
      }`,
    niches:`
      if(abs(p.x-5.596)<.002)uv=vec2(3.,734.)+36.*(p.zy+vec2(.52,-.13));
      else if(abs(p.x+5.596)<.002)uv=vec2(124.,734.)+36.*(p.zy+vec2(2.93,-.13));
      else if(p.z<-4.47 && p.z>-4.60 && p.y>3.02 && p.x<=.19)
        uv=vec2(483.,734.)+36.*(p.xy+vec2(5.7,-3.02));`,
    flutes:`if(p.z<-4.39)uv=vec2(303.,734.)+36.*(p.xy+vec2(5.7,0.));`
  };
}

// Local slab coordinates stay continuous across the individual header and
// jamb meshes. Use pre-offset gradients so tile boundaries cannot pick a
// much coarser mip level and appear to shimmer as the visitor moves.
export function cutTravertine(shader,pores,aggregate){
  shader.uniforms.cutPores={value:pores};
  shader.uniforms.aggregateMap={value:aggregate};
  shader.fragmentShader="uniform sampler2D cutPores,aggregateMap;\n"+shader.fragmentShader
    .replace("#include <map_fragment>",`
      vec2 cutSize=vec2(1.96,1.053);
      vec2 grid=(vMapUv-vec2(.10,.134))/cutSize;
      grid.x+=.5+mod(floor(grid.y),2.)*.34;
      vec2 slab=floor(grid),within=fract(grid);
      vec2 seed=fract(mat2(.371,.713,.611,.173)*slab+vec2(.210,.418));
      vec2 scale=vec2(.415+.065*seed.x,.685+.11*seed.y);
      vec2 uvCut=vMapUv*scale+seed;
      vec2 dxCut=dFdx(vMapUv)*scale,dyCut=dFdy(vMapUv)*scale;
      vec3 grain=textureGrad(map,uvCut,dxCut,dyCut).rgb;
      vec3 surface=textureGrad(normalMap,uvCut,dxCut,dyCut).rgb;
      // A missing or still-downloading layer leaves an intact neutral stone.
      if(grain.g<.035)grain=vec3(.64,.57,.47);
      if(surface.b<.005)surface=vec3(.5);
      vec2 gritUv=uvCut*vec2(3.45,2.08);
      vec2 dx=dxCut*vec2(3.45,2.08),dy=dyCut*vec2(3.45,2.08);
      vec2 pores=textureGrad(cutPores,gritUv,dx,dy).rg-.5;
      if(pores.x<-.49)pores=vec2(0.);
      float aggregate=textureGrad(aggregateMap,gritUv,dx,dy).g;
      float mineral=dot(grain,vec3(.24,.61,.15));
      float fleck=clamp(aggregate-.52,-.32,.23)*step(.001,aggregate);
      vec3 body=mix(vec3(mineral),grain,.40)*.74+.151+fleck*.54;
      diffuseColor.rgb*=body*(.91+.172*seed.y+.075*(surface.b-.5));
      vec2 edge=min(within,1.-within)*cutSize;
      // Integrate the joint over the pixel footprint to keep fine seams
      // continuous from the opposite end of the room.
      vec2 aa=max(vec2(.00045),.57*fwidth(vMapUv));
      vec2 seam=max(vec2(0.),min(edge+aa,vec2(.00165))-max(edge-aa,vec2(-.00165)))/(.0001+2.*aa);
      float joint=max(seam.x,seam.y);
      vec2 bevel=(1.-smoothstep(.0018-aa,.006+aa,edge))*(1.-seam)*min(vec2(1.),.0034/aa);
      diffuseColor.rgb*=1.-.68*joint;
    `)
    .replace("#include <roughnessmap_fragment>",`
      float roughnessFactor=clamp(roughness+(surface.b-.5)*.49+.19*joint+.105*(seed.x-.5),.37,.96);
    `)
    .replace("#include <normal_fragment_maps>",`
      vec2 slope=(surface.rg-.5)*normalScale+pores*.45+sign(within-.5)*bevel*.40;
      normal=normalize(tbn*vec3(slope,1.));
    `)
    .replace("#include <aomap_fragment>",`
      #include <aomap_fragment>
      float glancing=1.-saturate(dot(normal,normalize(vViewPosition)));
      reflectedLight.indirectSpecular+=reflectedLight.indirectDiffuse*
        (.57*glancing*glancing)*(1.-joint)*(.76+.68*(1.-roughnessFactor));
    `);
}
