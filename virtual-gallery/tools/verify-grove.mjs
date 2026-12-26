// Public grounds, including the shared depth pass and the loaded foliage
// atlas. Run with the site URL followed by chromium or webkit.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const compact=engine==="webkit";
const browser=compact?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(compact?devices["iPhone 13"]:{viewport:{width:1280,height:720}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(m.type()==="error"||/gl_invalid|shader error|framebuffer incomplete|webgl: invalid/i.test(m.text()))
      errors.push(m.text().slice(0,300));
  });
  await page.clock.setFixedTime(new Date("2026-05-22T07:57:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const draw=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(c.name==="garden-sun")window.casters=s;
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"&&c.isPerspectiveCamera)
        window.wood={s,r};
    };
  },base);
  await page.goto(base+"?entry=grounds&view=cypress",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.wood && window.casters && !document.querySelector(".garden-opening")
    && wood.s.getObjectByName("woodland-canopy").material.map.version>1,null,{timeout:50000});
  const report=await page.evaluate(()=>{
    const {s,r}=wood;
    const trees=s.getObjectByName("museum-grounds").children.filter(o=>/^woodland-(branches|canopy)$/.test(o.name));
    let blades=0,twigs=0,triangles=0,castersMatched=0,vertices=0;
    let plate,detail,palms=0,cupped=0,bladeFaces=0;
    // Measure each lamina against the plane through its joint, petiole
    // and first lateral vein. This catches a flat leaf even when the
    // normal map gives the illusion of a crease from one viewing angle.
    function verifyBlades(g){
      const {position:p,uv,normal}=g.attributes;
      const ids=g.index.array;
      const tiles=new Uint8Array(p.count);
      const eps=.00004;
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i)*3,v=uv.getY(i)*2;
        tiles[i]=Math.floor(u)+3*Math.floor(v);
        if(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)>.001)
          throw Error("invalid blade normal");
        if(Math.abs(u-2.5)>eps||Math.abs(v%1-(.004+.343*.992))>eps)continue;
        palms++;
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const ax=p.getX(i+1)-x,ay=p.getY(i+1)-y,az=p.getZ(i+1)-z;
        const bx=p.getX(i+2)-x,by=p.getY(i+2)-y,bz=p.getZ(i+2)-z;
        const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
        const area=Math.hypot(nx,ny,nz);
        if(!(area>1.e-7))throw Error("degenerate midrib");
        // At least one of the next six radial ends must leave this
        // plane by a millimetre for a measurable side profile.
        for(let j=i+3;j<=i+8;j++)if(Math.abs((p.getX(j)-x)*nx+(p.getY(j)-y)*ny+(p.getZ(j)-z)*nz)>.001*area){
          cupped++;break;
        }
      }
      for(let k=0;k<ids.length;k+=3){
        const a=ids[k],b=ids[k+1],c=ids[k+2];
        if(tiles[a]!==tiles[b]||tiles[b]!==tiles[c])throw Error("leaf spans atlas cells");
        if(a===b||b===c||a===c)throw Error("collapsed blade face");
        bladeFaces++;
      }
    }
    for(const o of trees){
      const {geometry:g,material:m}=o;
      const shadow=casters.children.find(t=>t.geometry===g);
      const {position,bend,color,normal,uv}=g.attributes;
      if([color,normal,bend].some(a=>a.count!==position.count))throw Error("inconsistent tree attributes");
      if(!color.array.every(Number.isFinite)||!position.array.every(Number.isFinite)||!bend.array.every(Number.isFinite))
        throw Error("invalid tree vertex");
      if(g.index.array.some(i=>i>=position.count))throw Error("invalid index");
      if(shadow&&(!m.map||(shadow.material.map===m.map&&shadow.material.alphaTest===m.alphaTest)))castersMatched++;
      triangles+=g.index.count/3;vertices+=position.count;
      if(uv?.normalized){blades+=position.count;detail=m.map.image.width/3;verifyBlades(g);}
      else if(m.map){twigs+=position.count;plate=m.map.image;}
    }
    // The async broadleaf image must leave hand-drawn palmate leaves and
    // cypress needle cutouts intact. Their coverage should differ greatly
    // from the old round-leaved clusters, even with the same atlas size.
    const side=plate.width/3,ctx=plate.getContext("2d");
    const coverage=[];
    for(let i=0;i<6;i++){
      const {data}=ctx.getImageData(i%3*side,Math.floor(i/3)*side,side,side);
      let level=0;
      for(let j=3;j<data.length;j+=4)if(data[j]>=92)level++;
      coverage.push(Math.round(1000*level/(side*side))/10);
    }
    return {batches:trees.length,castersMatched,vertices,triangles,blades,twigs,detail,coverage,palms,cupped,bladeFaces,gl:r.getContext().getError()};
  });
  console.log(engine,JSON.stringify(report));
  assert.equal(report.batches,report.castersMatched);
  assert.equal(report.detail,compact?256:384);
  assert.ok(report.blades>50000&&report.twigs>50000);
  assert.ok(report.coverage.every(c=>c>5&&c<85));
  assert.ok(report.coverage[4]<report.coverage[3]);
  assert.ok(report.palms>1000&&report.cupped>report.palms*.97);
  assert.ok(report.bladeFaces>50000);
  assert.equal(report.gl,0);
  assert.deepEqual(errors,[]);
  console.log("PASS");
}finally{await browser.close();}
