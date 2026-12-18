// Keep the visitor's selection across openings, but never start playback on their behalf.
const featured=[
  {id:"pO609FvLvtc",title:"在美術館聽到的平靜鋼琴"},
  {id:"gStD9yTDxgE",title:"In Paradisum · Sarah Brightman",list:"PLFPTWyLuntz8LvYUZKJIKxPkjIg8dlQR2"},
  {id:"-MEjaHzrcuU",title:"心ほどけるピアノ · Kigokoro Café BGM"},
  {id:"1prweT95Mo0",title:"巴哈《第一號無伴奏大提琴組曲・前奏曲》 · 馬友友"},
  {id:"ERw-7ethThU",title:"德布西《月光》 · Alice Sara Ott"},
  {id:"2WfaotSK3mI",title:"薩替《第一號吉諾佩第》 · Rousseau"}
];

export function lobbyMusic(){
  const el=id=>document.getElementById(id);
  const toggle=el("lobbyMusic"), panel=el("lobbyMusicPanel"), picker=el("lobbyTrack");
  const media=el("lobbyMedia"), watch=el("lobbyWatch"), status=el("lobbyMusicStatus");
  let tracks=featured, volume=.5;
  function stop(){
    const audio=media.querySelector("audio");
    if(audio){
      audio.onerror=null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    // Removing the frame also destroys its browsing context, including a playing playlist.
    media.replaceChildren();
    watch.hidden=true;
    status.textContent="";
  }
  function close(restoreFocus=false){
    if(panel.hidden)return;
    stop();
    panel.hidden=true;
    toggle.setAttribute("aria-expanded","false");
    if(restoreFocus)toggle.focus({preventScroll:true});
  }
  function load(){
    if(panel.hidden)return;
    stop();
    const track=tracks[picker.selectedIndex];
    if(track.id){
      const embed=new URL("https://www.youtube.com/embed/"+track.id);
      const original=new URL("https://www.youtube.com/watch");
      original.searchParams.set("v",track.id);
      embed.searchParams.set("playsinline","1");
      if(track.list){
        embed.searchParams.set("list",track.list);
        original.searchParams.set("list",track.list);
      }
      const frame=document.createElement("iframe");
      frame.referrerPolicy="strict-origin-when-cross-origin";
      frame.title=track.title+" · YouTube";
      frame.allow="encrypted-media; fullscreen";
      frame.src=embed.href;
      media.append(frame);
      watch.href=original.href;
      watch.hidden=false;
    }else{
      const audio=document.createElement("audio");
      audio.controls=true;
      audio.preload="none";
      audio.volume=volume;
      audio.setAttribute("aria-label",track.title);
      status.textContent=(picker.selectedIndex+1)+" / "+tracks.length;
      audio.onerror=()=>{status.textContent="音檔無法播放";};
      audio.src=track.src;
      media.append(audio);
    }
  }
  function setExhibition(show){
    const uploads=Array.isArray(show?.playlist)?show.playlist:[];
    volume=Number.isFinite(show?.volume)?Math.max(0,Math.min(1,show.volume)):.5;
    const current=tracks[picker.selectedIndex];
    tracks=featured.concat(uploads.flatMap((src,i)=>{
      if(typeof src!=="string" || !/^(media\/|data:audio\/|https:\/\/|blob:)/i.test(src))return [];
      const title=show.playlistTitles?.[i];
      const name=typeof title==="string" ? title.trim():"";
      return [{src,title:name || "大廳音軌 "+(i+1)}];
    }));
    const index=tracks.findIndex(t=>t===current || (t.src && t.src===current?.src));
    picker.replaceChildren(...tracks.map((track,i)=>new Option(track.title,String(i))));
    // A directory refresh must not interrupt the same recording or keep a withdrawn one.
    picker.selectedIndex=Math.max(0,index);
    if(index<0)close();
  }
  function step(direction){
    picker.selectedIndex=(picker.selectedIndex+direction+tracks.length)%tracks.length;
    load();
  }
  setExhibition(null);
  toggle.onclick=event=>{
    if(!panel.hidden){close(true);return;}
    toggle.setAttribute("aria-expanded","true");
    panel.hidden=false;
    load();
    if(!event.detail)picker.focus({preventScroll:true});
  };
  picker.onchange=load;
  el("lobbyPrevious").onclick=()=>step(-1);
  el("lobbyNext").onclick=()=>step(1);
  el("lobbyMusicClose").onclick=()=>close(true);
  window.addEventListener("pagehide",()=>close());
  document.addEventListener("visibilitychange",()=>{if(document.hidden)close();});
  return {
    get open(){return !panel.hidden;},
    setExhibition,close,
    setAvailable(value){if(!value)close();toggle.hidden=!value;}
  };
}
