// Unlock on a visitor gesture. Admin previews never create an audio context.
let volume=.5,entranceZ=0,view;
const names=["ginger","silver","owl"];
const ridgeVoices=["giant","hunter","grazer","crest","wing"];
// Positions in metres from the main sill. The same bank and tree groups
// carry birds during the day and the insect chorus after dark.
const habitats=[
  [9.7,20.6],[-8.6,21.5],[-13.2,7.4],[13.8,8.6],
  [25.8,-25.5],[13.1,-29.6],[-14.1,-24.5],[-9.4,-51.2],[10.5,-52.1]
];
let audio,enabled=false,connecting,watching=false;

// Opening the hardware synchronously can stall the first turn. Where the
// browser supports a silent sink, request the default output asynchronously
// in the same gesture as resume(). No device list or microphone access.
function startMixer(){
  const Context=window.AudioContext||window.webkitAudioContext;
  let ctx;
  if(window.isSecureContext && Context.prototype.setSinkId){
    try{ctx=new Context({sinkId:{type:"none"}});}catch{}
  }
  ctx??=new Context();
  audio=buildAudio(ctx);
  if(ctx.sinkId?.type!=="none")return;
  const route=async()=>{
    try{
      await Promise.all([ctx.resume(),ctx.setSinkId("")]);
    }catch{
      // Some embedded browsers accept the options but block device routing.
      // Drop the silent context. Keep the usual gesture retry if suspended.
      audio.quiet();
      audio=null;
      ctx.close().catch(()=>{});
      if(enabled && !document.hidden){
        audio=buildAudio(new Context());
        await audio.ctx.resume();
      }
    }
  };
  connecting=route().finally(()=>{connecting=null;});
}

function buildAudio(ctx){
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

  // Sound reaching the foyer through the aperture. Keep this return
  // separate from local footsteps and music, even when the door is shut.
  const outdoor=filter("lowpass",18000,-3),through=gain(1),reflections=gain(0);
  outdoor.connect(through);
  through.connect(reflections).connect(room);
  through.connect(master);
  let transmission;
  function portal(entry){
    const level=entry?.gain??1,cutoff=entry?.cutoff??18000;
    const enclosure=entry?.enclosure??0;
    if(level===transmission?.level && cutoff===transmission.cutoff && enclosure===transmission.enclosure)return;
    const apply=(param,value,time)=>{
      if(!transmission)param.value=value;
      else param.setTargetAtTime(value,ctx.currentTime,time);
    };
    apply(through.gain,level,.22);
    apply(outdoor.frequency,Math.min(ctx.sampleRate*.48,cutoff),.14);
    apply(reflections.gain,.62*enclosure,.26);
    transmission={level,cutoff,enclosure};
  }
  const recordings=new Map();
  async function load(name,priority){
    const url=new URL("./sounds/"+name+".mp3",import.meta.url);
    const response=await fetch(url,{priority});
    if(!response.ok)throw Error(response.status);
    return ctx.decodeAudioData(await response.arrayBuffer());
  }
  // Keep pending and decoded clips. A failed download must not silence
  // subsequent taps. Ambient loops and spontaneous calls back off at source.
  function recording(name,priority="auto"){
    if(!recordings.has(name)){
      recordings.set(name,load(name,priority).catch(()=>{
        recordings.delete(name);
        return null;
      }));
    }
    return recordings.get(name);
  }
  function channel(buffer,loop,when=0){
    const src=ctx.createBufferSource(),amp=gain(0),pan=ctx.createStereoPanner();
    src.buffer=buffer;src.loop=loop;
    const occlusion=filter("lowpass",18000,-3);
    src.connect(amp).connect(pan).connect(occlusion).connect(outdoor);
    src.onended=()=>{src.disconnect();amp.disconnect();pan.disconnect();occlusion.disconnect();};
    const start=Math.max(when,ctx.currentTime);
    src.start(start,loop?Math.random()*buffer.duration:0);
    let lastLevel,lastBearing,lastClear;
    return {src,start,mix(level,bearing,clear=1){
      if(lastClear!==clear){
        const hz=Math.min(ctx.sampleRate*.48,620+17380*clear*clear);
        if(lastClear===undefined)occlusion.frequency.value=hz;
        else occlusion.frequency.setTargetAtTime(hz,ctx.currentTime,.11);
        lastClear=clear;
      }
      if(lastLevel!==level)amp.gain.setTargetAtTime(level,ctx.currentTime,loop ? .35 : .025);
      if(lastBearing!==bearing)pan.pan.setTargetAtTime(bearing,ctx.currentTime,.08);
      lastLevel=level;lastBearing=bearing;
    },stop(time=.014){
      amp.gain.setTargetAtTime(0,ctx.currentTime,time);
      src.stop(ctx.currentTime+6*time);
    }};
  }
  const loops=new Map();
  function bed(name,level,bearing=0,clear=1){
    let slot=loops.get(name);
    if(!slot){
      if(level<.002)return;
      slot={};loops.set(name,slot);
      recording(name).then(buffer=>{
        if(loops.get(name)!==slot)return;
        if(!buffer){
          setTimeout(()=>{if(loops.get(name)===slot)loops.delete(name);},60000);
          return;
        }
        slot.track=channel(buffer,true);
        slot.track.mix(slot.level,slot.bearing,slot.clear);
      });
    }
    slot.level=level;slot.bearing=bearing;slot.clear=clear;
    slot.track?.mix(level,bearing,clear);
  }

  // Use the existing noise buffer for a low motor band and the broader
  // hiss of tyres. Only an observed moving car gets a voice. A handover
  // lets the departing sound fade on its own side of the street.
  let passing,lastCar;
  function stopCar(time=.09){
    if(passing){
      passing.amp.gain.setTargetAtTime(0,ctx.currentTime,time);
      passing.src.stop(ctx.currentTime+6*time);
    }
    passing=lastCar=null;
  }
  function street(car,eye,z,pan,path){
    if(!car || !volume || z<=26)return stopCar();
    const dx=car.x-eye.x,dz=car.z-eye.z,r=Math.hypot(dx,car.y-eye.y,dz);
    if(!(r<21))return stopCar();
    const t=ctx.currentTime,dt=lastCar?t-lastCar.t:Infinity;
    if(dt<.05)return;
    // The nearest point may be a reused vector. Save coordinates, not
    // its reference. Lane changes or large jumps are not acceleration.
    const vx=lastCar?(car.x-lastCar.x)/dt:0;
    if(!lastCar || dt>.5 || Math.abs(car.z-lastCar.z)>.3 || Math.abs(vx)>18 || Math.abs(vx)<.1){
      stopCar();
      lastCar={x:car.x,z:car.z,t};
      return;
    }
    lastCar={x:car.x,z:car.z,t};
    const speed=Math.min(1.4,Math.abs(vx)/9);
    const shift=343/(343+vx*dx/Math.max(1,r));
    const clear=path(car.x,car.y,car.z-entranceZ);
    const reach=Math.min(1,(z-26)/8,(21-r)/6);
    const level=.29*Math.sqrt(speed)*clear*reach*reach*(3-2*reach)/(1+(r/5.3)**2);
    if(!passing){
      if(level<.001)return;
      const src=ctx.createBufferSource(),amp=gain(0),stereo=ctx.createStereoPanner();
      const motor=filter("bandpass",110,1.25),tyres=filter("bandpass",820,.71),hiss=gain(.29);
      src.buffer=noise;src.loop=true;
      src.connect(motor).connect(amp);
      src.connect(tyres).connect(hiss).connect(amp);
      amp.connect(stereo).connect(outdoor);
      stereo.pan.value=pan(dx,dz);
      src.onended=()=>{for(const node of [src,motor,tyres,hiss,amp,stereo])node.disconnect();};
      src.start(t,Math.random()*noise.duration);
      passing={src,amp,stereo,motor,tyres};
    }
    const {src,amp,stereo,motor,tyres}=passing;
    src.playbackRate.setTargetAtTime(shift,t,.09);
    motor.frequency.setTargetAtTime((67+46*speed)*shift,t,.13);
    tyres.frequency.setTargetAtTime((480+540*speed)*shift*(.4+.6*clear)/(1+r*.04),t,.11);
    amp.gain.setTargetAtTime(level,t,.085);
    stereo.pan.setTargetAtTime(pan(dx,dz),t,.075);
  }

  // Sample the original recording, before distance/volume changes, so
  // the animal's pose follows syllables even when heard across the brook.
  let voice,lastMix=-1;
  const nextCall=[0,0,0];
  let nearby=-1,nearSince=0;
  function level(i){
    if(!voice?.track || voice.id!==i)return 0;
    const {src,start}=voice.track;
    const samples=src.buffer.getChannelData(0),rate=src.buffer.sampleRate;
    const cursor=Math.floor((ctx.currentTime-start)*rate);
    let sum=0;
    const count=Math.floor(rate*.048);
    for(let k=Math.max(0,cursor-count);k<cursor && k<samples.length;k++)sum+=samples[k]*samples[k];
    // Peak 48 ms RMS is about .23 for the cats and .39 for the owl.
    return Math.min(1,Math.sqrt(sum/count)/(i===2 ? .39 : .23));
  }
  function cancel(time){
    voice?.track?.stop(time);
    voice=null;
  }
  async function tapped(name,request){
    const buffer=await recording(name,"high");
    if(buffer || voice!==request)return buffer;
    // One retry for a transient error, only while this tap is current.
    await new Promise(resolve=>setTimeout(resolve,300));
    if(voice===request && enabled && volume && !document.hidden)
      return recording(name,"high");
    return null;
  }
  // The high camera has no ground sound bed. Share the wildlife voice
  // slot so a later tap wins even when the first file is still loading.
  function ridge(id,pan){
    if(voice?.id===id && ctx.currentTime-voice.at<.24)return;
    cancel(.025);
    const request=voice={id,at:ctx.currentTime};
    tapped("ridge-"+id,request).then(buffer=>{
      if(voice!==request)return;
      if(!buffer || !enabled || !volume || document.hidden){
        voice=null;return;
      }
      portal(view?.entry);
      request.track=channel(buffer,false);
      request.track.mix(.82,pan,.79);
      request.track.src.addEventListener("ended",()=>{if(voice===request)voice=null;});
    });
  }
  function call(id,explicit,distance=0){
    if(!volume || voice?.id===id || !explicit && voice)return;
    cancel();
    const request=voice={id,at:ctx.currentTime};
    nextCall[id]=ctx.currentTime+42+Math.random()*48;
    const ready=explicit?tapped(names[id],request):recording(names[id]);
    ready.then(buffer=>{
      if(voice!==request)return;
      if(!buffer || !view || !enabled || !volume || document.hidden || view.entry || (!explicit && ctx.currentTime-request.at>7)){
        voice=null;return;
      }
      // Let a distant visitor catch up to the short meow during the
      // approach. A nearby tap responds immediately.
      const delay=Math.min(1.5,Math.max(0,distance-5.5)*.12);
      request.track=channel(buffer,false,request.at+delay);
      request.track.src.addEventListener("ended",()=>{if(voice===request)voice=null;});
      listen();
    });
  }

  // THREE camera right is (cos(yaw),0,-sin(yaw)) in world space.
  function listen(chosen=-1){
    const t=ctx.currentTime;
    if(!view)return;
    portal(view.entry);
    if(!voice && chosen<0 && t-lastMix<.06)return;
    lastMix=t;
    const {eye,yaw,night,actors,entry,building}=view;
    const rightX=Math.cos(yaw),rightZ=-Math.sin(yaw);
    const pan=(dx,dz)=>.91*(dx*rightX+dz*rightZ)/Math.hypot(dx,dz,1.1);
    const z=eye.z-entranceZ;
    const path=(sx,sy,sz)=>building?.transmission(eye.x,eye.y,z,sx,sy,sz,entry)??1;
    street(entry?null:view.car,eye,z,pan,path);
    const doorPan=entry?pan(-eye.x,entry.depth)*(entry.enclosure??0):0;
    const bearingAtEar=(direct,clear)=>entry ? direct*clear+doorPan*(1-clear) : direct;
    let nearest=0,power=0,direction=0,clarity=0;
    function source(x0,y0,z0,spread){
      const dx=x0-eye.x,dz=z0-z;
      const r=Math.hypot(dx,y0-eye.y,dz);
      if(r>=22)return;
      const clear=path(x0,y0,z0);
      const strength=clear*Math.min(1,(22-r)/6)/(1+(r/spread)**2);
      // Sum the bearings by power so passing between two sources never
      // flips the sound abruptly from the left ear to the right.
      nearest=Math.max(nearest,strength);
      power+=strength*strength;
      direction+=bearingAtEar(pan(dx,dz),clear)*strength*strength;
      clarity+=clear*strength*strength;
    }
    for(const [x0,z0] of habitats)source(x0,1.4,z0,5.6);
    const field=.14+.46*nearest;
    const bearing=.73*nearest*direction/Math.max(.001,power)+doorPan*.36;
    bed("day",field*Math.sqrt(1-night),bearing);
    bed("night",field*Math.sqrt(night),bearing);

    // A softly centred bed remains between plantings. Water itself recedes
    // to silence as the walker leaves the fountain, waterfall or rill.
    nearest=power=direction=clarity=0;
    const x=Math.max(11.84,Math.min(26,eye.x));
    source(x,-.28,-27+.88*Math.sin((x-18)*.52)+.39*Math.sin((x-18)*1.1),4.2);
    source(11.84,.53,-27.02,4.8);
    source(-7.27,.37,8.62,4.1);
    source(-67,13,-67,16);
    source(-60,10,-67,10);
    source(-53,9.4,-61,6);
    bed("brook",.66*nearest,direction/Math.max(.001,power),power?clarity/power:1);

    let closest=-1,range=Infinity;
    for(let i=0;i<actors.length;i++){
      const dx=actors[i].x-eye.x,dz=actors[i].z-eye.z;
      const r=Math.hypot(dx,actors[i].y-eye.y,dz);
      if(!entry && i===chosen)call(i,true,r);
      if(voice?.id===i){
        const level=(i===2 ? .69 : 1)/Math.hypot(1,r/(i===2 ? 3 : 2.3));
        const clear=path(actors[i].x,actors[i].y,actors[i].z-entranceZ);
        voice.track?.mix(level*clear,bearingAtEar(pan(dx,dz),clear),clear);
      }
      if(entry || (i===2 && night<.42))continue;
      if(r<range && r<(i===2?7:4.6)){closest=i;range=r;}
    }
    if(closest!==nearby){nearby=closest;nearSince=t;}
    if(nearby>=0 && t-nearSince>2.1 && t>=nextCall[nearby])call(nearby,false);
  }
  function quiet(time){
    lastMix=-1;nearby=-1;transmission=null;
    stopCar(time??.014);
    cancel(time);
    for(const bed of loops.values())bed.track?.stop(time);
    loops.clear();
  }

  function foot(surface,indoor,t,{pace,side,grade}){
    const soft=surface==="grass",wood=surface==="wood";
    const panner=ctx.createStereoPanner();
    panner.pan.value=side*.115;
    panner.connect(master);
    if(indoor)panner.connect(room);
    const variation=.93+Math.random()*.14;
    const load=.48+.48*pace+.12*grade;
    function contact(at,hz,level,decay){
      const src=ctx.createBufferSource(),amp=gain(.0001);
      src.buffer=noise;
      amp.gain.setValueAtTime(.0001,at);
      amp.gain.exponentialRampToValueAtTime(level*variation*load,at+.009);
      amp.gain.exponentialRampToValueAtTime(.0001,at+decay);
      src.connect(filter("lowpass",hz*variation)).connect(amp).connect(panner);
      src.start(at,Math.random()*4,decay+.01);
    }
    contact(t,soft?334:wood?545:823,soft ? .135 : .226,soft ? .23 : .17);
    // The rolling sole follows the heel. A quicker stride brings the
    // secondary contact forward. Grass rustles on release.
    const roll=.083-.025*pace;
    contact(t+roll,soft?1620:wood?770:1490,soft ? .045 : .058,.132);
    if(soft)contact(t+roll*2.1,3280,.016,.156);
    if(wood){
      const plank=ctx.createOscillator(),body=gain(.0001);
      plank.frequency.value=164*variation;
      body.gain.setValueAtTime(.0001,t);
      body.gain.exponentialRampToValueAtTime(.026*load,t+.008);
      body.gain.exponentialRampToValueAtTime(.0001,t+.122);
      plank.connect(body).connect(panner);plank.start(t);plank.stop(t+.13);
    }
  }
  function fade(){
    master.gain.setTargetAtTime(enabled && !document.hidden ? .68*volume : 0,ctx.currentTime,.035);
  }
  return {ctx,master,fade,listen,foot,quiet,level,ridge,cancel,get callingRidge(){return typeof voice?.id==="string";}};
}

// Room transients join the existing output only after the visitor has
// unlocked it. They cannot wake a muted context or bypass the volume knob.
export function ambientBus(){
  return enabled && volume && !document.hidden && audio?.ctx.state==="running" ? audio.master : null;
}

export function ambientVolume(percent){
  volume=Math.min(1,Math.max(0,percent/100));
  if(!volume)audio?.cancel(.035);
  audio?.fade();
}
export function leaveGarden(){
  if(!view && !audio?.callingRidge)return;
  view=null;
  audio?.quiet(.14);
}
export function leaveRidge(){
  // Invalidate the pending request or fade just its source. The return
  // destination may already be playing birds, water or a local animal.
  if(audio?.callingRidge)audio.cancel(.06);
}
export function wildlifeSound(eye,yaw,night,actors,chosen=-1,building,entry,car){
  view={eye,yaw,night:Math.min(1,Math.max(0,night)),actors,building,entry,car};
  if(enabled && audio && !document.hidden)audio.listen(chosen);
}
export function wildlifeLevel(i){
  return enabled && !document.hidden && audio ? audio.level(i) : 0;
}
export function ridgeCall(voice,pan=0){
  if(!enabled || !volume || !audio || document.hidden || !ridgeVoices.includes(voice))return;
  if(view)leaveGarden();
  audio.ridge(voice,Number.isFinite(pan)?Math.max(-1,Math.min(1,pan)):0);
}

export function ambienceRunning(){
  return enabled && audio?.ctx.state==="running";
}

export async function ambience(on){
  enabled=Boolean(on);
  if(!enabled || document.hidden){
    if(!audio)return;
    audio.quiet();
    audio.fade();
    await new Promise(done=>setTimeout(done,135));
    if(!enabled || document.hidden)await audio?.ctx.suspend();
    return;
  }
  if(!audio)startMixer();
  else if(connecting && audio.ctx.state!=="running"){
    // A pending resume can need a new gesture after a phone interruption.
    // Retry the same mixer without requesting another output change.
    audio.ctx.resume().catch(()=>{});
  }
  if(!watching){
    watching=true;
    document.addEventListener("visibilitychange",()=>{
      if(enabled)ambience(true).catch(()=>{});
    });
  }
  if(connecting)await connecting;
  else await audio.ctx.resume();
  if(audio && enabled && !document.hidden){audio.fade();audio.listen();}
}

function groundMaterial(x,z){
  // Bridge and timber viewing deck, then the flagstone approach and loop.
  if((Math.abs(x-18)<1.21 && Math.abs(z+27)<3.61) ||
     (Math.abs(x-22.39)<2.42 && Math.abs(z+20.71)<1.64))return "wood";
  const ease=x=>{const v=Math.min(1,Math.max(0,x));return v*v*(3-2*v);};
  if((z>=34 && z<=39 && Math.abs(x)<76) || (z>=27 && z<34 && Math.abs(x+2.37)<6))return "stone";
  if(z>=0 && z<33 && Math.abs(x-.28+2.65*ease((z-1)/13))<2.43-1.115*ease((z-1)/7))return "stone";
  const dx=Math.max(0,Math.abs(x)-15),dz=Math.max(0,z-14.5,-52-z);
  return Math.abs(Math.hypot(dx,dz)-3)<1.28?"stone":"grass";
}

export function footsteps(pos,location,entrance=0,yaw=0,material="stone",beat=null){
  // On entering aerial mode fade ground sources once. Subsequent aerial
  // frames must let a visitor's selected ridge call finish playing.
  if(location==="air" ? view : location!=="grounds" && location!=="lobby")leaveGarden();
  entranceZ=entrance;
  if(!enabled || audio?.ctx.state!=="running" || document.hidden)return;
  if(location==="air"||!beat)return;
  const outside=location==="grounds";
  // Sample under the supporting foot at the edge of a path.
  const x=pos.x+.092*Math.cos(yaw)*beat.side;
  const z=pos.z-entrance-.092*Math.sin(yaw)*beat.side;
  audio.foot(outside?groundMaterial(x,z):material,!outside,audio.ctx.currentTime,beat);
}
