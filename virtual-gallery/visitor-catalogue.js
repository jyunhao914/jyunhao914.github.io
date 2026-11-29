// Keep the foyer directory and the exhibition bytes in the same public Git blob.
// The complete document is still the original JSON array; old readers ignore
// the extra metadata on its first show. Byte offsets use UTF-8, including CJK.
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

export function withoutDirectory(shows) {
  if (shows[0] && Object.hasOwn(shows[0], "_galleryDirectory")) {
    const {_galleryDirectory, ...first} = shows[0];
    return [first, ...shows.slice(1)];
  }
  return shows;
}

export function packCatalogue(shows) {
  if (!shows.length) return "[]";
  shows = withoutDirectory(shows);
  const records = shows.map(show=>JSON.stringify(show));
  const summary = shows.map((show,i)=>({
    id:show.id, title:show.title, start:show.start || "", end:show.end || "",
    rooms:roomsOf(show), bytes:encoder.encode(records[i]).length,
  }));
  return marker + JSON.stringify(summary) + "\n," + records[0].slice(1) +
    records.slice(1).map(record=>",\n"+record).join("") + "]";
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
    const entry = {...row, offset, size, first};
    offset += size+2;
    return entry;
  });
  if (offset-1 !== total || new Set(shows.map(s=>s.id)).size!==shows.length) return null;
  return {shows, etag, total};
}

function readFull(data) {
  if (!Array.isArray(data) || !data.every(s=>typeof s?.id==="string" && Array.isArray(s.works))) {
    throw Error("公開展覽格式異常");
  }
  return {shows:withoutDirectory(data)};
}
function fetchFile(headers,timeout,signal) {
  const deadline=AbortSignal.timeout?.(timeout);
  const active=signal && deadline && AbortSignal.any ? AbortSignal.any([signal,deadline]) : signal || deadline;
  return fetch(catalogueURL,{headers, cache:"no-store", signal:active});
}
async function fullCatalogue(signal) {
  const r=await fetchFile({},180000,signal);
  if (!r.ok || r.status===206) throw Error("無法取得完整展覽資料");
  return readFull(await r.json());
}
function contentRange(r) {
  const m=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(r.headers.get("Content-Range") || "");
  return m && m.slice(1).map(Number);
}

export async function fetchDirectory() {
  // A typical directory including all five current halls fits in the first kilobyte.
  // Increase the read only for unusually large directories. A legacy publisher or
  // a host without Range support can always serve the standard full JSON file.
  try {
    for (let size=8192; size<=524288; size*=4) {
      const r=await fetchFile({Range:"bytes=0-"+(size-1)},10000);
      if (r.status===200) return readFull(await r.json());
      if (r.status!==206) break;
      const bytes=new Uint8Array(await r.arrayBuffer()), range=contentRange(r);
      if (!range || range[0]!==0 || bytes.length!==range[1]+1) break;
      if (bytes.length===range[2]) return readFull(JSON.parse(decoder.decode(bytes)));
      if (!decoder.decode(bytes.subarray(0,marker.length)).startsWith(marker)) break;
      if (bytes.includes(10)) {
        const etag = r.headers.get("ETag");
        const directory = etag && !etag.startsWith("W/") && readDirectory(bytes,range[2],etag);
        if (directory) return directory;
        break;
      }
    }
  } catch { /* Retry through the original full-file path. */ }
  return fullCatalogue();
}

const fragmentSize=2*1024*1024;

// If the visitor returns to the foyer, stop all transfers for this exhibition.
// If Pages switches builds mid-read, discard the fragments before reading the new catalogue.
class CatalogueChanged extends Error {}
async function showRange(directory,start,end,signal) {
  const response=await fetchFile({Range:"bytes="+start+"-"+end,"If-Range":directory.etag},180000,signal);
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

export async function fetchShow(directory, show, signal, progress) {
  if (Array.isArray(show.works)) return {show};
  const group=new AbortController();
  const cancel=()=>group.abort();
  if (signal?.aborted)group.abort();
  signal?.addEventListener("abort",cancel,{once:true});
  try {
    let bytes;
    if(show.size<=fragmentSize*2) {
      bytes=await showRange(directory,show.offset,show.offset+show.size-1,group.signal);
    }else{
      bytes=new Uint8Array(show.size);
      let next=0, received=0;
      async function readFragments(){
        while(next<show.size){
          const from=next;
          next=Math.min(show.size,from+fragmentSize);
          const last=next-1;
          const part=await showRange(directory,show.offset+from,show.offset+last,group.signal);
          bytes.set(part,from);
          received+=part.length;
          progress?.(received,show.size);
        }
      }
      await Promise.all(Array.from({length:4},readFragments));
    }
    const text=decoder.decode(bytes);
    const data=JSON.parse((show.first?"{":"")+text);
    if(data.id!==show.id || !Array.isArray(data.works))throw new CatalogueChanged();
    return {show:data};
  }catch(error){
    group.abort();
    if(!(error instanceof CatalogueChanged) || signal?.aborted)throw error;
    return {directory:await fullCatalogue(signal)};
  }finally{
    signal?.removeEventListener("abort",cancel);
  }
}
