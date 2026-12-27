import {connectSkin} from "./dino-skin.js?v=studio145";
import {makeBrachiosaurus,browseCanopy} from "./brachiosaurus.js?v=feet188";
import {ridgeBiped} from "./ridge-bipeds.js?v=clear153";
import {armoredHerbivore} from "./armored-herbivores.js?v=walk156";
import {ridge,herd} from "./ridge-habitat.js?v=light138";

const {abs,sin,cos,atan2,hypot,min,max,exp,sqrt,PI}=Math;
const clamp=v=>max(-1,min(1,v));

// Distances are metres along the meadow trail. Cache tangent frames so
// all four feet can sample the turn independently without allocating curves.
function meadowTrail(T,points,span){
  const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true);
  path.arcLengthDivisions=600;
  const length=path.getLength(),n=Math.ceil(length/.095);
  const row=path.getSpacedPoints(n);
  for(let i=0;i<n;i++){
    // A long thorax bridges the curve between hip and shoulder. Taking
    // the tangent at a single point whips its head around at each join.
    const left=row[(i+n-span)%n],right=row[(i+span)%n];
    const dx=right.x-left.x,dz=right.z-left.z,len=hypot(dx,dz);
    row[i].c=dx/len;row[i].s=dz/len;
  }
  function sample(distance,side,out){
    const k=(distance/length-Math.floor(distance/length))*n,i=Math.floor(k);
    const a=row[i%n],b=row[(i+1)%n],t=k-i;
    const dx=a.c+t*(b.c-a.c),dz=a.s+t*(b.s-a.s),len=hypot(dx,dz);
    out.c=dx/len;out.s=dz/len;
    out.x=a.x+(b.x-a.x)*t-side*out.s;
    out.z=a.z+(b.z-a.z)*t+side*out.c;
    return out;
  }
  return {length,sample};
}

// Sample the actual pads and claws, including the space between the toes.
// The shared limb geometry gets two extra morphs per sole, fading out at
// the ankle, plus a rotation pair to keep claw tips planted during turns.
function bindSoles(T,root,pose,stride){
  const pads=new Map(),legs=[];
  root.traverse(o=>{if(o.isMesh&&o.name.includes("leg"))legs.push(o);});
  pose(0,0,{step(x,z,bias){
    const leg=legs.length===1?legs[0]:legs[pads.size];
    const {attributes,morphAttributes}=leg.geometry;
    const p=attributes.position;
    const pitch=new T.BufferAttribute(new Float32Array(p.count*3),3);
    const roll=pitch.clone(),yaw=pitch.clone(),radius=pitch.clone();
    // Two more horizontal components let a foot orient its whole
    // sole on the slope without skewing it as the hips turn.
    const shear=pitch.clone(),span=pitch.clone();
    const curl=morphAttributes.position[leg.userData.toeFlex];
    const low=[],height=stride*.16;
    let rx=.01,rz=.01;
    for(let k=0;k<p.count;k++){
      const y=p.getY(k),X=p.getX(k),Z=p.getZ(k);
      if(y>height*1.3||legs.length===1&&(X*x<0||Z*z<0))continue;
      const dx=X-x,dz=Z-z;
      const blend=1-T.MathUtils.smoothstep(y,.44*height,height*1.3);
      pitch.setY(k,blend*dx);roll.setY(k,blend*dz);
      yaw.setXYZ(k,-dz*blend,0,dx*blend);
      radius.setXYZ(k,dx*blend,0,dz*blend);
      shear.setX(k,dz*blend);
      span.setZ(k,dz*blend);
      if(y>.27*height)continue;
      low.push(curl?{dx,dz,y,cx:curl.getX(k),cy:curl.getY(k),cz:curl.getZ(k)}:{dx,dz,y});
      rx=max(rx,abs(dx));rz=max(rz,abs(dz));
    }
    // Retain every ground-facing vertex. The curled digits are
    // smaller than the old grid cells, which discarded claw tips at
    // the same height as the neighbouring pad on a different slope.
    const support=low;
    const channel=morphAttributes.position.length;
    morphAttributes.position.push(pitch,roll,yaw,radius,shear,span);
    // Three stores one position + normal pair per morph on these rigs.
    if(morphAttributes.normal){
      const zero=new T.BufferAttribute(new Float32Array(p.count*3),3);
      morphAttributes.normal.push(zero,zero,zero,zero,zero,zero);
    }
    pads.set(bias,{name:leg.name,channel,rx,rz,support,x,z});
  }});
  for(const leg of legs)leg.updateMorphTargets();
  return pads;
}

function stepArc(site,distance,length,sweep){
  // A foot travels with the turning shoulder. The fore and hind
  // tracks lie far from the centre of a sauropod's long trunk.
  return site===ridge?1.09*hypot(distance+.052*length*sweep,.12*length*sweep):
    1.15*hypot(distance+.092*length*sweep,.156*length*sweep);
}

export function ridgeHerds(...args){
  const steps=herdStages(...args);
  let part;
  do{part=steps.next();}while(!part.done);
  return part.value;
}
export function* herdStages(T,habitat,materials,surface){
  const {smoothstep:smooth}=T.MathUtils;
  const families=[],land=[],contacts=[];
  for(const [i,site] of [ridge,...herd].entries()){
    const four=["triceratops","ankylosaurus","stegosaurus"].includes(site.id);
    const build=site===ridge?makeBrachiosaurus:four?armoredHerbivore:ridgeBiped;
    const {root,pose:rig}=build(T,materials,site.id);
    const pose=connectSkin(T,root,rig);
    const giant=site===ridge,quadruped=four||giant;
    const soles=bindSoles(T,root,pose,site.stride);
    const path=meadowTrail(T,site.trail,giant?16:four?10:Math.round(site.length*.9));
    const family={site,four,path,animals:[],progress:site.start,pace:site.speed,next:0,arrived:null,index:i,stop:0,alarmAt:-20,alarmUntil:-20};
    families.push(family);
    for(const [j,scale] of [1,...(site.young||[])].entries()){
      const body=j?root.clone(true):root;
      if(j)body.name=site.id+"-companion-"+j;
      body.scale.setScalar(scale);
      habitat.add(body);
      const gap=site===ridge?10:j*site.length*(j===2?.44:.49);
      const lane=!j?0:site===ridge?3:(j===1?1:-1)*min(site.length*.23,1.85);
      const offset=j?gap:0,seed=i*2.37+j*3.71;
      const a={...site,root:body,pose,scale,family,seed,offset,lane,side:lane,
        progress:site.start-offset,delay:j*.57,height:site.height*scale,length:site.length*scale,
        stride:site.stride*scale,stance:giant?.605:four?.65:.58,loc:{},index:j,
        pace:site.speed,motion:{focus:0,alarm:0,phase:(i*.319+j*.493)%1,walk:0,feed:0,look:0,curve:0}};
      const foot={},pads=new Map(),inv=new T.Quaternion(),point=new T.Vector3();
      // Contact centres and both ground tangents are already solved in
      // this frame. Share them with the fern and soil shaders. A moving
      // torso circle cannot represent two independently planted feet.
      if(site.id==="tyrannosaurus")a.tracks=Array.from({length:4},()=>new T.Vector4());
      if(giant)a.pads=Array.from({length:8},()=>new T.Vector4());
      const basis=new T.Matrix4();a.basis=basis;
      a.inverse=inv;
      for(const [bias,sole] of soles){
        pads.set(bias,{sole,weights:body.getObjectByName(sole.name).morphTargetInfluences});
      }
      if(four)a.motion.clearance=v=>{
        point.copy(v).applyMatrix4(basis).multiplyScalar(scale);
        return (a.loc.y+point.y-surface(a.loc.x+point.x,a.loc.z+point.z))/scale;
      };
      // Keep the short swing of the calf on the same clock even when
      // the browser coalesces frames. Intermediate steps only advance the
      // contact anchors, never reskin a body or resample a complete sole.
      if(giant)a.advancePads=()=>{
        for(const [bias,sole] of soles)a.motion.step(sole.x,sole.z,bias,true);
      };
      a.motion.step=(x,z,bias,anchorOnly=false)=>{
        const m=a.motion,p=a.loc,q=(m.phase+bias)%1;
        // Hold one world-space contact per foot. Sampling the path at each
        // frame made feet skid when braking, rounding bends or changing lanes.
        const pad=pads.get(bias);
        // Browsing changes the upper body only. Reuse the contact while
        // its root remains stationary on this fixed patch of ground.
        if(!m.walk&&pad.rest&&p.x===pad.restX&&p.z===pad.restZ
            &&pad.tilt===m.tilt&&pad.bank===m.bank)return pad;
        pad.tilt=m.tilt;pad.bank=m.bank;
        pad.rest=!anchorOnly&&!m.walk;pad.restX=p.x;pad.restZ=p.z;
        const sampleFoot=steps=>{
          path.sample(a.progress+steps*a.stride/a.rate,a.side,foot);
          let dx=x,dz=z;
          if(quadruped){
            // Project the bind stance into the tangent frame at the
            // predicted stop. A metre along a riverbank projects to
            // less than a metre in plan. Horizontal offsets alone pull
            // the legs apart high on the banks and skew a planted foot.
            const u=(giant?2.35:1.11)*scale,v=(giant?.90:.62)*scale;
            const height=(a,b)=>surface(foot.x+foot.c*a-foot.s*b,foot.z+foot.s*a+foot.c*b);
            const l=height(u,-v),r=height(u,v),bl=height(-u,-v),br=height(-u,v);
            const tilt=atan2(l+r-bl-br,4*u),bank=atan2(r+br-l-bl,4*v);
            dx=x*cos(tilt)-z*sin(tilt)*sin(bank);dz=z*cos(bank);
          }
          foot.x+=scale*(foot.c*dx-foot.s*dz);
          foot.z+=scale*(foot.s*dx+foot.c*dz);
        };
        if(pad.x===undefined){
          sampleFoot((a.stance*.5-q+(quadruped?smooth(q,.68,.943):0))*m.walk);
          pad.x=foot.x;pad.z=foot.z;pad.c=p.c;pad.s=p.s;
        }
        const swing=max(0,(q-a.stance)/(1-a.stance));
        // For a broad stance the outside wrist travels much farther
        // than the centre of the chest. Aim once on toe-off. Blending
        // repeatedly towards a moving target makes the foot chase the
        // body and lose more ground on each short juvenile swing.
        if(quadruped){
          if(!swing||!m.walk)pad.lifted=false;
          else if(!pad.lifted){
            const reach=(1-q+a.stance*.48)*a.stride;
            // Estimate the same distance that drives the step clock.
            // A centreline chord alone overshoots around winding banks.
            let land=min(reach/a.rate,a.remaining);
            for(let iter=0;iter<3;iter++){
              path.sample(a.progress+land,a.side,foot);
              const d=hypot(foot.x-p.x,foot.z-p.z);
              const sweep=abs(atan2(foot.s*p.c-foot.c*p.s,foot.c*p.c+foot.s*p.s));
              const projected=stepArc(site,d,a.length,sweep);
              if(abs(reach-projected)<.018||projected<.001)break;
              land=min(a.remaining,land*reach/projected);
            }
            sampleFoot(land*a.rate/a.stride);
            pad.fromX=pad.x;pad.fromZ=pad.z;pad.fromC=pad.c;pad.fromS=pad.s;
            pad.toX=foot.x;pad.toZ=foot.z;pad.toC=foot.c;pad.toS=foot.s;
            pad.lifted=true;
          }
        }
        // Hold even the toes at rest in world space until they have lifted
        // clear. A calf takes many short strides, which clear the ground
        // later than an adult's. Allow for that difference at each end.
        const lift=sin(PI*swing)**2*(1+.29*cos(PI*swing));
        const clearance=(giant?.077:four?.112:site.reach?.087:.118)*site.stride*m.walk*lift;
        const sweep=quadruped?smooth(swing,.116,.878):smooth(swing,.087,.905);
        if(quadruped){
          if(pad.lifted&&clearance*scale>.0085){
            const u=giant?smooth(swing,.127,.851):smooth(swing,.119,.853);
            const dx=pad.fromX+(pad.toX-pad.fromX)*u-pad.x;
            const dz=pad.fromZ+(pad.toZ-pad.fromZ)*u-pad.z;
            const limit=giant?min(m.stepDt*5.46,max(m.stepDt*site.speed*3.49,(m.travel??0)*4.68)):
              min(m.dt*4.92,max(m.dt*site.speed*3.6,(m.travel??0)*5.8));
            const blend=min(1,limit/max(.0001,hypot(dx,dz)));
            pad.x+=dx*blend;pad.z+=dz*blend;
            pad.c+=(pad.fromC+(pad.toC-pad.fromC)*u-pad.c)*blend;
            pad.s+=(pad.fromS+(pad.toS-pad.fromS)*u-pad.s)*blend;
            const norm=hypot(pad.c,pad.s)||1;
            pad.c/=norm;pad.s/=norm;
          }
        }else if(sweep>0&&sweep<1&&clearance*scale>.009){
          // Interpolate the remaining arc instead of restarting it when a
          // companion stops in mid-swing. Limit reach on the outside of a bend.
          sampleFoot((1-q+a.stance*.5)*(.55+.45*m.walk));
          const u=sweep;
          const previous=pad.blend??0;
          const mix=max(0,u-previous)/max(.00001,1-previous);
          const dx=foot.x-pad.x,dz=foot.z-pad.z;
          const travel=hypot(dx,dz);
          const limit=max(m.dt*site.speed*4.24,(m.travel??0)*4.71);
          const rate=min(mix,limit/max(.0001,travel));
          pad.x+=dx*rate;
          pad.z+=dz*rate;
          // Recover the heading under the lifted foot. Once planted, its
          // forward direction stays fixed even as the pelvis rotates.
          pad.c+=mix*(foot.c-pad.c);pad.s+=mix*(foot.s-pad.s);
          const len=hypot(pad.c,pad.s)||1;
          pad.c/=len;pad.s/=len;
          pad.blend=u;
        }else if(!swing)pad.blend=0;
        if(anchorOnly)return;
        const {rx,rz,channel,support}=pad.sole,e=basis.elements;
        // Stance can last dozens of frames. Reuse the five fixed terrain
        // samples while the toes keep the same position and direction.
        // The ankle basis and individual rim contacts still change as the
        // pelvis turns, so they must be solved on every step below.
        if(pad.atX!==pad.x||pad.atZ!==pad.z||pad.atC!==pad.c||pad.atS!==pad.s){
          pad.atX=pad.x;pad.atZ=pad.z;pad.atC=pad.c;pad.atS=pad.s;
          const grade=(x,z)=>(surface(pad.x+x,pad.z+z)-surface(pad.x-x,pad.z-z))*.5;
          const u=rx*scale,v=rz*scale;
          pad.y=surface(pad.x,pad.z);
          pad.along=grade(u*pad.c,u*pad.s)/u;
          pad.across=grade(-v*pad.s,v*pad.c)/v;
        }
        const Y=pad.y;
        // Cap the twist in the ankle on a tight bend.
        let sine=max(-.47,min(.47,pad.s*p.c-pad.c*p.s)),cosine=sqrt(1-sine*sine);
        const arch=sin(PI*sweep)**2*smooth(clearance*scale,.009,.024);
        const flex=1-.79*arch*m.walk;
        let riseAlong,riseAcross,zx=-sine,zz=cosine;
        {
          // Solve the forward axis in world space. On a steep riverbank
          // a yaw-only correction lets the claws slide as the hips pitch.
          // Rotate the ground tangent back into the local ankle frame.
          const h=pad.along,r=pad.across;
          const norm=1/sqrt(1+h*h);
          const localX=(e[0]*pad.c+e[1]*h+e[2]*pad.s)*norm;
          const localZ=(e[8]*pad.c+e[9]*h+e[10]*pad.s)*norm;
          cosine+=flex*(localX-cosine);
          sine+=flex*(localZ-sine);
          riseAlong=(e[4]*pad.c+e[5]*h+e[6]*pad.s)*norm;
          // Keep the foot width constant. Project the transverse
          // ground tangent off the forward one before transforming it.
          const dot=h*r*norm*norm;
          const tx=-pad.s-dot*pad.c,ty=r-dot*h,tz=pad.c-dot*pad.s;
          const across=1/hypot(tx,ty,tz);
          zx+=flex*((e[0]*tx+e[1]*ty+e[2]*tz)*across-zx);
          zz+=flex*((e[8]*tx+e[9]*ty+e[10]*tz)*across-zz);
          riseAcross=(e[4]*tx+e[5]*ty+e[6]*tz)*across;
          pad.weights[channel+4]=zx+sine;
          pad.weights[channel+5]=zz-cosine;
        }
        pad.weights[channel+2]=sine;pad.weights[channel+3]=cosine-1;
        // A broad foot can straddle two terrain triangles. Match the local
        // tangent and solve the remaining vertical clearance at the rim.
        // Toe flex is a local displacement after the ankle morph. Sample
        // the curled, spread or extended claw that the visitor sees.
        const fold=quadruped?0:smooth(q,.596,.719)*(1-smooth(q,.732,.922))*m.walk*
          smooth(clearance*scale,.009,.031);
        const gap=vertex=>{
          const {dx:u,dz:v}=vertex;
          let x=cosine*u+zx*v,z=sine*u+zz*v,y=vertex.y+u*pitch+v*roll;
          if(fold){
            x+=fold*vertex.cx;
            y+=fold*vertex.cy;
            z+=fold*vertex.cz;
          }
          const X=pad.x+(e[0]*x+e[4]*y+e[8]*z)*scale;
          const Z=pad.z+(e[2]*x+e[6]*y+e[10]*z)*scale;
          return surface(X,Z)-Y-(e[1]*x+e[5]*y+e[9]*z)*scale;
        };
        // Heel clears first, then the toes lift just before contact.
        // Include this rotation in the sole solve, so it cannot bury a claw.
        const rock=(four||site===ridge?.21:.13)*arch*sin(PI*(swing-.56))*m.walk;
        const pitch=rock+flex*riseAlong;
        const roll=flex*riseAcross;
        pad.weights[channel]=pitch;pad.weights[channel+1]=roll;
        let rise=-Infinity;
        for(const v of support)rise=max(rise,gap(v));
        point.set(pad.x-p.x,Y+rise-.002*scale-p.y,pad.z-p.z).applyQuaternion(inv).divideScalar(scale);
        const load=smooth(q,0,.075)*(1-smooth(q,a.stance-.12,a.stance));
        // On a bank a lift along the shoulder's local Y drags a toe
        // downhill. Transform world up into the same frame as the sole.
        const height=clearance*(1-.49*fold);
        pad.dx=point.x-x+e[1]*height;
        pad.dy=point.y+e[5]*height;
        pad.dz=point.z-z+e[9]*height;
        pad.load=load*m.walk;
        pad.roll=lift*m.walk*sin(PI*(swing-.5));
        pad.fold=fold;
        const tracks=a.pads||a.tracks;
        if(tracks){
          // Quarter-cycle offsets alternate hind and front pads. Terrain
          // and foliage use the same centre, heading, grade and lift.
          const i=(giant?8:4)*bias;
          tracks[i].set(pad.x,Y,pad.z,height*scale);
          tracks[i+1].set(pad.c,pad.s,pad.along,pad.across);
        }
        return pad;
      };
      a.contact=new T.Vector4();
      body.userData.gait={};
      family.animals.push(a);
    }
    yield;
  }
  // One menu entry per species. The visitor can also pick each individual.
  for(const f of families)land.push(f.animals[0]);
  for(const f of families)land.push(...f.animals.slice(1));
  for(const a of land)contacts.push(a.contact);

  const ahead={},behind={};
  function advance(f,dt,time){
    const {site,path,index}=f;
    if(f.arrived!==null && time>=f.depart){
      f.arrived=null;
      f.next+=path.length*.5;
    }
    if(f.arrived===null){
      const remaining=f.next-f.progress;
      // Trail lengths, the current quarry and the state of the lookout
      // determine the pace rather than one clock for every family.
      const lead=f.animals[0].motion;
      const effort=1+.28*lead.alarm-.32*lead.focus+.082*sin(.23*f.progress+index)+.046*cos(time*.71+index*3);
      // A quadruped slows before a bend so the outside feet can finish
      // their longer arc without snapping or skidding.
      let corner=1;
      if(site===ridge||f.four){
        path.sample(f.progress+.32,0,behind);path.sample(f.progress+(f.four?1.54:2.2),0,ahead);
        const turn=abs(atan2(behind.c*ahead.s-behind.s*ahead.c,behind.c*ahead.c+behind.s*ahead.s));
        corner=1/(1+1.34*turn*turn);
      }
      const wish=min(site.speed*effort*corner,sqrt(2.5*max(0,remaining)));
      f.pace+=max(-1.6*dt,min(dt*1.25,wish-f.pace));
      f.progress+=min(remaining,dt*f.pace);
      if(f.next-f.progress<.0001){
        f.progress=f.next;f.arrived=time;f.pace=0;
        f.stop++;
        f.depart=time+(site.reach?8.4:3.05)+1.18*sin(2.66*f.stop+index*1.38);
        // Lookout duty alternates at the waterhole. A younger member
        // takes over later, after the first one has had a chance to eat.
        f.lookout=(f.stop+index)%f.animals.length;
      }
    }
    for(const a of f.animals){
      const {motion:m,loc:p,root,scale}=a,old=a.progress;
      // Companions fan out, catch up and settle later than the leader.
      if(a.index){
        const target=f.progress-a.offset+site.speed*.39*sin(.36*f.progress+a.seed);
        const gap=max(0,target-a.progress);
        // Ease into motion after watching the leader depart, then close
        // the gap. Lateral wandering advances only with a real footstep.
        const catchUp=f.pace+.86*(gap-site.speed*(.28+.13*a.index));
        // A juvenile on the outside of a sharp bend can travel twice
        // as far as the leader. Budget actual ground metres per step
        // ahead of the corner, instead of making a leg stretch to catch up.
        path.sample(a.progress,a.side,behind);
        path.sample(a.progress+.7,a.side,ahead);
        const laneSpeed=hypot(ahead.x-behind.x,ahead.z-behind.z)/.7;
        const pace=min(1.45,(site===ridge?1.20:f.four?1.14:1.22)/max(.5,laneSpeed));
        const desired=min(site.speed*pace,sqrt(gap*2.6),max(catchUp,gap*1.05));
        a.pace+=max(-dt*1.85,min(dt*(1.16+.19*a.index),desired-a.pace));
        a.progress+=min(gap,dt*a.pace);
        if(f.four||site===ridge){
          // Once a follower reaches its own stopping patch, settle it
          // there. Exponential catch-up alone left a long subpixel drift.
          if(!f.pace&&target-a.progress<(site===ridge?.0006:.009)&&target>=a.progress){
            a.progress=target;a.pace=0;
          }
          a.remaining=f.next-f.progress+max(0,target-a.progress);
        }
        const drift=sin(a.progress*.39+a.seed)*.24+.091*sin(a.progress*.7+a.seed*2);
        a.side=a.lane+drift;
      }else{a.progress=f.progress;a.remaining=f.next-f.progress;}
      const lastX=p.x,lastZ=p.z;
      path.sample(a.progress,a.side,p);
      p.y=surface(p.x,p.z);
      const distance=lastX===undefined?0:hypot(p.x-lastX,p.z-lastZ);
      a.rate=a.progress-old>.00001?max(.38,distance/(a.progress-old)):1;
      m.dt=lastX===undefined?1:dt;
      if(dt>0){
        const speed=distance/dt;
        m.walk=smooth(speed,.014,site.speed*.42);

        // Small companions on the inside of a tight bend take extra
        // steps to follow the turning shoulder even at low path velocity.
        const turnRate=abs(atan2(p.s*a.prevC-p.c*a.prevS,p.c*a.prevC+p.s*a.prevS));
        // Approximate the outside track of the loaded wrist/ankle,
        // including the lateral travel of both ends of the ribcage.
        const arc=f.four||site===ridge?stepArc(site,distance,a.length,turnRate):
          max(distance,.39*distance+.20*a.length*turnRate);
        // Predict a planted toe by distance travelled in one stride,
        // including the turn. A shorter arc on the inside needs less reach.
        if(a.progress-old>.00001)a.rate=max(.38,arc/(a.progress-old));
        m.travel=arc;
        if(f.four||site===ridge){
          // Start at a real footfall after browsing. Continuing from a
          // frozen mid-swing phase made a resting leg jump on departure.
          if(!m.walk)m.stopped=true;
          else if(m.stopped){
            m.phase=(Math.round((m.phase-a.stance)*4)*.25+a.stance+1)%1;
            m.stopped=false;
          }
        }
        m.phase=(m.phase+arc/a.stride)%1;
      }else if(lastX===undefined)m.walk=1;
      a.prevC=p.c;a.prevS=p.s;
      path.sample(a.progress+a.length*.21,0,ahead);
      path.sample(a.progress-a.length*.21,0,behind);
      m.curve=clamp(1.36*atan2(behind.c*ahead.s-behind.s*ahead.c,behind.c*ahead.c+behind.s*ahead.s));
      const slope=(c,s,r)=>Math.atan((surface(p.x+c*r,p.z+s*r)-surface(p.x-c*r,p.z-s*r))/(2*r));
      let tilt=slope(p.c,p.s,a.length*.14),bank=slope(-p.s,p.c,a.length*.085);
      if(site===ridge||m.clearance){
        // A broad animal bridges creases. Average both tracks of the
        // trail instead of pitching down as the centre crosses a bank.
        const half=(site===ridge?2.35:1.11)*scale,width=(site===ridge?.9:.57)*scale;
        const ground=(u,v)=>surface(p.x+p.c*u-p.s*v,p.z+p.s*u+p.c*v);
        const left=ground(half,-width),right=ground(half,width);
        const backL=ground(-half,-width),backR=ground(-half,width);
        p.y=.25*(left+right+backL+backR);
        tilt=Math.atan((left+right-backL-backR)/(4*half));
        bank=Math.atan((right+backR-left-backL)/(4*width));
        // Shoulders respond to a change in grade with some inertia.
        const settle=1-exp(-m.dt*10*sqrt(9/a.length));
        m.tilt??=tilt;m.bank??=bank;
        m.tilt=abs(tilt-m.tilt)<.0001?tilt:m.tilt+(tilt-m.tilt)*settle;
        m.bank=abs(bank-m.bank)<.0001?bank:m.bank+(bank-m.bank)*settle;
        tilt=m.tilt;bank=m.bank;
      }
      a.turn=-atan2(p.s,p.c);
      root.position.set(p.x-ridge.x,p.y-ridge.y,p.z-ridge.z);
      root.rotation.set(-bank,a.turn,tilt,"YZX");
      a.basis.makeRotationFromQuaternion(root.quaternion);
      a.inverse.copy(root.quaternion).invert();
      a.contact.set(p.x,p.z,p.c/a.length,p.s/a.length);
    }
  }
  // Carnivores scent and follow a visible neighbour. A closer encounter
  // interrupts feeding in the other family. A refractory period lets
  // the herd settle even if the hunter stays nearby on its own trail.
  function notice(time){
    for(const hunter of land){
      if(hunter.reach)continue;
      const p=hunter.loc;
      let target,score=0;
      for(const prey of land){
        if(!prey.reach)continue;
        const dx=prey.loc.x-p.x,dz=prey.loc.z-p.z,d=hypot(dx,dz);
        const forward=(p.c*dx+p.s*dz)/max(.1,d);
        const range=8+.48*hunter.length+.23*prey.length;
        if(d>range*1.55||forward<-.18)continue;
        const interest=smooth(forward,-.18,.61)*(1-smooth(d,range*.65,range*1.55));
        const f=prey.family;
        if(interest>.47&&time>f.alarmUntil+10){
          f.source=hunter;f.alarmAt=time;f.alarmUntil=time+2.45+.84*interest;
        }
        const weighted=interest*(prey===hunter.quarry?1.31:1);
        if(weighted>score){target=prey;score=weighted;}
      }
      hunter.quarry=target;
      hunter.motion.focus+=(min(1,score)-hunter.motion.focus)*(1-exp(-2.2*hunter.motion.dt));
    }
  }
  function behave(a,time){
    const {family:f,motion:m,loc:p}=a;
    const rest=f.arrived===null?0:time-f.arrived-a.delay;
    const since=time-(a.called??-20);
    const alert=smooth(since,0,.45)*(1-smooth(since,1,2.6));
    const kin=f.animals;
    let partner=kin[a.index?0:1+Math.floor((time+a.seed)/5.63)%max(1,kin.length-1)];
    const lag=.17*a.index+.13*(1+sin(a.seed));
    m.alarm=smooth(time-f.alarmAt-lag,0,.54)*(1-smooth(time-f.alarmUntil-lag,-.9,.36));
    let answer=0;
    for(const b of kin){
      if(b===a)continue;
      const t=time-(b.called??-20)-.25-.14*a.index;
      const notice=smooth(t,0,.52)*(1-smooth(t,1.2,2.45));
      if(notice>answer){answer=notice;partner=b;}
    }
    // Look to a companion between bites. A call propagates across the
    // family with a short delay and interrupts feeding, even in the rear.
    let attention=answer,gaze=0;
    if(partner){
      const dx=partner.loc.x-p.x,dz=partner.loc.z-p.z;
      const side=(dz*p.c-dx*p.s)/max(.1,hypot(dx,dz));
      const check=smooth(sin(.78*time+f.index*.97-a.delay),.13,.88);
      attention=max(attention,check);
      gaze=attention*clamp(side*2.4);
    }
    const other=a.quarry||f.source;
    if(other){
      const dx=other.loc.x-p.x,dz=other.loc.z-p.z;
      const side=(dz*p.c-dx*p.s)/max(.1,hypot(dx,dz));
      gaze+=(clamp(side*2.12)-gaze)*max(m.focus,m.alarm)*(1-answer);
    }
    m.look+=(gaze-m.look)*(1-exp(-(3.1+m.alarm*3)*m.dt));
    // Eyes lead the neck, the tail and the chest respond with different
    // time constants. Use a deterministic clock for reduced-motion mode.
    const t=time+a.seed,beat=2*PI*m.phase;
    const blink=(t+.21*sin(.9*t)+.46*sin(.36*t))%(3.91+.71*sin(a.seed));
    m.blink=smooth(blink,0,.078)*(1-smooth(blink,.099,.227));
    const size=sqrt(10/a.length);
    const air=t*size*(1.06+.11*cos(a.seed))+.39*sin(.56*t);
    m.breath=sin(air)-.24*sin(2*air+.4);
    m.weight=m.walk*(sin(beat-.22)+.23*sin(3*beat-.66));
    m.impact=m.walk*max(0,cos(beat*2-.67))**4;
    m.survey=(1-alert)*(.54*sin(.42*t+.91*sin(1.16*t))+.31*sin(.76*t+.31));
    const giant=a.id==="brachiosaurus";
    if(giant&&!a.index&&kin.length>1){
      const calf=kin[1].loc;
      const x=calf.x-p.x,z=calf.z-p.z;
      const side=p.c*z-p.s*x,behind=-p.c*x-p.s*z;
      m.tailSpace=smooth(side,-6.8,-.96)*(1-smooth(behind,14.,17.));
    }
    if(giant||m.clearance){
      // Each fore and hind pair carries weight only while its pads are
      // planted. The two rigs start on opposite hind legs. Anticipate the
      // next support, then let the thorax settle behind the transfer.
      let lateral=0,landing=0,rock=0;
      for(let i=0;i<4;i++){
        const q=(m.phase+.25*i)%1;
        const side=i%2===1?(i===3?1:-1):(i===0?1:-1)*(giant?-1:1);
        const load=smooth(q,0,.18)*(1-smooth(q,a.stance-.2,a.stance));
        lateral+=side*load;
        const strike=smooth(q,0,.057)*(1-smooth(q,.057,.226));
        landing+=strike;
        rock+=i%2?strike:-strike;
      }
      const wish=clamp(lateral*.88)*m.walk;
      m.support??=wish;
      m.support+=(wish-m.support)*(1-exp(-m.dt*8*size));
      m.weight=m.support;
      m.impact=landing*m.walk;
      if(giant||a.id==="ankylosaurus"){
        // A front foot plants before the opposite hind foot. The long
        // trunk pitches as weight passes from one support to the next.
        m.rock??=0;
        m.rock+=(rock*m.walk-m.rock)*(1-exp(-m.dt*7*size));
      }
    }
    const cadence=t*(3.21+.62*sin(a.seed))+.62*sin(.79*t);
    const nibble=.5+.5*cos(cadence);
    const up=f.depart-time;
    let wish=0;
    if(f.arrived!==null){
      if(a.reach){
        const lookout=a.index===f.lookout;
        const duty=giant?2.8:2.1;
        const reach=giant?1.78:.87;
        const lower=smooth(rest-(lookout?duty:0),0,reach);
        const lift=smooth(up-(lookout?0:duty),0,reach);
        // Crop a mouthful and briefly lift the muzzle to chew.
        const chew=smooth(sin(1.59*t+.81*sin(a.seed)),.29,1);
        wish=giant?lower*lift*(.993-.047*nibble-.013*chew)
          :lower*lift*(.998-.049*nibble-.23*chew)*(1-.19*attention);
      }else{
        const sniff=smooth(rest,0,.74)*smooth(up,0,.78);
        wish=(.18+.13*nibble)*sniff*(1-m.focus);
      }
    }
    m.chew=nibble;
    wish*=1-max(alert,answer,m.alarm);
    // Feather the acceleration and slow down before reaching the leaf.
    // The head can turn to an alarm before the heavy neck has lifted.
    if(giant){
      m.reachRate??=0;
      const error=wish-m.feed;
      const rate=clamp(6.2*error)*.64;
      m.reachRate+=max(-1.76*m.dt,min(1.76*m.dt,rate-m.reachRate));
      m.feed=min(1,max(0,m.feed+(abs(error)<.08?error*(1-exp(-6.2*m.dt)):m.reachRate*m.dt)));
    }else{
      const limit=m.dt*1.55;
      m.feed+=max(-limit,min(limit,(wish-m.feed)*(1-exp(-8*m.dt))));
    }
    a.pose(time+a.seed,max(alert,.69*answer),m,a.root);
    Object.assign(a.root.userData.gait,{walk:m.walk,feed:m.feed,look:m.look,answer,alarm:m.alarm,focus:m.focus,phase:m.phase});
  }
  const browse=browseCanopy(T,habitat,materials,ridge,surface,families[0].animals);
  function update(dt,time){
    for(const f of families){
      if(f.site!==ridge){advance(f,dt,time);continue;}
      const steps=Math.max(1,Math.ceil(dt*30)),part=dt/steps;
      for(let i=steps-1;i>=0;i--){
        advance(f,part,time-i*part);
        for(const a of f.animals){
          a.motion.stepDt=part;
          if(i)a.advancePads();
          else if(steps>1)a.motion.dt=dt;
        }
      }
    }
    notice(time);
    for(const a of land)behave(a,time);
    browse(dt);
  }
  update(0,0);
  return {land,contacts,update};
}
