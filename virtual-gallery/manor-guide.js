import {manorPlaces} from "./manor-plan.js?v=estate174";

// Locations follow the physical plan with the front entrance at the bottom.
const seats=[...manorPlaces.values()].filter(p=>p.seat);
const destinations=[
  ["library","書房",34,16],["parlour","客廳",50,16],["dining","餐廳",66,16],
  ["onsen","湯屋",83,40],["watercourt","水舞花園",50,49],["poolbar","吧台",90,56],
  ["putting","推桿果嶺",18,61],["pool","泳池",82,73],["roses","花廊",27,85],["manor","山莊前庭",51,85]
];
const landscape=`<svg aria-hidden="true" viewBox="0 0 400 310" preserveAspectRatio="none">
  <defs>
    <pattern id="trees174" width="37" height="25" patternUnits="userSpaceOnUse">
      <circle cx="12" cy="12" r="10" fill="#446648"/><circle cx="20" cy="7" r="7" fill="#608063"/>
      <circle cx="33" cy="20" r="10" fill="#375946"/><circle cx="8" cy="17" r="6" fill="#5a7852"/>
    </pattern>
  </defs>
  <path fill="url(#trees174)" d="M0 0H400V310H0Z"/>
  <rect x="13" y="22" width="374" height="266" rx="22" fill="#94a877"/>
  <path d="M0 41H200V266H0 M49 40V162H363 M270 267H370V162" stroke="#dcca9e" stroke-width="15" fill="none"/>
  <rect x="96" y="22" width="209" height="57" fill="#936343" stroke="#f1d5a8" stroke-width="4"/>
  <path fill="#624938" d="M161 15H239V84H161Z"/>
  <rect x="140" y="86" width="122" height="173" rx="2" fill="#f2e4c4"/>
  <path fill="#5a815b" d="M149 94h24v151h-24zM228 94h24v151h-24z"/>
  <path fill="#468990" d="M183 95h35v141h-35zM311 187h59v67h-59z"/>
  <path d="M103 162H300" stroke="#e3d2a8" stroke-width="16"/>
  <rect x="289" y="89" width="93" height="57" fill="#906949"/>
  <path fill="#618c4b" stroke="#759c53" stroke-width="6" d="M24 208Q34 157 84 175T111 225Q60 256 24 208Z"/>
  <path stroke="#966455" stroke-dasharray="4 10" stroke-width="22" d="M63 266H128"/>
</svg>`;
export function manorGuide(ui,estate,listen,go){
  let zone="",seated,finished=false;
  // Defer all control creation until the visitor first approaches the manor.
  let bar,map,controls,notice,marker,game;
  function init(){
    const root=document.createElement("section");
    root.className="manor-guide";root.setAttribute("aria-label","晴嵐山莊");
    root.innerHTML=`<div class="manor-notice" role="status" hidden></div>
      <div class="manor-shortcuts" hidden>
        <button type="button" data-manor="map" aria-expanded="false"><svg viewBox="0 0 24 24"><path d="M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15"/></svg>莊園地圖</button>
        <div class="manor-nearby"></div>
      </div>
      <section class="manor-map" aria-label="莊園地圖" hidden>
        <div class="manor-row"><strong>晴嵐山莊</strong><button type="button" data-manor="estate">鳥瞰</button><button type="button" data-manor="close" aria-label="收起地圖">✕</button></div>
        <div class="manor-plan">${landscape}${destinations.map(([id,name,x,z])=>'<button type="button" data-manor="'+id+'" style="left:'+x+'%;top:'+z+'%">'+name+'</button>').join("")}<i></i></div>
        <div class="manor-row"><span>● 目前位置</span><button type="button" data-manor="gate">回園區大門</button></div>
      </section>
      <section class="manor-putt" aria-label="果嶺推桿" hidden>
        <div class="manor-row"><strong role="status"></strong><button type="button" data-manor="finish" aria-label="離開練習">✕</button></div>
        <label>方向<input type="range" min="-24" max="24" step="0.5" value="0"><output></output></label>
        <label>力道<input type="range" min="4" max="13" step=".1" value="8"><output></output></label>
        <button type="button" data-manor="putt">推桿</button>
      </section>`;
    ui.append(root);
    bar=root.querySelector(".manor-shortcuts");map=root.querySelector(".manor-map");
    controls=root.querySelector(".manor-nearby");notice=root.querySelector(".manor-notice");
    marker=map.querySelector("i");game=root.querySelector(".manor-putt");
    listen(root,"click",e=>{
      const id=e.target.closest("[data-manor]")?.dataset.manor;
      if(!id)return;
      if(id==="map"||id==="close")return showMap(map.hidden);
      if(id==="retry")return estate.load();
      if(id==="show"){estate.scene.toggle();zone="";return;}
      if(id==="finish")return endGame();
      if(id==="putt")return putt();
      showMap(false);
      if(id==="stand"){
        const {eye,target}=manorPlaces.get(seated);
        go({eye:[eye[0],1.6,eye[2]],target});
      }else if(id==="play"){
        go("putting");game.hidden=false;setupShot();
      }else go(id);
    });
    listen(game,"input",aim);
    listen(document,"keydown",e=>{
      if(e.key!=="Escape")return;
      if(!map.hidden)showMap(false);
      else if(!game.hidden)endGame();
    });
    listen(ui.parentNode??document,"pointerdown",e=>{
      if(!map.hidden && !root.contains(e.target))showMap(false);
    },true);
  }
  function showMap(show){
    map.hidden=!show;bar.firstElementChild.setAttribute("aria-expanded",String(show));
    if(show)endGame();
  }
  function endGame(){
    if(game.hidden)return;
    game.hidden=true;estate.scene.green.leave();
  }
  function aim(){
    const [dir,dist]=game.querySelectorAll("input"),[a,b]=game.querySelectorAll("output");
    const angle=Number(dir.value);
    a.value=(angle<0?"左 ":angle>0?"右 ":"")+Math.abs(angle)+"°";
    b.value=Number(dist.value).toFixed(1)+" m";
    estate.scene.green.aim(angle);
  }
  function setupShot(){
    const {green}=estate.scene;green.restart();finished=false;
    game.querySelector("strong").textContent="第 "+green.hole+" 洞　距離 "+green.range.toFixed(1)+" m";
    for(const input of game.querySelectorAll("input"))input.disabled=false;
    const button=game.querySelector("[data-manor=putt]");
    button.textContent="推桿";button.disabled=false;aim();
  }
  function putt(){
    if(finished)return setupShot();
    const [dir,dist]=game.querySelectorAll("input"),button=game.querySelector("[data-manor=putt]");
    dir.disabled=dist.disabled=button.disabled=true;
    button.textContent="球滾動中…";
    estate.scene.green.play(Number(dir.value),Number(dist.value),(sunk,count,left)=>{
      finished=true;button.disabled=false;
      game.querySelector("strong").textContent=sunk?"進洞！用了 "+count+" 次":"離洞口還有 "+left.toFixed(2)+" m";
      button.textContent=sunk?"下一洞":"再試一次";
    });
  }
  function update(x,z,y,walking,air){
    const here=walking && x>=78 && z<11 && z> -50;
    if(!here && !bar && !air)return false;
    if(!bar)init();
    const ready=estate.state==="ready",pending=(here||air) && !ready;
    if(pending && notice.dataset.state!==estate.state){
      notice.dataset.state=estate.state;
      notice.innerHTML=estate.state==="error"?'莊園載入失敗 <button data-manor="retry">重試</button>':"莊園載入中…";
    }
    notice.hidden=!pending;
    if(!here||!ready){
      if(!bar.hidden){bar.hidden=true;showMap(false);endGame();zone="";}
      return here;
    }
    bar.hidden=false;
    if(!map.hidden){
      // Keep the position dot beside a destination when standing on it.
      const mx=Math.min(98,Math.max(2,(x-78)*1.26));
      let my=Math.min(97,Math.max(3,(z+49)*1.55));
      for(const [,name,cx,cz] of destinations){
        if(Math.abs(cx-mx)<(name.length>2?14:8) && Math.abs(cz-my)<10)
          my=cz+(my>cz?11:-11);
      }
      marker.style.left=mx+"%";marker.style.top=my+"%";
    }
    if(!game.hidden && Math.hypot(x-84.7,z+5)>.75)endGame();
    seated=y<1.35 && seats.find(p=>Math.hypot(x-p.eye[0],z-p.eye[2])<.45)?.id;
    const next=seated|| (x<104 && z> -27?(z>2?"roses":"green"):z< -29?(x<111?"west":x>125?"east":"inside"):
      x>132.5?(z< -17.5?"bath":z< -12 && x>144?"bar":"pool"):z>2?"front":"court");
    if(next===zone)return true;
    zone=next;
    const actions=[];
    function action(id,label){
      const b=document.createElement("button");
      b.type="button";b.dataset.manor=id;b.textContent=label;
      actions.push(b);return b;
    }
    if(seated)action("stand","起身");
    if(["court","front","waterside"].includes(zone)){
      const playing=estate.scene.show;
      action("show",playing?"停止水舞":"播放水舞").setAttribute("aria-pressed",String(playing));
      if(!seated)action(zone==="front"?"parlour":"waterside",zone==="front"?"進主宅":"坐下");
    }else if(!seated){
      for(const [id,text] of ({
        west:[["reader","坐下"],["parlour","客廳"]],inside:[["salonSeat","坐下賞景"],["dining","餐廳"]],
        east:[["library","書房"],["watercourt","花園"]],green:[["play","練習推桿"],["watercourt","花園"]],
        pool:[["lounger","躺椅休息"],["onsen","湯屋"]],bath:[["pool","泳池"],["poolbar","吧台"]],
        bar:[["pool","泳池"],["onsen","湯屋"]],roses:[["manor","前庭"],["putting","果嶺"]]
      })[zone]??[])action(id,text);
    }
    controls.replaceChildren(...actions);
    return true;
  }
  return {update};
}
