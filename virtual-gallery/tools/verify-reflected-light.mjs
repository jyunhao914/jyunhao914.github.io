// Run with a served gallery base URL and chromium or webkit.
import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
const [base,engine='chromium']=process.argv.slice(2),phone=engine==='webkit';
const browser=phone?await webkit.launch():await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  await page.goto(new URL("exhibitions.json",base).href);
  const info=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {galleryLighting}=await import("./gallery-lighting.js?v=studio145");
    const {mountRenderer}=await import("./mount-render.js?v=studio145");
    const renderer=new T.WebGLRenderer(),factory=mountRenderer(renderer,()=>{});
    const wall=new T.MeshStandardMaterial(),stop=new AbortController();
    const scene=new T.Scene(),size={width:3,depth:4,height:4,theme:"calligraphy"};
    const lighting=galleryLighting(T,scene,renderer,{receivers:[wall]},size,[],true,stop.signal,()=>{});
    const shader={uniforms:{},vertexShader:'',fragmentShader:''};
    wall.onBeforeCompile(shader,renderer);
    const atlas=shader.uniforms.ambientVisibility.value;
    const a={id:"test",type:"圖片",mount:"畫框",wall:0,x:0,y:1.45,width:1.8,height:1.45,power:26,angle:42};
    const mount=factory.build(a),light=new T.SpotLight(0xffffff,a.power,12,a.angle*Math.PI/180,.85);
    const cast=mount.getObjectByName("mount-cast");
    const move=x=>{
      light.position.set(x,1.5,2);
      factory.align(mount,a,4,light.position);
      return {x:cast.position.x,y:cast.position.y,blur:cast.material.uniforms.spread.value,
        visible:cast.visible,cone:cast.material.uniforms.cone.value.x};
    };
    const one=move(-.8),two=move(.8);
    a.z=.09;a.angle=24;
    const wide=move(.8);
    a.z=0;a.angle=42;move(0);
    let ready;
    const entry={a,mount,light,previewTexture:new T.Texture(),artworkReady:new Promise(r=>ready=r)};
    const swatch=async color=>{
      const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
      ctx.fillStyle=color;ctx.fillRect(0,0,canvas.width,canvas.height);
      const image=new Image();image.src=canvas.toDataURL();await image.decode();
      entry.previewTexture.image=image;
    };
    const wait=async version=>{
      for(let t=0;t<80 && atlas.version===version;t++)await new Promise(r=>setTimeout(r,25));
      if(version===atlas.version)throw Error("No light update");
    };
    function measure(){
      const {width,height,data}=atlas.image,room=[0,0,0],walls=[0,0,0,0];
      for(let j=0;j<height;j++){
        const id=Math.floor(((j+.5)*24/height-8)/4);
        for(let i=0;i<width;i++){
          const k=4*(j*width+i);
          for(let c=0;c<3;c++)if(id>=0)walls[id]+=data[k+c];else room[c]+=data[k+c];
        }
      }
      return {room,walls};
    }
    const update=async()=>{
      const version=atlas.version;lighting.layout([entry]);await wait(version);return measure();
    };
    const neutral=await update();
    await swatch("#ef1d0c");
    const version=atlas.version;ready();await wait(version);
    const red=measure();
    await swatch("#0e21ef");
    const blue=await update();
    const sides=[];
    for(let i=1;i<=3;i++){a.wall=i;a.rotate=i*12;sides.push(await update());}
    a.power=light.intensity=0;
    const off=move(.8),dark=await update();
    lighting.layout([entry]);stop.abort();
    const end=atlas.version;
    await new Promise(r=>setTimeout(r,180));
    const stable=end===atlas.version;
    wall.dispose();factory.dispose();renderer.dispose();
    return {one,two,wide,off,neutral,red,blue,sides,dark,stable};
  });
  console.log(JSON.stringify(info));
  const {one,two,wide,off,neutral,red,blue,sides,dark,stable}=info;
  assert.ok(one.x>0 && two.x<0 && one.y<0 && two.y<0);
  assert.ok(wide.blur>two.blur && wide.cone>two.cone && wide.y<two.y);
  assert.ok(one.visible && !off.visible && stable);
  assert.ok(red.room[0]>neutral.room[0] && blue.room[2]>neutral.room[2]);
  assert.ok(red.room[0]>red.room[2]*2 && blue.room[2]>blue.room[0]*2);
  [red,...sides].forEach(({walls},id)=>assert.ok(walls[id]>0 && walls[id]>walls[(id+2)%4]));
  assert.ok([...dark.room,...dark.walls].every(x=>x===0));
}finally{await browser.close();}
