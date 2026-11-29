// Keep the original compressed. PNG scanline checkpoints make a later reading crop
// seekable without allocating a canvas or bitmap the size of the whole painting.
let source,dimension,png,limit,nextRegion,busy=false;
function pngInfo(bytes) {
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length<33 || data.getUint32(0)!==0x89504e47 || data.getUint32(4)!==0x0d0a1a0a)return null;
  const width=data.getUint32(16),height=data.getUint32(20),type=bytes[25];
  const channels=({0:1,2:3,3:1,4:2,6:4})[type],parts=[],colour=[];
  if(!width||!height||!channels||bytes[24]!==8||bytes[28]!==0||width*channels>1500000)return null;
  let palette,alpha;
  for(let i=8;i+12<=bytes.length;){
    const n=data.getUint32(i),tag=data.getUint32(i+4),from=i+8;
    if(from+n+4>bytes.length)throw Error('PNG 檔案不完整');
    if(tag===0x49444154)parts.push(bytes.subarray(from,from+n));
    if([0x69434350,0x67414d41,0x6348524d,0x63494350,0x73524742].includes(tag))colour.push(bytes.slice(i,from+n+4));
    if(tag===0x504c5445)palette=bytes.slice(from,from+n);
    if(tag===0x74524e53)alpha=bytes.slice(from,from+n);
    i=from+n+4;
  }
  if(!parts.length || (type===3 && !palette))throw Error('PNG 色彩資料不完整');
  // tRNS on truecolour/greyscale images uses the browser decoder.
  if(alpha&&type!==3)return null;
  const stride=width*channels;
  return {width,height,channels,type,palette,alpha,stride,colour,stream:new Blob(parts),checkpoints:new Map(),
    interval:Math.max(128,Math.ceil(stride*height/(3*1024*1024)))};
}
function jpegSize(bytes){
  if(bytes[0]!==255||bytes[1]!==216)return null;
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  for(let i=2;i+8<bytes.length;){
    if(bytes[i++]!==255)continue;
    while(bytes[i]===255)i++;
    const m=bytes[i++];if(m===217||m===218)break;
    if(m===1||(m>=208&&m<=216))continue;
    const len=data.getUint16(i);if(len<2||i+len>bytes.length)break;
    if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m))return {height:data.getUint16(i+3),width:data.getUint16(i+5)};
    i+=len;
  }
  return null;
}
function dimensions(bytes) {
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length<24)return null;
  if(bytes[0]===137&&bytes[1]===80)return {width:d.getUint32(16),height:d.getUint32(20)};
  if(d.getUint32(0)===0x52494646 && d.getUint32(8)===0x57454250){
    const tag=d.getUint32(12);
    if(tag===0x56503858 && bytes.length>=30)return {width:(d.getUint32(24,true)&0xffffff)+1,height:(bytes[27]|bytes[28]<<8|bytes[29]<<16)+1};
    if(tag===0x5650384c && bytes.length>=25){const v=d.getUint32(21,true);return {width:(v&0x3fff)+1,height:((v>>>14)&0x3fff)+1};}
    if(tag===0x56503820 && bytes.length>=30)return {width:d.getUint16(26,true)&0x3fff,height:d.getUint16(28,true)&0x3fff};
  }
  return jpegSize(bytes);
}
function restore(row,prev,bpp,filter){
  if(filter===0)return;
  if(filter===1){for(let i=bpp;i<row.length;i++)row[i]+=row[i-bpp];return;}
  if(filter===2){for(let i=0;i<row.length;i++)row[i]+=prev[i];return;}
  if(filter===3){
    for(let i=0;i<bpp;i++)row[i]+=prev[i]>>1;
    for(let i=bpp;i<row.length;i++)row[i]+=(row[i-bpp]+prev[i])>>1;
    return;
  }
  if(filter!==4)throw Error('PNG 像素濾鏡無法讀取');
  for(let i=0;i<bpp;i++)row[i]+=prev[i];
  for(let i=bpp;i<row.length;i++){
    const a=row[i-bpp],b=prev[i],c=prev[i-bpp],pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-2*c);
    row[i]+=pa<=pb&&pa<=pc?a:pb<=pc?b:c;
  }
}
function sizeFor(rect,max){
  const scale=Math.min(1,max/Math.max(rect.w,rect.h));
  return {width:Math.max(1,Math.round(rect.w*scale)),height:Math.max(1,Math.round(rect.h*scale))};
}
function sampleRow(data,y,out,width,xs){
  const {type,palette,alpha,channels}=png;
  for(let x=0,offset=y*width*4;x<width;x++,offset+=4){
    const pos=xs[x]*channels;
    if(type===2||type===6){out[offset]=data[pos];out[offset+1]=data[pos+1];out[offset+2]=data[pos+2];out[offset+3]=type===6?data[pos+3]:255;}
    else if(type===3){const idx=data[pos],p=idx*3;out[offset]=palette[p];out[offset+1]=palette[p+1];out[offset+2]=palette[p+2];out[offset+3]=alpha?.[idx]??255;}
    else{out[offset]=out[offset+1]=out[offset+2]=data[pos];out[offset+3]=type===4?data[pos+1]:255;}
  }
}
async function pngCrop(rect,max,overview){
  const {width,height}=sizeFor(rect,max),rgba=new Uint8Array(width*height*4);
  const xs=Int32Array.from({length:width},(_,i)=>rect.x+Math.floor((i+.5)*rect.w/width));
  const ys=Int32Array.from({length:height},(_,i)=>rect.y+Math.floor((i+.5)*rect.h/height));
  const start=overview?0:Math.floor(rect.y/png.interval)*png.interval;
  const pitch=png.stride+1,scan=new Uint8Array(pitch),row=scan.subarray(1);
  const prev=new Uint8Array(png.stride);if(start)prev.set(png.checkpoints.get(start));
  let skip=start*pitch,used=0,line=start,output=0;
  const reader=png.stream.stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  try{
    while(overview?line<png.height:output<height){
      const {value,done}=await reader.read();if(done)break;
      let i=Math.min(skip,value.length);skip-=i;
      while(i<value.length){
        const n=Math.min(pitch-used,value.length-i);scan.set(value.subarray(i,i+n),used);i+=n;used+=n;
        if(used!==pitch)continue;
        if(overview && line && line%png.interval===0)png.checkpoints.set(line,prev.slice());
        restore(row,prev,png.channels,scan[0]);
        if(output<height && line===ys[output])sampleRow(row,output++,rgba,width,xs);
        prev.set(row);used=0;line++;
        if(!overview&&output===height)break;
      }
    }
  }finally{await reader.cancel().catch(()=>{});}
  if(output!==height)throw Error('PNG 掃描行不完整');
  return displayColour({width,height,rgba});
}
// Colour-manage just the bounded result of the scanline decoder. Passing the
// source ICC/gAMA/chromaticity chunks to the browser avoids changing ink tones
// while keeping even a profiled, very large PNG out of the native image cache.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let k=0;k<8;k++)i=(i>>>1)^((i&1)?0xedb88320:0);
  return i>>>0;
});
function chunk(tag,bytes){
  const out=new Uint8Array(12+bytes.length),view=new DataView(out.buffer);
  view.setUint32(0,bytes.length);view.setUint32(4,tag);out.set(bytes,8);let crc=0xffffffff;
  for(let i=4;i<8+bytes.length;i++)crc=(crc>>>8)^crcTable[(crc^out[i])&255];
  view.setUint32(8+bytes.length,(crc^0xffffffff)>>>0);return out;
}
async function displayColour(pixels){
  if(!png.colour.length || (png.colour.length===1 && new DataView(png.colour[0].buffer).getUint32(4)===0x73524742))return pixels;
  const {width,height,rgba}=pixels,gray=png.type===0||png.type===4,bpp=gray?2:4;
  const header=new Uint8Array(13),ds=new DataView(header.buffer);
  ds.setUint32(0,width);ds.setUint32(4,height);header[8]=8;header[9]=gray?4:6;
  let y=0;
  const scanlines=new ReadableStream({pull(controller){
    if(y===height){controller.close();return;}
    const row=new Uint8Array(width*bpp+1),start=y++*width*4;
    if(gray){for(let x=0;x<width;x++){row[1+2*x]=rgba[start+4*x];row[2+2*x]=rgba[start+4*x+3];}}
    else row.set(rgba.subarray(start,start+4*width),1);
    controller.enqueue(row);
  }});
  const compressed=new Uint8Array(await new Response(scanlines.pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const file=new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk(0x49484452,header),...png.colour,
    chunk(0x49444154,compressed),chunk(0x49454e44,new Uint8Array())],{type:'image/png'});
  const bitmap=await createImageBitmap(file);
  try{
    const ctx=new OffscreenCanvas(width,height).getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});
    ctx.drawImage(bitmap,0,0);return {width,height,rgba:new Uint8Array(ctx.getImageData(0,0,width,height).data.buffer)};
  }finally{bitmap.close();}
}
async function nativeCrop(rect,max){
  const {width,height}=sizeFor(rect,max);
  const bitmap=await createImageBitmap(source,rect.x,rect.y,rect.w,rect.h,{resizeWidth:width,resizeHeight:height,resizeQuality:'high'});
  try{
    const cv=new OffscreenCanvas(width,height),ctx=cv.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(bitmap,0,0,width,height);
    return {width,height,rgba:new Uint8Array(ctx.getImageData(0,0,width,height).data.buffer)};
  }finally{bitmap.close();}
}
function send(type,rect,pixels){
  postMessage({type,rect,original:dimension,...pixels},[pixels.rgba.buffer]);
}
async function drain(){
  if(busy || !dimension)return;
  busy=true;
  try{
    while(nextRegion){
      const rect=nextRegion;nextRegion=null;
      const result=png?await pngCrop(rect,limit.region,false):await nativeCrop(rect,limit.region);
      if(!nextRegion)send('region',rect,result);
    }
  }catch{postMessage({type:'region-error'});}finally{busy=false;}
}
self.onmessage=async ({data})=>{
  if(data.type==='region'){nextRegion=data.rect;drain();return;}
  try{
    limit=data.limit;
    const response=await fetch(data.url);if(!response.ok)throw Error('無法讀取原圖');
    source=await response.blob();
    const bytes=new Uint8Array(await source.arrayBuffer());
    png=typeof DecompressionStream==='function'?pngInfo(bytes):null;
    dimension=png?{width:png.width,height:png.height}:dimensions(bytes);
    if(!dimension){
      const img=await createImageBitmap(source);
      dimension={width:img.width,height:img.height};img.close();
    }
    const rect={x:0,y:0,w:dimension.width,h:dimension.height};
    const whole=png?await pngCrop(rect,limit.overview,true):await nativeCrop(rect,limit.overview);
    send('overview',rect,whole);
  }catch{postMessage({type:'error'});}
};
