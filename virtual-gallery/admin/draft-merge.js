import {samePublication as equal} from "./publication.js?v=lighting121";

// Take a snapshot without serializing multi-megabyte image strings again.
const record=v=>v && typeof v==="object" && !Array.isArray(v);
export function copyDraft(value) {
  if(Array.isArray(value))return value.map(copyDraft);
  if(!record(value))return value;
  return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,copyDraft(v)]));
}

const locationKeys=["room","wall","x","y","groupId"];
const fields={spaces:"空間設計",items:"展廳設施",guide:"導覽路線",points:"作品註記",transcript:"釋文",title:"名稱",artist:"作者",src:"作品檔案",description:"說明",category:"分類",
  power:"燈光亮度",kelvin:"色溫",ids:"選件與順序",start:"開展日期",end:"結束日期",
  width:"寬度",height:"高度",mount:"裝裱",frame:"畫框",playlist:"播放清單",position:"掛位"};
const selectPosition=v=>Object.fromEntries(locationKeys.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]]));
function describe(v,key,art){
  if(v===undefined)return "未設定";
  if(key==="position"){
    const w={...art,...v},cm=n=>Math.round((n??0)*10000)/100;
    return [w.room,["北牆","西牆","南牆","東牆"][w.wall],"水平 "+cm(w.x)+" 公分","高度 "+cm(w.y)+" 公分"].join(" · ");
  }
  if(Array.isArray(v))return v.length+" 項";
  if(record(v))return v.title||"已設定";
  return String(v).startsWith("data:")?"媒體檔案":String(v).slice(0,120);
}

// Merge changes from two editors against their last shared revision.
// Array order (tour, playlists, etc.) is meaningful. Only the top-level
// collections have independent records that can safely be matched by ID.
export function mergeDraft(base,local,remote,choices=[]) {
  const conflicts=[];
  const arts=new Map([...base.arts,...remote.arts,...local.arts].map(a=>[a.id,a]));
  function resolve(b,l,r,key,label,art) {
    if(equal(l,r) || equal(l,b))return r;
    if(equal(r,b))return l;
    if((key==="arts" || key==="shows") && [b,l,r].every(Array.isArray)){
      const [before,left,right]=[b,l,r].map(list=>new Map(list.map(v=>[v.id,v])));
      return [...new Set([...right.keys(),...left.keys()])].map(id=>
        resolve(before.get(id),left.get(id),right.get(id),"entry",
          (left.get(id)??right.get(id)).title,arts.get(id))).filter(Boolean);
    }
    if(key!=="position" && record(l) && record(r) && (record(b) || (b===undefined && (key==="spaces"||key==="layout"||key==="placement")))){
      b=b||{};
      const result=[],keys=new Set([...Object.keys(l),...Object.keys(r)]);
      if(key==="placement" || (key==="entry" && art)){
        const pos=resolve(selectPosition(b),selectPosition(l),selectPosition(r),"position",label,art);
        result.push(...Object.entries(pos));
        locationKeys.forEach(k=>keys.delete(k));
      }
      for(const k of keys) {
        const child=key==="layout"?arts.get(k):art;
        const next=resolve(Object.hasOwn(b,k)?b[k]:undefined,Object.hasOwn(l,k)?l[k]:undefined,
          Object.hasOwn(r,k)?r[k]:undefined,key==="layout"?"placement":k,
          key==="layout"?label+" ／ "+(child?.title||"作品"):label,child);
        if(next!==undefined)result.push([k,next]);
      }
      return Object.fromEntries(result);
    }
    const which=choices[conflicts.length];
    conflicts.push({label:label+" · "+(fields[key]||({entry:"資料",placement:"掛位"}[key])||key),
      local:describe(l,key,art),remote:describe(r,key,art)});
    return which==="remote"?r:l;
  }
  const draft=resolve({...base,rev:remote.rev},{...local,rev:remote.rev},remote,"root","工作室");
  return {draft:copyDraft(draft),conflicts};
}

export function resolveDraftConflicts(conflicts) {
  const dialog=document.createElement("dialog");
  dialog.className="resolve-draft";
  dialog.innerHTML='<h2>選擇要保留的修改</h2><p>兩頁改到同一項。其餘修改會自動合併。</p><form method="dialog"><div></div><footer><button value="cancel" formnovalidate>稍後處理</button><button class="action" value="save">合併並儲存</button></footer></form>';
  const form=dialog.querySelector("form");
  conflicts.forEach(({label,local,remote},index)=>{
    const group=document.createElement("fieldset"),title=document.createElement("legend");
    title.textContent=label;group.append(title);
    for(const [value,name,text] of [["remote","最新草稿",remote],["local","本頁",local]]) {
      const row=document.createElement("label"),input=document.createElement("input");
      input.type="radio";input.name="choice"+index;input.value=value;input.required=true;
      row.append(input,name+"　"+text);group.append(row);
    }
    form.querySelector("div").append(group);
  });
  document.body.append(dialog);
  return new Promise(resolve=>{
    dialog.onclose=()=>{
      const data=new FormData(form);
      dialog.remove();
      resolve(dialog.returnValue==="save"?conflicts.map((_,i)=>data.get("choice"+i)):null);
    };
    dialog.showModal();
  });
}
