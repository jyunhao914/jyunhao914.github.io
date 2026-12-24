import {access,cloud} from "./cloud.js?v=studio112";
import {activateDrive} from "./storage.js?v=lighting121";

export function openTeam(flush){
  if(!access.owner)return;
  const dialog=document.createElement("dialog");
  dialog.className="team-dialog";
  dialog.setAttribute("aria-labelledby","team-heading");
  dialog.innerHTML=`<div class="team-head"><h2 id="team-heading">管理員</h2><button data-close>關閉</button></div>
    <p>只有你能發布、隱藏展覽或調整權限。管理員可查看私人典藏，請只新增信任的 Google 帳號。</p>
    <div class="team-head"><strong data-storage></strong><button data-activate hidden>啟用 Google 雲端硬碟</button></div>
    <p role="status"></p>
    <form hidden>
      <label>Google 帳號<input required name="email" type="email" autocomplete="off" placeholder="name@example.com"></label>
      <div class="team-head"><label><input type="checkbox" name="library"> 作品編輯</label><label><input type="checkbox" name="layout"> 展覽佈置</label><button class="action">新增管理員</button></div>
      <small>不勾選即為唯讀。管理員可從登入頁選擇 Google 帳號。</small>
    </form>
    <div class="members"></div><button hidden data-retry>重新連線</button>`;
  document.body.append(dialog);
  const $=s=>dialog.querySelector(s),form=$("form"),status=$('[role=status]'),activation=$("[data-activate]");
  const storage=$("[data-storage]"),retry=$("[data-retry]"),members=$(".members");
  storage.textContent=access.drive?"Google 雲端硬碟":"私人 GitHub 資料庫";
  $("[data-close]").onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
  async function run(task){
    status.textContent="正在確認雲端權限…";
    retry.hidden=true;dialog.querySelectorAll("button:not([data-close])").forEach(b=>b.disabled=true);
    try{
      const result=await task();
      storage.textContent=access.drive?"Google 雲端硬碟":"私人 GitHub 資料庫";
      activation.hidden=access.drive && result.enabled;
      form.hidden=!activation.hidden;
      status.textContent=form.hidden?"切換前會先核對檔案。原儲存庫保留歷史版本。":result.members.length+" 位管理員";
      members.replaceChildren();
      for(const item of result.members){
        const row=document.createElement("div");
        row.className="team-member";
        row.innerHTML='<strong></strong><div class="team-head"><label><input type="checkbox" name="library"> 作品編輯</label><label><input type="checkbox" name="layout"> 展覽佈置</label><button>儲存</button><button>停用</button></div>';
        row.querySelector("strong").textContent=item.email;
        for(const name of ["library","layout"])row.querySelector("[name="+name+"]").checked=item[name];
        row.querySelector("button").onclick=()=>change(row,item.email);
        row.querySelector("button:last-child").onclick=()=>{if(confirm("停用 "+item.email+"？現有登入也會失效。"))change(row,item.email,true);};
        members.append(row);
      }
    }catch(e){status.textContent=e.message;retry.hidden=false;}
    finally{dialog.querySelectorAll("button").forEach(b=>b.disabled=false);}
  }
  const refresh=()=>run(()=>cloud("members"));
  const change=(el,email,remove=false)=>run(async()=>{
    const result=await cloud("manage",{email,remove,library:el.querySelector("[name=library]").checked,layout:el.querySelector("[name=layout]").checked});
    form.reset();return result;
  });
  form.onsubmit=e=>{
    e.preventDefault();
    const email=form.elements.email.value.trim().toLowerCase();
    if([...members.querySelectorAll("strong")].some(n=>n.textContent===email)){status.textContent="此帳號已在下方清單，請直接修改權限。";return;}
    change(form,email);
  };
  activation.onclick=()=>run(async()=>{
    await flush();
    status.textContent="正在核對原檔及資料庫，請保留此頁。";
    await activateDrive();
    location.reload();
    return cloud("members");
  });
  retry.onclick=refresh;refresh();
}
