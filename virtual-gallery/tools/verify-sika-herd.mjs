// Exercise the deployed pose keys rather than substituting animation data.
// To isolate the herd's response, approach only the stag from the west.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"sika-herd-test",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"sika-herd-test");
  const stats=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenDeer}=await import(base+"garden-deer.js");
    const root=new T.Group(),eye=new T.Vector3(37,1,-7);
    const step=gardenDeer(T,root,{ground:()=>0,materials:[],textures:[]});
    const deer=root.getObjectByName("garden-deer").children;
    const heads=deer.map(o=>o.getObjectByName("sika-head"));
    for(let i=0;i<200&&heads.some(h=>!h.userData.blenderSurface);i++)
      await new Promise(resolve=>setTimeout(resolve,40));
    if(heads.some(h=>!h.userData.blenderSurface))throw Error("Missing sika surface data");
    const shoulders=deer[0].getObjectByName("sika-flank");
    const [stag,doe]=heads;
    const ears=()=>.5*(doe.morphTargetInfluences[4]+doe.morphTargetInfluences[5]);
    const span=arr=>Math.max(...arr)-Math.min(...arr);
    const fore=[],hind=[],neck=[],browse=[];
    for(let i=0;i<=420;i++){
      step(eye,i*1000/60,false);
      if(i>30&&i<235){
        fore.push(shoulders.morphTargetInfluences[4]);
        hind.push(shoulders.morphTargetInfluences[5]);
        neck.push(stag.position.y);
      }
      if(i>300)browse.push(doe.position.z);
    }
    const grazing=doe.position.y,quiet=ears();
    let earAt=0,neckAt=0,closest=Infinity;
    eye.set(34.94,1,-13);
    for(let i=1;i<=90;i++){
      step(eye,(420+i)*1000/60,false);
      closest=Math.min(closest,eye.distanceTo(deer[1].position));
      if(!earAt&&ears()>quiet+.22)earAt=i;
      if(!neckAt&&doe.position.y>grazing+.27)neckAt=i;
    }
    return {fore:span(fore),hind:span(hind),neck:span(neck),browse:span(browse),
      grazing,quiet,closest,earAt,neckAt,standing:doe.position.y};
  },base);
  console.log(engine,stats);
  assert.ok(stats.fore>.5&&stats.hind>.5,"The moving shoulders and hips should track both halves of a stride");
  assert.ok(stats.neck>.06,"The walking head should follow the stride");
  assert.ok(stats.browse>.025&&stats.grazing<.45,"The lowered muzzle should seek a new patch of grass");
  // Even with the maximum closing speed the direct alarm is zero
  // beyond 3.32 + .43*2 m. A doe this far away can still hear the stag.
  assert.ok(stats.closest>4.18&&stats.quiet<.38,"The doe should start outside the direct alarm zone");
  assert.ok(stats.earAt>0&&stats.neckAt>stats.earAt&&stats.standing>1,
    "The listening doe should prick her ears, then raise her head");
}finally{await browser.close();}
