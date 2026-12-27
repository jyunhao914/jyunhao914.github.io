// Independent recordings. Artist, source and license for each file are in media/music/credits.txt.
const featured=[
  {title:"舒曼 · 夢幻曲",src:"media/music/traumerei.mp3"},
  {title:"蕭邦 · 降 E 大調夜曲",src:"media/music/nocturne.mp3"},
  {title:"薩替 · 第一號吉諾佩第",src:"media/music/gymnopedie.mp3"},
  {title:"德布西 · 月光",src:"media/music/clair-de-lune.mp3"},
  {title:"馬斯奈 · 泰綺思冥想曲",src:"media/music/meditation.mp3"},
  {title:"巴哈 · G 弦之歌",src:"media/music/air.mp3"}
];
const volumeKey="museum.music.volume",pauseKey="museum.music.paused";
const quiet=8;
const clamp=value=>Math.min(100,Math.max(0,Math.round(value)));

function uploads(show,room=false){
  if(!Array.isArray(show?.playlist))return [];
  return show.playlist.flatMap((src,i)=>{
    if(typeof src!=="string" || !/^(media\/|data:audio\/|https:\/\/|blob:)/i.test(src))return [];
    const name=show.playlistTitles?.[i];
    const title=typeof name==="string" && name.trim() || (room?"展廳音軌 ":"大廳音軌 ")+(i+1);
    return [{src,title,fade:Number(show.fade)||0,room}];
  });
}

// One audio element stays outside the disposable 3D scenes and the two menus.
export function lobbyMusic(){
  const el=id=>document.getElementById(id);
  const stage=el("lobbyStage"),audio=el("music"),toggle=el("lobbyMusic");
  const panel=el("lobbyMusicPanel"),picker=el("lobbyTrack"),status=el("lobbyMusicStatus");
  const play=el("lobbyPlay"),mute=el("musicMute"),slider=el("vol");
  const entries=[...document.querySelectorAll("[data-music-open]")];
  const home=panel.parentElement;
  let lobby=[],room=[],tracks=featured,index=0;
  let volume=quiet,unmuteVolume=quiet,customVolume=false;
  // Availability controls only the floating lobby button. The audio element
  // spans the walk from lobby to gallery even while both menus are hidden.
  let ambience=false,indoor=false,away=false,activated=false,waiting=true;
  let intent="ambient",inRoom=false,leaving=false;
  let speaker=1,levelAtEar=1,target=1,ramp=0,lastTick;
  let context,gain,nativeVolume=true,opener,request=0,started=false;
  try{
    if(localStorage.getItem(pauseKey)==="1")intent="paused";
    const stored=localStorage.getItem(volumeKey);
    if(stored!==null && Number.isFinite(+stored)){
      volume=clamp(+stored);
      customVolume=true;
      if(volume)unmuteVolume=volume;
    }
  }catch{}
  // Some phones ignore HTMLMediaElement.volume. Detect this while silent and
  // attach a Web Audio gain control only in a user gesture on those devices.
  try{
    audio.volume=.5;
    nativeVolume=audio.volume===.5;
  }catch{nativeVolume=false;}
  function unlock(){
    if(nativeVolume)return;
    try{
      if(!context){
        const AudioEngine=window.AudioContext || window.webkitAudioContext;
        context=new AudioEngine();
        const level=context.createGain();
        level.gain.value=volume/100*levelAtEar;
        const source=context.createMediaElementSource(audio);
        source.connect(level).connect(context.destination);
        gain=level;
      }
      if(context.state!=="running")context.resume().catch(()=>{});
    }catch{
      status.textContent="此裝置請用音量鍵調整";
    }
  }
  function applyVolume(){
    const fade=tracks[index].fade;
    let level=volume/100*levelAtEar;
    if(fade>0 && Number.isFinite(audio.duration) && audio.duration>0)
      level*=Math.max(0,Math.min(1,audio.currentTime/fade,(audio.duration-audio.currentTime)/fade));
    if(gain)gain.gain.setTargetAtTime(level,context.currentTime,.012);
    else if(nativeVolume)audio.volume=level;
    audio.muted=volume===0;
  }
  // Keep the visitor's volume dial independent of propagation. A soft
  // diffuse field remains in the galleries beyond the lobby loudspeaker.
  function easeLevel(now){
    const dt=Math.min(70,Math.max(0,now-lastTick));
    lastTick=now;
    levelAtEar+=(target-levelAtEar)*(1-Math.exp(-dt/155));
    if(audio.paused || document.hidden || Math.abs(target-levelAtEar)<.001)levelAtEar=target;
    applyVolume();
    ramp=levelAtEar===target?0:requestAnimationFrame(easeLevel);
    if(leaving && !ramp && !levelAtEar)reconcile();
  }
  function updateLevel(){
    target=inRoom ? .42 : speaker;
    if(!ramp && target===levelAtEar)return;
    if(audio.paused || document.hidden){
      cancelAnimationFrame(ramp);
      ramp=0;
      levelAtEar=target;
      applyVolume();
      return;
    }
    if(ramp)return;
    lastTick=performance.now();
    ramp=requestAnimationFrame(easeLevel);
  }
  function sync(){
    const playing=!audio.paused && !audio.ended && !audio.error;
    const title=tracks[index].title;
    play.title=playing?"暫停":"播放";
    play.setAttribute("aria-label",play.title);
    play.dataset.playing=String(playing);
    toggle.dataset.playing=String(playing);
    toggle.title=playing?"播放中 · "+title:"音樂";
    for(const entry of entries)entry.querySelector("[data-now-playing]").textContent=playing?title:"";
    stage.dispatchEvent(new CustomEvent("stereostate",{detail:{playing,title,index,volume:volume/100}}));
  }
  function setVolume(value,save=true){
    volume=clamp(value);
    if(volume)unmuteVolume=volume;
    slider.value=String(volume);
    slider.setAttribute("aria-valuetext",volume+"%");
    slider.style.setProperty("--level",volume+"%");
    el("volumeValue").textContent=volume+"%";
    mute.title=volume?"靜音":"解除靜音";
    mute.setAttribute("aria-label",mute.title);
    mute.dataset.silent=String(!volume);
    if(save){
      customVolume=true;
      try{localStorage.setItem(volumeKey,String(volume));}catch{}
    }
    applyVolume();
    if(save){
      activated=true;
      resume();
    }
    sync();
  }
  function close(restoreFocus=false){
    if(panel.hidden)return;
    panel.hidden=true;
    panel.querySelector(".reference-music").open=false;
    opener?.setAttribute("aria-expanded","false");
    if(restoreFocus)opener?.focus({preventScroll:true});
    opener=null;
    if(panel.parentElement!==home)home.append(panel);
  }
  function open(button=toggle,focus=false){
    if(button===opener){close(true);return;}
    close();
    opener=button;
    if(button!==toggle)button.after(panel);
    panel.hidden=false;
    button.setAttribute("aria-expanded","true");
    if(button!==toggle)panel.scrollIntoView({block:"nearest"});
    if(focus)play.focus({preventScroll:true});
  }
  function clear(){
    ++request;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    status.textContent="";
  }
  function refresh(){
    const current=tracks[index];
    tracks=featured.concat(lobby,room);
    const found=tracks.findIndex(t=>t===current || (t.room===current.room && t.src===current.src));
    index=Math.max(0,found);
    if(found<0){
      clear();
      // A track belonging to a previous room must not restart as track 1.
      intent="paused";
    }
    picker.replaceChildren();
    for(const [label,items] of [["美術館選曲",featured],["大廳選曲",lobby],["本展音樂",room]]){
      if(!items.length)continue;
      const group=document.createElement("optgroup");
      group.label=label;
      for(const t of items)group.append(new Option(t.title,String(tracks.indexOf(t))));
      picker.append(group);
    }
    picker.selectedIndex=index;
    sync();
  }
  function remember(playing){
    activated=true;
    intent=playing?"manual":"paused";
    try{
      if(playing)localStorage.removeItem(pauseKey);
      else localStorage.setItem(pauseKey,"1");
    }catch{}
  }
  function inside(){return indoor && !away && !document.hidden;}
  function resume(){
    if(!ambience || !inside() || !activated || !waiting || !volume || intent==="paused")return;
    if(!audio.paused || audio.error)return;
    start();
  }
  function reconcile(){
    if(!ambience)return;
    leaving=false;
    if(inside()){resume();return;}
    // Suspend, without losing the visitor's position or recording an explicit pause.
    waiting=true;
    ++request;
    if(!audio.paused)audio.pause();
  }
  function gesture(event){
    // Mouse presses activate immediately. A touch activates on release.
    if((event.type==="pointerdown" && event.pointerType!=="mouse") ||
       (event.type==="pointerup" && event.pointerType==="mouse") ||
       (event.type==="click" && event.detail))return;
    if(!event.isTrusted || event.repeat || event.metaKey || event.altKey || event.ctrlKey ||
       event.key==="Escape" || event.target.closest?.("#lobbyMusicPanel,#lobbyMusic,[data-music-open]"))return;
    activated=true;
    if(context && context.state!=="running" && inside() && intent!=="paused")unlock();
    resume();
  }
  function start(){
    waiting=false;
    const id=++request;
    status.textContent="";
    started=true;
    // A visitor can still deliberately play from the garden menu. This
    // is separate from sound leaking out through the open lobby door.
    if(!indoor && !inRoom && intent==="manual"){
      leaving=false;
      speaker=.42;
      updateLevel();
    }
    unlock();
    // A device ignoring media volume must never start at full hardware volume.
    if(intent==="ambient" && !nativeVolume && !gain){waiting=true;return;}
    if(audio.getAttribute("src")!==tracks[index].src)audio.src=tracks[index].src;
    if(audio.error)audio.load();
    applyVolume();
    audio.play().catch(error=>{
      if(id!==request || error.name==="AbortError")return;
      // A walk initiated outdoors may cross the threshold after activation
      // expires on mobile. Retry only from the next actual interaction.
      waiting=error.name==="NotAllowedError";
      status.textContent=error.name==="NotAllowedError"?"請按播放繼續":"音檔無法播放，請換一首";
      sync();
    });
  }
  function togglePlay(){
    const playing=audio.paused || audio.error || audio.ended;
    remember(playing);
    if(playing)start();
    else{++request;audio.pause();}
    sync();
  }
  function select(next,autoplay){
    index=(next+tracks.length)%tracks.length;
    picker.selectedIndex=index;
    if(autoplay)start();
    else if(audio.hasAttribute("src"))clear();
    sync();
  }
  function step(by){
    remember(!audio.paused);
    select(index+by,!audio.paused);
  }
  audio.addEventListener("ended",()=>{
    if(ambience && (!inside() || intent==="paused"))return;
    // Automatic ambience stays with the bundled recording. Only an
    // explicit track choice enters the visitor's or exhibition playlist.
    if(intent==="ambient"){
      audio.currentTime=0;
      start();
      return;
    }
    // Exhibition-only tracks keep their own loop once explicitly selected.
    const startAt=tracks[index].room?tracks.length-room.length:0;
    const endAt=tracks[index].room?tracks.length:tracks.length-room.length;
    select(index+1<endAt?index+1:startAt,true);
  });
  audio.addEventListener("timeupdate",()=>{if(tracks[index].fade)applyVolume();});
  audio.addEventListener("play",sync);
  audio.addEventListener("playing",()=>{status.textContent="";sync();});
  audio.addEventListener("waiting",()=>{if(!audio.paused)status.textContent="載入中…";});
  audio.addEventListener("pause",()=>{if(!audio.error)status.textContent="";sync();});
  audio.addEventListener("error",()=>{
    if(audio.hasAttribute("src"))status.textContent="音檔無法播放，請換一首";
    sync();
  });
  toggle.onclick=e=>open(toggle,!e.detail);
  for(const entry of entries)entry.onclick=e=>open(entry,!e.detail);
  play.onclick=togglePlay;
  el("lobbyPrevious").onclick=()=>step(-1);
  el("lobbyNext").onclick=()=>step(1);
  el("lobbyMusicClose").onclick=()=>close(true);
  picker.onchange=()=>{remember(true);select(picker.selectedIndex,true);};
  slider.oninput=()=>setVolume(slider.valueAsNumber);
  mute.onclick=()=>setVolume(volume?0:unmuteVolume);
  const actions={
    open:()=>open(),play:togglePlay,previous:()=>step(-1),next:()=>step(1),
    louder:()=>setVolume(volume+5),softer:()=>setVolume(volume-5)
  };
  stage.addEventListener("lobbystereo",e=>{
    const action=e.detail?.action;
    if(!toggle.hidden && Object.hasOwn(actions,action))actions[action]();
  });
  stage.addEventListener("viewerready",sync);
  document.addEventListener("pointerdown",e=>{
    if(opener===toggle && !panel.contains(e.target) && !toggle.contains(e.target))close();
  },true);
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape" && opener && !home.contains(opener)){
      e.preventDefault();e.stopPropagation();close(true);
    }
  },true);
  window.addEventListener("pagehide",()=>{
    close();away=true;
    if(ambience)reconcile();else audio.pause();
  });
  window.addEventListener("pageshow",()=>{away=false;reconcile();});
  document.addEventListener("visibilitychange",reconcile);
  refresh();
  setVolume(volume,false);
  return {
    get open(){return !panel.hidden;},
    close,
    enableAmbience(){
      if(ambience)return;
      ambience=true;
      for(const type of ["pointerdown","pointerup","keydown","click"])
        document.addEventListener(type,gesture,true);
    },
    setDistance(metres,blocked=false,path=1){
      if(!Number.isFinite(metres) || inRoom || (!indoor&&!leaving))return;
      speaker=path*(blocked ? .34 : 1)*Math.max(.18,1/(1+.19*Math.max(0,metres-1.1)));
      updateLevel();
    },
    setIndoor(value,crossing=false){
      const changed=indoor!==value;
      indoor=value;
      if(crossing && changed && ambience){
        // Keep the same transport through the doorway. The next camera
        // sample sets the actual gain, even if the visitor turns back.
        if(!indoor && !audio.paused && !document.hidden && !away && levelAtEar>0){
          leaving=true;
          speaker=0;
          updateLevel();
          return;
        }
        if(indoor && audio.paused){
          // Never start at the old (possibly full) speaker level.
          speaker=0;
          updateLevel();
        }
      }
      reconcile();
    },
    setAvailable(value){if(!value)close();toggle.hidden=!value;},
    setExhibition(show){
      lobby=uploads(show);
      refresh();
      if(!ambience && !started && !customVolume && Number.isFinite(show?.volume))setVolume(100*show.volume,false);
    },
    setRoom(show,insideGallery){
      close();
      room=uploads(show,true);
      inRoom=Boolean(show);
      if(insideGallery!==undefined)indoor=insideGallery;
      updateLevel();
      refresh();
      reconcile();
      if(!ambience && !started && !customVolume && room.length && Number.isFinite(show?.volume))setVolume(100*show.volume,false);
    }
  };
}
