// Look back at the same B1 stair from both possible exhibition end walls.
// node tools/verify-vestibule-stairs.mjs http://localhost:19019/virtual-gallery/ [webkit]
import assert from "node:assert/strict";
import {chromium,webkit} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error"&&/shader|webgl|gl_invalid/i.test(m.text()))errors.push(m.text().slice(0,350));});
  await p.goto(new URL("exhibitions.json",base).href);
  const results=await p.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {buildVestibule}=await import("./gallery-vestibule.js");
    const {arcadePlan}=await import("./arcade-plan.js");
    const {lowerStairs:s}=await import("./lower-stairs.js");
    const {passageLength}=await import("./gallery-passage.js");
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const r=new T.WebGLRenderer({logarithmicDepthBuffer:true});
    const w=360,h=240;
    r.setSize(w,h);r.toneMapping=T.ACESFilmicToneMapping;
    const plan=arcadePlan([{show:{id:"room"},title:"展廳",sections:[["主展廳",1]]}]),door=plan.doors[0];
    const results=[];
    for(const side of [1,-1]){
      const scene=new T.Scene(),loads=[],textures=[];
      function texture(file,color){
        const t=new T.Texture();
        loads.push(new T.ImageLoader().loadAsync("./materials/"+file).then(img=>{t.image=img;t.needsUpdate=true;}));
        t.wrapS=t.wrapT=T.RepeatWrapping;
        if(color)t.colorSpace=T.SRGBColorSpace;
        textures.push(t);return t;
      }
      const x=side>0?2.5:-1.7,depth=side>0?7:14;
      const gate=buildVestibule(scene,{side,x,size:{depth},arcade:{plan,door}},texture,textures);
      await Promise.all(loads);
      const stairs=scene.getObjectByName("gallery-return-stairs");
      const rails=stairs.children.filter(o=>o.name==="lower-handrail");
      check(rails.length===2,"missing paired round handrails");
      check(stairs.children.every(o=>o.material!==gate.floor.material),"stair vanished in mirror");
      check(!stairs.children.some(o=>o.userData.signAction&&o.name!=="lower-up"),"upper sign moved downstairs");
      const eye=new T.PerspectiveCamera(55,w/h,.04,80);
      eye.position.set(x,1.6,side*(depth+.65));eye.lookAt(x,1.6,side*(depth+3));
      scene.add(new T.HemisphereLight(0xeef2fa,0xc4ae91,.5));
      r.render(scene,eye);
      const sill=stairs.localToWorld(new T.Vector3(s.left,s.floor,s.z));
      check(sill.distanceTo(new T.Vector3(x,0,side*(depth+passageLength+plan.right-plan.left)))<.0001,"disconnected landing");
      const gl=r.getContext(),data=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      check(gl.getError()===gl.NO_ERROR,"WebGL error");
      // Centre strip crosses the step edges, avoiding labels and side walls.
      let light=0,edges=0,last=0;
      for(let y=96;y<152;y++){
        let row=0;
        for(let u=176;u<184;u++)row+=data[4*(y*w+u)]/8;
        if(y>96 && Math.abs(row-last)>8)edges++;
        light+=row/56;last=row;
      }
      check(light>32&&light<195&&edges>5,"unlit stairs or lost tread edges");
      results.push({side,light,edges});
      gate.dispose();
      scene.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
      textures.forEach(t=>t.dispose());
    }
    r.dispose();
    return results;
  });
  console.log(engine,results);
  assert(Math.abs(results[0].light-results[1].light)<3,"changing the room orientation moved stair lights");
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
