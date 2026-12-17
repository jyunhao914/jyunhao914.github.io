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
  const previous=key;clear();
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
  try{return await send({...fields,op,key});}
  catch(error){
    if(error.status===401){
      clear();
      if(github&&retry)return cloud(op,fields,false);
    }
    throw error;
  }
}
const byId=new Map(),byUrl=new Map();
function bytes(str){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(str);
  const raw=atob(str),out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
}
function remember(url,ref){byId.set(ref.$drive,url);byUrl.set(url,ref);}
async function load(ref){
  if(byId.has(ref.$drive) && byUrl.get(byId.get(ref.$drive))?.sha===ref.sha)return byId.get(ref.$drive);
  const {base64}=await cloud("media",{id:ref.$drive});
  if(await digest(bytes(base64))!==ref.sha)throw Error("原檔校驗失敗，已暫停讀取。");
  const url="data:"+ref.type+";base64,"+base64;
  remember(url,ref);return url;
}
async function upload(url,title){
  if(byUrl.has(url))return byUrl.get(url);
  const split=url.indexOf(","),type=url.slice(5,split).replace(/;base64$/,""),base64=url.slice(split+1);
  const sha=await digest(bytes(base64));
  const name=title.replace(/[\\/\x00-\x1f]/g,"_").slice(0,64)+" · "+sha.slice(0,10)+"."+type.split("/").pop().split("+")[0];
  const {id}=await cloud("upload",{type,sha,base64,name});
  const ref={$drive:id,sha,type};
  remember(url,ref);return ref;
}
async function packFiles(node,title="工作室"){
  if(!node||typeof node!=="object")return;
  for(const [k,v] of Object.entries(node)){
    if(typeof v==="string"&&/^data:[^,]+;base64,/.test(v))node[k]=await upload(v,node.title||title);
    else await packFiles(v,node.title||title);
  }
}
export async function cloudRead(rev,version,progress){
  progress?.("正在讀取 Google 雲端資料庫…");
  const {data}=await cloud("read",{rev,version});
  if(!data)return null;
  // Resolve each distinct original once. Limit in-flight base64 buffers on phones.
  const files=new Map();
  function collect(node){
    if(!node || typeof node!=="object")return;
    for(const [k,v] of Object.entries(node)){
      if(!v?.$drive){collect(v);continue;}
      const key=JSON.stringify([v.$drive,v.sha,v.type]);
      if(!files.has(key))files.set(key,{ref:v,slots:[]});
      files.get(key).slots.push({node,k});
    }
  }
  collect(data);
  const queue=files.values();
  let done=0;
  function report(){
    if(files.size)progress?.("正在核對雲端原檔　"+done+" / "+files.size,done,files.size);
  }
  async function worker(){
    for(const {ref,slots} of queue){
      const url=await load(ref);
      for(const {node,k} of slots)node[k]=url;
      done++;report();
    }
  }
  report();
  const count=globalThis.matchMedia?.("(pointer:coarse)").matches?2:3;
  await Promise.all(Array.from({length:Math.min(files.size,count)},worker));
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
