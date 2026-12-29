// node tools/verify-parterre.mjs http://127.0.0.1:20283/virtual-gallery/ [webkit]
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  await page.route(base+"parterre-test",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"parterre-test");
  const result=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {blossomTrees}=await import(base+"garden-blossom.js");
    const {lawnGeometry,ground}=await import(base+"perimeter-garden.js");
    const {meadow}=await import(base+"living-lawn.js");
    const root=new T.Group(),stones=[],textures=[],barriers=[];
    const kit={ground,materials:[],textures,barriers,trees:[],beds:[],
      daylight:{uniforms:{}},parkShadows:{},turf:lawnGeometry(T),pathCenter:()=>0,pathWidth:()=>3,
      pale:"stone",block(m,x,y,z,width,h,depth){if(m==="stone")stones.push({x,z,width,depth});}};
    blossomTrees(T,root,kit);
    const beds=barriers.filter(b=>b.height===.18);
    const move=meadow(T,root,kit);
    move(new T.Vector3(40,1.6,-24.5));
    const {data,width}=textures.find(t=>t.name==="Garden verges").image;
    const wear=(x,z)=>data[Math.floor((z+50)*width/64)*width+Math.floor((x-16)*width/64)];
    const roots=[];
    for(const {geometry:g} of root.getObjectByName("nearby-grasses").children){
      const {clump}=g.attributes;
      for(let i=0;i<g.instanceCount;i++){
        const x=clump.getX(i),z=clump.getZ(i);
        if(x>31 && x<50 && Math.abs(z+24.5)<4)roots.push([x,z]);
      }
    }
    const blocked=[...stones,...beds].filter(b=>roots.some(([x,z])=>
      Math.abs(x-b.x)<b.width/2 && Math.abs(z-b.z)<b.depth/2));
    // Sample the actual paving ends and the grass immediately behind each bed.
    const ends=stones.filter(b=>Math.abs(b.z+24.5)>2.9);
    const profiles=ends.map(b=>[-.24,0,.32].map(d=>
      wear(b.x,b.z+Math.sign(b.z+24.5)*(b.depth/2+d))));
    const fringes=beds.map(b=>roots.filter(([x,z])=>Math.abs(x-b.x)<b.width*.4 &&
      Math.abs(z-b.z-Math.sign(b.z+24.5)*(b.depth/2+.36))<.19).length);
    // Clover shares individual grass roots and must keep the same
    // distribution after crossing a tile boundary or returning from orbit.
    const leaves=root.getObjectByName("meadow-clover"),heads=root.getObjectByName("clover-blossoms");
    const plotSeeds=()=>{
      const seeds=new Set();
      for(const {geometry:g} of root.getObjectByName("nearby-grasses").children){
        const {clump}=g.attributes;
        for(let i=0;i<g.instanceCount;i++)seeds.add([clump.getX(i),clump.getY(i),clump.getZ(i)].join());
      }
      return seeds;
    };
    function anchors({geometry:g}){
      const a=g.attributes.anchor;
      if(g.instanceCount>=a.count)throw Error("clover buffer full");
      return Array.from({length:g.instanceCount},(_,i)=>[a.getX(i),a.getY(i),a.getZ(i)].join());
    }
    // A triangle may not bridge two blades when the age-dependent strips
    // use different numbers of segments. Keep the original per-seed budget.
    const patch=root.getObjectByName("grass-blades").geometry;
    const {blade,position,tone}=patch.attributes;
    const tips=Array.from({length:blade.count},(_,i)=>blade.getX(i)).filter(t=>t===1).length;
    if(position.count!==tips*5 || patch.index.count!==tips*9)throw Error("blade budget");
    for(let i=0;i<patch.index.count;i+=3){
      const [a,b,c]=patch.index.array.subarray(i,i+3);
      if(Math.max(a,b,c)>=position.count || tone.getX(a)!==tone.getX(b) || tone.getX(a)!==tone.getX(c))
        throw Error("disconnected grass blade");
      const tri=new T.Triangle().setFromAttributeAndIndices(position,a,b,c);
      if(!(tri.getArea()>1e-8))throw Error("collapsed blade");
    }
    // Recycling a plot must reproduce its heights, colour and orientation
    // for both the distant cutouts and the blades visible up close.
    const dense=root.getObjectByName("nearby-grasses").children.reduce((a,b)=>
      a.geometry.instanceCount>b.geometry.instanceCount?a:b);
    const traits=[dense,...dense.children].flatMap(({geometry:g})=>
      ["clump","straw"].map(k=>{
        const current=()=>g.attributes[k].array.subarray(0,4*g.instanceCount);
        return {current,initial:current().slice()};
      }));
    const seeds=plotSeeds(),first=anchors(leaves),flowers=anchors(heads);
    const offSoil=first.filter(x=>!seeds.has(x)),freeHeads=flowers.filter(x=>!first.includes(x));
    move(new T.Vector3(-20,1.6,8));
    const throughSeat=[...plotSeeds()].filter(x=>{
      const [u,,v]=x.split(",").map(Number);
      return Math.abs(u+20)<.66 && Math.abs(v-8)<1.76;
    });
    move(new T.Vector3(40,8,-24.5));
    if(leaves.visible || heads.visible)throw Error("clover still drawn from above");
    move(new T.Vector3(40,1.6,-24.5));
    if(!leaves.visible || !heads.visible || anchors(leaves).join()!==first.join())throw Error("clover moved");
    for(const {current,initial} of traits){
      const after=current();
      if(initial.length!==after.length || !initial.every((v,i)=>v===after[i]))
        throw Error("grass changed after returning");
    }
    return {tips,stones:stones.length,blocked,profiles,fringes,clover:first.length,flowers:flowers.length,
      offSoil,freeHeads,throughSeat};
  },base);
  assert.equal(result.tips,mobile?10:16);
  assert(result.clover>0 && result.flowers>0 && result.flowers<result.clover);
  assert.deepEqual([...result.offSoil,...result.freeHeads,...result.throughSeat],[]);
  assert.equal(result.stones,86);
  assert.deepEqual(result.blocked,[]);
  assert.equal(result.profiles.length,6);
  for(const [inside,edge,outside] of result.profiles)assert(inside>220 && edge<inside && edge>outside && outside<10);
  assert.equal(result.fringes.length,8);
  assert(result.fringes.every(n=>n>0),"missing grass behind a flower bed");
  console.log("PASS",engine,result);
}finally{await browser.close();}
