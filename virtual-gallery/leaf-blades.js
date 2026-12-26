// Single leaves at the tips of the specimen trees. Cut the silhouette out
// of the folded geometry in both lighting passes. Values are linear and
// nearly neutral here; the branch supplies the seasonal pigment.
export function leafBlades(T){
  const canvas=document.createElement("canvas"),size=256;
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
    for(const sign of [-1,1]){
      const side=width*sign*(.89+.11*rand());
      const edge=t=>x(t)+side*Math.pow(Math.max(0,sin(PI*t)),.69)*(1.07-.19*t+.037*sin(13*t));
      const ink=ctx.createLinearGradient(0,0,side*.85,.43*length);
      const light=rand()*31+sign*16;
      ink.addColorStop(0,tone(205+light));
      ink.addColorStop(.27,tone(167+light));
      ink.addColorStop(.79,tone(222+light));
      ink.addColorStop(1,tone(171+light));
      ctx.beginPath();ctx.moveTo(0,0);
      for(let i=1;i<lobes;i++){
        const t=(i+.26*(rand()-.5))/lobes;
        ctx.lineTo(edge(t)-side*teeth*.8,y(t));
        ctx.lineTo(edge(t)+side*teeth,y(t+.38/lobes));
      }
      ctx.lineTo(x(1),length);
      ctx.quadraticCurveTo(.78*curl,length*.5,0,0);
      ctx.fillStyle=ink;ctx.fill();
      ctx.save();ctx.clip();
      for(let i=1;i<lobes;i++){
        const t=i/lobes,h=.8*t;
        vein([x(h),y(h)],[x(h)+side*.46,y(.92*t)],[edge(t),y(t+.063)],.004,"rgba(255,249,187,.58)");
        vein([x(h),y(h-.019)],[x(h)+side*.55,y(.89*t)],[edge(t),y(t+.04)],.018,"rgba(73,61,47,.17)");
      }
      for(let j=0;j<100;j++){
        const t=rand();
        ctx.fillStyle=j%2?"rgba(78,77,36,.22)":"rgba(253,239,176,.31)";
        ctx.fillRect(edge(t)*rand(),y(t),rand()*.014,rand()*.025);
      }
      ctx.restore();
    }
    vein([0,0],[.78*curl,length*.5],[x(1),length],.007,"rgba(255,251,193,.92)");
  }
  for(let tile=0;tile<6;tile++){
    ctx.setTransform(size,0,0,-size,size*(tile%3+.5),size*(2-Math.floor(tile/3)));
    if(tile===1){
      // Short lateral sprays of appressed needles, tapering to a bud.
      vein([0,0],[.012,.5],[0,.952],.036,"#aa9576");
      for(let k=0;k<56;k++){
        const u=.045+.801*k/56,sign=k%2?1:-1;
        const dx=sign*(.13+.32*sin(PI*(u+.076)))*(.53+.47*rand());
        const dy=(.14+.21*rand())*(1.-.72*u);
        vein([0,u],[dx*.47,u+.04],[dx,u+dy],.03,tone(101+rand()*94));
        vein([0,u],[dx*.47,u+.04],[dx,u+dy],.01,tone(168+rand()*87));
      }
      vein([0,.72],[.026,.87],[0,.983],.039,"#e5ebac");
    }else if(tile%3===2){
      vein([0,0],[.009,.18],[0,.359],.021,"#deba7d");
      ctx.translate(0,.343);
      for(const k of [3,-3,2,-2,1,-1,0]){
        ctx.save();ctx.rotate(k*.559+.082*(rand()-.5));
        const len=[.63,.523,.418,.268][Math.abs(k)];
        lobe(len,.11*len+.042,(rand()-.5)*.131,8,.099);
        ctx.restore();
      }
    }else{
      vein([0,0],[0,.054],[0,.157],.041,"#d5c488");
      ctx.translate(0,.108);
      lobe(.875,.461,(rand()-.5)*.095,16,tile===0?.019:.049);
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.premultiplyAlpha=true;map.anisotropy=2;
  return map;
}
