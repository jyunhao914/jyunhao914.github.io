// node tools/verify-walk-gestures.mjs http://localhost:8080/virtual-gallery/ [chromium|webkit]
// Chromium sends real touch gestures, WebKit uses the desktop mouse.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2), touch=engine==="chromium";
const browser=touch?await chromium.launch({channel:"chrome"}):await webkit.launch();
try{
  const page=await browser.newPage(touch?{...devices["Pixel 5"],deviceScaleFactor:1}:{viewport:{width:1100,height:720}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,pace:.5,landmarks:false,naturalWalk:false}));
    const {Scene,Vector3}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      const canvas=renderer.domElement;
      if(renderer.getRenderTarget() || !camera.isPerspectiveCamera ||
        !canvas.matches("#stage canvas,#lobbyStage canvas"))return;
      const {x,z}=camera.position;
      window.pose={x,z,pitch:camera.rotation.x,yaw:camera.rotation.y};
      window.art=()=>{
        const r=canvas.getBoundingClientRect();
        let best;
        scene.traverse(m=>{
          if(m.name!=="artwork-face")return;
          const {x,y,z}=m.getWorldPosition(new Vector3()).project(camera);
          if(Math.abs(z)>1 || Math.abs(y)>.65 || Math.abs(x)>=(best?.offset??.8))return;
          best={x:Math.round(r.left+(1+x)*r.width/2),y:Math.round(r.top+(1-y)*r.height/2),offset:Math.abs(x)};
        });
        return best;
      };
    };
  },base);
  const pose=()=>page.evaluate(()=>window.pose);
  const art=()=>page.evaluate(()=>window.art());
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const session=touch?await page.context().newCDPSession(page):null;
  const send=(type,x,y)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
  async function down({x,y}){
    if(touch)await send("touchStart",x,y);
    else {await page.mouse.move(x,y);await page.mouse.down();}
  }
  const move=(x,y)=>touch?send("touchMove",x,y):page.mouse.move(x,y);
  const up=()=>touch?send("touchEnd"):page.mouse.up();
  async function drag(p,dx,dy){
    await down(p);await move(p.x+dx,p.y+dy);await up();
  }
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(base+"#calligraphy",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.art?.());
  const start=await pose(),face=await art(),title=page.locator("#focusTitle");
  await drag(face,-65,34);
  assert.equal(await title.textContent(),"","a drag across unselected art selected a work");
  await page.waitForFunction(p=>Math.abs(pose.yaw-p.yaw)>.1 && Math.abs(pose.pitch-p.pitch)>.06,start,{timeout:3000});
  assert(distance(start,await pose())<.001,"drag should turn in place");
  await page.keyboard.press("r");
  await page.waitForFunction(p=>Math.abs(pose.yaw-p.yaw)<.001,start);
  // Small back-and-forth finger movements stay inside the tap radius.
  await down(face);await move(face.x+3,face.y+2);await move(face.x,face.y);await up();
  const first=await title.textContent();
  assert(first,"tap did not focus the work");
  await page.waitForFunction(x=>Math.abs(pose.x-x)>.5 && art().offset<.05,start.x);
  await drag(await art(),-72,0);
  const second=await title.textContent();
  assert(second && second!==first,"swiping a focused work should still select its neighbour");
  console.log(engine,"PASS drag over art, tap to focus, swipe to switch");

  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.goto(base+"?entry=lobby",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.pose && document.querySelector("#lobbyStage .walk-stick"));
  const {width,height}=page.viewportSize(),centre={x:width/2,y:height/2};
  const reception=await pose();
  await drag(centre,0,135);
  await page.waitForFunction(p=>pose.pitch<p.pitch-.2,reception);
  const floor={x:centre.x,y:height*.71};
  await down(floor);await up();
  await page.waitForFunction(p=>Math.hypot(pose.x-p.x,pose.z-p.z)>.10,reception,{timeout:5000});
  await down(centre);
  const held=await pose();
  await page.waitForTimeout(500);
  const stopped=await pose();
  assert(distance(held,stopped)<.005,"a floor walk continued under a resting finger");
  await move(centre.x+45,centre.y);await up();
  await page.waitForFunction(p=>Math.abs(pose.yaw-p.yaw)>.10,held);
  assert(distance(held,await pose())<.005,"resumed the interrupted walk after dragging");
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS press to interrupt a lobby walk and drag to look");
}finally{await browser.close();}
