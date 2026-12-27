// node tools/verify-garden-sward.mjs http://127.0.0.1:19011/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try {
  const p=await browser.newPage({...(mobile?devices["iPhone 13"]:{viewport:{width:1440,height:878}}),timezoneId:"Asia/Taipei"});
  // A sunny afternoon makes the caster pass observable at any test hour.
  await p.clock.setFixedTime(new Date("2026-05-22T14:59:00+08:00"));
  p.setDefaultTimeout(48000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error"||/gl_invalid|shader error/i.test(m.text()))errors.push(m.text().slice(0,450));});
  await p.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(c.name==="garden-sun")window.sunGarden=s;
      if(!r.getRenderTarget() && r.domElement.parentElement?.id==="lobbyStage" && c.isPerspectiveCamera)window.survey={T,r,s};
    };
  },base);
  await p.goto(base+"?entry=grounds",{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.survey && !document.querySelector(".garden-opening"));
  const metrics=()=>p.evaluate(async()=>{
    const {lawnSurface}=await import(new URL("living-lawn.js",document.baseURI));
    const {T,r,s}=window.survey;
    const g=s.getObjectByName("nearby-grasses");
    const active=g.children.filter(o=>o.visible && o.userData.decorative && o.geometry.instanceCount>0);
    let tex,verge,triangles=0,heads=0,folds=0;
    const errors=[];
    const grounds=s.getObjectByName("museum-grounds");
    const turf=grounds.children.find(o=>o.geometry?.parameters?.heightSegments>185);
    const ground=lawnSurface(turf.geometry);
    let beds=0,rooted=0,bankFaces=0,drift=0,pads=0;
    s.traverse(o=>{
      if(!o.isMesh)return;
      const uniforms=r.properties.get(o.material).uniforms;
      if(uniforms?.sward){
        tex=uniforms.sward.value;
        verge=uniforms.verge.value;
      }
      if(o.name.endsWith("-water-garden")){
        const q=o.geometry,{position,bend,strand,normal,color}=q.attributes;
        beds++;bankFaces+=q.index.count/3;
        if(!window.sunGarden?.children.some(t=>t.geometry===q))errors.push(o.name+" missing shadow");
        if(q.index.array.some(i=>i>=position.count))errors.push(o.name+" index");
        if(![position,bend,strand,normal,color].every(a=>a.count===position.count&&a.array.every(Number.isFinite)))
          errors.push(o.name+" invalid vertex");
        for(let k=0;k<bend.count;k++){
          if(bend.getX(k)===0&&strand.getY(k)===0){
            const y=ground(position.getX(k),position.getZ(k));
            drift=Math.max(drift,Math.abs(y-position.getY(k)-.021));
            rooted++;
          }
          if(strand.getX(k)===0&&strand.getY(k)===-5){
            const y=ground(position.getX(k),position.getZ(k));
            if(y>-.289||Math.abs(position.getY(k)+.201)>.0001)errors.push("stranded lily");
            pads++;
          }
        }
      }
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
    // From the cherry walk to open lawn. Bounds should remain black so
    // the map never extrudes a wear stripe into the western grounds.
    const {data,width:w,height:h}=verge.image;
    const profile=[6,7.56,7.68,7.81,9].map(z=>data[w*Math.floor((z+50)*h/64)+Math.floor((25-16)*w/64)]);
    for(let j=0;j<h;j++)if(data[j*w]||data[(j+1)*w-1])errors.push("east/west verge seam");
    for(let i=0;i<w;i++)if(data[i]||data[(h-1)*w+i])errors.push("north/south verge seam");
    const wind=r.properties.get(active[0].material).uniforms?.parkWind?.value.w;
    return {active:active.length,beds,bankFaces,rooted,drift,pads,triangles,heads,folds,wind,errors,channelSpread,profile,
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
    assert(m.beds===3 && m.bankFaces>12000 && m.rooted>750 && m.drift<.0001 && m.pads>20);
    assert(m.active>0 && m.triangles>5000 && m.heads>1000 && m.folds>2500);
    assert(m.filtering && m.channelSpread.every(x=>x>140));
    assert(m.profile[0]===255 && m.profile.at(-1)===0 && m.profile.every((v,i,a)=>!i||v<a[i-1]));
    assert(Number.isFinite(m.wind));
  }
  assert.notEqual(start.wind,end.wind);
  console.log("PASS",engine,"sward, folded foliage, seed heads, wind and live shader");
}finally{await browser.close();}
