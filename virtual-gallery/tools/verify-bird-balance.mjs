// Check balance, hop physics, overhead shadow visibility and pause stability.
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"flock-balance",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"flock-balance");
  const checks=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenFlock}=await import(base+"garden-flock.js");
    const checks=[];
    function assert(ok,message){if(!ok)throw Error(message || "Invalid bird geometry");}
    for(const fps of [15,30,60]){
      const root=new T.Group(),observer=new T.Vector3();
      const flock=gardenFlock(T,root,{materials:[],textures:[]});
      const roost=root.getObjectByName("garden-dovecote").position;
      const birds=root.getObjectsByProperty("name","garden-pigeon")
        .concat(root.getObjectsByProperty("name","garden-sparrow"));
      const shadow=root.getObjectByName("flock-contact");
      const {position:points,color}=shadow.geometry.attributes;
      // The production mesh is intentionally ignored by picking. Test
      // the same triangle winding and side using Three's stock raycast.
      const ray=new T.Raycaster(),centre=new T.Vector3(),vertex=new T.Vector3();
      const history=new Map();
      let hits=0,support=0,hops=0,maxGError=0,lean=0;
      for(let n=0;n<19*fps;n++){
        const t=n/fps;
        observer.set(roost.x+.2,1.6,roost.z+(t>3 && t<6?2.14:6.14));
        flock(observer,t*1000,false);
        root.updateMatrixWorld();
        if(n===0){
          assert(shadow.visible,"Missing contact shadow");
          shadow.geometry.computeBoundingSphere();
          for(let i=0;i<points.count;i+=4){
            centre.fromBufferAttribute(points,i).lerp(vertex.fromBufferAttribute(points,i+3),.5);
            ray.ray.origin.copy(centre);ray.ray.origin.y+=.3;
            ray.ray.direction.set(0,-1,0);
            const intersections=[];
            T.Mesh.prototype.raycast.call(shadow,ray,intersections);
            if(intersections.some(h=>h.faceIndex>>1===i/4))hits++;
          }
        }
        for(const [index,bird] of birds.entries()){
          const w=bird.morphTargetInfluences;
          if(bird.name==="garden-pigeon" && (w[8]>.004||w[11]>.004)){
            // Two opposite points on the crop ring give the actual
            // centre of the chest in the deformed local rig.
            const chest=.5*(bird.getVertexPosition(128,vertex).x+bird.getVertexPosition(144,vertex).x);
            assert(chest*(w[8]-w[11])>0,"Mass shifted over raised foot");
            const left=color.getW(index*12+4),right=color.getW(index*12+8);
            assert((right-left)*(w[8]-w[11])>0,"Foot shadow detached");
            lean=Math.max(lean,Math.abs(chest));
            support++;
          }
          const y=bird.position.y;
          if(bird.name!=="garden-sparrow"||bird.userData.behavior!=="forage"||y<=-.001){
            history.delete(bird);
            continue;
          }
          const h=history.get(bird)||[];
          if(h.length===2){
            maxGError=Math.max(maxGError,Math.abs((h[0]-2*h[1]+y)*fps*fps+9.81));
            hops++;h.shift();
          }
          h.push(y);history.set(bird,h);
        }
        if(n%5===0){
          const pose=()=>JSON.stringify(birds.map(b=>[b.position,b.quaternion,b.morphTargetInfluences]));
          const before=pose();
          flock(observer,t*1000,true);
          assert(before===pose(),"Paused pose drifted");
        }
      }
      assert(hits===33,"Shadow triangles invisible from above");
      assert(support && lean>.006,"Missing alternating support");
      assert(hops && maxGError<1e-7,"A hop accelerated above or below gravity");
      checks.push({fps,hits,support,leanMm:+(lean*1000).toFixed(2),hopSamples:hops,maxGError});
    }
    return checks;
  },base);
  console.table(checks);
}finally{await browser.close();}
