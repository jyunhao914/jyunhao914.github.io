// Deterministic swatches. A single short-lived worker prepares the arrays
// while the museum is being assembled. The editor and offline tools use
// these same painters directly. No blobs, generated URLs or copied pixels.
const {sin,cos,min,max,abs,pow}=Math,tau=2*Math.PI;
function ramp(v){v=max(0,min(1,v));return v*v*(3-2*v);}
// Paint in continuous hide coordinates. Warp the lines of spots around
// the croup, break up the edges with strokes swept toward the rump.
export function sikaTexels(plain=false){
  const w=plain?256:1024,h=plain?256:384;
  const bytes=new Uint8ClampedArray(w*h*4);
  let seed=421;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const spots=[];
  // Short broken chains flank the spinal stripe. Leave the white
  // rump unpatterned, or the dark-to-white edge magnifies every spot.
  if(!plain)for(let j=0;j<6;j++)for(let i=0;i<14;i++){
    const x=.119+.033*(i+.65*rand()+.5*(j%2));
    const arch=.052*cos(13.1*x-1.83)-.026*ramp((x-.42)*8);
    const y=.321+.104*j+arch*(1-.14*j)+.078*rand();
    if(rand()<(j===5?.12:.24)||x>.576||y>.933||y<.29)continue;
    const rad=(.0059+.0049*rand())*(1-.39*ramp((x-.38)*5));
    const width=.69+.22*ramp((x-.16)*11)+.16*rand();
    spots.push([x,y,rad*width,rad*(3.1+1.2*rand())]);
  }
  for(let i=0;i<w*h;i++){
    const x=(i%w)/w,y=Math.floor(i/w)/h;
    const grain=.892+.149*rand()+.025*cos(161*x+7*y)+.039*sin(9*x+12*y)
      +.022*sin(39*x+1.7*cos(26*y))+.018*cos(83*y-32*x);
    const tint=255*grain;
    const p=4*i;bytes[p]=bytes[p+1]=bytes[p+2]=tint;bytes[p+3]=255;
  }
  // Rasterise only the small patch occupied by each spot.
  for(const [x,y,rx,ry] of spots){
    const tint=.68+.31*rand();
    for(let k=Math.floor((y-1.26*ry)*h);k<=min(h-1,(y+1.26*ry)*h);k++)
      for(let j=Math.floor((x-1.26*rx)*w);j<=(x+1.26*rx)*w;j++){
        const b=(k/h-y)/ry,a=(j/w-x)/rx-.14*sin(.42*k+x*41)-b*.12;
        const d=a*a+b*b;
        const f=tint*ramp(1.32-1.28*d+.17*sin(.48*j+k)+.25*rand());
        const n=4*(k*w+j);
        bytes[n+3]=min(bytes[n+3],255*(1-f));
      }
  }
  // The ivory pattern modulates the base pigment of both halves of the hide.
  if(!plain)for(let i=0;i<w*h;i++){
    const n=i*4,g=bytes[n]/255,s=1-bytes[n+3]/255;
    bytes[n]=g*(142+89*s);bytes[n+1]=g*(98+115*s);bytes[n+2]=g*(69+114*s);
  }
  for(let j=0;j<w*h*.29;j++){
    const x=16+Math.floor((w-17)*rand()),y=8+Math.floor((h-16)*rand());
    const dl=plain?4+rand()*11:2+rand()*7, slope=(y/h-.84)*.34+.17*sin(.031*x)+.18*rand();
    const gain=plain?.8+.39*rand():.71+.55*rand();
    for(let k=1;k<dl;k++){
      const t=(1-k/dl)*(plain?.81:.69);
      const idx=4*(x-k+Math.round(y+slope*k)*w);
      for(let c=0;c<3;c++)bytes[idx+c]=(1-t)*bytes[idx+c]+t*gain*bytes[4*(x+w*y)+c];
    }
  }
  return {bytes,w,h};
}

export function owlTexels(){
  let seed=7591;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const smooth=ramp;
  // Each row of covert feathers overlaps the next. Dark shafts taper towards
  // the tips, with staggered bars either side and a fine layer of pale barbs.
  const n=512, down=new Uint8Array(n*n*4).fill(255);
  for(let row=0;row<8;row++)for(let col=0;col<8;col++){
    const x0=64*col+(row%2)*32+random()*15,y0=row*64+12*random();
    const lean=.32*(random()-.5),phase=random()*tau,shaftWidth=1.35+4*random();
    const tone=135+72*random(),fade=.82+.16*random();
    const rake=.11+.51*random(),bend=.001+.006*random(),asym=.25*(random()-.5);
    const bars=.17+.12*random(),pale=.11+.15*random();
    // Work outwards from the tip and overlap successive rows. Barbs
    // bend out from the shaft and carry short irregular transverse bars.
    for(let y=0;y<113;y++){
      const dx=x0+lean*y+1.9*sin(y*.057+phase);
      const shaft=shaftWidth*(.24+.48*smooth(y*.05))*(1+.23*sin(y*.21));
      for(let x=-44;x<=44;x++){
        const r=abs(x)/45,h=y-52*r*r;
        if(h<0)continue;
        const i=4*(((y+y0)&511)*n+((x+dx)&511));
        const line=y-rake*abs(x)-bend*x*x+asym*x+2.1*sin(.13*x+.038*y+phase);
        const ray=sin(line*2+.88*sin(line*.48+phase));
        const edge=smooth((h+3*ray+random()*4)*.11)*smooth((1-r)*5);
        const streak=1-smooth((abs(x)-shaft+.7*sin(.37*y)+random()*2)*.42);
        const bar=pow(max(0,cos(line*bars+phase)),6);
        const stripe=bar*(.69+.29*sin(.47*y+phase))+.65*streak
          +.19*pow(max(0,sin(.53*line+.13*x+phase)),3);
        const stipple=.205*ray+.31*(random()-.5)+.14*sin(x*2.8+y*1.7)
          +pale*sin(1.8*bars*line+.55*sin(.48*x+phase))+.18*cos(x*.56+line*.076+phase);
        const value=tone*max(.13,1.05-stripe+stipple)+34*(1-smooth(h*.11));
        const alpha=edge*fade;
        down[i]=down[i+1]=down[i+2]=min(255,down[i]*(1-alpha)+value*alpha);
      }
    }
  }
  return {down,n};
}

// Interpolate pigment once, then lay fine, overlapping fibres along
// the spine, away from the forehead and out over the temples.
export function guardHairs(pixels,seed) {
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const size=1024,pelage=new Uint8ClampedArray(size*size*4);
  const scale = size / 256, half = size / 2;
  for (let y = 0; y < size; y++) {
    // Clamp each half independently. Wrap the ventral seam.
    const firstRow = y < half ? 0 : 128;
    const b = max(firstRow, min(firstRow + 127, (y + .5) / scale - .5)),
      j = min(firstRow + 126, b | 0), ty = b - j;
    for (let x = 0; x < size; x++) {
      const a = (x + .5) / scale - .5, i = Math.floor(a), tx = a - i;
      const l = (j * 256 + (i & 255)) * 4, r = (j * 256 + ((i + 1) & 255)) * 4;
      const n = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = pixels[l + c] * (1 - tx) + pixels[r + c] * tx;
        const bottom = pixels[l + c + 1024] * (1 - tx) + pixels[r + c + 1024] * tx;
        pelage[n + c] = top + (bottom - top) * ty;
      }
      pelage[n + 3] = 255;
    }
  }
  // Each strand transports its root pigment over the adjacent skin.
  // Filter across its width as we paint so diagonal hairs stay fine.
  function strand(k, weight, red, green, blue) {
    pelage[k] += weight * (red - pelage[k]);
    pelage[k + 1] += weight * (green - pelage[k + 1]);
    pelage[k + 2] += weight * (blue - pelage[k + 2]);
  }
  for (let n = 0; n < 57000; n++) {
    const x = random() * size, y = random() * size;
    const head = y >= half, theta = (x / size - .5) * tau;
    const root = 4 * ((y | 0) * size + (x | 0));
    const zone = (y % half) / half;
    const length = 6 + random() * (head ? 14 : 12);
    const gain = .35 + 1.31 * random();
    const ripple = .092 * sin(x * .13 + 1.6 * sin(.072 * y)) + .047 * sin(.31 * x - .074 * y);
    const spread = ramp((abs(theta) - .06) / 1.1);
    // The hair parts above the bridge, fans across both cheeks and
    // turns under the jaw. On the breast it falls towards the feet.
    const flow = head
      ? Math.atan2(1.84 * sin(theta),
          1 - 1.68 * spread - 1.94 * ramp((zone - .54) / .21))
      : Math.atan2(1.47 * sin(theta), 1.15 - 1.08 * ramp((zone - .57) / .31));
    const bend = .23 * (random() - .5);
    const dx = sin(flow + ripple + bend), dy = -cos(flow + ripple + bend);
    const r = pelage[root] * gain, g = pelage[root + 1] * gain, b = pelage[root + 2] * gain;
    for (let i = 0; i < length; i++) {
      const t = i / length, curve = i * bend * (1 - t);
      const u = x + i * dx - curve * dy, v = y + i * dy + curve * dx;
      if (v < (head ? half : 0) || v >= (head ? size : half)) break;
      const l = Math.floor(u), j = Math.floor(v);
      const w = u - l, h = v - j;
      const strength = 3.65 * t * (1 - t);
      const a = l & (size - 1), c = (l + 1) & (size - 1);
      strand(4 * (j * size + a), strength * (1 - w) * (1 - h), r, g, b);
      strand(4 * (j * size + c), strength * w * (1 - h), r, g, b);
      if (j + 1 === half || j + 1 === size) continue;
      strand(4 * ((j + 1) * size + a), strength * (1 - w) * h, r, g, b);
      strand(4 * ((j + 1) * size + c), strength * w * h, r, g, b);
    }
  }
  return pelage;
}
// Run one painter per live park, not one per animal. A missing or slow
// worker never holds up the visit. Its inputs still form a complete coat.
export function prepareCoats(signal,invalidate){
  const coats={},tasks=new Map();
  if(typeof Worker==="undefined")return coats;
  let worker;
  try{worker=new Worker(new URL("./fauna-texels.js?v=pass190",import.meta.url),{type:"module"});}
  catch{return coats;}
  function stop(){
    worker.terminate();
    tasks.clear();
    signal.removeEventListener("abort",stop);
    delete coats.paint;
  }
  signal.addEventListener("abort",stop,{once:true});
  worker.onerror=e=>{
    e.preventDefault();
    for(const {pixels,seed,apply} of tasks.values())apply(guardHairs(pixels,seed));
    stop();
  };
  worker.onmessage=({data})=>{
    if(signal.aborted)return;
    if(!data.id){Object.assign(coats,data);return;}
    tasks.get(data.id)?.apply(data.pelage);
    tasks.delete(data.id);
    if(!tasks.size && coats.complete)stop();
  };
  coats.paint=(id,pixels,seed,map)=>{
    function apply(pelage){
      map.dispose();
      map.image={data:pelage,width:1024,height:1024};
      map.needsUpdate=true;
      invalidate();
    }
    tasks.set(id,{pixels,seed,apply});
    worker.postMessage({id,pixels,seed});
  };
  coats.done=()=>{coats.complete=true;if(!tasks.size)stop();};
  return coats;
}

if(typeof WorkerGlobalScope!=="undefined" && globalThis instanceof WorkerGlobalScope){
  onmessage=({data:{id,pixels,seed}})=>{
    const pelage=guardHairs(pixels,seed);
    postMessage({id,pelage},[pelage.buffer]);
  };
  const flank=sikaTexels(),hide=sikaTexels(true),owl=owlTexels();
  postMessage({flank,hide,owl},[flank.bytes.buffer,hide.bytes.buffer,owl.down.buffer]);
}
