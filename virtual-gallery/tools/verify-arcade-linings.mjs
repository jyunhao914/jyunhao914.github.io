// node tools/verify-arcade-linings.mjs http://127.0.0.1:20300/virtual-gallery/ [webkit]
// Raycast the assembled reveals, not the interaction boxes. A second skin
// at the same distance causes the finish to alternate as the camera turns.
import {chromium,webkit} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage();
  const url=new URL("arcade-lining-test",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(url);
  const result=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {roomsOf,withoutDirectory}=await import("./visitor-catalogue.js?v=pass190");
    const {arcadePlan}=await import("./arcade-plan.js");
    const {buildArcade}=await import("./exhibition-arcade.js");
    const {passageLength:d,passageHeight:h,passageWidth:w}=await import("./gallery-passage.js");
    const shows=withoutDirectory(await (await fetch("./exhibitions.json")).json());
    const plan=arcadePlan(shows.filter(s=>!s.unlisted&&s.id!=="lobby")
      .map(show=>({show,title:show.title,sections:roomsOf(show)})));
    const root=new T.Group(),texture=new T.Texture();
    const arcade=buildArcade(T,root,plan,null,null,()=>texture);
    root.updateMatrixWorld(true);
    const masonry=arcade.group.getObjectByName("arcade-masonry");
    let samples=0;
    function inspect(door,advance,height,sign,expected){
      const origin=new T.Vector3(door.x+advance*door.side,plan.y+height,door.z+(sign?0:.431));
      const direction=new T.Vector3(0,sign?0:1,sign);
      const hits=new T.Raycaster(origin,direction,0,expected+.0002).intersectObject(masonry);
      if(hits.length!==1 || Math.abs(hits[0].distance-expected)>.0002)
        throw Error([door.room,"depth",advance,"height",height,"axis",sign,"expected",expected,
          "intersections",...hits.map(hit=>hit.distance)].join(" "));
      samples++;
    }
    for(const door of plan.doors.filter(d=>!d.cinema)){
      for(const distance of [.147,.637,d-.072]){
        for(const sign of [-1,1])inspect(door,distance,1.247,sign,w/2);
        inspect(door,distance,1.37,0,h-1.37);
      }
      for(const sign of [-1,1])inspect(door,.053,.721,sign,w/2-.024);
    }
    const stair={room:"樓梯",x:plan.right,z:-13.5,side:1};
    for(const sign of [-1,1]){
      inspect(stair,-.012,1.37,sign,1.4);
      inspect(stair,.012,1.37,sign,1.408); // clear of the 1.4 m stair finish
    }
    const door=plan.doors.find(d=>d.showId==="calligraphy");
    const show=shows.find(s=>s.id===door.showId);
    const source=Promise.resolve({show});
    arcade.art.update(door.z,()=>source);
    const previews=()=>arcade.group.getObjectsByProperty("name","arcade-artwork");
    const count=show.works.filter(a=>a.room===door.room&&a.type==="圖片").length;
    for(let i=0;i<100&&previews().length<count;i++)await new Promise(f=>setTimeout(f,20));
    const ids=previews().map(m=>m.id).join();
    if(!ids||previews().length!==count)throw Error("missing calligraphy preview");
    const active=()=>show;
    for(const delta of [0,10.5,9.4,0]){
      arcade.art.update(door.z+delta,active);
      if(previews().map(m=>m.id).join()!==ids)throw Error("reloaded the same artwork");
    }
    arcade.dispose();texture.dispose();
    if(previews().length)throw Error("unreleased previews");
    return {samples,count};
  });
  console.log(engine,"PASS",result);
}finally{await browser.close();}
