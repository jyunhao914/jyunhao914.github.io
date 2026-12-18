import {inlinePhoto,wallImage,readingImage,isPublishedPreview,wallThumbnail,rememberWallThumbnail} from "../visitor-catalogue.js?v=speed105";

// A reference is the digest of the full original, including its MIME header.
// Never expose a private repository path, revision, or media reference.
const keys=new Map();
// Publish each movie as a normal, seekable media file. Keep the digest
// contract identical to the photo index for draft / live comparisons.
const moviePath=/^media\/published\/([0-9a-f]{64})\.(mp4|webm)$/;
function movieHeader(work){
  return work.type==="影片" && typeof work.src==="string" &&
    /^data:video\/(mp4|webm);base64,/i.exec(work.src);
}
export const inlineMedia=work=>Boolean(movieHeader(work) || inlinePhoto(work));
const partLength=4*512*1024; // 1.5 MiB of binary. Split only at base64 boundaries.
async function digest(src){
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(src));
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function indexPhotos(arts){
  for(const work of arts){
    if(!inlineMedia(work)||keys.has(work.src))continue;
    keys.set(work.src,await digest(work.src));
  }
}
export function comparisonView(show){
  if(!show)return show;
  return {...show,works:show.works.map(work=>{
    const {galleryOriginal, ...rest}=work;
    const key=galleryOriginal?.key || keys.get(work.src) || moviePath.exec(work.src)?.[1];
    return key ? {...rest,src:"sha256:"+key} : work;
  })};
}
function paths(info){
  if(!info || !/^[0-9a-f]{64}$/.test(info.key)||!Number.isInteger(info.parts)||info.parts<1||info.parts>128)return [];
  return Array.from({length:info.parts},(_,i)=>"virtual-gallery/media/published/"+info.key+"-"+i+".bin");
}
function references(shows){
  const files=new Set();
  for(const show of shows)for(const work of show.works){
    for(const path of paths(work.galleryOriginal))files.add(path);
    for(const path of [work.src,work.galleryOriginal?.reading])
      if(isPublishedPreview(path) || moviePath.test(path))files.add("virtual-gallery/"+path);
  }
  return files;
}
export async function splitImages(shows,previous){
  const before=references(previous),add=new Map();
  for(const s of shows)await indexPhotos(s.works);
  const items=shows.map(s=>({...s,works:s.works.map(work=>{
    const movie=movieHeader(work);
    if(movie && !previous.includes(s)){
      const path="media/published/"+keys.get(work.src)+"."+movie[1].toLowerCase();
      const file="virtual-gallery/"+path;
      if(!before.has(file))add.set(file,work.src.slice(movie[0].length));
      return {...work,src:path};
    }
    const media=inlinePhoto(work),preview=wallImage(work);
    if(!media)return work;
    const prior=previous.find(x=>x.id===s.id)?.works.find(w=>w.id===work.id);
    if(prior?.galleryOriginal?.key && prior.galleryOriginal.key===keys.get(work.src))
      return {...work,src:prior.src,galleryOriginal:prior.galleryOriginal};
    if(!preview)return work;
    const galleryOriginal={key:keys.get(work.src),mime:media.mime,parts:Math.ceil(media.size/partLength),
      bytes:media.size/4*3-(work.src.endsWith("==")?2:work.src.endsWith("=")?1:0),reading:readingImage(work)};
    const files=paths(galleryOriginal);
    if(!files.length)throw Error("圖片過大，請縮小後再上架。");
    files.forEach((path,i)=>{
      const start=media.prefix+i*partLength;
      if(!before.has(path))add.set(path,work.src.slice(start,start+partLength));
    });
    return {...work,src:preview,galleryOriginal};
  })}));
  // Store wall and reading images as immutable files alongside the original.
  // A shared image is retained until the last room using it is withdrawn.
  async function external(src){
    const header=/^data:image\/(webp|jpeg|png);base64,/.exec(src);
    if(!header)return src;
    const url="media/published/"+await digest(src)+"."+header[1];
    const file="virtual-gallery/"+url;
    if(!before.has(file))add.set(file,src.slice(header[0].length));
    return url;
  }
  for(const [i,show] of items.entries())for(const [j,work] of show.works.entries()){
    if(!work.galleryOriginal)continue;
    const src=await external(work.src),reading=await external(work.galleryOriginal.reading);
    const galleryOriginal={...work.galleryOriginal};
    if(reading)galleryOriginal.reading=reading;
    else delete galleryOriginal.reading;
    const display={...work,src,galleryOriginal};
    const prior=previous.find(x=>x.id===show.id)?.works.find(w=>w.id===work.id);
    const thumb=wallThumbnail(shows[i].works[j]) ||
      (prior?.galleryOriginal?.key===work.galleryOriginal.key && wallThumbnail(prior));
    rememberWallThumbnail(display,thumb);
    show.works[j]=display;
  }
  const after=references(items);
  return {items,add,remove:[...before].filter(path=>!after.has(path))};
}

// Upload immutable blobs first. The public branch moves once, with all the
// files, only if neither the approved catalogue nor the base commit changed.
export async function commitImages({api,expected,add,remove,path,content,message,progress}){
  const entries=[];
  let done=0;
  const queue=[...add];
  async function blob(path,content){
    const {sha}=await api("/git/blobs",{method:"POST",body:{content,encoding:"base64"}});
    if(!/^[a-f0-9]{40}$/.test(sha))throw Error("GitHub 未確認檔案。");
    entries.push({path,mode:"100644",type:"blob",sha});
  }
  async function worker(){
    while(queue.length){
      const [name,data]=queue.shift();
      try{
        await blob(name,data);
      }catch(error){
        if(error.status && error.status<500)throw error;
        await blob(name,data);
      }
      progress("作品檔案已傳送 "+(++done)+" / "+add.size+" 個");
    }
  }
  const uploads=await Promise.allSettled([worker(),worker()]);
  for(const result of uploads)if(result.status==="rejected")throw result.reason;
  for(const name of remove)entries.push({path:name,mode:"100644",type:"blob",sha:null});
  progress("正在核對並更新展覽名錄。");
  await blob(path,content);
  const head=await api("/git/ref/heads/main");
  const parent=head.object.sha;
  const file=await api("/contents/"+path+"?ref="+parent,{accept:"application/vnd.github.object+json"});
  if(file.sha!==expected)throw Object.assign(Error("公開版本已更新，請重新核對。"),{reviewRequired:true});
  const base=await api("/git/commits/"+parent);
  const tree=await api("/git/trees",{method:"POST",body:{base_tree:base.tree.sha,tree:entries}});
  const commit=await api("/git/commits",{method:"POST",body:{message,tree:tree.sha,parents:[parent]}});
  const ref=await api("/git/refs/heads/main",{method:"PATCH",body:{sha:commit.sha,force:false}});
  if(ref.object?.sha!==commit.sha)throw Error("無法確認展覽版本。");
  return entries.find(e=>e.path===path).sha;
}
