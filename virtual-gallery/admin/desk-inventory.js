import {discipline,attributes,disciplines} from "./collection.js?v=touch100";
import { artworkList } from "./art-preview.js?v=studio112";

export const inventoryMarkup = `
  <div class="inventory-sources" role="group" aria-label="作品來源">
    <button type="button" id="inventory-shown" aria-controls="included-works">本展作品</button>
    <button type="button" id="inventory-available" aria-controls="available-works">典藏庫</button>
  </div>
  <div id="included-works"><p id="wall-progress"></p><p id="wall-capacity"></p><div id="wall-list"></div></div>
  <div id="available-works" hidden>
    <label>目標展間<select id="inventory-room"></select></label>
    <small>不限類別。選件只加入本展草稿，上架後才會公開。</small>
    <label>作品屬性<select id="available-discipline"><option value="">全部分類</option></select></label>
    <label>搜尋典藏庫<input id="available-query" type="search" placeholder="作品名、創作者、分類或展間"></label>
    <div id="available-list"></div>
    <p id="available-empty" role="status" hidden></p>
  </div>`;

export function bindInventory(panel, library, show, browser, onAdd, onSourceChange, {works,rooms,room,wallNames,caption,onWall}) {
  const get = selector => panel.querySelector(selector);
  const members = new Map(works.map(w=>[w.id,w]));
  const target = get("#inventory-room");
  target.replaceChildren(...rooms.map(name=>new Option(caption?.(name) || name,name)));
  if(onWall){
    target.parentElement.firstChild.textContent="目標牆面";
    get("#available-works small").textContent="尺寸為可掛寬 × 高。迎賓木牆、東側長椅牆可低掛，座椅會遮住下緣。";
  }
  target.value = room;
  const available = [...library].reverse().sort((a,b)=>Number(members.has(a.id))-Number(members.has(b.id)));
  const preferred = available.findIndex(work => work.id === browser.preferred);
  if (preferred > 0) available.unshift(available.splice(preferred, 1)[0]);
  const shownButton = get("#inventory-shown"), availableButton = get("#inventory-available");
  shownButton.textContent = "本展作品（" + members.size + "）";
  availableButton.textContent = "典藏庫（" + available.length + "）";
  const query = get("#available-query"), list = get("#available-list");
  const filter=get("#available-discipline");
  for(const name of disciplines.filter(name=>available.some(a=>attributes(a).includes(name))))filter.add(new Option(name,name));
  filter.value=browser.discipline || "";
  filter.onchange=()=>{browser.discipline=filter.value;drawAvailable();};
  query.value = browser.query;
  function drawAvailable() {
    const term = browser.query.trim().toLocaleLowerCase();
    const matches = available.filter(work =>
      (!filter.value || attributes(work).includes(filter.value)) && [work.title, work.artist, discipline(work), work.type, members.get(work.id)?.room].join(" ").toLocaleLowerCase().includes(term)
    );
    artworkList(list, matches, null, id=>onAdd(id,target.value), work => {
      const current=members.get(work.id);
      const location=current ? [current.room,wallNames[current.wall]].filter(Boolean).join(" · ") : "";
      return [work.artist,discipline(work),location].filter(Boolean).join(" · ");
    });
    for (const [index, button] of Array.from(list.children).entries()) {
      button.removeAttribute("aria-current");
      const work=matches[index], current=members.get(work.id);
      const label = document.createElement("span");
      label.className = "inventory-add";
      label.textContent = !current ? "加入" : current.room===target.value ? "編輯" : current.groupId ? "整組移入" : "移入";
      button.setAttribute("aria-label", !current ? "將《"+work.title+"》加入本展" :
        label.textContent+"《"+work.title+"》 · "+target.value);
      button.append(label);
    }
    const empty = get("#available-empty");
    empty.hidden = matches.length > 0;
    empty.textContent = matches.length ? "" : available.length ? "沒有符合搜尋的作品。" :
      "請先在編輯庫完成入藏。";
  }
  function switchSource(availableOpen) {
    browser.available = availableOpen;
    shownButton.setAttribute("aria-pressed", String(!availableOpen));
    availableButton.setAttribute("aria-pressed", String(availableOpen));
    get("#included-works").hidden = availableOpen;
    get("#available-works").hidden = !availableOpen;
    if (availableOpen) drawAvailable();
    else list.replaceChildren();
  }
  shownButton.onclick = () => { switchSource(false); onSourceChange(); };
  availableButton.onclick = () => { switchSource(true); onSourceChange(); };
  target.onchange = ()=>{drawAvailable();onWall?.(target.value);};
  query.oninput = () => { browser.query = query.value; drawAvailable(); };
  switchSource(browser.available);
}
