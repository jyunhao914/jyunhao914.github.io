// No context, audio files or autoplay until the visitor enables 環境音.
let audio,enabled=false,previous,distance=0,lastStep=0,side=1;

function buildAudio(){
  const ctx=new AudioContext();
  const gain=value=>{
    const node=ctx.createGain();node.gain.value=value;return node;
  };
  const filter=(type,hz,q=.68)=>{
    const node=ctx.createBiquadFilter();
    node.type=type;node.frequency.value=hz;node.Q.value=q;return node;
  };
  const master=gain(0);
  master.connect(ctx.destination);
  const rate=ctx.sampleRate;
  const noise=ctx.createBuffer(1,Math.ceil(rate*5.8),rate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;

  // Sparse early returns from two walls, then a diffuse tail. Each channel
  // has a different arrival pattern. Roll off the highs in the late field.
  const impulse=ctx.createBuffer(2,Math.ceil(rate*.92),rate);
  for(let c=0;c<2;c++){
    const data=impulse.getChannelData(c);
    for(const [time,value] of [[.017+c*.003,.23],[.032-c*.005,-.17],[.049+c*.004,.13]])
      data[Math.floor(rate*time)]=value;
    let tone=0;
    for(let i=Math.ceil(rate*.031);i<data.length;i++){
      tone+=.29*((Math.random()*2-1)-tone);
      data[i]+=.031*Math.sqrt(44100/rate)*tone*Math.exp(-7.8*i/rate);
    }
  }
  const room=ctx.createConvolver();
  room.normalize=false;room.buffer=impulse;
  room.connect(filter("lowpass",3250)).connect(gain(.45)).connect(master);

  // Independent loops, filtered to the size of the source, with slow
  // changes in pressure. Use one stereo bearing per source group.
  function bed(lo,hi,speed,flutter){
    const src=ctx.createBufferSource(),volume=gain(0),pan=ctx.createStereoPanner();
    src.buffer=noise;src.loop=true;src.playbackRate.value=speed;
    const ripple=gain(.81),cycle=ctx.createOscillator();
    cycle.frequency.value=flutter;
    cycle.connect(gain(.15)).connect(ripple.gain);
    src.connect(filter("highpass",lo)).connect(filter("lowpass",hi)).connect(ripple)
      .connect(volume).connect(pan).connect(master);
    src.start(0,Math.random()*4);cycle.start();
    return (level,angle,t)=>{
      volume.gain.setTargetAtTime(level,t,.20);
      pan.pan.setTargetAtTime(angle,t,.11);
    };
  }
  const wind=bed(55,407,.67,.107),jets=bed(610,3840,1.01,.377);
  const fall=bed(176,2360,.85,.209),brook=bed(382,1920,.76,.515);
  let lastMix=-1,lastZone;
  function listen(pos,zone,z,yaw,t){
    if(lastZone===zone && t-lastMix<.04)return;
    lastMix=t;lastZone=zone;
    const garden=zone==="grounds" || zone==="air";
    const throughDoor=zone==="lobby"?Math.exp(-Math.hypot(z,pos.x*.45)*.76):0;
    const open=garden?1:throughDoor*.46;
    wind(garden ? .036 : .027*throughDoor,0,t);
    const rightX=Math.cos(yaw),rightZ=-Math.sin(yaw);
    function water(bed,x0,z0,level,spread){
      const dx=x0-pos.x,dz=z0-z;
      const r2=dx*dx+dz*dz+(pos.y||0)**2;
      const bearing=(dx*rightX+dz*rightZ)/Math.sqrt(3+r2);
      bed(open*level/(1+r2/(spread*spread)),.91*bearing,t);
    }
    // Metres from the main threshold, matching water-features and the
    // curved brook. The nearest length of stream moves with the listener.
    water(jets,-7.27,8.62,.072,4.8);
    water(fall,11.84,-27.02,.093,5.7);
    const x=Math.max(13,Math.min(23,pos.x));
    water(brook,x,-27+.88*Math.sin((x-18)*.52)+.39*Math.sin((x-18)*1.1),.066,3.6);
  }

  function foot(surface,indoor,t){
    const soft=surface==="grass",wood=surface==="wood";
    const panner=ctx.createStereoPanner();
    panner.pan.value=side*.115;
    panner.connect(master);
    if(indoor)panner.connect(room);
    const variation=.92+Math.random()*.16;
    function contact(at,hz,level,decay){
      const src=ctx.createBufferSource(),amp=gain(.0001);
      src.buffer=noise;
      amp.gain.setValueAtTime(.0001,at);
      amp.gain.exponentialRampToValueAtTime(level*variation,at+.009);
      amp.gain.exponentialRampToValueAtTime(.0001,at+decay);
      src.connect(filter("lowpass",hz*variation)).connect(amp).connect(panner);
      src.start(at,Math.random()*4,decay+.01);
    }
    contact(t,soft?334:wood?545:823,soft ? .135 : .226,soft ? .23 : .17);
    contact(t+.054,soft?1620:wood?770:1490,soft ? .045 : .058,.132);
    if(wood){
      const plank=ctx.createOscillator(),body=gain(.0001);
      plank.frequency.value=164*variation;
      body.gain.setValueAtTime(.0001,t);
      body.gain.exponentialRampToValueAtTime(.026,t+.008);
      body.gain.exponentialRampToValueAtTime(.0001,t+.122);
      plank.connect(body).connect(panner);plank.start(t);plank.stop(t+.13);
    }
  }
  function fade(){
    master.gain.setTargetAtTime(enabled && !document.hidden ? .34 : 0,ctx.currentTime,.035);
  }
  document.addEventListener("visibilitychange",fade);
  return {ctx,fade,listen,foot};
}

export async function ambience(on){
  enabled=Boolean(on);
  previous=null;distance=0;
  if(!enabled){
    if(!audio)return;
    audio.fade();
    await new Promise(done=>setTimeout(done,135));
    if(!enabled)await audio.ctx.suspend();
    return;
  }
  audio??=buildAudio();
  await audio.ctx.resume();
  audio.fade();
}

function groundMaterial(x,z){
  // Bridge and timber viewing deck, then the flagstone approach and loop.
  if((Math.abs(x-18)<1.21 && Math.abs(z+27)<3.61) ||
     (Math.abs(x-22.39)<2.42 && Math.abs(z+20.71)<1.64))return "wood";
  const ease=x=>{const v=Math.min(1,Math.max(0,x));return v*v*(3-2*v);};
  if(z>=0 && z<33 && Math.abs(x-.28+2.65*ease((z-1)/13))<2.43-1.115*ease((z-1)/7))return "stone";
  const dx=Math.max(0,Math.abs(x)-15),dz=Math.max(0,z-14.5,-52-z);
  return Math.abs(Math.hypot(dx,dz)-3)<1.28?"stone":"grass";
}

export function footsteps(pos,location,entrance=0,yaw=0,material="stone"){
  if(!enabled || audio?.ctx.state!=="running" || document.hidden)return;
  const t=audio.ctx.currentTime,z=pos.z-entrance;
  audio.listen(pos,location,z,yaw,t);
  if(previous && previous.location===location){
    const step=Math.hypot(previous.x-pos.x,previous.z-pos.z);
    // A jump to a viewpoint has no audible stride.
    distance=step<.65?distance+step:0;
  }else distance=0;
  previous={x:pos.x,z:pos.z,location};
  if(location==="air" || distance<.72 || t-lastStep<.31)return;
  distance=0;lastStep=t;side=-side;
  const outside=location==="grounds";
  audio.foot(outside?groundMaterial(pos.x,z):material,!outside,t);
}
