// Render the street as a visitor, then check the tyre contact patches,
// rotating rim clearance and projected shadow centres in the live batches.
// node tools/verify-traffic-contact.mjs <gallery URL> [chromium|webkit]
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1280,height:780}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|uniforms do not match/i.test(m.text()))errors.push(m.text().slice(0,160));});
  await page.addInitScript(async base=>{
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      draw.apply(this,arguments);
      if(renderer.getRenderTarget()||renderer.domElement.parentElement?.id!=="lobbyStage")return;
      const group=scene.getObjectByName("boulevard-traffic");
      if(group?.visible)window.check={renderer,group};
    };
  },base);
  await page.goto(new URL("?entry=grounds&view=street",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.check&&!document.querySelector(".garden-opening"),null,{timeout:65000});
  const result=await page.evaluate(()=>{
    const {renderer,group}=window.check,patch=group.getObjectByName("traffic-road-light");
    const {contact}=patch.geometry.attributes;
    const fleet=group.children.filter(m=>m!==patch&&!m.name.endsWith("-glass"));
    const require=(value,label)=>{if(!value)throw Error(label);};
    let cars=0,tyres=0,triangles=0;
    for(const mesh of fleet){
      const {position:p,axle}=mesh.geometry.attributes;
      const contacts=[],centres=new Set();
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(axle.getZ(i)>0){
          const r=axle.getY(i),cx=axle.getX(i);
          // Lowest possible height through a full turn, not just this frame.
          require(r-Math.hypot(x-cx,y-r)>.03,mesh.name+" rotating rim hits road");
          centres.add(cx);
        }else{
          require(y>=0,mesh.name+" tyre penetrates asphalt");
          if(y<1e-6)contacts.push({x,z});
        }
      }
      require(centres.size===2,mesh.name+" needs two axles");
      for(let i=0;i<mesh.count;i++){
        const a=mesh.instanceMatrix.array;
        require(Math.abs(a[16*i+13]+.15)<.00001,mesh.name+" road offset");
        let j=0;
        const m=patch.instanceMatrix.array;
        while(j<patch.count&&(a[16*i+12]!==m[16*j+12]||a[16*i+14]!==m[16*j+14]))j++;
        require(j<patch.count,mesh.name+" shadow detached");
        const half=contact.getZ(j);
        for(const cx of [contact.getX(j),contact.getY(j)]){
          require(centres.has(cx),mesh.name+" axle offset");
          for(const z of (half?[half,-half]:[0])){
            const sole=contacts.filter(point=>Math.abs(point.x-cx)<.17&&Math.abs(point.z-z)<.14);
            require(sole.length>=4&&Math.min(...sole.map(p=>p.x))<cx-.035&&Math.max(...sole.map(p=>p.x))>cx+.035&&
              Math.min(...sole.map(p=>p.z))<z&&Math.max(...sole.map(p=>p.z))>z,
              mesh.name+" tyre does not straddle shadow centre");
            tyres++;
          }
        }
        cars++;
      }
      triangles+=mesh.count*mesh.geometry.index.count/3;
    }
    return {cars,tyres,triangles,styles:fleet.length,draws:group.children.length,gl:renderer.getContext().getError()};
  });
  assert.equal(result.styles,6);
  assert.equal(result.cars,49);
  assert.equal(result.gl,0);
  assert(result.draws<=13);
  assert.deepEqual(errors,[]);
  console.log(engine,result);
}finally{await browser.close();}
