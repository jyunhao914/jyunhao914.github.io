import { artworkList } from "./art-preview.js?v=actions88";

export const inventoryMarkup = `
  <div class="inventory-sources" role="group" aria-label="作品來源">
    <button type="button" id="inventory-shown" aria-controls="included-works">本展作品</button>
    <button type="button" id="inventory-available" aria-controls="available-works">全部作品</button>
  </div>
  <div id="included-works"><p id="wall-progress"></p><p id="wall-capacity"></p><div id="wall-list"></div></div>
  <div id="available-works" hidden>
    <label>目標展間<select id="inventory-room"></select></label>
    <small>共用作品庫 · 不限類別。加入只影響本展，滿 10 件或牆面不足時自動分區。</small>
    <label>搜尋作品庫<input id="available-query" type="search" placeholder="作品名、創作者、分類或展間"></label>
    <div id="available-list"></div>
    <p id="available-empty" role="status" hidden></p>
  </div>`;

export function bindInventory(panel, library, show, browser, onAdd, onSourceChange, {works,rooms,room,wallNames}) {
  const get = selector => panel.querySelector(selector);
  const members = new Map(works.map(w=>[w.id,w]));
  const target = get("#inventory-room");
  target.replaceChildren(...rooms.map(name=>new Option(name,name)));
  target.value = room;
  const available = [...library].reverse().sort((a,b)=>Number(members.has(a.id))-Number(members.has(b.id)));
  const preferred = available.findIndex(work => work.id === browser.preferred);
  if (preferred > 0) available.unshift(available.splice(preferred, 1)[0]);
  const shownButton = get("#inventory-shown"), availableButton = get("#inventory-available");
  shownButton.textContent = "本展作品（" + members.size + "）";
  availableButton.textContent = "全部作品（" + available.length + "）";
  const query = get("#available-query"), list = get("#available-list");
  query.value = browser.query;
  function drawAvailable() {
    const term = browser.query.trim().toLocaleLowerCase();
    const matches = available.filter(work =>
      [work.title, work.artist, work.category, work.type, members.get(work.id)?.room].join(" ").toLocaleLowerCase().includes(term)
    );
    artworkList(list, matches, null, id=>onAdd(id,target.value), work => {
      const current=members.get(work.id);
      const location=current ? [current.room,wallNames[current.wall]].join(" · ") : "";
      return [work.artist,work.type,work.category,location].filter(Boolean).join(" · ");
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
      "請先到作品資料庫上傳或新增作品。";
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
  target.onchange = drawAvailable;
  query.oninput = () => { browser.query = query.value; drawAvailable(); };
  switchSource(browser.available);
}
