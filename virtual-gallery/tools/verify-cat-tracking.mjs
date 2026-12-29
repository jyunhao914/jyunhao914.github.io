// Track both cats through their actual path turns and a visitor walking in
// a circle. A planted paw alone cannot detect a torso sliding sideways.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1280,height:740}});
  await page.route(base+"cat-route",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"cat-route");
  const rows=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenWildlife}=await import(base+"garden-wildlife.js?v=estate174");
    const {max,min,sin,cos,atan2,hypot,abs,PI}=Math;
    const lawn=performance.getEntriesByType("resource").find(entry=>entry.name.startsWith(base+"living-lawn.js"));
    const {pressureField}=await import(lawn.name);
    const rows=[];
    for(const fps of [15,30,60]){
      const scene=new T.Group(),eye=new T.Vector3(3,1.6,-5);
      const textures=[],field=pressureField(T,scene,textures),tex=textures[0].image;
      const cell=value=>Math.floor(value*tex.width/16)&(tex.width-1);
      const lawnAt=()=>-.001;
      const cats=gardenWildlife(T,scene,{materials:[],textures:[],lawnAt,night:{value:0},ambient:{value:1},
        pathCenter:z=>.28-2.65*T.MathUtils.smoothstep(z,1,14),perch:new T.Vector3(48,4,9),pawFloor:()=>-.001});
      const [ginger,silver]=["ginger","silver"].map(coat=>{
        const root=scene.getObjectByName("garden-tabby-"+coat);
        const paws=[];
        root.traverse(mesh=>{
          if(mesh.name.endsWith(" paw"))paws.push({mesh,last:new T.Vector3(),down:false});
        });
        return {root,paws,drift:0,walking:0,tripod:0,last:root.position.clone(),yaw:root.rotation.y,turn:0,peak:0,worst:0,
          feet:root.getObjectByName("paw-contact").material.uniforms.feet.value};
      });
      const seconds=47;
      let prints=0,slips=0;
      const pad=new T.Vector3();
      for(let i=0;i<=seconds*fps;i++){
        cats.frame(eye,i*1000/fps,false,0,false);
        for(const c of [ginger,silver]){
          const p=c.root.position,a=c.root.rotation.y;
          const dx=p.x-c.last.x,dz=p.z-c.last.z,speed=hypot(dx,dz)*fps,yaw=.5*(a+c.yaw);
          c.turn+=abs(a-c.yaw);
          c.peak=max(c.peak,speed);
          if(speed>.24)c.worst=max(c.worst,abs(atan2(dx*cos(yaw)-dz*sin(yaw),dx*sin(yaw)+dz*cos(yaw))));
          // Include the final braking frames at a distance, when
          // idle animations run at a reduced frequency. Track the
          // deformed toes independently of the contact shadow.
          c.root.updateWorldMatrix(true,true);
          let support=0;
          for(const [k,toe] of c.paws.entries()){
            const pos=toe.mesh.geometry.attributes.position;
            pad.fromBufferAttribute(pos,pos.count-5).applyMatrix4(toe.mesh.matrixWorld);
            const down=c.feet[k].y<.0015;
            if(down)support++;
            if(down&&toe.down)c.drift=max(c.drift,1000*hypot(pad.x-toe.last.x,pad.z-toe.last.z));
            toe.last.copy(pad);toe.down=down;
          }
          if(speed>=.27){c.walking++;if(support===3)c.tripod++;}
          c.last.copy(p);c.yaw=a;
        }
      }
      const result={fps,turn:[ginger.turn,silver.turn],peak:max(ginger.peak,silver.peak),
        driftMM:max(ginger.drift,silver.drift),tripod:[ginger,silver].map(c=>c.tripod/c.walking),
        degrees:max(ginger.worst,silver.worst)*180/PI};
      let side=0,travel=0,slowest=3,near=30,far=0,miss=0;
      const p=ginger.root.position,centre=p.clone(),state=ginger.root.userData.companion;
      // Same radius and angular speed through several complete bends.
      for(let i=1;i<=16*fps;i++){
        const t=i/fps;
        eye.set(centre.x+1.7*cos(t),1.6,centre.z+1.7*sin(t));
        field.frame(eye.x,eye.z,seconds*1000+i*1000/fps,false,true);
        cats.frame(eye,seconds*1000+i*1000/fps,false,PI-t,true);
        ginger.root.updateWorldMatrix(true,false);
        for(const foot of ginger.feet){
          if(foot.y>0)continue;
          pad.copy(foot).applyMatrix4(ginger.root.matrixWorld);
          const pixel=cell(pad.x)+cell(pad.z)*tex.width;
          if(tex.data[2*pixel+1]<205)slips++;
          prints++;
        }
        const a=ginger.root.rotation.y,dx=p.x-ginger.last.x,dz=p.z-ginger.last.z;
        if(i>=4*fps){
          const yaw=.5*(a+ginger.yaw),d=hypot(dx,dz);
          side+=abs(dx*cos(yaw)-dz*sin(yaw));travel+=d;
          slowest=min(slowest,d*fps);near=min(near,state.range);far=max(far,state.range);
          if(!ginger.feet.some(f=>f.y===0))miss++;
        }
        ginger.last.copy(p);ginger.yaw=a;
      }
      let shuffle=0,back=false;
      for(let i=1;i<=14*fps;i++){
        cats.frame(eye,(seconds+16)*1000+i*1000/fps,false,PI-16,i<=6*fps);
        if(i>4*fps&&i<=6*fps&&(state.mode!=="cuddle"||ginger.feet.some(f=>f.y>0)))shuffle++;
        if(i>6*fps&&state.mode==="patrol")back=true;
      }
      rows.push({...result,prints,slips,travel,side:side/travel,slowest,near,far,miss,shuffle,back});
    }
    return rows;
  },base);
  console.log(engine,rows);
  for(const r of rows){
    assert(r.prints>=32*r.fps && r.slips===0,"grass pressure missed a planted pad");
    assert(r.driftMM<.03&&r.tripod.every(n=>n>.5),"Pads slipped or walk lost its four-beat rhythm");
    assert(r.turn.every(n=>n>3.5)&&r.peak<.59&&r.degrees<9,"patrol speed or tangent drift on short arcs");
    assert(r.travel>13&&r.slowest>.8&&r.side<.025&&r.near>.32&&r.far<1.1,"braking, weaving or losing visitor");
    assert(!r.miss&&!r.shuffle&&r.back,"loss of ground support, unsettled stance or failure to return");
  }
}finally{await browser.close()}
