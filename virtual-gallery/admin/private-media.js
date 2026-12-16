// A private revision may reuse media from an earlier studio.json blob. Every
// reference points directly to an inline data URL in a committed file. There
// are no chains to follow, even after many edits. Backup/export uses the
// expanded object only. Older readers reject the envelope before editing it.
const format="virtual-gallery/media-1";
const media=value=>typeof value==="string" && value.length>=65536 && value.startsWith("data:");
const validSha=value=>typeof value==="string" && /^[a-f0-9]{40}$/.test(value);
function walk(value,visit) {
  if(!value || typeof value!=="object")return;
  for(const key of Object.keys(value)) {
    const child=value[key];
    if(!visit(value,key,child))walk(child,visit);
  }
}
function inline(raw) {
  const urls=[];
  walk(raw.format===format ? raw.draft : raw,(_parent,_key,value)=>{
    if(media(value))urls.push(value);
  });
  return urls;
}

// A fresh copy is required because only the wire representation has placeholders.
export function packDraft(draft,known) {
  const sources=new Set();
  walk(draft,(parent,key,value)=>{
    if(value && typeof value==="object" && Object.hasOwn(value,"$privateMedia"))
      throw Error("草稿含有未解析的媒體，請重新開啟完整資料。");
    if(!media(value))return;
    const ref=known.get(value);
    if(ref) {
      sources.add(ref[0]);
      parent[key]={$privateMedia:ref};
      return true;
    }
  });
  return sources.size ? {format,rev:draft.rev,draft} : draft;
}

export async function expandDraft(raw,sha,load,known=new Map()) {
  const compact=raw.format===format, data=compact ? raw.draft : raw;
  const refs=new Map(), missing=new Map(), cached=new Map();
  const invalid=()=>Error("無法核對私人草稿的原始媒體，已停止讀取。");
  if(compact && (!data || data.rev!==raw.rev))throw invalid();
  for(const [url,[source,index]] of known)cached.set(source+":"+index,url);
  let offset=0;
  walk(data,(parent,key,value)=>{
    if(media(value)) {
      if(validSha(sha))refs.set(value,[sha,offset++]);
      return;
    }
    if(!value || typeof value!=="object" || !Object.hasOwn(value,"$privateMedia"))return;
    const ref=value.$privateMedia;
    if(!compact || !Array.isArray(ref) || ref.length!==2 || !validSha(ref[0]) ||
       !Number.isSafeInteger(ref[1]) || ref[1]<0 || ref[0]===sha)throw invalid();
    const [source,index]=ref;
    const apply=url=>{
      if(!media(url))throw invalid();
      parent[key]=url;
      refs.set(url,ref);
    };
    const saved=cached.get(source+":"+index);
    if(saved)apply(saved);
    else {
      if(!missing.has(source))missing.set(source,[]);
      missing.get(source).push({index,apply});
    }
    return true;
  });
  // Use at most three simultaneous private downloads on a cold start.
  const queue=[...missing];
  async function worker(){
    while(queue.length) {
      const [source,targets]=queue.pop();
      const values=inline(await load(source));
      for(const {index,apply} of targets)apply(values[index]);
    }
  }
  await Promise.all(Array.from({length:Math.min(queue.length,3)},worker));
  return {data,sha,refs};
}
