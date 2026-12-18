import {mountFields,validateMount} from "../mount-fields.js?v=touch100";

export const disciplines=["書法","水墨","油畫","攝影","設計","影片","版畫","水彩","素描","複合媒材","數位藝術","聲音","文字","其他"];
function infer(a){
  const tag=String(a.category||"").trim();
  if(disciplines.includes(tag))return tag;
  if(a.type==="影片")return "影片";
  if(a.type==="語音")return "聲音";
  if(a.type==="文字")return "文字";
  if(/書法|行書|草書|隸書|楷書|篆書|行草|書道|墨蹟|書帖|書藝|篆刻|calligraph/i.test(tag))return "書法";
  if(/國畫|水墨|絹本設色|工筆|潑墨/.test(tag))return "水墨";
  if(/油畫|oil painting/i.test(tag))return "油畫";
  if(/版畫|木刻|銅版/.test(tag))return "版畫";
  if(/水彩/.test(tag))return "水彩";
  if(/攝影|照片|相片|藍曬|photogra/i.test(tag))return "攝影";
  if(/設計|海報|平面|幾何拼貼|建築構成|design|poster/i.test(tag))return "設計";
  if(a.type==="動態" || /數位|動態/.test(tag))return "數位藝術";
  return "其他";
}
export function attributes(a){
  const names=String(a.category||"").split(/\s*[、·,，／/]\s*/).filter(name=>disciplines.includes(name));
  if(names.length)return [...new Set(names)];
  if(!a.category && a.type==="圖片")return [];
  return [infer(a)];
}
export const discipline=a=>attributes(a).join("、");
// Upgrade old private catalogues in memory. Reading alone never writes a revision.
export function classify(db) {
  const included=new Set(db.shows.flatMap(s=>s.ids));
  for(const a of db.arts) {
    a.libraryState ??= included.has(a.id) ? "collected" : "editing";
    if(!["editing","collected"].includes(a.libraryState) ||
       (included.has(a.id) && a.libraryState!=="collected"))
      throw Error("展廳只能加入已入藏的作品。");
  }
}
const properties=[...mountFields,"autoMount"];
export function editCopy(db,workId,show,id) {
  const original=db.arts.find(a=>a.id===workId && a.libraryState==="collected");
  if(!original)throw Error("找不到典藏原件。");
  const current=db.arts.find(a=>a.editOf===workId && a.libraryState==="editing");
  if(current)return current;
  const draft={...original,id,editOf:workId,libraryState:"editing"};
  if(show?.ids.includes(workId)){
    draft.editShow=show.id;
    const placement=show.layout[workId] || {};
    for(const k of properties)if(Object.hasOwn(placement,k))draft[k]=placement[k];
  }
  db.arts.push(draft);
  return draft;
}
export function ready(a){
  return Boolean(a.title?.trim() && (a.type==="文字" ? a.description?.trim() : a.src) &&
    a.width>=.05 && a.width<=100 && a.height>=.05 && a.height<=4.4);
}
export function collect(db,a){
  if(!db.arts.includes(a) || a.libraryState!=="editing" || !ready(a))throw Error("請確認作品、名稱與實際寬高。");
  validateMount(a);
  const {editOf,editShow,editStep,...data}=a;
  const original=editOf && db.arts.find(w=>w.id===editOf && w.libraryState==="collected");
  if(editOf && !original)throw Error("找不到原件，編輯內容已保留。");
  const item={...data,id:editOf || a.id,libraryState:"collected"};
  if(!item.category)item.category=discipline(item);
  if(original)db.arts.splice(db.arts.indexOf(a),1);
  db.arts[db.arts.indexOf(original || a)]=item;
  // The originating show follows this mount. Preserve positions, lights and
  // other exhibitions' custom mounts, even if the same work appears twice.
  for(const s of db.shows){
    const layout=s.layout[item.id];
    if(layout && (s.id===editShow || !s.ids.includes(item.id))){
      for(const k of properties)delete layout[k];
    }
  }
  return item;
}
