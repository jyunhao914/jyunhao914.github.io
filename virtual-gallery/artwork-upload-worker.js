// Unpack public wall images away from the render loop. A bottom-up sRGB buffer
// goes straight to WebGL without a second decode or per-pixel flip on the UI thread.
self.onmessage=async ({data:{id,blob,limit}})=>{
  let bitmap;
  try {
    bitmap=await createImageBitmap(blob);
    const {width,height}=bitmap;
    // Keep large originals on the existing crop/reading path.
    if(width>limit || height>limit || width*height>5*1024*1024)throw RangeError();
    const canvas=new OffscreenCanvas(width,height);
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.setTransform(1,0,0,-1,0,height);
    ctx.drawImage(bitmap,0,0);
    const image=ctx.getImageData(0,0,width,height);
    self.postMessage({id,image},[image.data.buffer]);
  } catch {
    self.postMessage({id});
  } finally {
    bitmap?.close();
  }
};
