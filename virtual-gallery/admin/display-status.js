import {liveExhibitions} from "./storage.js?v=collection90";

const date=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Taipei"});

// Index by public identity, never by title or by the exhibition currently selected.
export function displayIndex(db,live,today=date.format()){
  const byId=new Map(db.arts.filter(a=>a.libraryState==="collected").map(a=>[a.id,{
    active:[],draft:[],scheduled:[],ended:[],status:"未展出"
  }]));
  const shows=new Map(db.shows.map(s=>[s.id,s]));
  for(const s of live){
    const show=shows.get(s.id);
    const state=s.start && s.start>today ? "scheduled" : s.end && s.end<today ? "ended" : "active";
    for(const w of s.works){
      const key=show?.ids.includes(w.id) ? w.id : show?.publicWorkIds?.[w.id] || w.id;
      const entry=byId.get(key);
      if(entry && !entry[state].includes(s))entry[state].push(s);
    }
  }
  for(const s of db.shows){
    if(s.status==="歷史典藏")continue;
    for(const id of s.ids){
      const entry=byId.get(id);
      if(entry && ![...entry.active,...entry.scheduled,...entry.ended].some(x=>x.id===s.id))entry.draft.push(s);
    }
  }
  for(const e of byId.values()){
    if(e.active.length)e.status="展出中";
    else if(e.scheduled.length)e.status="等待開展";
    else if(e.draft.length)e.status="已選入草稿";
    else if(e.ended.length)e.status="展期已結束";
  }
  return byId;
}

export function watchDisplay(host,db,change){
  let timer,sequence=0;
  async function check(force=false){
    clearTimeout(timer);
    const current=++sequence;
    let result;
    try{result=displayIndex(db,await liveExhibitions(force));}
    catch{result=null;}
    if(current!==sequence || !host.isConnected)return;
    change(result);
    // Avoid a full catalogue transfer every minute for an idle tab.
    if(!document.hidden && result)timer=setTimeout(()=>check(true),300000);
  }
  function visible(){
    if(!document.hidden)check(true);
    else clearTimeout(timer);
  }
  document.addEventListener("visibilitychange",visible);
  check();
  return {refresh:()=>check(true),dispose(){
    clearTimeout(timer);
    sequence++;
    document.removeEventListener("visibilitychange",visible);
  }};
}
