// Opt-in sound. Noise, a low-pass wind bed and short filtered footsteps only.
let context,master,wind,noise,room,previous,distance=0,lastStep=0;
export async function ambience(on){
  if(!on){if(context)await context.suspend();return;}
  if(!context){
    context=new AudioContext();
    const g=()=>context.createGain(),filter=f=>{
      const b=context.createBiquadFilter();b.type="lowpass";b.frequency.value=f;return b;
    };
    master=g();master.gain.value=.34;master.connect(context.destination);
    noise=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    const stream=context.createBufferSource();stream.buffer=noise;stream.loop=true;
    wind=g();wind.gain.value=0;stream.connect(filter(490)).connect(wind).connect(master);stream.start();
    const echo=context.createDelay();echo.delayTime.value=.089;room=g();room.gain.value=.28;
    room.connect(echo).connect(filter(1200)).connect(master);echo.connect(room);
    document.addEventListener("visibilitychange",()=>master.gain.setTargetAtTime(document.hidden?0:.34,context.currentTime,.08));
  }
  previous=null;await context.resume();
}
export function footsteps(pos,location,entrance=0){
  if(context?.state!=="running")return;
  const t=context.currentTime,outdoor=location==="grounds";
  const exposure=outdoor?1:location==="lobby"?Math.exp(-Math.abs(pos.z-entrance)*.58):.025;
  wind.gain.setTargetAtTime(.065*exposure,t,.28);
  if(previous && location===previous.location){
    const step=Math.hypot(previous.x-pos.x,previous.z-pos.z);
    if(step<.48)distance+=step;
  }else distance=0;
  previous={x:pos.x,z:pos.z,location};
  if(distance<.72||t-lastStep<.34)return;
  distance=0;lastStep=t;
  const s=context.createBufferSource(),b=context.createBiquadFilter(),amp=context.createGain();
  s.buffer=noise;b.frequency.value=(outdoor?740:430)+Math.random()*80;
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.29,t+.014);amp.gain.exponentialRampToValueAtTime(.0001,t+.21);
  s.connect(b).connect(amp).connect(master);if(!outdoor)amp.connect(room);
  s.start(t,Math.random()*2,.22);
}
