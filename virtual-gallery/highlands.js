// Terrain distances in metres in the same coordinate system as the garden.
// The far plane must also accommodate the sky dome seen in specular passes.
export const parkFar=3240,skyRadius=2920;
const sectors=768,steps=96,stride=6;
export function highlandGeometry(T,data,sample=1){
  const records=new DataView(data);
  if(data.byteLength!==(steps+1)*sectors*stride)throw Error("Incomplete highland relief");
  const columns=sectors/sample,rows=steps/sample,count=columns*(rows+1);
  const xyz=new Float32Array(count*3),uv=new Float32Array(count*2),rgb=new Float32Array(count*3);
  const east=new Uint8Array(count*4),west=new Uint8Array(count*4);
  const faces=new (count>65535?Uint32Array:Uint16Array)(rows*columns*6);
  // Wrap at the same vertices so shading and the horizon remain continuous
  // across due east. The handheld mesh subsamples the very same elevations.
  for(let j=0;j<=rows;j++){
    const r=316*Math.pow(2480/316,j/rows);
    for(let i=0;i<columns;i++){
      const a=i*2*Math.PI/columns,k=j*columns+i,p=(j*sectors+i)*sample*stride;
      const x=r*Math.cos(a),z=r*Math.sin(a)-18.55,y=records.getInt16(p,true)/32;
      xyz.set([x,y,z],k*3);
      uv.set([x/60,z/60],k*2);
      for(let b=0;b<4;b++){
        const code=records.getUint8(p+2+b),side=b<2?east:west,o=k*4+2*(b%2);
        side[o]=(code&15)*17;side[o+1]=(code>>4)*17;
      }
      if(j===rows)continue;
      const next=j*columns+(i+1)%columns;
      faces.set([k,next,k+columns,k+columns,next,next+columns],k*6);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(faces,1));
  g.setAttribute("position",new T.BufferAttribute(xyz,3));
  g.setAttribute("uv",new T.BufferAttribute(uv,2));
  g.setAttribute("ridgeEast",new T.BufferAttribute(east,4,true));
  g.setAttribute("ridgeWest",new T.BufferAttribute(west,4,true));
  g.computeVertexNormals();
  for(let k=0;k<count;k++){
    const slope=1-g.attributes.normal.getY(k);
    const stone=T.MathUtils.smoothstep(slope+.00032*xyz[k*3+1],.29,.64);
    rgb.set([.041+.15*stone,.087+.103*stone,.056+.113*stone],3*k);
  }
  g.setAttribute("color",new T.BufferAttribute(rgb,3));
  return g;
}

// Sky scattering within a valley is already included in the landscape
// shaders. Add the weather layer with the very same depth, colour space
// and density as the fauna, flowers and buildings. Never double-fog clear
// days, and preserve distant relief under light cloud.
export function weatherOverTerrain(shader,weather){
  shader.uniforms.valleyWeather=weather;
  shader.fragmentShader="uniform vec4 valleyWeather;\n"+shader.fragmentShader.replace("#include <fog_fragment>",`
    #if defined(USE_FOG) && defined(FOG_EXP2)
      float airMass=fogDensity*max(0.,vFogDepth);
      float veil=1.-exp(-airMass*airMass);
      // Keep a little chromatic separation between ridges in showers.
      // Dense fog eventually hides them entirely.
      float humidity=.81*smoothstep(.008,.285,valleyWeather.w)
                    +.19*smoothstep(.28,.82,valleyWeather.w);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,veil*humidity);
    #else
      #include <fog_fragment>
    #endif
  `);
}

function lightHighlands(shader,uniforms){
  weatherOverTerrain(shader,uniforms.gardenWeather);
  Object.assign(shader.uniforms,uniforms);
  const shared=`
    uniform vec3 gardenRay;
    varying vec3 landPoint,landNormal;
    varying float solar,skyView,depthM;
  `;
  shader.vertexShader=shared+`
    attribute vec4 ridgeEast,ridgeWest;
  `+shader.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
    landPoint=(modelMatrix*vec4(position,1.)).xyz;landNormal=normal;
    depthM=length(mvPosition.xyz);
    // Decode horizon elevations, then interpolate the two bearings around
    // the sun. High ridges see direct light while hollows are still in shade.
    vec4 h0=1.2*ridgeEast*ridgeEast,h1=1.2*ridgeWest*ridgeWest;
    float bearing=mod(atan(gardenRay.z,gardenRay.x)*1.273239545,8.);
    int i=int(bearing),j=(i+1)%8;
    float h=mix(i<4?h0[i]:h1[i-4],j<4?h0[j]:h1[j-4],fract(bearing));
    solar=smoothstep(h-.032,h+.065,asin(clamp(gardenRay.y,-1.,1.)));
    skyView=clamp(1.-dot(h0+h1,vec4(.128)),.28,1.);
  `);
  // Use the same moving air mass for both the mountain and its reflection.
  shader.fragmentShader=shared+`
    uniform vec3 gardenSky,gardenSun;
    uniform vec4 gardenWeather,parkWind;
    uniform float gardenNight,gardenAmbient,gardenSunPower,msTravel;
  `+shader.fragmentShader.replace("#include <color_fragment>","").replace("#include <map_fragment>",`
    vec3 n=normalize(landNormal);
    vec3 tex=landPoint*.019;
    vec4 detail=texture2D(map,tex.xz+.24*tex.y);
    vec3 weights=n*n;
    vec3 p=landPoint*.032;
    vec4 crowns=weights.y*texture2D(map,p.xz)+weights.x*texture2D(map,p.zy)+weights.z*texture2D(map,p.xy);
    vec4 grain=texture2D(map,tex.xz*.31);
    float cover=.43+.33*grain.a+.32*detail.b+.51*crowns.b;
    float fleck=smoothstep(.35,.91,n.y+.28*(detail.b-.5));
    vec3 forest=mix(vColor.rgb,vec3(.68,.73,.78),gardenWeather.z*fleck);
    vec3 slope=normalize(n+vec3(crowns.r-.5,0.,crowns.g-.5)*.48);
    float diffuse=max(0.,dot(slope,gardenRay)+.15*(detail.b-.5));
    vec3 skyLight=mix(vec3(.60,.78,.97),gardenSky,.39)*gardenAmbient;
    vec3 sunLight=gardenSun*gardenSunPower*diffuse*solar;
    vec3 land=forest*cover*(skyLight*skyView*.53+sunLight*.81)*(1.-.74*gardenNight);
    vec3 eye=normalize(cameraPosition-landPoint);
    float scatter=pow(max(0.,dot(-eye,gardenRay)),4.);
    float dusk=1.-smoothstep(.02,.43,gardenRay.y);
    vec2 drift=landPoint.xz-parkWind.xy*msTravel*1.2;
    float vapor=texture2D(map,drift*.0015).a;
    float hollow=1.-smoothstep(25.,165.,landPoint.y+49.*vapor);
    float mist=hollow*(.17+.30*dusk+.21*gardenWeather.y)*(.74+.43*vapor);
    float column=depthM*(.00096+.0011*gardenWeather.y);
    float air=1.-exp(-column-mist);
    vec3 tint=mix(gardenSky,vec3(.59,.69,.79),.16*(1.-gardenNight));
    tint*=mix(vec3(.32,.49,.67),vec3(.92,.95,1.0),smoothstep(260.,2860.,depthM));
    tint+=gardenSun*gardenSunPower*scatter*(.045+.17*dusk);
    diffuseColor.rgb=mix(land,tint,air);
  `);
}

export function buildHighlands(T,root,materials,daylight,relief,mobile,invalidate){
  const mat=new T.MeshBasicMaterial({map:relief,vertexColors:true});
  mat.name="central-highlands";
  mat.onBeforeCompile=s=>lightHighlands(s,daylight.uniforms);
  materials.push(mat);
  const load=new AbortController();
  mat.addEventListener("dispose",()=>load.abort());
  fetch(new URL("./materials/highlands.bin?v=range148",import.meta.url),{signal:load.signal})
    .then(r=>{if(!r.ok)throw Error(String(r.status));return r.arrayBuffer();})
    .then(bytes=>{
      if(load.signal.aborted)return;
      const mesh=new T.Mesh(highlandGeometry(T,bytes,mobile?2:1),mat);
      mesh.name="central-highlands";mesh.raycast=()=>{};
      root.add(mesh);
      invalidate?.();
    }).catch(e=>{if(!load.signal.aborted)console.warn("遠山載入失敗，保留近山",e);});
}
