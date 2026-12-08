const storageKey="virtual-gallery.visitor-controls";
const defaults={keyboard:1,joystick:1,landmarks:true,welcomed:false};
export const preferences={...defaults};
try {
  const saved=JSON.parse(localStorage.getItem(storageKey) || "{}");
  for(const name of ["keyboard","joystick"]) {
    if(Number.isFinite(saved?.[name]))preferences[name]=Math.max(.5,Math.min(8,saved[name]));
  }
  for(const name of ["welcomed","landmarks"]) {
    if(typeof saved?.[name]==="boolean")preferences[name]=saved[name];
  }
} catch {}

function save() {
  try {localStorage.setItem(storageKey,JSON.stringify(preferences));} catch {}
}

export const elevationKeys={KeyE:1,PageUp:1,KeyQ:-1,PageDown:-1};

export function visitorGuide(getView,startTour) {
  const byId=id=>document.getElementById(id);
  const dialog=byId("visitorGuide"), settings=byId("guideSettings"), close=byId("guideDone");
  const height=byId("eyeHeight"), heightText=byId("eyeValue");
  const steps={
    grounds:["從戶外入館","點入口前的「進入大廳」，鏡頭會帶你沿步道走進室內。"],
    lobby:["在大廳選一個展廳","點石牌上的廳名入場，也可以從「展廳名錄」選擇。"],
    room:["走到作品面前","點作品或地上的觀賞點，鏡頭會移到畫前。想坐著欣賞，可開啟全螢幕自動導覽。"],
    catalogue:["從作品清單出發","選擇展覽，點「進入 3D 展廳」開始參觀。"]
  };
  let opener=null, refreshTimer, lastZone;
  function sync() {
    const {zone,controller,tourAvailable}=getView();
    byId("guideTour").disabled=!tourAvailable;
    byId("guideTour").hidden=zone==="catalogue";
    if(zone!==lastZone){
      const [title,tip]=steps[zone];
      byId("guideStep").textContent=title;
      byId("guideDirection").textContent=tip;
      lastZone=zone;
    }
    const eye=controller?.eyeLevel;
    height.disabled=!eye;
    if(eye){
      height.min=Math.round(eye.min*100);height.max=Math.floor(eye.max*100);
      height.value=Math.round(eye.value*100);
    }
    const text=eye ? height.value+" 公分" : "進入 3D 場景後可調整";
    if(heightText.textContent!==text){
      heightText.textContent=text;
      height.setAttribute("aria-valuetext",text);
    }
  }
  for(const name of ["keyboard","joystick"]) {
    const input=byId(name+"Speed"), output=byId(name+"Value");
    function display(){
      input.value=preferences[name];
      output.textContent=input.value+" 倍";
      input.setAttribute("aria-valuetext",output.textContent);
    }
    display();
    input.oninput=()=>{preferences[name]=Number(input.value);display();save();};
  }
  const pins=byId("showLandmarks");
  pins.checked=preferences.landmarks;
  pins.onchange=()=>{preferences.landmarks=pins.checked;save();};
  height.oninput=()=>{getView().controller?.setEyeLevel(Number(height.value)/100);sync();};
  function open(button,adjust=false) {
    if(dialog.open)return;
    opener=button;
    settings.open=adjust;
    const full=document.fullscreenElement;
    (full && full!==document.documentElement ? full : document.body).append(dialog);
    sync();
    close.textContent=button ? "返回參觀" : "開始參觀";
    dialog.showModal();
    if(adjust)byId("keyboardSpeed").focus({preventScroll:true});
    refreshTimer=setInterval(sync,220);
  }
  close.onclick=()=>dialog.close();
  byId("guideTour").onclick=()=>{
    const {zone,tourAvailable}=getView();
    if(!tourAvailable)return;
    opener=null;
    dialog.close();
    startTour(zone);
  };
  dialog.addEventListener("close",()=>{
    clearInterval(refreshTimer);
    if(!preferences.welcomed){preferences.welcomed=true;save();}
    if(opener?.getClientRects().length)opener.focus({preventScroll:true});
    else {
      const {zone}=getView();
      const stage=zone==="room" ? byId("stage") : zone==="catalogue" ? null : byId("lobbyStage");
      (stage?.querySelector("canvas") || stage || byId("enter")).focus({preventScroll:true});
    }
    opener=null;
    document.dispatchEvent(new Event("visitorguidedismissed"));
  });
  for(const button of document.querySelectorAll("[data-visitor-guide]"))
    button.onclick=()=>open(button,button.hasAttribute("data-adjust"));
  return {welcome(){if(!preferences.welcomed)open(null);}};
}
