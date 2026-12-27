import {ambientBus} from "./soundscape.js?v=reserve171";

// Damped modes of the contacting materials. Values per row are duration,
// unpitched attack, brightness, then [frequency, amplitude, decay in ms].
// Transients use the same clock, mute setting and output as the garden.
const sounds={
  throw:[.108,.42,.51,[132,.4,19],[373,.29,9]],
  dribble:[.26,.62,.68,[83,.98,53],[172,.93,43],[311,.34,22],[642,.21,12]],
  board:[.32,.76,.82,[129,.89,51],[232,.85,42],[658,.4,36],[1140,.33,36]],
  rim:[.48,.72,.94,[156,.9,36],[467,.62,72],[719,.49,88],[1129,.28,63],[1810,.4,48]],
  swish:[.29,.8,.48],
  net:[.105,.45,.8,[410,.13,17]],
  paddle:[.121,.39,.95,[523,.87,14],[1290,.64,17],[2260,.42,10],[3683,.32,7]],
  hollow:[.128,.45,.86,[377,.91,22],[861,.9,14],[1642,.54,19],[3130,.24,11]],
  strings:[.237,.9,.92,[334,.65,19],[861,.53,32],[1245,.45,28],[1707,.24,15]],
  table:[.091,.49,.94,[710,.65,12],[1620,.52,10],[2930,.36,7]],
  pickle:[.108,.5,.83,[297,.61,18],[738,.69,16],[1218,.4,9]],
  cue:[.11,.64,.96,[308,.87,22],[1120,.54,11],[2678,.66,9],[5092,.45,6]],
  clack:[.064,.51,.99,[1785,.43,8],[3080,.78,6],[4420,.72,4],[5910,.7,3]],
  cushion:[.113,.39,.5,[144,.69,18],[376,.46,14],[732,.27,8]],
  pocket:[.19,.38,.56,[110,.58,31],[229,.44,19],[402,.33,25]],
  bowl:[.45,.68,.44,[61,.95,64],[105,.6,46],[192,.58,58],[492,.36,22]],
  pin:[.259,.8,.93,[206,.92,27],[483,.79,45],[871,.73,34],[1763,.47,23],[3100,.32,14]]
};
function strike(ctx,id){
  const [seconds,noise,brightness,...modes]=sounds[id];
  const rate=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.ceil(rate*seconds),rate);
  const channel=buffer.getChannelData(0);
  let low=0,envelope=1,peak=.8;
  const k=Math.exp(-1/(rate*(id==="bowl"?.035:id==="throw"?.019:.007)));
  for(let i=0;i<channel.length;i++){
    const t=i/rate;
    low+=(2*Math.random()-1-low)*brightness;
    if(id==="swish"){
      // A net stretching around the ball, then relaxing in short bursts.
      envelope=Math.sin(t*Math.PI/seconds)**2*(.51+.27*Math.sin(t*103)+.21*Math.sin(t*213));
    }else envelope*=k;
    let value=low*envelope*noise;
    for(const [hz,level,ms] of modes){
      value+=Math.sin(2*Math.PI*hz*t)*level*Math.exp(-t*1000/ms);
    }
    channel[i]=value*Math.min(1,t*4800,(seconds-t)*440);
    peak=Math.max(peak,Math.abs(value));
  }
  for(let i=0;i<channel.length;i++)channel[i]/=peak;
  return buffer;
}

// First returns from the two side walls, ceiling and back wall are
// computed from the strike position, before the diffuse tail takes over.
const rooms={
  basketball:[7.85,2.95,8.08,.85],badminton:[7.925,10.535,9.23,.94],
  pickle:[7.925,10.535,9.23,.89],table:[2.267,3.4,2.64,.38],
  pool:[3,3,3.1,.35],bowling:[6.59,20.15,3.8,.73]
};
function diffuse(ctx,decay){
  const rate=ctx.sampleRate,tail=ctx.createBuffer(2,Math.ceil(rate*decay),rate);
  for(let side=0;side<2;side++){
    const data=tail.getChannelData(side);
    let low=0;
    for(let i=0;i<data.length;i++){
      const t=i/rate;
      low+=(Math.random()*2-1-low)*.37;
      data[i]=low*Math.exp(-7*t/decay)*Math.min(1,Math.max(0,(t-.013)/.012));
    }
  }
  return tail;
}

export function courtAudio(room,camera,signal,output=ambientBus){
  const [width,depth,ceiling,decay]=rooms[room];
  const cache=new Map(),playing=new Set(),recent=new Map();
  let bus,tail,reverb;
  function stop(){
    for(const source of playing)source.stop();
    playing.clear();recent.clear();
    tail?.disconnect();reverb?.disconnect();bus?.disconnect();
    bus=tail=reverb=null;
  }
  signal.addEventListener("abort",stop,{once:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();},{signal});
  return function impact(type,x,y,z,strength=1){
    if(signal.aborted||document.hidden||!(strength>.025)||!Number.isFinite(x+y+z))return;
    const master=output();
    if(!master)return;
    const ctx=master.context,now=ctx.currentTime;
    const id=type==="racket"?(room==="table"?"paddle":room==="pickle"?"hollow":"strings"):
      type==="bounce"?room:type;
    if(!sounds[id])return;
    // Thin a rapid rack break without making all of the pins sound at once.
    const cluster=recent.get(id);
    const count=cluster&&now-cluster.start<.045?cluster.count:0;
    if(count>=5||playing.size>=16)return;
    recent.set(id,{start:count?cluster.start:now,count:count+1});
    if(!bus){
      bus=ctx.createGain();bus.connect(master);
      reverb=ctx.createConvolver();reverb.buffer=diffuse(ctx,decay);
      tail=ctx.createGain();tail.gain.value=.36*decay;
      reverb.connect(tail).connect(bus);
    }
    if(!cache.has(id))cache.set(id,strike(ctx,id));
    const sound=ctx.createBufferSource(),gain=ctx.createGain();
    sound.buffer=cache.get(id);
    const power=Math.min(1,strength);
    sound.playbackRate.value=.958+.042*power+(Math.random()-.5)*(id==="pin"?.23:.073);
    sound.connect(gain);
    gain.gain.value=(.26+.61*Math.sqrt(power))/(1+count*.48);
    const eye=camera.position,m=camera.matrixWorld.elements;
    const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z;
    const distance=Math.hypot(dx,dy,dz),delay=distance/343;
    const scale=width*.55;
    gain.connect(reverb);
    const path=(u,v,w,amount)=>{
      const d=Math.max(.04,Math.hypot(u,v,w)),g=ctx.createGain();
      g.gain.value=amount/(1+d/(scale*2.15));
      const pan=ctx.createStereoPanner();
      pan.pan.value=Math.min(.91,Math.max(-.91,1.4*(u*m[0]+v*m[1]+w*m[2])/d));
      if(amount===1)gain.connect(g);
      else{
        const lag=ctx.createDelay(.26);
        lag.delayTime.value=Math.max(.001,d/343-delay);
        gain.connect(lag).connect(g);
      }
      g.connect(pan).connect(bus);
    };
    path(dx,dy,dz,1);
    for(const side of [-1,1])path(2*(side*width-x)+dx,dy,dz,.23);
    path(dx,2*(ceiling-y)+dy,dz,.18);
    path(dx,dy,dz-2*(depth+z),.21);
    playing.add(sound);
    sound.onended=()=>playing.delete(sound);
    sound.start(now+delay+count*.009);
  };
}
