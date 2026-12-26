import {chromium,webkit,devices} from 'playwright';
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==='webkit';
const browser=mobile?await webkit.launch():await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage(mobile?devices['iPhone 13']:{viewport:{width:1280,height:720}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==="error")errors.push(m.text().slice(0,430))});
 await page.route(base+"cat-eye",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
 await page.goto(base+"cat-eye");
 const rows=await page.evaluate(async base=>{
  const T=await import(base+"vendor/three.module.js");
  const {makeCat}=await import(base+"garden-cat.js?v=landing154");
  const r=new T.WebGLRenderer({antialias:true});
  const gl=r.getContext(); r.setSize(760,220);
  const camera=new T.OrthographicCamera(-38,38,11,-11,.1,200);
  camera.position.z=130;
  const marker=new Uint8Array(760*4);
  const rows=[];
  for (const coat of ["ginger","silver"]){
    const {root}=makeCat(T,{textures:[],materials:[],coat});
    const eyes=root.getObjectByName("eyes");
    const scene=new T.Scene();
    const sky=new T.HemisphereLight(0xffffff,0xffffff,1);
    const fill=new T.AmbientLight(0xffffff,1);
    scene.add(sky,fill,eyes);
    let pinnae=0,cheeks=0,invalid=0;
    root.traverse(m=>{
      if(m.name==="pinna down")pinnae+=m.geometry.attributes.position.count/3;
      if(m.name==="cheek down")cheeks+=m.geometry.attributes.position.count/3;
      if(m.userData.overcoat)for(const a of Object.values(m.geometry.attributes))if(!a.array.every(Number.isFinite))invalid++;
    });
    for(const light of [1.54,.68,.14]){
      sky.intensity=light;fill.intensity=2-light;
      r.render(scene,camera);
      gl.readPixels(0,97,760,1,gl.RGBA,gl.UNSIGNED_BYTE,marker);
      const widths=[];
      for(const x of [150,610]){
       const dark=i=>marker[4*i]<50&&marker[4*i+1]<50;
       let a=x,b=x;while(a>x-96&&dark(a-1))a--;while(b<x+96&&dark(b+1))b++;
       widths.push((b-a+1)/10);
      }
      rows.push({coat,light,widths,pinnae,cheeks,invalid,gl:gl.getError()});
    }
  }
  return rows;
 },base);
 console.log(JSON.stringify({engine,rows,errors}));
 assert(!errors.length&&rows.every(r=>!r.gl&&!r.invalid));
 for(let i=0;i<6;i+=3)for(let k=0;k<2;k++){
  assert(rows[i].widths[k]>3&&rows[i].widths[k]<7.5);
  assert(rows[i].widths[k]+1.5<rows[i+1].widths[k]&&rows[i+1].widths[k]+1.5<rows[i+2].widths[k]);
 }
}finally{await browser.close()}
