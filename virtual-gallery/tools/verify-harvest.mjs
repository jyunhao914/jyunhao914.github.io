// Run with a gallery base URL and chromium or webkit. Read only the
// rendered crop metadata. Every pick goes through the visitor's canvas.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium",key]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
const crops=["香蕉","酪梨","柳丁","草莓","椰子","鳳梨","葡萄","蘋果","西瓜","蕃茄"];
const start=Date.parse("2026-12-25T10:40:00+08:00");
try{
  const page=await browser.newPage({
    ...(phone?devices["iPhone 13"]:{viewport:{width:1146,height:726}}),timezoneId:"Asia/Taipei"
  });
  const errors=[];
  page.setDefaultTimeout(25000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,310));});
  await page.clock.setFixedTime(new Date(start));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"冬季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      const canvas=renderer.domElement;
      if(renderer.getRenderTarget() || canvas.parentElement?.id!=="lobbyStage")return;
      const orchard=scene.getObjectByName("garden-orchard");
      if(!orchard?.visible)return;
      window.harvestFrame={camera,canvas,orchard,count:(window.harvestFrame?.count||0)+1,
        gl:renderer.getContext().getError()};
    };
    window.harvestState=()=>window.harvestFrame.orchard.children.flatMap(patch=>
      patch.userData.fruits.filter(f=>f.pickedAt).map(({id,pickedAt})=>[id,pickedAt]));
    window.harvestFruit=id=>{
      for(const patch of window.harvestFrame.orchard.children){
        const fruit=patch.userData.fruits.find(f=>f.id===id);
        if(fruit)return {center:fruit.center.toArray(),size:fruit.size,pickedAt:fruit.pickedAt};
      }
    };
    window.harvestTarget=(label,id)=>{
      const {camera,canvas,orchard}=window.harvestFrame;
      const patch=orchard.children.find(p=>p.userData.label===label);
      if(!patch?.visible)return null;
      const box=canvas.getBoundingClientRect();
      // Prefer close, isolated fruit on the near side of the row. Check
      // both the HTML controls and actual triangles in front of the centre.
      const targets=patch.userData.fruits.filter(f=>!f.pickedAt && f.size===1).map(f=>{
        const world=f.center.clone().applyMatrix4(patch.matrixWorld);
        const point=world.clone().project(camera);
        const x=Math.round(box.left+(1+point.x)*box.width/2);
        const y=Math.round(box.top+(1-point.y)*box.height/2);
        const distance=world.distanceTo(camera.position);
        return {x,y,id:f.id,distance,point,first:f.first,end:f.end};
      }).filter(p=>Math.abs(p.point.z)<1 && Math.abs(p.point.x)<.95 && Math.abs(p.point.y)<.95
        && document.elementFromPoint(p.x,p.y)===canvas);
      const ray=new T.Raycaster();
      const map=patch.material.map;
      const ctx=map?.image?.getContext?.("2d");
      function visible(p){
        ray.setFromCamera({x:2*(p.x-box.left)/box.width-1,y:1-2*(p.y-box.top)/box.height},camera);
        const hits=[];
        // The batched plants may disable their own raycast. Inspect the
        // geometry directly and discard transparent gaps in leaf textures.
        T.Mesh.prototype.raycast.call(patch,ray,hits);
        const front=hits.sort((a,b)=>a.distance-b.distance).find(hit=>{
          if(!ctx || !hit.uv)return true;
          const uv=map.transformUv(hit.uv);
          return ctx.getImageData(uv.x*ctx.canvas.width,uv.y*ctx.canvas.height,1,1).data[3]>=255*patch.material.alphaTest;
        });
        return front && front.face.a>=p.first && front.face.a<p.end;
      }
      for(const a of targets){
        const crowded=targets.some(b=>a!==b && Math.hypot(a.x-b.x,a.y-b.y)<22);
        a.score=a.distance+.6*Math.hypot(a.point.x,a.point.y)+(crowded?.6:0);
      }
      const p=targets.sort((a,b)=>a.score-b.score).find(p=>(!id||p.id===id)&&visible(p));
      return p&&{x:p.x,y:p.y,id:p.id};
    };
  },base);

  const nextFrame=async()=>{
    const n=await page.evaluate(()=>window.harvestFrame?.count??0);
    await page.waitForFunction(n=>window.harvestFrame?.count>n+1,n);
    assert.equal(await page.evaluate(()=>window.harvestFrame.gl),0);
  };
  const at=async ms=>{
    await page.clock.setFixedTime(new Date(start+ms));
    await nextFrame();
  };
  const click=q=>phone?page.locator(q).tap():page.locator(q).click();
  const tap=({x,y})=>phone?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const target=async(label,id)=>{
    const point=await page.evaluate(([label,id])=>window.harvestTarget(label,id),[label,id]);
    assert(point,label+" needs an unobscured target");
    return point;
  };
  const state=()=>page.evaluate(()=>window.harvestState());
  const fruit=id=>page.evaluate(id=>window.harvestFruit(id),id);
  const ready=async()=>{
    await page.waitForSelector("#lobbyStage:not(.garden-opening) .garden-go");
    await nextFrame();
    const ids=await page.evaluate(()=>window.harvestFrame.orchard.children.map(p=>p.userData.fruits?.map(f=>f.id)));
    assert.equal(ids.length,10);
    assert(ids.every(row=>row?.length>0));
    assert(ids.flat().every(id=>typeof id==="string" && id.length));
    assert.equal(ids.flat().length,new Set(ids.flat()).size,"Fruit IDs must uniquely identify a harvest");
  };
  const shot=async id=>key&&page.screenshot({path:"../../"+key+"-"+id+".jpg",scale:"css",quality:90});
  await page.goto(base+"?entry=grounds&view=orchard&v=surface146",{waitUntil:"domcontentloaded"});
  await ready();
  assert.deepEqual(await state(),[]);
  const banana=await target(crops[0]),initial=await fruit(banana.id);
  const yaw=()=>page.evaluate(()=>window.harvestFrame.camera.rotation.y);
  const before=await yaw();
  await page.mouse.move(banana.x,banana.y);await page.mouse.down();
  await page.mouse.move(banana.x+48,banana.y+13,{steps:5});await page.mouse.up();
  await nextFrame();
  assert(Math.abs(before-await yaw())>.03,"Dragging over ripe fruit should rotate the view");
  assert.deepEqual(await state(),[],"A drag should not pick fruit");
  await click('[data-garden="next"]');await click('[data-garden="prev"]');await nextFrame();

  const picked=new Map();
  for(const [i,name] of crops.entries()){
    assert((await page.textContent(".garden-go")).includes(name));
    const p=await target(name,i===0?banana.id:null);
    await tap(p);await nextFrame();
    const current=await fruit(p.id);
    assert.equal(current.pickedAt,start+i*1000,name+" did not register the projected pick");
    picked.set(p.id,current.pickedAt);
    assert.deepEqual(new Map(await state()),picked,name+" should remove just one fruit or bunch");
    await at((i+1)*1000);
    assert((await fruit(p.id)).size<1,name+" should disappear or shrink");
    if(!i){
      await tap(p);await nextFrame();
      assert.deepEqual(new Map(await state()),picked,"Tapping the same spot cannot harvest twice");
      await shot("picked");
    }
    if(i<crops.length-1){await click('[data-garden="next"]');await nextFrame();}
  }
  await page.reload({waitUntil:"domcontentloaded"});
  await ready();
  assert.deepEqual(new Map(await state()),picked,"A reload must preserve every harvest timestamp");
  await at(29900);
  assert.equal((await fruit(banana.id)).pickedAt,start);
  await tap(banana);await nextFrame();
  assert.deepEqual(new Map(await state()),picked,"Growing fruit cannot be picked early");
  await at(30000);
  assert.deepEqual(await fruit(banana.id),initial,"The same bunch must ripen in place at 30 seconds");
  picked.delete(banana.id);
  assert.deepEqual(new Map(await state()),picked,"Each harvest has its own timer");
  await shot("ripe");
  await click(".garden-go");
  await page.waitForSelector("#lobbyStage:not([data-tour])");await nextFrame();
  await tap(await target(crops[0],banana.id));await nextFrame();
  picked.set(banana.id,start+30000);
  assert.deepEqual(new Map(await state()),picked,"The regrown bunch must be pickable on foot");
  await shot("walk");
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"ten crops, drag, repeat tap, persistence, 30 s regrowth and picking on foot");
}finally{await browser.close();}
