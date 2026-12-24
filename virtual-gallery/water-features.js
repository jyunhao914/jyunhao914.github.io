// Three low aerating jets and a pair of broad spillways. Coordinates here
// are shared with the disturbance fields in the two receiving water shaders.
export const sprays=[[-7.27,5.95,.79],[-7.27,8.62,1.32],[-7.27,11.29,.79]];
export const plunge=[11.84,-27.02];
export function runningWater(T,root,{daylight,materials}){
  const {parkWind,gardenNight,gardenAmbient,gardenSun,gardenSunPower}=daylight.uniforms;
  const uniforms={parkWind,gardenNight,gardenAmbient,gardenSun,gardenSunPower};
  let seed=428;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const tau=2*Math.PI;
  // Water emerges through the open core of each machined nozzle.
  const lip=[[.102,.032],[.102,.049],[.099,.052],[.07,.052],[.066,.057],
    [.066,.069],[.061,.073],[.052,.073],[.049,.069],[.049,.039]];
  const nozzle=new T.InstancedMesh(new T.LatheGeometry(lip.map(r=>new T.Vector2(...r)),32),
    new T.MeshStandardMaterial({color:0x967b4d,emissive:0x362610,metalness:.48,roughness:.29}),sprays.length);
  nozzle.name="garden-aerators";
  sprays.forEach(([x,z],i)=>nozzle.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,z)));
  root.add(nozzle);materials.push(nozzle.material);
  const p=[],u=[],idx=[],src=[],motion=[],size=[],impacts=[],arc=[];
  // A small stream leaves a nozzle radially and falls outward under gravity.
  // Most of its water stays coherent for less than half the arc. The rest
  // breaks into drops; the two phases use the same flight time.
  function mist(x,y,z,dx,dy,dz,diameter,level){
    const seconds=(dy+Math.sqrt(Math.max(0,dy*dy+19.62*(y-level))))/9.81;
    const phase=rand();
    src.push(x,y,z);motion.push(dx,dy,dz,seconds);size.push(phase,diameter);
    // Follow a sparse subset of large droplets through the exact end of
    // their trajectory. Leave out the upper spillway's intermediate shelf.
    if(level<.1 && diameter>.018 && dy>1.2 && size.length%28===0){
      impacts.push(x+dx*seconds,level+.002,z+dz*seconds);
      arc.push(phase,seconds,diameter,dy);
    }
  }
  for(const [x,z,h] of sprays){
    const height=Math.sqrt(2*9.81*h),v=.21+.1*h;
    for(let i=0;i<18;i++){
      const a=i*tau/18,dx=Math.cos(a),dz=Math.sin(a),lift=height*(.81+.18*rand()),pace=v*(.4+.94*rand());
      const span=.016+.025*rand(),first=p.length/3;
      for(let j=0;j<=16;j++){
        const f=j/16,t=f*lift/9.81*1.36,r=.032+pace*t;
        for(const side of [-1,1]){
          const drift=side*span*(.62+f);
          p.push(x+dx*r+dz*drift,.043+t*(lift-4.905*t),z+dz*r-dx*drift);
          u.push(f,side,rand()*.05+i,0);
        }
        if(j){
          const k=first+j*2;
          idx.push(k-2,k-1,k,k-1,k+1,k);
        }
      }
    }
    for(let i=0;i<1640;i++){
      const a=rand()*tau,dx=Math.cos(a),dz=Math.sin(a);
      const scale=.52+.65*rand(),pace=v*(.3+1.74*rand());
      mist(x+dx*.041,.047,z+dz*.041,dx*pace,height*scale,dz*pace,.011+rand()*.016,.047);
    }
    for(let i=0;i<390;i++){
      const a=rand()*tau,r=(.18+.33*rand())*h;
      mist(x+r*Math.cos(a),.047,z+r*Math.sin(a),rand()-.5,.21+rand()*1.32,rand()-.5,.011+rand()*.016,.047);
    }
  }
  function cascade(x,y,z,width,dx,drop){
    // One veil with broken margins and narrow runs of bubbles. The lip
    // starts level with the wet stone, then accelerates into the plunge pool.
    const w=34,steps=12;
    for(let i=0;i<=w;i++){
      const s=i/w-.5,off=rand()*.022;
      for(let j=0;j<=steps;j++){
        const f=j/steps,k=p.length/3;
        p.push(x+f*(dx+off),y-drop*f*f,z+s*width*(1-.081*f));
        u.push(f,s*2,i*.81,1);
        if(i&&j)idx.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1);
      }
    }
    for(let i=0;i<470;i++){
      const offset=(rand()-.5)*width;
      mist(x+dx,y-drop,z+offset,rand()*1.52-.21,rand()*1.53+.21,rand()-.5,.009+.022*rand(),y-drop);
    }
  }
  cascade(10.68,.808,-26.99,.92,.461,.588);
  cascade(11.24,.218,plunge[1],1.17,plunge[0]-11.24,.496);
  const curtain=new T.BufferGeometry(),drops=new T.BufferGeometry();
  curtain.setAttribute("position",new T.Float32BufferAttribute(p,3));
  curtain.setAttribute("streamUV",new T.Float32BufferAttribute(u,4));
  curtain.setIndex(idx);
  drops.setAttribute("position",new T.Float32BufferAttribute(src,3));
  drops.setAttribute("speed",new T.Float32BufferAttribute(motion,4));
  drops.setAttribute("size",new T.Float32BufferAttribute(size,2));
  drops.computeBoundingSphere();drops.boundingSphere.radius+=2;
  const light=`
    uniform float gardenAmbient,gardenNight,gardenSunPower;
    uniform vec3 gardenSun;
    vec3 glint(float shine){
      return vec3(.58,.78,.89)*gardenAmbient*(.63+shine)+gardenSun*gardenSunPower*shine+
        vec3(1.,.67,.35)*gardenNight*(.52+shine);
    }
  `;
  const ribbons=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec4 streamUV;
      uniform vec4 parkWind; varying vec4 veil;
      void main(){
        vec3 point=position;
        float t=parkWind.w,f=streamUV.x;
        float phase=streamUV.z*3.7-25.*t+f*8.;
        point.x+=f*(.012*sin(phase)+.007*cos(phase*1.722));
        if(streamUV.w<.5){
          point.y+=f*(.044*sin(phase*.38)+.021*cos(phase*1.943));
          point.xz+=f*f*parkWind.xy*parkWind.z*.074;
        }
        veil=streamUV;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader:light+`
      uniform vec4 parkWind; varying vec4 veil;
      void main(){
        float t=parkWind.w,f=veil.x,k=veil.z;
        float e=sin(k*6.71+.86*cos(7.*k+8.*f-22.*t))*.52+.39*cos(11.5*k+1.2*sin(21.*f-36.*t));
        float flow=sin(42.*f+e*3.1+1.77*k-48.*t);
        float froth=smoothstep(.64,1.,f)*(.7+.3*e);
        float shine=clamp(.42+.49*e+.16*flow+froth,0.,1.);
        float alpha=(1.-smoothstep(.66,1.,abs(veil.y)))*(.13+.40*shine);
        alpha*=veil.w>.5?1.13:1.-smoothstep(.36,1.,f);
        gl_FragColor=vec4(glint(shine),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const spray=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform vec4 parkWind; attribute vec4 speed; attribute vec2 size;
      varying float sparkle;
      void main(){
        float t=fract(size.x+parkWind.w/speed.w)*speed.w;
        vec3 p=position+speed.xyz*t;
        p.y-=4.905*t*t;
        p.xz+=.15*t*t*parkWind.xy*parkWind.z;
        vec4 point=modelViewMatrix*vec4(p,1.);
        sparkle=.51+.45*sin(size.x*61.+t*21.);
        gl_Position=projectionMatrix*point;
        gl_PointSize=clamp(size.y*710./max(.1,-point.z),1.,4.7);
      }`,
    fragmentShader:light+`
      varying float sparkle;
      void main(){
        vec2 delta=gl_PointCoord-.5;
        float weight=1.-smoothstep(.025,.25,dot(delta,delta));
        gl_FragColor=vec4(glint(sparkle),(.16+.52*sparkle)*weight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  // A single instanced pass on the water surface. At the instant a drop
  // reaches the basin, elapsed wraps to zero and the capillary wave starts.
  const rings=new T.InstancedBufferGeometry();
  rings.setAttribute("position",new T.Float32BufferAttribute([-1,0,-1,1,0,-1,1,0,1,-1,0,1],3));
  rings.setIndex([0,2,1,0,3,2]);
  rings.setAttribute("impact",new T.InstancedBufferAttribute(new Float32Array(impacts),3));
  rings.setAttribute("arc",new T.InstancedBufferAttribute(new Float32Array(arc),4));
  rings.instanceCount=impacts.length/3;
  rings.computeBoundingSphere();
  rings.boundingSphere.radius=46;
  const crests=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      attribute vec3 impact;
      attribute vec4 arc;
      uniform vec4 parkWind;
      varying vec2 radial;
      varying float radius,energy;
      void main(){
        float elapsed=fract(arc.x+parkWind.w/arc.y)*arc.y;
        float life=min(arc.y,.48);
        float strength=min(1.,arc.w*.19);
        radius=elapsed*(.34+.11*strength);
        float extent=radius+.018;
        vec3 p=impact;
        // Match drift at the end of the arc. The wave centre stays at the
        // landing distance while the next drop starts at the nozzle.
        p.xz+=.15*arc.y*arc.y*parkWind.xy*parkWind.z;
        if(p.y<0.)p.x+=elapsed*.27;
        radial=position.xz*extent;
        vec4 v=modelViewMatrix*vec4(p,1.);
        energy=arc.z*32.*(.45+.55*strength)*(1.-smoothstep(.05,life,elapsed))*
               (1.-smoothstep(5.,15.,-v.z));
        p.xz+=radial;
        gl_Position=energy>.002?projectionMatrix*modelViewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:light+`
      varying vec2 radial;
      varying float radius,energy;
      void main(){
        float d=length(radial)-radius;
        float blur=.0027+.68*fwidth(d);
        float crest=exp(-d*d/(blur*blur));
        float echo=exp(-(d+.032)*(d+.032)/(blur*blur));
        float brightness=clamp(.38+dot(normalize(radial+vec2(.00001)),vec2(.36,.21)),.05,1.);
        float alpha=(crest+.4*echo)*energy*min(.72,.0028/blur)*brightness;
        gl_FragColor=vec4(glint(brightness),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  for(const [obj,name] of [[new T.Mesh(curtain,ribbons),"garden-water-jets"],[new T.Points(drops,spray),"garden-spray"],
      [new T.Mesh(rings,crests),"garden-impact-rings"]]){
    obj.name=name;obj.renderOrder=2;obj.userData.decorative=true;obj.raycast=()=>{};
    root.add(obj);materials.push(obj.material);
  }
}
