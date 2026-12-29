// Work in physical pixels, not just DPR. Avoid reallocating a tile-based
// mobile GPU's framebuffer every time a visitor starts or stops walking.
export function drawingRatio(mode,compact,width,height,moving=false,budget=1.75){
  const native=window.devicePixelRatio||1;
  const ultra=mode==="極致", high=mode==="高畫質", low=mode==="流暢";
  const pixels=compact ? (ultra?3200000:high?2400000:low?1100000:1700000) :
    (ultra?8100000:high?5800000:low?2000000:4100000);
  const cap=compact ? (ultra?2.4:high?1.85:low?1:1.4) :
    (ultra?2.6:high?2.1:low?1:1.8);
  const resting=ultra?2:high?1.55:low?1:1.22;
  const target=compact ? native : !moving ? Math.max(native,resting) :
    ultra?Math.max(1.45,native):high?Math.max(1.22,native):Math.min(native,budget,1.4);
  return Math.min(target,cap,Math.sqrt(pixels/Math.max(1,width*height)));
}

// Only discount regular ticks if the page was already paced at 30 Hz
// before rendering. Missed ticks and load spikes keep their real cost.
// A faster clock after a display or power mode change ends the exemption.
let fasterTicks=0;
function frameCost(ms){
  if(!globalThis.museumPaced30)return ms;
  if(ms>5 && ms<25 && ++fasterTicks>=3)globalThis.museumPaced30=false;
  return Math.abs(ms-1000/30)<3 ? 1000/60 : ms;
}

// A visitor often makes tiny alternating steps while reading. Hold the
// same indoor resolution through each pause. Only sustained camera motion
// can change the budget, and fast recovery needs more evidence than a cut.
export function indoorResolution(){
  let limit,slow,fast,frames,elapsed;
  function reset(){
    limit=Infinity;
    slow=fast=frames=elapsed=0;
  }
  reset();
  return {reset,sample(mode,compact,w,h,moving,ms){
    const full=drawingRatio(mode,compact,w,h);
    if(mode!=="自動")return full;
    if(!moving || !(ms>0 && ms<160)){
      frames=elapsed=0;
      return Math.min(full,limit);
    }
    frames++;
    elapsed+=Math.min(frameCost(ms),65);
    if(frames>=12 && elapsed>=650){
      const mean=elapsed/frames;
      slow=mean>25?slow+1:0;
      fast=mean<18?fast+1:0;
      if(slow>=2){
        limit=Math.max(1,Math.min(full,limit)*.82);
        slow=0;
      }else if(fast>=5 && limit<Infinity){
        limit=limit+.16>=full-.06 ? Infinity : limit+.16;
        fast=0;
      }
      frames=elapsed=0;
    }
    return Math.min(full,limit);
  }};
}

// Learn only from consecutive steps. A single upload, a resize or a
// background tab should never dictate the resolution of a whole visit.
export function motionBudget(){
  let cap,frames,time,headroom;
  function reset(){cap=1.4;frames=time=headroom=0;}
  reset();
  return {reset,sample(moved,ms){
    if(!moved||ms<=0||ms>500){
      frames=time=headroom=0;
    }else{
      time+=Math.min(frameCost(ms),85);frames++;
      if(time>=430 && frames>=6){
        const mean=time/frames;
        if(mean>22){
          cap=Math.max(.78,cap*Math.max(.70,Math.sqrt(17/mean)));
          headroom=0;
        }else if(mean<17.9 && ++headroom>=4){
          cap=Math.min(1.4,cap+.10);
          headroom=0;
        }else if(mean>=17.9)headroom=0;
        frames=time=0;
      }
    }
    return cap;
  }};
}

// The few visible specks are confined to the cone through the glazed court.
// Animate entirely on the GPU, without material uploads or shadow passes.
export function atriumDust(T,scene){
  const geometry=new T.BufferGeometry(),points=new Float32Array(144*3);
  for(let i=0;i<points.length;i++)points[i]=(Math.sin(9.7321*i+1.1)*8903)%1;
  geometry.setAttribute("position",new T.BufferAttribute(points,3));
  const uniforms={sun:{value:new T.Vector3()},gain:{value:0},clock:{value:0},pixel:{value:1}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform vec3 sun;
    uniform float clock,gain,pixel;
    varying float gleam;
    void main(){
      vec3 p=fract(position+clock*vec3(.008,-.013,.004));
      vec3 world=vec3((p.x-.5)*4.1,.3+p.y*4.7,p.z*3.92-4.8);
      world.xz-=(5.2-world.y)*sun.xz/max(.32,sun.y);
      vec4 eye=viewMatrix*vec4(world,1.);
      float flash=.55+.45*sin(clock*.76+position.z*36.);
      gleam=gain*flash*smoothstep(0.,.14,min(p.y,1.-p.y))*smoothstep(.4,1.8,-eye.z)
        *(1.-smoothstep(4.2,5.5,abs(world.x)))*(1.-smoothstep(3.8,4.4,abs(world.z)))
        *(1.-smoothstep(3.,9.,-eye.z));
      gl_PointSize=pixel*clamp(5./max(1.,-eye.z),1.35,3.);
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:`
    varying float gleam;
    void main(){
      float fade=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(1.,.96,.81,fade*gleam);
    }`
  });
  const dust=new T.Points(geometry,material);
  dust.name="atrium-sun-motes";dust.frustumCulled=false;dust.visible=false;scene.add(dust);
  return {
    light(sample){
      uniforms.sun.value.fromArray(sample.direction);
      uniforms.gain.value=.21*Math.min(1,sample.sunPower)*T.MathUtils.smoothstep(sample.direction[1],.35,.86);
    },
    frame(now,ratio,visible){
      dust.visible=visible&&uniforms.gain.value>.01;
      uniforms.clock.value=now*.001;uniforms.pixel.value=ratio;
    },
    dispose(){dust.removeFromParent();geometry.dispose();material.dispose();}
  };
}
