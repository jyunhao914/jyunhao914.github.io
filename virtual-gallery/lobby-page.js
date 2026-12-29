// The public room directory remains usable while WebGL loads or when it is unavailable.
export function lobbyPage(enterRoom,prepareRoom,recordZone,music,preparedRoom,openPlace) {
  const el=id=>document.getElementById(id), entrance=el("hallEntrance"), stage=el("lobbyStage");
  const panel=el("lobbyDirectoryPanel"), directory=el("lobbyDirectory"), message=el("lobbyMessage");
  const arcadeLink=el("lowerGallery");
  const stereoBack=el("stereoBack");
  const enter=el("lobbyEnterDoor"), expand=el("lobbyExpand"), home=el("lobbyHome"), retry=el("lobbyRetry");
  let directCentre,scene,sceneEvents, generation=0, active=false, unavailable=false, fallbackFull=false, quietTimer, zone="grounds";
  let works=[],previewWork,rooms=[], directoryState="loading", pointer, crossing=false, blend, pendingEntry=false;
  let arrivalRoute=null, lastBearing="";
  function entranceBearing(x,y,keepClear) {
    if(!Number.isFinite(x) || !Number.isFinite(y))return;
    const left=Math.max(-50,Math.min(150,(x+1)*50)).toFixed(2);
    // Leave the eye-level sightline through the doors unobstructed.
    const lift=Math.abs(x)<.9 && Math.abs(y)<.7 ? 18 : 0;
    const top=keepClear ? "0" : Math.max(-50,Math.min(150,(1-y)*50+lift)).toFixed(2);
    const angle=Math.abs(x)>1 || Math.abs(y)>1 ? Math.atan2(-y,x)*180/Math.PI : lift ? -90 : -45;
    const key=[left,top,angle.toFixed(1)].join("/");
    if(key===lastBearing)return;
    lastBearing=key;
    enter.dataset.anchored="";
    enter.style.setProperty("--entry-x","clamp(74px,"+left+"%,calc(100% - 74px))");
    enter.style.setProperty("--entry-y","clamp(95px,"+top+"%,calc(100% - var(--nav-clearance)))");
    enter.style.setProperty("--entry-arrow",angle.toFixed(1)+"deg");
  }
  const fullscreen=()=>document.fullscreenElement===document.documentElement || fallbackFull;
  function reveal() {
    clearTimeout(quietTimer);
    entrance.classList.remove("lobby-quiet");
    if(active && fullscreen() && !panel.open && !entrance.querySelector(".lobby-head :focus-visible, #lobbyEnterDoor:focus-visible")) {
      quietTimer=setTimeout(()=>entrance.classList.add("lobby-quiet"),2800);
    }
  }
  function syncFullscreen() {
    const label=fullscreen() ? "退出全螢幕" : "全螢幕";
    expand.querySelector(".lobby-tool-label").textContent=label;
    expand.setAttribute("aria-label",label);
    expand.setAttribute("aria-pressed",String(fullscreen()));
    reveal();
  }
  expand.onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
    else if(fallbackFull)fallbackFull=false;
    else {
      try {await document.documentElement.requestFullscreen({navigationUI:"hide"});}
      catch {fallbackFull=true;}
    }
    syncFullscreen();
    stage.querySelector("canvas")?.focus({preventScroll:true});
  };
  document.addEventListener("fullscreenchange",()=>{if(active)syncFullscreen();});
  function showDirectory() {
    if(!active || crossing)return;
    music.close();
    prepareRoom();
    scene?.setPaused(true);
    reveal();
    if(!panel.open){
      for(const detail of panel.querySelectorAll("details[open]"))detail.open=false;
      panel.scrollTop=0;
      panel.showModal();
    }
  }
  directory.onclick=showDirectory;
  // Signs act on pointerup. WebKit can then send a synthetic click to the
  // newly opened list or to the return button on the room loading screen.
  stage.addEventListener("touchend",event=>{
    if((panel.open || crossing) && event.cancelable)event.preventDefault();
  },{passive:false});
  el("lobbyDirectoryClose").onclick=()=>panel.close();
  panel.addEventListener("click",event=>{
    if(event.target!==panel || (unavailable && zone==="lobby"))return;
    const r=panel.getBoundingClientRect();
    if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom)panel.close();
  });
  panel.addEventListener("cancel",e=>{if(unavailable && zone==="lobby")e.preventDefault();});
  panel.addEventListener("close",()=>{
    if(panel.contains(el("lobbyMusicPanel")))music.close();
    if(!active || panel.open || unavailable || crossing || stage.querySelector("dialog[open]"))return;
    scene?.setPaused(false);
    if(el("quickPanel").hidden)stage.querySelector("canvas")?.focus({preventScroll:true});
    reveal();
  });
  const nightWalk=el("nightWalk");
  nightWalk.onclick=()=>openPlace("fireflies");
  arcadeLink.onclick=()=>openPlace("arcade");
  el("upperGallery").onclick=()=>openPlace("upper");
  home.onclick=()=>{
    panel.close();
    scene?.setPaused(false);
    scene?.home();
    // A refresh or shared link should return to the start, not the old stop.
    if(scene)recordZone(zone);
  };
  enter.onclick=()=>{
    if(zone!=="grounds")return;
    if(unavailable){showDirectory();return;}
    if(scene)scene.enterMuseum();
    else {pendingEntry=true;enter.disabled=true;}
  };
  enter.addEventListener("focus",reveal);
  el("lobbyGrounds").onclick=()=>{
    if(panel.open)panel.close();
    scene?.setPaused(false);
    scene?.exitMuseum();
    stage.querySelector("canvas")?.focus({preventScroll:true});
  };
  stage.addEventListener("lobbyblanktap",reveal);
  stereoBack.onclick=()=>{music.close();scene?.leaveStereo();};
  entrance.addEventListener("keydown",e=>{
    if(e.key==="Tab")reveal();
    if(e.key==="Escape" && music.open){e.preventDefault();e.stopPropagation();music.close(true);return;}
    if(e.key==="Escape" && !stereoBack.hidden && !panel.open){
      e.preventDefault();e.stopPropagation();scene?.leaveStereo();return;
    }
    if(e.key==="Escape" && fallbackFull && !panel.open){fallbackFull=false;syncFullscreen();}
  },true);
  stage.addEventListener("pointerdown",e=>{
    if(!fullscreen())return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(e.target.closest(".walk-stick"))entrance.classList.add("lobby-quiet","stick-active");
  },true);
  stage.addEventListener("pointermove",e=>{
    if(pointer?.id===e.pointerId && Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>6)
      entrance.classList.add("lobby-quiet");
  },true);
  function release(e) {
    if(pointer?.id!==e.pointerId)return;
    pointer=null;
    entrance.classList.remove("stick-active");
  }
  window.addEventListener("pointerup",release,true);
  window.addEventListener("pointercancel",release,true);
  function setZone(value,crossing=false) {
    zone=value;
    document.body.dataset.zone=zone;
    entrance.dataset.zone=zone;
    const outside=zone==="grounds";
    music.setAvailable(!outside);
    music.setIndoor(!outside,crossing);
    nightWalk.hidden=!outside || !scene || unavailable;
    if(!outside && !navigator.connection?.saveData)prepareRoom();
    enter.hidden=!outside || unavailable;
    el("entranceTitle").textContent=outside ? "美術館園區" : "展場大廳";
    stage.setAttribute("aria-label",outside ? "可步行的美術館園區" : "可步行的 3D 展場大廳");
    stage.querySelector("canvas")?.setAttribute("aria-label",outside ? "美術館園區" : "展場大廳");
    el("lobbyHint").textContent=outside ? "拖曳環顧 · 沿石徑入館" : "沿走廊左轉下樓到展廊，直行上二樓。";
    el("lobbyGrounds").hidden=outside || unavailable;
    home.textContent=outside ? "回到園區起點" : "回到大廳起點";
    document.title=el("entranceTitle").textContent+"｜虛擬策展工作室";
  }
  // Keep at most one suspended park. A new catalogue can arrive while it
  // is hidden, so apply those changes before the next visible frame.
  let queuedVisit,startingSports=false;
  let parked=false, refreshDoors=false, refreshWorks=false;
  const signs=()=>rooms.map(({title,room,show,sections})=>({title,room,showId:show.id,show,sections}));
  function destroyScene() {
    queuedVisit=null;startingSports=false;
    parked=refreshDoors=refreshWorks=false;
    ++generation;
    directCentre?.dispose();directCentre=null;
    sceneEvents?.abort();
    sceneEvents=null;
    scene?.dispose();
    scene=null;
    lastBearing="";
    delete enter.dataset.anchored;
    stage.replaceChildren();
  }
  function failed() {
    if(arrivalRoute){const route=arrivalRoute;arrivalRoute=null;queueMicrotask(route.enter);}
    destroyScene();
    arcadeLink.hidden=el("upperGallery").hidden=true;
    unavailable=true;
    nightWalk.hidden=true;
    music.setAvailable(false);
    const outside=zone==="grounds";
    enter.hidden=!outside;
    enter.disabled=false;
    enter.querySelector("span").textContent="瀏覽展廳";
    enter.setAttribute("aria-label","開啟選單");
    el("lobbyGrounds").hidden=true;
    delete message.dataset.loading;
    message.textContent="此裝置可從選單選擇展覽。";
    message.hidden=false;
    if(rooms.length)el("hallStatus").textContent="請從選單選擇展廳。";
    el("lobbyDirectoryClose").hidden=!outside;
    home.hidden=el("lobbyHint").hidden=el("lobbyMotion").hidden=true;
    retry.hidden=false;
    if(!outside){
      showDirectory();
      el("hallList").querySelector("a")?.focus({preventScroll:true});
      panel.scrollTop=0;
    }

  }
  function destination(startZone) {
    const search=new URLSearchParams(location.search);
    // A plain visitor URL opens above the forecourt. Walking links, previews,
    // specific destinations and guided visits keep their own entry positions.
    const arrival=startZone==="grounds" && !location.hash && !pendingEntry &&
      !["entry","view","tour","studio-preview"].some(k=>search.has(k)) &&
      !location.pathname.startsWith("/preview/");
    const view=arrival?"arrival":search.get("view"),light=search.get("light");
    return {
      startZone,gardenView:view==="sports-entrance"?"sports":view,
      playSports:startZone==="grounds" && view==="sports",
      lightPreview:startZone!=="grounds"?null:["night","dusk"].includes(light)?light:view==="fireflies"?"night":null,
      fromRoom:{id:search.get("fromShow"),room:search.get("fromRoom")}
    };
  }
  function leftSports(){
    // Back to the park lands at the sports entrance. Don't reopen the
    // directory if this spot is revisited with the browser's Back button.
    if(active && new URLSearchParams(location.search).get("view")==="sports")
      recordZone("grounds",true,"sports-entrance");
  }
  async function start(startZone,exit,recovering=false) {
    destroyScene();
    const version=generation;
    unavailable=false;
    retry.hidden=true;
    arcadeLink.hidden=el("upperGallery").hidden=true;
    home.disabled=true;
    home.hidden=el("lobbyDirectoryClose").hidden=el("lobbyMotion").hidden=false;
    pendingEntry=startZone==="grounds" && enter.hasAttribute("data-requested");
    enter.removeAttribute("data-requested");
    setZone(startZone);
    enter.disabled=pendingEntry;
    enter.querySelector("span").textContent="進入大廳";
    enter.setAttribute("aria-label","進入展場大廳");
    el("lobbyGrounds").disabled=true;
    message.dataset.loading="";
    const target=destination(startZone);
    startingSports=target.playSports;
    message.textContent=startZone==="lobby"?"大廳載入中…":target.playSports?"運動中心載入中…":"戶外園區載入中…";
    message.hidden=false;
    el("lobbyHint").hidden=true;
    try {
      // A direct sports visit needs neither the park nor a second WebGL
      // context. Only build the garden if the visitor leaves via its door.
      if(target.playSports && !panel.open && !pendingEntry){
        const {sportsCentre}=await import("./sports-centre.js?v=nature200");
        if(!active || version!==generation)return;
        if(!panel.open && !pendingEntry){
          const ui=document.createElement("dialog");
          ui.className="sport-house";ui.setAttribute("aria-label","運動中心");
          stage.append(ui);ui.showModal();
          message.hidden=true;
          try{
            await new Promise(resolve=>{
              directCentre=sportsCentre(()=>import("./vendor/three.module.js"),ui,resolve);
            });
          }finally{
            if(ui.open)ui.close();
            ui.remove();
          }
          if(!active || version!==generation)return;
          directCentre=null;
          leftSports();
          message.textContent="戶外園區載入中…";message.hidden=false;
          stage.dispatchEvent(new Event("discardnavigation"));
        }
      }
      const {loadLobby}=await import("./lobby.js?v=nature200").catch(error=>{
        // Older browsers may ignore modulepreload and only report the
        // missing module here. Keep the existing retry UI in source mode.
        if(active && version===generation)window.dispatchEvent(new Event("visitorloaderror"));
        throw error;
      });
      if(!active || version!==generation)return;
      startingSports=false;
      let initialRooms=rooms,initialState=directoryState,initialWorks=works;
      const current=()=>active && version===generation;
      const ready=await loadLobby(stage,signs(),index=>{
        if(active && !panel.open && rooms[index])enterRoom(rooms[index]);
      },{
        preparedRoom,
        // The catalogue can finish during one of the park construction
        // steps. Use that result before creating the gallery corridor.
        currentCatalogue(){
          if(initialRooms===rooms && initialState===directoryState && initialWorks===works)return;
          initialRooms=rooms;initialState=directoryState;initialWorks=works;
          return {doors:signs(),directoryState,works,previewWork};
        },
        onReady(){
          if(!active || version!==generation)return;
          message.hidden=true;
          el("lobbyHint").hidden=false;
        },
        ...target,
        onFoot:view=>{if(current() && !queuedVisit)recordZone("grounds",true,view);},
        onView:view=>{if(current() && !queuedVisit)recordZone("grounds",true,view);},
        enterArcade:door=>{
          if(!active || panel.open || crossing)return;
          const entry=rooms.find(r=>r.show.id===door.showId);
          if(entry)enterRoom({...entry,room:door.room,walking:true});
        },
        directoryState,works,previewWork,onZone:value=>{
          if(!current() || queuedVisit)return;
          if(zone!==value)recordZone(value);
          setZone(value,true);
        },onDirectory:showDirectory,onEntranceBearing:entranceBearing,
        onStereoDistance:(metres,blocked,path)=>music.setDistance?.(metres,blocked,path),
        onStereoFocus:focused=>{stereoBack.hidden=!focused;},
        onTravel:(walking,arrived)=>{
          if(walking)music.close();
          entrance.classList.toggle("portal-walking",walking);
          if(!walking && arrivalRoute){
            const route=arrivalRoute;arrivalRoute=null;
            if(arrived==="museum")queueMicrotask(route.enter);
            else route.cancel();
          }
        }
      },current);
      if(!ready)return;
      if(!current()){ready.dispose();return;}
      scene=ready;
      if(initialRooms!==rooms || initialState!==directoryState)scene.setDoors(signs(),directoryState);
      if(initialWorks!==works)scene.setWorks(works);
      if(queuedVisit){
        const next=queuedVisit;
        queuedVisit=null;
        scene.visit({...next,directoryState},leftSports);
      }
      scene.acceptInput();
      const canvas=stage.querySelector("canvas");
      sceneEvents=new AbortController();
      function recoverLobby(e){
        if(version!==generation)return;
        if(!active){destroyScene();return;}
        e.preventDefault();
        // Discard the old GPU objects while their context is lost. A
        // hidden backdrop must never take over from an incoming gallery.
        if(crossing){destroyScene();return;}
        if(recovering){failed();return;}
        start(zone,null,true);
      }
      canvas.addEventListener("webglcontextlost",recoverLobby,{once:true,signal:sceneEvents.signal});
      canvas.addEventListener("lobbyrendererror",recoverLobby,{once:true,signal:sceneEvents.signal});
      if(canvas.getContext("webgl2").isContextLost()){
        recoverLobby(new Event("webglcontextlost"));
        return;
      }
      nightWalk.hidden=zone!=="grounds";
      arcadeLink.hidden=el("upperGallery").hidden=false;
      home.disabled=false;
      enter.disabled=false;
      el("lobbyGrounds").disabled=false;
      if(panel.open)scene.setPaused(true);
      else if(pendingEntry)scene.enterMuseum();
      await exit;
      if(active && !panel.open && version===generation)canvas.focus({preventScroll:true});
    } catch {if(active && version===generation)failed();}
  }
  retry.onclick=()=>{unavailable=false;panel.close();start(zone);};
  function resetCrossing() {
    blend?.cancel();
    blend=null;
    crossing=false;
    stage.inert=false;
    el("portalWait").hidden=true;
    entrance.classList.remove("portal-approach","portal-outgoing","portal-blending","portal-walking");
  }
  return {
    get active(){return active;},
    get crossing(){return crossing;},
    get controller(){return active ? scene : null;},
    follow(startZone){
      if(!active || unavailable || crossing || startingSports || directCentre)return false;
      if(!scene && destination(startZone).playSports)return false;
      if(panel.open)panel.close();
      music.close();
      arrivalRoute=null;
      pendingEntry=false;
      // This transition already has a history entry. Only a subsequent
      // crossing on foot should push another one.
      setZone(startZone);
      // A new outdoor stop or floor during construction only changes the
      // camera. Finish the same park once and land at the latest request.
      if(!scene){
        queuedVisit=destination(startZone);
        message.textContent=startZone==="lobby"?"大廳載入中…":"戶外園區載入中…";
        return true;
      }
      scene.setPaused(false);
      scene.visit({...destination(startZone),directoryState},leftSports);
      reveal();
      return true;
    },
    walkToFirstRoom(enter,cancel){
      if(!active || unavailable || zone!=="grounds")return false;
      if(panel.open)panel.close();
      scene?.setPaused(false);
      arrivalRoute={enter,cancel};
      if(!scene){pendingEntry=true;return true;}
      if(scene.enterMuseum())return true;
      arrivalRoute=null;return false;
    },
    setExhibition(show,selected){
      music.setExhibition(show);
      works=show?.works || [];previewWork=selected;
      if(parked)refreshWorks=true;
      else if(active)scene?.setWorks(works);
    },
    setRooms(doors,state="ready") {
      rooms=doors;directoryState=state;
      if(parked)refreshDoors=true;
      else if(active)scene?.setDoors(signs(),state);
    },
    open(doors,zone,exit,expanded) {
      resetCrossing();
      active=true;rooms=doors;fallbackFull=expanded;
      document.body.classList.add("in-lobby");
      directory.disabled=false;
      syncFullscreen();
      if(parked){
        parked=false;
        try{
          pendingEntry=false;
          setZone(zone);
          if(refreshDoors)scene.setDoors(signs(),directoryState);
          if(refreshWorks)scene.setWorks(works);
          refreshDoors=refreshWorks=false;
          message.hidden=true;
          el("lobbyHint").hidden=false;
          enter.disabled=false;
          scene.setPaused(false);
          scene.visit({...destination(zone),directoryState},leftSports);
          reveal();
          return;
        }catch{ /* A discarded graphics surface can always start clean. */ }
      }
      start(zone,exit);
    },
    choose(index) {
      if(!active || !scene || unavailable || crossing)return false;
      if(panel.open)panel.close();
      scene.setPaused(false);
      stage.querySelector("canvas")?.focus({preventScroll:true});
      return scene.enterDoor(index);
    },
    hold() {
      if(crossing)return fallbackFull;
      crossing=true;
      // A corridor still being built must not publish its initial
      // viewpoint after the visitor has already chosen an exhibition.
      if(!scene){destroyScene();message.hidden=true;}
      music.setAvailable(false);
      scene?.setPaused(true);
      stage.inert=true;
      entrance.classList.add("portal-outgoing");
      el("portalWait").hidden=false;
      return fallbackFull;
    },
    async revealRoom() {
      el("portalWait").hidden=true;
      entrance.classList.add("portal-blending");
      const duration=matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 140;
      blend=entrance.animate([{opacity:1},{opacity:0}],{duration,easing:"ease-in-out",fill:"forwards"});
      await blend.finished.catch(()=>{});
    },
    close() {
      if(!active)return false;
      arrivalRoute=null;
      const inherited=fallbackFull;
      music.setAvailable(false);
      active=false;unavailable=false;fallbackFull=false;pointer=null;
      resetCrossing();
      stage.dispatchEvent(new Event("discardnavigation"));
      clearTimeout(quietTimer);
      entrance.classList.remove("lobby-quiet","stick-active");
      document.body.classList.remove("in-lobby");
      delete document.body.dataset.zone;
      if(panel.open)panel.close();
      if(scene && message.hidden && !previewWork){
        scene.park();
        parked=true;
      }else destroyScene();
      return inherited;
    }
  };
}
