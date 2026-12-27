// A temperature inversion in the valleys beyond the lookout. The shells
// are drawn from the shaded interior out to the sunlit, broken upper edge.
const lookoutX=-83,lookoutZ=-80;

// A periodic field of overlapping billows. Store the height and slopes in
// linear space so that shading and displacement use the very same ridges.
function vapour(T,root){
  const n=256,field=new Float32Array(n*n),rgba=new Uint8Array(n*n*4);
  const {smoothstep,lerp,clamp}=T.MathUtils;
  let seed=564;
  for(let cells=4;cells<=128;cells*=2){
    const lattice=Float32Array.from({length:cells*cells},()=>
      (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1);
    const mask=cells-1,gain=(4/cells)**.73;
    for(let j=0;j<n;j++){
      const z=j*cells/n,lo=Math.floor(z),v=smoothstep(z-lo,0,1);
      const a=lo*cells,b=((lo+1)&mask)*cells;
      for(let i=0;i<n;i++){
        const x=i*cells/n,l=Math.floor(x),r=(l+1)&mask,u=smoothstep(x-l,0,1);
        const billow=lerp(lerp(lattice[a+l],lattice[a+r],u),lerp(lattice[b+l],lattice[b+r],u),v);
        field[j*n+i]+=gain*(.4-Math.abs(billow));
      }
    }
  }
  const byte=v=>clamp(127.5+127.5*v,0,255);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i;
    rgba[4*k]=byte(field[k]);
    rgba[4*k+1]=byte((field[j*n+((i+1)&255)]-field[j*n+((i-1)&255)])*4);
    rgba[4*k+2]=byte((field[((j+1)&255)*n+i]-field[((j-1)&255)*n+i])*4);
  }
  // Alpha stores the stationary canopy envelope, independent of the wind.
  // Blend the mist out just above the crowns to avoid hard contour lines.
  const xyz=root.getObjectByName("woodland-foothills")?.geometry.attributes.position.array;
  if(xyz)for(let i=0;i<xyz.length;i+=3){
    const h=xyz[i+1];
    if(h<15)continue;
    const x=128+Math.floor(xyz[i]*.25),z=128+Math.floor(xyz[i+2]*.25);
    if(x<=0||z<=0||x>=n-1||z>=n-1)continue;
    for(let j=z-1;j<=z+1;j++)for(let k=x-1;k<=x+1;k++){
      const b=(j*n+k)*4+3;
      rgba[b]=Math.max(rgba[b],Math.min(255,h*4));
    }
  }
  const map=new T.DataTexture(rgba,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

function valleyShells(T){
  const mobile=globalThis.matchMedia?.("(pointer:coarse)").matches;
  const sectors=mobile?60:96,rings=mobile?22:30,layers=mobile?6:10;
  const xyz=new Float32Array(layers*sectors*(rings+1)*3),index=new Uint16Array(layers*sectors*rings*6);
  let at=0;
  for(let layer=0;layer<layers;layer++){
    for(let j=rings;j>=0;j--){
      const radius=21*Math.pow(30,j/rings);
      for(let i=0;i<sectors;i++){
        const angle=i*2*Math.PI/sectors,k=(layer*(rings+1)+j)*sectors+i;
        xyz[k*3]=Math.cos(angle)*radius;
        xyz[k*3+1]=29+20*layer/(layers-1);
        xyz[k*3+2]=Math.sin(angle)*radius;
        if(j===rings)continue;
        const next=k-i+(i+1)%sectors;
        index[at++]=k;index[at++]=next;index[at++]=k+sectors;
        index[at++]=next;index[at++]=next+sectors;index[at++]=k+sectors;
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.BufferAttribute(xyz,3));
  g.setIndex(new T.BufferAttribute(index,1));
  g.userData.layers=layers;
  g.boundingSphere=new T.Sphere(new T.Vector3(0,35,0),632);
  return g;
}

function cloudMaterial(T,daylight,map,layers){
  const shared=`
    uniform sampler2D vapour;
    uniform vec2 drift;
    uniform vec4 gardenWeather;
    uniform vec3 msMoonDir;
    uniform float msMoonPhase;
    varying vec3 bankPoint;
    varying vec3 sight;
    varying vec2 weatherUV;
    varying float stratum,cover,ground,moon,bank;
  `;
  return new T.ShaderMaterial({
    name:"山谷雲海",transparent:true,depthWrite:false,
    uniforms:{...daylight.uniforms,vapour:{value:map},drift:{value:new T.Vector2()},fade:{value:0},slice:{value:1/layers}},
    vertexShader:shared+`
      void main(){
        stratum=(position.y-29.)/20.;
        weatherUV=(position.xz-drift*(.78+stratum*.22))*.0043+vec2(.38,.05);
        vec3 mass=texture2D(vapour,weatherUV).rgb;
        bankPoint=position;
        vec2 local=bankPoint.xz+vec2(${lookoutX}.0,${lookoutZ}.0);
        ground=texture2D(vapour,clamp(local/1024.+.5,.01,.99)).a*63.75;
        float d=length(bankPoint.xz);
        moon=smoothstep(0.,.35,msMoonDir.y)*(.5-.5*cos(msMoonPhase))*(1.-.7*gardenWeather.x);
        float tuft=texture2D(vapour,weatherUV*3.1+stratum*.73).r;
        weatherUV+=vec2(.17,.33)*stratum*.10;\n        bank=texture2D(vapour,weatherUV*.46+stratum*.045).r;
        bankPoint.y+=2.5*(mass.r+tuft-1.)+2.*gardenWeather.w;
        // Let air rise up the far slopes. The upper edge is an optical
        // boundary in the density field, not the silhouette of the mesh.
        bankPoint.y+=max(0.,d-110.)*.25*(.48+stratum*.95+.27*(bank-.5));
        // Clear the museum basin and leave a gap between the camera
        // and the hairpins. Only the ends of the road disappear in mist.
        float valley=dot(bankPoint.xz,vec2(-.81,-.586))/d;
        float coast=smoothstep(-.66,.55,valley);
        float extent=mix(195.,20.,coast);
        vec2 road=bankPoint.xz+vec2(54.,21.),axis=vec2(21.,-90.);
        float pass=length(road-axis*clamp(dot(road,axis)/dot(axis,axis),0.,1.));
        pass=min(pass,length(bankPoint.xz+vec2(83.,53.))+5.);
        cover=smoothstep(extent,extent+51.,d+72.*(mass.r-.53));
        cover*=.085+.915*smoothstep(17.,39.,pass+8.*(mass.r-.5));
        cover*=(1.-smoothstep(222.,520.,d))*mix(.35,1.,coast);
        sight=(modelMatrix*vec4(bankPoint,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(bankPoint,1.);
      }
    `,
    fragmentShader:shared+`
      uniform vec3 gardenRay,gardenSun,gardenSky;
      uniform float fade,gardenAmbient,gardenNight,gardenSunPower,slice;
      void main(){
        if(cover<.001||bankPoint.y>106.)discard;
        float d=length(bankPoint.xz);
        vec3 mass=texture2D(vapour,weatherUV).rgb;
        vec2 spun=mat2(.74,-.67,.67,.74)*weatherUV;\n        vec2 folds=spun*2.6+stratum*.034+.045*(mass.gb-.5);
        vec3 crest=texture2D(vapour,folds).rgb;
        vec3 wisp=texture2D(vapour,folds*3.57+.19+drift*.0018).rgb;
        float moisture=.48*mass.r+.34*crest.r+.18*wisp.r;
        float optical=moisture+(mass.r-.5)*.39+(bank-.5)*.22+.094*gardenWeather.x+.18*gardenWeather.w-.41*stratum;
        float opacity=smoothstep(.21,.47,optical)*smoothstep(-.05,.23,stratum)*(1.-smoothstep(.64,.99,stratum));
        opacity*=smoothstep(.5,13.,bankPoint.y-ground);
        float edge=59.+26.*(bank-.5)+24.*(mass.r-.5)+11.*(crest.r-.5)+5.*(wisp.r-.5);
        opacity*=1.-smoothstep(edge-15.,edge+14.,bankPoint.y);
        float alpha=1.-exp(-fade*cover*cover*opacity*slice*10.7);
        // Tangent slopes of the billows, lit by the same sky as the forest.
        vec2 slope=(mass.gb-.5)+mat2(.74,.67,-.67,.74)*(.77*(crest.gb-.5)+.43*(wisp.gb-.5));
        vec3 normal=normalize(vec3(-slope.x,.68,-slope.y));
        float direct=max(0.,.14+.86*dot(normal,gardenRay));
        vec3 ray=normalize(sight);
        float silver=pow(max(0.,dot(ray,gardenRay)),6.)*(1.-.68*gardenWeather.x);
        float rise=smoothstep(26.,57.,29.+20.*stratum+26.*(moisture-.54)+16.*(mass.r-.55));
        vec3 indirect=mix(vec3(.53,.69,.92),gardenSky,.46);
        indirect*=gardenAmbient*(.19+.43*rise)*(1.-.68*gardenNight);
        float lunar=moon*max(0.,dot(normal,msMoonDir));
        indirect+=vec3(.018,.029,.052)*gardenNight*(.41+.52*rise+1.35*lunar);
        vec3 beam=gardenSun*gardenSunPower*(.04+.78*rise)*(direct+.36*silver);
        vec3 light=(indirect+beam)*(.37+.59*moisture+.07*(bank-.5))*(1.-.23*gardenWeather.y);
        vec3 haze=gardenSky*vec3(.75,.85,.95);
        gl_FragColor=vec4(mix(light,haze,.54*smoothstep(108.,490.,d)),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

export function mountainClouds(T,root,{daylight,materials,textures}){
  let clouds,last;
  return (eye,now,reduced)=>{
    const {smoothstep}=T.MathUtils;
    const high=smoothstep(eye.y-root.position.y,40,52);
    const range=high&&Math.hypot(eye.x-root.position.x-lookoutX,eye.z-root.position.z-lookoutZ);
    const fade=high*(1-smoothstep(range,24,85));
    const dt=last==null||reduced?0:Math.min(.12,Math.max(0,(now-last)*.001));
    last=now;
    if(!fade){
      if(clouds)clouds.visible=false;
      return;
    }
    // No startup allocations or extra draws while walking around the park.
    if(!clouds){
      const map=vapour(T,root),geometry=valleyShells(T);
      const mat=cloudMaterial(T,daylight,map,geometry.userData.layers);
      materials.push(mat);textures.push(map);
      clouds=new T.Mesh(geometry,mat);
      clouds.name="山谷雲海";
      clouds.position.set(lookoutX,0,lookoutZ);
      clouds.raycast=()=>{};
      root.add(clouds);
    }
    clouds.visible=true;
    const u=clouds.material.uniforms;
    u.fade.value=fade;
    const wind=u.parkWind.value,speed=(.38+.89*wind.z)*dt;
    u.drift.value.x+=wind.x*speed;
    u.drift.value.y+=wind.y*speed;
  };
}
