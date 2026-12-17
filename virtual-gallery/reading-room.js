// The neutral view never paints into the art image. Detail and captions are siblings.
export function openReader(host,works,initial,disposeSignal,original=()=>null){
  const dialog=document.createElement("dialog");
  dialog.className="reading-room";dialog.setAttribute("aria-label","作品欣賞");
  dialog.innerHTML='<div class="read-bar"><select aria-label="欣賞作品"></select><button data-tool="lens" aria-pressed="false">放大鏡</button>'+
    '<button data-tool="pair" aria-pressed="false">並排比較</button><button data-tool="text" aria-pressed="false">釋文</button>'+
    '<button data-tool="close" autofocus>回展廳</button></div><div class="read-panes"></div>'+
    '<div class="read-foot"><output aria-live="polite"></output><div class="roll-tools" hidden><button>開始展卷</button>'+
    '<select aria-label="展卷方向"><option>從右向左</option><option>從左向右</option></select>'+
    '<select aria-label="展卷速度"><option>0.5×</option><option selected>1×</option><option>2×</option><option>4×</option></select></div></div>';
  host.append(dialog);
  const panes=dialog.querySelector(".read-panes"),status=dialog.querySelector("output");
  const get=k=>dialog.querySelector('[data-tool="'+k+'"]'),list=dialog.querySelector("select");
  const tools=dialog.querySelector(".roll-tools"),play=tools.firstChild,[direction,speed]=tools.querySelectorAll("select");
  const options=works.filter(w=>w.type==="圖片" && w.src);
  const names=s=>options.forEach((a,i)=>s.add(new Option(a.title,i)));
  names(list);list.selectedIndex=Math.max(0,options.indexOf(initial));
  let pair=false,lens=false,text=false,panels=[],frame=0,playing=false,last=0;
  const selected=(k,v)=>get(k).setAttribute("aria-pressed",v);
  function stop(){playing=false;cancelAnimationFrame(frame);play.textContent="開始展卷";}
  function animate(time){
    const pane=panels[0],step=last?Math.min(.1,(time-last)/1000):0;
    const shift=step*parseFloat(speed.value)*pane.canvas.clientWidth*.105;
    last=time;
    const edge=direction.selectedIndex?pane.range:0;
    pane.setScroll(pane.left+(direction.selectedIndex?shift:-shift));
    if(Math.abs(pane.left-edge)<.01)stop();
    else frame=requestAnimationFrame(animate);
  }
  play.onclick=()=>{
    if(playing){stop();return;}
    const pane=panels[0];
    if(Math.abs(pane.left-(direction.selectedIndex?pane.range:0))<1)pane.setScroll(direction.selectedIndex?0:pane.range);
    last=0;playing=true;play.textContent="暫停";frame=requestAnimationFrame(animate);
  };
  function panel(a,comparison){
    const node=document.createElement("section");panes.append(node);
    node.innerHTML='<div class="read-meta"><span></span><small></small></div><div class="read-window"><div class="read-paper"><img draggable="false"></div><canvas width="540" height="540" hidden></canvas></div><aside hidden></aside>';
    const [heading,canvas,aside]=node.children,paper=canvas.firstChild,img=paper.firstChild,circle=canvas.lastChild;
    const loading=heading.lastChild,controller=new AbortController(),{signal}=controller;
    if(comparison){
      const choose=document.createElement("select");choose.setAttribute("aria-label","比較作品");names(choose);
      choose.value=String(options.indexOf(a));heading.firstChild.replaceWith(choose);
      choose.onchange=()=>{panels.pop().remove();panels.push(panel(options[choose.selectedIndex],true));};
    }else heading.firstChild.textContent=[a.artist,a.title].filter(Boolean).join("　");
    img.alt=a.title;img.src=a.src;
    const g=a.guide||{},marks=g.points||[],caption=(g.transcript||a.description||"").split(/\r?\n/).filter(Boolean);
    const lines=caption.map(line=>{const p=document.createElement("p");p.textContent=line;aside.append(p);return p;});
    if(!lines.length)aside.textContent="尚無釋文或作品說明";
    aside.hidden=!text;
    let width=1,height=1,range=0,left=0,started=false,grab,highlight=-1,tiles=[];
    function cue(i){
      if(i===highlight)return;
      lines[highlight]?.classList.remove("active");highlight=i;
      const line=lines[i];
      if(line){line.classList.add("active");if(!aside.hidden)aside.scrollTop=Math.max(0,line.offsetTop-aside.clientHeight/3);}
    }
    function setScroll(x){
      left=Math.max(0,Math.min(range,x));
      paper.style.transform="translateX("+(range?-left:(canvas.clientWidth-width)/2)+"px)";
      if(range>0)cue(Math.min(lines.length-1,Math.floor((direction.selectedIndex?left/range:1-left/range)*lines.length)));
    }
    function fit(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const ratio=img.naturalWidth?img.naturalWidth/img.naturalHeight:a.width/a.height;
      const fraction=range?left/range:direction.selectedIndex?0:1;
      const roll=!comparison&&!pair&&(a.mount==="手卷"||ratio>=4);
      height=roll?Math.min(h,w*1.7):Math.min(h,w/ratio);width=height*ratio;
      range=Math.max(0,width-w);
      Object.assign(paper.style,{width:width+"px",height:height+"px",top:(h-height)/2+"px"});
      setScroll(fraction*range);
      if(!comparison){
        // Toolbar visibility must not depend on the height left by the toolbar.
        tools.hidden=!roll;
        play.disabled=range<1;
        if(playing && play.disabled)stop();
      }
    }
    // WebKit reports a resize cycle when a callback resizes its own container.
    // Measure once on the next frame, after the caption and controls have settled.
    let layout=0;
    function scheduleFit(){
      if(!layout && !signal.aborted)layout=requestAnimationFrame(()=>{layout=0;fit();});
    }
    const resize=new ResizeObserver(scheduleFit);resize.observe(canvas);img.onload=scheduleFit;
    img.onerror=()=>{loading.textContent="圖片無法讀取";};
    if(a.loadOriginal){
      loading.textContent="載入原圖中";
      Promise.resolve(original(a)||a.loadOriginal(signal,()=>{})).then(async url=>{
        if(signal.aborted)return;
        const full=new Image();full.src=url;await full.decode();
        if(!signal.aborted){img.src=url;loading.textContent="原圖";}
      }).catch(()=>{if(!signal.aborted)loading.textContent="暫用預覽圖";});
    }else if(a.tiles?.length){
      // Keep the overview behind individual tiles. A failed tile cannot leave a hole.
      a.tiles.forEach((url,i)=>{
        const tile=new Image();tile.draggable=false;tile.alt="";
        Object.assign(tile.style,{position:"absolute",top:0,left:i*100/a.tiles.length+"%",width:100/a.tiles.length+"%"});
        tile.onload=()=>{if(signal.aborted)return;tiles[i]=tile;paper.insertBefore(tile,paper.querySelector("button"));};tile.src=url;
      });
    }
    marks.forEach((pt,i)=>{
      const b=document.createElement("button");b.type="button";b.textContent=i+1;b.title=pt.kind+" "+pt.text;
      b.style.left=pt.u*100+"%";b.style.top=pt.v*100+"%";
      b.onclick=()=>{stop();status.textContent=pt.kind+"　"+pt.text;cue(i);};paper.append(b);
    });
    function magnify(e){
      if(!lens||!img.naturalWidth||e.target.closest("button")){circle.hidden=true;return;}
      const box=paper.getBoundingClientRect(),outer=canvas.getBoundingClientRect();
      const x=e.clientX-box.left,y=e.clientY-box.top;
      if(x<0||y<0||x>width||y>height){circle.hidden=true;return;}
      const side=Math.min(192,outer.width*.64,outer.height*.75);
      circle.hidden=false;
      const place=(v,limit)=>Math.max(0,Math.min(limit-side,v-side/2));
      Object.assign(circle.style,{width:side+"px",height:side+"px",left:place(e.clientX-outer.left,outer.width)+"px",top:place(e.clientY-outer.top-(e.pointerType==="touch"?72:0),outer.height)+"px"});
      const ctx=circle.getContext("2d"),factor=3.5*540/side;
      ctx.setTransform(factor,0,0,factor,270-x*factor,270-y*factor);
      ctx.fillStyle="#f2f0eb";ctx.fillRect(x-540,y-540,1080,1080);ctx.drawImage(img,0,0,width,height);
      tiles.forEach((t,i)=>ctx.drawImage(t,width*i/a.tiles.length,0,width/a.tiles.length,height));
    }
    canvas.onpointerdown=e=>{
      if(e.target.closest("button"))return;
      stop();canvas.setPointerCapture(e.pointerId);grab={start:e.clientX,x:left};magnify(e);
    };
    canvas.onpointermove=e=>{
      if(grab&&!lens)setScroll(grab.x+grab.start-e.clientX);
      magnify(e);
    };
    canvas.onpointerleave=canvas.onpointerup=canvas.onpointercancel=()=>{grab=null;circle.hidden=true;};
    return {canvas,get range(){return range;},get left(){return left;},setScroll,caption(v){aside.hidden=!v;},
      remove(){controller.abort();resize.disconnect();cancelAnimationFrame(layout);node.remove();}};
  }
  function render(){
    stop();panels.forEach(p=>p.remove());panels=[];status.textContent="";tools.hidden=true;
    const i=list.selectedIndex,first=options[i];direction.selectedIndex=first.guide?.direction==="從左向右"?1:0;
    panels.push(panel(first,false));
    if(pair)panels.push(panel(options[(i+1)%options.length],true));
  }
  list.onchange=render;
  get("pair").disabled=options.length<2;
  get("pair").onclick=()=>{pair=!pair;selected("pair",pair);render();};
  get("text").onclick=()=>{text=!text;selected("text",text);panels.forEach(p=>p.caption(text));};
  get("lens").onclick=()=>{lens=!lens;selected("lens",lens);dialog.classList.toggle("lens",lens);};
  get("close").onclick=()=>dialog.close();
  const exit=()=>dialog.close();
  disposeSignal.addEventListener("abort",exit,{once:true});
  dialog.onclose=()=>{
    disposeSignal.removeEventListener("abort",exit);stop();panels.forEach(p=>p.remove());dialog.remove();
  };
  dialog.showModal();render();return dialog;
}
