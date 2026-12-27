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

// The horizon of the survey is terrain, rather than the tips of trees.
// Select successive exposed spurs along a bearing. Each stand follows
// a measured edge of the mesh so parallax stays correct from the air.
function uplandCrests(T,ground,mobile){
  const {position:points,normal,ridgeEast,ridgeWest}=ground.attributes;
  const cols=sectors/(mobile?2:1),rows=steps/(mobile?2:1);
  const xyz=[],tints=[],uv=[],east=[],west=[],indices=[],slopes=[];
  const loc=new T.Vector3(),end=loc.clone(),n=loc.clone();
  let state=17079;
  const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const radius=row=>316*(2480/316)**(row/rows);
  for(let i=0;i<cols;i++){
    let horizon=-Infinity;
    const angle=(i+.5)*Math.PI*2/cols,c=Math.cos(angle),s=Math.sin(angle);
    for(let j=1;j<=rows;j++){
      const r=radius(j);
      const a=i+cols*j,b=(i+1)%cols+cols*j;
      const y=(points.getY(a)+points.getY(b))*.5;
      const rise=(y-27)/r;
      if(r<410 || rise<horizon-.016 || y<34)continue;
      horizon=Math.max(horizon,rise);
      if(j<rows && (points.getY(a+cols)+points.getY(b+cols)-54)*.5/radius(j+1)>rise)continue;
      if(j>1 && (points.getY(a-cols)+points.getY(b-cols)-54)*.5/radius(j-1)>rise)continue;
      if(normal.getY(a)<.56 || r>2190)continue;
      const count=Math.ceil(r*Math.PI*2/cols/(mobile?4.9:3.25));
      for(let t=0;t<count;t++){
        const f=(t+rand())/count;
        loc.fromBufferAttribute(points,a).lerp(end.fromBufferAttribute(points,b),f);
        n.fromBufferAttribute(normal,a).lerp(end.fromBufferAttribute(normal,b),f).normalize();
        const base=xyz.length/3,pine=rand()<.31+.34*T.MathUtils.smoothstep(y,142,325);
        const tile=pine?5+Math.floor(rand()*3):Math.floor(rand()*5),flip=rand()<.5?-1:1;
        const h=(4.2+7.1*rand())*(pine?1.19:1)*(.86+.16*Math.sin(angle*41)+.15*Math.sin(j*1.7+i*.26));
        const spread=h*(pine?.42:.61)*(.81+.43*rand());
        const tone=(.52+.58*rand())*(pine?.77:1);
        for(const side of [-1,1])for(const top of [0,1]){
          const off=side*spread;
          xyz.push(loc.x-s*off,loc.y+(top?.91:-.53)*h,loc.z+c*off);
          uv.push(((tile%4)+.5+.484*side*flip)/4,((tile>>2)+.026+.948*top)/2);
          slopes.push(n.x-.27*s*side,n.y+.19,n.z+.27*c*side);
          const light=tone*(top?1.35:1.12);
          tints.push(.034*light,.082*light,.051*light);
          for(let d=0;d<4;d++){
            east.push(ridgeEast.array[4*a+d]);
            west.push(ridgeWest.array[4*a+d]);
          }
        }
        indices.push(base,base+1,base+2,base+2,base+1,base+3);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(slopes,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("color",new T.Float32BufferAttribute(tints,3));
  g.setAttribute("ridgeEast",new T.Uint8BufferAttribute(east,4,true));
  g.setAttribute("ridgeWest",new T.Uint8BufferAttribute(west,4,true));
  return g;
}

// Generate the moving vapour field once, in linear density. Its tile
// wraps in both axes; the same air passes the ridges and their reflection.
function vapourField(T){
  let seed=126;
  const size=256,field=new Float32Array(size*size);
  const {lerp,smoothstep,clamp}=T.MathUtils;
  for(let n=4;n<=128;n*=2){
    const knots=Float32Array.from({length:n*n},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1));
    const fetch=(x,z)=>knots[(x%n)+(z%n)*n];
    const gain=(4/n)**.79;
    for(let y=0;y<size;y++){
      const z=n*y/size,b=Math.floor(z),v=smoothstep(z-b,0,1);
      for(let x=0;x<size;x++){
        const p=n*x/size,a=Math.floor(p),u=smoothstep(p-a,0,1);
        field[x+y*size]+=gain*lerp(lerp(fetch(a,b),fetch(a+1,b),u),lerp(fetch(a,b+1),fetch(a+1,b+1),u),v);
      }
    }
  }
  const bytes=Uint8Array.from(field,x=>clamp(127+92*x,0,255));
  const map=new T.DataTexture(bytes,size,size,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

function lightHighlands(shader,uniforms,mountainAir,leaves){
  shader.uniforms.mountainAir={value:mountainAir};
  if(leaves)shader.uniforms.ridgeLeaves={value:leaves};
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
    uniform sampler2D mountainAir;
    #ifdef RIDGE_TREES
      uniform sampler2D ridgeLeaves;
    #endif
    uniform vec3 gardenSky,gardenSun;
    uniform vec4 gardenWeather,parkWind;
    uniform float gardenNight,gardenAmbient,gardenSunPower,msTravel;
  `+shader.fragmentShader.replace("#include <color_fragment>","").replace("#include <map_fragment>",`
    vec3 n=normalize(landNormal);
    vec3 tex=landPoint*.019;
    vec4 detail=texture2D(map,tex.xz+.24*tex.y);
    vec3 weights=n*n;
    vec3 p=landPoint*.026;
    vec4 crowns=weights.y*texture2D(map,p.xz)+weights.x*texture2D(map,p.zy)+weights.z*texture2D(map,p.xy);
    vec4 grain=texture2D(map,tex.xz*.31);
    vec2 slopeUV=landPoint.xz+vec2(.36,-.21)*landPoint.y;
    float bed=texture2D(mountainAir,slopeUV*.00227).r;
    float seam=texture2D(mountainAir,slopeUV*vec2(.012,.004)+.39*bed).r;
    float cover=.26+.34*grain.a+.31*detail.b+.59*crowns.b;
    vec3 face=vColor.rgb*(.68+.65*bed);
    #ifdef RIDGE_TREES
      vec4 tuft=texture2D(ridgeLeaves,vMapUv);
      if(tuft.a<.37)discard;
      face=mix(vec3(.041,.087,.056)*(.68+.65*bed),face*(.43+1.34*tuft.g/max(.01,tuft.a)),.62);
    #else
      // Exposed ribs interrupt the forest only on the steeper slopes.
      float bare=smoothstep(.24,.63,1.-n.y+.29*(seam-.39));
      face=mix(face,vec3(.188,.164,.133)*(.66+.82*seam),bare);
    #endif
    float fleck=smoothstep(.35,.91,n.y+.28*(detail.b-.5));
    vec3 forest=mix(face,vec3(.68,.73,.78),gardenWeather.z*fleck);
    vec3 slope=normalize(n+vec3(crowns.r-.5,0.,crowns.g-.5)*.71);
    float diffuse=max(0.,dot(slope,gardenRay)+.16*(detail.b-.5));
    vec3 skyLight=mix(vec3(.60,.78,.97),gardenSky,.39)*gardenAmbient;
    vec3 sunLight=gardenSun*gardenSunPower*diffuse*solar;
    vec3 land=forest*cover*(skyLight*skyView*.62+sunLight*1.22)*(1.-.74*gardenNight);
    vec3 eye=normalize(cameraPosition-landPoint);
    float scatter=pow(max(0.,dot(-eye,gardenRay)),4.);
    float dusk=1.-smoothstep(.02,.43,gardenRay.y);
    // Optical depth along the viewing ray. Lower folds trap moisture
    // and the backlit side of a valley scatters more warm sunlight.
    vec2 drift=parkWind.xy*msTravel;
    vec3 mid=mix(landPoint,cameraPosition,.23);
    vec2 cloudUV=(mid.xz-drift*.57)*.00136+mid.y*vec2(.00083,.0028);
    float front=texture2D(mountainAir,cloudUV).r;
    float folds=texture2D(mountainAir,cloudUV*vec2(3.39,4.18)+vec2(.32,.17)+mid.y*.006).r;
    float vapor=smoothstep(.21,.85,front*.72+folds*.28);
    float hollow=1.-smoothstep(34.,214.,landPoint.y-64.*vapor);
    float mist=hollow*(.12+.33*dusk+.18*gardenWeather.y)*(.32+1.42*vapor);
    float column=depthM*(.00069+.0011*gardenWeather.y)*(.84+.31*vapor);
    float air=1.-exp(-column-mist);
    vec3 tint=mix(gardenSky,vec3(.59,.69,.79),.19*(1.-gardenNight));
    tint*=mix(vec3(.40,.55,.72),vec3(.97,.97,1.0),smoothstep(360.,2620.,depthM));
    tint+=gardenSun*gardenSunPower*scatter*(.065+.23*dusk);
    diffuseColor.rgb=mix(land,tint,air);
  `);
}

export function buildHighlands(T,root,materials,daylight,relief,mobile,invalidate,leaves){
  const mat=new T.MeshBasicMaterial({map:relief,vertexColors:true});
  mat.name="central-highlands";
  const air=vapourField(T);
  mat.onBeforeCompile=s=>lightHighlands(s,daylight.uniforms,air);
  materials.push(mat);
  const load=new AbortController();
  mat.addEventListener("dispose",()=>{load.abort();air.dispose();});
  fetch(new URL("./materials/highlands.bin?v=range148",import.meta.url),{signal:load.signal})
    .then(r=>{if(!r.ok)throw Error(String(r.status));return r.arrayBuffer();})
    .then(bytes=>{
      if(load.signal.aborted)return;
      const mesh=new T.Mesh(highlandGeometry(T,bytes,mobile?2:1),mat);
      mesh.name="central-highlands";mesh.raycast=()=>{};
      root.add(mesh);
      if(leaves){
        const forest=new T.MeshBasicMaterial({map:relief,vertexColors:true,side:T.DoubleSide});
        forest.defines={RIDGE_TREES:1};
        forest.onBeforeCompile=s=>lightHighlands(s,daylight.uniforms,air,leaves);
        const stand=new T.Mesh(uplandCrests(T,mesh.geometry,mobile),forest);
        stand.name="highland-treeline";stand.raycast=()=>{};
        materials.push(forest);
        root.add(stand);
      }
      invalidate?.();
    }).catch(e=>{if(!load.signal.aborted)console.warn("遠山載入失敗，保留近山",e);});
}
