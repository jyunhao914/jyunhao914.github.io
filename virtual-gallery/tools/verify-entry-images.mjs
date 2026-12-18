// Run with Node 22.15+ from virtual-gallery. No network or publication is involved.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {registerHooks} from "node:module";
// The site has no package.json. Its .js files are browser ES modules, even
// when the parent workspace opts in to CommonJS.
const hooks=registerHooks({load(url,context,next){
  if(url.startsWith("file:") && new URL(url).pathname.endsWith(".js"))
    return next(url,{...context,format:"module"});
  return next(url,context);
}});
const {splitImages,comparisonView}=await import("../admin/public-images.js?v=stairs115");
const {packCatalogue,withoutDirectory,rememberWallImage,rememberReadingImage,rememberWallThumbnail,fetchDirectory,fetchShow}=await import("../visitor-catalogue.js?v=speed105");
hooks.deregister();

const data=(value,count)=>"data:image/webp;base64,"+Buffer.alloc(count,value).toString("base64");
const src=data(1,1250000),wall=data(2,89000),reading=data(3,215000),thumb=data(4,8000);
const exhibition=id=>{
  const work={id:"sample",title:"測試",type:"圖片",room:id,src};
  rememberWallImage(work,wall);
  rememberReadingImage(work,reading);
  rememberWallThumbnail(work,thumb);
  return {id,title:id,works:[work]};
};
const shows=[exhibition("甲"),exhibition("乙")];
const {items,add,remove}=await splitImages(shows,[]);
assert.equal(remove.length,0);
assert.equal(add.size,3);
const raw=packCatalogue(items);
assert(raw.length<25000 && !raw.includes(wall) && !raw.includes(reading));
const read=withoutDirectory(JSON.parse(raw));
assert.deepEqual(read.map(comparisonView),shows.map(comparisonView));
const again=await splitImages([shows[0],read[1]],read);
assert.equal(again.add.size,0);
assert.equal(packCatalogue(again.items),raw);
assert.deepEqual((await splitImages([read[1]],read)).remove,[]);
assert.deepEqual(new Set((await splitImages([],read)).remove),new Set(add.keys()));
const previousFetch=globalThis.fetch;
async function verify(text,range){
  const bytes=Buffer.from(text);
  const requests=[];
  globalThis.fetch=async(url,options)=>{
    requests.push(url.pathname);
    if(!url.pathname.endsWith("/exhibitions.json")){
      const payload=add.get("virtual-gallery/media/published/"+url.pathname.split("/").at(-1));
      assert(payload);
      return new Response(Buffer.from(payload,"base64"));
    }
    if(!range)return new Response(bytes);
    const [,from,to]=options.headers.Range.match(/^bytes=(\d+)-(\d+)$/);
    const end=Math.min(Number(to),bytes.length-1);
    return new Response(bytes.subarray(+from,end+1),{status:206,headers:{
      "ETag":'"mock"',"Content-Range":"bytes "+from+"-"+end+"/"+bytes.length,
    }});
  };
  const directory=await fetchDirectory();
  const display=[];
  for(const row of directory.shows){
    const {show}=await fetchShow(directory,row);
    assert.equal(show.id,row.id);
    display.push(show);
  }
  assert(requests.every(path=>path.endsWith("/exhibitions.json")));
  return display;
}
try{
  for(const range of [true,false]){
    const display=await verify(raw,range);
    for(const {works:[work]} of display){
      assert.equal(work.preview,thumb);
      assert.equal(add.get("virtual-gallery/"+work.src),wall.split(",")[1]);
      assert.equal(add.get("virtual-gallery/"+await work.loadReading()),reading.split(",")[1]);
      const controller=new AbortController();
      const url=await work.loadOriginal(controller.signal);
      assert.equal(Buffer.from(await (await previousFetch(url)).arrayBuffer()).toString("base64"),src.split(",")[1]);
      controller.abort();
    }
    const current=await readFile(new URL("../exhibitions.json",import.meta.url),"utf8");
    const halls=await verify(current,range);
    for(const hall of halls)for(const work of hall.works){
      if(!work.loadOriginal)continue;
      if(work.src.startsWith("media/published/")){
        assert(work.preview && work.preview.length<=36*1024);
        await readFile(new URL("../"+work.src,import.meta.url));
      }
      const detail=await work.loadReading?.();
      if(detail?.startsWith("media/published/"))await readFile(new URL("../"+detail,import.meta.url));
    }
  }
}finally{globalThis.fetch=previousFetch;}
console.log("PASS thumbnails, shared assets, re-publish, range, full-file fallback and original integrity");
