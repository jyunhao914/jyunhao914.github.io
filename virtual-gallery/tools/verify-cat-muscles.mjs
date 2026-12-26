// Exercise the rendered geometry on a kerb, through a bend and into a stop.
// Distances below are in the rig's millimetres, before the 1:1000 scene scale.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  await page.route(base+"muscles",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"muscles");
  const results=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {makeCat}=await import(base+"garden-cat.js");
    const rows=[];
    for(const coat of ["ginger","silver"]){
      const {root,pose,gait}=makeCat(T,{coat,materials:[],textures:[],floor:(_,z)=>z<1.85?0:-.089});
      const back=root.getObjectByName("coat"),legs=[];
      root.traverse(o=>{if(o.name.endsWith(" paw"))legs.push(o.geometry.attributes.position);});
      // Find a matched left/right pair of skin points at the scapular crests.
      const vertex=new T.Vector3(),{position:pos,uv}=back.geometry.attributes;
      // The longitudinal texture coordinate increases over the skin
      // rings. The short hairs appended to this mesh are separate.
      let limit=1;
      while(limit<pos.count&&uv.getY(limit)>=uv.getY(limit-1))limit++;
      const pair=[-1,1].map(side=>{
        const target=new T.Vector3(side*30,301,105);
        let nearest=Infinity,index;
        for(let i=0;i<limit;i++){
          const d=vertex.fromBufferAttribute(pos,i).distanceToSquared(target);
          if(d<nearest){nearest=d;index=i;}
        }
        return index;
      });
      const height=()=>back.getVertexPosition(pair[0],vertex).y-back.getVertexPosition(pair[1],vertex).y;
      const neutral=height();
      for(const fps of [15,30,60]){
        root.position.set(0,0,0);
        root.rotation.y=0;
        pose(0,0,0,0,true);
        let fore=Infinity,hind=Infinity,raised=0,lowered=0,stopped=0;
        for(let n=1;n<=fps*7;n++){
          const t=n/fps,speed=t<=4?.78:t<=5?.39:0;
          root.rotation.y=1.58*T.MathUtils.smoothstep(t,4,5.3);
          root.position.z+=Math.cos(root.rotation.y)*speed/fps;
          root.position.x+=Math.sin(root.rotation.y)*speed/fps;
          pose(t,0,speed,.07,false);
          const shift=height()-neutral;
          if(t<4){
            raised=Math.max(raised,shift);
            lowered=Math.min(lowered,shift);
          }
          if(t>6.5)stopped=Math.max(stopped,Math.abs(shift));
          // Measure thickness perpendicular to the deformed centreline.
          // A horizontal ring can look wide but collapse to a sliver when
          // the underlying bone swings close to horizontal.
          legs.forEach((p,i)=>{
            const front=i<2;
            for(let j=front?15:13;j<=(front?20:17);j++){
              const a=19*j,b=a+9;
              const dy=p.getY(a-19)+p.getY(b-19)-p.getY(a+19)-p.getY(b+19);
              const dz=p.getZ(a-19)+p.getZ(b-19)-p.getZ(a+19)-p.getZ(b+19);
              const width=((p.getZ(b)-p.getZ(a))*dy-(p.getY(b)-p.getY(a))*dz)/Math.hypot(dy,dz);
              if(front)fore=Math.min(fore,width);
              else hind=Math.min(hind,width);
            }
          });
        }
        rows.push({coat,fps,fore,hind,raised,lowered,stopped,rest:gait.feet.every(f=>f.planted)});
      }
    }
    return rows;
  },base);
  console.log(JSON.stringify({engine,results}));
  for(const r of results){
    assert(r.fore>12&&r.hind>12,"A flexing limb collapsed");
    assert(r.raised>8&&r.lowered< -8,"The scapulae did not alternate");
    assert(r.stopped<2&&r.rest,"The shoulders failed to settle");
  }
}finally{await browser.close();}
