// node tools/verify-feline-detail.mjs http://localhost:19633/virtual-gallery/ [webkit]
// Track actual mesh vertices in local millimetres. Lighting, eyes and
// mouth use the same materials and geometry as the live garden.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,300));});
  await page.route(base+"feline",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"feline");
  const result=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {makeCat}=await import(base+"garden-cat.js?v=fauna163");
    const renderer=new T.WebGLRenderer({antialias:true});
    renderer.setSize(760,250);
    const gl=renderer.getContext(),rows=[],v=new T.Vector3(),u=new T.Vector3();
    for(const coat of ["ginger","silver"]){
      const {root,pose}=makeCat(T,{materials:[],textures:[],coat});
      const find=name=>root.getObjectByName(name);
      const fur=find("tabby mask"),nose=find("nose"),follicles=find("mask"),down=find("cheek down");
      const cheek=[fur,nose,follicles,down].map(mesh=>{
        // Closest vertex to the middle of the right pad or nasal wing.
        const p=mesh.geometry.attributes.position;
        u.set(...(mesh===nose?[5,-17,75]:[15,-23,73]));
        let index=0,nearest=Infinity;
        for(let i=0;i<p.count;i++){
          const d=v.fromBufferAttribute(p,i).distanceToSquared(u);
          if(d<nearest){index=i;nearest=d;}
        }
        return {mesh,index,min:Infinity,max:-Infinity};
      });
      const ears=root.getObjectsByProperty("name","ear");
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,760/250,.01,5);
      scene.add(root,new T.HemisphereLight(0xffffff,0xffdda9,1.5),new T.AmbientLight(0xffffff,.51));
      camera.position.set(.11,.325,.51);camera.lookAt(0,.31,.21);
      let closure=0,fold=0,frames=0;
      for(let i=0;i<=168;i++){
        const t=i/30;
        pose(t,0,0,.56,false,.42,i>=36&&i<44?.84:0,i>=72?1:0);
        for(const p of cheek){
          p.mesh.getVertexPosition(p.index,v);
          p.min=Math.min(p.min,v.z);p.max=Math.max(p.max,v.z);
        }
        if(i>=72){
          closure=Math.max(closure,find("eyelids").morphTargetInfluences[0]);
          fold=Math.max(fold,ears[0].rotation.x-ears[1].rotation.x);
        }
        if(i%16===0){
          renderer.render(scene,camera);frames++;
        }
      }
      pose(0,0,0,0,true);
      const rest=cheek.every(({mesh})=>mesh.morphTargetInfluences.every(w=>w===0));
      // A lateral view must displace the visible pupil relative to the
      // corneal apex. Compare opposite sightlines through the same eye.
      const eyes=find("eyes"),room=new T.Scene();
      room.add(eyes,new T.HemisphereLight(0xffffff,0xffffff,1.54),new T.AmbientLight(0xffffff,.46));
      const lens=new T.OrthographicCamera(-38,38,12.5,-12.5,.1,240);
      const apex=eyes.getVertexPosition(19*65*2-1,new T.Vector3());
      const line=new Uint8Array(760*4);
      const shifts=[-.31,.31].map(angle=>{
        lens.position.copy(apex).add(new T.Vector3(120*Math.sin(angle),0,120*Math.cos(angle)));
        lens.lookAt(apex);renderer.render(room,lens);
        gl.readPixels(0,116,760,1,gl.RGBA,gl.UNSIGNED_BYTE,line);
        const dark=x=>line[4*x]<50&&line[4*x+1]<50;
        let a=380,b=380;
        if(!dark(a))throw Error("missing pupil");
        while(a>310 && dark(a-1))a--;
        while(b<450 && dark(b+1))b++;
        return (a+b-759)/20;
      });
      rows.push({coat,frames,shifts,excursion:cheek.map(p=>p.max-p.min),fold,closure,rest,gl:gl.getError()});
    }
    renderer.dispose();return rows;
  },base);
  console.log(engine,result);
  assert.deepEqual(errors,[]);
  for(const row of result){
    assert(!row.gl && row.rest && row.frames===11);
    assert(row.closure>.93 && row.fold>.25,"the cheek rub must fold the nearer ear while closing both eyes");
    assert(row.excursion.every(d=>d>.51&&d<3.6),"no detached or static whisker pad");
    assert(row.shifts[1]-row.shifts[0]>.5,"pupil fixed to cornea");
  }
}finally{await browser.close();}
