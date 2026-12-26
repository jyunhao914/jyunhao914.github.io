// Render paws, flank and down textures during a stalled request, then let
// the fur download finish while the feather request fails permanently.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(engine==="webkit"?devices["iPhone 13"]:{viewport:{width:1080,height:720}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{
    if(/GL_INVALID|webgl: invalid|shader error|no image data|image is incomplete/i.test(m.text()))errors.push(m.text().slice(0,200));
  });
  await p.route(base+"coat-loading",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await p.goto(base+"coat-loading");
  let allow;
  const gate=new Promise(resolve=>allow=resolve);
  await p.route("**/fauna-down.webp*",r=>r.abort());
  await p.route("**/fauna-fur.webp*",async r=>{await gate;await r.continue();});
  const first=await p.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {animalFinish}=await import(base+"fauna-finish.js");
    const bag=[],kit=animalFinish(T,bag);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,2,.05,10);
    const renderer=new T.WebGLRenderer();
    renderer.setSize(256,128);camera.position.z=3;
    const sun=new T.DirectionalLight(0xffffff,3);
    sun.position.set(1,0,1);scene.add(sun);
    const coats=["flank","fur","tabby","down"].map((kind,i)=>{
      const mat=new T.MeshStandardMaterial();
      kit.surface(mat,kind,.034);
      const mesh=new T.Mesh(new T.SphereGeometry(.44,16,16),mat);
      mesh.position.x=i-1.5;scene.add(mesh);
      return mat.bumpMap;
    });
    window.ready=()=>coats[0].image instanceof HTMLImageElement&&coats[0].image.complete;
    window.inspect=()=>{
      renderer.render(scene,camera);
      const [flank,fur,tabby,down]=coats;
      return {
        gl:renderer.getContext().getError(),
        shared:flank.source===fur.source&&fur.source===tabby.source&&fur.source!==down.source,
        ready:coats.map(t=>t.image instanceof HTMLImageElement),
        sizes:coats.map(t=>[t.image?.width,t.image?.height]),
        uv:[...flank.repeat,flank.rotation,...tabby.repeat]
      };
    };
    return window.inspect();
  },base);
  allow();
  await p.waitForFunction(()=>window.ready());
  const last=await p.evaluate(()=>window.inspect());
  for(const sample of [first,last]){
    assert.equal(sample.gl,0);assert.ok(sample.shared);
    assert.deepEqual(sample.sizes,Array(4).fill([512,512]));
    assert.deepEqual(sample.uv,[4,6,Math.PI/2,3,4]);
  }
  assert.deepEqual(first.ready,[false,false,false,false]);
  assert.deepEqual(last.ready,[true,true,true,false]);
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS");
}finally{await browser.close();}
