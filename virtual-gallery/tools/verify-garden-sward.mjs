// node tools/verify-garden-sward.mjs http://127.0.0.1:19011/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try {
  const p=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1440,height:878}});
  p.setDefaultTimeout(48000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error"||/gl_invalid|shader error/i.test(m.text()))errors.push(m.text().slice(0,450));});
  await p.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget() && r.domElement.parentElement?.id==="lobbyStage" && c.isPerspectiveCamera)window.survey={T,r,s};
    };
  },base);
  await p.goto(base+"?entry=grounds",{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.survey && !document.querySelector(".garden-opening"));
  const metrics=()=>p.evaluate(()=>{
    const {T,r,s}=window.survey;
    const g=s.getObjectByName("nearby-grasses");
    const active=g.children.filter(o=>o.visible && o.userData.decorative && o.geometry.instanceCount>0);
    let tex,triangles=0,heads=0,folds=0;
    const errors=[];
    s.traverse(o=>{
      if(!o.isMesh)return;
      const uniforms=r.properties.get(o.material).uniforms;
      if(uniforms?.sward)tex=uniforms.sward.value;
      if(!["garden-understory","forecourt-anemones"].includes(o.name))return;
      const q=o.geometry;
      const {position,color,bend,uv,normal}=q.attributes;
      if(!q.index || !position || !bend || !normal || color?.count!==position.count || bend.count!==position.count)errors.push("attributes");
      if(q.index.array.some(v=>v>=position.count))errors.push("indices");
      if([position,color,bend,normal].some(a=>!a.array.every(Number.isFinite)))errors.push("invalid coordinates");
      if(o.name==="garden-understory"){
        for(let k=0;k<uv.count;k++)if(Math.abs(uv.getX(k)-1/6)<1e-6 && Math.abs(uv.getY(k)-.88)<1e-6)heads++;
      }else{
        triangles=q.index.count/3;folds=bend.array.filter(v=>v>0).length;
      }
    });
    const channelSpread=[0,1,2,3].map(c=>{
      let lo=255,hi=0;
      const data=tex.image.data;
      for(let k=c;k<data.length;k+=4){lo=Math.min(lo,data[k]);hi=Math.max(hi,data[k]);}
      return hi-lo;
    });
    const wind=r.properties.get(active[0].material).uniforms?.parkWind?.value.w;
    return {active:active.length,triangles,heads,folds,wind,errors,channelSpread,
      filtering:tex.generateMipmaps&&tex.minFilter===T.LinearMipmapLinearFilter&&tex.wrapT===T.RepeatWrapping&&tex.wrapS===T.RepeatWrapping,
      gl:r.getContext().getError()};
  });
  await p.waitForTimeout(800);
  const start=await metrics();console.log(engine,start);
  await p.waitForTimeout(500);
  const end=await metrics();
  assert.deepEqual(errors,[]);
  for(const m of [start,end]){
    assert.deepEqual(m.errors,[]);assert.equal(m.gl,0);
    assert(m.active>0 && m.triangles>5000 && m.heads>1000 && m.folds>2500);
    assert(m.filtering && m.channelSpread.every(x=>x>140));
    assert(Number.isFinite(m.wind));
  }
  assert.notEqual(start.wind,end.wind);
  console.log("PASS",engine,"sward, folded foliage, seed heads, wind and live shader");
}finally{await browser.close();}
