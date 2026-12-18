import {preview} from "./art-preview.js?v=studio112";
import {cinemaId} from "./cinema-program.js?v=stairs115";

const walls=["展牆 A","展牆 B","展牆 C","展牆 D"];
function button(label,description,click) {
  const b=document.createElement("button");
  b.type="button";
  b.textContent=label;
  b.setAttribute("aria-label",description);
  b.onclick=click;
  return b;
}

// Only change this exhibition's member IDs. Keep the library and hanging data intact.
export function showRoster(host,show,works,{open,add,edit,refresh,play,upload,rename,limitMB}) {
  const cinema=show.id===cinemaId;
  const header=document.createElement("div"),heading=document.createElement("h3");
  header.className="roster-header";
  heading.textContent=cinema?"播放順序":"導覽順序";
  header.append(heading);
  if(!cinema)header.append(button("＋ 從典藏庫選件","從典藏庫加入作品",add));
  else if(upload){
    const label=document.createElement("label"),input=document.createElement("input");
    label.className="catalog-upload";
    label.append("上傳影片");
    input.type="file";input.multiple=true;input.id="cinema-upload";input.accept="video/mp4,video/webm,.mp4,.webm";
    input.onchange=async()=>{
      if(!input.files.length)return;
      input.disabled=true;message.textContent="正在讀取影片…";
      try{await upload([...input.files]);}
      catch(e){message.textContent=e.message;}
      finally{input.disabled=false;input.value="";}
    };
    const hint=document.createElement("small");
    hint.className="film-hint";
    hint.textContent="MP4、WebM · 單檔 "+limitMB+" MB";
    hint.id="film-format";
    input.setAttribute("aria-describedby",hint.id);
    label.append(input);header.append(hint,label);
  }
  const list=document.createElement("ol");
  list.className="roster-list";
  const message=document.createElement("div");
  message.setAttribute("role","status");
  message.className="roster-message";
  if(cinema && !works.length)message.textContent="片單是空的。從典藏庫選片"+(upload?"，或上傳影片並入藏":"")+"。";
  function commit(id,position) {
    const index=show.ids.indexOf(id);
    if(index>=0)show.ids.splice(index,1);
    if(position>=0)show.ids.splice(position,0,id);
    refresh();
  }
  for(const [index,work] of works.entries()) {
    const row=document.createElement("li");
    row.dataset.rosterId=work.id;
    const info=cinema ? document.createElement("div") : button("","調整掛位 "+work.title,()=>open(work.id));
    info.className="roster-work";
    const caption=document.createElement("span"),title=document.createElement("strong"),meta=document.createElement("small");
    title.textContent=work.title;
    meta.textContent=[work.room,show.id==="lobby"?"":walls[work.wall],work.groupId?"連屏":"",work.artist].filter(Boolean).join(" · ");
    if(cinema){
      const name=document.createElement("input");
      name.value=work.title;
      name.setAttribute("aria-label","第 "+(index+1)+" 部影片的放映片名");
      name.title="僅變更影音館片名";
      name.onchange=()=>{
        name.value=name.value.trim() || work.title;
        if(name.value!==work.title){rename(work.id,name.value);work.title=name.value;}
      };
      name.onkeydown=e=>{if(e.key==="Enter" && !e.isComposing)name.blur();};
      caption.append(name);
    }else caption.append(title,meta);
    info.append(preview(work,false),caption);
    const order=document.createElement("select");
    order.setAttribute("aria-label",heading.textContent+" "+work.title);
    order.onfocus=()=>{
      if(order.length!==1)return;
      order.replaceChildren(...works.map((_,i)=>new Option(String(i+1),String(i))));
      order.value=String(index);
    };
    order.add(new Option(String(index+1),String(index)));
    if(works.length>1 && works.length<=50)order.onfocus();
    order.disabled=works.length<=1;
    order.onchange=()=>{
      const next=Number(order.value);
      if(next===index)return;
      commit(work.id,next);
      const updated=host.querySelectorAll(".roster-list select")[next];
      updated.focus({preventScroll:true});
      updated.scrollIntoView({block:"nearest"});
    };
    const actions=document.createElement("div");
    actions.className=cinema?"cinema-actions":"roster-actions";
    const remove=button("移出","從本展移出 "+work.title,()=>{
      commit(work.id,-1);
      const notice=host.querySelector(".roster-message");
      const undo=button("復原","復原移出 "+work.title,()=>commit(work.id,index));
      notice.append("《"+work.title+"》已移出本展，仍保留在典藏庫。",undo);
      undo.focus({preventScroll:true});
      notice.scrollIntoView({block:"nearest"});
    });
    if(cinema)actions.append(button("試播","試播 "+work.title,()=>play(work)),remove);
    else actions.append(button("回編輯","回編輯 "+work.title,()=>edit(work.id)),button("位置","位置 "+work.title,()=>open(work.id)),
      button("裝裱","裝裱 "+work.title,()=>open(work.id,"mount")),remove);
    row.append(order,info,actions);
    list.append(row);
  }
  host.replaceChildren(header,message,list);
}
