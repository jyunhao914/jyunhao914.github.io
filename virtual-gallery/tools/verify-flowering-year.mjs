// Public gallery, real menu events, shadow proxies, and transfer to walking.
// Run with the base gallery URL followed by chromium or webkit.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1280,height:760}});
  page.setDefaultTimeout(80000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|gl_invalid|computed radius is nan|framebuffer incomplete/i.test(m.text()))
      errors.push(m.text().slice(0,260));
  });
  await page.clock.setFixedTime(new Date("2026-05-22T07:57:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const draw=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(c.name==="garden-sun")window.sun=s;
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"&&c.isPerspectiveCamera)
        window.walks={r,s,c,frame:(window.walks?.frame||0)+1};
    };
  },base);
  await page.goto(new URL("?entry=grounds&view=karesansui",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.walks&&window.sun&&!document.querySelector(".garden-opening"));
  async function read(){
    const previous=await page.evaluate(()=>walks.frame);
    await page.waitForFunction(f=>walks.frame>f,previous);
    // Allow the crown time to finish (880 ms) and require one subsequent
    // render, including for phones that missed an intermediate update.
    await page.evaluate(()=>new Promise(resolve=>setTimeout(()=>requestAnimationFrame(
      ()=>requestAnimationFrame(()=>resolve())),990)));
    return page.evaluate(()=>{
      const {s,r}=walks;
      const find=id=>s.getObjectByName(id);
      const beds=["cherry","trumpet","plum"].map((id,i)=>{
        const tree=find(id+"-blossoms"),atlas=tree.material.map;
        const shadow=window.sun.children.find(o=>o.geometry===tree.geometry);
        if(!shadow||shadow.material.map!==atlas)throw Error("Inconsistent depth cutout");
        const {uv,color}=tree.geometry.attributes;
        const rows=[0,0,0];
        let red=0,green=0;
        const {index,drawRange}=tree.geometry;
        if(uv.count%9 || drawRange.count%24)throw Error("Incomplete crown shoot");
        for(let n=0;n<drawRange.count;n+=24){
          const j=index.getX(n),row=Math.floor(uv.getY(j)*3);
          for(let k=n;k<n+24;k++)if(index.getX(k)<j||index.getX(k)>=j+9)throw Error("Mixed shoots");
          for(let k=j;k<j+9;k++)if(Math.floor(uv.getY(k)*3)!==row)throw Error("Spray crosses atlas rows");
          rows[row]++;red+=color.getX(j);green+=color.getY(j);
        }
        const count=name=>find(name).geometry.drawRange.count;
        const prefix=i?id+"-":"";
        return {flowers:rows[1]+rows[2],leaves:rows[0],bare:uv.count/9-drawRange.count/24,ratio:red/(green||1),
          fallen:count(prefix+"fallen-corollas"),drifts:count(prefix+"settled-petals"),
          flying:count(id+"-petals"),shed:count(id+"-shed-leaves"),
          spur:count(id+"-spur-blossoms"),image:atlas.uuid};
      });
      if(r.getContext().getError())throw Error("WebGL error");
      return {beds,season:JSON.parse(sessionStorage.getItem("museum.environment.v1")).season};
    });
  }
  const change=async season=>{
    await page.selectOption("[data-museum-season]",{value:season},{force:true});
    const report=await read();
    assert.equal(report.season,season);return report.beds;
  };
  const summer=(await read()).beds;
  const petals=a=>a.flowers+a.fallen+a.drifts+a.flying;
  assert.ok(summer.every(a=>a.leaves>0&&!a.bare&&!petals(a)&&!a.shed));
  for(const [index,label] of ["櫻花步道","黃花風鈴木步道","梅花園"].entries()){
    await page.selectOption(".garden-focus",{label});
    const {beds,season}=await read(),focus=beds[index];
    assert.equal(season,"夏季");
    assert.ok(focus.flowers>focus.leaves*6&&focus.fallen>0&&focus.drifts>0&&focus.flying>0);
    assert.ok(focus.spur>summer[index].spur&&beds.every((v,j)=>j===index||!petals(v)));
  }
  await page.locator(".garden-go").click();
  await page.locator(".garden-focus").waitFor({state:"hidden"});
  const path=await read();
  assert.ok(path.beds[2].flowers>0);
  const autumn=await change("秋季");
  assert.ok(autumn.every((v,i)=>!petals(v)&&v.leaves&&v.bare&&v.ratio>summer[i].ratio&&v.shed>0));
  const winter=await change("冬季");
  assert.ok(winter[0].bare&&!winter[0].leaves&&!petals(winter[0])&&winter[2].flowers>0);
  const spring=await change("春季");
  assert.ok(spring[0].flowers>spring[0].leaves&&spring[1].flowers>spring[1].leaves);
  assert.ok(spring[2].flowers<winter[2].flowers);
  assert.deepEqual(await change("夏季"),summer);
  // Reduced motion uses the final geometry immediately. The draw callback
  // may be the single frame after the input, so listen before dispatch.
  await page.emulateMedia({reducedMotion:"reduce"});
  const before=await page.evaluate(()=>walks.frame);
  await page.selectOption("[data-museum-season]",{value:"冬季"},{force:true});
  await page.waitForFunction(f=>walks.frame>f&&walks.s.getObjectByName("cherry-blossoms").geometry.drawRange.count===0,before);
  assert.equal(await page.evaluate(()=>walks.s.getObjectByName("plum-petals").visible),false);
  assert.deepEqual(errors,[]);
  console.log(engine,[spring,summer,autumn,winter].map(rows=>rows.map(a=>[a.flowers,a.leaves,a.bare])));
}finally{await browser.close();}
