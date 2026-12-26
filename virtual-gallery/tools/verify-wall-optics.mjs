// Render the actual shadow mask on a white receiver. A neighbour's lamp
// must cast away from that neighbour, even with the artwork's own lamp off.
import {chromium,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error" && /shader|webgl|gl_invalid/i.test(m.text()))errors.push(m.text().slice(0,400));});
  await p.goto(new URL("exhibitions.json",base).href);
  const result=await p.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {mountRenderer}=await import("./mount-render.js");
    const {adjacentBeams}=await import("./wall-optics.js");
    const {createFloorReflection}=await import("./lobby-floor-reflection.js");
    const r=new T.WebGLRenderer({logarithmicDepthBuffer:true});
    const size=512; r.setSize(size,size);
    const factory=mountRenderer(r,()=>{}),world=new T.Scene();
    const ortho=new T.OrthographicCamera(-1,1,1,-1,.03,8);
    ortho.position.z=2;
    function entry(x,power){
      const a={x,y:1.4,z:0,type:"圖片",width:.68,height:.94,frame:"木框",mount:"畫框",depth:.055,power,angle:52};
      const mount=factory.build(a),s=mount.userData.spec;
      const light=new T.SpotLight(0xffffff,power,12,a.angle*Math.PI/180,.85);
      light.position.set(0,1,1.7);
      light.target.position.set(0,0,s.faceZ);
      return {a,mount,light};
    }
    const center=entry(0,0),near=entry(-1.15,32);
    const cast=center.mount.getObjectByName("mount-cast"),spec=center.mount.userData.spec;
    world.add(center.mount);
    center.mount.traverse(m=>{if(m.isMesh && m!==cast)m.visible=false;});
    const gl=r.getContext(),pixels=new Uint8Array(4*size*size);
    const read=cam=>{
      r.render(world,cam);
      gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    };
    world.background=new T.Color(0xffffff);
    function check(x,wall=0){
      near.a.x=x;near.a.wall=wall;
      for(const e of [center,near])factory.align(e.mount,e.a,4,e.light.position);
      center.mount.getObjectByName("mount-contact").visible=false;
      adjacentBeams(T,[center,near]);
      const scale=cast.scale.toArray().join();
      adjacentBeams(T,[near,center]);
      if(cast.scale.toArray().join()!==scale)throw Error("repeated layout changed shadow size");
      read(ortho);
      const side=[0,0];
      for(let j=170;j<320;j++)for(let i=0;i<size;i++){
        const u=(i+.5)*2/size-1;
        if(Math.abs(u)>spec.width*.5+.003)side[Number(u>0)]+=255-pixels[(j*size+i)*4];
      }
      return side;
    }
    const left=check(-1.15),right=check(1.15),other=check(1.15,2);
    center.a.z=.063;
    const raised=check(-1.15);
    near.light.intensity=0;
    const off=check(-1.15);
    world.clear();
    // Independent materials, one renderer pass. Test the actual reflected
    // red wall as seen in each of three adjoining finishes, then restore.
    world.background=new T.Color(0);
    const floors=[-2,0,2].map(x=>{
      const m=new T.Mesh(new T.PlaneGeometry(2,8),new T.MeshStandardMaterial({color:0,roughness:.16}));
      m.rotation.x=-Math.PI/2;m.position.x=x;world.add(m);return m;
    });
    const wall=new T.Mesh(new T.PlaneGeometry(12,5),new T.MeshBasicMaterial({color:0xff0000}));
    wall.position.set(0,2.5,-3.95);world.add(wall);
    const eye=new T.PerspectiveCamera(63,1,.06,32);
    eye.position.set(0,1.45,4);eye.lookAt(0,0,0);eye.updateMatrixWorld();
    const old=floors.map(f=>f.material.onBeforeCompile);
    const mirror=createFloorReflection(T,r,world,floors[1],null,{extensions:[
      {surface:floors[0],strength:.75},{surface:floors[2],strength:1.25}]});
    let passes=0;
    world.onAfterRender=()=>{if(r.getRenderTarget())passes++;};
    mirror.render(eye,true,1000);
    read(eye);
    const red=[-2,0,2].map(x=>{
      const p=new T.Vector3(x,0,0).project(eye);
      return pixels[4*(size*Math.floor((p.y+1)*size/2)+Math.floor((p.x+1)*size/2))];
    });
    mirror.dispose();
    const restored=floors.every((m,i)=>m.material.visible&&m.material.onBeforeCompile===old[i]);
    const error=gl.getError();factory.dispose();r.dispose();
    return {left,right,other,raised,off,red,passes,restored,error};
  });
  console.log(engine,result);
  const {left,right,other,raised,off,red,passes,restored,error}=result;
  assert.deepEqual(errors,[]);assert.equal(error,0);
  assert(left[1]>left[0]+1000&&right[0]>right[1]+1000);
  assert(raised[1]>left[1]);assert.deepEqual(other,[0,0]);assert.deepEqual(off,[0,0]);
  assert(red.every(v=>v>10)&&red[2]>red[0]);assert.equal(passes,1);assert(restored);
}finally{await browser.close();}
