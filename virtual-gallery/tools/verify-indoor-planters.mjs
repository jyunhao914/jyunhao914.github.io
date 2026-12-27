// Run the real visitor lobby and calligraphy gallery on desktop or phone.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1280,height:720}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{
    if(m.type()==="error"||/gl_invalid|shader error/i.test(m.text()))errors.push(m.text().slice(0,450));
  });
  await p.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget()&&["lobbyStage","stage"].includes(r.domElement.parentElement?.id)&&c.isPerspectiveCamera)
        window.survey={T,r,s};
    };
  },base);
  for(const [url,zone] of [["?v=atrium162&entry=lobby","lobbyStage"],["#calligraphy","stage"]]){
    await p.goto(base+url,{waitUntil:"domcontentloaded"});
    await p.waitForFunction(zone=>window.survey?.r.domElement.parentElement?.id===zone&&
      !document.querySelector(".garden-opening"),zone,{timeout:55000});
    const result=await p.evaluate(async({base,zone})=>{
      const {s,T,r}=window.survey;
      const {roomPlanting}=await import(new URL("interior-planting.js",base));
      let count=0,stems=0,blossoms=0,maxFaces=0,gap=0;
      s.traverse(o=>{
        if(o.name!=="ceramic-and-foliage")return;
        const g=o.geometry,{position,surface}=g.attributes;
        if(o.parent.children.length!==2||g.index.array.some(i=>i>=position.count)||
          Object.values(g.attributes).some(a=>a.count!==position.count||!a.array.every(Number.isFinite)))throw Error("geometry");
        if(zone==="stage"&&(!o.castShadow||!o.receiveShadow))throw Error("missing shadow");
        count++;maxFaces=Math.max(maxFaces,g.index.count/3);
        let flower=false;
        for(let i=4;i<surface.count;i++){
          const kind=Math.floor(surface.getZ(i));
          if(kind===4)flower=true;
          if(kind!==2||surface.getZ(i-1)!==0||position.getY(i)<.7)continue;
          // The midrib starts at the centroid of the triangular petiole.
          const node=new T.Vector3();
          for(let j=i-4;j<i-1;j++)node.add(new T.Vector3().fromBufferAttribute(position,j));
          node.multiplyScalar(1/3);
          gap=Math.max(gap,node.distanceTo(new T.Vector3().fromBufferAttribute(position,i+1)));
          stems++;
        }
        if(flower)blossoms++;
      });
      const dims={width:6,depth:7},room=new T.Scene(),obstacles=[];
      const place=(works,d=dims,design=null,door=null)=>roomPlanting(T,room,works,d,design,obstacles,door).length;
      if(place([])!==2||place([{wall:0,x:5.5,width:1}])!==1||place([],{...dims,theme:"panorama"})||
         place([],dims,{items:[]})||place([],dims,null,{x:-5,side:-1})!==1||obstacles.length!==4)
        throw Error("clearance around works, doors or custom layout");
      room.traverse(o=>{o.material?.dispose();o.geometry?.dispose();});
      return {count,stems,blossoms,maxFaces,gap,gl:r.getContext().getError()};
    },{base,zone});
    console.log(engine,zone,result);
    assert.equal(result.gl,0);
    assert(result.maxFaces<=(mobile?20000:25000));
    assert(result.gap<.0001);
    if(zone==="lobbyStage"){
      assert.equal(result.count,9);
      assert.equal(result.blossoms,2);
      assert.equal(result.stems,1440);
    }
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"indoor plants, pot geometry, leaf attachments and work clearance");
}finally{await browser.close();}
