// Keep the foyer directory and the exhibition bytes in the same public Git blob.
// The complete document is still the original JSON array; old readers ignore
// the extra metadata on its first show. Byte offsets use UTF-8, including CJK.
import {roomSpans} from "./arcade-plan.js?v=walk120";
const marker='[{"_galleryDirectory":';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const catalogueURL = new URL("./exhibitions.json", import.meta.url);

export function roomsOf(show) {
  if (!Array.isArray(show.works)) return show.rooms;
  const counts = new Map();
  for (const work of show.works) {
    const room = work.room || "";
    counts.set(room, (counts.get(room) || 0) + 1);
  }
  return [...counts];
}

// A derived wall view can travel with the public blob, but never with an
// exhibition object used for draft comparison, backup, or republishing.
const wallImages = new WeakMap(), thumbnails = new WeakMap(), readingImages = new WeakMap();
const minInlineSize = 1024 * 1024;
const maxPreviewLength = 320 * 1024;
export function inlinePhoto(work) {
  if (work.type !== "圖片" || typeof work.src !== "string" || work.src.length < minInlineSize) return null;
  const header=/^data:(image\/(?:jpeg|png|webp));base64,/i.exec(work.src);
  if(!header)return null;
  const prefix=header[0].length,size=work.src.length-prefix;
  if(size%4 || /[^A-Za-z0-9+/=]/.test(work.src.slice(prefix)))return null;
  return {prefix,mime:header[1].toLowerCase(),size};
}
function validPreview(src,limit) {
  return typeof src==="string" && src.length<=limit &&
    /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/i.test(src);
}
export function rememberWallImage(work,src) {
  if(validPreview(src,maxPreviewLength))wallImages.set(work,src);
}
export function rememberWallThumbnail(work,src) {
  if(validPreview(src,36*1024))thumbnails.set(work,src);
}
export function wallThumbnail(work){return thumbnails.get(work);}

export function wallImage(work) { return wallImages.get(work); }
export function readingImage(work) { return readingImages.get(work); }
export function rememberReadingImage(work,src) {
  if(validPreview(src,800*1024))readingImages.set(work,src);
}

// Wall thumbnails are derived only: keep them out of comparisons and private drafts.
function restoreThumbnails(show,wall) {
  if(!Array.isArray(wall?.thumbnails))return;
  const byId=new Map(show.works.map(work=>[work.id,work]));
  for(const item of wall.thumbnails){
    const work=byId.get(item?.id);
    if(work)rememberWallThumbnail(work,item.src);
  }
}
export function withoutDirectory(shows) {
  return shows.map(show=>{
    if(!Object.hasOwn(show,"_galleryDirectory") && !Object.hasOwn(show,"_galleryWall") && !Object.hasOwn(show,"_galleryReading"))return show;
    const {_galleryDirectory,_galleryWall,_galleryReading,...original}=show;
    restoreThumbnails(original,_galleryWall);
    if(Array.isArray(_galleryWall?.deferredMedia) && Array.isArray(_galleryWall.works)){
      const deferred=new Map(_galleryWall.deferredMedia.map(media=>[media?.id,media]));
      const projections=new Map(_galleryWall.works.map(work=>[work?.id,work]));
      const readingData=new Map();
      if(Array.isArray(_galleryReading)){
        let index=0;
        for(const media of _galleryWall.deferredMedia)if(media?.reading){
          const payload=_galleryReading[index++];
          if(typeof payload==="string" && payload.length===media.reading.size)
            readingData.set(media.id,"data:"+media.reading.mime+";base64,"+payload);
        }
      }
      for(const work of original.works){
        const view=projections.get(work.id);
        const info=deferred.get(work.id);
        if(info){
          const prefix="data:"+info.mime+";base64,";
          if(typeof work.src==="string" && work.src.length===prefix.length+info.size &&
              work.src.slice(0,prefix.length).toLowerCase()===prefix){
            rememberWallImage(work,view?.src);
            rememberReadingImage(work,readingData.get(work.id));
          }
        }else if(view?.src===work.src)rememberWallThumbnail(work,view?.preview);
      }
    }
    return original;
  });
}

function packShow(show,includeWall,includeReading) {
  const original=JSON.stringify(show),byteLength=encoder.encode(original).length;
  if(!includeWall)return {text:original,bytes:byteLength};
  const deferredMedia=[],works=[],readings=[];
  const readingField=',\n"_galleryReading":[';
  let readingCursor=byteLength-1+readingField.length;
  let cursor=0,byteCursor=0;
  for(const work of show.works){
    const preview=wallImages.get(work),media=preview && inlinePhoto(work);
    if(!media){
      const thumb=thumbnails.get(work);
      works.push(thumb && !work.preview?{...work,preview:thumb}:work);continue;
    }
    const quoted='"src":"',index=original.indexOf(quoted+work.src,cursor);
    if(index<0){works.push(work);continue;}
    const start=index+quoted.length+media.prefix;
    const offset=byteCursor+encoder.encode(original.slice(cursor,start)).length;
    const descriptor={id:work.id,mime:media.mime,offset,size:media.size};
    const reading=includeReading && readingImages.get(work);
    if(reading){
      const comma=reading.indexOf(","),mime=reading.slice(5,reading.indexOf(";"));
      const payload=reading.slice(comma+1);
      if(readings.length)readingCursor++;
      descriptor.reading={mime,offset:readingCursor+1,size:payload.length};
      readings.push('"'+payload+'"');
      readingCursor+=payload.length+2;
    }
    deferredMedia.push(descriptor);
    cursor=start+media.size;byteCursor=offset+media.size;
    works.push({...work,src:preview});
  }
  if(!deferredMedia.length){
    const thumbnails=show.works.filter(w=>!w.preview && wallThumbnail(w))
      .map(w=>({id:w.id,src:wallThumbnail(w)}));
    if(!thumbnails.length)return {text:original,bytes:byteLength};
    const extra=',"_galleryWall":'+JSON.stringify({thumbnails});
    return {text:original.slice(0,-1)+extra+"}",bytes:byteLength+encoder.encode(extra).length};
  }
  const field=readings.length?readingField+readings.join(",")+'],\n"_galleryWall":':',"_galleryWall":';
  const view=JSON.stringify({...show,works,deferredMedia});
  const wall={offset:byteLength-1+field.length,size:encoder.encode(view).length};
  return {text:original.slice(0,-1)+field+view+"}",bytes:wall.offset+wall.size+1,wall};
}

export function packCatalogue(shows,includeWall=true,includeReading=true) {
  if (!shows.length) return "[]";
  shows = withoutDirectory(shows);
  const records = shows.map(show=>packShow(show,includeWall,includeReading));
  const summary = shows.map((show,i)=>({
    id:show.id, title:show.title, start:show.start || "", end:show.end || "",
    ...(show.unlisted?{unlisted:true}:{}), rooms:roomsOf(show), bays:roomSpans(show,roomsOf(show)), bytes:records[i].bytes,...(records[i].wall?{wall:records[i].wall}:{}),
  }));
  return marker + JSON.stringify(summary) + "\n," + records[0].text.slice(1) +
    records.slice(1).map(record=>",\n"+record.text).join("") + "]";
}

function readDirectory(bytes, total, etag) {
  const end = bytes.indexOf(10);
  if (end === -1 || bytes[end+1] !== 44) return null;
  const line = decoder.decode(bytes.subarray(0,end));
  if (!line.startsWith(marker)) return null;
  const rows = JSON.parse(line.slice(marker.length));
  if (!Array.isArray(rows) || !rows.length) return null;
  let offset = end+2;
  const shows = rows.map((row,i)=>{
    if (!row || typeof row.id !== "string" || typeof row.title !== "string" ||
        typeof row.start !== "string" || typeof row.end !== "string" ||
        !Array.isArray(row.rooms) || !row.rooms.every(pair=>Array.isArray(pair) &&
          typeof pair[0]==="string" && Number.isSafeInteger(pair[1]) && pair[1]>0) ||
        !Number.isSafeInteger(row.bytes) || row.bytes < 2) throw Error("展覽名錄格式異常");
    const first = i===0, size = row.bytes-(first?1:0);
    if (row.wall && !insideRecord(row.wall,row.bytes)) throw Error("展牆資料範圍異常");
    const entry = {...row, offset, size, first};
    offset += size+2;
    return entry;
  });
  if (offset-1 !== total || new Set(shows.map(s=>s.id)).size!==shows.length) return null;
  return {shows, etag, total};
}

function readFull(data,etag) {
  if (!Array.isArray(data) || !data.every(s=>typeof s?.id==="string" && Array.isArray(s.works))) {
    throw Error("公開展覽格式異常");
  }
  // Even a full-file server can identify an unchanged catalogue. Keep
  // the revision so polling need not evict a still valid room.
  return {shows:withoutDirectory(data).map(attachParts),etag};
}
function fetchFile(headers,timeout,signal,url=catalogueURL) {
  const deadline=AbortSignal.timeout?.(timeout);
  const active=signal && deadline && AbortSignal.any ? AbortSignal.any([signal,deadline]) : signal || deadline;
  return fetch(url,{headers, cache:"no-store", signal:active});
}
async function fullCatalogue(signal) {
  const r=await fetchFile({},180000,signal);
  if (!r.ok || r.status===206) throw Error("無法取得完整展覽資料");
  return readFull(await r.json(),r.headers.get("ETag"));
}
function contentRange(r) {
  const m=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(r.headers.get("Content-Range") || "");
  return m && m.slice(1).map(Number);
}

export async function fetchDirectory(signal,refresh=false) {
  const url=new URL(catalogueURL);
  if(refresh)url.searchParams.set("lobby",String(Date.now()));
  // A typical directory including all five current halls fits in the first kilobyte.
  // Increase the read only for unusually large directories. A legacy publisher or
  // a host without Range support can always serve the standard full JSON file.
  try {
    for (let size=8192; size<=524288; size*=4) {
      const r=await fetchFile({Range:"bytes=0-"+(size-1)},10000,signal,url);
      if (r.status===200) return readFull(await r.json(),r.headers.get("ETag"));
      if (r.status!==206) break;
      const bytes=new Uint8Array(await r.arrayBuffer()), range=contentRange(r);
      if (!range || range[0]!==0 || bytes.length!==range[1]+1) break;
      if (bytes.length===range[2]) return readFull(JSON.parse(decoder.decode(bytes)),r.headers.get("ETag"));
      if (!decoder.decode(bytes.subarray(0,marker.length)).startsWith(marker)) break;
      if (bytes.includes(10)) {
        const etag = r.headers.get("ETag");
        const directory = etag && !etag.startsWith("W/") && readDirectory(bytes,range[2],etag);
        if (directory) return {...directory,url};
        break;
      }
    }
  } catch { /* Retry through the original full-file path. */ }
  return fullCatalogue(signal);
}

const fragmentSize=2*1024*1024;

// If the visitor returns to the foyer, stop all transfers for this exhibition.
// If Pages switches builds mid-read, discard the fragments before reading the new catalogue.
class CatalogueChanged extends Error {}
async function showRange(directory,start,end,signal) {
  const response=await fetchFile({Range:"bytes="+start+"-"+end,"If-Range":directory.etag},180000,signal,directory.url);
  if (response.status===200 || response.status===416) {
    await response.body?.cancel();
    throw new CatalogueChanged();
  }
  if (!response.ok) throw Error("無法讀取展覽資料");
  const range=contentRange(response);
  if (response.headers.get("ETag")!==directory.etag || !range ||
      range[0]!==start || range[1]!==end || range[2]!==directory.total) {
    await response.body?.cancel();
    throw new CatalogueChanged();
  }
  const bytes=new Uint8Array(await response.arrayBuffer());
  if (bytes.length!==end-start+1) throw Error("展覽資料未完整傳送");
  return bytes;
}

function insideRecord(part, recordSize) {
  return part && Number.isSafeInteger(part.offset) && part.offset>=1 &&
    Number.isSafeInteger(part.size) && part.size>0 && part.size<=recordSize-part.offset;
}

// Fragment boundaries are multiples of four: each base64 chunk decodes independently.
// Keep only binary Blob parts for an original, never a second image-sized base64 string.
async function fragments(directory, start, size, signal, progress, decode) {
  const group=new AbortController();
  const cancel=()=>group.abort();
  if (signal?.aborted)cancel();
  signal?.addEventListener("abort",cancel,{once:true});
  const parts=[];
  let next=0, received=0;
  async function read() {
    while (next<size) {
      const from=next;
      const end=Math.min(size,from+fragmentSize);
      next=end;
      const part=await showRange(directory,start+from,start+end-1,group.signal);
      parts[from/fragmentSize]=decode(part);
      received+=part.length;
      progress?.(received,size);
    }
  }
  try {
    await Promise.all(Array.from({length:Math.min(4,Math.ceil(size/fragmentSize))},read));
    return parts;
  }finally{
    group.abort();
    signal?.removeEventListener("abort",cancel);
  }
}
function decodeImageChunk(bytes) {
  const text=decoder.decode(bytes);
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
  const raw=atob(text), decoded=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)decoded[i]=raw.charCodeAt(i);
  return decoded;
}
function originalURL(blob,signal) {
  if(signal.aborted)throw new DOMException("已離開作品","AbortError");
  const url=URL.createObjectURL(blob);
  signal.addEventListener("abort",()=>URL.revokeObjectURL(url),{once:true});
  return url;
}
function imageLoader(directory,base,part) {
  return async (signal,progress)=>{
    const parts=await fragments(directory,base+part.offset,part.size,signal,progress,decodeImageChunk);
    return originalURL(new Blob(parts,{type:part.mime}),signal);
  };
}
function attachOriginals(wall,directory,show,base) {
  const {deferredMedia,...display}=wall;
  if (display.id!==show.id || !Array.isArray(display.works) ||
      !Array.isArray(deferredMedia) || !deferredMedia.length) throw Error("展牆資料格式異常");
  const byId=new Map(display.works.map(work=>[work.id,work]));
  for(const entry of deferredMedia){
    const work=byId.get(entry.id);
    if(!work || !insideRecord(entry,show.wall.offset) || entry.size%4 ||
       !["image/png","image/jpeg","image/webp"].includes(entry.mime) || work.loadOriginal) {
      throw Error("作品原圖範圍異常");
    }
    Object.defineProperty(work,"loadOriginal",{value:imageLoader(directory,base,entry)});
    const read=entry.reading;
    if(insideRecord(read,show.wall.offset) && read.offset>=entry.offset+entry.size &&
       read.size%4===0 && ["image/webp","image/jpeg","image/png"].includes(read.mime)) {
      Object.defineProperty(work,"loadReading",{value:imageLoader(directory,base,read)});
    }
  }
  const mediaRoot=new URL("./media/",catalogueURL);
  for(const work of display.works){
    if(work.loadOriginal || work.type!=="圖片" || !validPreview(work.preview,36*1024) ||
       typeof work.src!=="string" || !work.src.startsWith("media/"))continue;
    const url=new URL(work.src,catalogueURL);
    if(!url.href.startsWith(mediaRoot.href) || !/\.(webp|jpe?g|png)$/i.test(url.pathname))continue;
    work.src=work.preview;
    delete work.preview;
    Object.defineProperty(work,"loadOriginal",{value:async signal=>{
      const response=await fetch(url,{signal});
      if(!response.ok)throw Error("無法讀取作品原圖");
      return originalURL(await response.blob(),signal);
    }});
  }
  return attachParts(display);
}
async function readShow(directory,show,signal,progress) {
  if (Array.isArray(show.works)) return show;
  if (show.wall) {
    const base=show.offset-(show.first?1:0),start=base+show.wall.offset;
    const bytes=await showRange(directory,start,start+show.wall.size-1,signal);
    return attachOriginals(JSON.parse(decoder.decode(bytes)),directory,show,base);
  }
  let text;
  if(show.size<=fragmentSize*2){
    const bytes=await showRange(directory,show.offset,show.offset+show.size-1,signal);
    text=decoder.decode(bytes);
  }else{
    const parts=await fragments(directory,show.offset,show.size,signal,progress,bytes=>bytes);
    text=await new Blob(parts).text();
  }
  const data=JSON.parse((show.first?"{":"")+text);
  if(data.id!==show.id || !Array.isArray(data.works)) throw new CatalogueChanged();
  return attachParts(withoutDirectory([data])[0]);
}
export async function fetchShow(directory,show,signal,progress) {
  try {
    return {show:await readShow(directory,show,signal,progress)};
  }catch(error){
    if(!(error instanceof CatalogueChanged) || signal?.aborted)throw error;
    // Resolve the selected ID again after a publication. Fetch only the replacement
    // wall projection; a changed Pages build is never a reason to prefetch its original.
    const fresh=await fetchDirectory(signal),next=fresh.shows.find(s=>s.id===show.id);
    return {directory:fresh,show:next && await readShow(fresh,next,signal,progress)};
  }
}

// The catalogue contains a wall preview. Only the focused work needs its
// intermediate reading image and then its original, with bounded concurrency.
export function isPublishedPreview(path){
  return typeof path==="string" && /^media\/published\/[0-9a-f]{64}\.(?:webp|png|jpeg)$/.test(path);
}
function attachParts(show){
  for(const work of show.works){
    if(!work.preview && wallThumbnail(work))work.preview=wallThumbnail(work);
    const info=work.galleryOriginal;
    if(!info || work.loadOriginal)continue;
    if(!/^[a-f0-9]{64}$/.test(info.key)||!Number.isInteger(info.parts)||info.parts<1||info.parts>128||
        !["image/png","image/jpeg","image/webp"].includes(info.mime))throw Error("原圖索引錯誤");
    if(isPublishedPreview(info.reading) || validPreview(info.reading,800*1024))Object.defineProperty(work,"loadReading",{value:async()=>info.reading});
    Object.defineProperty(work,"loadOriginal",{value:async(signal,progress)=>{
      const chunks=new Array(info.parts);
      let next=0,received=0;
      async function fetchPart(){
        while(next<chunks.length){
          const index=next++;
          const url=new URL("./media/published/"+info.key+"-"+index+".bin",catalogueURL);
          const r=await fetch(url,{signal,credentials:"omit"});
          if(!r.ok)throw Error("原圖讀取失敗");
          chunks[index]=await r.blob();
          received+=chunks[index].size;
          progress?.(received,info.bytes);
        }
      }
      await Promise.all(Array.from({length:Math.min(3,chunks.length)},fetchPart));
      if(received!==info.bytes)throw Error("原圖不完整");
      return originalURL(new Blob(chunks,{type:info.mime}),signal);
    }});
    delete work.galleryOriginal;
  }
  return show;
}
