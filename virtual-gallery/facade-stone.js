// Keep the stone striations parallel to the bed as the UVs turn the
// exposed corners of each external block. The cut and relief scans are
// registered with one another and shared by the wings and the entrance.
export function facadeStone(shader,bed,surface){
  shader.uniforms.wallBed={value:bed};
  shader.uniforms.wallRelief={value:surface};
  shader.fragmentShader="uniform sampler2D wallBed,wallRelief;\n"+shader.fragmentShader
    .replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      vec2 uvStone=vMapUv*vec2(.744,.674);
      vec3 cutFace=texture2D(wallBed,uvStone).rgb;
      vec3 ridges=texture2D(wallRelief,uvStone).rgb;
      // Until each layer is resident keep the underlying limestone.
      float readyFace=smoothstep(.012,.12,cutFace.g);
      float reliefWeight=smoothstep(.012,.11,ridges.b);
      // The face direction belongs to the stone. Pitching the camera
      // or viewing the block in the floor must not change its grain.
      float planeStone=1.-abs(inverseTransformDirection(nonPerturbedNormal,viewMatrix).y);
      float faceWeight=(.42+.58*planeStone)*readyFace;
      float strata=dot(cutFace,vec3(.22,.64,.14));
      float quartz=smoothstep(.57,.82,strata);
      float occlusionStone=clamp(.55-strata,0.,.29);
      // A second cut across the scan resolves small pores under raking
      // light. Its linear colour, roughness and normal use the same UV.
      vec2 poreCoord=vMapUv*vec2(3.2,2.36)+vec2(.317,.672);
      float poreValue=texture2D(map,poreCoord).g;
      float pinhole=(1.-smoothstep(.19,.46,poreValue))*readyFace;
      vec2 poreSlope=texture2D(normalMap,poreCoord).rg-.5;
      vec2 cutEdge=min(cutRun.xy,cutRun.zw);
      float setback=max(0.,min(cutEdge.x,cutEdge.y));
      float seamShade=.128*exp(-setback*73.)+.065*exp(-setback*17.);
      // Slabs from the same quarry have different concentrations of
      // oxidised minerals along the bedding. Index the cut from the
      // tone assigned at batching, never from the moving eye.
      float oxide=.5;
      #ifdef USE_COLOR
        oxide=smoothstep(.92,1.05,vColor.r);
      #endif
      vec3 bedTone=mix(vec3(.94,.988,1.055),vec3(1.042,.998,.914),oxide);
      float inclusions=1.-smoothstep(.28,.54,strata);
      bedTone*=mix(vec3(1.),vec3(.91,.79,.68),inclusions*(.28+.54*oxide));
      vec3 clay=mix(vec3(1.035,.986,.933),vec3(.986,1.01,1.024),quartz);
      float veinLight=clamp(.975+1.92*(strata-.563),.57,1.29);
      float pit=clamp(.81*pinhole+.73*occlusionStone,0.,1.);
      diffuseColor.rgb*=mix(vec3(1.),clay*bedTone*veinLight*(1.-.36*pit),faceWeight)*(1.-seamShade);
      vec2 microRelief=(ridges.rg-.5)*vec2(.56,.92)+poreSlope*(.24+.55*pinhole);
      normal=normalize(normal+tbn*vec3(microRelief*reliefWeight*faceWeight,0.));
      roughnessFactor=clamp(roughnessFactor+faceWeight*
        ((ridges.b-.5)*.42*reliefWeight+.21*pit-.125*quartz-.057),.19,.98);
    `)
    .replace("#include <aomap_fragment>",`
      #include <aomap_fragment>
      // At oblique angles a honed face catches the sky above the observer.
      // Retain broad surroundings in polished bands, broken by open pores.
      float edgeStone=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
      float sheenStone=faceWeight*edgeStone*(1.-pit)*(1.-roughnessFactor);
      reflectedLight.indirectSpecular+=reflectedLight.indirectDiffuse*
        vec3(.65,.8,1.)*(1.3*sheenStone);
    `);
}
