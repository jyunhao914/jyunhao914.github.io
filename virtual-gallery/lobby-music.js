// Independent recordings. Artist, source and license for each file are in media/music/credits.txt.
const featured=[
  {title:"舒曼 · 夢幻曲",src:"media/music/traumerei.mp3"},
  {title:"蕭邦 · 降 E 大調夜曲",src:"media/music/nocturne.mp3"},
  {title:"薩替 · 第一號吉諾佩第",src:"media/music/gymnopedie.mp3"},
  {title:"德布西 · 月光",src:"media/music/clair-de-lune.mp3"},
  {title:"馬斯奈 · 泰綺思冥想曲",src:"media/music/meditation.mp3"},
  {title:"巴哈 · G 弦之歌",src:"media/music/air.mp3"}
];
const volumeKey="museum.music.volume";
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
  let volume=50,unmuteVolume=50,customVolume=false;
  let context,gain,nativeVolume=true,opener,request=0,started=false;
  try{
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
        gain=context.createGain();
        const source=context.createMediaElementSource(audio);
        source.connect(gain).connect(context.destination);
      }
      if(context.state!=="running")context.resume().catch(()=>{});
    }catch{
      status.textContent="此裝置請用音量鍵調整";
    }
  }
  function applyVolume(){
    const fade=tracks[index].fade;
    let level=volume/100;
    if(fade>0 && Number.isFinite(audio.duration) && audio.duration>0)
      level*=Math.max(0,Math.min(1,audio.currentTime/fade,(audio.duration-audio.currentTime)/fade));
    if(gain)gain.gain.setTargetAtTime(level,context.currentTime,.012);
    else if(nativeVolume)audio.volume=level;
    audio.muted=volume===0;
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
    if(found<0)clear();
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
  function start(){
    const id=++request;
    status.textContent="";
    started=true;
    unlock();
    if(audio.getAttribute("src")!==tracks[index].src)audio.src=tracks[index].src;
    if(audio.error)audio.load();
    applyVolume();
    audio.play().catch(error=>{
      if(id!==request || error.name==="AbortError")return;
      status.textContent=error.name==="NotAllowedError"?"請按播放繼續":"音檔無法播放，請換一首";
      sync();
    });
  }
  function togglePlay(){
    if(audio.paused || audio.error || audio.ended)start();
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
  function step(by){select(index+by,!audio.paused);}
  audio.addEventListener("ended",()=>{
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
  picker.onchange=()=>select(picker.selectedIndex,true);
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
  window.addEventListener("pagehide",()=>{close();audio.pause();});
  refresh();
  setVolume(volume,false);
  return {
    get open(){return !panel.hidden;},
    close,
    setAvailable(value){if(!value)close();toggle.hidden=!value;},
    setExhibition(show){
      lobby=uploads(show);
      refresh();
      if(!started && !customVolume && Number.isFinite(show?.volume))setVolume(100*show.volume,false);
    },
    setRoom(show){
      close();
      room=uploads(show,true);
      refresh();
      if(!started && !customVolume && room.length && Number.isFinite(show?.volume))setVolume(100*show.volume,false);
    }
  };
}
