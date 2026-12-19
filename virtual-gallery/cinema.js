// A fixed sight line keeps the projection square to the viewer. Paint the room
// only when its size changes. The native video stays at its own resolution.
function auditorium(canvas,screen){
  const {width:w,height:h}=canvas.getBoundingClientRect();
  if(!w || !h)return;
  const d=Math.min(2,devicePixelRatio||1,3200/w,2200/h);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  const g=canvas.getContext("2d",{alpha:false});
  g.scale(canvas.width/w,canvas.height/h);
  const sw=Math.min(w*(w<640 ? .86 : .72),Math.max(100,h-(h<510?158:195))*16/9,h*1.18);
  const sh=sw*9/16,c=w/2,x=c-sw/2,y=Math.max(h<510?56:68,h*.432-sh/2);
  Object.assign(screen.style,{width:sw+"px",height:sh+"px",left:x+"px",top:y+"px"});
  const left=x-Math.min(w*.044,sh*.11,x*.38),top=Math.max(18,y-Math.max(h*.06,25));
  const foot=Math.min(h*.80,y+sh+h*.092),mid=(top+foot)/2;
  const fill=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  function ramp(a,b,d,e,...colors){
    const t=g.createLinearGradient(a,b,d,e);
    colors.forEach((v,i)=>t.addColorStop(i/(colors.length-1),v));return t;
  }
  function light(x,y,rx,ry,color){
    g.save();g.translate(x,y);g.scale(rx,ry);
    const r=g.createRadialGradient(0,0,0,0,0,1);
    r.addColorStop(0,color);r.addColorStop(1,"transparent");
    fill(r,-1,-1,2,2);g.restore();
  }
  function line(a,b,x,y,color,size=1){
    g.beginPath();g.moveTo(a,b);g.lineTo(x,y);g.strokeStyle=color;g.lineWidth=size;g.stroke();
  }
  function box(color,x,y,w,h,r){
    g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill();
  }
  // Charcoal soffit and back wall. The same vanishing point projects the
  // ceiling joints, wooden side fins, coves and aisle edges.
  fill(ramp(0,0,0,top,"#0b0909","#201a17","#372619"),0,0,w,h);
  for(let i=1;i<12;i++){
    const u=left+(w-left*2)*i/12,k=mid/(mid-top),a=c+(u-c)*k;
    line(a,0,u,top,"#090807",2);
    line(a+2,0,u+1,top,"#ffffff0c");
  }
  for(const f of [.24,.61,.92])line(0,top*f,w,top*f,"#090704",1.5);
  fill(ramp(0,top,0,foot,"#52361f","#30231c","#211b19","#191515","#30231b"),left,top,w-2*left,foot-top);
  for(let i=1;i<16;i++){
    const u=left+(w-left*2)*i/16;
    line(u,top,u,foot,"#08050288",1.2);
    line(u+1,top,u+1,foot,"#e7bc830f");
  }
  fill("#ffd99a",left,top,w-2*left,1.5);
  light(c,top,w*.51,h*.078,"#e8a05978");
  fill(ramp(0,foot,0,h,"#30231b","#130f10","#080709"),0,foot,w,h-foot);
  light(c,foot,w*.54,h*.24,"#c7a08333");
  for(const side of [1,-1]){
    g.save();
    if(side<0){g.translate(w,0);g.scale(-1,1);}
    const ceiling=u=>mid+(top-mid)*(c-u)/(c-left),floor=u=>mid+(foot-mid)*(c-u)/(c-left);
    g.beginPath();g.moveTo(0,ceiling(0));g.lineTo(left,top);g.lineTo(left,foot);g.lineTo(0,floor(0));g.clip();
    fill("#120d0a",0,0,left,h);
    const pitch=Math.max(4.4,Math.min(w/155,10));
    for(let u=left;u>0;){
      const p=pitch*((c-u)/(c-left))**2;
      const shade=.68+.10*Math.cos(u*3)+.09*Math.sin(u*9);
      g.globalAlpha=shade;
      fill(ramp(u-p,0,u,0,"#1a100d","#795137","#694028","#43291c","#241710"),u-p,0,p*.82,h);
      fill("#c38655",u-p*.77,0,.7,h);
      u-=p;
    }
    g.globalAlpha=1;
    fill(ramp(0,top,0,foot,"#ffb46648","#09070848","#04050870","#0b0b0dd0"),0,0,left,h);
    for(const t of (left<55?[.45]:[.21,.74])){
      const u=left*t,v=ceiling(u),length=floor(u)-v;
      light(u,v+5,left*.36,length*.67,"#ffc17a97");
      light(u,floor(u),left*.38,h*.28,"#d48c4d40");
      box("#160f0b",u-pitch*.78,v+length*.34,pitch*1.56,length*.27,2);
      box("#b58255",u-pitch*.56,v+length*.35,pitch*1.12,length*.25,1);
      light(u,v+length*.47,left*.39,length*.34,"#ffb85892");
      box("#ffe8b9",u-pitch*.33,v+length*.35,pitch*.66,length*.25,1);
    }
    line(0,ceiling(0),left,top,"#110e0c",15);
    line(0,ceiling(0)+7,left,top+7,"#ffdc93",1.7);
    line(0,floor(0),left,foot,"#100e0d",18);
    line(0,floor(0)-6,left,foot-6,"#bc7949",2);
    g.restore();
    light(side===1?left*.2:w-left*.2,mid,left*.25,h*.22,"#cd762027");
  }
  for(const t of [.16,.84]){
    const u=left+(w-left*2)*t;
    light(u,top*.68,sw*.09,h*.048,"#edb67945");
    box("#fae2bd",u-sw*.007,top*.68,sw*.014,2.4,2);
  }
  fill("#0a0909",left,foot-6,w-left*2,7);
  fill("#ce925b",left,foot-2,w-left*2,1.4);
  const rim=Math.max(3,sw*.007);
  g.shadowBlur=30*d;g.shadowOffsetY=7*d;g.shadowColor="#000";
  fill("#080707",x-rim,y-rim,sw+2*rim,sh+2*rim);
  g.shadowBlur=g.shadowOffsetY=0;
  fill("#604a39",x-rim,y-rim,sw+2*rim,1);
  // Upholstered seats in stepped rows flank an open aisle.
  const floorH=h-foot;
  for(let row=0;row<4;row++){
    const t=row/3,seat=Math.min(w*(.082+.046*t),floorH*(.57+.52*t)),gap=w*(.042+.043*t);
    const v=foot+floorH*(.13+.69*t*t+.10*t);
    fill("#080709",c-gap,v+seat*.25,gap*2,3);
    for(const side of [-1,1]){
      const anchor=c+side*gap;
      for(let i=0;i*seat<c;i++){
        const u=anchor+side*seat*(i+.5),b=v+.055*seat*Math.cos(i*2);
        const a=u-seat*.475,r=seat*.132;
        box("#050405",a,b,seat*.95,seat, r);
        box(ramp(0,b,0,b+seat*.6,"#875540","#502d26","#321e1e","#1a1214","#100d0f"),a,b,seat*.95,seat,r);
        box(ramp(0,b,0,b+seat*.65,"#52302b","#351f20","#241719","#170e11","#090809"),a+seat*.038,b+seat*.045,seat*.874,seat,r*.79);
        box(ramp(a,0,a+seat,0,"#070507ab","#0a080944","#03030605","#09050777","#040305c9"),a,b,seat*.95,seat,r);
        box(ramp(0,b+seat*.28,0,b+seat*.48,"#3c2720","#100d0d"),u+side*seat*.49-seat*.061,b+seat*.28,seat*.122,seat*.5,seat*.03);
      }
      const led=anchor-side*6;
      light(led,v+seat*.22,11,7,"#e49e5255");
      box("#e5b075",led-2.5,v+seat*.22,5,1.5,.7);
    }
  }
  fill(ramp(0,foot,0,h,"#06060900","#05050956","#060508bf"),0,foot,w,floorH);
  fill(ramp(0,0,w,0,"#0706094f","#07060900","#07060900","#07060900","#0706094f"),0,0,w,h);
  // Fine, stationary grain breaks up banding on the dark wall washes.
  const tile=document.createElement("canvas");
  tile.width=tile.height=128;
  const ctx=tile.getContext("2d"),grains=ctx.createImageData(128,128);
  let seed=11;
  for(let i=0;i<grains.data.length;i+=4){
    seed=(seed*16807)%2147483647;
    const gray=seed%2 ? 255 : 0;
    grains.data.set([gray,gray,gray,seed%6],i);
  }
  ctx.putImageData(grains,0,0);
  fill(g.createPattern(tile,"repeat"),0,0,w,h);
}

const paths={
  list:"M3 5h18M3 12h9M3 19h9M16 10v10l6-5Z",close:"M6 6l12 12M18 6 6 18",
  play:"M7 4v16l13-8Z",pause:"M5 4h5v16H5ZM14 4h5v16h-5Z",
  prev:"M5 5v14M19 5v14L8 12Z",next:"M19 5v14M5 5v14l11-7Z",
  full:"M3 9V3h6M15 3h6v6m0 6v6h-6M9 21H3v-6",exit:"M9 3v6H3M15 3v6h6m0 6h-6v6M3 15h6v6",
  sound:"M3 9h4l5-4v14l-5-4H3Z M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
  mute:"M3 9h4l5-4v14l-5-4H3Z M16 9l6 6m-6 0 6-6",
  cc:"M3 5h18v14H3ZM10 10H7v4h3m7-4h-3v4h3"
};
function time(seconds){
  const n=Number.isFinite(seconds)?Math.max(0,Math.floor(seconds)):0;
  const pad=k=>String(k).padStart(2,"0");
  return (n>=3600?Math.floor(n/3600)+":":"")+pad(Math.floor(n/60)%60)+":"+pad(n%60);
}

export function cinema(host,works,{onPlay,onPause,resolveSource}={}){
  const room=document.createElement("div"),events=new AbortController(),{signal}=events;
  room.className="cinema-room";
  room.innerHTML=`
    <canvas aria-hidden="true"></canvas>
    <div class="cinema-screen">
      <video playsinline preload="metadata" disablepictureinpicture></video>
      <div class="cinema-slate" hidden><strong>影音館</strong><span>暫無放映節目</span></div>
      <button class="cinema-start" type="button"></button>
      <span class="cinema-status" role="status"></span>
    </div>
    <section class="cinema-programme" id="filmChoices" aria-label="播放清單" hidden>
      <div class="cinema-programme-head">
        <strong>播放清單</strong>
        <button type="button" data-key="close"></button>
      </div>
      <div class="cinema-films"></div>
    </section>
    <div class="cinema-controls" role="group" aria-label="影片播放控制">
      <div class="cinema-title" aria-live="polite"><span></span><strong></strong></div>
      <div class="cinema-timeline"><span>00:00</span><input aria-label="影片進度" type="range" min="0" max="1" step="0.1" value="0" disabled><span>00:00</span></div>
      <div class="cinema-buttons">
        <button type="button" data-key="list" aria-controls="filmChoices"></button>
        <button type="button" data-key="prev"></button>
        <button type="button" data-key="play"></button>
        <button type="button" data-key="next"></button>
        <button type="button" data-key="sound"></button>
        <input aria-label="影片音量" type="range" min="0" max="100" value="100">
        <button type="button" data-key="cc" hidden></button>
        <button type="button" data-key="full"></button>
      </div>
    </div>`;
  const q=s=>room.querySelector(s),key=name=>q('[data-key="'+name+'"]');
  const video=q("video"),screen=q(".cinema-screen"),status=q(".cinema-status"),start=q(".cinema-start");
  const timeline=q(".cinema-timeline input"),volume=q(".cinema-buttons input"),title=q(".cinema-title strong");
  const toggles=[start,key("play")],controls=q(".cinema-controls");
  const programme=q(".cinema-programme"),films=q(".cinema-films");
  const hasVideo=works.length>0;
  controls.hidden=start.hidden=video.hidden=!hasVideo;
  q(".cinema-slate").hidden=hasVideo;
  host.replaceChildren(room);
  const draw=()=>auditorium(q("canvas"),screen),observer=new ResizeObserver(draw);
  observer.observe(room);
  draw();
  let index=-1,version=0,failed=false,blocked=false,sounding=false,opened=false,timeout,track;
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal});
  function label(button,name,text){
    if(button.title===text)return;
    button.title=text;
    button.setAttribute("aria-label",text);
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
  }
  function paint(input){
    const pct=input.valueAsNumber/input.max*100;
    input.style.setProperty("--played",pct+"%");
  }
  function reveal(){
    clearTimeout(timeout);
    room.classList.remove("cinema-idle");
    if(!signal.aborted && !video.paused && programme.hidden)timeout=setTimeout(()=>{
      if((!matchMedia("(hover:hover)").matches || !controls.matches(":hover")) && !controls.querySelector(":focus-visible"))room.classList.add("cinema-idle");
    },3000);
  }
  function playback(){
    const active=!video.paused && !video.ended;
    start.hidden=!hasVideo || active || !programme.hidden;
    for(const button of toggles)label(button,active?"pause":"play",failed?"重新載入":active?"暫停":"播放");
    if(sounding!==active){
      sounding=active;
      (active?onPlay:onPause)?.(index,works[index]);
    }
    reveal();
  }
  function progress(){
    const finite=Number.isFinite(video.duration) && video.duration>0;
    timeline.disabled=!finite;
    timeline.max=finite?video.duration:1;
    timeline.value=finite?video.currentTime:0;
    timeline.previousElementSibling.textContent=time(video.currentTime);
    timeline.nextElementSibling.textContent=finite?time(video.duration):"−−:−−";
    timeline.setAttribute("aria-valuetext",time(video.currentTime)+" / "+time(video.duration));
    paint(timeline);
  }
  function sound(){
    const silent=video.muted||video.volume===0;
    label(key("sound"),silent?"mute":"sound",silent?"取消靜音":"靜音");
    volume.value=silent?0:Math.round(video.volume*100);
    volume.setAttribute("aria-valuetext",volume.value+"%");
    paint(volume);
  }
  function adjust(value){
    video.volume=Math.max(0,Math.min(1,value));
    video.muted=value<=0;
    sound();
  }
  function mute(){
    if(video.volume===0)adjust(.6);
    else video.muted=!video.muted;
    sound();
  }
  function problem(){
    failed=true;
    video.pause();
    status.textContent="影片無法播放，點一下重試";
    playback();
  }
  function play(){
    if(blocked || signal.aborted || !hasVideo)return;
    const id=version;
    video.play().catch(e=>{
      if(id!==version || e.name==="AbortError")return;
      if(e.name==="NotAllowedError"){status.textContent="請點選播放";playback();}
      else problem();
    });
  }
  function toggle(){
    if(!hasVideo || key("play").disabled || blocked)return;
    if(!programme.hidden)showFilms(false);
    if(failed)select(index,true);
    else if(video.paused)play();
    else video.pause();
  }
  function select(i,resume=!video.paused){
    if(!Number.isInteger(i) || !works[i] || signal.aborted)return;
    const id=++version,a=works[i];
    video.pause();
    playback();
    index=i;failed=false;
    markFilm();
    video.replaceChildren();
    video.removeAttribute("src");
    if(a.src==="media/motion.mp4")video.poster=new URL("media/motion.webp",import.meta.url).href;
    else video.removeAttribute("poster");
    video.load();
    track=null;
    key("cc").hidden=true;
    title.textContent=a.title||"影片";
    title.title=title.textContent;
    video.setAttribute("aria-label",title.textContent);
    q(".cinema-title span").textContent=works.length>1?(i+1)+" / "+works.length:"";
    status.textContent="載入中…";
    for(const button of toggles)button.disabled=true;
    progress();
    function source(url,done,error){
      if(!resolveSource){done(url);return;}
      Promise.resolve().then(()=>resolveSource(url)).then(src=>{
        if(id===version)done(src);
      },()=>{if(id===version)error();});
    }
    source(a.src,src=>{
      for(const button of toggles)button.disabled=false;
      if(!src || typeof src!=="string" || src.startsWith("urn:vg-media:"))return problem();
      video.src=src;
      if(resume)play();
    },()=>{for(const button of toggles)button.disabled=false;problem();});
    if(a.captions)source(a.captions,src=>{
      if(!src)return;
      track=document.createElement("track");
      track.kind="captions";track.label="繁體中文";track.srclang="zh-Hant";track.default=true;
      track.src=src;
      video.append(track);
      key("cc").hidden=false;
      key("cc").setAttribute("aria-pressed","true");
    },()=>{});
  }
  function fullState(){
    const active=opened || document.fullscreenElement===room;
    room.classList.toggle("cinema-expanded",active);
    label(key("full"),active?"exit":"full",active?"退出影片全螢幕":"影片全螢幕");
    reveal();
  }
  async function fullscreen(){
    if(opened){opened=false;fullState();return;}
    if(document.fullscreenElement===room){await document.exitFullscreen().catch(()=>{});return;}
    if(room.requestFullscreen){
      try{await room.requestFullscreen();return;}catch{}
    }
    if(video.webkitEnterFullscreen && video.readyState>0){
      try{video.webkitEnterFullscreen();return;}catch{}
    }
    opened=true;fullState();
  }
  function home(){
    if(Number.isFinite(video.duration))video.currentTime=0;
    reveal();
  }
  // Only the single projection video owns a source. A long programme must not
  // start a second set of media requests or discard the current playhead.
  function markFilm(){
    for(const [i,button] of [...films.children].entries()){
      if(i===index)button.setAttribute("aria-current","true");
      else button.removeAttribute("aria-current");
    }
  }
  function showFilms(open,focus=false){
    if(!hasVideo)return;
    programme.hidden=!open;
    key("list").setAttribute("aria-expanded",String(open));
    controls.hidden=open;
    screen.inert=open;
    if(open)video.pause();
    playback();
    const current=films.children[index];
    if(open && current){
      films.scrollTop=Math.max(0,current.offsetTop-(films.clientHeight-current.offsetHeight)/2);
      if(focus)current.focus({preventScroll:true});
    }else if(focus)key("list").focus({preventScroll:true});
  }
  label(key("list"),"list","播放清單");
  key("list").append("片單");
  label(key("close"),"close","關閉播放清單");
  listen(key("list"),"click",()=>showFilms(true,true));
  listen(key("close"),"click",()=>showFilms(false,true));
  works.forEach((film,i)=>{
    const button=document.createElement("button");
    button.type="button";button.className="cinema-film";
    button.innerHTML=`<span class="cinema-film-art" aria-hidden="true"></span>
      <span class="cinema-film-info"><strong></strong><span></span></span>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths.play}"/></svg>`;
    const name=film.title||"未命名影片";
    button.querySelector("strong").textContent=name;
    button.querySelector(".cinema-film-info span").textContent=film.artist||"";
    button.setAttribute("aria-label","播放 "+name);
    if(film.src==="media/motion.mp4")button.firstElementChild.classList.add("cinema-motion");
    else button.firstElementChild.style.setProperty("--tone",String((i*47+174)%360));
    listen(button,"click",()=>{
      showFilms(false);
      host.focus({preventScroll:true});
      if(i!==index || failed)select(i,true);
      else play();
    });
    films.append(button);
  });
  listen(films,"keydown",e=>{
    const n=[...films.children].indexOf(e.target);
    const next={ArrowUp:n-1,ArrowDown:n+1,Home:0,End:works.length-1}[e.key];
    if(next===undefined)return;
    e.preventDefault();films.children[next]?.focus();
  });
  listen(video,"ended",()=>{if(video.ended && works.length>1)showFilms(true);});
  label(key("prev"),"prev","上一部");label(key("next"),"next","下一部");
  key("prev").hidden=key("next").hidden=works.length<2;
  label(key("cc"),"cc","字幕");
  listen(key("prev"),"click",()=>select((index+works.length-1)%works.length));
  listen(key("next"),"click",()=>select((index+1)%works.length));
  listen(key("cc"),"click",()=>{
    if(!track)return;
    const enable=track.track.mode!=="showing";
    track.track.mode=enable?"showing":"disabled";
    key("cc").setAttribute("aria-pressed",String(enable));
  });
  listen(key("sound"),"click",mute);
  listen(key("full"),"click",fullscreen);
  listen(document,"fullscreenchange",fullState);
  for(const el of [...toggles,video])listen(el,"click",toggle);
  listen(volume,"input",()=>adjust(volume.valueAsNumber/100));
  listen(timeline,"input",()=>{video.currentTime=timeline.valueAsNumber;progress();});
  for(const event of ["play","pause","ended"])listen(video,event,playback);
  for(const event of ["loadedmetadata","durationchange","timeupdate"])listen(video,event,progress);
  for(const event of ["loadedmetadata","playing","canplay","seeked"])listen(video,event,()=>{
    if(!failed)status.textContent="";
  });
  listen(video,"waiting",()=>{if(!failed)status.textContent="載入中…";});
  listen(video,"volumechange",sound);
  listen(video,"error",()=>{if(video.error && video.hasAttribute("src"))problem();});
  for(const event of ["pointermove","pointerdown","focusin"])listen(room,event,reveal);
  listen(controls,"pointerleave",reveal);
  listen(controls,"focusout",reveal);
  listen(document,"keydown",e=>{
    if(blocked || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !hasVideo ||
        host.closest("[hidden],[inert]") || document.querySelector("dialog[open]") ||
        (e.target!==document.body && !host.contains(e.target)))return;
    if(e.code==="Escape" && !programme.hidden){showFilms(false,true);return;}
    if(e.code==="Escape" && opened){opened=false;fullState();return;}
    if(e.target.matches("input,select,textarea,[contenteditable=true]") ||
        (e.code==="Space" && e.target.closest("button")))return;
    if(!programme.hidden && !["Space","KeyK"].includes(e.code))return;
    switch(e.code){
      case "KeyK":case "Space":toggle();break;
      case "KeyF":fullscreen();break;
      case "KeyM":mute();break;
      case "ArrowUp":case "ArrowDown":adjust(video.volume+(e.code==="ArrowUp" ? .05 : -.05));break;
      case "ArrowLeft":case "ArrowRight":
        if(Number.isFinite(video.duration))video.currentTime=Math.min(video.duration,Math.max(0,video.currentTime+(e.code==="ArrowRight"?5:-5)));
        break;
      default:return;
    }
    reveal();e.preventDefault();
  });
  fullState();sound();playback();select(0);showFilms(true);
  return {ready:Promise.resolve(),home,select,
    setPaused(value){blocked=value;if(blocked)video.pause();},
    dispose(){
      version++;
      clearTimeout(timeout);events.abort();observer.disconnect();
      if(sounding)onPause?.(index,works[index]);
      video.pause();video.replaceChildren();video.removeAttribute("src");video.load();room.remove();
    }
  };
}
