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
      const light=rand()*32+sign*11;
      ink.addColorStop(0,tone(97+light));
      ink.addColorStop(.42,tone(184+light));
      ink.addColorStop(.85,tone(214+light));
      ink.addColorStop(1,tone(164+light));
      ctx.beginPath();ctx.moveTo(0,0);
      const n=palm?lobes+3:lobes*2;
      for(let i=1;i<n;i++){
        const t=(i+.43*(rand()-.5))/n;
        const bevel=side*teeth*(.29+.84*rand())*Math.min(1,(1-t)*6.);
        ctx.lineTo(edge(t)-bevel*.58,y(t));
        const crown=Math.min(.984,t+.63/n);
        ctx.quadraticCurveTo(edge(t+.24/n)+bevel*.93,y(t+.24/n),
          edge(crown)+bevel,y(crown));
      }
      ctx.lineTo(x(1),length);
      ctx.quadraticCurveTo(.78*curl,length*.5,0,0);
      ctx.fillStyle=ink;ctx.fill();
      ctx.save();ctx.clip();
      ctx.strokeStyle="rgba(248,220,147,.58)";ctx.lineWidth=.0033;ctx.stroke();
      // The smaller veins join adjacent laterals and fork once before
      // meeting the teeth. Shift their colour under the midrib's shadow.
      const count=palm?8:12;
      for(let i=1;i<=count;i++){
        const t=(i+.39*rand()-.2)/(count+1),h=t*(.56+.21*t);
        const dest=Math.min(.996,t+.068);
        const a=[x(h),y(h)],c=[edge(t),y(dest)];
        const b=[a[0]+(c[0]-a[0])*(.56+.37*rand()),y(h+(dest-h)*(.29+.12*rand()))];
        vein(a,b,c,palm?.009:.022,"rgba(71,52,18,.14)");
        vein(a,b,c,palm?.0039:.0057,"rgba(255,244,165,.84)");
        for(let j=1;j<5;j++){
          const u=(j-.4+.38*rand())/5,q=1-u;
          const bx=q*q*a[0]+2*u*q*b[0]+u*u*c[0],by=q*q*a[1]+2*u*q*b[1]+u*u*c[1];
          const dy=length*(.028+.069*rand())*(j%2?1:-1);
          const dx=side*(rand()*.41-.17);
          vein([bx,by],[bx+.13*side,by+dy*.45],[bx+dx,by+dy],.002,"rgba(246,243,178,.33)");
          vein([bx+dx,by+dy],[bx+dx-side*.12,by+dy*.86],[bx+dx-side*.19,by+dy*.52],
            .0019,"rgba(246,243,178,.24)");
        }
      }
      // Mottled chlorophyll and a few oxidised margins, anchored to
      // the leaf rather than to screen space or a repeating sine wave.
      ctx.globalCompositeOperation="source-atop";
      for(let j=0;j<(palm?96:285);j++){
        const t=rand(),a=rand(),r=(.001+.013*rand()**4)*(palm?.78:1);
        ctx.fillStyle=a>.9&&r<.011?"rgba(106,66,13,.29)":j%2?
          "rgba(41,55,18,.12)":"rgba(250,246,191,.14)";
        ctx.beginPath();ctx.arc(x(t)+a*(edge(t)-x(t)),y(t),r,0,2*PI);ctx.fill();
      }
      ctx.restore();
    }
    vein([0,0],[.78*curl,length*.5],[x(1),length],palm?.013:.028,"rgba(107,91,29,.27)");
    vein([0,0],[.78*curl,length*.5],[x(1),length],palm?.0067:.014,"rgba(255,246,178,.94)");
  }
  for(let tile=0;tile<6;tile++){
    ctx.setTransform(size,0,0,-size,size*(tile%3+.5),size*(2-Math.floor(tile/3)));
    ctx.save();ctx.beginPath();ctx.rect(-.495,0,.99,.994);ctx.clip();
    if(tile===1){
      // The oldest scales hug the stem. The next flush fans out in
      // uneven tufts and overlaps the previous year's dark needles.
      vein([0,0],[.022,.5],[0,.93],.040,"#87552a");
      vein([0,0],[.022,.5],[0,.93],.018,"#d29d53");
      for(let rank=0;rank<3;rank++){
        for(let k=0;k<32;k++){
          const u=.029+.819*(k+.63*rand())/32,sign=k%2?1:-1;
          const root=.036*u*(1-u);
          const length=.12+.37*Math.sin(PI*(u+.105));
          const dx=sign*length*(.65+.35*rand())*(1.-.234*rank);
          const dy=(.05+.19*rand()+.03*rank)*(1.-.66*u);
          const tip=u+dy;
          const bow=dy*(.21+.53*rand());
          const span=.009+.009*rand();
          const shade=.3+.57*rand()+.27*rank;
          const ink=ctx.createLinearGradient(root,u,dx,tip);
          ink.addColorStop(0,tone(87*shade));
          ink.addColorStop(.27,tone(149*shade));
          ink.addColorStop(.86,tone(215*shade));
          ink.addColorStop(1,"#f5e89f");
          ctx.beginPath();ctx.moveTo(root,u-.39*span);
          ctx.bezierCurveTo(dx*.36,u+bow*.59-span,dx*.69,u+bow-span,dx,tip);
          ctx.bezierCurveTo(dx*.73,u+bow+span,dx*.44,u+bow*.6+span,root,u+.41*span);
          ctx.fillStyle=ink;ctx.fill();
          ctx.strokeStyle="rgba(54,68,32,.44)";ctx.lineWidth=.0027;ctx.stroke();
          ctx.beginPath();ctx.moveTo(root,u);
          ctx.bezierCurveTo(dx*.41,u+bow*.58,dx*.72,u+bow,dx,tip);
          ctx.strokeStyle="rgba(244,248,218,.61)";ctx.lineWidth=.0028;ctx.stroke();
        }
      }
      for(let i=0;i<12;i++){
        const x=(rand()-.5)*.18;
        vein([0,.81],[x*.33,.89],[x,.933+.057*rand()],.012,tone(148+101*rand()));
      }
    }else if(tile%3===2){
      vein([0,0],[.009,.18],[0,.359],.019,"#924927");
      vein([0,0],[.004,.18],[0,.359],.007,"#ead386");
      ctx.translate(0,.343);
      for(const k of [3,-3,2,-2,1,-1,0]){
        ctx.save();ctx.rotate(k*(tile===2?.526:.552)+.092*(rand()-.5));
        const len=[.633,.567,.442,.275][Math.abs(k)]*(.96+.073*rand());
        lobe(len,(tile===2?.111:.154)*len+.026,(rand()-.5)*.149,8,.147);
        ctx.restore();
      }
    }else{
      vein([0,0],[0,.054],[0,.157],.041,"#d5c488");
      ctx.translate(0,.108);
      lobe(.875,.461,(rand()-.5)*.095,16,tile===0?.019:.049);
    }
    ctx.restore();
  }
  // Bake chlorophyll variation into this same texture before building
  // the mip chain. There is no frame-by-frame noise or extra GPU sampler.
  const flecks=document.createElement("canvas"),sheet=flecks.getContext("2d");
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.globalCompositeOperation="source-atop";
  for(const [scale,amount] of [[13,.132],[49,.098],[156,.107]]){
    flecks.width=3*scale;flecks.height=2*scale;
    const layer=sheet.createImageData(flecks.width,flecks.height);
    const px=layer.data;
    for(let j=0;j<px.length;j+=4){
      const light=rand();
      px[j]=234*light+11;
      px[j+1]=201*light+42;
      px[j+2]=111*light+79;
      px[j+3]=255;
    }
    ctx.globalAlpha=amount;
    sheet.putImageData(layer,0,0);
    ctx.drawImage(flecks,0,0,canvas.width,canvas.height);
  }
  ctx.restore();
  const map=new T.CanvasTexture(canvas);
  map.premultiplyAlpha=true;map.anisotropy=2;
  return map;
}
