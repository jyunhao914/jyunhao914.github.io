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
      const back=root.getObjectByName("coat"),paws=[];
      root.traverse(o=>{if(o.name.endsWith(" paw"))paws.push(o);});
      const legs=paws.map(o=>o.geometry.attributes.position);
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
      // Beyond the leg rings are the pad and four toes. Follow the same
      // vertices throughout recovery so a shear cannot imitate a roll.
      const other=new T.Vector3();
      const pads=legs.map((p,id)=>{
        let heel=19*(id<2?28:31),toe=heel;
        for(let i=heel;i<p.count;i++){
          if(p.getY(i)>=18)continue;
          if(p.getZ(i)>p.getZ(toe))toe=i;
          if(p.getZ(i)<p.getZ(heel))heel=i;
        }
        const length=()=>vertex.fromBufferAttribute(p,toe).distanceTo(other.fromBufferAttribute(p,heel));
        return {length,rest:length(),heel,toe};
      });
      for(const fps of [15,30,60]){
        root.position.set(0,0,0);
        root.rotation.y=0;
        pose(0,0,0,0,true);
        let fore=Infinity,hind=Infinity,raised=0,lowered=0,stopped=0;
        let stretch=0,elbow=0,knee=0,hock=0,dropSpeed=0,frameSpeed=0,hindSpeed=0,toeGap=Infinity;
        // Sample at the same 33 ms interval at 30 and 60 fps. Use
        // one full frame when the display rate drops below 30.
        const windowSize=Math.max(1,fps/30);
        const last=gait.feet.map(f=>f.y);
        const history=Array.from({length:windowSize},()=>gait.feet.map(f=>f.y));
        for(let n=1;n<=fps*7;n++){
          const t=n/fps,speed=t<=4?.78:t<=5?.39:0;
          root.rotation.y=1.58*T.MathUtils.smoothstep(t,4,5.3);
          root.position.z+=Math.cos(root.rotation.y)*speed/fps;
          root.position.x+=Math.sin(root.rotation.y)*speed/fps;
          pose(t,0,speed,.07,false);
          // Bound the speed of each descending paw.
          // A kerb must not add a second lift that vanishes all at once.
          const before=history[n%windowSize];
          if(t<4)for(let k=0;k<4;k++){
            const y=gait.feet[k].y;
            if(k<2){
              dropSpeed=Math.max(dropSpeed,(before[k]-y)*fps/windowSize);
              frameSpeed=Math.max(frameSpeed,(last[k]-y)*fps);
            }else{
              hindSpeed=Math.max(hindSpeed,(last[k]-y)*fps);
              // On this straight walk the hind toes follow the front heel
              // in the same track. Compare the skin in the rig's frame.
              const front=legs[k-2].getZ(pads[k-2].heel)+paws[k-2].position.z;
              const hind=legs[k].getZ(pads[k].toe)+paws[k].position.z;
              toeGap=Math.min(toeGap,front-hind);
            }
            last[k]=before[k]=y;
          }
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
            if(!gait.feet[i].planted){
              stretch=Math.max(stretch,Math.abs(pads[i].length()-pads[i].rest));
            }
            // Local bend between adjacent ring centres in the sagittal
            // plane. A pronounced kink here is a seam, not a joint angle.
            const y=j=>p.getY(19*j)+p.getY(19*j+9);
            const z=j=>p.getZ(19*j)+p.getZ(19*j+9);
            for(let j=9;j<=(front?15:21);j++){
              const dy=y(j-1)-y(j),dz=z(j-1)-z(j);
              const uy=y(j)-y(j+1),uz=z(j)-z(j+1);
              const angle=Math.atan2(Math.abs(dy*uz-dz*uy),dy*uy+dz*uz)*180/Math.PI;
              if(front)elbow=Math.max(elbow,angle);
              else if(j<=15)knee=Math.max(knee,angle);
              else hock=Math.max(hock,angle);
            }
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
        rows.push({coat,fps,fore,hind,dropSpeed,frameSpeed,hindSpeed,toeGap,stretch,elbow,knee,hock,raised,lowered,stopped,rest:gait.feet.every(f=>f.planted)});
      }
    }
    return rows;
  },base);
  console.log(JSON.stringify({engine,results}));
  for(const r of results){
    assert(r.dropSpeed<1.65,"Forepaw dropped too abruptly on the kerb");
    assert(r.frameSpeed<1.55,"Single-frame forepaw snap");
    assert(r.hindSpeed<1.55,"Single-frame hind paw snap");
    assert(r.toeGap>0,"Hind toes crossed the heel of a forepaw");
    assert(r.stretch<.01,"Toe roll stretched the pad");
    assert(r.elbow<42&&r.knee<33&&r.hock<50,"Sharp fold at a limb joint");
    assert(r.fore>12&&r.hind>12,"A flexing limb collapsed");
    assert(r.raised>8&&r.lowered< -8,"The scapulae did not alternate");
    assert(r.stopped<2&&r.rest,"The shoulders failed to settle");
  }
}finally{await browser.close();}
