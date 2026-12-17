import {preview} from "./art-preview.js?v=actions88";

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
export function showRoster(host,show,works,{open,add,edit,refresh}) {
  const header=document.createElement("div"),heading=document.createElement("h3");
  header.className="roster-header";
  heading.textContent="導覽順序";
  header.append(heading,button("＋ 從典藏庫選件","從典藏庫加入作品",add));
  const list=document.createElement("ol");
  list.className="roster-list";
  const message=document.createElement("div");
  message.setAttribute("role","status");
  message.className="roster-message";
  function commit(id,position) {
    const index=show.ids.indexOf(id);
    if(index>=0)show.ids.splice(index,1);
    if(position>=0)show.ids.splice(position,0,id);
    refresh();
  }
  for(const [index,work] of works.entries()) {
    const row=document.createElement("li");
    row.dataset.rosterId=work.id;
    const info=button("","調整掛位 "+work.title,()=>open(work.id));
    info.className="roster-work";
    const caption=document.createElement("span"),title=document.createElement("strong"),meta=document.createElement("small");
    title.textContent=work.title;
    meta.textContent=[work.room,show.id==="lobby"?"":walls[work.wall],work.groupId?"連屏":"",work.artist].filter(Boolean).join(" · ");
    caption.append(title,meta);
    info.append(preview(work,false),caption);
    const order=document.createElement("select");
    order.setAttribute("aria-label","導覽順序 "+work.title);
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
    actions.className="roster-actions";
    const remove=button("移出","從本展移出 "+work.title,()=>{
      commit(work.id,-1);
      const notice=host.querySelector(".roster-message");
      const undo=button("復原","復原移出 "+work.title,()=>commit(work.id,index));
      notice.append("《"+work.title+"》已移出本展，仍保留在典藏庫。",undo);
      undo.focus({preventScroll:true});
      notice.scrollIntoView({block:"nearest"});
    });
    actions.append(button("回編輯","回編輯 "+work.title,()=>edit(work.id)),button("位置","位置 "+work.title,()=>open(work.id)),
      button("裝裱","裝裱 "+work.title,()=>open(work.id,"mount")),remove);
    row.append(order,info,actions);
    list.append(row);
  }
  host.replaceChildren(header,message,list);
}
