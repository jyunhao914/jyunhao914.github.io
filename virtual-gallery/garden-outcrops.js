import {outcrops} from "./materials/outcrops.js?v=stone124";

// Five separate weathered stones, each retaining its texture islands. Decode
// only once and use their real proportions when transforming the normals.
function unfold([count,span,encoded]){
  const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
  const src=new DataView(bytes.buffer);
  const vertices=[];
  for(let i=0;i<count;i++){
    const j=14*i;
    vertices.push([src.getInt16(j,true)/32767,src.getInt16(j+2,true)/32767,src.getInt16(j+4,true)/32767,
      src.getInt8(j+6)*span[0],src.getInt8(j+7)*span[1],src.getInt8(j+8)*span[2],
      src.getUint16(j+10,true)/32767-.5,src.getUint16(j+12,true)/32767-.5]);
  }
  const indices=[];
  for(let i=count*14;i<src.byteLength;i+=2)indices.push(src.getUint16(i,true));
  return {vertices,indices};
}

export function outcropBatch(T,data){
  const models=outcrops.map(unfold),normal=new T.Vector3();
  return function place(id,x,y,z,w,h,d,angle,lean=0,tone=1){
    const {vertices,indices}=models[id],start=data.p.length/3;
    const c=Math.cos(angle),s=Math.sin(angle);
    // Bury the base and retain the higher ridge, without changing the
    // position of the shoreline or the extent of the walking obstacles.
    const dy=h*.83;
    for(const [u,v,t,nx,ny,nz,U,V] of vertices){
      const X=w*u,Z=d*t,Y=dy*v;
      data.p.push(x+c*X-s*Z+lean*Y,y+.12*h+Y,z+s*X+c*Z);
      const ax=c*nx/w-s*nz/d;
      normal.set(ax,ny/dy-lean*ax,s*nx/w+c*nz/d).normalize();
      data.n.push(normal.x,normal.y,normal.z);
      data.uv.push(U,V);
      const l=tone*(.55+.45*T.MathUtils.smoothstep(v,-.54,.22));
      data.color.push(l,l,l);
    }
    for(const i of indices)data.idx.push(start+i);
  };
}

export function stoneFinishes(T,{texture,materials,daylight,parkShadows}){
  const scan=texture("outcrop-color.webp",true),relief=texture("outcrop-normal.webp"),ao=texture("outcrop-ao.webp");
  for(const t of [scan,relief,ao])t.flipY=false;
  const shale=texture("shale-color.webp",true);
  const grain=texture("lichen-color.webp",true),bump=texture("lichen-normal.webp");
  const shared=`
    varying vec3 rockPos;
    uniform vec4 gardenWeather;
    uniform float gardenNight;
    uniform sampler2D parkShadows;
    uniform sampler2D crevices,shale;
    uniform sampler2D crust;
    uniform sampler2D grit;
  `;
  function finish(scanned,tread=false){
    const m=new T.MeshStandardMaterial({vertexColors:true,map:scanned?scan:grain,
      normalMap:scanned?relief:null,roughness:.85,normalScale:new T.Vector2(.84,.84)});
    materials.push(m);
    m.customProgramCacheKey=()=>scanned?"outcrop-scan":tread?"garden-tread":"path-gravel";
    m.onBeforeCompile=shader=>{
      const {gardenWeather,gardenNight}=daylight.uniforms;
      Object.assign(shader.uniforms,{gardenWeather,gardenNight,parkShadows,shale:{value:shale},crevices:{value:ao},crust:{value:grain},grit:{value:bump}});
      shader.vertexShader="varying vec3 rockPos;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nrockPos=position;");
      shader.fragmentShader=shared+shader.fragmentShader
        .replace("#include <map_fragment>",`
          vec3 wN=inverseTransformDirection(normalize(vNormal),viewMatrix);
          float wet=max(.86*gardenWeather.y,1.-smoothstep(-.24,-.13,rockPos.y));
          vec3 lum=vec3(.2126,.7152,.0722);
          vec3 pStone=rockPos*1.29;
          vec3 weight=wN*wN;
          weight*=weight;
          weight/=dot(weight,vec3(1.));
          vec3 veins=texture2D(shale,pStone.zy).rgb*weight.x+
            texture2D(shale,pStone.xz).rgb*weight.y+texture2D(shale,pStone.xy).rgb*weight.z;
          float value=dot(veins,lum);
          float strata=clamp((value-.028)*13.,-.42,.32);
          ${scanned?`
            vec3 mineral=texture2D(map,vMapUv).rgb;
            float cavity=texture2D(crevices,vMapUv).r;
            // Retain the scan's iron and lichen colour variation while
            // bringing the ochre into the cooler palette of the stream bed.
            vec3 grey=vec3(dot(mineral,lum));
            vec3 body=mix(grey,mineral*vec3(.78,1.,1.55),.51);
            float micro=texture2D(crust,pStone.zy*2.3).r*weight.x+
                        texture2D(crust,pStone.xz*2.3).r*weight.y+texture2D(crust,pStone.xy*2.3).r*weight.z;
            float patina=smoothstep(.104,.21,micro+.099*(1.-cavity)+.044*wN.y);
            vec3 hue=mix(vec3(.85,.945,1.07),vec3(.74,.96,.52),.66*patina);
            float bloom=texture2D(crust,pStone.xz*.75+pStone.y*vec2(.64,.31)).g;
            float coolFace=.5-.5*wN.x;
            float sheltered=1.-smoothstep(-.08,.22,rockPos.y-.35*bloom+.074*strata);
            float reach=smoothstep(.56,.77,.24*coolFace+.18*wN.y+2.9*bloom+.32*sheltered+1.02*micro);
            float green=reach*(1.-smoothstep(.15,.48,rockPos.y))*smoothstep(-.17,-.05,rockPos.y);
            hue*=mix(vec3(1.),vec3(.50,.82,.24),green);
            diffuseColor.rgb=body*1.59*hue*(.24+.76*cavity)*(.83+2.1*micro+1.25*strata)*(.66+.34*smoothstep(-.09,.06,rockPos.y));
          `:`
            // Triplanar sampling avoids stretching the lip of a tread
            // down its side, especially from eye level at the door.

            vec3 stoneTex=texture2D(map,pStone.zy).rgb*weight.x+
              texture2D(map,pStone.xz).rgb*weight.y+texture2D(map,pStone.xy).rgb*weight.z;
            float speck=dot(stoneTex,lum);
            float cool=texture2D(map,rockPos.xz*.35).g;
            float lichen=smoothstep(.05,.23,speck)*(.19+.81*smoothstep(.011,.095,cool));
            vec3 tone=mix(vec3(value),veins,.32)*4.25+vec3(.012,.023,.03);
            diffuseColor.rgb=tone*(.84+.28*smoothstep(.005,.12,cool))+lichen*vec3(.135,.14,.10);
            ${tread?`
              // Keep the walked centre pale and exposed. Damp crevices
              // retain moss on the sheltered edge, especially at soil level.
              float rim=vMapUv.y;
              vec3 detail=texture2D(crust,pStone.xz*3.71+pStone.y*vec2(2.2,-1.6)).rgb;
              float grains=dot(detail,lum);
              float wetEdge=1.-smoothstep(-.009,.039,vMapUv.x+.019*strata);
              float island=.39*rim+.19*wetEdge+1.02*cool+1.36*grains-.34*strata;
              // Clumps spread from the damp side of a split rather than
              // tracing a uniform outline around the entire walking face.
              float pocket=texture2D(crust,pStone.xz*.79+vec2(.12,.53)).g;
              island+=.12*sin(5.*rockPos.x+8.3*rockPos.z)+1.7*pocket;
              float moss=smoothstep(.36,.56,island)*smoothstep(.18,.61,rim);
              vec3 mineral=diffuseColor.rgb*vec3(.83,.91,1.02)*clamp(.84+1.7*grains+.41*strata,.56,1.51);
              vec3 growth=vec3(.068,.094,.027)*clamp(.44+6.2*grains+1.4*cool,.53,1.93);
              diffuseColor.rgb=mix(mineral,growth,.87*moss)*(1.-.35*wetEdge);
              wet=max(wet,.48*wetEdge*(1.-moss));
            `:""}
          `}
          diffuseColor.rgb*=1.-.41*wet;
        `)
        .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          roughnessFactor=mix(.86,.36,wet);`)
        .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
          vec3 field=texture2D(parkShadows,.5+(rockPos.xz+vec2(0.,19.))/128.).rgb;
          totalEmissiveRadiance+=diffuseColor.rgb*gardenNight*(vec3(.083,.11,.19)+vec3(.69,.41,.15)*field.b);`);
      shader.fragmentShader=shader.fragmentShader.replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        vec2 xz=texture2D(grit,pStone.xz).rg*2.-1.;
        vec2 zy=texture2D(grit,pStone.zy).rg*2.-1.;
        vec2 xy=texture2D(grit,pStone.xy).rg*2.-1.;
        vec3 offset=vec3(0.,zy.y,zy.x)*weight.x+vec3(xz.x,0.,xz.y)*weight.y+vec3(xy,0.)*weight.z;
        ${tread?`
          vec2 grainSlope=texture2D(grit,pStone.xz*3.71+pStone.y*vec2(2.2,-1.6)).rg-.5;
          offset+=vec3(grainSlope.x,0.,grainSlope.y)*(.83+.65*moss);
        `:""}
        normal=normalize(normal+.46*mat3(viewMatrix)*offset);
      `);
    };
    return m;
  }
  return {boulders:finish(true),river:finish(false),slabs:finish(false,true)};
}
