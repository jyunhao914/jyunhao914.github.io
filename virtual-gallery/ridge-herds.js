import {makeBrachiosaurus} from "./brachiosaurus.js?v=blend135";
import {ridgeBiped} from "./ridge-bipeds.js?v=blend135";
import {armoredHerbivore} from "./armored-herbivores.js?v=blend135";
import {ridge,herd} from "./ridge-habitat.js?v=herds133";

const {abs,sin,cos,atan2,hypot,min,max,exp,sqrt,PI}=Math;
const clamp=v=>max(-1,min(1,v));

// Distances are metres along the meadow trail. Cache tangent frames so
// all four feet can sample the turn independently without allocating curves.
function meadowTrail(T,points){
  const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true);
  path.arcLengthDivisions=600;
  const length=path.getLength(),n=Math.ceil(length/.095);
  const row=path.getSpacedPoints(n);
  for(let i=0;i<n;i++){
    const left=row[(i+n-1)%n],right=row[i+1];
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

export function ridgeHerds(T,habitat,materials,surface){
  const {smoothstep:smooth}=T.MathUtils;
  const families=[],land=[],contacts=[];
  for(const [i,site] of [ridge,...herd].entries()){
    const four=["triceratops","ankylosaurus","stegosaurus"].includes(site.id);
    const build=site===ridge?makeBrachiosaurus:four?armoredHerbivore:ridgeBiped;
    const {root,pose}=build(T,materials,site.id);
    const path=meadowTrail(T,site.trail);
    const family={site,path,animals:[],progress:site.start,pace:site.speed,next:0,arrived:null,index:i};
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
        stride:site.stride*scale,stance:four||site===ridge?.65:.58,loc:{},index:j,
        motion:{phase:(i*.319+j*.493)%1,walk:0,feed:0,look:0,curve:0}};
      const foot={},inv=new T.Quaternion(),point=new T.Vector3();
      a.inverse=inv;
      a.motion.step=(x,z,bias)=>{
        const m=a.motion,p=a.loc,q=(m.phase+bias)%1;
        const swing=max(0,(q-a.stance)/(1-a.stance));
        const advance=(a.stance*.5-q+smooth(swing,0,1))*a.stride*m.walk;
        path.sample(a.progress+advance/a.rate,a.side,foot);
        const X=foot.x+scale*(foot.c*x-foot.s*z),Z=foot.z+scale*(foot.s*x+foot.c*z);
        point.set(X-p.x,surface(X,Z)-p.y,Z-p.z).applyQuaternion(inv).divideScalar(scale);
        return {dx:point.x-x,dz:point.z-z,dy:point.y+.105*site.stride*m.walk*sin(PI*swing)**2};
      };
      a.contact=new T.Vector4();
      body.userData.gait={};
      family.animals.push(a);
    }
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
      const wish=min(site.speed*(1+.13*sin(.64*time+index)),sqrt(2.5*max(0,remaining)));
      f.pace+=max(-1.6*dt,min(dt*1.25,wish-f.pace));
      f.progress+=min(remaining,dt*f.pace);
      if(f.next-f.progress<.0001){
        f.progress=f.next;f.arrived=time;f.pace=0;
        f.depart=time+(site.reach?6.8:3.9)+.9*sin(time+index);
      }
    }
    for(const a of f.animals){
      const {motion:m,loc:p,root,scale}=a,old=a.progress;
      // Companions fan out, catch up and settle later than the leader.
      if(a.index){
        const following=f.progress-a.offset+site.speed*.4*sin(.37*(f.arrived??time)+a.seed);
        a.progress+=max(0,following-a.progress)*(1-exp(-2.1*dt));
        const drift=sin(a.progress*.39+a.seed)*.24;
        a.side=a.lane+drift;
      }else a.progress=f.progress;
      const lastX=p.x,lastZ=p.z;
      path.sample(a.progress,a.side,p);
      p.y=surface(p.x,p.z);
      const distance=lastX===undefined?0:hypot(p.x-lastX,p.z-lastZ);
      a.rate=a.progress-old>.00001?max(.38,distance/(a.progress-old)):1;
      if(dt>0){
        const speed=distance/dt;
        m.walk=smooth(speed,.02,site.speed*.57);
        m.phase=(m.phase+distance/a.stride)%1;
      }else if(lastX===undefined)m.walk=1;
      path.sample(a.progress+a.length*.21,0,ahead);
      path.sample(a.progress-a.length*.21,0,behind);
      m.curve=clamp(1.36*atan2(behind.c*ahead.s-behind.s*ahead.c,behind.c*ahead.c+behind.s*ahead.s));
      const slope=(c,s,r)=>Math.atan((surface(p.x+c*r,p.z+s*r)-surface(p.x-c*r,p.z-s*r))/(2*r));
      const tilt=slope(p.c,p.s,a.length*.14),bank=slope(-p.s,p.c,a.length*.085);
      a.turn=-atan2(p.s,p.c);
      root.position.set(p.x-ridge.x,p.y-ridge.y,p.z-ridge.z);
      root.rotation.set(-bank,a.turn,tilt,"YZX");
      a.inverse.copy(root.quaternion).invert();
      a.contact.set(p.x,p.z,p.c/a.length,p.s/a.length);
    }
  }
  function behave(a,time){
    const {family:f,motion:m,loc:p}=a;
    const rest=f.arrived===null?0:time-f.arrived-a.delay;
    const since=time-(a.called??-20);
    const alert=smooth(since,0,.45)*(1-smooth(since,1,2.6));
    const kin=f.animals;
    let partner=kin[a.index?0:1+Math.floor(time/7)%max(1,kin.length-1)];
    let answer=0;
    for(const b of kin){
      if(b===a)continue;
      const t=time-(b.called??-20)-.25-.14*a.index;
      const notice=smooth(t,0,.52)*(1-smooth(t,1.2,2.45));
      if(notice>answer){answer=notice;partner=b;}
    }
    // Look to a companion between bites. A call propagates across the
    // family with a short delay and interrupts feeding, even in the rear.
    let attention=answer;
    if(partner){
      const dx=partner.loc.x-p.x,dz=partner.loc.z-p.z;
      const side=(dz*p.c-dx*p.s)/max(.1,hypot(dx,dz));
      const check=smooth(sin(.78*time+f.index*.97-a.delay),.13,.88);
      attention=max(attention,check);
      m.look=attention*clamp(side*2.4);
    }
    const bite=.92+.08*sin(3.23*time+a.seed);
    const stretch=a.id==="brachiosaurus"?1.95:1.05;
    const browse=f.arrived===null?0:smooth(rest,0,stretch)*smooth(f.depart-time,0,stretch);
    m.feed=browse*bite*(1-max(alert,answer,.48*attention));
    a.pose(time+a.seed,max(alert,.69*answer),m,a.root);
    Object.assign(a.root.userData.gait,{walk:m.walk,feed:m.feed,look:m.look,answer,phase:m.phase});
  }
  function update(dt,time){
    for(const f of families)advance(f,dt,time);
    for(const a of land)behave(a,time);
  }
  update(0,0);
  return {land,contacts,update};
}
