// Plan footfalls in garden metres. Each planted pad has a fixed world position
// and heading, independent of the animal's subsequent translation and turn.
const {sin,cos,min,max,hypot,atan2,PI,abs}=Math;
const unit=x=>min(1,max(0,x));
function ease(x){x=unit(x);return x*x*(3-2*x);}
function angle(d){return atan2(sin(d),cos(d));}

export function catGait(root){
  const feet=[];
  for(const fore of [true,false])for(const side of [-1,1]){
    feet.push({fore,side,hipX:side*(fore?.033:.039),hipZ:fore?.143:-.121,
      tip:0,swing:0,lift:0,recovery:0,landing:null,planted:true,heading:0});
  }
  const gait={feet,walking:0,trot:0,phase:0,step,front:0,back:0,blade:0,pelvis:0,bob:0,rock:0,pitch:0,arc:0,bank:0,transfer:0,inspect:0,lip:0,camber:0};
  let last=null,stopped=0,pace=0,travel=0,forward=0;
  // Sample the sole, including the outside toes. The centre can already
  // be over the grass while a toe is still over the stone riser.
  function sole(x,z,yaw,floor){
    const c=cos(yaw),s=sin(yaw);
    let high=max(floor(x,z),floor(x-.034*s,z-.034*c)-.008);
    for(const offset of [-.018,.018]){
      const a=x+offset*c,b=z-offset*s;
      high=max(high,floor(a,b),floor(a+.024*s,b+.024*c),floor(a-.020*s,b-.020*c));
    }
    return high;
  }
  // A foot balanced on the lip by just one claw has no useful purchase.
  // When a kerb cuts across the intended footprint, shorten or lengthen
  // this step before planting. Only evaluate alternatives on a steep edge.
  function purchase(f,x,z,yaw,floor){
    const here=floor(x,z),c=cos(yaw),s=sin(yaw);
    let best=here+.018;
    f.goalX=x;f.goalZ=z;
    for(const along of [-.054,.026]){
      for(const across of [-.018,.018]){
        const a=x+c*across+s*along,b=z-s*across+c*along;
        const h=floor(a,b);
        if(h>best){
          best=h;
          f.goalX=a;f.goalZ=b;
        }
      }
    }
  }
  // The bent metatarsus trails the support point. Probe the strip it
  // sweeps, then let the leg solve bring the ankle over the toes while
  // the hind pad stays locked. Units returned to the rig are mm.
  function heelRoom(f,c,s,floor){
    let space=125;
    for(let i=1;i<=8;i++){
      const d=i*.015;
      const x=f.x-s*d,z=f.z-c*d;
      const lip=max(floor(x,z),floor(x+c*.016,z-s*.016),floor(x-c*.016,z+s*.016));
      if(lip>f.y+.012){
        space=min(space,119+(d*1000-133)*ease((lip-f.y-.012)/.024));
        if(space<d*1000)break;
      }
    }
    return space;
  }
  function support(f,x,z,yaw,floor){
    f.x=x;f.z=z;f.heading=yaw;
    // Fit the slope in the pad's own frame once, at touchdown. A turn of
    // the pelvis must not change the support plane of this planted paw.
    const c=cos(yaw),s=sin(yaw),r=.018;
    const left=floor(x-r*c,z+r*s),right=floor(x+r*c,z-r*s);
    const toe=floor(x+.024*s,z+.024*c),heel=floor(x-.020*s,z-.020*c);
    const centre=floor(x,z);
    const lateral=(right-left)/(2*r),forward=(toe-heel)/.044;
    let base=centre,flat=true;
    for(const u of [-r,0,r])for(const v of [-.020,0,.024]){
      const h=floor(x+u*c+v*s,z-u*s+v*c);
      const residual=h-lateral*u-forward*v;
      base=max(base,residual);
      if(abs(h-centre)>.015 || abs(residual-centre)>.005)flat=false;
    }
    f.across=flat?lateral:0;
    f.along=flat?forward:0;
    f.y=flat?base:sole(x,z,yaw,floor);
    // On a bevel the highest corner of the rectangular footprint may
    // be outside the curved pad. Resolve the actual contact once per
    // footfall, retaining a fraction of a millimetre of pad compression.
    if(f.sole && (!flat || abs(lateral)+abs(forward)>.005 || base-centre>.0002)){
      // A probe in a corner of the footprint can be on a different
      // stone altogether. Derive support solely from the loaded shape.
      let level=-Infinity;
      for(let i=0;i<f.sole.length;i+=3){
        const u=f.sole[i],v=f.sole[i+2];
        const h=floor(x+c*u+s*v,z-s*u+c*v);
        level=max(level,h-f.sole[i+1]-u*f.across-v*f.along-.00025);
      }
      f.y=level;
    }
    f.landing=null;f.planted=true;f.recovery=f.lift=f.swing=0;f.due=false;
  }
  function release(f,height,settle=false){
    // Reserve vertical travel at both ends of the swing. A low
    // settling step needs a larger fraction than a high trot step.
    f.padTime=Math.asin(Math.sqrt(.002/height))/PI;
    f.fromX=f.x;f.fromY=f.y;f.fromZ=f.z;f.fromYaw=f.heading;
    f.committed=false;f.planted=false;f.swing=0;f.height=height;f.settle=settle;
  }
  // On a descending step the toes sometimes clear the last few mm of the
  // lip just as the gait reaches the nominal end of swing. Hold the actual
  // landing X/Z fixed. Withhold the plant and its load until the pad arrives.
  function descend(f,landing,y){
    const gap=max(0,y-landing);
    f.landing=gap>0?landing:null;
    f.planted=gap===0;
    f.swing=gap?1:0;
    f.recovery=f.lift=gap;
    f.y=landing+gap;
  }
  // The planted foot is the obstacle, not just its final footprint.
  // Route the other paw around it in the frame of the moving shoulders.
  // Leave room for the heel as the toes start to pass one another.
  function sidestep(dx,dz,c,s,side){
    const along=abs(dx*s+dz*c),across=side*(dx*c-dz*s);
    const width=.054*(1-ease((along-.035)/.104));
    return side*max(0,width-across)*(1-ease((along-.099)/.078));
  }
  // The hind toes follow the space just vacated by a forepaw. On a bend
  // either wrist may still be in that track. Shorten only the moving
  // step, leaving any supporting pads fixed as the shoulders advance.
  function toeRoom(x,z,c,s){
    let shorten=0;
    for(let i=0;i<2;i++){
      const dx=feet[i].x-x,dz=feet[i].z-z;
      const along=dx*s+dz*c,across=abs(dx*c-dz*s);
      if(across>=.052 || along>=.059)continue;
      // The rounded pad and toes need more room lengthwise than across.
      const gap=.059*(1-ease((across-.017)/.035));
      shorten=max(shorten,gap-along);
    }
    return shorten;
  }
  // Stance limb as a compliant inverted pendulum. The trunk is
  // highest above the supporting paw. A recovering paw passing under
  // the body carries no load. Distances in the rig are millimetres.
  function compression(foot){
    const swept=foot.reach**2+.6*foot.sideShift**2;
    return min(15,swept/(2*230)+foot.recovery*900);
  }
  function step(now,still,floor){
    const p=root.position,yaw=root.rotation.y;
    const elapsed=last?now-last.time:0;
    const dx=last?p.x-last.x:0,dz=last?p.z-last.z:0;
    const turn=last?angle(yaw-last.yaw):0;
    // A pivot also consumes steps even when the pelvis does not advance.
    const path=hypot(dx,dz,.135*turn);
    const reset=still||!last||elapsed<0||elapsed>.38||path>.41;
    const dt=reset?0:min(.2,elapsed);
    const speed=dt>0?path/dt:0;
    if(reset){gait.phase=.803;pace=travel=gait.walking=stopped=0;}
    else if(dt>0){
      pace+=(speed-pace)*(1-Math.exp(-dt*14));
      gait.walking+=(ease(speed/.18)-gait.walking)*(1-Math.exp(-dt*12));
      stopped=speed<.026?stopped+dt:0;
    }
    gait.trot=ease((pace-.62)/.97);
    if(stopped>.22)travel=0;
    travel=min(.22,travel+path);
    // At a walk the 264 mm shoulder-to-hip span needs to accommodate
    // the stance path plus both pads. A 394 mm stride consumed 254 mm
    // in stance alone. The rear paw kept getting blocked, triggering
    // early recovery until diagonal pairs were moving in lockstep.
    const stride=.136+(.166*ease(pace/.48)+.296*gait.trot)*ease(travel/.22);
    const duty=.645-.145*gait.trot;
    const cycles=path/stride;
    const subdivisions=reset?1:max(1,Math.ceil(cycles/.028),Math.ceil(abs(turn)/.07));
    // In metres per substep. At a walk the leg can extend more slowly
    // than during a trot. Apply this rate through the last step as well.
    const drop=(.69+.93*pace)*dt/subdivisions;
    const travelSign=dx*sin(yaw)+dz*cos(yaw);
    const headingVelocity=path>1e-6?turn/path:0;
    const pivot=ease((abs(headingVelocity)-1.2)/4.5);
    const ahead=path>1e-6?travelSign/path:0;
    const lateral=path>1e-6?(dx*cos(yaw)-dz*sin(yaw))/path:0;
    // At the end of a tight turn the inner pad can be occupying its
    // neighbour's resting place. Move the paw which can actually improve
    // the stance first. Repeatedly lifting the same blocked paw produces
    // an endless shuffle even when the visitor is standing still.
    let settle;
    if(stopped>.09 && feet.every(f=>f.planted)){
      const c=cos(yaw),s=sin(yaw);
      let score=0;
      for(let i=0;i<feet.length;i++){
        const f=feet[i],mate=feet[i^1];
        const hx=f.hipX,hz=f.hipZ+f.side*(f.fore?.013:-.015);
        const x=p.x+c*hx+s*hz,z=p.z-s*hx+c*hz;
        const error=hypot(x-f.x,z-f.z),twist=abs(angle(yaw-f.heading));
        if(error<=.043 && twist<=.29)continue;
        const avoid=sidestep(x-mate.x,z-mate.z,c,s,f.side);
        const sx=x+c*avoid,sz=z-s*avoid;
        const shorten=f.fore?0:toeRoom(sx,sz,c,s);
        purchase(f,sx-s*shorten,sz-c*shorten,yaw,floor);
        const gain=error-hypot(x-f.goalX,z-f.goalZ)+.08*twist;
        if(gain>score+.003){score=gain;settle=f;}
      }
    }
    // Reconstruct the movement between low-rate frames. Touchdown at a
    // skipped frame still plants on the ground at the right point in time.
    for(let k=1;k<=subdivisions;k++){
      const remaining=1-k/subdivisions;
      const x=p.x-remaining*dx,z=p.z-remaining*dz,a=yaw-remaining*turn;
      const c=cos(a),s=sin(a);
      const phase0=gait.phase;
      if(!reset)gait.phase=(gait.phase+cycles/subdivisions)%1;
      for(let i=0;i<feet.length;i++){
        const f=feet[i],other=feet[i^1];
        const hx=f.hipX-f.side*gait.walking*(f.fore?.006:.005);
        const hz=f.hipZ+f.side*(f.fore?.013:-.015)*(1-gait.walking);
        const restX=x+hx*c+hz*s,restZ=z-hx*s+hz*c;
        if(reset){
          purchase(f,restX,restZ,a,floor);
          support(f,f.goalX,f.goalZ,a,floor);
          continue;
        }
        if(f.landing!==null){
          descend(f,f.landing,f.y-drop);
          continue;
        }
        const error=hypot(restX-f.x,restZ-f.z);
        const offset=(f.side>0?.5:0)+(f.fore?.81-.31*gait.trot:0);
        const previous=(phase0+offset)%1,q=(gait.phase+offset)%1;
        if(f.planted){
          const crossing=previous<duty && q>=duty;
          const trailing=(restX-f.x)*(dx+turn*(restZ-z))+(restZ-f.z)*(dz-turn*(restX-x))>0;
          const sideways=abs((restX-f.x)*c-(restZ-f.z)*s);
          const overreach=(trailing && (error>.135-.013*gait.trot || sideways>.076))||abs(angle(a-f.heading))>.47;
          // After accelerating from rest or pivoting, wait for the opposite
          // leg to land. A missed beat must not lift both shoulders at once.
          if(path>1e-6 && ((crossing && trailing) || overreach || (f.due && trailing))){
            if(!other.planted){f.due=true;continue;}
            f.due=false;
            release(f,(f.fore?.038:.033)*(.62+.38*gait.walking)+.022*gait.trot);
          }else if(f===settle){
            release(f,.022,true);settle=null;
          }else continue;
        }
        // Keep a lifted leg moving when the visitor stops, but never drag
        // the other supporting paws back to a neutral stance.
        const du=(f.settle ? dt/.17 : max(cycles/(1-duty),dt/.32))*(other.due?2:1+.18*gait.trot+.55*pivot);
        f.swing=min(1,f.swing+du/subdivisions);
        // Give the toes time to clear the ground before reaching forward.
        // End the reach above the ground, before taking weight.
        const u=f.swing,smooth=ease((u-f.padTime)/(1-2*f.padTime));
        const lift=sin(PI*u)**2;
        // Lead the moving shoulder during swing. As the sole approaches
        // contact the lead decays at walking speed, braking before landing.
        const lead=u*(1-u)*(du>0?path/du:0);
        const reach=f.settle?0:(min(.138,.5*duty*stride)*(1-.45*pivot)+lead*(1-pivot))*ease(speed/.19);
        // Fix the foothold during the descent. In particular, a forepaw
        // leaving at this point must not pull the hind toes forward as
        // toeRoom opens up. A final substep can pass the end of swing.
        if(!f.committed){
          // In a pivot the chest keeps turning while the next paw moves.
          // Plant slightly into that turn, including at zero forward speed.
          const anticipate=dt>0 ? .083*pivot*turn/dt : 0;
          const az=angle(a+max(-.32,min(.32,headingVelocity*reach*.65+anticipate))-f.fromYaw);
          // A corner consumes some of the stride in yaw. Project the lead
          // along the new direction without sweeping across the stance leg.
          const padX=hx+max(-.022,min(.022,lateral*reach)),padZ=hz+ahead*reach;
          const targetYaw=f.fromYaw+az;
          const cc=cos(targetYaw),ss=sin(targetYaw);
          let goalX=x+padX*cc+padZ*ss,goalZ=z-padX*ss+padZ*cc;
          const margin=sidestep(goalX-other.x,goalZ-other.z,c,s,f.side);
          goalX+=margin*c;goalZ-=margin*s;
          // During recovery the forefoot may still be standing on the
          // destination. Avoid it on the current arc, not at the future
          // landing point, until committing to the final foothold.
          f.committed=u>=.83;
          const shorten=f.fore||!f.committed?0:toeRoom(goalX,goalZ,c,s);
          purchase(f,goalX-s*shorten,goalZ-c*shorten,targetYaw,floor);
          f.targetYaw=targetYaw;
        }
        const targetYaw=f.targetYaw,az=targetYaw-f.fromYaw;
        const targetX=f.goalX,targetZ=f.goalZ;
        if(u===1){
          const lastY=f.y;
          support(f,targetX,targetZ,targetYaw,floor);
          if(f.fromY>f.y+.012 && lastY-f.y>drop)
            descend(f,f.y,lastY-drop);
        }else{
          // Limb recovery follows the arc of the swing, while contact
          // darkening tracks the actual gap below the sole. They diverge
          // when the ground jumps by a full kerb height under a raised paw.
          f.recovery=f.height*lift;
          let landing=sole(targetX,targetZ,targetYaw,floor);
          // The shoulder continues to advance while this leg is in the
          // air. Gauge the expected landing up front so a stone entering
          // the final few centimetres cannot kick the leg up at touchdown.
          const horizon=!f.committed&&du>0&&path>0&&!f.settle?
            max(0,(1-u)*path/du-lead)*(1-pivot)/path:0;
          if(horizon>0){
            const next=sole(targetX+horizon*dx,targetZ+horizon*dz,targetYaw,floor);
            landing+=(next-landing)*ease(abs(next-landing)/.024);
          }
          // Start lifting the toes before the edge. A rising landing
          // needs its height early; on descent keep the heel up longer.
          const front=unit((landing-f.fromY+.065)/.13)*2-1;
          // A forepaw rises almost vertically against a riser and
          // reaches out before dropping off it in the reverse direction.
          const airborne=ease((f.recovery-.002)/.009);
          const advance=unit(smooth-.23*front*lift*airborne*(front>0?1-u:u));
          f.x=f.fromX+(targetX-f.fromX)*advance;
          f.z=f.fromZ+(targetZ-f.fromZ)*advance;
          // On bends the moving body frame changes the avoidance
          // vector. Fade it out before contact or it moves the last
          // toe sideways on the frame that snaps to the locked pad.
          const avoid=airborne*sidestep(f.x-other.x,f.z-other.z,c,s,f.side);
          f.x+=avoid*c;
          f.z-=avoid*s;
          if(!f.fore){
            const shorten=airborne*toeRoom(f.x,f.z,c,s);
            f.x-=shorten*s;f.z-=shorten*c;
          }
          f.heading=f.fromYaw+az*advance;
          const level=f.fromY+(landing-f.fromY)*ease(u+(front<0?.02:.19)*front*lift);
          // Reach down a little further with the trailing leg. Clearance is
          // enforced from the leading and trailing probes below.
          if(front<0)f.recovery*=1+front*(f.fore?.21:.32);
          // Probe ahead and behind the toes so a discontinuity is
          // cleared before crossing and the heel descends afterwards.
          const vx=targetX-f.fromX,vz=targetZ-f.fromZ;
          const shore=max(sole(f.x,f.z,f.heading,floor),
            floor(f.x-.048*sin(f.heading),f.z-.048*cos(f.heading))-.014);
          let bridge=max(shore,level);
          const len=hypot(vx,vz);
          if(len>.01){
            for(const side of [-1,1]){
              const t=min(side>0?1-advance:advance,.058/len);
              const at=sole(f.x+side*t*vx,f.z+side*t*vz,f.heading,floor);
              bridge=max(bridge,level+(at-level)*ease(1-t*len/.105));
            }
          }
          // The riser itself already accounts for some of the lift.
          // Ease out the redundant recovery while the pad is over
          // the upper lip. Otherwise the paw drops a second time
          // in a single frame as the last toe clears the corner.
          if(front<0){
            f.recovery*=1-.57*ease(-front)*ease((bridge-level)/.035);
          }
          const nextY=bridge+f.recovery;
          f.y=front<0?max(nextY,f.y-drop):nextY;
          f.lift=f.y-shore;
        }
      }
    }
    // Project movement onto the bisector of this step. Rotation alone
    // bends the spine but has no forward impulse or centripetal lean.
    // Keep the load transfer continuous across a short stop or reversal.
    if(reset)forward=gait.arc=gait.bank=gait.transfer=0;
    else if(dt>0){
      const mid=yaw-turn*.5;
      const velocity=(dx*sin(mid)+dz*cos(mid))/dt;
      const rate=turn/dt,amount=1-Math.exp(-dt*10);
      const change=(velocity-forward)*amount;
      forward+=change;
      const curve=rate/(.52+abs(forward));
      gait.arc+=(Math.tanh(curve*.62)-gait.arc)*amount;
      gait.bank+=(Math.tanh(rate*forward*.94)-gait.bank)*amount;
      gait.transfer+=(Math.tanh(change/(3.5*dt))-gait.transfer)*(1-Math.exp(-dt*15));
    }
    const c=cos(yaw),s=sin(yaw);
    // Transfer load between shoulder and pelvis independently. Never
    // drive the whole skeleton from the single point under the belly:
    // an 89 mm kerb can lie between the fore and hind paws for a full step.
    // Look beyond the reaching toes before a change in level. The
    // head leads the shoulders; the hindquarters clear the lip last.
    const near=floor(p.x+.12*s,p.z+.12*c);
    const rear=floor(p.x-.12*s,p.z-.12*c);
    const probe=min(.61,.31+.18*pace);
    const far=floor(p.x+probe*s,p.z+probe*c);
    const mid=floor(p.x+.5*(probe+.12)*s,p.z+.5*(probe+.12)*c);
    const hazard=ease((max(abs(near-far),abs(near-mid))-.012)/.052)*gait.walking;
    const ledge=ease((abs(near-rear)-.012)/.058)*gait.walking;
    gait.inspect+=(hazard-gait.inspect)*(reset?1:1-Math.exp(-dt*(hazard>gait.inspect?10:5.2)));
    gait.lip+=(ledge-gait.lip)*(reset?1:1-Math.exp(-dt*11));
    function groundUnder(i){
      const a=feet[i],b=feet[i+1],z=a.hipZ;
      const contact=(a.y-a.lift+b.y-b.lift)*.5;
      const ahead=min(.095,pace*.078);
      const x0=p.x+s*(z+ahead),z0=p.z+c*(z+ahead);
      const grade=(floor(x0+.075*s,z0+.075*c)+floor(x0-.075*s,z0-.075*c)
        +floor(x0+.037*c,z0-.037*s)+floor(x0-.037*c,z0+.037*s))*.25;
      return contact*.60+grade*.40;
    }
    const frontY=groundUnder(0),backY=groundUnder(2);
    const targetY=(frontY+backY)*.5;
    // Side slopes compress the uphill limbs first. Keep the shoulder
    // girdle inside a small roll range even with one paw on a stone.
    const crossSlope=(feet[1].y-feet[1].lift-feet[0].y+feet[0].lift
      +feet[3].y-feet[3].lift-feet[2].y+feet[2].lift);
    const camber=.14*Math.tanh(crossSlope/.078);
    gait.camber+=(camber-gait.camber)*(reset?1:1-Math.exp(-dt*10));
    const targetPitch=max(-.235,min(.235,atan2(backY-frontY,.264)*.83));
    const alpha=reset?1:1-Math.exp(-dt*(13+6*gait.trot));
    const limit=min(.024,dt*(.38+.27*gait.trot));
    p.y=reset?targetY:last.y+max(-limit,min(limit,(targetY-last.y)*alpha));
    gait.pitch+=(targetPitch-gait.pitch)*alpha;
    for(const f of feet){
      f.sideShift=1000*((f.x-p.x)*c-(f.z-p.z)*s-f.hipX);
      f.reach=1000*((f.x-p.x)*s+(f.z-p.z)*c-f.hipZ);
      f.rise=1000*(f.y-p.y);
      if(!f.fore)f.clearance=heelRoom(f,c,s,floor);
      f.yaw=angle(f.heading-yaw);
      // Uncurl before pressure builds. Rolling the paw while its toes
      // still touch the path slides the fur even with a locked ankle.
      const roll=ease((f.recovery-.002)/.009);
      f.tip=f.planted?0:(f.fore?1:.6)*roll*sin(PI*f.swing)**2*(.22+.43*cos(PI*f.swing));
    }
    const front=(feet[0].recovery-feet[1].recovery)*24;
    const back=(feet[2].recovery-feet[3].recovery)*24;
    const response=reset?1:1-Math.exp(-dt*19);
    gait.front+=(front-gait.front)*response;
    gait.back+=(back-gait.back)*response;
    // Drive the shoulder blade from actual reach, including turns and
    // shortened steps. The torso settles when the legs straddle the body.
    const foreSpread=feet[1].reach-feet[0].reach;
    const hindSpread=feet[3].reach-feet[2].reach;
    const blade=gait.walking*Math.tanh(foreSpread/116);
    gait.blade+=(blade-gait.blade)*response;
    const pelvis=gait.walking*Math.tanh(hindSpread/130);
    gait.pelvis+=(pelvis-gait.pelvis)*response;
    const spread=unit((abs(foreSpread)+abs(hindSpread))/411);
    // Weight arrives at the shoulders and pelvis at different times.
    // Keep the head stable while the two ends of the back rise in turn.
    const chest=min(compression(feet[0]),compression(feet[1]));
    const hips=min(compression(feet[2]),compression(feet[3]));
    const walk=gait.walking*(1-gait.trot);
    const rock=.72*walk*(chest-hips)/264;
    gait.rock+=(rock-gait.rock)*response;
    const bob=walk*(3.6-.36*(chest+hips))
      +gait.walking*gait.trot*(2.6-12.5*ease(spread));
    gait.bob+=(bob-gait.bob)*response;
    last??={};
    last.x=p.x;last.y=p.y;last.z=p.z;last.yaw=yaw;last.time=now;
    return gait;
  }
  return gait;
}
