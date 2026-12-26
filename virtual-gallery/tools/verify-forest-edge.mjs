// Exercise the planted geometry against the actual triangulated banks.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const b=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await b.newPage(phone?devices["iPhone 13"]:{viewport:{width:1152,height:684}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{
    if(/shader error|gl_invalid|NaN|framebuffer incomplete|webgl: invalid/i.test(m.text()))errors.push(m.text().slice(0,350));
  });
  p.setDefaultTimeout(65000);
  await p.clock.setFixedTime(new Date("2026-05-22T06:58:00Z"));
  await p.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const draw=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"&&c.isPerspectiveCamera)
        window.estate={r,s};
    };
  },base);
  await p.goto(base+"?entry=grounds&view=forecourt",{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.estate&&!document.querySelector(".garden-opening"));
  const result=await p.evaluate(async()=>{
    const {lawnSurface}=await import(new URL("living-lawn.js",document.baseURI));
    const {s,r}=estate,grounds=s.getObjectByName("museum-grounds");
    const lawn=grounds.children.find(o=>o.geometry?.parameters?.heightSegments>185);
    const ground=lawnSurface(lawn.geometry);
    const plots=grounds.getObjectByName("forest-edge").children;
    let roots=0,sticks=0,litter=0,triangles=0,bytes=0,overflow=0,low=1,top=0,odd=0;
    const north=new Set(),south=new Set();
    for(const plot of plots){
      const g=plot.geometry,{position:p,blade}=g.attributes;
      if(!plot.userData.decorative||!Number.isFinite(g.boundingSphere.radius)||g.index.array.some(i=>i>=p.count))
        throw Error("invalid plot");
      for(const a of Object.values(g.attributes)){
        if(a.count!==p.count||!a.array.every(Number.isFinite))throw Error("invalid attribute");
        bytes+=a.array.byteLength;
      }
      triangles+=g.index.count/3;bytes+=g.index.array.byteLength;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),h=p.getY(i)-ground(x,z);
        if(z>0?z<19||Math.abs(x+2.37)<1.34:z> -56.4||z< -65)overflow++;
        const kind=blade.getW(i);
        if(kind<0){litter++;low=Math.min(h,low);top=Math.max(h,top);}
        if(kind===0)sticks++;
        if(kind>0&&blade.getY(i)===0){
          roots++;
          if(h>0||h<-.032)odd++;
          (z>0?south:north).add(Math.floor(x));
        }
      }
    }
    const uniforms=r.properties.get(plots[0].material).uniforms;
    if(!uniforms?.gardenLeaf||!uniforms?.estateDepth)throw Error("missing light field or season");
    return {roots,south:south.size,north:north.size,sticks,litter,triangles,bytes,overflow,odd,low,top,gl:r.getContext().getError()};
  });
  console.log(engine,result);
  assert(result.roots>1000&&result.south>24&&result.north>16);
  assert(result.sticks>350&&result.litter>3000&&result.low>0&&result.top<.07);
  assert(result.low<.001,"ground contact at the curled leaves");
  assert.equal(result.odd,0);assert.equal(result.overflow,0);
  assert(result.triangles<(phone?78000:174000)&&result.bytes<(phone?3600000:7600000));
  assert.equal(result.gl,0);
  assert.deepEqual(errors,[]);
}finally{await b.close()}
