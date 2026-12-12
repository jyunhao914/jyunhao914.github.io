import {createSkyUniforms,skyGLSL} from "./sky-atmosphere.js?v=garden84";

// These shaders attach only to glazing and exterior scenery. Their local coordinates keep
// raindrops on the glass as the camera moves; the exhibition and the artwork stay dry.
export function roomClimate(T,invalidate) {
  const sky=createSkyUniforms(T,invalidate);
  const uniforms={
    gardenLeaf:{value:new T.Color(0x829764)}, weatherCover:{value:new T.Vector4()},
    weatherTime:{value:0}, gardenAir:{value:new T.Color(.35,.4,.41)},
  };
  const header=`
    uniform vec3 gardenLeaf, gardenAir;
    uniform vec4 weatherCover;
    uniform float weatherTime;
    float weatherSeed(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*23751.5453);}
  `;
  function extend(material,kind,includeSky,adapt) {
    const previous=material.onBeforeCompile;
    const cacheKey=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>cacheKey+"-room-weather-"+kind;
    material.onBeforeCompile=function(shader,renderer) {
      previous.call(this,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      if(includeSky)Object.assign(shader.uniforms,sky.uniforms);
      shader.fragmentShader=(includeSky ? skyGLSL : "")+header+shader.fragmentShader;
      adapt(shader);
    };
  }
  function landscape(material) {
    extend(material,"woodland",true,shader=>{
      shader.vertexShader="varying vec3 gardenPosition;\n"+shader.vertexShader.replace("#include <project_vertex>",
        "#include <project_vertex>\ngardenPosition=(modelMatrix*vec4(transformed,1.)).xyz;");
      shader.fragmentShader="varying vec3 gardenPosition;\n"+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec3 scenery=diffuseColor.rgb/max(diffuse,vec3(.0001));
        // Both photographic panoramas were shot under soft white sky. The bright, cool gaps
        // between leaves reveal the far sky; preserve the silhouettes of trunks and fine twigs.
        vec3 viewRay=normalize(gardenPosition-cameraPosition);
        float pale=min(min(scenery.r,scenery.g),scenery.b);
        float openSky=smoothstep(.25,.82,pale)*(1.-smoothstep(.07,.24,scenery.g-scenery.b))
          *smoothstep(-.018,.062,viewRay.y);
        // Remove the photographed white sky from mixed leaves and twigs before tinting the foliage.
        scenery=max(scenery-vec3(.96,.97,.98)*openSky,vec3(0.))/max(.02,1.-openSky);
        float luminance=dot(scenery,vec3(.2126,.7152,.0722));
        float leaf=smoothstep(.009,.1,scenery.g-scenery.b*.94)*smoothstep(-.045,.05,scenery.g-scenery.r*.81);
        vec3 leafHue=gardenLeaf/max(.025,dot(gardenLeaf,vec3(.2126,.7152,.0722)));
        scenery=mix(scenery,luminance*leafHue,.66*leaf);
        scenery*=1.+.16*leaf*msFlow.z*sin(49.*viewRay.x+36.*viewRay.y-msFlow.w*1.54)*sin(68.*viewRay.y+34.*viewRay.z+2.48*msFlow.w);
        scenery=mix(scenery,vec3(luminance),weatherCover.x*.20);
        float snowCaps=leaf*smoothstep(.045,.37,luminance)*weatherCover.z;
        scenery=mix(scenery,vec3(.82,.85,.84),snowCaps*.73);
        float fog=clamp(weatherCover.w*.75+weatherCover.y*.11+weatherCover.z*.17,0.,.9);
        scenery=diffuse*mix(scenery,gardenAir,fog);
        // Neighbouring fragments must sample the same atlas path for valid mip derivatives at branch edges.
        scenery=mix(scenery,museumSky(viewRay),openSky);
        if(weatherCover.y+weatherCover.z>.02){
          // Angular layers drift behind the panes, in the space of the exterior panorama.
          vec2 skyUv=vMapUv*vec2(280.,83.);
          vec2 flow=vec2(skyUv.x+skyUv.y*.19,skyUv.y+weatherTime*2.6);
          vec2 cell=floor(flow), offset=fract(flow);
          float drop=(1.-smoothstep(.012,.079,abs(offset.x-weatherSeed(cell))))*
            (1.-smoothstep(.06,.35,abs(offset.y-.47)))*step(.62,weatherSeed(cell+3.7));
          vec2 flakes=skyUv*.67+vec2(weatherTime*.11,weatherTime*.46);
          vec2 flakeId=floor(flakes);
          vec2 center=vec2(.18+.64*weatherSeed(flakeId),.22+.56*weatherSeed(flakeId+5.2));
          float snow=(1.-smoothstep(.024,.094,length(fract(flakes)-center)))*step(.37,weatherSeed(flakeId+8.));
          scenery=mix(scenery,diffuse*vec3(.88,.91,.94),min(.56,drop*.23*weatherCover.y+snow*.55*weatherCover.z));
        }
        diffuseColor.rgb=scenery;
      `);
    });
  }
  function glass(material,roof,frosted=false) {
    extend(material,roof ? (frosted ? "opal" : "roof") : "vertical",roof,shader=>{
      shader.vertexShader="varying vec3 climatePoint;\n"+shader.vertexShader.replace("#include <project_vertex>",
        `#include <project_vertex>
        vec4 localGlass=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        localGlass=instanceMatrix*localGlass;
        #endif
        climatePoint=(modelMatrix*localGlass).xyz;`);
      shader.fragmentShader="varying vec3 climatePoint;\n"+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        ${!roof ? "" : frosted ? `
          // Scattering in the projection booth's opal transom admits a broad sky glow.
          vec3 softSky=(museumSky(normalize(vec3(.62,.84,.24)))+
                        museumSky(normalize(vec3(-.28,.91,-.57))))*.5;
          outgoingLight=mix(outgoingLight,softSky,.38);
        ` : `
          vec3 roofRay=normalize(climatePoint-cameraPosition);
          float cosine=clamp(roofRay.y,0.,1.);
          float fresnel=.045+.78*pow(1.-cosine,5.);
          vec3 laminate=mix(vec3(.65,.83,.85),vec3(.92,.96,.97),cosine);
          vec3 roomSide=max(outgoingLight-totalEmissiveRadiance,vec3(.009,.011,.012));
          outgoingLight=mix(museumSky(roofRay)*laminate,roomSide,fresnel);
        `}
        if(weatherCover.y+weatherCover.z+weatherCover.w>.01){
          vec2 panel=${roof ? "climatePoint.xz" : "climatePoint.zy"};
          vec2 beads=panel*vec2(74.,${roof?"68.":"37."});
          beads.y+=weatherTime*.85;
          vec2 grid=floor(beads), offset=fract(beads)-.5;
          offset.x-=.27*sin(grid.y*1.4+weatherSeed(grid)*3.);
          float bead=(1.-smoothstep(.07,.24,length(offset*vec2(1.75,1.))))*step(.55,weatherSeed(grid));
          float film=(.025+.56*bead)*weatherCover.y;
          float cover=${roof ? ".42*weatherCover.z" : ".035*weatherCover.z"};
          outgoingLight=mix(outgoingLight,gardenAir,film*.42+cover+weatherCover.w*.09);
          ${roof ? "" : "diffuseColor.a=clamp(diffuseColor.a+film*.39+cover+weatherCover.w*.07,0.,.98);"}
        }
        #include <opaque_fragment>`);
    });
  }
  return {
    landscape,glass,dispose:()=>sky.dispose(),
    update(light) {
      sky.update(light);
      uniforms.gardenLeaf.value.setHex(light.foliage ?? 0x829764);
      uniforms.weatherCover.value.set(light.cloud||0,light.rain||0,light.snow||0,light.mist||0);
      uniforms.gardenAir.value.setHex(light.window).lerp(new T.Color(.43,.49,.51),.58);
    },
    wind:sky.uniforms.msFlow,
    animate(time,still) {sky.frame(time,still);uniforms.weatherTime.value=sky.uniforms.msFlow.value.w;},
  };
}
