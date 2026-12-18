export const cinemaId="cinema",cinemaRoom="影音館";
// Apps Script accepts 36,000,000 raw bytes. The original private JSON
// store allows 85 MB including base64 and the draft's other metadata.
export const filmLimitMB=drive=>drive?36:63;

// A missing room is an older draft. An existing empty programme is a curator's
// choice and must stay empty, even after a refresh, a restore or a new login.
export function ensureCinema(db,access){
  if(!access.layout || db.shows.some(s=>s.id===cinemaId))return;
  let film=db.arts.find(a=>a.type==="影片" && a.src==="media/motion.mp4" && a.libraryState==="collected");
  if(!film && access.owner && access.library){
    let id="7";
    for(let i=1;db.arts.some(a=>a.id===id);i++)id="cinema-motion-"+i;
    film={id,title:"洄流",artist:"虛擬策展工作室",category:"動態影像",type:"影片",src:"media/motion.mp4",
      description:"以「動態影像」為創作語彙，探索空間中的秩序與節奏。",libraryState:"collected",
      room:"映像廳",wall:1,x:0,y:1.8,z:0,width:2.35,height:1.65,rotate:0,
      kelvin:3800,power:18,angle:34,lx:0,ly:1.65,lz:2,frame:"木框",frameWidth:.07,mat:.09,depth:.07,finish:"霧面"};
    db.arts.push(film);
  }
  const show={id:cinemaId,title:cinemaRoom,description:"",start:"",end:"",playlist:[],volume:.5,fade:0,
    ids:[],layout:{},status:"草稿"};
  if(film)addFilm(show,film);
  db.shows.push(show);
}

export function filmProblem(work){
  if(work?.type!=="影片")return "影音館只能加入影片。";
  if(!work.title?.trim())return "請填寫片名。";
  if(typeof work.src!=="string" || !work.src.trim())return "請先加入影片檔案。";
  return "";
}
export function addFilm(show,work){
  const problem=filmProblem(work);
  if(problem)throw Error(problem);
  if(show.ids.includes(work.id))return false;
  show.ids.push(work.id);
  show.layout[work.id]={...show.layout[work.id],room:cinemaRoom};
  return true;
}

// Read only the headers before copying the file into the existing private
// media store. A video in a regular exhibition still needs sensible dimensions.
export async function importFilm(file,defaults,fileData,limitMB){
  const type=file.type || (/\.mp4$/i.test(file.name)?"video/mp4":/\.webm$/i.test(file.name)?"video/webm":"");
  if(!file.size || !["video/mp4","video/webm"].includes(type))throw Error("請選擇 MP4 或 WebM 影片。");
  if(file.size>limitMB*1000000)throw Error("影片檔案過大，請壓縮至 "+limitMB+" MB 以內再上傳。");
  const video=document.createElement("video"),url=URL.createObjectURL(file);
  video.muted=true;video.playsInline=true;video.preload="metadata";
  try{
    await new Promise((resolve,reject)=>{
      const fail=()=>{clearTimeout(timer);reject(Error("無法讀取《"+file.name+"》，請確認影片能在這個瀏覽器播放。"));};
      const timer=setTimeout(fail,15000);
      video.onerror=fail;
      video.onloadedmetadata=()=>{
        if(!video.videoWidth || !video.videoHeight)return fail();
        clearTimeout(timer);resolve();
      };
      video.src=url;
    });
    const height=Math.min(1.65,2.35*video.videoHeight/video.videoWidth);
    return {...defaults,id:crypto.randomUUID(),title:file.name.replace(/\.[^.]+$/,"").trim() || "未命名影片",
      libraryState:"collected",category:"影片",type:"影片",src:await fileData(file,type),
      width:Math.max(.05,height*video.videoWidth/video.videoHeight),height:Math.max(.05,height),autoMount:true};
  }finally{
    video.onerror=video.onloadedmetadata=null;
    video.removeAttribute("src");video.load();URL.revokeObjectURL(url);
  }
}
