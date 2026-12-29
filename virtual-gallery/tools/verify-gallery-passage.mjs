// Usage: node tools/verify-gallery-passage.mjs http://localhost:8080/virtual-gallery/ [webkit]
// The harness lives only in Playwright. Use the real camera and floor raycast.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=await (mobile?webkit:chromium).launch(mobile?{}:{channel:"chrome"});
try{
  const errors=[],page=await browser.newPage(mobile?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:960,height:600}});
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error" && /shader|webgl|gl_invalid/i.test(m.text()))errors.push(m.text().slice(0,320));});
  const url=new URL("passage-test",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}main,canvas{display:block;width:100vw;height:100vh}.walk-stick,button{display:none!important}</style><main></main>'}));
  await page.goto(url);
  await page.evaluate(async()=>{
    const {gallery}=await import("./gallery.js?v=atrium162");
    const {galleryPassage,endWallRuns,passageWidth}=await import("./gallery-passage.js?v=walk120");
    const {arcadePlan}=await import("./arcade-plan.js?v=walk120");
    const {mountSpec}=await import("./mount-spec.js?v=touch100");
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    const small={theme:"main",width:2.6,depth:4,height:3.5};
    for(const mount of ["掛軸","手卷","冊頁","無框板裱","鏡片","木框"]){
      for(const rotate of [-50,0,35,90]){
        const works=[0,2].map(wall=>({mount,wall,x:.1,width:3.7,height:1.64,rotate}));
        const p=galleryPassage(works,small);
        check(p.size.width>small.width && Math.abs(p.x)+passageWidth/2<p.size.width,"no spare bay");
        const a=works.find(a=>a.wall===(p.side>0?2:0)),angle=rotate*Math.PI/180;
        for(const rect of mountSpec(a).rects){
          const c=Math.cos(angle),s=Math.sin(angle);
          const centre=-p.side*(a.x+c*rect.x-s*rect.y);
          const extent=(Math.abs(rect.w*c)+Math.abs(rect.h*s))/2;
          check(Math.abs(centre-p.x)>extent+passageWidth/2,"mount over door");
        }
        let length=0;
        endWallRuns(p,p.side,p.size.width,(mid,w)=>{
          check(w>0&&Math.abs(mid-p.x)>=(w+passageWidth)/2-1e-5,"strip across door");
          length+=w;
        });
        check(Math.abs(length+passageWidth-2*p.size.width)<1e-5,"incorrect wall span");
      }
    }
    const obstacle={x:0,z:3.1,kind:"隔牆",angle:12,w:2.3,d:.12,h:2};
    check(galleryPassage([{wall:1,space:{items:[obstacle]}}],small).side===-1,"door behind a partition");
    const divider={...obstacle,z:1.96,w:4.6,angle:0};
    const divided={wall:0,x:0,space:{entry:{x:0,z:-1},items:[divider]}};
    check(galleryPassage([divided],small).side===-1,"door in disconnected part of room");
    const shows=(await (await fetch("./exhibitions.json")).json()).filter(s=>s.id!=="lobby");
    const crowded="滿牆測試",baseWork=shows[0].works[0];
    shows.push({id:"packed",title:crowded,works:[0,2].map(wall=>({...baseWork,
      id:"packed-"+wall,room:crowded,wall,width:3.5,height:1.7,x:0,y:1.55,z:0,rotate:8}))});
    const plan=arcadePlan(shows.map(show=>({show,title:show.title,sections:[...new Set(show.works.map(w=>w.room))].map(n=>[n,show.works.filter(w=>w.room===n).length])})));
    window.openRoom=async room=>{
      const door=plan.doors.find(d=>d.room===room);
      const works=shows.find(s=>s.id===door.showId).works.filter(a=>a.room===room);
      window.pass=galleryPassage(works);window.returns=0;
      if(room===crowded)check(Math.abs(pass.x)>1,"door must be offset");
      window.connection={walking:true,exit(){window.returns++;},plan,door};
      window.guide=gallery(document.querySelector("main"),works,()=>{},undefined,()=>{},undefined,false,true,connection);
      await guide.ready;
    };
    window.progress=()=>guide.pose().z*pass.side-pass.size.depth;
    window.faceDoor=()=>{
      const {side,x,size}=pass,pose=guide.pose();
      check(Math.abs(pose.x-x)<.02 && progress()>-.8,"incorrect landing");
      check(guide.resume({...pose,x:x+1.3,z:side*(size.depth-.61)}),"jamb pose");
      guide.stepView(-3);
      check(progress()<=-.3999,"walked through jamb");
      check(guide.resume({...pose,x:x+passageWidth/2-.28,z:side*(size.depth+.3)}),"edge pose");
      guide.stepView(-.3);
      check(progress()>.59,"blocked in passage");
      const rotation=side>0?[0,1,0,0]:[0,0,0,1];
      check(guide.resume({...pose,rotation,x,z:side*(size.depth-3.6)}),"door pose");
      return innerHeight*(.5+pose.y/(2*4.4*Math.tan(pose.fov*Math.PI/360)));
    };
  });
  const {width,height}=page.viewportSize();
  const tap=y=>mobile?page.touchscreen.tap(width/2,y):page.mouse.click(width/2,y);
  for(const room of ["主展廳","書法展廳","映像廳","水墨畫展廳","長卷展廳","滿牆測試"]){
    await page.evaluate(room=>openRoom(room),room);
    await page.waitForFunction(()=>progress()<-.65);
    const floor=await page.evaluate(()=>faceDoor());
    await tap(floor);
    await page.waitForFunction(()=>progress()>.67);
    assert.equal(await page.evaluate(()=>window.returns),0,"premature exit");
    await tap(height/2);
    await page.waitForFunction(()=>window.returns>0);
    assert.equal(await page.evaluate(()=>window.returns),1);
    // Walk back through the same door without rebuilding the room. A
    // parked renderer should resume beyond the jamb, not in the corridor.
    await page.evaluate(async()=>{
      if(!guide.park())throw Error("cannot park gallery");
      guide.reenter({...connection,exit(){window.returns++;}});
      if(progress()<.3)throw Error("missing approach from the arcade");
      await guide.ready;
    });
    await page.waitForFunction(()=>progress()<-.65,null,{timeout:4000});
    assert.equal(await page.evaluate(()=>window.returns),1,"walk-in triggered another exit");
    await page.evaluate(()=>guide.dispose());
    console.log(engine,room,"PASS");
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
