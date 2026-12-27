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
  const left=x-Math.min(w*.03,sh*.081,x*.33),top=Math.max(18,y-Math.max(h*.06,25));
  const foot=Math.min(h*.80,y+sh+Math.min(h*.092,sh*.18)),mid=(top+foot)/2;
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
  const ell=(paint,u,v,r,t)=>{
    g.beginPath();g.ellipse(u,v,r,t,0,0,Math.PI*2);g.fillStyle=paint;g.fill();
  };
  // Project the side panels, ceiling rafts, seat rows and stair nosings
  // about the same optical centre. The projection surface stays square.
  const ceiling=u=>mid+(top-mid)*(c-u)/(c-left),floor=u=>mid+(foot-mid)*(c-u)/(c-left);
  const unit=Math.max(.57,Math.min(1.8,sw/850));
  let randomSeed=483;
  const rand=()=>((randomSeed=Math.imul(randomSeed,1664525)+1013904223)>>>0)/4294967296;
  fill(ramp(0,0,0,top,"#100f10","#211f1e","#100f11","#0b0909"),0,0,w,h);
  const span=w-2*left;
  // Broad acoustic rafts with dark reveals, narrow bronze lips and embedded pin spots.
  for(let i=1;i<8;i++){
    const u=left+span*i/8,a=c+(u-c)*mid/(mid-top);
    line(a,0,u,top,"#050506",3.5*unit);
    line(a+2*unit,0,u+1.5*unit,top,"#ccb59723",unit);
  }
  for(let j=0;j<4;j++){
    const s=top*(1-(1.44**(j+1)-1)/(1.44**4.3-1));
    fill("#050506",0,s,w,2*unit);
    fill("#a8967b42",0,s+2*unit,w,.75);
    if(j%2===0)for(const sign of [-1,1]){
      const u=c+sign*span*.31*(mid-s)/(mid-top),v=s-3*unit;
      ell("#574737",u,v,7*unit,2*unit);
      ell("#060506",u,v-.4,6*unit,1.7*unit);
      ell("#fff2d3",u,v,3.4*unit,.84*unit);
      light(u,v,34*unit,10*unit,"#ffc88043");
    }
  }
  // Cedar sound diffusers sit proud of a black wool backing. A slim
  // wash from above catches only the fronts and the chamfer of each fin.
  fill("#090b0a",left,top,span,foot-top);
  const slots=Math.max(20,Math.round(span/(10*unit))),pitch=span/slots;
  for(let j=0;j<slots;j++){
    const u=left+j*pitch;
    g.globalAlpha=.74+.25*rand();
    fill(ramp(u,0,u+pitch*.8,0,"#241b14","#61442c","#5b432e","#4b3727","#251b13"),u,top,pitch*.79,foot-top);
    fill("#ca9e6247",u+pitch*.15,top,pitch*.07,foot-top);
    for(let k=0;k<6;k++)fill("#1c161244",u+pitch*(.22+rand()*.5),top+rand()*(foot-top)*.78,.65,(foot-top)*rand()*.22);
  }
  g.globalAlpha=1;
  fill(ramp(0,top,0,foot,"#00000015","#080b0ab4","#070907cb","#07090795","#040706da"),left,top,span,foot-top);
  for(const t of [.08,.30,.70,.92]){
    const u=left+span*t;
    light(u,top,sw*.156,h*.125,"#dc86443e");
    light(u,top+3,sw*.066,h*.067,"#ffcd8a39");
  }
  fill("#070707",left,top-3*unit,span,5*unit);
  fill("#b48358",left,top+1.6*unit,span,.8*unit);
  light(c,top,span*.65,24*unit,"#ffba704c");
  fill(ramp(0,foot,0,h,"#312923","#171518","#0e0e11"),0,foot,w,h-foot);
  light(c,foot,sw*.65,h*.125,"#b3cad629");
  for(const side of [1,-1]){
    g.save();
    if(side<0){g.translate(w,0);g.scale(-1,1);}
    g.beginPath();g.moveTo(0,ceiling(0));g.lineTo(left,top);g.lineTo(left,foot);g.lineTo(0,floor(0));g.closePath();g.clip();
    const bays=Math.max(1,Math.min(5,Math.round(left/(66*unit))));
    const edge=t=>c-(c-left)/(1-t*left/c);
    fill("#0d0c0c",0,0,left,h);
    // Recessed fabric bays alternate with slatted stained walnut. Each
    // concealed bronze wall light washes the wood above and below its hood.
    for(let i=0;i<bays;i++){
      const a=edge((i+1)/bays),b=edge(i/bays),u=(a+b)/2,p=b-a;
      const v=ceiling(u),length=floor(u)-v;
      const n=Math.max(4,Math.round(left/bays/(7*unit))),pitch=p/n;
      for(let k=0;k<n;k++){
        const pos=a+k*pitch;
        g.globalAlpha=.61+.35*rand();
        fill(ramp(pos,0,pos+pitch,0,"#261b18","#38241a","#895633","#724729","#301e16","#140f0e"),pos,0,pitch*.94,h);
        fill("#c9915d55",pos+pitch*.36,0,.8,h);
        for(let j=0;j<16;j++){
          const start=rand()*h;
          fill(j%2?"#25140940":"#edc29721",pos+(.16+.6*rand())*pitch,start,.6,rand()*length*.42);
        }
      }
      g.globalAlpha=1;
      fill(ramp(a,0,b,0,"#000000c9","#110d0926","#24160f20","#08070745","#040404b8"),a,0,p,h);
      fill(ramp(0,v,0,v+length,"#522e1760","#140e0e70","#0b090aab","#110f0fbd","#0b0909f5"),a,0,p,h);
      const reveal=Math.max(1,p*.055);
      fill("#080809",a,0,reveal,h);
      fill("#66523d",a+reveal,0,.8,h);
      // Frosted paper behind a narrow, recessed screen. The horizontal
      // rails converge towards the same vanishing point as the soffit.
      const l=a+p*.185,r=b-p*.185;
      const at=(u,f)=>ceiling(u)*(1-f)+floor(u)*f;
      const panel=(lo,hi,color)=>{
        g.beginPath();g.moveTo(l,at(l,lo));g.lineTo(r,at(r,lo));
        g.lineTo(r,at(r,hi));g.lineTo(l,at(l,hi));g.closePath();
        g.fillStyle=color;g.fill();
      };
      panel(.14,.86,"#160f0b");
      panel(.15,.85,ramp(0,v,0,v+length,"#150e0c","#66503a","#ad8660","#735736","#1f1711"));
      for(let j=1;j<10;j++)panel(.15+.07*j,.154+.07*j,"#201b14");
      for(const t of [0,.33,.66,1]){
        const pos=l+(r-l)*t;
        line(pos,at(pos,.14),pos,at(pos,.86),"#19140f",Math.max(.65,p*.032));
      }
      const lightY=v+length*.466,cap=Math.min(p*.31,14*unit),size=Math.min(length*.15,68*unit);
      for(const sign of [-1,1]){
        const z=lightY+sign*size*.51;
        light(u,z,p*.62,length*.29,"#ec974369");
        light(u,z,p*.31,length*.15,"#ffc97d6b");
        light(u,z,p*.17,length*.065,"#ffdaa578");
        ell("#ffe4b1",u,z,cap*.51,1.3*unit);
      }
      box("#090808",u-cap*.64,lightY-size*.49,cap*1.28,size,1);
      box(ramp(u-cap*.5,0,u+cap*.5,0,"#2c211a","#806043","#4c3929","#1e1712"),u-cap*.5,lightY-size*.48,cap,size*.96,1);
      fill("#e4b97566",u-cap*.36,lightY-size*.46,.8,size*.92);
      fill("#110c0a",u-cap*.19,lightY-size*.45,cap*.6,size*.91);
      light(u,floor(u),p*.60,h*.083,"#ffa05133");
    }
    for(const [surface,sign] of [[ceiling,1],[floor,-1]]){
      const strip=(offset,color,thick)=>line(0,surface(0)+sign*offset*unit,left,surface(left)+sign*offset*unit,color,thick*unit);
      strip(0,"#080707",15);strip(7,"#886342",1.2);strip(9,"#ffda94",1);
      strip(10,"#ffae5533",5);strip(15,"#ffaa4426",12);
    }
    fill(ramp(0,0,left,0,"#0b0b105c","#0c090900","#0a090b00","#040405b5"),0,0,left,h);
    g.restore();
  }
  // A shallow felt-masked proscenium projects in front of the cedar.
  const rim=Math.max(3,sw*.007),pad=x-rim;
  g.shadowBlur=19*d;g.shadowOffsetY=8*d;g.shadowColor="#000";
  fill("#060607",pad,y-rim,sw+2*rim,sh+2*rim);
  g.shadowBlur=g.shadowOffsetY=0;
  fill("#675342",pad,y-rim,sw+2*rim,1);
  fill("#262526",pad,y+sh+rim-1,sw+2*rim,1);
  for(const u of [pad,w-pad])line(u,y-rim,u,y+sh+rim,"#65544175",1);
  const stage=Math.max(1,Math.min((foot-y-sh-rim)*.63,15*unit));
  fill(ramp(0,foot-stage,0,foot,"#443831","#201a18","#090909","#1b1410"),left,foot-stage,span,stage);
  fill("#8c6442",left,foot-stage,span,.8);
  light(c,foot-stage,span*.53,stage,"#c1d5f535");
  for(const t of [.03,.97]){
    const u=left+span*t;
    light(u,foot,60*unit,11*unit,"#eba75348");
    fill("#ce985f",u-6*unit,foot-1.8*unit,12*unit,unit);
  }
  // Offset velvet backs, piping, arm rests and low stair lighting. The
  // row pitch and width grow together as each row approaches the viewer.
  const floorH=h-foot;
  const firstSeat=Math.min(Math.max(w*.072,floorH*.18),w*.117,floorH*.48);
  const rise=Math.min(.64,floorH/(6*firstSeat));
  let v=foot+floorH*.07;
  for(let row=0;row<8 && v<h;row++){
    const scale=1.205**row,seat=firstSeat*scale,gap=seat*.84;
    const step=v+seat*.185;
    fill("#050507",c-gap,step,gap*2,2*scale);
    fill("#a9805e66",c-gap,step,gap*2,.8);
    for(const side of [-1,1]){
      const anchor=c+side*gap,uLamp=anchor-side*seat*.103;
      light(uLamp,step,seat*.31,seat*.096,"#edab6460");
      box("#ffe0a3",uLamp-seat*.035,step+1,seat*.07,1.5,1);
      for(let i=0;i*seat<c;i++){
        const u=anchor+side*seat*(i+.5),b=v+seat*(.063-.14*((u-c)/c)**2);
        const a=u-seat*.474,r=seat*.15;
        box("#080809",a-1,b,seat*.948+2,seat,r);
        box(ramp(0,b,0,b+seat*.57,"#8c917f","#475449","#222d28","#131a18","#090e0d"),a,b,seat*.948,seat,r);
        box(ramp(0,b,0,b+seat*.58,"#526457","#334439","#23322b","#111b18","#090c0a"),
          a+seat*.04,b+seat*.048,seat*.868,seat,r*.79);
        box(ramp(a,0,a+seat*.95,0,"#050406bb","#11080a30","#1a111000","#10060836","#040305d1"),a,b,seat*.948,seat,r);
        light(u,b+seat*.02,seat*.37,seat*.036,"#ffc98d45");
        g.beginPath();g.roundRect(a+seat*.056,b+seat*.065,seat*.836,seat,r*.68);
        g.strokeStyle="#e69b7627";g.lineWidth=.85;g.stroke();
        const arm=u-side*seat*.495;
        box(ramp(0,b+seat*.22,0,b+seat*.5,"#6a4938","#291d1a","#100d0d"),
          arm-seat*.063,b+seat*.22,seat*.126,seat*.5,seat*.031);
        ell("#0d090a",arm,b+seat*.25,seat*.034,seat*.012);
      }
    }
    v+=seat*rise;
  }
  fill(ramp(0,foot,0,h,"#06060900","#05050926","#060508a0"),0,foot,w,floorH);
  fill(ramp(0,0,w,0,"#07060954","#07060900","#07060900","#07060900","#07060954"),0,0,w,h);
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
