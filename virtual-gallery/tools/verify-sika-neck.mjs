// Inspect the rendered neck and skull geometry instead of comparing
// animation weights. At each pose, find pairs within 5 mm in skull space
// and measure how sharply the surface normal changes across the join.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"sika-neck-test",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"sika-neck-test");
  const stats=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenDeer}=await import(base+"garden-deer.js");
    const root=new T.Group(),eye=new T.Vector3();
    const step=gardenDeer(T,root,{ground:()=>0,materials:[],textures:[]});
    const deer=root.getObjectByName("garden-deer").children;
    const heads=deer.map(o=>o.getObjectByName("sika-head"));
    for(let i=0;i<200&&heads.some(h=>!h.userData.blenderSurface);i++)
      await new Promise(resolve=>setTimeout(resolve,40));
    if(heads.some(h=>!h.userData.blenderSurface))throw Error("Missing sika surface data");
    const V=()=>new T.Vector3(),p=V(),n=V(),v=V(),q=new T.Quaternion();
    const tests=deer.map((o,id)=>({skin:o.getObjectByName("sika-flank"),head:heads[id],angles:[],turn:0,eat:0,samples:0}));
    for(let frame=0;frame<=370;frame++){
      const a=frame*.035;
      eye.set(38+3.5*Math.sin(a),1,-14+3.45*Math.cos(a));
      if(frame<185)eye.set(37,1,-9);
      step(eye,frame*1000/30,false);
      if(frame%6)continue;
      for(const test of tests){
        const {head,skin,angles}=test;
        const g=skin.geometry,h=head.geometry;
        const normal=g.attributes.normal;
        // The coat ends with independent triangles. Look only at the
        // skin itself, where successive rings share vertices.
        if(!test.surface){
          const uses=new Uint8Array(normal.count);
          for(const index of g.index.array)uses[index]++;
          test.surface=[];
          for(let i=0;i<normal.count;i++)if(uses[i]>1&&g.attributes.uv.getX(i)>.694)test.surface.push(i);
          // The portrait is lofted from the back of the head to the
          // nose. Only its first section can meet the poll.
          let end=0;
          while(end<h.attributes.position.count&&h.attributes.position.getX(end)<.019)end++;
          test.capEnd=end*3;
        }
        q.copy(head.quaternion).invert();
        if(head.position.y<.55)test.eat++;
        if(Math.abs(head.rotation.y)>.43)test.turn++;
        const skull=h.attributes.position.array;
        const before=angles.length;
        for(const i of test.surface){
          skin.getVertexPosition(i,p).sub(head.position).applyQuaternion(q).divide(head.scale);
          if(p.x<-.12||p.x>.012)continue;
          let best=.005**2,key=-1;
          for(let j=0;j<test.capEnd;j+=3){
            const dx=skull[j]-p.x;
            if(dx*dx>best)continue;
            const d=dx*dx+(skull[j+1]-p.y)**2+(skull[j+2]-p.z)**2;
            if(d<best){key=j/3;best=d;}
          }
          if(key<0)continue;
          n.fromBufferAttribute(normal,i);
          g.morphAttributes.normal.forEach((attr,j)=>n.addScaledVector(v.fromBufferAttribute(attr,i),skin.morphTargetInfluences[j]));
          n.applyQuaternion(q).multiply(head.scale).normalize();
          v.fromBufferAttribute(h.attributes.normal,key);
          angles.push(n.angleTo(v)*180/Math.PI);
        }
        if(angles.length>before)test.samples++;
      }
    }
    // Frozen motion must be reversible across the detail boundary.
    eye.set(37,1,-10);
    step(eye,12600,true);
    const snap=()=>tests.map(({skin})=>skin.geometry.attributes.position.array.slice());
    const near=snap();
    eye.x=25;
    step(eye,12600,true);
    eye.x=37;
    step(eye,12600,true);
    snap().forEach((p,i)=>{
      if(p.some((x,j)=>!Number.isFinite(x)||Math.abs(x-near[i][j])>.00001))throw Error("neck jumps on detail refresh");
    });
    return tests.map(({angles,turn,eat,samples})=>{
      angles.sort((a,b)=>a-b);
      return {turn,eat,samples,count:angles.length,median:angles[angles.length>>1],p90:angles[Math.floor(angles.length*.9)],max:angles.at(-1)};
    });
  },base);
  console.log(engine,stats);
  assert.equal(stats.length,3);
  for(const s of stats){
    assert.ok(s.turn>4&&s.eat>0,"each animal should turn and feed");
    assert.ok(s.samples===62&&s.count>700,"missing skin contact at the poll");
    assert.ok(s.median<10&&s.p90<28&&s.max<60,"sharp edge between cheek and neck");
  }
}finally{await browser.close();}
