import {createSkyUniforms,skyGLSL} from "./sky-atmosphere.js?v=retry185";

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
  function landscape(material,openTop=false) {
    extend(material,openTop?"open-garden":"woodland",true,shader=>{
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
        ${openTop?"scenery=mix(scenery,museumSky(viewRay),smoothstep(.78,.99,vMapUv.y));":""}
        diffuseColor.rgb=scenery;
      `);
    });
  }
  function glass(material,roof,frosted=false,width=1,length=1,divisions=0) {
    extend(material,divisions ? "sealed-roof-"+divisions : roof ? (frosted ? "opal" : "roof") : "vertical",roof,shader=>{
      shader.uniforms.paneSize={value:new T.Vector2(width,length)};
      const header="varying vec3 climatePoint; varying vec2 glassUV,glassSpan;\n";
      shader.vertexShader=header+"uniform vec2 paneSize;\n"+shader.vertexShader.replace("#include <project_vertex>",
        `#include <project_vertex>
        vec4 localGlass=vec4(transformed,1.);
        glassUV=uv;
        glassSpan=paneSize;
        #ifdef USE_INSTANCING
        glassSpan*=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        localGlass=instanceMatrix*localGlass;
        #endif
        climatePoint=(modelMatrix*localGlass).xyz;`);
      shader.fragmentShader=header+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        vec3 viewGlass=normalize(climatePoint-cameraPosition);
        float cosine=clamp(abs(viewGlass.${roof?"y":"x"}),0.,1.);
        float fresnel=.074+.855*pow(1.-cosine,5.);
        vec2 setback=min(glassUV,1.-glassUV)*glassSpan;
        float rim=min(setback.x,setback.y);
        float aaRim=max(.0005,fwidth(rim));
        float rimTint=exp(-32.*rim);
        float bevel=1.-smoothstep(.001,.003+aaRim,abs(rim-.011));
        bevel*=min(1.,.003/aaRim);
        ${!roof ? `
          diffuseColor.a=max(diffuseColor.a,.07+.9*fresnel);
        ` : divisions ? `
          // Opal laminated rooflight. The reveal limits the solid angle of
          // the sky, and each supporting bar shades both edges of its seal.
          float cellHeight=glassSpan.y/${divisions.toFixed(1)};
          float bay=glassUV.y*${divisions.toFixed(1)};
          float clearance=(.5-abs(fract(bay)-.5))*cellHeight;
          float side=max(0.,setback.x-.016);
          float land=max(0.,clearance-.016);
          float cavity=(.60+.40*side*inversesqrt(side*side+.008))
                      *(.58+.42*land*inversesqrt(land*land+.004));
          float seal=1.-smoothstep(.004,.009+max(.0005,fwidth(clearance)),min(land,side));
          vec3 skyView=museumSky(normalize(viewGlass+vec3(0.,.26,0.)));
          vec3 throughGlass=mix(skyView,msBlue,.31)*vec3(.77,.93,1.);
          float incidence=max(0.,dot(viewGlass,msSunDir));
          vec3 scattered=msSunColor*pow(incidence,15.)*(1.-msAir.x)*(1.-msAir.z);
          vec3 face=mix(throughGlass,totalEmissiveRadiance,.21)*(.73+.36*cosine)+.37*scattered;
          vec3 underside=max(vec3(.02,.016,.013),outgoingLight-totalEmissiveRadiance);
          outgoingLight=mix(face*cavity,underside,fresnel*.78);
          outgoingLight=mix(outgoingLight,vec3(.017,.024,.025),seal*.84);
          float gasket=abs(min(land,side)-.012);
          outgoingLight+=vec3(.15,.20,.22)*(1.-smoothstep(.0,.003+fwidth(gasket),gasket));
        ` : frosted ? `
          // Scattering in the projection booth's opal transom admits a broad sky glow.
          vec3 softSky=(museumSky(normalize(vec3(.62,.84,.24)))+
                        museumSky(normalize(vec3(-.28,.91,-.57))))*.5;
          outgoingLight=mix(outgoingLight,softSky,.38);
        ` : `
          vec3 laminate=mix(vec3(.58,.80,.82),vec3(.89,.96,.97),cosine);
          vec3 roomSide=max(outgoingLight-totalEmissiveRadiance,vec3(.009,.011,.012));
          #ifdef ENVMAP_TYPE_PMREM
            vec3 glassReflection=reflect(viewGlass,vec3(0.,1.,0.));
            roomSide=textureLod(envMap,envMapRotation*glassReflection,roughnessToMip(.122)).rgb;
          #endif
          outgoingLight=mix(museumSky(viewGlass)*laminate,roomSide,fresnel);
        `}
        // A green edge, narrow polished glint and dark seal register the two
        // sides of each laminated pane, including the narrow ventilator.
        outgoingLight=mix(outgoingLight,vec3(.031,.092,.087),rimTint*.58);
        outgoingLight+=vec3(.28,.35,.36)*bevel*(.56+fresnel);
        ${roof?"":"diffuseColor.a=mix(diffuseColor.a,.74,rimTint);"}
        if(weatherCover.y+weatherCover.z+weatherCover.w>.01){
          vec2 panel=${roof ? "climatePoint.xz" : "climatePoint.zy"};
          vec2 beads=panel*vec2(63.,${roof?"58.":"34."});
          float flow=weatherSeed(vec2(floor(beads.x),.23));
          beads.y+=weatherTime*step(.72,flow)*flow*flow*.84;
          vec2 grid=floor(beads);
          float seed=weatherSeed(grid);
          vec2 offset=fract(beads)-.19-.62*vec2(seed,weatherSeed(grid+4.25));
          float bead=(1.-smoothstep(.046,.16,length(offset*vec2(1.12,1.))))*step(.57,weatherSeed(grid+1.));
          bead*=1.-smoothstep(.35,1.38,length(fwidth(beads)));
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
