// Follow a visitor from the paving across the stepping stones and back.
// Borrow the real garden floor queries and run the rig on a fixed clock.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome",args:["--mute-audio"]});
try{
  const page=await browser.newPage(mobile?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1200,height:740}});
  page.setDefaultTimeout(45000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error"&&/shader|webgl/i.test(m.text()))errors.push(m.text().slice(0,450));});
  await page.addInitScript(()=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
  });
  await page.route("**/garden-wildlife.js*",async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace("export function* wildlifeStages(","function* buildStages(")+`
      export function* wildlifeStages(T,garden,options){
        window.terrainTest={T,origin:garden.position.z,options,buildAnimals:gardenWildlife};
        return yield* buildStages(T,garden,options);
      }`;
    await route.fulfill({response,body});
  });
  await page.goto(base+"?modules=source&v=stride152&entry=grounds",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.terrainTest&&!document.querySelector(".garden-opening"));
  const results=await page.evaluate(()=>{
    const {T,origin,options,buildAnimals}=window.terrainTest;
    const {pawFloor}=options,rows=[];
    for(const fps of [15,30,60]){
      const root=new T.Group(),eye=new T.Vector3(7.5,1.6,origin+20.3);
      root.position.z=origin;
      const wildlife=buildAnimals(T,root,{...options,materials:[],textures:[],lightField:null,invalidate:undefined});
      const cat=root.getObjectByName("garden-tabby-ginger");
      const patch=cat.getObjectByName("paw-contact"),surface=patch.geometry,feet=patch.material.uniforms.feet.value;
      const paws=[],p=new T.Vector3(),q=new T.Vector3(),triangle=new T.Triangle(),weights=new T.Vector3();
      cat.traverse(o=>{if(o.name.endsWith(" paw"))paws.push(o);});
      const lead=Math.round(280*fps/30);
      wildlife.frame(eye,0,true);
      for(let i=1;i<=lead;i++)wildlife.frame(eye,i*1000/fps,false);
      let planted=0,hover=0,depth=0,shadow=0,miss=0,lo=1,hi=-1,stones=0;
      for(let i=0;i<=12*fps;i++){
        const t=i/fps,u=Math.min(4.41,.80*t);
        eye.set(-2.24+u-Math.min(4.6,Math.max(0,t-6.35)*1.14),1.57,origin+11.57+.14*u);
        const yaw=Math.PI*(T.MathUtils.smoothstep(t,5.2,6.6)-.55);
        wildlife.frame(eye,(lead+i+1)*1000/fps,false,yaw);
        cat.updateWorldMatrix(true,true);
        lo=Math.min(lo,cat.position.y);hi=Math.max(hi,cat.position.y);
        for(const [id,foot] of feet.entries()){
          if(foot.y!==0)continue;
          planted++;
          const paw=paws[id],pos=paw.geometry.attributes.position;
          let bottom=Infinity;
          for(let k=0;k<pos.count;k++){
            p.fromBufferAttribute(pos,k).applyMatrix4(paw.matrixWorld);
            if(p.y<.13)bottom=Math.min(bottom,p.y-pawFloor(p.x,p.z-origin));
          }
          depth=Math.max(depth,-bottom);hover=Math.max(hover,bottom);
          // Interpolate the actually drawn triangle at the pressure point,
          // including the deliberate 1 mm separation to avoid z fighting.
          p.set(foot.x,-foot.z,0);
          let y=null;
          for(let k=0;k<Math.min(surface.index.count,surface.drawRange.count);k+=3){
            const index=surface.index;
            triangle.setFromAttributeAndIndices(surface.attributes.position,index.getX(k),index.getX(k+1),index.getX(k+2));
            const {a,b,c}=triangle,h0=a.z,h1=b.z,h2=c.z;
            a.z=b.z=c.z=0;
            if(!triangle.getBarycoord(p,weights)||Math.min(weights.x,weights.y,weights.z)<-1e-5)continue;
            y=h0*weights.x+h1*weights.y+h2*weights.z;
            break;
          }
          if(y===null){miss++;continue;}
          q.set(foot.x,-foot.z,y).applyMatrix4(patch.matrixWorld);
          const ground=pawFloor(q.x,q.z-origin);
          if(q.x>.4&&ground>-.076)stones++;
          shadow=Math.max(shadow,Math.abs(q.y-ground-patch.position.y));
        }
      }
      rows.push({fps,planted,lo,hi,stones,hover,depth,shadow,miss});
    }
    return rows;
  });
  console.log(JSON.stringify({engine,results,errors}));
  assert.deepEqual(errors,[]);
  for(const r of results){
    assert(r.planted>20*r.fps&&r.lo<-.085&&r.hi>-.005&&r.stones>10,"Incomplete route");
    assert(r.hover<.002&&r.depth<.002,"Pad lost contact");
    assert(!r.miss&&r.shadow<.003,"Contact shadow missed the receiving surface");
  }
}finally{await browser.close();}
