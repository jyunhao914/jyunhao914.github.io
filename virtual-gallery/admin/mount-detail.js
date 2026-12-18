import {bindPreviewSource,isImagePreview} from "./art-preview.js?v=studio112";
import {paintWallMount} from "./mount-editor.js?v=stairs115";
import {bounds} from "./wall-tools.js?v=stairs115";

// Draw the original image at layout size. No canvas resampling, preview JPEG
// or enlarged WebGL screenshot. The frame uses the same units as the wall.
export function detailButton(work,getViewer){
  const open=document.createElement("button");
  open.type="button";open.className="mount-detail";open.textContent="原圖細看";
  open.hidden=!work.src || !isImagePreview(work);
  open.onclick=()=>{
    const box=bounds({...work,rotate:0,x:0,y:0}),w=box.right-box.left,h=box.top-box.bottom;
    const dialog=document.createElement("dialog");
    dialog.className="art-detail";
    dialog.setAttribute("aria-label","裝裱原圖細看");
    dialog.innerHTML=`<header><strong></strong><output>讀取原圖中…</output>
      <button data-size="fit">看整件</button><button data-size="native">原圖 1:1</button>
      <button data-size="minus" aria-label="縮小">−</button><button data-size="plus" aria-label="放大">＋</button>
      <button data-close>關閉</button></header>
      <div class="detail-port"><div class="detail-face"><img draggable="false"></div></div>`;
    const port=dialog.querySelector(".detail-port"),paper=port.firstElementChild,img=paper.firstElementChild;
    const out=dialog.querySelector("output");
    dialog.querySelector("strong").textContent=img.alt=work.title;
    paintWallMount(paper,work);
    const viewer=getViewer();
    viewer?.setPaused(true);
    const ro=new ResizeObserver(()=>fit());
    dialog.onclose=()=>{
      ro.disconnect();dialog.remove();
      if(viewer && viewer===getViewer())viewer.setPaused(false);
    };
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.querySelector("[data-close]").onclick=()=>dialog.close();
    let scale=0,x=0,y=0,native=0,minimum=0,pixelAspect=1;
    function draw(){
      const sy=scale*pixelAspect,sw=w*scale,sh=h*sy;
      const clamp=(n,m)=>Math.max(-m,Math.min(n,m));
      x=clamp(x,Math.max(0,(sw-port.clientWidth)/2));
      y=clamp(y,Math.max(0,(sh-port.clientHeight)/2));
      const left=(port.clientWidth-sw)/2+x+(-box.left-work.width/2)*scale;
      const top=(port.clientHeight-sh)/2+y+(box.top-work.height/2)*sy;
      Object.assign(paper.style,{width:work.width*scale+"px",height:work.height*sy+"px",left:left+"px",top:top+"px"});
      out.textContent=img.naturalWidth+" × "+img.naturalHeight+" px　"+Math.round(scale/native*100)+"%";
    }
    function fit(){
      if(!native)return;
      pixelAspect=1;
      minimum=.93*Math.min(port.clientWidth/w,port.clientHeight/h);
      scale=minimum;x=y=0;draw();
    }
    function zoom(target,cx=0,cy=0){
      if(!scale)return;
      const next=Math.max(Math.min(minimum,native),Math.min(target,Math.max(native*3,minimum*6)));
      x=cx+(x-cx)*next/scale;
      y=cy+(y-cy)*next/scale;
      scale=next;draw();
    }
    const point=e=>{
      const r=port.getBoundingClientRect();
      return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};
    };
    port.onwheel=e=>{
      e.preventDefault();
      const p=point(e);
      zoom(scale*Math.exp(-Math.max(-200,Math.min(200,e.deltaY*(e.deltaMode?14:1)))*.003),p.x,p.y);
    };
    const points=new Map();
    const measure=()=>{
      const [a,b=a]=points.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)};
    };
    port.onpointerdown=e=>{port.setPointerCapture(e.pointerId);points.set(e.pointerId,point(e));};
    port.onpointermove=e=>{
      if(!points.has(e.pointerId) || !scale)return;
      const a=measure();points.set(e.pointerId,point(e));const b=measure();
      if(a.d && b.d)zoom(scale*b.d/a.d,a.x,a.y);
      x+=b.x-a.x;y+=b.y-a.y;draw();
    };
    port.onpointerup=port.onpointercancel=port.onlostpointercapture=e=>points.delete(e.pointerId);
    port.ondblclick=e=>{const p=point(e);if(scale>minimum*1.1)fit();else zoom(Math.max(native,scale*2),p.x,p.y);};
    for(const b of dialog.querySelectorAll("[data-size]"))b.onclick=()=>{
      const key=b.dataset.size;
      if(key==="fit")fit();
      else if(key==="native" && native){
        // Native inspection keeps the source's pixel aspect, even if the
        // entered physical dimensions have a different aspect ratio.
        pixelAspect=img.naturalHeight/(devicePixelRatio*native*work.height);
        x=y=0;scale=native;draw();
      }else zoom(scale*(key==="plus"?1.5:1/1.5));
    };
    document.body.append(dialog);
    dialog.showModal();
    img.onload=()=>{
      // One image pixel per display pixel on the horizontal axis.
      native=img.naturalWidth/work.width/devicePixelRatio;
      fit();ro.observe(port);
    };
    img.onerror=()=>{out.textContent="無法載入原圖";};
    function load(){
      out.textContent="讀取原圖中…";
      bindPreviewSource(img,work.src,{large:true,onError:()=>{
        const retry=document.createElement("button");
        retry.type="button";retry.textContent="重試";
        retry.onclick=load;
        out.replaceChildren("無法載入原圖 ",retry);
      }});
    }
    load();
  };
  return open;
}
