// Single leaves at the tips of the specimen trees. Cut the silhouette out
// of the folded geometry in both lighting passes. Values are linear and
// nearly neutral here; the branch supplies the seasonal pigment.
export function leafBlades(T){
  const canvas=document.createElement("canvas"),size=matchMedia("(pointer:coarse)").matches?256:384;
  canvas.width=3*size;canvas.height=2*size;
  const ctx=canvas.getContext("2d");
  let seed=95734;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const {sin,cos,PI}=Math;
  const tone=v=>`rgb(${v},${v},${v*.93})`;
  function vein(a,b,c,w,tone){
    ctx.strokeStyle=tone;ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...b,...c);ctx.stroke();
  }
  // The midrib curves independently of the fold, with secondary veins
  // branching just before each tooth. Work in fractions of a tile.
  function lobe(length,width,curl,lobes,teeth){
    const x=t=>curl*t*(1.56-t),y=t=>t*length;
    const palm=lobes===8;
    for(const sign of [-1,1]){
      const side=width*sign*(.85+.14*rand());
      const edge=t=>x(t)+side*Math.pow(Math.max(0,sin(PI*t)),palm?.84:.64)*
        (1.12-.29*t+.063*sin(15*t+side)+.027*cos(t*30));
      const ink=ctx.createLinearGradient(0,0,side,.15*length);
      const light=rand()*46+sign*21;
      ink.addColorStop(0,tone(118+light));
      ink.addColorStop(.42,tone(163+light));
      ink.addColorStop(.85,tone(207+light));
      ink.addColorStop(1,tone(164+light));
      ctx.beginPath();ctx.moveTo(0,0);
      const n=palm?lobes:lobes*2;
      for(let i=1;i<n;i++){
        const t=(i+.43*(rand()-.5))/n;
        const bevel=side*teeth*(.29+.84*rand())*Math.min(1,(1-t)*6.);
        ctx.lineTo(edge(t)-bevel*.8,y(t));
        ctx.lineTo(edge(t+.52/n)+bevel,y(t+.52/n));
      }
      ctx.lineTo(x(1),length);
      ctx.quadraticCurveTo(.78*curl,length*.5,0,0);
      ctx.fillStyle=ink;ctx.fill();
      ctx.save();ctx.clip();
      ctx.strokeStyle="rgba(248,220,147,.74)";ctx.lineWidth=.005;ctx.stroke();
      // The smaller veins join adjacent laterals and fork once before
      // meeting the teeth. Shift their colour under the midrib's shadow.
      const count=palm?6:12;
      for(let i=1;i<=count;i++){
        const t=(i+.39*rand()-.2)/(count+1),h=t*(.53+.24*t);
        const dest=Math.min(.996,t+.068);
        const a=[x(h),y(h)],b=[x(h)+side*(.42+.21*rand()),y(t*.98)],c=[edge(t),y(dest)];
        vein(a,b,c,palm?.019:.022,"rgba(71,52,18,.25)");
        vein(a,b,c,palm?.0048:.0057,"rgba(255,244,165,.59)");
        for(let j=1;j<5;j++){
          const u=(j-.4+.38*rand())/5,q=1-u;
          const bx=q*q*a[0]+2*u*q*b[0]+u*u*c[0],by=q*q*a[1]+2*u*q*b[1]+u*u*c[1];
          const dy=length*(.055+.055*rand())*(j%2?1:-1);
          vein([bx,by],[bx+.23*side,by+dy*.59],[bx+side*.37,by+dy],.0026,"rgba(246,243,178,.27)");
        }
      }
      // Mottled chlorophyll and a few oxidised margins, anchored to
      // the leaf rather than to screen space or a repeating sine wave.
      ctx.globalCompositeOperation="source-atop";
      for(let j=0;j<(palm?64:285);j++){
        const t=rand(),a=rand(),r=(.001+.013*rand()**4)*(palm?.78:1);
        ctx.fillStyle=a>.9&&r<.011?"rgba(106,66,13,.29)":j%2?
          "rgba(41,55,18,.12)":"rgba(250,246,191,.14)";
        ctx.beginPath();ctx.arc(x(t)+a*(edge(t)-x(t)),y(t),r,0,2*PI);ctx.fill();
      }
      ctx.restore();
    }
    vein([0,0],[.78*curl,length*.5],[x(1),length],palm?.017:.028,"rgba(107,91,29,.47)");
    vein([0,0],[.78*curl,length*.5],[x(1),length],palm?.009:.014,"rgba(255,246,178,.95)");
  }
  for(let tile=0;tile<6;tile++){
    ctx.setTransform(size,0,0,-size,size*(tile%3+.5),size*(2-Math.floor(tile/3)));
    ctx.save();ctx.beginPath();ctx.rect(-.495,0,.99,.994);ctx.clip();
    if(tile===1){
      // Short lateral sprays of appressed needles, tapering to a bud.
      vein([0,0],[.012,.5],[0,.952],.029,"#aeaa71");
      for(let k=0;k<56;k++){
        const u=.045+.801*k/56,sign=k%2?1:-1;
        const dx=sign*(.14+.34*sin(PI*(u+.076)))*(.61+.39*rand());
        const dy=(.14+.21*rand())*(1.-.72*u);
        ctx.beginPath();ctx.moveTo(0,u-.015);
        ctx.quadraticCurveTo(dx*.58,u+.026,dx,u+dy);
        ctx.quadraticCurveTo(dx*.53,u+.061,0,u+.012);
        ctx.fillStyle=tone(82+rand()*121);ctx.fill();
        vein([0,u],[dx*.47,u+.04],[dx,u+dy],.007,tone(161+rand()*94));
      }
      vein([0,.72],[.026,.87],[0,.983],.039,"#e5ebac");
    }else if(tile%3===2){
      vein([0,0],[.009,.18],[0,.359],.027,"#924927");
      vein([0,0],[.004,.18],[0,.359],.011,"#ead386");
      ctx.translate(0,.343);
      for(const k of [3,-3,2,-2,1,-1,0]){
        ctx.save();ctx.rotate(k*(tile===2?.526:.552)+.116*(rand()-.5));
        const len=[.633,.567,.442,.275][Math.abs(k)]*(.96+.073*rand());
        lobe(len,(tile===2?.118:.157)*len+.024,(rand()-.5)*.135,8,.108);
        ctx.restore();
      }
    }else{
      vein([0,0],[0,.054],[0,.157],.041,"#d5c488");
      ctx.translate(0,.108);
      lobe(.875,.461,(rand()-.5)*.095,16,tile===0?.019:.049);
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.premultiplyAlpha=true;map.anisotropy=2;
  return map;
}
