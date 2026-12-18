import {cachedMedia, mediaTypeOf, resolveMedia} from "./cloud.js?v=studio112";

export const isImagePreview = work => work.type==="圖片" || (work.type==="動態" &&
  (/^(data:image)|\.gif$/i.test(work.src) || mediaTypeOf(work.src).startsWith("image/")));

// A hidden tab or the offscreen part of a long list doesn't need originals.
// Only update the element that requested this URL, never the work or draft.
export function bindPreviewSource(el,src,{large=false,apply=url=>el.src=url,onError}={}){
  const ready=cachedMedia(src);
  if(ready!=null){
    apply(ready.replace(/^media\//,"../media/"));
    return;
  }
  const alt=el.alt;
  el.setAttribute("aria-busy","true");
  if(large && el.tagName==="IMG")el.alt="載入中…";
  async function load(){
    try{
      const url=await resolveMedia(src,{priority:large?"high":"low"});
      if(!el.isConnected)return;
      if(alt!=null)el.alt=alt;
      apply(url);
    }catch(error){
      if(!el.isConnected)return;
      if(el.tagName==="IMG")el.alt="原檔載入失敗";
      el.title=error.message;
      onError?.(error);
    }finally{el.removeAttribute("aria-busy");}
  }
  if(large || typeof IntersectionObserver==="undefined"){
    void load();
    return;
  }
  const observer=new IntersectionObserver(entries=>{
    if(!entries.some(e=>e.isIntersecting) || !el.isConnected)return;
    observer.disconnect();
    void load();
  });
  observer.observe(el);
}

export function preview(a, large) {
  const src = a.src;
  let el;
  if (src && isImagePreview(a)) {
    el = document.createElement("img");
    el.loading = large ? "eager" : "lazy";
    if(!large)el.decoding="async";
    el.alt = large ? a.title : "";
  } else if (src && ["影片", "動態"].includes(a.type)) {
    el = document.createElement("video");
    el.playsInline = true;
    el.controls = large;
    el.muted = !large;
    el.preload = "metadata";
    if (a.src === "media/motion.mp4") el.poster = "../media/motion.webp";
    else if (!large)
      el.addEventListener(
        "loadedmetadata",
        () => {
          if (el.duration > 0) el.currentTime = Math.min(0.12, el.duration / 2);
        },
        { once: true },
      );
  } else if (src && a.type === "語音" && large) {
    el = document.createElement("audio");
    el.controls = true;
  } else {
    el = document.createElement("span");
    el.textContent =
      a.type === "語音"
        ? "♫"
        : (a.description || a.title || "文字").slice(0, large ? 500 : 12);
  }
  el.className = large ? "art-large" : "art-thumb";
  if(el.tagName!=="SPAN")bindPreviewSource(el,src,{large});
  return el;
}
export function artworkList(host, items, selected, select, describe) {
  host.className = "art-library";
  host.replaceChildren(
    ...items.map((a) => {
      let b = document.createElement("button");
      b.setAttribute("aria-current", String(a.id === selected));
      b.setAttribute("aria-label", a.title);
      b.append(preview(a, false));
      let caption = document.createElement("span"),
        title = document.createElement("strong"),
        meta = document.createElement("small");
      title.textContent = a.title;
      meta.textContent = describe ? describe(a) : [a.type, a.category].filter(Boolean).join(" · ");
      caption.append(title, meta);
      b.append(caption);
      b.onclick = () => select(a.id);
      return b;
    }),
  );
}
export function artworkDetail(host, a) {
  host.replaceChildren(preview(a, true));
}
