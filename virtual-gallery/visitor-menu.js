import {manorPlaces} from "./manor-plan.js?v=estate174";
import {gardenPlaces,reservePlaces} from "./garden-stops.js?v=meadow177";

const symbols={
  museum:"M2 9 12 3l10 6H2ZM5 12v6m5-6v6m4-6v6m5-6v6M3 21h18",
  layers:"m2 8 10-5 10 5-10 5L2 8Zm1 5 9 4.5 9-4.5M3 17l9 4.5 9-4.5",
  ball:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM5 5l14 14M5 19 19 5M2 11q10 0 11-9m-2 20q1-10 11-9",
  play:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM10 7.7l6.4 4.3-6.4 4.3Z",
  close:"M6 6l12 12M18 6 6 18",
  help:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2.2q-2 1-2 3m0 3h.01",
  search:"M17.5 10.4a7.1 7.1 0 1 1-14.2 0 7.1 7.1 0 1 1 14.2 0ZM16 16l5 5",
  pen:"M15 5l4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z",
  walk:"M3 11 21 3l-8 18-2-8Z",
  photo:"M3 4h18v16H3zM3 17l5-5 3 3 4-5 6 7M9 9h.01",
  arrow:"m9 6 6 6-6 6",
  eye:"M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  speed:"M3 18a10 10 0 1 1 18 0ZM12 14l4-5M6 12h.1M12 7h.1",
  manor:"M2 10l3-5h14l3 5H2ZM4 11v9h16v-9M10 20v-7h4v7M7 13v2m10-2v2",
  dial:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M2 12h3m14 0h3M12 2v3m0 14v3",
  volume:"M3 9h4l5-4v14l-5-4H3ZM16 9q3 3 0 6m3-9q6 6 0 12",
  screen:"M2 4h20v13H2zM12 17v3m-4 0h8",
  full:"M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5",
  pin:"M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  sun:"M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M19 19l-1.5-1.5M5 19l1.5-1.5M19 5l-1.5 1.5"
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[name]+'"/></svg>';
const el=(tag,name,text="")=>{
  const node=document.createElement(tag);
  node.className=name;node.textContent=text;
  return node;
};
function button(label,run,symbol){
  const node=el("button","menu-action");
  node.type="button";
  if(symbol)node.innerHTML=icon(symbol);
  node.append(el("span","",label));
  node.onclick=run;
  return node;
}
const floors=[["arcade","B1 地下展廊"],["lobby","1F 大廳"],["upper","2F 二樓展區"]];
const sites=new Map([["grounds","戶外園區步行"],...floors,...gardenPlaces,...reservePlaces,["lookout","北側觀景台"]]);
const groups=[
  ["園區導覽",["campus","gate","street","boulevard","arrival","ring","grounds","sports","forecourt","roof","pavilions","highlands"]],
  ["晴嵐山莊",["estate",...manorPlaces.keys()]],
  ["後山",["summit","mountain","cloudsea","highway","falls","creek","trail"]],
  ["花園與步道",["glasshouse","flowers","orchard","cherry","cypress","plum","gold","stream","grove","fountain","karesansui","courtyard","westcourt"]],
  ["動物與昆蟲",["fireflies","tabby","silver","scops","deer","eagle","doves","dragonfly","butterfly","beetles"]]
];
// A new garden stop must not silently become a dinosaur.
for(const [id] of gardenPlaces)if(!groups.some(([,ids])=>ids.includes(id)))groups[0][1].push(id);
const aliases={
  lobby:"展場大廳 一樓 回大廳 入口",upper:"樓上 上樓 2樓 二樓",arcade:"地下室 地下一樓 地下展廳 下樓 走廊",
  estate:"度假村 山莊 莊園 鳥瞰 庭園 別墅 地圖",manor:"莊園 入口 主宅 度假",
  library:"圖書 館 閱讀",dining:"用餐 美食 宴席",onsen:"泡湯 溫泉 SPA",pool:"泳池 度假 游泳",
  watercourt:"法式 庭院 噴泉 水舞表演",putting:"果嶺 推桿 打球 golf",roses:"玫瑰花園 步道",
  gate:"入園入口 正門 南門 校門 入口廣場",street:"車流 馬路 車水馬龍 大道 公車 街道 車道",boulevard:"鳥瞰 入口 馬路 車流 空拍",
  campus:"鳥瞰 空拍 俯瞰 地圖 空中",arrival:"首頁 微鳥瞰 初始視角 起點",grounds:"戶外 落地 步行",
  sports:"籃球 羽球 羽毛球 匹克球 桌球 乒乓球 撞球 保齡球 運動館 比賽 遊戲",
  glasshouse:"溫室 植物",orchard:"水果 採摘 蘋果 香蕉 葡萄 草莓 柳丁 鳳梨 椰子 酪梨 番茄 蕃茄 西瓜",
  fireflies:"螢火蟲 夜晚 夜景",tabby:"貓咪",silver:"貓咪",scops:"領角鴞",stream:"小橋流水",doves:"鴿子 鳥類",
  summit:"山頂 俯瞰園區 環景 鳥瞰 觀景臺",cloudsea:"遠山 山巒 高山 山峰 山脈",
  highway:"山路 髮夾彎 盤山道路 車流",falls:"溪谷 水潭 賞瀑",creek:"小溪 山溪 溪水",trail:"爬山 步道 木棧道 階梯",
  ridge:"史前山林 侏羅紀 恐龍園區 鳥瞰",lookout:"觀景臺 賞龍 遠望 看恐龍 步行",pteranodon:"翼龍"
};
const normal=s=>s.normalize("NFKC").toLowerCase().replace(/台/g,"臺").replace(/\s+/g,"");
const tabs=[["home","常用"],["exhibits","展館"],["park","園區"],["reserve","恐龍區"],["settings","設定"]];

export function visitorMenus({directory,current,openPlace,enter,works,guide,menu,music,privatePreview}){
  const byId=id=>document.getElementById(id);
  function setup(root,room){
    const find=selector=>root.querySelector(selector);
    const strip=find(".menu-find"),body=find(".menu-content"),hits=find(".menu-hits");
    const close=()=>room?menu(false):root.close();
    const cinema=()=>room&&byId("visit").classList.contains("screening");
    const isOpen=()=>room?!root.hidden:root.open;
    const closeMusic=()=>{if(root.contains(byId("lobbyMusicPanel")))music.close();};
    for(const b of root.querySelectorAll("[data-symbol]"))b.insertAdjacentHTML("afterbegin",icon(b.dataset.symbol));
    find(".museum-office a").insertAdjacentHTML("afterbegin",icon("pen"));
    if(room)find(".menu-close").onclick=close;
    find("[data-visitor-guide]").addEventListener("click",close,{capture:true});
    strip.innerHTML='<div class="menu-search">'+icon("search")+
      '<input type="search" aria-label="搜尋選單" placeholder="搜尋展覽、景點或功能" autocomplete="off" enterkeyhint="search">'+
      '<button type="button" class="menu-clear" aria-label="清除搜尋" hidden>'+icon("close")+'</button></div>'+
      '<div class="menu-tabs" role="group" aria-label="參觀選單分類"></div>';
    const input=find("input"),clear=find(".menu-clear"),nav=find(".menu-tabs");
    const pages=[...body.querySelectorAll("[data-pages]")];
    let selected="home",index=[];
    if(room)input.placeholder="搜尋作品、作者、景點或功能";
    const locations=new Map();
    function place(id){
      const b=button(sites.get(id),()=>openPlace(id));
      b.dataset.placeId=id;
      return b;
    }
    for(const [key,label] of tabs){
      if(privatePreview && ["park","exhibits","reserve"].includes(key))continue;
      const b=button(label,()=>{input.blur();show(key);});
      b.dataset.tab=key;nav.append(b);
    }
    if(privatePreview)find(".menu-travel").hidden=true;
    for(const b of root.querySelectorAll(".menu-travel [data-place-id]"))b.onclick=()=>openPlace(b.dataset.placeId);
    for(const [id] of floors)find(".menu-floors").append(place(id));
    const shortcuts=el("div","menu-jumps");
    const places=find(".menu-places");
    places.before(shortcuts);
    const sectionNames=["總覽","莊園","後山","花園","動物"];
    for(const [i,[group,ids]] of groups.entries()){
      const grid=el("div","menu-place-grid");
      for(const id of ids){
        if(!sites.has(id))continue;
        locations.set(id,group);
        if(room&&id==="grounds")continue;
        grid.append(place(id));
      }
      const heading=el("h3","menu-caption",group);
      places.append(heading,grid);
      const jump=button(sectionNames[i],()=>{
        // Scroll only the results pane. Keep search and destinations reachable.
        const inset=getComputedStyle(shortcuts).position==="sticky"?shortcuts.offsetHeight:0;
        body.scrollTop=i===0?0:body.scrollTop+heading.getBoundingClientRect().top
          -body.getBoundingClientRect().top-inset-5;
        grid.querySelector("button")?.focus({preventScroll:true});
      });
      shortcuts.append(jump);
    }
    const reserve=find('[data-pages="reserve"]');
    const overlooks=el("div","menu-place-grid reserve-views");
    const animals=el("div","menu-place-grid");
    for(const [id] of reservePlaces){
      locations.set(id,"恐龍區");
      if(id==="ridge")overlooks.append(place(id),place("lookout"));
      else animals.append(place(id));
    }
    locations.set("lookout","恐龍區");
    reserve.append(overlooks,el("h3","menu-caption","近距離觀察"),animals);
    const back=button("回到園區鳥瞰",()=>openPlace("campus"),"layers");
    back.classList.add("reserve-return");
    reserve.append(back);
    const quick=(tab,target)=>()=>guide.showQuick(true,tab,target);
    const settings=[
      ["移動與轉向速度","speed","快慢 搖桿 鍵盤 靈敏度 走路 行走 穩定 步行",quick("speed")],
      ["視角高度與俯仰","eye","抬頭 低頭 仰角 角度 視線 平視 升降",quick("view")],
      ["控制盤大小與隱藏時間","dial","消失 秒 常駐 搖桿 尺寸 按鍵",quick("dial")],
      ["畫質與效能","screen","流暢 極致 解析度 卡頓",quick("speed","quality")],
      ["環境音量","volume","環境音效 聲音 靜音 音量",quick("speed","ambientVolume")],
      ["慣用手與記住參觀位置","pin","左手 右手 搖桿 紀錄 保存",quick("speed","hand")],
      ["輕鬆慢行","walk","無障礙 慢速 銀髮 大按鈕 還原設定",quick("speed","easyWalk")],
      ["純欣賞","photo","隱藏介面 控制鍵",()=>{close();byId("hidePanels").click();}],
      ["全螢幕","full","滿版 全屏",()=>{close();byId(room?"expand":"lobbyExpand").click();}]
    ];
    const settingsList=find(".menu-settings");
    for(const [label,symbol,,run] of settings){
      const b=button(label,run,symbol);
      b.insertAdjacentHTML("beforeend",icon("arrow"));settingsList.append(b);
    }
    function show(page){
      closeMusic();
      selected=page;
      input.value="";clear.hidden=true;
      hits.hidden=true;hits.replaceChildren();
      for(const p of pages)p.hidden=p.dataset.pages!==page;
      for(const tab of nav.children)tab.setAttribute("aria-pressed",String(tab.dataset.tab===page));
      if(page==="settings"){
        const weather=find(".museum-environment-menu");
        if(weather)weather.open=true;
      }
      body.scrollTop=0;
    }
    clear.onclick=()=>{show(selected);input.focus({preventScroll:true});};
    const add=(label,group,keywords,run,symbol="arrow")=>{
      if(label)index.push({label,group,run,symbol,tokens:normal([label,group,keywords].join(" "))});
    };
    function exhibits(){
      const list=find(".menu-exhibits");
      list.replaceChildren();
      if(privatePreview)return;
      for(const {show,title,sections} of directory()){
        const single=sections.length===1 && (!sections[0][0] || sections[0][0]===title);
        const head=el("div",single?"menu-exhibit-head menu-single":"menu-exhibit-head");
        const catalogue=()=>{close();works(show);};
        const books=button(show.id==="cinema"?"影片清單":"作品清單",catalogue);
        books.setAttribute("aria-label",title+" · "+books.textContent);
        if(!single)head.append(el("h3","menu-caption",title));
        head.append(books);
        list.append(head);
        add(books.getAttribute("aria-label"),"展覽","圖錄 目錄",catalogue,"photo");
        for(const [name,count] of sections){
          const label=name||title,go=()=>{close();enter(show,name);};
          const b=button(label,go,"museum");
          const total=el("small","",count+(show.id==="cinema"?" 部影片":" 件作品"));
          if(single){
            b.querySelector("span").append(total);
            head.prepend(b);
          }else{
            b.append(total);
            b.insertAdjacentHTML("beforeend",icon("arrow"));
            list.append(b);
          }
          add(label,title===label?"展覽":title,show.id==="cinema"?"影音 影片 電影":"展廳",go,"museum");
        }
      }
    }
    function buildIndex(){
      index=[];
      if(!privatePreview){
        for(const [id,label] of sites)add(label,locations.get(id)||"展館",aliases[id],()=>openPlace(id),"pin");
      }
      exhibits();
      const control=(selector,keyword,group="常用",label)=>{
        const b=find(selector);
        if(!b || b.disabled || b.hidden || b.closest(".museum-office[hidden]"))return;
        add(label||b.textContent.trim(),group,keyword,()=>{show("home");b.click();});
      };
      if(!cinema())control("[data-visitor-guide]","怎麼 操作說明 教學 快捷鍵 手勢 鍵盤 滑鼠 搖桿");
      control(".museum-office a","登入 管理員 工作室 編輯 布展 佈展 裝裱 上架");
      control("#resumeVisit","上次 繼續");
      if(room){
        control("#leave","展覽介紹 圖錄");
        // Search the current exhibition only. Never request extra originals
        // or index other (possibly unlisted) shows on a visitor's device.
        const exhibition=current();
        if(exhibition&&!cinema())for(const item of exhibition.works){
          const choose=()=>{
            if(item.room===byId("room").value){
              const picker=byId("tour");
              const i=exhibition.works.filter(w=>w.room===item.room).indexOf(item);
              picker.value=String(i);
              picker.dispatchEvent(new Event("change"));
            }else{
              close();enter(exhibition,item.room,item.id);
            }
          };
          add(item.title,item.artist||item.room||"作品",[item.category,"作品"].join(" "),choose,"photo");
        }
      }
      if(!cinema()){
        for(const [label,symbol,terms,run] of settings)add(label,"設定",terms,run,symbol);
        control("[data-music-open]","音樂 音響 播放 換歌 選曲 曲目 聲音 音量","常用","背景音樂與音量");
        control(room?"#startRoomTour":"#museumTour","全自動 導覽 導遊");
        if(room){
          for(const id of ["studyArt","freeWalk","showMap","backPosition","resetView","backToArcade","prev","next"])control("#"+id,id==="showMap"?"地圖":"");
        }else control("#lobbyHome","重設 起點");
      }
      const gyro=find(".touch-motion button");
      if(gyro&&!cinema()&&matchMedia("(pointer:coarse)").matches)
        add("陀螺儀轉向","設定","重力感應 手機",()=>{show("settings");gyro.click();gyro.scrollIntoView({block:"nearest"});},"dial");
      add("天氣與季節","園區環境","天候 雪 雨 霧 晴朗 春 夏 秋 冬 定位 測站 我的位置",()=>{
        show("settings");
        const weather=find("[data-museum-weather]");
        weather.focus({preventScroll:true});weather.closest("details").scrollIntoView({block:"start"});
      },"sun");
    }
    function search(){
      const query=input.value.trim();
      if(!query){show(selected);return;}
      closeMusic();
      for(const p of pages)p.hidden=true;
      for(const tab of nav.children)tab.setAttribute("aria-pressed","false");
      clear.hidden=hits.hidden=false;
      const tokens=query.split(/\s+/).map(normal);
      const matching=index.filter(x=>tokens.every(t=>x.tokens.includes(t)));
      matching.sort((a,b)=>Number(normal(b.label).includes(normal(query)))-Number(normal(a.label).includes(normal(query))));
      const status=el("p","menu-caption",matching.length?"找到 "+matching.length+" 項":"找不到相符項目，試試「鳥瞰」、「恐龍」或「音量」。");
      status.setAttribute("role","status");hits.replaceChildren(status);
      for(const hit of matching){
        const b=button(hit.label,hit.run,hit.symbol);
        b.append(el("small","",hit.group));hits.append(b);
      }
      body.scrollTop=0;
    }
    input.oninput=search;
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==="Enter"||e.key==="ArrowDown"){
        e.preventDefault();
        const first=hits.querySelector("button");
        if(e.key==="Enter"&&hits.childElementCount===2)first?.click();
        else first?.focus();
      }
    };
    // Keep search results in the usable part of a phone when the software
    // keyboard covers the bottom of the layout viewport.
    function fitKeyboard(){
      const vp=window.visualViewport;
      if(!vp||!isOpen())return;
      const typing=vp.scale===1&&innerHeight-vp.height>110;
      root.classList.toggle("typing",typing);
      if(typing){
        root.style.setProperty("--screen-h",vp.height+"px");
        root.style.setProperty("--screen-y",vp.offsetTop+"px");
      }
    }
    window.visualViewport?.addEventListener("resize",fitKeyboard);
    window.visualViewport?.addEventListener("scroll",fitKeyboard);
    function opened(){
      if(!isOpen())return;
      if(!room){
        const choice=byId("lobbyStage").querySelector(".garden-focus");
        find(".menu-location").textContent=choice&&!choice.hidden?choice.value:byId("entranceTitle").textContent;
      }
      fitKeyboard();buildIndex();
      const stop=!room && !privatePreview && byId("lobbyStage").dataset.reserve;
      for(const button of reserve.querySelectorAll("[data-place-id]")){
        if(stop===button.dataset.placeId)button.setAttribute("aria-current","location");
        else button.removeAttribute("aria-current");
      }
      show(stop?"reserve":"home");
    }
    new MutationObserver(opened).observe(root,{attributes:true,attributeFilter:[room?"hidden":"open"]});
    // Allow the public directory to finish loading while a visitor searches.
    new MutationObserver(()=>{
      if(!isOpen())return;
      buildIndex();if(input.value)search();
    }).observe(byId("hallList"),{childList:true});
  }
  setup(byId("lobbyDirectoryPanel"),false);
  setup(byId("visitMenu"),true);
}
