// Approach each cat, walk slowly, then stand still. Inspect the moving
// mesh, including mid-swing, where planted-foot tests cannot see a cross.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"greeting-test",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"greeting-test");
  const results=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenWildlife}=await import(base+"garden-wildlife.js");
    const out=[];
    for(const coat of ["ginger","silver"])for(const fps of [15,30,60]){
      const root=new T.Group(),silver=coat==="silver";
      const eye=silver?new T.Vector3(17,1.3,-19):new T.Vector3(7.5,1.6,20.3);
      const animals=gardenWildlife(T,root,{materials:[],textures:[],night:{value:0},ambient:{value:1},
        pathCenter:z=>.28-2.65*T.MathUtils.smoothstep(z,1,14),perch:new T.Vector3(32,6,5),pawFloor:()=>-.001});
      const cat=root.getObjectByName("garden-tabby-"+coat);
      const state=cat.userData.companion;
      const feet=cat.getObjectByName("paw-contact").material.uniforms.feet.value;
      const mask=cat.getObjectByName("tabby mask"),back=cat.getObjectByName("coat");
      const limbs=[],vertex=new T.Vector3(),nose=new T.Vector3();
      cat.traverse(mesh=>{
        if(mesh.name.endsWith(" paw"))limbs.push({mesh,elbow:new T.Vector3(),toe:new T.Vector3(),prev:new T.Vector3()});
      });
      const lead=Math.round(280*fps/30);
      for(let i=0;i<lead;i++)animals.frame(eye,i*1000/fps,false);
      let elbow=1,across=1,nearest=1,arch=0,stopped=0,drift=0,missing=0,late=0;
      for(let i=0;i<=12*fps;i++){
        const t=i/fps;
        if(silver){
          const k=T.MathUtils.clamp((t-3)/2.5,0,1);
          eye.set(17.85+.13*k,1.5,t<2.2?-19:-25.35+1.64*k);
        }else if(t>3.47){
          const k=Math.min(1,(t-3.47)/2.84);
          eye.set(-1.32+.14*k,1.57,12.96+2.56*(k-.14*k**6));
        }
        animals.frame(eye,(lead+i)*1000/fps,false,silver||t>3.47?Math.PI:0);
        cat.updateWorldMatrix(true,true);
        if(state.mode==="cuddle"){
          mask.localToWorld(nose.set(0,-18,78));
          nearest=Math.min(nearest,Math.hypot(eye.x-nose.x,eye.z-nose.z));
          arch=Math.max(arch,back.morphTargetInfluences[9]??0);
        }
        let down=0;
        for(const [id,limb] of limbs.entries()){
          const {mesh,elbow,toe,prev}=limb;
          const attr=mesh.geometry.attributes.position;
          // Midpoints of opposite vertices on the twelfth leg ring.
          elbow.fromBufferAttribute(attr,12*19).lerp(vertex.fromBufferAttribute(attr,12*19+9),.5)
            .applyMatrix4(mesh.matrixWorld);
          toe.fromBufferAttribute(attr,attr.count-5).applyMatrix4(mesh.matrixWorld);
          const support=feet[id].y===0;
          if(support)down|=1<<id;
          if(limb.planted&&support)drift=Math.max(drift,prev.distanceTo(toe));
          prev.copy(toe);limb.planted=support;
        }
        if(!(down&3)||!(down&12))missing++;
        if(t>9){
          stopped++;
          if(down!==15||state.speed>.001||state.mode!=="cuddle")late++;
        }
        elbow=Math.min(elbow,limbs[0].elbow.distanceTo(limbs[1].elbow));
        for(const a of [0,2]){
          const u=limbs[a].toe,v=limbs[a+1].toe;
          across=Math.min(across,Math.hypot(u.x-v.x,u.z-v.z));
        }
      }
      out.push({coat,fps,elbow,across,nearest,arch,drift,stopped,missing,late});
    }
    return out;
  },base);
  console.log(JSON.stringify({engine,results}));
  for(const r of results){
    assert(r.elbow>.045&&r.across>.04,"Forelegs or opposite paws crossed");
    assert(r.nearest>.035&&r.nearest<.14&&r.arch>.75,"Missed the visitor or failed to arch");
    assert(!r.missing&&r.drift<1e-6,"Lost support or slid a planted paw");
    assert(!r.late&&r.stopped===3*r.fps,"Continued stepping after settling");
  }
}finally{await browser.close();}
