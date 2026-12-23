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
  const p=[],u=[],idx=[],src=[],motion=[],size=[];
  // A small stream leaves a nozzle radially and falls outward under gravity.
  // Most of its water stays coherent for less than half the arc. The rest
  // breaks into drops; the two phases use the same flight time.
  function mist(x,y,z,dx,dy,dz,diameter,level){
    const seconds=(dy+Math.sqrt(Math.max(0,dy*dy+19.62*(y-level))))/9.81;
    src.push(x,y,z);motion.push(dx,dy,dz,seconds);size.push(rand(),diameter);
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
  for(const [obj,name] of [[new T.Mesh(curtain,ribbons),"garden-water-jets"],[new T.Points(drops,spray),"garden-spray"]]){
    obj.name=name;obj.renderOrder=2;obj.userData.decorative=true;obj.raycast=()=>{};
    root.add(obj);materials.push(obj.material);
  }
}
