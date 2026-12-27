// Exercise the production morph rig at mobile, desktop and low frame rates.
// Use actual toe vertices, since checking the body path misses foot sliding.
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"flock-test",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"flock-test");
  const checks=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenFlock}=await import(base+"garden-flock.js");
    const {feedingGround}=await import(base+"dovecote-site.js");
    const checks=[];
    function assert(ok,message){if(!ok)throw Error(message || "Invalid bird geometry");}
    function landmarks(mesh){
      const a=mesh.geometry.attributes.position;
      const toes=[-1,1].map(sign=>{
        let best=-Infinity,index=-1;
        for(let i=0;i<a.count;i++){
          if(a.getY(i)>.0006 || Math.sign(a.getX(i))!==sign)continue;
          if(a.getZ(i)>best){best=a.getZ(i);index=i;}
        }
        assert(index>=0);
        return {index,previous:null};
      });
      let tip=0;
      for(let i=1;i<a.count;i++)if(a.getZ(i)>a.getZ(tip))tip=i;
      return {mesh,toes,tip,previous:mesh.position.clone()};
    }

    for(const fps of [15,30,60]){
      const root=new T.Group(),observer=new T.Vector3();
      const barriers=[];
      const flock=gardenFlock(T,root,{materials:[],textures:[],barriers});
      const roost=root.getObjectByName("garden-dovecote").position;
      assert(roost.x>19.3 && roost.x<28.7 && roost.z<0,"Dovecote left its eastern garden");
      assert(barriers.some(b=>b.x===roost.x && b.z===roost.z),"Missing roost barrier");
      const pigeons=root.getObjectsByProperty("name","garden-pigeon");
      const sparrows=root.getObjectsByProperty("name","garden-sparrow");
      const birds=[...pigeons,...sparrows].map(landmarks);
      const point=new T.Vector3(),beat=new Set(),airborne=new Set(),landed=new Set();
      let maxYaw=0,separation=Infinity;
      let low=1,minFoot=1,miss=0;
      let movement=0,planted=0,hops=0,minBill=1,grounded=0,launch=0;
      for(let n=0;n<19*fps;n++){
        const t=n/fps;
        observer.set(roost.x+.2,1.6,roost.z+(t>3 && t<6?2.14:6.14));
        flock(observer,n*1000/fps,false);
        root.updateMatrixWorld();
        for(const [index,{mesh,toes,tip,previous}] of birds.entries()){
          const w=mesh.morphTargetInfluences;
          assert(w.every(Number.isFinite));
          const dx=mesh.position.x-previous.x,dz=mesh.position.z-previous.z;
          previous.copy(mesh.position);
          // Measure facing during powered travel, excluding the initial
          // push-off and the final low-speed turn onto the shelf.
          if(w[0]>.8 && Math.hypot(dx,dz)*fps>2){
            const error=Math.atan2(dx,dz)-mesh.rotation.y;
            maxYaw=Math.max(maxYaw,Math.abs(Math.atan2(Math.sin(error),Math.cos(error))));
          }
          for(let j=0;j<index;j++){
            const peer=birds[j].mesh;
            const spacing=peer.position.distanceTo(mesh.position)/(peer.scale.x+mesh.scale.x);
            assert(spacing>.18,"Birds occupying the same space");
            if(w[0]>.8 && peer.morphTargetInfluences[0]>.8)separation=Math.min(separation,spacing);
          }
          const y=mesh.position.y;
          const floor=[-.001,1.492,1.945].find(h=>Math.abs(y-h)<1e-9);
          // Look for wing, tail and body clipping near the walk.
          if(y<.36){
            const pos=mesh.geometry.attributes.position;
            for(let i=0;i<pos.count;i+=17){
              mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
              low=Math.min(low,point.y+.001);
            }
          }
          if(w[0]>.8){
            airborne.add(mesh);beat.add(Math.sign(w[1]));
          }
          if(floor!==undefined && airborne.has(mesh))landed.add(mesh);
          if(floor===-.001){
            assert(feedingGround(mesh.position.x,mesh.position.z,.952),"Bird walked off its feeding court");
            const height=mesh.getVertexPosition(tip,point).applyMatrix4(mesh.matrixWorld).y-floor;
            minBill=Math.min(minBill,height);
          }
          if(sparrows.includes(mesh) && mesh.userData.behavior==="forage" && y>0)hops++;
          let count=0;
          for(const foot of toes){
            mesh.getVertexPosition(foot.index,point).applyMatrix4(mesh.matrixWorld);
            minFoot=Math.min(minFoot,point.y+.001);
            // The foremost low claw vertex sits inside the rounded tip.
            if(floor===undefined || point.y-floor>.00055){
              foot.previous=null;
              continue;
            }
            count++;
            if(foot.previous){
              movement=Math.max(movement,point.distanceTo(foot.previous));
              planted++;
            }
            foot.previous=point.clone();
          }
          if(floor!==undefined){
            if(count>0)grounded++;else miss++;
            if(w[0]>0)launch++;
          }
        }
      }
      assert(birds.length===11 && landed.size===birds.length,"Missed landing");
      assert(beat.has(-1) && beat.has(1) && launch && hops,"Missing gait or stroke");
      assert(!miss && grounded && planted,"No support during ground contact");
      assert(minBill>=0 && minBill<.001,"Bill misses the ground or goes through it");
      assert(minFoot>=0 && low>=0,"Clipping through paving");
      assert(movement<.00055,"Planted claw moved over 0.55 mm");
      assert(maxYaw<.65,"Moving across the flight path");
      assert(Number.isFinite(separation)&&separation>.31,"Insufficient space between open wings");
      checks.push({fps,planted,slipMm:+(movement*1000).toFixed(4),hops,grounded,launch,
        billMm:+(minBill*1000).toFixed(4),landed:landed.size,maxYawDeg:+(maxYaw*180/Math.PI).toFixed(1),
        separation:+separation.toFixed(3)});
    }
    return checks;
  },base);
  console.table(checks);
}finally{await browser.close();}
