// Seeded canvas foliage is available during the first frame and if the
// connection drops. Replace pixels in place so depth, wind and reflection
// passes share one atlas, and never resize an allocated WebGL texture.
export function paintFlora(texture,key,invalidate){
  const image=new Image(),canvas=texture.image;
  const release=()=>{
    image.onload=image.onerror=null;
    texture.removeEventListener("dispose",release);
  };
  texture.addEventListener("dispose",release);
  image.decoding="async";
  image.onload=()=>{
    release();
    const c=canvas.getContext("2d");
    c.save();c.resetTransform();
    if(key==="bough"){
      // Two mature boughs share the upper left cell. Leave the adjacent
      // short oak tips, maples and cypress intact after the scan arrives.
      const w=canvas.width/3,h=canvas.height/2,x=image.width/3,y=image.height/2;
      c.clearRect(0,0,w,canvas.height);
      c.drawImage(image,0,0,x*2,y,0,0,w,h);
      c.drawImage(image,0,y,x,y,0,h,w,h);
    }else{
      c.globalCompositeOperation="copy";
      c.drawImage(image,0,0,canvas.width,canvas.height);
    }
    c.restore();
    texture.needsUpdate=true;
    invalidate?.();
  };
  image.onerror=release;
  image.src=new URL("./materials/flora-"+key+".webp?v=alive137",import.meta.url).href;
}

// All planters in a room share the frond map and release it with the last
// material. Its linear values modulate the existing species' pigmentation.
const rooms=new WeakMap();
export function planterAtlas(T,parent,mat){
  let item=rooms.get(parent);
  if(!item){
    const image=document.createElement("canvas");
    image.width=1024;image.height=512;
    item={map:new T.CanvasTexture(image),refs:0};
    rooms.set(parent,item);
    paintFlora(item.map,"fronds");
  }
  item.refs++;
  function release(){
    mat.removeEventListener("dispose",release);
    if(!--item.refs){item.map.dispose();rooms.delete(parent);}
  }
  mat.addEventListener("dispose",release);
  return item.map;
}
