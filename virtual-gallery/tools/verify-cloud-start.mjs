// Node 22.15+. Uses fixture data only. No online service or real draft is accessed.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {registerHooks} from "node:module";
const hooks=registerHooks({load(url,context,next){
  return next(url,url.startsWith("file:") && new URL(url).pathname.endsWith(".js")?
    {...context,format:"module"}:context);
}});
const store=await import("../admin/storage.js");
const {exhibitionCheck}=await import("../admin/exhibition-check.js");
const {hasExhibitionContent,listChanges,requireCatalogue}=await import("../admin/publication.js");
const drive=await import("../admin/cloud.js?v=studio112");
const {bindPreviewSource}=await import("../admin/art-preview.js");
hooks.deregister();

const hash=b=>createHash("sha256").update(b).digest("hex");
const bodies=new Map(), calls=[];
function fixture(id,size=10){
  const bytes=Buffer.alloc(size,id.charCodeAt(0));
  bodies.set(id,bytes.toString("base64"));
  return {$drive:id,type:"image/jpeg",sha:hash(bytes)};
}
const url=ref=>"data:"+ref.type+";base64,"+bodies.get(ref.$drive);
const first=fixture("one",1100000),second=fixture("two"),other=fixture("elsewhere"),broken=fixture("bad"),slow=fixture("slow");
const art=(id,src)=>({id,title:id,src,width:.8,height:1,type:"圖片",libraryState:"collected"});
let source={
  rev:41,
  arts:[art("a",first),art("b",second),art("c",other),art("d",broken),art("e",slow)],
  shows:[{id:"show",title:"書法展",layout:{},ids:["a","b"],playlist:[],status:"已發布"}],
};
let allowSlow,brokenResponse=true,publicFile;
const gate=new Promise(resolve=>allowSlow=resolve);
globalThis.sessionStorage={getItem:k=>k==="vg.google.session"?"test":null,removeItem(){}};
globalThis.location={hash:""};
const json=obj=>Response.json(obj);
globalThis.fetch=async (url,options={})=>{
  const req=options.body?JSON.parse(options.body):{};
  const record=req.op || options.method || "GET";
  calls.push(req.op==="media"?"media:"+req.id:record);
  if(req.op){
    assert.equal(req.key,"test");
    if(req.op==="me")return json({ok:true,user:{owner:false,library:false,layout:true}});
    if(req.op==="read")return json({ok:true,...(req.rev===source.rev?{}:{data:source})});
    if(req.op==="media"){
      if(req.id==="slow")await gate;
      return json({ok:true,base64:req.id==="bad" && brokenResponse?"bWlzbWF0Y2g=":bodies.get(req.id)});
    }
    if(req.op==="save"){
      if(req.rev!==source.rev)return json({ok:false,status:409});
      assert.deepEqual(req.data.arts,source.arts,"layout-only save must preserve exact Drive references");
      assert(!options.body.includes("urn:vg-media:"));
      source=req.data;
      return json({ok:true,rev:source.rev});
    }
    if(req.op==="logout")return json({ok:true});
    assert.fail("unexpected service operation "+req.op);
  }
  if(url.endsWith("/user"))return json({login:"jyunhao914"});
  if(/github\.io$|gallery-private$/.test(url))return json({private:true,permissions:{push:true}});
  assert(url.includes("/contents/virtual-gallery/exhibitions.json"));
  if(options.method==="PUT"){
    publicFile=JSON.parse(Buffer.from(req.content,"base64").toString("utf8"));
    return json({content:{sha:"saved"}});
  }
  return json({sha:publicFile?"saved":"old",encoding:"base64",content:Buffer.from(JSON.stringify(publicFile || [])).toString("base64")});
};

await drive.googleLogin();
const db=await store.state();
assert.deepEqual(calls,["me","read"],"opening a draft must not request originals");
const selected=db.shows[0];
const handle=db.arts[0].src;
assert(store.isPendingMedia(handle));
assert.equal(store.cachedMedia(handle),null);
assert.equal(store.mediaTypeOf(handle),first.type);
assert(!handle.includes(first.$drive));
const matches=await drive.publishedMatcher(url(first));
assert(matches(handle));
assert(!matches("media/other.jpg"));
assert.equal(store.cachedMedia(handle),null);
await assert.rejects(store.post("publish",{id:selected.id,rev:db.rev}),/擁有者/);
selected.title="更名";
db.rev=await store.post("save",db);
assert.equal(db.rev,42);
assert.deepEqual(calls,["me","read","save"]);
assert.equal(await store.latestDraft(),null);
let intersect;
globalThis.IntersectionObserver=class {
  constructor(fn){intersect=fn;}
  observe(){} disconnect(){}
};
const thumb={isConnected:true,setAttribute(){},removeAttribute(){}};
bindPreviewSource(thumb,db.arts[4].src);
intersect([{isIntersecting:false}]);
assert(!calls.includes("media:slow"),"hidden thumbnails should not request originals");
intersect([{isIntersecting:true}]);
assert(calls.includes("media:slow"));
thumb.isConnected=false;
const pending=store.resolveMedia(db.arts[4]);
db.arts[4].src="replacement";
allowSlow();
assert.equal((await pending).src,url(slow));
assert.equal(thumb.src,undefined,"discard a stale preview");
assert.equal(calls.filter(c=>c==="media:slow").length,1);
bindPreviewSource(thumb,db.arts[0].src,{large:true});
thumb.isConnected=true;
assert.equal(db.arts[4].src,"replacement","download must not overwrite a later edit");
const [original,copy]=await Promise.all([store.resolveMedia(handle),store.resolveMedia(db.arts[0])]);
assert.equal(original,url(first));assert.equal(copy.src,original);
assert.equal(thumb.src,original);
bindPreviewSource(thumb,"media/example.webp");
assert.equal(thumb.src,"../media/example.webp");
assert.equal(calls.filter(c=>c==="media:one").length,1);
assert.equal(store.cachedMedia(handle),original);
assert(!store.isPendingMedia(handle));
assert.equal(db.arts[0].src,handle);
const projection=store.exhibition(db,selected);
projection.works[0].galleryOriginal={key:hash(original)};
projection.works[0].src="media/published/sample.webp";
projection.works[1].src=url(second);
const snapshot={source:projection,live:projection,checkedAt:1};
await store.resolveMedia(db.arts[1].src);
assert.equal(store.publicationState(db,selected,snapshot).state,"checking");
await store.checkPublicationMedia(db,selected,snapshot);
assert.equal(store.publicationState(db,selected,snapshot).state,"live");
assert(!calls.includes("media:elsewhere")&&!calls.includes("media:bad"));
source.rev++;
const newer=await store.latestDraft();
assert.equal(newer.data.arts[0].src,handle,"a merge compares stable identities");
await assert.rejects(store.post("save",db),{conflict:true});
store.acceptVersion(newer);
const next=newer.data;
await assert.rejects(store.resolveMedia(next),/校驗/);
brokenResponse=false;
const backup=await store.resolveMedia(next);
assert.equal(backup.arts[3].src,url(broken));
assert(!JSON.stringify(backup).includes("urn:vg-media:"));
await store.login("test");
drive.access.owner=true;
const oneOnly={...next.shows[0],ids:["b"]};
next.shows[0]=oneOnly;
next.rev=await store.post("save",next);
await store.post("publish",{id:oneOnly.id,rev:next.rev});
const output=JSON.stringify(publicFile);
assert(!output.includes("urn:vg-media:")&&!output.includes("$drive")&&!output.includes(original));
assert(output.includes(url(second)));
// A music-only foyer may be published without exposing any private file handle,
// changing the already public gallery, or relaxing the normal room requirements.
const existing=requireCatalogue(publicFile);
const music={...fixture("score"),type:"audio/mpeg"};
source.shows.push({id:"lobby",title:"大廳",layout:{},status:"草稿",ids:[],
  playlist:[music,"media/ambient.mp3"],playlistTitles:["暮色","","unused title"]});
source.shows.unshift({id:"empty",title:"空展間",layout:{},status:"草稿",ids:[],playlist:["media/ambient.mp3"]});
source.rev++;
const fresh=await store.latestDraft();
store.acceptVersion(fresh);
const draft=fresh.data,lobby=draft.shows.at(-1);
assert(hasExhibitionContent(lobby));
assert.deepEqual(exhibitionCheck(draft,lobby).issues,[]);
assert(!hasExhibitionContent({...lobby,playlist:[]}));
assert(!hasExhibitionContent({...lobby,playlist:[""]}));
assert(!hasExhibitionContent({...lobby,playlist:["data:image/png;base64,AAAA"]}));
const ordinary=draft.shows[0];
assert(!hasExhibitionContent(ordinary));
assert(exhibitionCheck(draft,ordinary).issues.some(issue=>issue.kind==="members"));
await assert.rejects(store.post("publish",{id:ordinary.id,rev:draft.rev},null),/請選擇作品/);
assert(!calls.includes("media:score"));
draft.rev=await store.post("publish",{id:lobby.id,rev:draft.rev},null);
const published=requireCatalogue(publicFile);
assert.deepEqual(published.filter(s=>s.id!=="lobby"),existing);
const active=published.find(s=>s.id==="lobby");
assert.deepEqual(active.works,[]);
assert.deepEqual(active.playlist,[url(music),"media/ambient.mp3"]);
assert.deepEqual(active.playlistTitles,["暮色",""]);
assert(!/urn:vg-media:|\$drive|unused title/.test(JSON.stringify(publicFile)));
assert.deepEqual(source.shows.at(-1).playlist[0],music);
assert.equal(store.publicationState(draft,lobby,{source:active,live:active}).state,"live");
lobby.playlistTitles[0]="日光";
const updated=store.exhibition(draft,lobby);
assert.equal(store.publicationState(draft,lobby,{source:active,live:active}).state,"changed");
assert.deepEqual(listChanges({...active,playlistTitles:updated.playlistTitles},active),["更新背景音樂設定"]);
assert(!Object.hasOwn(store.exhibition(draft,{...lobby,playlistTitles:[lobby.playlist[0],music]}),"playlistTitles"));
await drive.driveLogout();
await assert.rejects(store.resolveMedia(handle),/重新開啟/);
console.log("PASS metadata-only startup, permissions, reference-preserving saves, late edits, deduplication, conflicts, verification, export, isolated publication and music-only lobby");
