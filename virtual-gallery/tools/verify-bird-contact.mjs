// Project real toe tips into the contact atlas. Includes left and right
// feet, narrow and wide stances, turns, both perches and the feeding court.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  await page.goto(new URL("exhibitions.json",base).href);
  const result=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {gardenFlock}=await import("./garden-flock.js");
    const root=new T.Group(),eye=new T.Vector3(),v=new T.Vector3();
    const frame=gardenFlock(T,root,{materials:[],textures:[]});
    const centre=root.getObjectByName("garden-dovecote").position;
    const shadow=root.getObjectByName("flock-contact");
    const {position:quad,uv,color}=shadow.geometry.attributes;
    const {data,width,height}=shadow.material.map.image;
    const birds=root.getObjectsByProperty("name","garden-pigeon")
      .concat(root.getObjectsByProperty("name","garden-sparrow"));
    const atlas=new Map();
    function toes(g){
      if(atlas.has(g))return atlas.get(g);
      const a=g.attributes.position;
      const select=(x,z)=>{
        let best=.001,index=-1;
        for(let i=0;i<a.count;i++){
          const d=Math.hypot(a.getX(i)-x,a.getY(i)-.00034,a.getZ(i)-z);
          if(d<best){best=d;index=i;}
        }
        if(index<0)throw Error("Missing claw tip");
        return index;
      };
      const feet=[-1,1].map(s=>[select(.020*s,.04),select(.018*s,-.019),
        select(.005*s,.028),select(.035*s,.028)]);
      atlas.set(g,feet);
      return feet;
    }
    function coordinate(i){
      const x=quad.getX(i),z=quad.getZ(i);
      return ((x-ax)*(v.x-ax)+(z-az)*(v.z-az))/((x-ax)**2+(z-az)**2);
    }
    let ax,az,minimum=1,contact=0,swing=0,minCurl=Infinity;
    const ledges=new Set(),checked=new Set();
    for(let i=0;i<60*14;i++){
      eye.copy(centre);eye.z+=i>145&&i<355?2.14:6.14;eye.y=1.6;
      frame(eye,i*1000/60,false);
      root.updateMatrixWorld(true);
      for(const [j,bird] of birds.entries()){
        if(bird.userData.behavior==="flight"||bird.morphTargetInfluences[14]>0)continue;
        const feet=toes(bird.geometry);
        for(let side=0;side<2;side++){
          const k=j*12+4+4*side;
          const lift=bird.morphTargetInfluences[8+3*side];
          if(lift>.015){
            const front=bird.getVertexPosition(feet[side][0],v).y;
            const back=bird.getVertexPosition(feet[side][1],v).y;
            minCurl=Math.min(minCurl,back-front);
            swing++;
          }
          if(lift>0)continue;
          ax=quad.getX(k);az=quad.getZ(k);
          for(const tip of feet[side]){
            bird.getVertexPosition(tip,v).applyMatrix4(bird.matrixWorld);
            if(Math.abs(v.y-quad.getY(k))>.0006)throw Error("Foot above or through contact plane");
            const u=uv.getX(k)+coordinate(k+1)*(uv.getX(k+1)-uv.getX(k));
            const t=uv.getY(k)+coordinate(k+2)*(uv.getY(k+2)-uv.getY(k));
            const alpha=data[4*(Math.floor(u*width)+Math.floor(t*height)*width)+3]/255;
            minimum=Math.min(minimum,alpha*color.getW(k));
            ledges.add(quad.getY(k));
            checked.add(bird);
            contact++;
          }
        }
      }
    }
    return {contact,minimum,swing,minCurl,birds:checked.size,levels:ledges.size};
  });
  console.log(engine,result);
  assert.equal(result.birds,11);
  assert.equal(result.levels,3);
  assert(result.contact>10000&&result.minimum>.59,"Toe separated from its contact shadow");
  assert(result.swing>100&&result.minCurl>.002,"Toes not flexing through the swing");
}finally{await browser.close();}
