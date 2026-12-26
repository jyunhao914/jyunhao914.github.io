// Exercise the visitor camera, season control and the actual triangle mesh.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const b=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await b.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1180,height:742}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/gl_invalid|shader error|framebuffer incomplete/i.test(m.text()))errors.push(m.text().slice(0,320));});
  await page.clock.setFixedTime(new Date("2026-05-22T03:20:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const draw=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=="lobbyStage"||!c.isPerspectiveCamera)return;
      window.park=s;
      if(!window.sampleTrees)return;
      const gl=r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const strip=new Uint8Array(24*w*4);
      gl.readPixels(0,Math.floor(h*.72),w,24,gl.RGBA,gl.UNSIGNED_BYTE,strip);
      let color=0;
      for(let i=0;i<strip.length;i+=4)color+=strip[i+1]-strip[i];
      sampleTrees.push(color/(w*24));
    };
  },base);
  await page.goto(base+"?entry=grounds&view=cypress",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.park&&!document.querySelector(".garden-opening"),null,{timeout:65000});
  const report=await page.evaluate(async()=>{
    const {lawnSurface}=await import(new URL("living-lawn.js",document.baseURI));
    const children=park.getObjectByName("museum-grounds").children;
    const turf=children.find(o=>o.geometry?.parameters?.heightSegments>185);
    const soil=lawnSurface(turf.geometry);
    // Extract connected bole skins, independent of tessellation, ordering,
    // or the extra narrow roots and boughs batched in the same geometry.
    const roots=[];
    for(const o of children.filter(s=>s.name==="woodland-branches")){
      const p=o.geometry.attributes.position,index=o.geometry.index.array;
      const parent=Int32Array.from({length:p.count},(_,i)=>i);
      function root(i){
        while(parent[i]!==i)i=parent[i]=parent[parent[i]];
        return i;
      }
      const edges=new Map();
      for(let i=0;i<index.length;i+=3){
        const a=index[i],x=p.getX(a),z=p.getZ(a);
        if(x<28||x>52||z< -11||z>2)continue;
        for(let j=0;j<3;j++){
          const u=index[i+j],v=index[i+(j+1)%3];
          parent[root(u)]=root(v);
          const key=Math.min(u,v)*p.count+Math.max(u,v);
          if(edges.has(key))edges.delete(key);else edges.set(key,[u,v]);
        }
      }
      const rims=new Map();
      for(const [u,v] of edges.values()){
        const k=root(u);
        if(!rims.has(k))rims.set(k,{top:-Infinity,bottom:Infinity,maxGap:-Infinity});
        const rim=rims.get(k);
        rim.top=Math.max(rim.top,p.getY(u));
        rim.bottom=Math.min(rim.bottom,p.getY(u));
        if(p.getY(u)>.5)continue;
        for(const t of [0,.25,.5,.75,1]){
          const at=f=>p[f](u)*(1-t)+p[f](v)*t;
          rim.maxGap=Math.max(rim.maxGap,at("getY")-soil(at("getX"),at("getZ")));
        }
      }
      for(const rim of rims.values())if(rim.top>4 && rim.bottom<.5)roots.push(rim);
    }
    return {trunks:roots.length,clearance:Math.max(...roots.map(r=>r.maxGap))};
  });
  assert.equal(report.trunks,18);
  assert(report.clearance<-.03,"each exposed bottom edge is buried in the bank");
  const colors=[];
  for(const season of ["夏季","秋季","夏季"]){
    await page.evaluate(season=>{
      const control=document.querySelector("[data-museum-season]");
      control.value=season;control.dispatchEvent(new Event("change"));
      window.sampleTrees=[];
    },season);
    await page.waitForFunction(()=>sampleTrees.length>=6);
    colors.push(await page.evaluate(()=>{const last=sampleTrees.at(-1);window.sampleTrees=null;return last;}));
  }
  console.log(engine,report,colors);
  assert(colors[0]>3 && colors[1]<-3 && colors[2]>3,"summer green, copper autumn, restored summer");
  assert.deepEqual(errors,[]);
}finally{await b.close();}
