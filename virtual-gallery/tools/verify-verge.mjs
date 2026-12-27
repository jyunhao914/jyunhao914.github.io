// node tools/verify-verge.mjs <served gallery base URL> [chromium|webkit]
// Recover the outside lip from the built mesh, independent of the planting code.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(async base=>{
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(r.getRenderTarget()||!c.isPerspectiveCamera||r.domElement.parentElement?.id!=="lobbyStage")return;
      const root=s.getObjectByName("museum-grounds");
      if(root?.getObjectByName("nectar-flower"))window.vergeScene={T,r,c,root};
    };
  },base);
  await page.goto(base+"?modules=source&entry=grounds",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.vergeScene&&!document.querySelector(".garden-opening"),null,{timeout:45000});
  await page.evaluate(()=>{
    const {root,c}=window.vergeScene;
    c.position.set(-.98,1.14,root.position.z+11.54);
    c.lookAt(.71,.04,root.position.z+8);
    dispatchEvent(new Event("resize"));
  });
  await page.waitForTimeout(600);
  const result=await page.evaluate(()=>{
    const {T,root,r}=window.vergeScene;
    root.updateWorldMatrix(true,true);
    const rims=[];
    for(const o of root.children){
      const p=o.geometry?.attributes.position;
      if(!p)continue;
      for(let i=0;i+3<p.count;i++){
        // Counterclockwise on one bank, clockwise on the other.
        const top=Math.abs(p.getY(i)+.059)<1e-6;
        const bottom=Math.abs(p.getY(i)+.18)<1e-6;
        if(!top&&!bottom)continue;
        const a=top?i:i+2,b=top?i+2:i;
        if(Math.abs(p.getY(a)+.059)>1e-6||Math.abs(p.getY(a+1)+.059)>1e-6||
          Math.abs(p.getY(b)+.18)>1e-6||Math.abs(p.getY(b+1)+.18)>1e-6)continue;
        const x=p.getX(a),z=p.getZ(a),dx=p.getX(a+1)-x,dz=p.getZ(a+1)-z;
        if(z>=3&&z<=16&&Math.abs(x)<5&&Math.abs(dz)>.5)rims.push({x,z,dx,dz});
      }
    }
    let crowns=0,minGap=Infinity;
    const plots=root.getObjectByName("nearby-grasses");
    for(const {geometry} of plots.children){
      const {clump}=geometry.attributes;
      for(let i=0;i<geometry.instanceCount;i++){
        const x=clump.getX(i),z=clump.getZ(i);
        if(z<4||z>15||Math.abs(x)>5)continue;
        for(const edge of rims){
          const t=(z-edge.z)/edge.dz;
          if(t<0||t>1)continue;
          const gap=Math.abs(x-edge.x-t*edge.dx)/Math.hypot(1,edge.dx/edge.dz);
          if(gap<.25){crowns++;minGap=Math.min(minGap,gap);}
        }
      }
    }
    const slabs=root.getObjectByName("garden-stepping-stones");
    const probe=new T.Mesh(slabs.geometry,slabs.material);
    probe.matrixWorld.copy(slabs.matrixWorld);
    const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
    const flowers=root.getObjectsByProperty("name","nectar-flower");
    let samples=0,blocked=0;
    for(const stem of flowers){
      const p=stem.geometry.attributes.position;
      // Follow each of the ten strips connecting the two lowest rings.
      for(let i=0;i<10;i++){
        const a=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(stem.matrixWorld);
        const b=new T.Vector3().fromBufferAttribute(p,i+10).applyMatrix4(stem.matrixWorld);
        for(let j=0;j<=15;j++){
          const q=a.clone().lerp(b,j/15);
          if(q.y<-.09||q.y>0)continue;
          samples++;
          ray.set(new T.Vector3(q.x,1,q.z),down);
          const hit=ray.intersectObject(probe,false)[0];
          if(hit&&hit.point.y>=q.y)blocked++;
        }
      }
    }
    return {rims:rims.length,crowns,minGap,flowers:flowers.length,samples,blocked,gl:r.getContext().getError()};
  });
  console.log(engine,result);
  assert.deepEqual(errors,[]);
  assert.equal(result.gl,0);
  assert.ok(result.rims>=12&&result.crowns>80&&result.minGap>.055);
  assert.ok(result.flowers===2&&result.samples>=60&&result.blocked===0);
}finally{await browser.close();}
