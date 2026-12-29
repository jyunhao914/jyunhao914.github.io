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
      normalMap:scanned?relief:null,roughness:.85,normalScale:new T.Vector2(.76,.76)});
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
          float wet=.86*gardenWeather.y;
          vec3 lum=vec3(.2126,.7152,.0722);
          // The bedding has a gentle dip. Use the same height on both
          // faces at a corner and wrap its texture over the top.
          vec3 pStone=rockPos*1.29;
          pStone.y+=dot(pStone.xz,vec2(-.19,.13));
          vec3 weight=wN*wN;
          weight*=weight;
          weight/=dot(weight,vec3(1.));
          vec3 veins=texture2D(shale,pStone.zy).rgb*weight.x+
            texture2D(shale,pStone.xz).rgb*weight.y+texture2D(shale,pStone.xy).rgb*weight.z;
          float value=dot(veins,lum);
          float strata=clamp((value-.028)*13.,-.42,.32);
          ${scanned?`
            // The five scans carry the broad mineral bands.
            vec3 mineral=texture2D(map,vMapUv).rgb;
            float cavity=texture2D(crevices,vMapUv).r;
            float grey=dot(mineral,lum);
            vec3 body=mix(vec3(grey),mineral*vec3(.78,1.,1.55),.41);
            body*=.895/(.66+1.91*grey);
            // Small UV islands resolve large-scale colour but stretch
            // individual crystals. Carry the fine detail around the
            // shoulder with the same metre scale as on a vertical face.
            body=mix(body,vec3(.119,.115,.111),.31);
            vec3 crustSample=texture2D(crust,pStone.zy*2.3).rgb*weight.x+
                       texture2D(crust,pStone.xz*2.3).rgb*weight.y+
                       texture2D(crust,pStone.xy*2.3).rgb*weight.z;
            float micro=dot(crustSample,lum);
            float bloom=texture2D(crust,pStone.xz*.75+pStone.y*vec2(.64,.31)).g;
            float coolFace=.5-.5*wN.x;
            float sheltered=1.-smoothstep(-.08,.22,rockPos.y-.35*bloom+.074*strata);
            float growth=.3*coolFace+.22*wN.y+2.5*bloom+.27*sheltered+.94*micro+.19*(1.-cavity);
            float moss=smoothstep(.55,.79,growth)*(1.-smoothstep(.16,.52,rockPos.y))*smoothstep(-.17,-.05,rockPos.y);
            vec3 hue=mix(vec3(.85,.938,1.055),vec3(.54,.75,.32),moss);
            float lichen=smoothstep(.078,.176,micro)*smoothstep(.018,.15,bloom+.05*wN.y);
            float fissure=smoothstep(.006,.036,value);
            float granules=clamp(.775+3.56*micro,.775,1.68);
            // Spray reaches the banks from the two falling sheets in
            // water-features. Follow their ballistic upper envelopes. The
            // rough waterline climbs slightly higher in porous fractures.
            if(rockPos.z<0.){
              vec3 p=rockPos;
              float upper=clamp((p.x-10.82)/.33,0.,1.);
              float lower=clamp((p.x-11.45)/.39,0.,1.);
              float level=.808-.59*upper*upper-.496*lower*lower;
              float width=mix(.513,.635,upper);
              float dist=length(max(vec3(10.07-p.x,p.y-level,abs(p.z+26.96+.06*upper)-width),0.));
              float pore=.062*(1.-fissure)+.089*bloom-.062*strata;
              float spray=1.-smoothstep(.014,.27,dist-pore);
              float edge=1.-smoothstep(-.262,-.159,p.y-pore);
              wet=max(wet,max(edge,.93*spray));
            }else{
              // On the sheltered face, damp follows fractures up from
              // the moss. On exposed ridges, oxide and pale feldspar
              // follow the scan rather than a repeating stripe texture.
              float foot=1.-smoothstep(.01,.162,rockPos.y+.045*strata-.046*(1.-fissure));
              float iron=smoothstep(.009,.065,mineral.r-mineral.b)*smoothstep(.023,.091,bloom);
              float spar=smoothstep(.15,.27,grey+.048*strata+.14*micro);
              hue*=mix(vec3(.84,.905,.978),vec3(1.142,.963,.811),iron);
              body*=mix(.94,1.28,spar)*(.84+.23*cavity);
              lichen*=.53+.42*coolFace;
              wet=max(wet,.63*foot);
              moss=max(moss,foot*smoothstep(.38,.88,growth));
              hue=mix(hue,vec3(.37,.59,.204),moss*foot);
            }
            vec3 stoneBody=body*1.63*hue*(.31+.69*cavity)*(.55+.45*fissure)*(.97+1.39*strata)*granules;
            diffuseColor.rgb=mix(stoneBody,vec3(.21,.216,.157)*granules,.57*lichen)*(.69+.31*smoothstep(-.09,.06,rockPos.y));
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
              float island=.31*rim+.17*wetEdge+1.07*cool+1.55*grains-.42*strata;
              // Clumps spread from the damp side of a split rather than
              // tracing a uniform outline around the entire walking face.
              float pocket=texture2D(crust,pStone.xz*.79+vec2(.12,.53)).g;
              island+=.12*sin(5.*rockPos.x+8.3*rockPos.z)+1.7*pocket;
              float moss=smoothstep(.29,.53,island)*smoothstep(.20,.67,rim);
              vec3 mineral=diffuseColor.rgb*vec3(.83,.91,1.02)*clamp(.84+1.7*grains+.41*strata,.56,1.51);
              vec3 growth=vec3(.068,.094,.027)*clamp(.44+6.2*grains+1.4*cool,.53,1.93);
              // Exposed cleavage planes are much lighter than a wet,
              // broken rim. Flecks of quartz follow the mineral scan.
              float quartz=smoothstep(.128,.23,speck+.22*grains);
              float cleft=smoothstep(.009,.042,value+.24*grains);
              mineral*=mix(vec3(.61,.65,.69),vec3(1.14,1.09,1.01),cleft);
              mineral+=quartz*vec3(.088,.081,.072);
              diffuseColor.rgb=mix(mineral,growth,.86*moss)*(1.-.36*wetEdge);
              wet=max(wet,.48*wetEdge*(1.-moss));
            `:""}
          `}
          diffuseColor.rgb*=1.-.41*wet;
        `)
        .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          // Rain darkens recesses. Flat exposed mineral faces reflect
          // more sky than moss, even on the same piece of stone.
          float roughRock=mix(.91,.72,smoothstep(-.18,.26,strata));
          roughnessFactor=mix(roughRock,.35,wet);
          ${scanned||tread?`roughnessFactor=mix(roughnessFactor,.94,.72*moss);`:""}`)
        .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
          vec3 field=texture2D(parkShadows,.5+(rockPos.xz+vec2(0.,19.))/128.).rgb;
          totalEmissiveRadiance+=diffuseColor.rgb*gardenNight*(vec3(.083,.11,.19)+vec3(.69,.41,.15)*field.b);`);
      shader.fragmentShader=shader.fragmentShader.replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        // Use the same projection for the surface pores and their
        // relief. Project the slope back to the tangent plane so a
        // seam between axes never pushes a normal through the stone.
        vec3 pits=${scanned?'2.3*':''}pStone;
        vec2 xz=texture2D(grit,pits.xz).rg*2.-1.;
        vec2 zy=texture2D(grit,pits.zy).rg*2.-1.;
        vec2 xy=texture2D(grit,pits.xy).rg*2.-1.;
        vec3 offset=vec3(0.,zy.y,zy.x)*weight.x+vec3(xz.x,0.,xz.y)*weight.y+vec3(xy,0.)*weight.z;
        ${tread?`
          vec2 grainSlope=texture2D(grit,pStone.xz*3.71+pStone.y*vec2(2.2,-1.6)).rg-.5;
          offset+=vec3(grainSlope.x,0.,grainSlope.y)*(.83+.65*moss);
        `:""}
        // Give the irregular cracks in the shale real relief in the
        // lighting. Screen derivatives convert a metric height into a
        // slope. Fade below a pixel rather than sparkling in the air.
        vec3 dx=dFdx(rockPos),dy=dFdy(rockPos);
        vec3 r1=cross(dy,wN),r2=cross(wN,dx);
        float det=dot(dx,r1);
        float height=${scanned?`(.0028*strata+.0012*fissure+.0023*micro)`:`.0024*strata`};
        vec3 slope=(dFdx(height)*r1+dFdy(height)*r2)*(det/max(det*det,1.e-18));
        float fade=1.-smoothstep(.002,.011,max(length(dx),length(dy)));
        offset+=vec3(-.19,0.,.13)*offset.y;
        offset-=wN*dot(offset,wN);
        offset=.81*offset-fade*slope*inversesqrt(1.+dot(slope,slope)*2.1);
        normal=normalize(normal+mat3(viewMatrix)*offset);
      `);
    };
    return m;
  }
  return {boulders:finish(true),river:finish(false),slabs:finish(false,true)};
}
