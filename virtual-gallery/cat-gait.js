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
      tip:0,swing:0,lift:0,planted:true,heading:0});
  }
  const gait={feet,walking:0,trot:0,phase:0,step,front:0,back:0,bob:0};
  let last=null,stopped=0,pace=0,travel=0;
  function support(f,x,z,yaw,floor){
    f.x=x;f.z=z;f.y=floor(x,z);f.heading=yaw;
    f.planted=true;f.lift=f.swing=0;f.due=false;
  }
  function release(f,height,settle=false){
    f.fromX=f.x;f.fromY=f.y;f.fromZ=f.z;f.fromYaw=f.heading;
    f.planted=false;f.swing=0;f.height=height;f.settle=settle;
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
    if(reset){gait.phase=.832;pace=travel=gait.walking=stopped=0;}
    else if(dt>0){
      pace+=(speed-pace)*(1-Math.exp(-dt*14));
      gait.walking+=(ease(speed/.18)-gait.walking)*(1-Math.exp(-dt*12));
      stopped=speed<.026?stopped+dt:0;
    }
    gait.trot=ease((pace-.62)/.97);
    if(stopped>.22)travel=0;
    travel=min(.22,travel+path);
    const stride=.136+(.258*ease(pace/.48)+.204*gait.trot)*ease(travel/.22);
    const duty=.645-.145*gait.trot;
    const cycles=path/stride;
    const subdivisions=reset?1:max(1,Math.ceil(cycles/.028),Math.ceil(abs(turn)/.07));
    const travelSign=dx*sin(yaw)+dz*cos(yaw);
    const headingVelocity=path>1e-6?turn/path:0;
    const pivot=ease((abs(headingVelocity)-1.2)/4.5);
    const ahead=path>1e-6?travelSign/path:0;
    const lateral=path>1e-6?(dx*cos(yaw)-dz*sin(yaw))/path:0;
    let settling=feet.some(f=>!f.planted);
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
        if(reset){support(f,restX,restZ,a,floor);continue;}
        const error=hypot(restX-f.x,restZ-f.z);
        const offset=(f.side>0?.5:0)+(f.fore?.79-.29*gait.trot:0);
        const previous=(phase0+offset)%1,q=(gait.phase+offset)%1;
        if(f.planted){
          const crossing=previous<duty && q>=duty;
          const trailing=(restX-f.x)*(dx+turn*(restZ-z))+(restZ-f.z)*(dz-turn*(restX-x))>0;
          const sideways=abs((restX-f.x)*c-(restZ-f.z)*s);
          const overreach=(trailing && (error>.135-.013*gait.trot || sideways>.076))||abs(angle(a-f.heading))>.54;
          // After accelerating from rest or pivoting, wait for the opposite
          // leg to land. A missed beat must not lift both shoulders at once.
          if(path>1e-6 && ((crossing && trailing) || overreach || (f.due && trailing))){
            if(!other.planted){f.due=true;continue;}
            f.due=false;
            release(f,(f.fore?.038:.033)*(.62+.38*gait.walking)+.022*gait.trot);
          }else if(!settling && stopped>.09 && (error>.043||abs(angle(a-f.heading))>.29)){
            release(f,.022,true);settling=true;
          }else continue;
        }
        // Keep a lifted leg moving when the visitor stops, but never drag
        // the other supporting paws back to a neutral stance.
        const du=(f.settle ? dt/.17 : max(cycles/(1-duty),dt/.32))*(other.due?2:1+.18*gait.trot+.55*pivot);
        f.swing=min(1,f.swing+du/subdivisions);
        const u=f.swing,smooth=ease(u);
        const lift=sin(PI*u)**2;
        // Lead the moving shoulder during swing. As the sole approaches
        // contact the lead decays at walking speed, braking before landing.
        const lead=u*(1-u)*min(speed*.32,(1-duty)*stride);
        const reach=f.settle?0:(min(.138,.5*duty*stride)*(1-.45*pivot)+lead*(1-pivot))*ease(speed/.19);
        const az=angle(a+max(-.31,min(.31,headingVelocity*reach*.65))-f.fromYaw);
        const padX=hx+lateral*reach,padZ=hz+ahead*reach;
        const targetYaw=f.fromYaw+az;
        const targetX=x+padX*cos(targetYaw)+padZ*sin(targetYaw);
        const targetZ=z-padX*sin(targetYaw)+padZ*cos(targetYaw);
        if(u===1){
          support(f,targetX,targetZ,targetYaw,floor);
        }else{
          f.x=f.fromX+(targetX-f.fromX)*smooth;
          f.z=f.fromZ+(targetZ-f.fromZ)*smooth;
          f.heading=f.fromYaw+az*smooth;
          f.lift=f.height*lift;
          f.y=max(floor(f.x,f.z),f.fromY+(floor(targetX,targetZ)-f.fromY)*smooth)+f.lift;
        }
      }
    }
    const c=cos(yaw),s=sin(yaw);
    for(const f of feet){
      f.sideShift=1000*((f.x-p.x)*c-(f.z-p.z)*s-f.hipX);
      f.reach=1000*((f.x-p.x)*s+(f.z-p.z)*c-f.hipZ);
      f.rise=1000*(f.y-p.y);
      f.yaw=angle(f.heading-yaw);
      f.tip=f.planted?0:(f.fore?1:.6)*sin(PI*f.swing)**2*(.22+.43*cos(PI*f.swing));
    }
    const front=(feet[0].lift-feet[1].lift)*24;
    const back=(feet[2].lift-feet[3].lift)*24;
    const response=reset?1:1-Math.exp(-dt*19);
    gait.front+=(front-gait.front)*response;
    gait.back+=(back-gait.back)*response;
    const beat=2*PI*gait.phase;
    gait.bob+=(gait.walking*((4+5*gait.trot)*sin(2*beat-gait.trot*1.35)-2.8)-gait.bob)*response;
    last??={};
    last.x=p.x;last.z=p.z;last.yaw=yaw;last.time=now;
    return gait;
  }
  return gait;
}
