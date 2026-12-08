// Locations are measured on the unframed image, from its top-left corner.
const studies={
  "media/ink/wind-bamboo.webp":[[.72,.78],[.43,.53],[.65,.21]],
  "media/ink/qingbian.webp":[[.41,.77],[.69,.59],[.63,.35]],
  "media/ink/river-fan.webp":[[.73,.66],[.52,.51],[.32,.38]],
};
const size=80;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

export function verticalWriting(a){
  return a.height>a.width && /書法|書體|篆書|隸書|行書|楷書|草書|行楷|金文|書蹟|calligraphy/i.test([a.category,a.room,a.title].join(" "));
}
export function stillArtwork(a){
  if(a.type!=="圖片")return false;
  const src=a.src||"";
  return src.startsWith("data:") ? !/^data:image\/gif/i.test(src.slice(0,20)) : !/\.gif($|[?#])/i.test(src);
}

export function exhibitionOrder(works,selected){
  const firstWall=works[0].wall||0, rightToLeft=works.filter(verticalWriting).length>works.length/2;
  const wallOrder=w=>((w-firstWall)*(rightToLeft?1:-1)+4)%4;
  const order=works.map((_,i)=>i).sort((i,j)=>{
    const a=works[i],b=works[j];
    return wallOrder(a.wall||0)-wallOrder(b.wall||0) ||
      (a.x-b.x)*(rightToLeft?-1:1) || b.y-a.y || i-j;
  });
  const start=order.indexOf(selected);
  return start>0 ? [...order.slice(start),...order.slice(0,start)] : order;
}

function imageField(image){
  if(!image?.width || !image.height)return null;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  let pixels;
  try{
    ctx.drawImage(image,0,0,size,size);
    pixels=ctx.getImageData(0,0,size,size).data;
  }catch{return null;} // A remote image may be viewable without allowing pixel access.
  const luma=new Float32Array(size*size),ink=luma.slice(),interest=luma.slice();
  for(let i=0;i<luma.length;i++){
    const p=i*4;
    luma[i]=.2126*pixels[p]+.7152*pixels[p+1]+.0722*pixels[p+2];
  }
  const ordered=luma.slice().sort(),paper=ordered[Math.floor(ordered.length*.76)];
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
    const i=y*size+x,p=i*4,vertical=Math.abs(luma[i-size]-luma[i+size]);
    ink[i]=Math.max(0,paper-luma[i]-15)*.62+vertical*.72;
    for(let c=0;c<3;c++)interest[i]+=(Math.abs(pixels[p+c-4]-pixels[p+c+4])+
      Math.abs(pixels[p+c-4*size]-pixels[p+c+4*size]))/3;
  }
  return {ink,interest};
}

function writingLines(field){
  if(!field)return [];
  const {ink}=field;
  const profile=new Float32Array(size);
  for(let x=5;x<size-5;x++){
    const bands=new Float32Array(8);
    for(let y=4;y<size-4;y++)for(let k=-3;k<=3;k++)
      bands[Math.floor(y*8/size)]+=ink[y*size+x+k]*(4-Math.abs(k));
    // A short marginal inscription should not displace a full column of writing.
    const sum=bands.reduce((a,b)=>a+b,0);
    const occupied=bands.filter(v=>v>sum*.043).length;
    profile[x]=sum*(occupied/8)**2;
  }
  const peak=Math.max(...profile),candidates=[];
  if(peak<100)return [];
  for(let x=7;x<size-7;x++){
    if(profile[x]>=peak*.40 && profile[x]>=profile[x-1] && profile[x]>profile[x+1])candidates.push(x);
  }
  const cols=[];
  candidates.sort((a,b)=>profile[b]-profile[a]);
  for(const x of candidates){
    const distinct=cols.every(col=>{
      const lo=Math.min(col,x),hi=Math.max(col,x);
      return hi-lo>=size*.12 && Math.min(...profile.slice(lo,hi+1))<Math.min(profile[x],profile[col])*.59;
    });
    if(distinct)cols.push(x);
  }
  cols.sort((a,b)=>b-a);
  return cols.map(x=>{
    const rows=new Float32Array(size);
    for(let y=4;y<size-4;y++)for(let k=-5;k<=5;k++)rows[y]+=ink[y*size+x+k]*(6-Math.abs(k));
    const total=rows.reduce((a,b)=>a+b,0);
    function quantile(fraction){
      let sum=0;
      for(let y=0;y<size;y++){sum+=rows[y];if(sum>=fraction*total)return (y+.5)/size;}
      return fraction;
    }
    return {u:(x+.5)/size,top:clamp(quantile(.11),.09,.37),bottom:clamp(quantile(.88),.65,.92)};
  });
}

function imageRegions(field,a){
  if(!field)return [];
  const candidates=[];
  for(let y=10;y<size-10;y+=2)for(let x=10;x<size-10;x+=2){
    let strength=0;
    for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++)
      strength+=field.interest[(y+v)*size+x+u]*(5-Math.abs(u))*(5-Math.abs(v));
    candidates.push({u:x/size,v:y/size,strength});
  }
  candidates.sort((a,b)=>b.strength-a.strength);
  const first=candidates[0];
  if(first.strength<625)return [];
  const span=Math.hypot(a.width,a.height);
  const other=candidates.find(candidate=>candidate.strength>=first.strength*.27 &&
    Math.hypot((first.u-candidate.u)*a.width,(first.v-candidate.v)*a.height)>span*.23);
  const points=other?[first,other]:[first];
  // Let the eye climb a vertical composition or travel across a landscape.
  points.sort((p,q)=>a.height>a.width*1.13 ? q.v-p.v : p.u-q.u);
  return points.map(({u,v})=>[u,v]);
}

export function readingPlan(entry){
  const {a}=entry;
  if(!stillArtwork(a))return {kind:"time"};
  if(a.src?.length<96 && Object.hasOwn(studies,a.src))return {kind:"image",points:studies[a.src]};
  const image=entry.previewTexture.image;
  if(image && entry.tourStudy?.image===image)return entry.tourStudy.plan;
  const field=imageField(image);
  let plan;
  if(verticalWriting(a)){
    const lines=writingLines(field);
    if(lines.length)plan={kind:"writing",lines};
    else if(!field)plan={kind:"writing",lines:[{u:.69,top:.16,bottom:.84},{u:.35,top:.19,bottom:.78}]};
    else plan={kind:"time"};
  }else{
    const points=imageRegions(field,a);
    plan=points.length?{kind:"image",points}:{kind:"time"};
  }
  if(field)entry.tourStudy={image,plan};
  return plan;
}
