// Only session handles are retained by the Google client. Neither the Drive
// location nor the list of allowed accounts is read from a public document.
const endpoint="https://script.google.com/macros/s/AKfycbyc2mqW6pW8l2OtZP-vISJ6OnZkkrbJ49BgibRZ2oGS6ohCL1yVSxTeBf8DwYHHAHHQ/exec";
const identity="https://script.google.com/macros/s/AKfycby3pxmISNpFQrViLZb4AkBmi7A9xaQ9_IrO40DzMgQVC47qVOiNTyqw06zpNirDvnxF/exec";
const flowKey="vg.google.challenge", sessionKey="vg.google.session";
const encoder=new TextEncoder();
const hex=a=>Array.from(a,n=>n.toString(16).padStart(2,"0")).join("");
const digest=async data=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",data)));
export const access={owner:true,library:true,layout:true,drive:false};
let key,github,connecting;
function clear(){key=null;sessionStorage.removeItem(sessionKey);}
async function send(body){
  const init={credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(body?.op==="media"||body?.op==="upload"?180000:45000)};
  if(body)Object.assign(init,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify(body)});
  const response=await fetch(endpoint,init);
  if(!response.ok || !response.headers.get("content-type")?.includes("application/json"))
    throw Error("Google 雲端服務未就緒，請擁有者確認 Apps Script 授權。");
  const result=await response.json();
  if(body && !result.ok)throw Object.assign(Error(result.error||"無法連線至雲端資料庫。"),{status:result.status,conflict:result.status===409});
  return result;
}
export async function beginGoogle(){
  const proof=hex(crypto.getRandomValues(new Uint8Array(32)));
  sessionStorage.setItem(flowKey,proof);
  location.assign(identity+"?challenge="+await digest(encoder.encode(proof)));
}
export async function googleLogin(){
  const callback=new URLSearchParams(location.hash.slice(1)).get("google");
  key=sessionStorage.getItem(sessionKey);
  if(!callback&&!key)return false;
  try{
    if(callback){
      history.replaceState(null,"",location.pathname+location.search);
      const proof=sessionStorage.getItem(flowKey);
      sessionStorage.removeItem(flowKey);
      if(!proof)throw Error("請在同一分頁重新使用 Google 登入。");
      const result=await send({op:"google",proof,code:callback});
      key=result.key;
      sessionStorage.setItem(sessionKey,key);
      Object.assign(access,result.user,{drive:true});
    }else Object.assign(access,(await send({op:"me",key})).user,{drive:true});
    return true;
  }catch(error){clear();throw error;}
}
export async function driveLogout(){
  const previous=key;clear();github=undefined;
  byFile.clear();byToken.clear();byUrl.clear();
  for(const job of queue.splice(0))job.reject(Error("請重新登入。"));
  if(previous)await send({op:"logout",key:previous}).catch(()=>{});
}
export function setOwner(provider){github=provider;}
async function ownerLogin(){
  const status=await send();
  if(!status.ready || status.service!=="gallery-drive-1")throw Error("請先核對雲端資料庫。");
  key=(await send({op:"owner",bearer:await github()})).key;
}
export async function cloud(op,fields={},retry=true){
  if(!key&&github)await (connecting??=ownerLogin().finally(()=>{connecting=null;}));
  if(!key)throw Error("請重新登入。");
  const session=key;
  try{return await send({...fields,op,key:session});}
  catch(error){
    if(error.status===401){
      // A different request may already have renewed an expired login.
      if(key===session)clear();
      if(github&&retry)return cloud(op,fields,false);
    }
    throw error;
  }
}
// Keep references opaque and stable for the life of an editing session.
// The private draft and its merge baseline never change as downloads finish.
const prefix="urn:vg-media:";
const byFile=new Map(),byToken=new Map(),byUrl=new Map();
const fileKey=ref=>JSON.stringify([ref.$drive,ref.sha,ref.type]);
const isToken=value=>typeof value==="string" && value.startsWith(prefix);
function reference(ref){
  if(typeof ref.$drive!=="string" || !ref.$drive || !/^[a-f0-9]{64}$/.test(ref.sha) ||
     typeof ref.type!=="string" || !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(ref.type))
    throw Error("雲端媒體資料不完整，無法開啟草稿。");
  const id=fileKey(ref);
  const known=byFile.get(id);
  if(known)return known.token || known.url;
  const token=prefix+crypto.randomUUID()+(ref.type==="image/gif"?".gif":"");
  const item={ref,token};
  byFile.set(id,item);byToken.set(token,item);
  return token;
}
function lookup(token){
  const item=byToken.get(token);
  if(!item)throw Error("找不到原檔連結，請重新開啟工作室。");
  return item;
}
export const mediaTypeOf=src=>byToken.get(src)?.ref.type || "";
export const cachedMedia=src=>isToken(src)?lookup(src).url ?? null:src;
export const isPendingMedia=src=>isToken(src)&&!cachedMedia(src);

function bytes(str){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(str);
  const raw=atob(str),out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
}
// Older imports lack the public-to-private ID map. Match the published bytes
// against recorded hashes without fetching every original just to open a link.
export async function publishedMatcher(src){
  const data=/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,/i.exec(src);
  if(!data)return value=>value===src;
  const hash=await digest(bytes(src.slice(data[0].length)));
  return value=>{
    const ref=byToken.get(value)?.ref;
    return ref ? ref.type===data[1] && ref.sha===hash : value===src;
  };
}
// Visible thumbnails share a small queue with full-size previews. A user
// opening a queued item promotes that request, without downloading it twice.
const queue=[];
const parallel=globalThis.matchMedia?.("(pointer:coarse)").matches?2:3;
let active=0;
function pump(){
  while(active<parallel && queue.length){
    // Leave one slot for the work the curator actually opens.
    if(queue[0].low && active>=parallel-1)break;
    const job=queue.shift();
    active++;
    load(job.item).then(job.resolve,job.reject).finally(()=>{
      active--;pump();
    });
  }
}
async function load(item){
  const {ref}=item;
  const {base64}=await cloud("media",{id:ref.$drive});
  if(typeof base64!=="string" || await digest(bytes(base64))!==ref.sha)
    throw Error("原檔校驗失敗，請重新讀取。");
  if(!byToken.has(item.token))throw Error("請重新登入。");
  item.url="data:"+ref.type+";base64,"+base64;
  byUrl.set(item.url,ref);
  return item.url;
}
function request(token,low){
  const item=lookup(token);
  if(item.url)return item.url;
  if(item.pending){
    if(!low){
      const index=queue.findIndex(job=>job.item===item);
      if(index>=0){
        const [job]=queue.splice(index,1);
        job.low=false;
        queue.unshift(job);
        pump();
      }
    }
    return item.pending;
  }
  item.pending=new Promise((resolve,reject)=>{
    const job={item,resolve,reject,low};
    if(low)queue.push(job);else queue.unshift(job);
    pump();
  }).finally(()=>{delete item.pending;});
  return item.pending;
}
function walk(node,process){
  if(!node || typeof node!=="object")return;
  for(const [key,value] of Object.entries(node)){
    if(!process(node,key,value))walk(value,process);
  }
}
// Each consumer gets a separate snapshot. Never fill stale draft slots when
// a user has replaced a file, edited a work, or accepted a newer revision.
export async function resolveMedia(input,{priority}={}){
  if(isToken(input))return request(input,priority==="low");
  if(!input || typeof input!=="object")return input;
  const copy=structuredClone(input),tasks=[];
  walk(copy,(parent,key,value)=>{
    if(!isToken(value))return;
    tasks.push(resolveMedia(value,{priority}).then(url=>{parent[key]=url;}));
    return true;
  });
  await Promise.all(tasks);
  return copy;
}
export function comparisonMedia(input){
  let missing=false;
  // Projections may share nested arrays with a draft.
  const copy=structuredClone(input);
  walk(copy,(parent,key,value)=>{
    if(!isToken(value))return;
    const url=cachedMedia(value);
    if(url)parent[key]=url;
    else missing=true;
    return true;
  });
  return {copy,missing};
}
async function upload(url,title){
  if(byUrl.has(url))return byUrl.get(url);
  const split=url.indexOf(","),type=url.slice(5,split).replace(/;base64$/,""),base64=url.slice(split+1);
  const sha=await digest(bytes(base64));
  const name=title.replace(/[\\/\x00-\x1f]/g,"_").slice(0,64)+" · "+sha.slice(0,10)+"."+type.split("/").pop().split("+")[0];
  const {id}=await cloud("upload",{type,sha,base64,name});
  const ref={$drive:id,sha,type};
  byUrl.set(url,ref);
  const existing=byFile.get(fileKey(ref));
  if(existing)existing.url=url;
  else byFile.set(fileKey(ref),{url,ref});
  return ref;
}
async function packFiles(node,title="工作室"){
  if(!node||typeof node!=="object")return;
  for(const [k,v] of Object.entries(node)){
    if(isToken(v))node[k]=lookup(v).ref;
    else if(typeof v==="string"&&/^data:[^,]+;base64,/.test(v))node[k]=await upload(v,node.title||title);
    else await packFiles(v,node.title||title);
  }
}
export async function cloudRead(rev,version,progress){
  progress?.("正在讀取 Google 雲端資料庫…");
  const {data}=await cloud("read",{rev,version});
  if(!data)return null;
  walk(data,(parent,k,value)=>{
    if(!value || typeof value!=="object" || !Object.hasOwn(value,"$drive"))return;
    parent[k]=reference(value);
    return true;
  });
  progress?.("正在開啟工作室…");
  return {data,sha:"drive-"+data.rev,refs:new Map()};
}
export async function cloudWrite(input,rev){
  const data=structuredClone(input);
  data.rev=rev+1;
  await packFiles(data);
  const result=await cloud("save",{data,rev});
  if(result.rev!==data.rev)throw Error("雲端儲存結果待核對。");
  return result.rev;
}
