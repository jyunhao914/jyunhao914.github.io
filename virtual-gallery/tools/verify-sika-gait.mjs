// Use the actual lawn, travel limits and Blender surface pack. Cross the
// herd, double back through their route and withdraw to trigger grazing.
// Track vertices on both halves of each hoof until 6 mm above the ground.
import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
const [base,engine='chromium']=process.argv.slice(2);
const mobile=engine==='webkit';
const browser=mobile?await webkit.launch():await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1140,height:760}});
 page.setDefaultTimeout(45000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader Error'))errors.push(m.text());});
 await page.route('**/museum-grounds.js*',async route=>{
   const response=await route.fetch();
   const body=(await response.text()).replace('deer(position,now,reduced,frustum);',
      'window.sikaTest={T,root,deer,pawFloor,herd:root.getObjectByName("garden-deer").children};');
   await route.fulfill({response,body});
 });
 await page.goto(base+"?modules=source&v=water155&entry=grounds",{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.sikaTest?.herd.every(a=>a.getObjectByName("sika-head").userData.blenderSurface));
 const stats=await page.evaluate(()=>{
 const {T,root,deer,pawFloor,herd}=window.sikaTest;
 const eye=new T.Vector3(),p=new T.Vector3(),tip=new T.Vector3();
 const axis=new T.Vector3(),offset=new T.Vector3();
 const data=herd.map(a=>{
   const leg=a.getObjectByName("sika-legs").geometry.attributes.position;
   const head=a.getObjectByName("sika-head"),muzzle=[];
   const xyz=head.geometry.attributes.position;
   for(let i=0;i<xyz.count;i+=3)if(xyz.getX(i)>.18&&xyz.getY(i)<-.038)muzzle.push(i);
   let start=0;
   const feet=[17,17,18,18].map((n,k)=>{
     const i=start;
     start+=n*14+162;
     const verts=[];
     for(let side of [0,81])for(let j=30;j<=50;j+=2)
       verts.push({index:i+n*14+side+j,prior:p.clone(),h:Infinity});
     return {verts,knee:i+(n===17?8:9)*14,ankle:i+(n===17?13:15)*14,center:p.clone()};
   });
   const metrics={minSupport:4,slip:0,drifts:0,touches:0,sink:0,muzzle:1,eat:0,
     cannon:0,bow:0,cross:1,travel:0,steps:0,rapid:0};
   return {a,leg,head,muzzle,feet,metrics};
 });
 let now=0;
 for(let frame=0;frame<1188;frame++){
   const t=now*.001;
   eye.set(37,1.35,root.position.z-7.48);
   if(t>8&&t<=23)eye.set(38+3.1*Math.sin(.94*t),1.42,root.position.z-14+2.7*Math.cos(.78*t));
   if(t>23&&t<=32)eye.set(37+.8*(t-23),1.35,root.position.z-15);
   if(t>35)eye.set(39,1.45,root.position.z-5.8);
   deer(eye,now,false);
   root.updateMatrixWorld(true);
   for(const {a,leg,head,muzzle,feet,metrics:m} of data){
     let support=0;
     for(const f of feet){
       let low=1;
       for(const v of f.verts){
          p.fromBufferAttribute(leg,v.index).applyMatrix4(a.matrixWorld);
          const gap=p.y-pawFloor(p.x,p.z-root.position.z);
          low=Math.min(low,gap);
          if(v.h<Infinity)m.travel=Math.max(m.travel,p.distanceTo(v.prior));
          if(Math.max(gap,v.h)<.006){
             const slip=Math.hypot(p.x-v.prior.x,p.z-v.prior.z);
             if(slip>.002)m.drifts++;
             m.slip=Math.max(slip,m.slip);m.touches++;
          }
          v.h=gap;v.prior.copy(p);
       }
       if(low<.004)support++;
       if(low>.012&&!f.swing){f.swing=1;m.steps++;}
       else if(low<.004&&f.swing){if(f.swing<4)m.rapid++;f.swing=0;}
       else if(f.swing)f.swing++;
       m.sink=Math.max(m.sink,-low);
       const ring=(at,k)=>at.fromBufferAttribute(leg,k).add(tip.fromBufferAttribute(leg,k+7)).multiplyScalar(.5);
       ring(p,f.knee);ring(f.center,f.ankle);
       const length=p.distanceTo(f.center);
       f.ref??=length;
       m.cannon=Math.max(m.cannon,Math.abs(length-f.ref));
       // The endpoints alone cannot detect a rubbery S-shaped cannon.
       // Check the centre of every intermediate ring in the moving rig.
       axis.subVectors(p,f.center).normalize();
       for(let i=f.knee+14;i<f.ankle;i+=14){
          ring(offset,i).sub(f.center);
          offset.addScaledVector(axis,-offset.dot(axis));
          m.bow=Math.max(m.bow,offset.length());
       }
     }
     m.minSupport=Math.min(m.minSupport,support);
     for(const k of [0,2])m.cross=Math.min(m.cross,feet[k+1].center.z-feet[k].center.z);
     if(head.position.y<.49){
       let d=1;
       for(const i of muzzle){
          head.getVertexPosition(i,p).applyMatrix4(head.matrixWorld);
          d=Math.min(d,p.y-pawFloor(p.x,p.z-root.position.z));
       }
       if(d<.058)m.eat++;
       m.muzzle=Math.min(m.muzzle,d);
     }
   }
   now+=1000/30;
 }
 // Cross the near/far detail threshold while a leg is raised. A
 // refresh must leave the frozen feet at finite, unchanged coordinates.
 for(let i=0;i<24;i++){
   eye.set(37,1.45,root.position.z-11);
   deer(eye,now,false);
   const pose=data.map(({leg})=>leg.array.slice());
   for(const x of [24,37]){
     eye.x=x;
     deer(eye,now,true);
     data.forEach(({leg},j)=>{
       if(leg.array.some((v,k)=>!Number.isFinite(v)||Math.abs(v-pose[j][k])>1e-5))
         throw Error("frozen hoof changed on detail refresh");
     });
   }
   now+=1000/30;
 }
 const field=root.getObjectByName('sika-pasture');
 const shadows=root.getObjectByName('sika-ground-contact');
 if(!field.visible||!shadows.visible)throw Error("missing turf contacts");
 eye.x=100;
 deer(eye,now,false);
 if(field.visible||shadows.visible)throw Error("unculled turf contacts");
 return data.map(d=>d.metrics);
 });
 console.log(engine,stats);
 assert.deepEqual(errors,[]);
 assert.equal(stats.length,3);
 for(const m of stats){
   assert.ok(m.minSupport>=2&&m.touches>25000&&m.steps>75);
   assert.ok(!m.drifts&&m.slip<.001&&m.sink<.001);
   assert.ok(m.travel<.22&&m.rapid<5);
   assert.ok(m.cross>.025&&m.cannon<.0001&&m.bow<.001);
   assert.ok(m.muzzle>0&&m.muzzle<.03&&m.eat>40);
 }
}finally{await browser.close();}
