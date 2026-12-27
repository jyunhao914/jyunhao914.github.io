// Node 22.15+. Prove the public header and the full room data reserve the
// same footprint even with rotated frames, custom plans and split shows.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {registerHooks} from "node:module";
const hooks=registerHooks({load(url,ctx,next){
  return next(url,url.startsWith("file:") && new URL(url).pathname.endsWith(".js")?{...ctx,format:"module"}:ctx);
}});
const {arcadePlan}=await import("../arcade-plan.js?v=walk120");
const {packCatalogue,roomsOf,withoutDirectory}=await import("../visitor-catalogue.js?v=pass190");
const {connectWalk}=await import("../lower-walk.js?v=atrium162");
hooks.deregister();
const source=JSON.parse(await readFile(new URL("../exhibitions.json",import.meta.url)));
function layout(data){
  return arcadePlan(data.filter(s=>!s.unlisted && s.id!=="lobby").map(show=>({show,title:show.title,sections:roomsOf(show)})));
}
const current=withoutDirectory(source);
const initial=layout(current);
assert.deepEqual(layout(source[0]._galleryDirectory),initial);
const template=current.find(s=>s.id==="permanent").works[0];
const additions=Array.from({length:100},(_,i)=>{
  const name="新展區 "+i;
  return {id:"show-"+i,title:name,spaces:{[name]:{width:5+i%17,depth:8+i%7,height:4,items:[]}},
    works:[0,2].map(wall=>({...template,id:i+"-"+wall,room:name,wall,width:1+i%8,x:i%4-2,y:1.75,rotate:i%20}))};
});
const full=[...current,...additions];
const plan=layout(full);
assert.deepEqual(layout(JSON.parse(packCatalogue(full))[0]._galleryDirectory),plan);
assert.deepEqual(plan.doors.slice(0,initial.doors.length),initial.doors);
assert.equal(plan.doors.length,initial.doors.length+100);
assert(plan.back<initial.back);
const interior={constrainLobbyStep:(x,z,u,v)=>({x:u,z:v}),lobbyRoute:()=>[]};
const walk=connectWalk(interior,()=>plan);
for(const side of [-1,1]){
  let edge=side>0?-14.9:Infinity;
  for(const door of plan.doors.filter(d=>d.side===side)){
    const {x,z,bounds}=door;
    assert(z>plan.back+1.1 && z<plan.front-1.1);
    assert(bounds.south<=edge-.7 && bounds.north<z-1.1 && bounds.south>z+1.1);
    edge=bounds.north;
    if(door.cinema)continue;
    const point={x:x-side*.25,z};
    assert.equal(walk.crossing(point,side),door);
    assert(!walk.crossing(point,-side));
    assert(!walk.crossing({...point,z:z+1.18},side));
    assert(interior.lobbyRoute({x:2.8,z:-13.5},point));
  }
}
console.log("PASS",plan.doors.length,"doors, reserved footprints, publication, return routes, thresholds");
