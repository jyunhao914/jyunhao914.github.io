import {computeNormals} from "./geometry-normals.js?v=light191";
import {mountainHeight,mountainFloor,forestAir} from "./mountain-land.js?v=real199";
import {buildHighlands,weatherOverTerrain} from "./highlands.js?v=sky161";
import {leafBlades} from "./leaf-blades.js?v=court154";
import {paintFlora} from "./flora-atlas.js?v=light191";
import {district} from "./garden-districts.js?v=ground183";
import {inClearing,verge,ridge} from "./ridge-habitat.js?v=light138";
import {treeSway} from "./garden-occlusion.js?v=nature200";
// Build a small linear-colour atlas from individual twigs, leaf pairs and their
// midribs. Each spray has open forks and a broken outline, even in its mipmaps.
function generator(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

// The forecourt splits long outer branches into shoots only a few
// decimetres long. A full scanned bough on each one would shrink hundreds
// of leaves down to dots. Build two open tips with the same leaves that
// grow in relief next to them. The full-sized boughs share the first cell.
function oakTips(ctx,size,blades){
  const rnd=generator(61809),cell=blades.width/3;
  for(let variant=0;variant<2;variant++){
    ctx.save();
    const scale=size/448;
    ctx.setTransform(.5*scale,0,0,scale,(1+.5*variant)*size,0);
    ctx.beginPath();ctx.rect(4,4,440,440);ctx.clip();
    ctx.lineCap="round";
    const tips=[];
    function twig(x,y,u,v,w){
      ctx.strokeStyle=w>5?"#756043":"#93815b";
      ctx.lineWidth=w;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
    }
    function sprout(x,y,angle,len,span){
      const width=len*(.43+.28*rnd()),height=len*span;
      const reach=Math.sin(angle),rise=Math.cos(angle);
      const roomX=(reach<0?x:448-x)-6,roomY=(rise<0?448-y:y)-6;
      const fit=Math.min(1,roomX/(Math.abs(reach)*height+.22*width),roomY/(Math.abs(rise)*height+.23*width));
      tips.push([x,y,angle,width*fit,height*fit]);
    }
    let x=224,y=448;
    for(let i=0;i<7;i++){
      const sign=i%2===variant?1:-1;
      const u=224+24*Math.sin(i*.92+variant*3),v=388-i*46-22*rnd();
      twig(x,y,u,v,9.2-.84*i);x=u;y=v;
      const w=(.6+.4*Math.sin((i+1)*.48))*(.73+.48*rnd());
      const ax=x+sign*(52+44*rnd())*w,ay=y-(8+44*rnd())*w;
      const bx=x+sign*(82+58*rnd())*w,by=ay-(22+57*rnd())*w;
      twig(x,y,ax,ay,5.9);twig(ax,ay,bx,by,4.6);
      sprout(ax,ay,sign*(1.19+1.35*rnd()),118,.82+.40*rnd());
      sprout(bx,by,sign*(.41+1.05*rnd()),107,.89+.23*rnd());
      sprout(bx,by,sign*(-.74+.91*rnd()),106,.73+.32*rnd());
      if(i%2!==variant)sprout(x,y,sign*(1.11+.83*rnd()),121,.73+.32*rnd());
      if(i%3===variant)sprout(ax,ay,sign*(.2+.22*rnd()),116,.84+.25*rnd());
    }
    sprout(x,y,.19-.47*variant,103,.89);
    for(const [u,v,a,w,h] of tips){
      ctx.save();ctx.translate(u,v);ctx.rotate(a);
      // The bottom row, left cell of the blade atlas starts at its petiole.
      ctx.drawImage(blades,0,cell,cell,cell,-w*.5,-h,w,h);
      ctx.restore();
    }
    ctx.restore();
  }
}

function sprays(T,blades){
  const canvas=document.createElement("canvas"),size=448,rand=generator(40919);
  canvas.width=size*3;canvas.height=size*2;
  const ctx=canvas.getContext("2d");
  const detail=generator(317);
  function stem(x,y,u,v,w){
    ctx.strokeStyle="#65503a";ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  function leaf(x,y,a,len,ratio,value){
    const dx=Math.cos(a)*len,dy=Math.sin(a)*len,w=ratio*(.65+.52*rand());
    const l=Math.min(252,Math.round(value*(.58+.67*rand()))),r=Math.round(l*(.84+rand()*.27)),b=Math.round(l*(.74+rand()*.36));
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x+dx*.13+dy*w,y+dy*.13-dx*w,x+dx*.64+dy*w,y+dy*.64-dx*w,x+dx,y+dy);
    ctx.quadraticCurveTo(x+dx*.47-dy*w,y+dy*.47+dx*w,x,y);
    ctx.fillStyle='rgb('+r+','+l+','+b+')';ctx.fill();
    ctx.fillStyle="rgba(43,53,39,.28)";
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+dx*.47-dy*w,y+dy*.47+dx*w,x+dx,y+dy);
    ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx*.79,y+dy*.79);
    ctx.strokeStyle="rgba(255,238,178,.37)";ctx.lineWidth=.85;ctx.stroke();
  }
  for(let tile=0;tile<3;tile++){
    const width=tile===2?1:.5;
    ctx.setTransform(width,0,0,1,(tile%2)*size*width,(tile>>1)*size);
    const mid=size*.5,lean=(rand()-.5)*90;
    let px=mid,py=size-3;
    for(let j=0;j<15;j++){
      const t=(j+rand()*.65)/15,sign=j%2?1:-1;
      const x=mid+lean*t+17*Math.sin(t*5),y=size-20-(size-88)*t;
      stem(px,py,x,y,5-4*t);px=x;py=y;
      const span=(.56+.44*rand())*(55+114*Math.sin(Math.PI*t)**.68);
      const u=x+sign*(Math.min(span,mid-58-Math.abs(x-mid))),v=Math.max(60,y-40-63*rand());
      stem(x,y,u,v,1.9);
      const value=(100+76*t)*(.76+.46*rand());
      for(let k=0;k<6;k++){
        const s=(k+.2+rand()*.72)/6,bx=x+s*(u-x),by=y+s*(v-y);
        const tx=bx+sign*(7+rand()*24),ty=Math.max(32,Math.min(size-37,by+(k%2?1:-1)*(19+rand()*39)));
        stem(bx,by,tx,ty,1);
        const n=6+Math.round(rand()*5);
        for(let i=0;i<n;i++){
          const f=(i+rand()*.4)/n,c=bx+f*(tx-bx),d=by+f*(ty-by);
          const a=Math.atan2(ty-by,tx-bx)+(i%2?1:-1)*(.45+rand()*.92);
          const len=(18+tile*6)*(.58+.6*rand());
          leaf(c,d,a,len,.334-tile*.037,value*(.71+.61*f));
        }
      }
    }
  }
  oakTips(ctx,size,blades);
  // Fine, flattened branchlets of the cypress carry two ranks of narrow,
  // tapering needles. Keep each pinna attached to a continuous rachis.
  ctx.setTransform(1,0,0,1,size,size);
  ctx.clearRect(0,0,size,size);
  ctx.save();ctx.beginPath();ctx.rect(2,2,size-4,size-4);ctx.clip();
  function frond(x,y,dx,dy,light){
    const len=Math.hypot(dx,dy),u=dx/len,v=dy/len;
    const C=.083*(detail()-.52);
    const seq=Math.ceil(len/5.9);
    let px=x,py=y;
    for(let i=1;i<=seq;i++){
      const t=i/seq,sag=C*len*t*(1-t)*4;
      const a=x+dx*t-sag*v,b=y+dy*t+sag*u;
      stem(px,py,a,b,3.-t*1.84);
      px=a;py=b;
      const l=(.71+.46*detail())*light*(.72+.34*t);
      for(const side of [-1,1]){
        const spread=side*(.33+.68*Math.sin(Math.PI*t)**.72)*(.72+.39*detail())*18;
        const span=4+detail()*7;
        ctx.beginPath();ctx.moveTo(a-u*1.63,b-v*1.63);
        ctx.quadraticCurveTo(a-v*spread*.7,b+u*spread*.7,a+u*span-v*spread,b+v*span+u*spread);
        ctx.quadraticCurveTo(a+u*3.8-v*spread*.47,b+v*3.8+u*spread*.47,a-u*1.63,b-v*1.63);
        const c=l*(.95+.13*side);
        ctx.fillStyle='rgb('+c+','+(.97*c)+','+(.82*c)+')';ctx.fill();
      }
    }
  }
  let px=size*.5,py=size-1;
  for(let j=0;j<19;j++){
    const t=(j+detail()*.66)/19,side=j%2?1:-1;
    const x=size*.5+16*Math.sin(4.2*t),y=424-354*t;
    const width=(.46+.54*Math.sin(Math.PI*(t+.03)))*(.68+.37*detail())*166;
    const reach=Math.min((y-34)*.65,30+51*detail()),tint=(119+94*t)*(.76+.49*detail());
    stem(px,py,x,y,6-4*t);px=x;py=y;
    frond(x,y,width*side,-reach,tint);
    if(j%3===1)frond(x,y,width*side*.57,-reach*1.46,tint*.87);
  }
  ctx.restore();
  // Palmate sprays have two opposite leaves at each node. The forks stop
  // clear of the atlas boundary, leaving the space between them transparent.
  for(let tile=0;tile<2;tile++){
    ctx.setTransform(1,0,0,1,2*size,tile*size);
    ctx.save();ctx.beginPath();ctx.rect(3,3,size-6,size-6);ctx.clip();
    function mapleLeaf(x,y,angle,r){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      ctx.scale(r*(.78+.21*detail()),r*(.57+.42*rand()));
      const intensity=121+122*rand(),tint=.73+.49*rand();
      const tone=v=>`rgb(${intensity*v},${intensity*v*tint},${intensity*v*.81})`;
      for(let j=-3;j<=3;j++){
        ctx.save();ctx.rotate(j*.56+(rand()-.5)*.136);
        const l=(1-.064*j*j)*(.92+.16*rand());
        ctx.scale(l*(.81+.24*detail()),Math.sqrt(l)*(.82+.18*detail()));
        const mid=.86+rand()*.22;
        for(const side of [-1,1]){
          ctx.save();ctx.scale(1,side);
          const vein=ctx.createLinearGradient(0,0,.97,.07);
          vein.addColorStop(0,tone(mid*.62));
          vein.addColorStop(.48,tone(mid+side*.16));
          vein.addColorStop(.91,tone(mid*(1.04+detail()*.21)));
          vein.addColorStop(1,"#f6d595");
          ctx.fillStyle=vein;
          ctx.beginPath();ctx.moveTo(0,-.018);
          ctx.lineTo(.27,.163);ctx.lineTo(.43,.156);
          ctx.lineTo(.415,.121);ctx.lineTo(.59,.141);
          ctx.lineTo(.553,.103);ctx.lineTo(.75,.092);
          ctx.lineTo(.716,.061);ctx.lineTo(1,0);
          ctx.closePath();ctx.fill();
          ctx.strokeStyle="rgba(246,219,155,.38)";ctx.lineWidth=.011;
          ctx.beginPath();
          for(let i=0;i<4;i++){
            const t=.17+i*.135+detail()*.04;
            ctx.moveTo(t,0);ctx.lineTo(t+.115,.156-.021*i);
          }
          ctx.stroke();ctx.restore();
        }
        ctx.strokeStyle="rgba(255,241,179,.51)";ctx.lineWidth=.016;
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(.85,0);ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    const leaves=[];
    let px=224,py=size-4;
    for(let j=0;j<4;j++){
      const x=224+(tile?1:-1)*17*Math.sin(j*1.2+.56),y=362-j*89;
      stem(px,py,x,y,6-1.36*j);px=x;py=y;
      for(const sign of [-1,1]){
        const end=x+sign*(109+44*rand())*(1-.055*j),top=y-25-rand()*44;
        const ax=(end+x)*.5,ay=(y+top)*.5+9;
        stem(x,y,ax,ay,2.73);stem(ax,ay,end,top,1.81);
        for(const [bx,by] of [[ax,ay],[end,top]]){
          for(const direction of [-1,1]){
            const a=Math.atan2(top-y,end-x)+direction*(.62+.85*rand());
            const w=13+rand()*19,X=bx+w*Math.cos(a),Y=by+w*Math.sin(a);
            stem(bx,by,X,Y,1.52);
            leaves.push([X,Y,a,33+rand()*20]);
          }
        }
      }
    }
    for(const args of leaves)mapleLeaf(...args);
    ctx.restore();
  }
  const tex=new T.CanvasTexture(canvas);
  // Filter coverage and radiance together. Transparent edges must not acquire
  // a black fringe when the visitor sees the crowns from above.
  tex.premultiplyAlpha=true;tex.anisotropy=2;
  return tex;
}

// A repeatable bark height field. Each long, irregular plate owns its
// own pigment. Dark fissures are the gap to the next plate, not a second
// unrelated colour texture. A single small tile serves the whole park.
function corkTile(T){
  const n=matchMedia("(pointer:coarse)").matches?256:512;
  const bytes=new Uint8Array(4*n*n),rnd=generator(98732);
  const columns=23,rows=5,centres=[];
  for(let i=0;i<columns*rows;i++)centres.push([.07+.86*rnd(),.08+.84*rnd(),rnd()]);
  for(let y=0,k=0;y<n;y++){
    const v=y/n,b=rows*v,iy=Math.floor(b);
    for(let x=0;x<n;x++){
      const u=x/n,a=columns*u,ix=Math.floor(a);
      let near=8,second=8,shade=0;
      for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
        const centre=centres[(j+rows)%rows*columns+(i+columns)%columns];
        const d=(a-i-centre[0])**2+(b-j-centre[1])**2;
        if(d<near){second=near;near=d;shade=centre[2];}
        else if(d<second)second=d;
      }
      const gap=Math.sqrt(second)-Math.sqrt(near);
      // Flaking edges rise above the plate and break sharply at the
      // fissure. Keep that recess in its own channel: its occlusion
      // should remain when mipmapping averages out the surface normal.
      const ramp=Math.min(1,gap*(1.68+3.2*shade));
      const edge=Math.min(1,gap*(7+6*shade));
      const lip=4*ramp*(1-ramp);
      bytes[k++]=255*(.21*ramp+.35*edge+.28*lip+.17*shade);
      bytes[k++]=255*shade;
      bytes[k++]=255*edge;
      bytes[k++]=255*rnd();
    }
  }
  const texture=new T.DataTexture(bytes,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

const shared=new WeakMap();

// One range per flush, never one object per leaf. Keep the permanent
// canopy first and append complete deciduous shoots in a repeatable
// order. Colour, water reflection and the depth pass use this same index.
function leafCalendar(g,geometry){
  if(!g.fall)return;
  const index=geometry.index.array,groups=g.fall;
  let cursor=0,next=0;
  for(const group of groups){
    const [start,stop]=group;
    index.copyWithin(cursor,next,start);
    cursor+=start-next;next=stop;
  }
  index.copyWithin(cursor,next);
  cursor+=index.length-next;
  // The source indices in g.idx remain intact while we move the copies.
  const counts=new Uint32Array(101);
  counts[0]=cursor;
  for(let i=1;i<counts.length;i++){
    for(let j=i-1;j<groups.length;j+=100){
      const [start,stop]=groups[j];
      for(let k=start;k<stop;k++)index[cursor++]=g.idx[k];
    }
    counts[i]=cursor;
  }
  geometry.userData.leafCounts=counts;
}
export function woodlandYear(root){
  const batches=root.children.map(o=>o.geometry).filter(g=>g?.userData.leafCounts);
  const cover={春季:78,夏季:100,秋季:88,冬季:9};
  let next=100,current=100,from=100,begin,started=false;
  return {
    set(season){
      const target=cover[season]??100;
      if(target===next)return;
      next=target;from=current;begin=null;
    },
    frame(now,reduced){
      const instant=!started || reduced;
      started=true;
      if(current===next)return false;
      // Use whole leaves, including every pleat and both sides of the
      // petiole. No transparent geometry or reallocations on a season swap.
      if(begin===null)begin=now;
      const t=instant?1:Math.min(1,(now-begin)/820);
      const density=Math.round(from+(next-from)*t*t*(3-2*t));
      if(density===current)return false;
      current=density;
      for(const g of batches)g.setDrawRange(0,g.userData.leafCounts[current]);
      return current===next;
    }
  };
}
function treeMaterials(T,root,materials,daylight,parkShadows){
  if(shared.has(root))return shared.get(root);
  const detail=leafBlades(T);
  const atlas=sprays(T,detail.image);
  const leaves=new T.MeshBasicMaterial({map:atlas,alphaTest:.36,vertexColors:true,side:T.DoubleSide});
  leaves.addEventListener("dispose",()=>atlas.dispose());
  const bark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const cork=corkTile(T);
  bark.addEventListener("dispose",()=>cork.dispose());
  const individual=new T.MeshBasicMaterial({map:detail,alphaTest:.28,vertexColors:true,side:T.DoubleSide});
  individual.addEventListener("dispose",()=>detail.dispose());
  materials.push(leaves,bark,individual);
  for(const mat of [leaves,bark,individual]){
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,daylight.uniforms);
      s.uniforms.pathLight=parkShadows;
      s.vertexShader=`
        uniform sampler2D pathLight;
        varying float lamp;
        uniform vec4 parkWind,gardenWeather;
        uniform vec3 gardenLeaf,gardenRay,gardenSun,gardenSky;
        uniform float gardenSunPower,gardenAmbient,gardenNight;
        attribute float bend;
        varying vec4 woodlandMist;
        ${mat===individual?"varying vec4 leafLight; varying vec3 leafPoint;":mat===leaves?"varying vec2 sprigLight;":""}
        ${forestAir}
      `+s.vertexShader.replace("void main() {",`void main() {
        vec3 toEye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
      `).replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vec2 q=position.xz+vec2(0.,19.);
        float edge=1.-smoothstep(55.,64.,max(abs(q.x),abs(q.y)));
        lamp=texture2D(pathLight,.5+q/128.).b*edge*gardenNight*exp(-.29*max(0.,position.y-.5));
        ${treeSway}
        woodlandMist=woodlandAir(length(toEye),position,gardenWeather,gardenSky,gardenNight);
      `);
      if(mat===bark){
        s.uniforms.corkMap={value:cork};
        s.vertexShader="attribute vec3 woodAxis; varying vec3 grainPoint,stemView,stemPoint; varying float wrapCount;\n"+s.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\ngrainPoint=woodAxis;stemPoint=position;wrapCount=max(1.,floor(length(woodAxis.xz)*7.1+.5));stemView=(modelViewMatrix*vec4(position,1.)).xyz;");
        s.fragmentShader=`
          varying vec3 grainPoint,stemView,stemPoint;
          varying float wrapCount;
          uniform vec4 gardenWeather;
          uniform sampler2D corkMap;
          varying float lamp;
          uniform float gardenNight;
          float seedWood(vec2 p){
            vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
            q+=dot(q,q.yzx+33.33);
            return fract((q.x+q.y)*q.z);
          }
          float grain(vec2 p,float period){
            vec2 i=floor(p),j=i+vec2(1.,0.),f=fract(p);
            if(period>0.){
              i.x=mod(i.x,period);j.x=mod(j.x,period);
            }
            f=f*f*(3.-2.*f);
            return mix(mix(seedWood(i),seedWood(j),f.x),
              mix(seedWood(i+vec2(0,1)),seedWood(j+vec2(0,1)),f.x),f.y);
          }
          float grain(vec2 p){return grain(p,0.);}
        `+s.fragmentShader.replace("#include <color_fragment>",`
          #include <color_fragment>
          vec3 p=grainPoint;
          float scale=length(fwidth(p));
          float width=length(p.xz);
          float closeUp=1.-smoothstep(.004,.036,scale);
          float fine=1.-smoothstep(.0009,.006,scale);
          float strength=smoothstep(.068,.249,width);
          // The radius at the buried end includes the root flare. A wrap
          // spans about 51 cm of mature stem, measured above that flare.
          // Unwrap the angular derivative to keep filtering continuous
          // at the back of the ring. Tapering shoots retain one full wrap.
          vec2 uv=vec2(atan(p.z,p.x)*.159154943*wrapCount,p.y*1.49);
          vec2 du=dFdx(uv),dv=dFdy(uv);
          du.x-=round(du.x);dv.x-=round(dv.x);
          // Common moisture and lichen fields cross the root / stem
          // boundary in tree coordinates, independent of either limb UV.
          vec2 field=stemPoint.xz+vec2(.54,.87)*stemPoint.y;
          vec2 flank=vec2(stemPoint.z-.83*stemPoint.x,stemPoint.y);
          float damp=grain(field*3.7);
          float crust=grain(flank*7.4+.87*damp);
          float edge=grain(field*23.6+2.91*crust);
          float scales=grain(flank*83.+1.81*edge);
          vec2 knot=vec2(p.x+.56*p.z,p.y);
          float drift=grain(knot*vec2(8.,3.));
          float bend=grain(vec2(p.z-.42*p.x,p.y)*vec2(14.,7.)+drift);
          // Displaced fissures bend around a sealed branch wound. Mature
          // cork flakes in layers, exposing warmer wood in split edges.
          float band=floor(uv.y*.67);
          vec2 eye=vec2(uv.x+.44*sin(band*27.1+wrapCount),fract(uv.y*.67)-.47);
          eye.x-=round(eye.x);
          eye.x+=eye.y*.19;
          eye.y*=1.48;
          float radial=length(eye);
          float mature=strength*smoothstep(.26,.76,drift+.14*bend);
          float throat=radial+.007*(edge+scales-1.)+.013*(crust-.5);
          float wound=1.-smoothstep(.021,.045,throat);
          float swelling=smoothstep(.03,.067,throat)*(1.-smoothstep(.072,.123,throat));
          uv-=eye*mature*(1.-smoothstep(.015,.24,radial))*vec2(.66,.34);
          uv+=vec2(.066*drift+.035*bend,.12*crust);
          uv+=vec2(.032,.081)*(edge-.5)*closeUp;
          uv+=vec2(.01,.026)*(scales-.5)*fine;
          vec2 fiber=vec2(uv.x,p.y);
          float tear=grain(fiber*vec2(117.,35.)+vec2(1.2*bend,.5*edge),117.*wrapCount);
          float splinter=grain(fiber*vec2(185.,79.)+drift*3.8+tear,185.*wrapCount);
          uv+=vec2(.006,.032)*(tear-.5)*closeUp;
          vec4 plate=textureGrad(corkMap,uv,du,dv);
          vec2 pitch=vec2(2.,2.51);
          vec4 chip=textureGrad(corkMap,uv*pitch+vec2(.19,.1),du*pitch,dv*pitch);
          vec4 pore=textureGrad(corkMap,uv*6.,du*6.,dv*6.);
          // The periderm dries into curled lips. Blend broad and narrow
          // plates without letting both crack networks dominate together.
          float corkWear=smoothstep(.28,.81,.43*plate.g+.39*bend+.24*edge);
          float cracks=(1.-plate.b)*(.6-.32*corkWear)+(1.-chip.b)*(.34+.29*corkWear);
          cracks*=.18+1.40*mix(.5,tear,closeUp);
          cracks*=mix(.61,1.,strength);
          cracks+=.49*closeUp*smoothstep(.60,.93,tear+.17*(scales-.5));
          // Open longitudinal slivers break up the hard edges. Even the
          // largest plates remain threaded with fine, uneven fibres.
          float split=grain(fiber*vec2(71.,17.)+2.08*drift+.41*tear,71.*wrapCount);
          cracks+=.38*closeUp*smoothstep(.59,.93,split+.23*(bend-.5));
          float shell=mix(plate.r,chip.r,.24+.47*corkWear);
          float flakes=(chip.g-.5)*.41+(pore.g-.5)*.35+(plate.a-.5)*.39;
          flakes+=.48*(splinter-.5)+.36*(tear-.5);
          float face=clamp(.46*plate.g+.35*chip.g+.19*bend+.27*(crust-.5),0.,1.);
          vec3 aged=diffuseColor.rgb*mix(vec3(.85,.79,.66),vec3(1.55,1.53,1.54),face);
          aged*=clamp(1.03+.38*shell-.76*cracks+.71*flakes*fine,.19,1.75);
          aged*=1.+mature*(swelling*.28-wound*.54);
          float shoot=1.-smoothstep(.012,.065,width);
          // Small horizontal lenticels are most visible on thin smooth
          // limbs. Break both the spacing and angle along the branch.
          float bud=grain(fiber*vec2(74.,276.)+vec2(drift,edge+scales*.7),74.*wrapCount);
          float lenticel=smoothstep(.79,.94,bud+.16*(edge-.5))*fine;
          aged*=1.+(.35-.22*strength)*lenticel+.13*(bud-.5)*fine;
          vec3 fresh=diffuseColor.rgb*mix(vec3(.64,.38,.33),vec3(1.26,.87,.56),bud);
          aged=mix(aged,fresh,shoot*.81);
          // Pale islands with irregular lighter margins; moss clings to
          // indentations above the splash line and covers the damp heel.
          float grit=.53*(scales-.5)+.32*(pore.g-.5)+.31*(plate.a-.5);
          float island=.54*crust+.46*edge+.39*grit*fine;
          float patina=smoothstep(.64,.765,island);
          float rim=patina*(1.-smoothstep(.74,.81,island));
          aged=mix(aged,vec3(.171,.191,.141)*(1.+grit+.36*rim),patina*.57*(1.-.8*cracks));
          float base=stemPoint.y+.21*(damp-.5)+.11*(edge-.5)+.09*(scales-.5);
          float splash=1.-smoothstep(-.11,.38,base-.12*cracks);
          float wet=clamp(splash*.67+.58*gardenWeather.y,0.,1.);
          aged*=mix(vec3(1.),vec3(.54,.49,.42),wet);
          float coat=.56*damp+.43*crust+.35*grit*fine+.39*splash+.12*cracks;
          float moss=smoothstep(.76,.91,coat);
          vec3 matting=mix(vec3(.031,.043,.014),vec3(.139,.171,.058),clamp(edge+.8*grit,0.,1.));
          aged=mix(aged,matting*(.89+.38*shell-.37*wet),moss*.85);
          aged*=1.+.48*grit*fine;
          // The deep furrows in a mature bole are still resolvable after
          // the fine cork has mipmapped away. Wrap the broad grain around
          // the axis too, so neither a seam nor a screen-space pattern can
          // travel across the trunk as the visitor turns.
          float ridges=grain(vec2(uv.x*8.,uv.y*1.67)+.54*bend,8.*wrapCount);
          float channel=smoothstep(.47,.78,ridges+.21*(plate.g-.5)+.16*(crust-.5));
          float ridgeWeight=strength*(1.-smoothstep(.034,.165,scale));
          float furrow=ridgeWeight*(.56*(damp-.5)+.64*(ridges-.37)-.84*channel);
          aged*=max(.3,1.+furrow);
          diffuseColor.rgb=mix(diffuseColor.rgb,aged,.26+.74*max(closeUp,.81*ridgeWeight));
        `).replace("#include <normal_fragment_maps>",`
          #include <normal_fragment_maps>
          // Relief in metres. Limit the slope near silhouettes, where
          // derivatives of a sub-pixel fissure otherwise invert a normal.
          float relief=closeUp*(.0014+.0032*strength)*(shell-.61*cracks+
            .47*flakes*fine+.14*moss+.04*patina);
          relief+=closeUp*mature*(swelling*.004-wound*.003);
          relief+=.00023*lenticel+.010*furrow;
          relief=relief*(1.-shoot*.94)+.00036*closeUp*(bud-.5);
          vec3 dx=dFdx(stemView),dy=dFdy(stemView);
          vec3 sx=cross(dy,normal),sy=cross(normal,dx);
          float det=dot(dx,sx);
          vec3 gradient=dFdx(relief)*sx+dFdy(relief)*sy;
          gradient*=sign(det)/max(1.e-10,abs(det));
          normal=normalize(normal-gradient*inversesqrt(1.+.58*dot(gradient,gradient)));
        `).replace("#include <opaque_fragment>",`
          outgoingLight+=diffuseColor.rgb*vec3(.183,.186,.183)*(1.-gardenNight);
          outgoingLight+=vec3(.007,.010,.015)*gardenNight;
          outgoingLight+=diffuseColor.rgb*vec3(1.,.65,.37)*lamp*1.84;
          #include <opaque_fragment>
        `);
      }else{
        s.vertexShader=s.vertexShader.replace("#include <color_vertex>",`
          #include <color_vertex>
          vec3 hue=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
          float sap=.5+.25*sin(position.z*2.3+position.y*3.7)+.25*cos(position.x*5.7-position.y*3.3);
          vec3 pigment=mix(color,hue*dot(color,vec3(.21,.72,.07)),.11);
          pigment*=mix(vec3(.86,.97,1.04),vec3(1.26,1.13,.86),sap);
          if(uv.x>.667){
            // The spring flush ripens into a bronze or green canopy. Only
            // in autumn does the yellow-red pigment dominate the whole tree.
            float autumn=smoothstep(.04,.23,gardenLeaf.r-gardenLeaf.g);
            float luma=dot(color,vec3(.24,.69,.07));
            // In the red cultivar, older shaded leaves retain chlorophyll
            // and the exposed tips keep a burgundy flush. Low winter sun
            // passes through only the last few desiccated leaves.
            float blush=smoothstep(1.14,2.1,color.r/max(.002,color.g));
            float spring=smoothstep(.36,.54,gardenLeaf.g);
            float late=smoothstep(.218,.241,gardenLeaf.b);
            float tip=smoothstep(.26,.83,.63*sap+.37*normal.y);
            vec3 green=mix(vec3(.49,1.16,.29),vec3(.98,1.39,.39),spring);
            vec3 bronze=mix(vec3(1.76,.31,.39),vec3(2.82,.48,.34),spring);
            vec3 mature=mix(green,bronze,blush*(.49+.49*tip+.02*spring));
            vec3 copper=mix(vec3(2.15,.82,.14),vec3(3.09,.22,.11),.37*blush+.63*tip);
            vec3 phenology=mix(mature,copper,autumn);
            phenology=mix(phenology,vec3(1.41,.614,.306),late);
            pigment=mix(pigment,luma*phenology,.89);
          }
          ${mat===leaves?`
          // The pond's deciduous conifers flush pale green in spring and
          // turn copper in autumn. Other conifers share this cutout.
          if(position.x>28. && position.x<52. && position.z> -11. && position.z<2.
            && uv.x>.33333 && uv.x<.66667 && uv.y<.5){
            float pale=smoothstep(.36,.55,gardenLeaf.g);
            float bronze=smoothstep(.035,.205,gardenLeaf.r-gardenLeaf.g);
            float russet=smoothstep(.162,.215,gardenLeaf.b);
            float hueShift=smoothstep(.12,.76,color.g/max(.001,color.r));
            vec3 summer=mix(vec3(.54,1.02,.41),vec3(.86,1.17,.35),hueShift);
            vec3 newLeaf=mix(summer,vec3(.94,1.35,.42),pale);
            vec3 flush=newLeaf*dot(color,vec3(.31,.72,.1));
            vec3 amber=mix(pigment,pigment*vec3(.67,.81,.96),russet);
            pigment=mix(flush,amber,max(bronze,russet));
          }
          `:""}
          vec3 eye=normalize(toEye);
          float ndl=dot(normal,gardenRay);
          float light=clamp(.25+.92*ndl,0.,1.);
          float top=.57+.43*normal.y;
          // Each cluster screens its neighbours. The two scales represent
          // shadows thrown by a branch and by the tips of finer sprays.
          vec3 shadePoint=position-gardenRay*position.y;
          float mass=.5+.25*sin(dot(shadePoint,vec3(2.6,.8,3.4)))+.25*cos(dot(shadePoint,vec3(5.1,-.65,-3.2)));
          float lace=.5+.25*sin(dot(shadePoint,vec3(10.3,5.1,7.1)))+.25*cos(dot(shadePoint,vec3(-6.7,6.1,12.3)));
          float sky=smoothstep(.08,.94,.36*mass+.27*lace+.37*top);
          float through=pow(max(0.,dot(-eye,gardenRay)),4.);
          float rim=pow(1.-min(1.,abs(dot(normal,eye))),3.);
          vec3 ambient=mix(vec3(.82,.9,1.),gardenSky,.37)*(.79+.38*top)*gardenAmbient;
          vec3 sun=gardenSun*gardenSunPower*(.15+.86*light);
          // Broad lower boughs screen the sky. Underneath them the green
          // component of leaf transmission is more visible than blue.
          ambient+=gardenAmbient*vec3(.16,.20,.15)*(.61+.39*sky);
          sun+=vec3(1.12,.97,.43)*gardenSunPower*max(0.,-ndl)*.57;
          // Light transmitted through thin leaves is warmer than light
          // reflected from their waxy surface. Keep the interior cool.
          sun+=vec3(1.47,1.16,.49)*gardenSunPower*through*(.42+1.08*top);
          sun*=.11+1.38*smoothstep(.09,.91,sky);
          ambient*=mix(vec3(.62,.72,.84),vec3(1.04,1.05,1.04),sky);
          pigment=mix(pigment,vec3(.7,.77,.83),gardenWeather.z*top*.66);
          // Drenched crowns absorb more diffuse light. Exposed leaves
          // still mirror the overcast sky even when the sun is hidden.
          float film=gardenWeather.y*sky*top;
          float skyReflection=max(0.,reflect(-eye,normal).y);
          vColor.rgb=pigment*(ambient+sun)*(.91-.41*gardenNight)*(1.-.24*film);
          vColor.rgb+=ambient*film*skyReflection*skyReflection*(.023+.116*rim);
          vColor.rgb+=vec3(.061,.066,.053)*rim*light*gardenSunPower*(.31+.7*gardenWeather.y);
          vColor.rgb+=gardenNight*vec3(.024,.043,.059)*(.55+.68*top)*(.67+.55*light);
          vColor.rgb+=pigment*vec3(1.,.72,.46)*lamp*(1.17-.57*normal.y);
          ${mat===individual?`
            // Back-lit tissue glows most when the thin lamina faces the
            // sun. A cool sky reflection takes over at a grazing angle.
            float facing=dot(normal,eye);
            float lit=abs(ndl);
            float opposite=smoothstep(-.1,.26,-ndl*facing);
            float exposure=gardenSunPower*(.26+.74*sky);
            vec3 filterLight=vec3(1.31,1.15,.49)*pigment;
            float veinLight=.25+.75*sky;
            float bronze=smoothstep(1.08,2.,color.r/max(.003,color.g));
            vec3 outer=vec3(1.08,1.01,.76);
            vec3 core=mix(vec3(.52,.81,1.03),vec3(.93,.44,.58),bronze);
            vColor.rgb*=mix(core,outer,veinLight);
            vColor.rgb+=pigment*gardenAmbient*vec3(.56,.64,.79)*(.14+.21*top);
            vColor.rgb+=filterLight*opposite*lit*exposure*(.68+through*.87);
            leafLight=vec4(opposite*lit,exposure,bronze,rim);
            leafPoint=position;
            vec3 halfRay=normalize(eye+gardenRay+vec3(.0001));
            float spec=pow(clamp(abs(dot(halfRay,normal)),0.,1.),22.);
            vColor.rgb+=gardenSun*exposure*(.073+.25*gardenWeather.y)*spec*lit;
            vColor.rgb+=gardenAmbient*vec3(.035,.048,.073)*(.13+rim)*(.34+sky);
          `:`
            float across=smoothstep(-.14,.31,-ndl*dot(normal,eye));
            sprigLight=vec2((.12+.88*sky)*gardenSunPower*(.18+.82*across+.57*through),sky);
          `}
          // Shaded leaves return more of the blue sky than the warm
          // upper surface. Keep the effect subtle on sunlit tips.
          float bounce=dot(vColor.rgb,vec3(.21,.72,.07));
          vColor.rgb=mix(vColor.rgb,bounce*vec3(.83,.96,1.14),.19-.13*sky);
        `);
        if(mat===individual)s.fragmentShader=`
          varying vec4 leafLight;
          varying vec3 leafPoint;
          uniform vec3 gardenRay;
        `+s.fragmentShader.replace("#include <map_fragment>",`
          vec4 blade=texture2D(map,vMapUv);
          vec3 tissue=blade.rgb/max(.01,blade.a);
          // The pale chlorophyll between the secondaries and waxy edges
          // respond separately from the darker interior of each blade.
          vec2 local=fract(vMapUv*vec2(3.,2.));
          float dry=abs(local.x-.5)*1.18+local.y*.43;
          float detail=1.-smoothstep(.009,.055,length(fwidth(local)));
          float margin=smoothstep(.23,.53,abs(local.x-.5)+.10*local.y);
          tissue*=mix(vec3(.89,1.,1.03),vec3(1.35,1.15,.91),smoothstep(.24,.97,dry));
          // Use a tangent derivative in metres. Multiplying a screen
          // gradient by a fixed direction would keep the highlights
          // pointing at the screen corner as the visitor turns around.
          vec3 dx=dFdx(leafPoint),dy=dFdy(leafPoint);
          vec3 plane=cross(dx,dy);
          float vein=tissue.g-.46*tissue.b;
          vec3 ridges=dFdx(vein)*cross(dy,plane)+dFdy(vein)*cross(plane,dx);
          float slope=dot(ridges,gardenRay)/max(1.e-21,dot(plane,plane));
          float lit=leafLight.y*detail;
          float relief=clamp(.0012*slope,-.24,.24);
          float thin=smoothstep(.45,.86,tissue.g);
          vec3 transmitted=mix(vec3(1.31,1.12,.53),vec3(1.26,1.39,.57),leafLight.z);
          tissue*=mix(vec3(.86,.95,1.03),transmitted,.43*thin+.2*leafLight.x);
          tissue*=(.99+.21*margin)*(1.+detail*.35*(tissue.g-.66)+lit*relief);
          tissue+=vec3(.11,.12,.04)*detail*smoothstep(.21,.45,vein);
          tissue+=vec3(.09,.074,.02)*leafLight.w*lit;
          diffuseColor*=vec4(tissue*1.07,blade.a);
        `);
        if(mat===leaves)s.fragmentShader="varying vec2 sprigLight;\n"+s.fragmentShader.replace("#include <map_fragment>",`
          vec4 twig=texture2D(map,vMapUv);
          // When grazing a spray, thin out its edge before the mip level
          // averages neighbouring twigs into a single sharp streak.
          vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
          float face=abs(dx.x*dy.y-dx.y*dy.x)/max(.00000001,dot(dx,dx)+dot(dy,dy));
          float openness=smoothstep(.069,.28,face);
          // More porous broadleaves have brighter sun-facing blades.
          // Attenuate the clustered interior without crushing dark veins.
          bool broad=vMapUv.x<.33333 || (vMapUv.x<.66667 && vMapUv.y>.5);
          vec3 tint=twig.rgb/max(.01,twig.a);
          // Warm luminous leaf faces, with cooler recesses inside the cluster.
          float wax=smoothstep(.28,.81,tint.g);
          // The plate already contains leaf-on-leaf occlusion. Retain the
          // blue skylight in deep folds instead of multiplying it out twice.
          tint=mix(tint,tint*vec3(.72,.8,.9)+vec3(.19,.21,.21),.8*(1.-wax));
          tint*=mix(vec3(.91,1.,1.12),vec3(1.28,1.19,.98),wax);
          if(broad)tint*=mix(vec3(.72,.83,.88),vec3(.99,1.05,1.12),wax);
          // Shadowed, overlapping plates scatter less than the thin
          // edges of a backlit leaf, even within a single distant spray.
          float transmittance=(.75*wax+.25*(1.-twig.a))*sprigLight.x;
          tint*=mix(vec3(.76,.84,.98),vec3(.98,1.,.96),sprigLight.y)
            +vec3(.67,.45,.16)*transmittance;
          diffuseColor*=vec4(tint,twig.a*(.32+.68*openness));
        `);
      }
      weatherOverTerrain(s,daylight.uniforms.gardenWeather);
      s.fragmentShader="varying vec4 woodlandMist;\n"+s.fragmentShader.replace("#include <opaque_fragment>",`
        outgoingLight=mix(outgoingLight,woodlandMist.rgb,woodlandMist.a);
        #include <opaque_fragment>
      `);
    };
    mat.customProgramCacheKey=()=>mat===leaves?"grove-foliage":mat===individual?"grove-blades":"grove-bark";
  }
  const kit={bark,leaves,individual};shared.set(root,kit);
  return kit;
}

// The sky visible from a bud depends on the leaves actually above it.
// Deposit the projected area of the cutouts in the tree's local volume
// once. Diffusing the downward flux broadens the penumbra below each tier.
// Store the result in the existing vertex pigments and release the grid.
function* screenCrown({frame,crown,blades},compact,checkpoint){
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(const g of [crown,blades]){
    const p=g.p;
    for(let i=0;i<p.length;i+=3){
      x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);
      y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1]);
      z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2]);
    }
  }
  if(!Number.isFinite(x0))return;
  const scale=compact?4:6;
  const nx=5+Math.ceil((x1-x0)*scale),ny=5+Math.ceil((y1-y0)*scale),nz=5+Math.ceil((z1-z0)*scale);
  const stride=nx*nz,volume=new Float32Array(stride*ny);
  for(const g of [crown,blades]){
    const p=g.p,ids=g.idx;
    const weight=(g===crown?.52:.49)*scale*scale*.5;
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3;
      const x=2+Math.round(((p[a]+p[b]+p[c])/3-x0)*scale);
      const y=2+Math.round(((p[a+1]+p[b+1]+p[c+1])/3-y0)*scale);
      const z=2+Math.round(((p[a+2]+p[b+2]+p[c+2])/3-z0)*scale);
      const area=(p[b]-p[a])*(p[c+2]-p[a+2])-(p[b+2]-p[a+2])*(p[c]-p[a]);
      // The upper middle cell is an open tip. Use its smaller leaf
      // area for the skylight screen and leave other species unchanged.
      const uv=ids[i]*2,u=g.uv[uv];
      const tip=g===crown && u>1/3 && u<2/3 && g.uv[uv+1]>.5;
      volume[x+y*stride+z*nx]+=weight*Math.abs(area)*(tip?.74:1);
    }
    yield* checkpoint();
  }
  for(let j=ny-2;j>=0;j--)for(let k=1;k<nz-1;k++)for(let i=1;i<nx-1;i++){
    const p=j*stride+k*nx+i,h=p+stride;
    const scattered=.25*(volume[h-1]+volume[h+1]+volume[h-nx]+volume[h+nx]);
    volume[p]=Math.min(1.2,volume[p])+.28*volume[h]+.61*scattered;
  }
  for(const g of [frame,crown,blades]){
    yield* checkpoint();
    const p=g.p,rgb=g.rgb;
    for(let i=0;i<p.length;i+=3){
      const x=2+(p[i]-x0)*scale,y=2.84+(p[i+1]-y0)*scale,z=2+(p[i+2]-z0)*scale;
      if(y<0||y>=ny-1||x<0||z<0||x>=nx-1||z>=nz-1)continue;
      const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
      const dx=x-a,dy=y-b,dz=z-c,k=a+b*stride+c*nx;
      let density=0;
      for(let j=0;j<2;j++){
        const s=k+stride*j;
        density+=(j?dy:1-dy)*((1-dz)*((1-dx)*volume[s]+dx*volume[s+1])+
          dz*((1-dx)*volume[s+nx]+dx*volume[s+nx+1]));
      }
      // Diffuse skylight cools exposed undersides in the shadow of the
      // crown. Direct sunlight is sampled separately by the moving sun.
      const sky=1/(1+1.8*density);
      const tint=g===frame?.78+.22*sky:.52+.76*sky;
      if(g===crown){
        // The broad lobe at the top of each cluster leans toward the
        // canopy opening, reducing the radial look of an ellipsoid.
        const centre=Math.round(x)+stride*b+Math.round(z)*nx;
        const vx=volume[centre-1]-volume[centre+1];
        const vz=volume[centre-nx]-volume[centre+nx];
        const weight=.55/(.6+Math.abs(vx)+Math.abs(vz));
        const X=g.n[i]+vx*weight,Y=g.n[i+1],Z=g.n[i+2]+vz*weight;
        const norm=1/Math.sqrt(X*X+Y*Y+Z*Z);
        g.n[i]=X*norm;g.n[i+1]=Y*norm;g.n[i+2]=Z*norm;
      }
      rgb[i]*=tint*(.86+.16*sky);
      rgb[i+1]*=tint;
      rgb[i+2]*=tint*(1.17-.24*sky);
    }
  }
}

// Build continuous tapered stems, anchored twigs and rolled sprays in local
// metres. A tree's crown and all its limbs agree on each joint's wind weight.
export function treeBuilder(T,root,materials,daylight,parkShadows,forecourt=false,{splitSpecimens=false}={}){
  const V=T.Vector3,up=new V(0,1,0),east=new V(1,0,0),tau=2*Math.PI,rand=generator(forecourt?329:5021);
  const grain=generator(9371);
  const {bark,leaves,individual}=treeMaterials(T,root,materials,daylight,parkShadows);
  const bank=()=>({p:[],n:[],uv:[],rgb:[],bend:[],idx:[]});
  const sections=new Map();
  // Cull the five smaller, widely separated crowns independently.
  // A view from below one maple need not rasterise the opposite garden.
  let specimenId=0;
  function section(x,z){
    const key=forecourt?specimenId:(x<0?0:1)+(z< -18?2:0);
    if(!sections.has(key))sections.set(key,{frame:bank(),crown:bank(),blades:bank()});
    return sections.get(key);
  }
  // These vectors are only used while emitting one vertex. The geometry
  // stores their components, never the scratch objects. Avoid allocating a
  // pair of temporary Vector3s for every pleat of every leaf.
  const scratchPoint=new V(),scratchNormal=new V();
  function vertex(g,p,colour,tone,bend){
    g.p.push(p.x,p.y,p.z);
    g.rgb.push(colour.r*tone,colour.g*tone,colour.b*tone);
    g.bend.push(bend);
  }
  function limb(g,joints,sides,wood,textureRandom=grain){
    const phase=textureRandom()*tau;
    // An emerging side branch has a flared collar and a short concave
    // transition into the parent. Seat the neck inside the trunk, easing
    // the abrupt straight cut at oblique junctions.
    const [base,r,weight]=joints[0];
    const [to,r2,w2]=joints[1];
    const join=forecourt && r>.007 && r<.19 && weight<.61 && to.y>base.y-.035 &&
      to.distanceToSquared(base)>r*r*3.5;
    if(join){
      const length=base.distanceTo(to);
      const opening=Math.min(.57,1.69*r/length);
      const collar=base.clone().lerp(to,opening);
      collar.y+=.092*r;
      const next=base.clone().lerp(to,opening*1.47);
      next.y+=.055*r;
      joints=[[base,.89*r,weight],[collar,(r+(r2-r)*opening)*1.31,weight+(w2-weight)*opening],
        [next,(r+(r2-r)*opening*1.47)*1.03,weight+(w2-weight)*opening*1.47],...joints.slice(1)];
    }
    // Round the exposed elbows without moving their branch sockets. The
    // extra rings consume only the bark seed, never the planting seed.
    if(forecourt && sides>=8 && r>.035 && joints.length>2 && textureRandom===grain){
      const path=new T.CatmullRomCurve3(joints.map(j=>j[0]));
      const dense=[joints[0]];
      for(let i=1;i<joints.length;i++){
        const [point,radius,wind]=joints[i], [prev,pr,pw]=joints[i-1];
        if((!join || i>2) && point.distanceToSquared(prev)>.034){
          const mid=path.getPoint((i-.5)/(joints.length-1));
          // The long central leader also carries several smaller limbs.
          // Limit curvature there to keep the narrowest junction seated.
          const line=point.clone().lerp(prev,.5);
          mid.sub(line).clampLength(0,.29*pr).add(line);
          dense.push([mid,(pr+radius)*.503,(wind+pw)*.5]);
        }
        dense.push(joints[i]);
      }
      joints=dense;
    }
    let left,distance=0;
    for(let i=0;i<joints.length;i++){
      const [point,radius,flex]=joints[i],first=g.bend.length;
      if(i)distance+=point.distanceTo(joints[i-1][0]);
      const axis=joints[Math.min(joints.length-1,i+1)][0].clone().sub(joints[Math.max(0,i-1)][0]).normalize();
      if(!left)left=axis.clone().cross(Math.abs(axis.y)>.9?east:up).normalize();
      else left.addScaledVector(axis,-left.dot(axis)).normalize();
      const across=left.clone().cross(axis);
      // Unequal columns run from the root buttresses up to the fork.
      // They weaken with height rather than rotating at each subdivision.
      const buttress=forecourt && sides>=13 ?
        (1-T.MathUtils.smoothstep(distance/radius,1.3,12)) : 0;
      for(let k=0;k<sides;k++){
        const column=forecourt&&sides>=8?distance*2:i;
        const a=tau*k/sides,groove=Math.sin(5*a+phase+.36*column)+.36*Math.sin(9*a-phase);
        const ridge=buttress*(.68*Math.cos(3*a+phase)+.49*Math.sin(4*a-phase+.24*column));
        const r=radius*(1+.075*groove+.18*ridge);
        const p=scratchPoint.copy(point).addScaledVector(left,r*Math.cos(a)).addScaledVector(across,r*Math.sin(a));
        const seam=join && i<3;
        const value=seam?(i===0?.61:i===1?.81:1):1;
        const variation=seam&&i>0?.5+.5*Math.sin(a*8.23+phase):textureRandom();
        vertex(g,p,wood,value*(.78+groove*.113+.17*variation+.19*ridge),flex);
        // Local cylindrical coordinates remain continuous over the seam
        // and keep bark furrows aligned with leaning, tapered limbs.
        const ring=joints[0][1];
        g.uv.push(ring*Math.cos(a+phase),distance+phase,ring*Math.sin(a+phase));
        if(i){
          const x=first+k,y=first+(k+1)%sides;
          g.idx.push(x-sides,x,y-sides,y-sides,x,y);
        }
      }
    }
  }
  // Round over the changes of direction below the first sprays. Keep
  // every junction on the original centre line so attached boughs remain
  // seated on the bark, and interpolate the local wind weight with it.
  function bole(g,joints,sides,wood,straightTip=false){
    const n=joints.length-(straightTip?1:0);
    const axis=new T.CatmullRomCurve3(joints.slice(0,n).map(j=>j[0]));
    const rings=[];
    for(let i=0;i<joints.length;i++){
      const [p,r,b]=joints[i];
      if(i&&i<n){
        const [,prev,flex]=joints[i-1];
        const mid=axis.getPoint((i-.5)/(n-1));
        const swelling=.5+.033*Math.sin(i*3.8+p.z*6+p.x);
        rings.push([mid,(prev+r)*swelling,(flex+b)*.5]);
      }
      rings.push([p,r,b]);
    }
    limb(g,rings,sides,wood);
    return rings;
  }
  function limbPoint(rings,t){
    const i=Math.min(rings.length-2,Math.floor(t));
    return rings[i][0].clone().lerp(rings[i+1][0],t-i);
  }
  const flushBud=generator(548121);
  const entryTrees=forecourt && !splitSpecimens;
  function spray(g,base,tip,width,roll,tile,coat,tone,center,flex,fine=false,random=rand,deciduous=tile>3){
    // The overhead approach exposes both faces of the large forecourt
    // fans. Put the leaves on shorter diverging shoots. Their shoulder
    // joins the primary stem at the same point and wind weight in both
    // the visible and the depth pass.
    if(entryTrees && tile<3 && tip.distanceToSquared(base)>(compact?.38:.235)){
      // Keep the established planting stream independent of these forks.
      for(let i=0;i<(fine?11:8);i++)random();
      const lead=tip.clone().sub(base),length=lead.length();
      const wing=lead.clone().cross(up).normalize().applyAxisAngle(lead.clone().normalize(),roll*.79);
      const neck=.30+.13*flushBud(),node=base.clone().lerp(tip,neck);
      node.y+=length*(.012+.054*flushBud());
      const bend=flex+(1-flex)*neck,span=Math.min(length,width);
      const first=flushBud()<.5?-1:1;
      for(const i of [first,-first]){
        const start=i===first?base:node;
        const lateral=start.clone().addScaledVector(wing,i*span*(.27+.19*flushBud()))
          .addScaledVector(lead,.20+.36*flushBud());
        lateral.y+=length*((i===first?.14:-.13)+.48*(flushBud()-.5));
        flush(g,start,lateral,span*(.52+.24*flushBud()),roll+i*(.51+flushBud()),
          (tile+(i<0?2:1))%3,coat,tone*(i===first?.97:.86),center,i===first?flex:bend,false,flushBud);
      }
      flush(g,base,node,span*.44,roll-.32,tile,coat,.78*tone,center,flex,false,flushBud,false,bend);
      flush(g,node,tip,span*.76,roll+.19,tile,coat,tone,center,bend,false,flushBud);
      return;
    }
    flush(g,base,tip,width,roll,tile,coat,tone,center,flex,fine,random,deciduous);
  }
  function flush(g,base,tip,width,roll,tile,coat,tone,center,flex,fine,random,deciduous=false,tipFlex=1){
    const start=g.idx.length;
    // Short shoots near the trunk carry smaller leaf pairs. Keep the width
    // proportional so the leaflet pattern never smears sideways.
    const length=tip.distanceTo(base);
    width=Math.min(width,length*(tile<3?1.07:1.22));
    // Thin alternate growth tips independently of the planting stream.
    // The stem stays attached and both wind and depth see the same fan.
    const curl=Math.sin(base.x*34.06+tip.y*17.82+tip.z*9.36);
    if(tile<=3)width*=tile===3?.86+.13*curl:.79+.2*curl;
    const axis=tip.clone().sub(base).normalize();
    const side=axis.clone().cross(up).normalize().applyAxisAngle(axis,roll);
    const arch=axis.clone().cross(side).multiplyScalar(width*(tile>3?.09+random()*.083:.11+random()*.18));
    const flip=random()<.5;
    // The shorter forks use one of two tip cuts. Keep the base at
    // the stem centre and a gutter between the half-width cells.
    const bud=entryTrees && tile<3 && length<.74;
    const left=tile>3?2:tile%2,bottom=bud?1:1-(tile>3?tile-4:tile>>1);
    const u=bud?1.25+(curl<0?0:.5):tile<2?.25+tile*.5:left+.5;
    const extent=(flip?-1:1)*(bud || tile<2?.243:.498);
    const rows=tile>3?3:fine?2:1;
    // Bend each shoot asymmetrically without changing the pivot at the
    // bud. Keep the distant crown on the same four triangles.
    const twist=tile>3?Math.sin(base.x*31+tip.z*21)*.28:curl*.34;
    for(let row=0;row<=rows;row++)for(let i=-1;i<=1;i++){
      const f=row/rows,mid=row>0 && row<rows;
      const p=scratchPoint.copy(base).lerp(tip,f).addScaledVector(side,width*i*(mid?.56:.45));
      if(i)p.addScaledVector(arch,(.44+f*.75)*(1.+.36*curl*i));
      if(tipFlex===1)p.addScaledVector(side,curl*width*f*f*.083);
      if(mid)p.y+=width*(tile>3?.045:.085);
      if(tile<=3 && tipFlex===1)p.y+=width*(twist*i*f-f*f*(tile===3?.24:.13));
      if(tile>3){
        p.y-=width*f*f*(.18+twist*.5);
        p.y+=i*width*twist*f;
      }
      if(entryTrees && tile<3 && i){
        // Older leaves spread horizontally in the middle of each flush.
        // The exposed tip folds back on itself towards the midrib.
        p.addScaledVector(axis,width*(.16-.31*f+.09*curl*i));
        p.addScaledVector(arch,-.56*(1.-f)+.43*i*curl);
        p.y+=width*(.21*curl*i-.08);
      }
      const normal=scratchNormal.copy(p).sub(center).multiplyScalar(.5);
      normal.addScaledVector(axis,.28).addScaledVector(side,i*.53);
      normal.y+=.37+(mid?.31:0)+twist*i;normal.normalize();
      const brightness=(.51+.65*f)*(.88+random()*.22)*(tile<=3?1.+curl*.16:1.);
      vertex(g,p,coat,tone*brightness,flex+(tipFlex-flex)*f);
      g.n.push(normal.x,normal.y,normal.z);
      g.uv.push((u+i*extent)/3,(bottom+.003+f*.994)*.5);
      if(i>-1 && row){
        const n=g.bend.length-1;
        g.idx.push(n-4,n-1,n-3,n-3,n-1,n);
      }
    }
    if(deciduous)(g.fall??=[]).push([start,g.idx.length]);
  }
  // A shoot on the exposed outer edge carries real leaves. Each pair
  // shares an insertion point with a tapered twig and bends across its own
  // midrib. Maples carry opposing palmate blades, willows alternate.
  const growth=generator(361415),underwood=generator(298751);
  const compact=matchMedia("(pointer:coarse)").matches;
  // Each of the seven main veins of a maple carries a pleat. Sample
  // the painted lobes radially, keeping both sides of the petiole fixed
  // at the node. Mobile omits folds between the leading veins.
  function palmFan(spacing){
    const ring=[],faces=[];
    const ribs=compact?[-3,-2,-1,0,1,2,3]:[-3,-2,-1,-.5,0,.5,1,2,3];
    for(const i of ribs){
      const a=i*spacing,x=Math.sin(a),y=Math.cos(a);
      const d=Math.min(.494/Math.max(.001,Math.abs(x)),y>0?.654/y:1);
      ring.push([x*d,.343+y*d,Number.isInteger(i)?1:-1]);
    }
    const fan=[[0,.343,0],[-.023,0,0],...ring,[.023,0,0]];
    // A raised joint on each of the three leading ribs supports the
    // hanging tips. Split only the triangles touching these veins.
    const edge=fan.length,hinges=[];
    if(!compact)for(const i of [4,6,8]){
      const [x,y]=fan[i];
      hinges[i]=fan.length;
      fan.push([x*.55,.343+(y-.343)*.55,.57]);
    }
    for(let i=1;i<edge;i++){
      const j=i===edge-1?1:i+1;
      if(hinges[i])faces.push(0,j,hinges[i],hinges[i],j,i);
      else if(hinges[j])faces.push(0,hinges[j],i,hinges[j],j,i);
      else faces.push(0,j,i);
    }
    return {fan,faces};
  }
  const palms=[palmFan(.526),palmFan(.552)];
  function youngShoot(frame,origin,end,flex,coat,wood,tone,kind,random=growth,midpoint=null){
    const g=section(origin.x,origin.z).blades;
    const maple=kind==="maple",willow=kind==="willow";
    const axis=end.clone().sub(origin);
    const len=axis.length();
    if(len<.012)return flex;
    const bearing=Math.atan2(axis.z,axis.x);
    // A whip grows away from the parent at the shoulder and hangs
    // almost vertically at the tip. Its taper and flexibility change
    // continuously, with leaves on the very same joints as the wood.
    const tipFlex=flex+(1-flex)*(willow?.86:kind==="oak"?Math.min(.46,len*1.2):.69);
    const joints=[[origin,.0044,flex]];
    const segments=willow?4:2;
    const lift=len*(.055+.073*random());
    for(let i=1;i<=segments;i++){
      const t=i/segments;
      const node=origin.clone().lerp(end,willow?t*(2-t):t);
      node.y=origin.y+(end.y-origin.y)*t+4*lift*t*(1-t);
      node.x-=Math.sin(bearing)*lift*.34*t*(1-t);
      node.z+=Math.cos(bearing)*lift*.34*t*(1-t);
      joints.push([node,.0044-.0034*t,flex+(tipFlex-flex)*t]);
    }
    limb(frame,joints,3,wood,kind==="oak"?random:grain);
    if(midpoint)midpoint.copy(joints[segments/2][0]);
    const count=maple?(compact?4:8):willow?
      (random===underwood?(compact?5:9):compact?8:15):compact?5:7;
    for(let l=0;l<count;l++){
      const sign=l%2?1:-1;
      const t=maple?(.39+.61*Math.floor(l*.5)/Math.floor((count-1)*.5)):(l+.7)/count;
      const p=limbPoint(joints,t*segments);
      const baseFlex=flex+(tipFlex-flex)*t;
      const a=bearing+(willow?l*2.4:sign*(1.37-.55*t))+.51*(random()-.5);
      const dir=horizontal(a);
      dir.y=willow?-.57-1.04*random()-.61*t:random()*.86-.31+.18*axis.y/len;
      dir.normalize();
      const fold=horizontal(a+Math.PI*.5).applyAxisAngle(dir,(random()-.5)*1.73);
      const n=fold.clone().cross(dir).normalize();
      const cedar=kind==="cedar";
      const size=(maple?.091:willow?.164:cedar?.126:.11)*(.67+.54*random());
      const tint=tone*(.74+.52*random()+t*.27);
      const variant=random(),skew=variant-.5;
      const w=maple?.45+.065*skew:willow?.068+.017*variant:cedar?.193:.18+.071*variant;
      const tile=maple?(variant>.5?2:5):willow?3:cedar?1:variant<.55?0:4;
      // Distinguish the cooler older leaves from the yellow-green
      // translucent tips even on a single twig, independently of the sun.
      const leaf=coat.clone();
      if(entryTrees){
        // The two-sided tissue shader supplies transmission. Limit
        // albedo on the youngest leaves, which already face the sun.
        leaf.multiplyScalar(.51+.23*variant);
        leaf.r*=.76+.15*t;
        leaf.b*=1.31;
      }
      if(maple&&coat.r>coat.g){
        const tip=variant*.56+t*.44;
        leaf.lerp(new T.Color(tip>.67?0xd96123:0x6f1c27),.49);
      }
      const flush=variant*.63+.37*t;
      leaf.r*=.86+.38*flush;leaf.g*=.91+.17*flush;
      leaf.b*=1.48-.77*flush;
      if(maple&&coat.r<=coat.g){
        // Leave headroom in the sunlit lime-green leaves, especially
        // when looking up through them against a bright sky.
        leaf.multiplyScalar(.56+.29*flush);
        leaf.r*=.56+.36*variant;
        leaf.b*=.88;
      }
      const start=g.bend.length;
      // Offset the roll of opposite blades and the sag of the leading
      // edge without consuming any of the woody branch generator's seed.
      const phase=variant*59.11+3.19*l;
      const bias=Math.sin(phase),curl=Math.cos(phase*1.77);
      if(maple){
        const {fan,faces}=palms[tile===2?0:1];
        const depth=.026+.038*bias;
        const twist=.43*curl;
        const foldWidth=2*w*(1+.118*Math.sin(phase*5));
        for(let j=0;j<fan.length;j++){
          const [x,u,crest]=fan[j];
          const along=Math.max(0,u-.343),rise=along/.657;
          const tip=Math.sin(phase*2.3+5.41*x);
          const side=Math.abs(x);
          const rib=crest*(.018+.009*bias);
          const angle=twist*rise+.13*tip;
          const lift=depth*Math.min(1,u/.343)+.081*rise-(.124+.14*variant)*rise*rise;
          const h=lift+rib+angle*x+(.07*tip-.26+.133*curl)*side;
          const offset=x*foldWidth*(1+.085*tip)+rise*rise*(.09*bias);
          const reach=u+.064*crest*tip*rise+.12*x*side*bias;
          const pos=scratchPoint.copy(p).addScaledVector(dir,size*reach)
            .addScaledVector(fold,size*offset).addScaledVector(n,size*h);
          const normal=scratchNormal.copy(n).addScaledVector(fold,x*(1.21-.43*curl)-angle-.44*tip)
            .addScaledVector(dir,.86*rise-.26-.25*tip-twist*x).normalize();
          const light=.84+.23*u+.125*crest+.083*tip;
          vertex(g,pos,leaf,tint*light,baseFlex+u*(.078+.052*variant+.059*x));
          g.n.push(normal.x,normal.y,normal.z);
          g.uv.push((2.5+x)/3,(Math.floor(tile/3)+.004+u*.992)*.5);
        }
        const first=g.idx.length;
        for(const j of faces)g.idx.push(start+j);
        (g.fall??=[]).push([first,g.idx.length]);
        continue;
      }
      // Pinch the tips. Each lateral spray rolls around the axis of
      // its stem and gets an upturned bud beyond the hanging needles.
      const fine=cedar&&!compact;
      for(const u of willow?[0,.32,.65,1]:fine?[0,.34,.68,1]:[0,.5,1]){
        const narrow=willow && (u===0 || u===1);
        for(const v of narrow?[0]:[-1,0,1]){
          const arch=(cedar?.032+.029*curl:.057)*4*u*(1-u)-(.055+.12*variant)*u*u;
          const roll=skew*v*(u-.27)+v*(cedar?.43:.24)*Math.sin(u*5.+phase);
          const lift=cedar?.115*u**4+.059*bias*u*u:0;
          const droop=cedar?.31+.25*Math.sin(phase*1.4+v):.18+.23*variant;
          const h=arch+lift+w*(roll-droop*Math.abs(v))*Math.min(1,3*u);
          const offset=v+(.26*skew+.36*bias)*u*u;
          const pos=scratchPoint.copy(p).addScaledVector(dir,u*size).addScaledVector(fold,offset*w*size).addScaledVector(n,h*size);
          const normal=scratchNormal.copy(n).addScaledVector(fold,v*.49-skew*(u-.27)-.32*Math.sin(u*5.+phase))
            .addScaledVector(dir,1.01*u-.38-(cedar?1.4*u**3:0)).normalize();
          const flutter=u*(.057+.057*variant+.039*v);
          vertex(g,pos,leaf,tint*((cedar?.52:.79)+(cedar?.55:.28)*u+.12*(1-Math.abs(v))),baseFlex+flutter);
          g.n.push(normal.x,normal.y,normal.z);
          g.uv.push((tile%3+.5+v*.494)/3,(Math.floor(tile/3)+.006+u*.988)*.5);
        }
      }
      if(willow){
        for(const i of [0,1,2,0,2,3,1,4,2,4,5,2,2,5,3,5,6,3,4,7,5,5,7,6])
          g.idx.push(start+i);
      }else for(const j of fine?[0,1,3,4,6,7]:[0,1,3,4]){
        const i=start+j;
        g.idx.push(i,i+1,i+3,i+3,i+1,i+4);
      }
      if(fine){
        // A shorter rank spirals out of the stem rather than all needles
        // growing on a single sheet. Share three moving stem vertices,
        // so wind cannot open gaps between the two ranks at grazing views.
        const rank=g.bend.length;
        const side=bias<0?-1:1;
        for(let j=0;j<3;j++){
          const node=start+1+3*j;
          const pos=scratchPoint.fromArray(g.p,node*3);
          const reach=(.72+.19*curl)*w*side;
          const twist=.47*Math.sin(phase+j*1.6);
          pos.addScaledVector(n,size*reach).addScaledVector(fold,size*reach*twist);
          const normal=scratchNormal.copy(fold).multiplyScalar(-side).addScaledVector(n,.29+twist*side)
            .addScaledVector(dir,.28-.36*j).normalize();
          vertex(g,pos,leaf,tint*(.75+.19*j),g.bend[node]+.005*j);
          g.n.push(normal.x,normal.y,normal.z);
          g.uv.push((1.5+side*.49)/3,g.uv[node*2+1]);
          if(j)g.idx.push(node-3,node,rank+j-1,rank+j-1,node,rank+j);
        }
        g.idx.push(start+7,start+10,rank+2);
      }
    }
    return tipFlex;
  }
  // A garden maple is trained into uneven, nearly horizontal shelves.
  // A continuous winding stem carries the upper crown, while counterweight
  // branches emerge lower down. The open spaces reveal wood between tiers.
  function fieldMaple(frame,crown,base,h,r,wood,center){
    const west=base.x<0,front=!west && base.z>0;
    const branch=generator(Math.round(1403*base.x+947*base.z));
    const angle=front?-.22:west?2.2:1.56,run=horizontal(angle),across=horizontal(angle+1.57);
    const point=(along,rise,cross)=>base.clone().addScaledVector(run,along*r)
      .addScaledVector(across,cross*r).addScaledVector(up,rise*h);
    const scale=h/3.2,gaugeBase=scale*.083;
    const trunk=[
      [point(0,-.08,0),gaugeBase*1.8,0],
      [point(.008,.026,.015),gaugeBase*1.22,0],
      [point(-.073,.161,.012),gaugeBase,0],
      [point(-.052,.28,-.026),gaugeBase*.89,0],
      [point(.045,.394,.01),gaugeBase*.71,.02],
      [point(.065,.479,.056),gaugeBase*.61,.037],
      [point(.163,.585,.079),gaugeBase*.52,.061],
      [point(.144,.693,.047),gaugeBase*.37,.105],
      [point(.034,.795,.075),gaugeBase*.24,.17],
      [point(.068,.9,.039),gaugeBase*.09,.31]
    ];
    bole(frame,trunk,13,wood);
    // The gravel wraps around exposed root shoulders, with most of the
    // smaller toes already under the soil. Vary height, width and fork
    // angle independently so the trunk has no radial star at its foot.
    const roots=generator(Math.round(951*base.z+3427*base.x));
    const rootWood=wood.clone().multiplyScalar(.91);
    for(let i=0;i<6;i++){
      const theta=angle+i*2.4+(roots()-.5)*.54;
      const dir=horizontal(theta),across=horizontal(theta+1.57);
      const scale=.66+.52*roots(),span=gaugeBase*(3.9+branch()*2);
      const heel=trunk[1][0].clone().lerp(trunk[2][0],.08+.23*roots());
      const knee=base.clone().addScaledVector(dir,.097*scale).addScaledVector(across,.013);
      knee.y+=.067*scale;
      const mid=base.clone().addScaledVector(dir,.49*span).addScaledVector(across,-.034*scale);
      mid.y+=.006+.021*roots();
      const toe=base.clone().addScaledVector(dir,span).addScaledVector(across,.08*(roots()-.5));
      toe.y-=.067;
      bole(frame,[[heel,.044*scale,0],[knee,.046*scale,0],[mid,.030*scale,0],[toe,.009,0]],11,rootWood);
      if(i%2===0){
        const split=mid.clone().addScaledVector(across,.23*span).addScaledVector(dir,.27*span);
        split.y-=.05;
        limb(frame,[[mid,.021,0],[split,.006,0]],6,rootWood);
      }
    }
    // Bearing, spread and terminal height are independent. This creates
    // cantilevered boughs instead of a ball repeated at every trunk.
    const arms=[[3,3.29,.94,.52],[4,.42,.91,.63],[4,-1.3,.77,.55],
      [5,2.07,.69,.565],[6,-.49,.93,.735],[6,1.11,.71,.69],
      [7,-2.37,.71,.756],[7,2.50,.78,.817],[8,.8,.52,.901],
      [8,-1.28,.42,.859],[9,2.4,.32,.937],[9,.04,.31,.965]];
    // Copper Japanese maple at the rock basin. A shaded branch carries
    // older olive leaves while the exposed tips flush a much lighter bronze.
    const palette=front?[0xa33221,0xae422d,0x9c3128,0x6f3a29,0xc75724]:
      west?[0x708048,0x8b8945,0x728e58,0x567446,0x748547]:
        [0x637a40,0x7d8646,0x90843d,0x577248,0x898340];
    const lightTip=new T.Color(front?0xe28338:0xa6bf52);
    const basal=new T.Color(front?0x612d35:0x3d6a42);
    for(const [joint,bearing,reach,rise] of arms){
      const [start,gauge,flex]=trunk[joint];
      const direction=angle+bearing+(branch()-.5)*.38;
      const dir=horizontal(direction),tangent=horizontal(direction+1.57);
      const end=start.clone().addScaledVector(dir,r*reach*(.87+.19*branch()));
      // Height and weight depend on the orientation of the bough.
      // Leave daylight between opposing sprays, with a few long tips
      // trailing down into the tier below.
      const droop=.5+.5*Math.sin(bearing*3.7+base.z);
      end.y=base.y+h*(rise+(branch()-.5)*.084-.096*droop*reach);
      const elbow=start.clone().lerp(end,.28).addScaledVector(tangent,r*(branch()-.5)*.22);
      elbow.y+=scale*(.05+.17*branch());
      const knuckle=elbow.clone().lerp(end,.52).addScaledVector(tangent,r*(branch()-.5)*.19);
      knuckle.y+=scale*.051;
      const girth=Math.max(.009,gauge*.56);
      // Keep the root of each lateral below the bark. The flare
      // added by limb() must not envelope the entire parent stem.
      // Preserve the same joints for the buds and wind animation.
      const neck=start.clone().lerp(elbow,.33);
      neck.y+=Math.min(.039,elbow.distanceTo(start)*.12);
      const arm=[[start,girth*1.02,flex],[neck,girth*.94,.67*flex+.089],
        [elbow,.69*girth,.27],[knuckle,.41*girth,.40],[end,.003,.55]];
      const first=frame.p.length;
      const rings=bole(frame,arm,8,wood);
      // Lengthen the underside of the junction into a curved shoulder.
      // Leave the upper crotch, centre line and outer shoots in place.
      const axis=start.clone().sub(trunk[joint-1][0]).normalize();
      const offset=new V();
      for(let k=first;k<frame.p.length;k+=3){
        offset.fromArray(frame.p,k).sub(start);
        const along=offset.dot(axis);
        const radial=offset.addScaledVector(axis,-along).length()/gauge;
        if(radial>2.25)continue;
        const lower=1-T.MathUtils.smoothstep(along/gauge,.12,1.19);
        const curve=1-T.MathUtils.smoothstep(radial,.43,2.25);
        const light=lower*curve,pull=.66*gauge*light;
        // Recover the buried seam pigment where the new shoulder
        // leaves the trunk and receives reflected light from below.
        frame.rgb[k]*=1+.66*light;
        frame.rgb[k+1]*=1+.83*light;
        frame.rgb[k+2]*=1+.93*light;
        frame.p[k]-=axis.x*pull;
        frame.p[k+1]-=axis.y*pull;
        frame.p[k+2]-=axis.z*pull;
      }
      const coat=new T.Color(palette[Math.floor(branch()*palette.length)]);
      const count=reach>.6?9:6;
      for(let k=0;k<count;k++){
        const t=(k+.4)/(count-.6),left=(k%2?1:-1);
        const bud=limbPoint(rings,4+t*4);
        const az=direction+left*(.59+1.06*branch()),twigDir=horizontal(az);
        const extension=r*(.132+branch()*.145)*(1-.42*t);
        const twig=bud.clone().addScaledVector(twigDir,extension);
        twig.y+=scale*(.098+.296*branch()-(.087+.12*droop)*t);
        const tip=twig.clone().addScaledVector(twigDir,r*.079);
        tip.y+=scale*(.071-.13*t);
        const bend=t<.5?.27+.26*t:.4+.30*(t-.5);
        limb(frame,[[bud,.009*scale,bend],[twig,.006*scale,.63],[tip,.002*scale,.75]],4,wood);
        const colour=coat.clone().lerp(new T.Color(palette[Math.floor(branch()*palette.length)]),.36);
        colour.lerp(basal,.36*(1-t));
        const blush=colour.clone();
        const fans=7;
        for(let m=0;m<fans;m++){
          const f=m/(fans-1);
          const stemT=f<.5?.6+.8*f:2*f-1;
          const leafRoot=f<.5?bud.clone().lerp(twig,stemT):twig.clone().lerp(tip,stemT);
          const flexAtNode=f<.5?bend+(.63-bend)*stemT:.63+.12*stemT;
          const sign=m%2?1:-1;
          const size=scale*(.249+.169*branch())*(.88+.19*t);
          blush.copy(colour).lerp(lightTip,.58*t*f);
          const leafTip=leafRoot.clone().addScaledVector(horizontal(az+sign*(1.45-.96*f)*(.75+.45*branch())),size);
          leafTip.y+=size*((branch()-.5)*.74+.33-(.74+.41*droop)*f);
          const tone=(.57+rise*.65)*(.63+.65*branch())*(.81+.36*t);
          const roll=(branch()-.5)*2.05;
          // Keep a dense spray in the heart of each shelf. Outside it
          // the two layers separate, revealing individual lobes in parallax.
          if(m>=4 || m===1 || (m===0 && !compact)){
            youngShoot(frame,leafRoot,leafTip,flexAtNode,blush,wood,tone,"maple");
          }else spray(crown,leafRoot,leafTip,size*.81,roll,4+(m%2),blush,tone,center,flexAtNode,true);
        }
      }
    }
  }
  const palette=[0x768e46,0x477454,0x8e9e4e,0x4e7555,0x637f48,0x9f8947,0x647b48,0x517561];
  const horizontal=a=>new V(Math.cos(a),0,Math.sin(a));
  // Capture the actual trunk centreline. The low lateral is added after
  // the seeded forest, so the existing trees and their wind phases stay put.
  let host;
  function lowBranch(){
    const {frame,stem,wood,coat,base}=host;
    const at=base.y+1.31;
    const i=stem.findIndex(j=>j[0].y>=at);
    const from=stem[i-1][0],to=stem[i][0];
    const start=from.clone().lerp(to,(at-from.y)/(to.y-from.y));
    const rest=base.clone().add(new V(.66,1.63,-.86));
    const p=(x,y,z)=>rest.clone().add(new V(x,y,z));
    const shoulder=start.clone().lerp(rest,.53).add(new V(-.085,.06,-.055));
    const fork=p(.40,.04,-.07),end=p(.96,.28,-.16);
    const first=frame.p.length;
    bole(frame,[[start,.112,0],[shoulder,.079,0],[p(-.22,0,.026),.051,0],
      [p(-.072,0,.0087),.043,0],[p(-.032,0,.00386),.042,0],[rest,.042,0],
      [p(.032,0,-.00386),.042,0],[p(.072,0,-.0087),.041,0],[p(.18,0,-.022),.037,0],
      [fork,.031,0],[p(.65,.163,-.058),.022,.05],[end,.004,.15]],24,wood);
    // The gripping toes in garden-owl follow a 42 mm radius. Keep the
    // rough bark outside the grip, but ease off its ridges where the
    // talons close. Bake contact shade into the same rigid rings.
    const along=new V(1,0,-Math.tan(.12)).normalize(),offset=new V();
    for(let i=first;i<frame.p.length;i+=3){
      offset.fromArray(frame.p,i).sub(rest);
      const x=offset.dot(along);
      if(Math.abs(x)>=.13)continue;
      offset.addScaledVector(along,-x);
      const grip=1-T.MathUtils.smoothstep(Math.abs(x),.047,.13);
      offset.setLength(T.MathUtils.lerp(offset.length(),.0424,grip));
      const support=Math.max(0,offset.y/.0424);
      const feet=Math.exp(-(((Math.abs(x)-.031)/.018)**2));
      const shade=1-grip*(.28*support+.36*feet*support**.64);
      for(let j=0;j<3;j++)frame.rgb[i+j]*=shade;
      offset.addScaledVector(along,x).add(rest).toArray(frame.p,i);
    }
    // A collar and arch around the weight-bearing section. Keep the
    // owl's line of sight open, with individual leaves growing on the
    // flexible ends instead of compressing entire sprays onto a short stem.
    const buds=generator(75281);
    for(const [origin,mid,tip] of [[fork,p(.54,.17,.13),p(.68,.42,.35)],
      [shoulder,p(-.46,.22,.09),p(-.58,.41,.06)],[fork,p(.58,-.06,-.2),p(.82,-.07,-.31)]]){
      const lateral=bole(frame,[[origin,.024,0],[mid,.012,.04],[tip,.003,.18]],9,wood);
      const sign=tip.x<rest.x?-1:1;
      for(let j=0;j<=6;j++){
        const t=j/6,dir=j%2?-1:1;
        const bud=limbPoint(lateral,2+2*t);
        const leaf=bud.clone().add(new V(sign*(.05+.17*t+.055*buds()),
          .09+.103*buds()-.21*t,(.09+.115*buds())*dir));
        // The bearing of the front branch points away from the owl's toes.
        const dyed=coat.clone().lerp(new T.Color(0x839c3f),.14+.38*t);
        youngShoot(frame,bud,leaf,.04+.14*t,dyed,wood,.78+.41*buds(),"oak",buds);
      }
    }
    return rest.addScaledVector(up,.042);
  }
  // Side branches of the garden conifer form descending fans with
  // upturned tips. Build along the actual stem, keeping the lower trunk
  // visible between the tiers and resampling the trunk's wind weights.
  function coniferTiers(frame,rings,r,wood,coat){
    const needle=generator(6317172);
    const lower=rings.length-2;
    for(let j=0;j<16;j++){
      const t=(j+.12*needle())/16;
      const a=2.39*j+.47*needle();
      const heading=horizontal(a),side=horizontal(a+1.57);
      const [base,,start]=rings[lower], [tip,,end]=rings[lower+1];
      const p=base.clone().lerp(tip,t);
      const flex=start+(end-start)*t;
      const len=r*(.88-.57*t)*(.78+.24*needle());
      const hinge=p.clone().addScaledVector(heading,len*.54);
      hinge.y+=len*(.14*t-.12);
      const bud=p.clone().addScaledVector(heading,len);
      bud.y+=len*(.31*t-.09+.15*needle());
      const forks=[[p,.034*(1.-.7*t),flex],[hinge,.016,flex+.19],[bud,.004,flex+.39]];
      limb(frame,forks,5,wood);
      const count=compact?6:10;
      for(let i=0;i<count;i++){
        const u=(i+.82)/count;
        const node=limbPoint(forks,2*u);
        const weight=flex+(u>.5?.19+.2*(u*2-1):u*.38);
        const width=len*(1.-u*.69)*(.36+.13*needle());
        const toe=node.clone().addScaledVector(side,(i%2?1:-1)*width);
        toe.addScaledVector(heading,len*.18);
        toe.y+=width*(needle()*.56-.44);
        const shade=coat.clone().lerp(new T.Color(0x98ab55),needle()*.31+.15*u);
        const brightness=.65+.47*t+.31*needle();
        const mid=new V();
        youngShoot(frame,node,toe,weight,shade,wood,brightness,"cedar",needle,mid);
        const pivot=mid.clone().addScaledVector(heading,.13);
        pivot.y+=.054;
        youngShoot(frame,mid,pivot,weight+(1-weight)*.345,shade,wood,brightness,"cedar",needle);
      }
    }
  }
  // Resolve broadleaf branches in the belt around the paths. At a grazing
  // view a single spray several metres wide looks like a flat paddle. A
  // woody extension terminates in a smaller spray with offset laterals.
  // The parent and each lateral share their wind weights at the nodes.
  const sideBud=generator(820151);
  // The outermost flush is close enough to see between its leaves.
  // Its shoots and the larger clusters share a joint, but roll around
  // distinct axes. Limit this extra wood and blade geometry to the
  // lower branches along public paths, in the original mesh batches.
  const understory=generator(723569);
  function terminal(frame,root,tip,weight,tint,wood,tone,radial,sign){
    const extension=tip.clone().sub(root);
    const length=extension.length();
    if(length<.32)return;
    const base=root.clone().addScaledVector(extension,.59);
    const end=tip.clone().addScaledVector(radial,sign*(.082+.114*understory()));
    const knee=root.clone().lerp(base,.49);
    knee.y+=length*.031;
    const flex=weight+(1-weight)*.59;
    limb(frame,[[root,.0068,weight],[knee,.0049,.51*weight+.49*flex],[base,.0035,flex]],3,wood,understory);
    const colour=tint.clone().lerp(new T.Color(0x7b9536),.14+.19*understory());
    youngShoot(frame,base,end,flex,colour,wood,tone*1.17,"oak",understory);
    if(compact)return;
    const low=base.clone().addScaledVector(radial,-sign*.18).addScaledVector(extension,.19);
    low.y-=.062*length;
    youngShoot(frame,base,low,flex,tint,wood,tone*.94,"oak",understory);
  }
  const leafBud=generator(882847);
  function oakFork(frame,crown,base,tip,width,roll,tile,coat,tone,center,flex,wood,near){
    // Separate the front, middle and underside of reachable sprays.
    // The old single 1 m-wide fan was easy to see edge-on from a path.
    // Preserve the original bud stream so that a phone and a desktop
    // grow the same trees, with fewer terminal blades on smaller screens.
    const low=base.y<(compact?4.6:6.25) && Math.abs(base.x)<29 && base.z> -65 && base.z<31;
    function fan(root,end,spread,spin,cell,shade,bend){
      const axis=end.clone().sub(root);
      const length=axis.length();
      if(!low || length<(compact?.74:.63))
        return spray(crown,root,end,spread,spin,cell,coat,shade,center,bend,false,sideBud);
      for(let i=0;i<8;i++)sideBud();
      axis.multiplyScalar(1/length);
      const right=axis.clone().cross(up).normalize().applyAxisAngle(axis,spin*.7);
      const birth=.31+.124*leafBud();
      const at=root.clone().lerp(end,birth);
      at.y+=length*.062;
      const w=bend+(1-bend)*birth,span=Math.min(spread,length);
      limb(frame,[[root,.0065,bend],[at,.0028,w]],3,wood,leafBud);
      spray(crown,at,end,span*.61,spin*.58,cell,coat,shade,center,w,false,leafBud);
      const sign=leafBud()<.5?-1:1;
      for(const side of [sign,-sign]){
        const start=side===sign?at:root;
        const last=start.clone().addScaledVector(right,side*span*(.31+.14*leafBud()))
          .addScaledVector(axis,(.27+.184*leafBud())*length);
        last.y+=length*((side===sign?.08:-.11)+.28*(leafBud()-.5));
        spray(crown,start,last,span*(.46+.121*leafBud()),spin+side*(.64+.63*leafBud()),
          (cell+(side===1?1:2))%3,coat,shade*(side===sign?1.06:.83),center,
          side===sign?w:bend,false,leafBud);
      }
    }
    const axis=tip.clone().sub(base),length=axis.length();
    axis.multiplyScalar(1/length);
    const right=axis.clone().cross(up).normalize().applyAxisAngle(axis,roll*.67);
    const step=.42+.14*sideBud();
    const end=base.clone().lerp(tip,step).addScaledVector(right,length*(sideBud()-.5)*.15);
    end.y+=.066*length;
    const neck=base.clone().lerp(end,.54);
    if(!compact)neck.y+=length*.029;
    const weight=flex+step*(1-flex),joint=flex+(weight-flex)*.54;
    // Keep the woody end underneath the start of the painted stem. A
    // sub-millimetre tip disappears between the crown and a bright sky.
    const r=Math.min(.022,.007+.006*length);
    const knots=[[base,r,flex],[end,r*.50,weight]];
    if(!compact)knots.splice(1,0,[neck,r*.77,joint]);
    limb(frame,knots,3,wood,sideBud);
    const spread=Math.min(length*1.14,width);
    // Avoid stacking the same cell along one sight line. Alternate the
    // lanceolate older leaves and the more rounded terminal flush.
    const next=tile===0?1:0;
    const reach=tip.clone().addScaledVector(axis,length*.063);
    fan(end,reach,spread*.70,roll*.57,tile,tone*1.07,weight);
    const side=sideBud()<.5?-1:1;
    if(low && (near || compact) && base.y<(compact?3.96:5.5))
      terminal(frame,end,reach,weight,coat,wood,tone,right,side);
    for(const sign of [side,-side]){
      const distal=sign===side,root=distal?end:neck;
      const fork=root.clone().addScaledVector(right,sign*spread*(.28+.22*sideBud()))
        .addScaledVector(axis,length*(.23+.25*sideBud()));
      fork.y+=length*((distal?.13:-.18)+.27*(sideBud()-.5));
      fan(root,fork,spread*(.51+.19*sideBud()),roll+sign*(.74+.83*sideBud()),
        distal?next:2,tone*(distal?.98:.76),distal?weight:joint);
    }
    if(near || length>2.64){
      const tip=neck.clone().addScaledVector(axis,length*.42);
      tip.y+=length*(.085+.34*sideBud());
      tip.addScaledVector(right,spread*(sideBud()-.5)*.47);
      fan(neck,tip,spread*.65,roll-side*1.27,side>0?2:next,tone*.91,joint);
    }
  }
  function plant(x,y,z,h,r,kind,depth,food=null,windbreak=false){
    const specimen=forecourt,near=depth<8,far=depth>21,cedar=kind==="cedar",willow=kind==="willow";
    if(splitSpecimens)specimenId++;
    const broad=kind==="oak";
    const layered=broad && (specimen || near || !far && (!compact || depth<14)) ||
      kind==="sapling" && !food && Math.abs(x)<43 && z> -74;
    // Side buds have their own seed. Advancing the established 2+3*(n+1)
    // samples of a simple spray preserves all subsequent planting positions.
    function fan(base,tip,width,roll,tile,coat,tone,flex){
      if(!layered || base.distanceToSquared(tip)<.81)
        return spray(crown,base,tip,width,roll,tile,coat,tone,center,flex,specimen);
      for(let i=0;i<(specimen?11:8);i++)rand();
      oakFork(frame,crown,base,tip,width,roll,tile,coat,tone,center,flex,wood,near&&!compact);
    }
    const {frame,crown}=section(x,z);
    const phase=rand()*tau,thick=h*(specimen?.033:.015+rand()*.008);
    const base=new V(x,y,z),foot=new V(x,y-(far?1:.35),z);
    const wood=new T.Color(specimen?0x746c5d:0x685d4c).multiplyScalar(.76+rand()*.36);
    const coat=new T.Color(cedar?0x557d54:willow?0x719441:specimen?0x65813c:palette[Math.floor(rand()*palette.length)]);
    coat.multiplyScalar(.81+rand()*.37);
    if((broad || kind==="sapling") && !specimen){
      // Keep the forest's cool and warm trees related through a common
      // chlorophyll base. Previously some shaded trees turned cyan.
      const green=coat.g;
      coat.r=coat.r*.52+green*.30;
      coat.b=coat.b*.50+green*.116;
    }
    const lean=horizontal(phase),normal=horizontal(phase+Math.PI*.5);
    const crotch=specimen?.28+rand()*.086:cedar?.19:.12+.22*rand();
    const fork=base.clone().addScaledVector(lean,h*(.01+rand()*.038));
    fork.y+=h*crotch;
    const center=base.clone().addScaledVector(lean,.063*h);center.y+=h*(cedar?.56:.66);
    if(kind==="maple"){
      fieldMaple(frame,crown,base,h,r,wood,center);
      return;
    }
    const collar=[[foot,thick*(near?1.91:1.29),0]];
    if(near){
      const swell=base.clone().lerp(fork,.17);
      const knot=base.clone().lerp(fork,.51).addScaledVector(normal,.43*thick);
      collar.push([swell,thick*1.18,0],[knot,thick*.98,0]);
      for(let i=0;i<(specimen?8:4);i++){
        const dir=horizontal(phase+i*2.4),span=thick*(2.9+2.32*rand());
        const hip=swell.clone().lerp(fork,.14*rand());
        const mid=base.clone().addScaledVector(dir,.42*span);
        const end=base.clone().addScaledVector(dir,span);end.y-=.11;
        if(specimen){
          const heel=hip.clone().lerp(mid,.58).addScaledVector(normal,.18*thick);
          heel.y-=thick*.19;
          const ankle=mid.clone().lerp(end,.61);
          ankle.y+=.04;
          bole(frame,[[hip,thick*.61,0],[heel,thick*.53,0],[mid,thick*.39,0],
            [ankle,thick*.23,0],[end,.021,0]],10,wood);
          const off=mid.clone().lerp(end,.76).addScaledVector(horizontal(phase+i*2.4+1.57),.23*span);
          off.y=-.052+base.y;
          const neck=mid.clone().lerp(off,.32);
          neck.y+=.03;
          bole(frame,[[mid,thick*.22,0],[neck,thick*.16,0],[off,.009,0]],6,wood);
        }else limb(frame,[[hip,thick*.61,0],[mid,thick*.46,0],[end,.027,0]],4,wood);
      }
    }
    const leaders=cedar||far?1:specimen?3:rand()<.6?2:1;
    let firstRings;
    const skew=.68+.34*rand();
    for(let k=0;k<leaders;k++){
      const angle=phase+k*2.4;
      const tilt=k===0?.09+rand()*.16:.32+rand()*.39;
      const arm=horizontal(angle);
      const shoulder=fork.clone().addScaledVector(arm,r*tilt*.48);
      shoulder.y+=h*(.09+.14*rand());
      const leader=center.clone().addScaledVector(arm,r*tilt);
      leader.y=base.y+h*(k===0?.86:.59+.19*rand());
      // A high crown grows from a dominant stem. Smaller laterals
      // split farther up it rather than meeting at a single joint.
      const waist=thick*(k===0?1:.58);
      const trunk=k===0?collar:[];
      const offset=specimen ? .24*k : 0;
      const start=offset?limbPoint(firstRings,firstRings.length-6+offset*4):fork;
      trunk.push([start,waist,.08*offset]);
      if(specimen){
        const haunch=start.clone().lerp(shoulder,.42).addScaledVector(normal,waist*.34);
        trunk.push([haunch,waist*.88,.03+.046*offset]);
      }
      if(near)trunk.push([shoulder,waist*.71,.08]);
      trunk.push([leader,waist*.09,.32]);
      if(!forecourt && !k && kind==="oak"){
        const dist=(x-9.15)**2+(z-21.06)**2;
        if(!host || dist<host.dist)host={base,stem:trunk,wood,coat,frame,crown,dist};
      }
      if(specimen){
        const rings=bole(frame,trunk,k===0?19:11,wood,true);
        if(!k)firstRings=rings;
        if(cedar)coniferTiers(frame,rings,r,wood,coat);
      }
      else if(layered && !k)bole(frame,trunk,near?11:7,wood,true);
      else limb(frame,trunk,near?7:4,wood);
      if(food && !k){
        // Keep the limb behind the bite point. Only flexible leaf tips
        // extend as far as the animal's mouth.
        const node=shoulder.clone().lerp(leader,.65);
        const elbow=node.clone().lerp(food,.47).addScaledVector(up,.28);
        const tip=node.clone().lerp(food,.74).addScaledVector(up,.16);
        limb(frame,[[node,.41*waist,.24],[elbow,.23*waist,.37],[tip,.012,.56]],5,wood);
        const fresh=coat.clone().lerp(new T.Color(0xb3c559),.43);
        for(let i=0;i<13;i++){
          const a=i*2.4,t=i/13;
          const bud=elbow.clone().lerp(tip,t);
          const end=food.clone().addScaledVector(horizontal(a),r*(1-t)*.52);
          end.y+=r*(1-t)*(.36*rand()-.11);
          spray(crown,bud,end,.55*r,(rand()-.5)*2.6,i%3,fresh,.85+.37*rand(),center,.46,true);
        }
      }
      // The tall oaks and cedars on the meadow rim are seen from both
      // sides, above and below. Start each tier on the existing leader
      // with the same wind weight, then fork the sprays at the next node.
      if(windbreak && k===0){
        const whorls=generator(15589+Math.round(118*x));
        const steps=cedar?16:12;
        for(let j=0;j<steps;j++){
          const t=(j+.82*whorls())/steps;
          const f=.20+.79*t,theta=phase+2.39996*j+whorls()*.59;
          const origin=fork.clone().lerp(leader,f);
          const arm=horizontal(theta),across=horizontal(theta+Math.PI/2);
          const length=r*(cedar?1.02-.67*t:.60+.31*Math.sin(t*3.65))*(.75+.41*whorls());
          const joint=origin.clone().addScaledVector(arm,length*.36);
          joint.y+=length*(cedar?-.09:.13+.22*whorls());
          const tip=joint.clone().addScaledVector(arm,length*.40).addScaledVector(across,.17*length*(whorls()-.5));
          tip.y+=length*(cedar?-.05:.16*whorls());
          const baseFlex=.32*f;
          limb(frame,[[origin,.07-.044*t,baseFlex],[joint,.032,.35],[tip,.006,.53]],4,wood,whorls);
          const count=compact?4:7;
          for(let m=0;m<count;m++){
            const inner=m%3===0;
            const axis=theta+Math.PI*2*m/count+.44*whorls();
            const start=inner?joint:tip,flex=inner?.35:.53;
            const l=r*(.375+.32*whorls())*(cedar?1.02-.45*t:1.);
            const end=start.clone().addScaledVector(horizontal(axis),.72*l);
            end.addScaledVector(arm,.32*l);
            end.y+=l*(cedar?-.40+.47*whorls():-.18+.96*whorls());
            const light=(.63+.63*t)*(.74+.42*whorls());
            spray(crown,start,end,l,(whorls()-.5)*2.8,cedar?3:(j+m)%3,coat,light,center,flex,false,whorls);
          }
        }
      }
      const branches=specimen?7:far?6:Math.ceil((near?14:9)/leaders);
      for(let i=0;i<branches;i++){
        const t=(i+rand()*.5)/branches;
        const a=angle+i*2.399+rand()*.76;
        const dir=horizontal(a);
        if(k>0)dir.addScaledVector(arm,.79).normalize();
        dir.z*=skew;
        const at=near?shoulder.clone().lerp(leader,t):fork.clone().lerp(leader,.16+.84*t);
        const flex=near?.08+.24*t:.32*(.16+.84*t);
        const width=cedar?1-.73*t:.96+.09*Math.sin(t*Math.PI)-.59*t*t;
        const length=r*width*(k?.67:1)*(.73+rand()*.43);
        const turn=horizontal(a+Math.PI/2);
        const tip=at.clone().addScaledVector(dir,length*.64);
        tip.y+=h*(cedar?-.024:.01+.143*rand())*(1-.63*t);
        const elbow=at.clone().lerp(tip,.51).addScaledVector(turn,(rand()-.5)*length*.24);
        elbow.y+=length*(rand()*.17-.04);
        const radius=waist*(.42-.28*t);
        const bough=near?[[at,radius,flex],[elbow,radius*.55,.38],[tip,.009,.55]]:
          [[at,radius,flex],[tip,.012,.55]];
        // The fork anchors follow the rounded bough, even at the elbow.
        const ribs=specimen||layered&&near?bole(frame,bough,specimen?8:6,wood):limb(frame,bough,near?4:3,wood);
        const level=(tip.y-base.y)/h,light=((specimen?.53:.43)+.78*level)*(.74+rand()*.49);
        // Older inner growth branches before the outer fans. Hang short
        // irregular shoots beneath the lower limbs, leaving windows of sky
        // in the upper crown. All attachments share the parent wind weight.
        if(specimen && (willow || broad && t<.66) && ribs.length===5){
          const u=.73+underwood()*1.41,j=Math.floor(u);
          const root=limbPoint(ribs,u);
          const wind=T.MathUtils.lerp(ribs[j][2],ribs[j+1][2],u-j);
          const sign=underwood()<.5?-1:1,span=r*(.21+.22*underwood());
          const joint=root.clone().addScaledVector(turn,span*sign*.44).addScaledVector(dir,span*.27);
          joint.y+=span*(.12-.34*underwood());
          const end=joint.clone().addScaledVector(turn,span*sign*.41).addScaledVector(dir,span*.09);
          end.y=Math.max(y+1.93,joint.y+span*(willow?-.31:.06-.51*underwood()));
          limb(frame,[[root,.021,wind],[joint,.013,.45],[end,.004,.61]],5,wood,underwood);
          for(let q=0;q<5;q++){
            const node=q<2?joint:end,bend=q<2?.45:.61;
            const shoot=node.clone().addScaledVector(horizontal(a+2.4*q),span*(.21+.29*underwood()));
            shoot.y=Math.max(y+1.68,node.y+span*(willow?-.42-.38*underwood():.17-.61*underwood()));
            const shade=light*(.57+.39*underwood());
            if(willow)youngShoot(frame,node,shoot,bend,coat,wood,shade,"willow",underwood);
            else spray(crown,node,shoot,Math.min(.54,.56*span),underwood()*2.9,q%3,coat,shade,center,bend,true,underwood);
          }
        }
        const shoots=specimen?5:near?2:1;
        for(let n=0;n<shoots;n++){
          const u=shoots===1?1:.24+.76*n/(shoots-1);
          const side=(n%2?-1:1)*(.45+rand()*.51);
          const bud=ribs?limbPoint(ribs,2+2*u):elbow.clone().lerp(tip,u);
          if(shoots>1){
            const fork=bud.clone();
            bud.addScaledVector(turn,r*side*(specimen?.22:.18)).addScaledVector(dir,r*.12);
            bud.y+=r*(rand()*.23-.04);
            const atFork=.38+.17*u;
            if(specimen){
              const heel=fork.clone().lerp(bud,.36).addScaledVector(dir,r*.025);
              heel.y+=.036;
              limb(frame,[[fork,.014,atFork],[heel,.009,.64*atFork+.36*.71],[bud,.003,.71]],5,wood);
            }else limb(frame,[[fork,.013,atFork],[bud,.004,.71]],3,wood);
          }
          const fans=specimen?4:near?3:far?3:5;
          for(let m=0;m<fans;m++){
            const az=a+2.4*m+3*side+rand()*.77,reach=horizontal(az);
            const leafSize=(specimen?.335:near?.536:far?.89:.737)*r*(.81+rand()*.38);
            const end=bud.clone().addScaledVector(dir,leafSize*.24).addScaledVector(reach,leafSize*.63);
            end.y+=leafSize*(willow?-.97+rand()*.48:cedar?-.67+rand()*.96:-.36+rand()*1.34);
            const tile=cedar?3:willow?2:Math.floor(rand()*3);
            const spin=(rand()-.5)*Math.PI,tone=light*(.78+.38*rand());
            if(specimen && willow){
              end.y-=.33*leafSize;
              youngShoot(frame,bud,end,.71,coat,wood,1.14*tone,kind);
              if(m===0){
                // The inner curtain also needs narrow alternating blades.
                // Reusing an oak fan here put lobed leaves on the willow.
                for(let j=0;j<11;j++)rand();
                if(n%2)continue;
                const heart=bud.clone().lerp(end,.56).addScaledVector(turn,spin*.13);
                youngShoot(frame,bud,heart,.71,coat,wood,tone,kind,underwood);
              }
              continue;
            }
            if(specimen && (m===1||m===3) && n>0){
              youngShoot(frame,bud,end,.71,coat,wood,tone,kind);
              if(m===1 && !cedar)continue;
            }
            const fill=specimen?(cedar?.82:.89):far?1.09:1.04;
            fan(bud,end,leafSize*fill,spin,tile,coat,tone,shoots===1?.55:.71);
          }
        }
      }
      const count=specimen?9:cedar?9:6;
      for(let i=0;i<count;i++){
        const f=i/(count-1),az=phase+i*2.4;
        const bud=(near?shoulder:fork).clone().lerp(leader,.58+.42*f);
        const rise=h*(specimen?.063+rand()*.096:.115+rand()*.083);
        const target=bud.clone().addScaledVector(horizontal(az),r*(.19+.2*rand()));
        target.y+=rise;
        const budFlex=specimen?.08+.24*(.58+.42*f):.24+.08*f;
        if(specimen){
          const split=bud.clone().lerp(target,.52);
          const lower=split.clone().addScaledVector(horizontal(az+1.12),r*.24);
          lower.y+=rise*.21;
          const splitFlex=youngShoot(frame,bud,split,budFlex,coat,wood,.73+f*.46,kind);
          youngShoot(frame,split,lower,splitFlex,coat,wood,.68+.33*f,kind);
        }
        if(specimen && willow){
          // The upper whips rise before arching under their own weight.
          // Preserve one roll draw and the 11 draws of the replaced spray.
          for(let j=0;j<12;j++)rand();
          const bend=youngShoot(frame,bud,target,budFlex,coat,wood,.86+f*.26,kind,underwood);
          const pendant=target.clone().addScaledVector(horizontal(az),r*(.12+.18*underwood()));
          pendant.y-=rise*(1.4+underwood());
          youngShoot(frame,target,pendant,bend,coat,wood,.95+f*.31,kind,underwood);
          continue;
        }
        fan(bud,target,r*(cedar?.84:.68),(rand()-.5)*Math.PI,cedar?3:i%3,coat,.81+.35*f,budFlex);
      }
    }
  }
  function finish(){complete(finishStages());}
  function* finishStages(checkpoint=groveBudget()){
    if(forecourt)for(const section of sections.values())yield* screenCrown(section,compact,checkpoint);
    for(const {frame,crown,blades} of sections.values())for(const g of [frame,crown,blades]){
      if(!g.idx.length)continue;
      yield* checkpoint();
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(g.p,3));
      geo.setAttribute("color",new T.Float32BufferAttribute(g.rgb,3));
      // At maximum gust the quantisation error is smaller than half a
      // millimetre. Keep overhanging blade tips (>1) in their original
      // range. Both the sun and the colour pass use these same attributes.
      if(g===blades || g.bend.some(f=>f<0 || f>1))geo.setAttribute("bend",new T.Float32BufferAttribute(g.bend,1));
      else{
        const weights=new Uint8Array(g.bend.length);
        for(let i=0;i<weights.length;i++)weights[i]=Math.round(255*g.bend[i]);
        geo.setAttribute("bend",new T.BufferAttribute(weights,1,true));
      }
      geo.setIndex(g.idx);
      leafCalendar(g,geo);
      if(g!==frame){
        // Atlas coordinates need sub-texel precision, not full floats.
        // Save 10 bytes per vertex for the independently curled blades.
        if(g===blades){
          const normals=new Int16Array(g.n.length),uvs=new Uint16Array(g.uv.length);
          // The waterside willows also enter this batch, with a tilt
          // vector added to their tip normals. Normalise before packing
          // so clipping an individual component cannot skew the light.
          for(let i=0;i<normals.length;i+=3){
            const x=g.n[i],y=g.n[i+1],z=g.n[i+2];
            const scale=32767/Math.sqrt(x*x+y*y+z*z);
            normals[i]=Math.round(x*scale);
            normals[i+1]=Math.round(y*scale);
            normals[i+2]=Math.round(z*scale);
          }
          for(let i=0;i<uvs.length;i++)uvs[i]=Math.round(g.uv[i]*65535);
          geo.setAttribute("normal",new T.BufferAttribute(normals,3,true));
          geo.setAttribute("uv",new T.BufferAttribute(uvs,2,true));
        }else{
          // Sprays use a broad lobe, so eight bits per normal component
          // suffice. Spend the saved vertex storage on actual lateral forks.
          const normals=new Int8Array(g.n.length);
          for(let i=0;i<normals.length;i++)normals[i]=Math.round(127*g.n[i]);
          geo.setAttribute("normal",new T.BufferAttribute(normals,3,true));
          geo.setAttribute("uv",new T.Float32BufferAttribute(g.uv,2));
        }
      }else{
        geo.setAttribute("woodAxis",new T.Float32BufferAttribute(g.uv,3));
        computeNormals(geo);
      }
      geo.computeBoundingSphere();geo.boundingSphere.radius+=.45;
      const mesh=new T.Mesh(geo,g===crown?leaves:g===blades?individual:bark);
      mesh.name=g!==frame?"woodland-canopy":"woodland-branches";
      mesh.raycast=()=>{};
      root.add(mesh);
    }
    // The packed attributes own their data. Release the temporary arrays
    // before allocating the next section of the park.
    sections.clear();
  }
  return {plant,finish,finishStages,spray,section,palette,lowBranch,limb};
}

// Keep the lower valley open below the lip of the falls. This applies to
// the local tree builder as well as the distant canopy on the old terrain.
function avenueClearing(x,z){
  return z>25 && z<60 && Math.abs(x)<108 || z>53 && z<73 && Math.abs(x)<32 ||
    z>18 && z<27 && Math.abs(x+2.37)<6.8;
}

function inRavine(x,z){
  return x< -43 && x> -79 && z< -51 && z> -79 || mountainFloor(x,z,-3.25)!==null;
}

// Editing and the synchronous lobby still consume the same sequence.
function complete(steps){
  let part;
  do{part=steps.next();}while(!part.done);
  return part.value;
}
export function buildGrove(...args){
  return complete(buildGroveStages(...args));
}

export function groveBudget(){
  // Yield at natural boundaries without changing any of the planting
  // streams. Count only active work, never time spent waiting for a frame.
  let start=performance.now();
  return function* checkpoint(){
    if(performance.now()-start<12)return;
    yield;
    start=performance.now();
  };
}

export function* buildGroveStages(T,root,{materials,textures,daylight,parkShadows,barrier,ground,soil=ground,trees,invalidate}){
  const V=T.Vector3,up=new V(0,1,0),tau=Math.PI*2,rand=generator(730741);
  const checkpoint=groveBudget();
  const {plant,finishStages,spray,section,palette,lowBranch,limb}=treeBuilder(T,root,materials,daylight,parkShadows);
  // Keep the needle and palmate cutouts, including their actual stems.
  paintFlora(shared.get(root).leaves.map,"bough",invalidate);
  const occupied=[];
  // Reserve the gaps behind the adult for the wider track of its calf.
  const reserved=(x,z)=>avenueClearing(x,z)||inRavine(x,z)||district(x,z)>0||inClearing(x,z)||(Math.abs(x)<17 && z< -81 && z> -100);
  // Keep the Japanese maples separate from the outer tree belt so that
  // the existing woodland's seeded planting scheme stays intact.
  const garden=treeBuilder(T,root,materials,daylight,parkShadows,true,{splitSpecimens:true});
  for(const [x,z,height,radius,kind] of [[7.07,9.32,3.23,1.71,"maple"],
      [9.61,-23.77,3.08,1.95,"maple"],[10.33,-29.83,4.36,1.71,"cedar"],
      [23.48,-30.22,4.56,2.41,"willow"],[-8.85,1.87,3.16,1.91,"maple"]]){
    trees.push({x,z,radius,height});
    garden.plant(x,ground(x,z),z,height,radius,kind,0);
    barrier(x,z,.48,.48);
    yield* checkpoint();
  }
  yield* garden.finishStages(checkpoint);
  yield* checkpoint();
  for(const [inner,outer,spacing,count] of [[0,9,5.3,51],[9,22,5.7,120],[22,40,7.6,122]]){
    for(let i=0,n=0;i<count*24 && n<count;i++){
      const x=(rand()*2-1)*(21.7+outer),z=-18.55+(rand()*2-1)*(39.55+outer);
      const d=Math.max(Math.abs(x)-21.7,z-21,-58.1-z);
      if(d<inner || d>outer || (x> -4.9 && x<.1 && z>16 && z<35) ||
        (Math.abs(x)<6 && z> -63 && z< -55) || (x>6 && x<27 && z> -34 && z< -20))continue;
      if(occupied.some(p=>(x-p.x)**2+(z-p.z)**2<spacing**2))continue;
      occupied.push({x,z});n++;
      if(n%16===0)yield* checkpoint();
      const cedar=rand()<(inner?.22:.09),slender=rand()<.14;
      const height=(5.7+rand()*6.2)*(inner?1.07:.9)*(cedar?1.24:1);
      const radius=height*(cedar?.2:slender?.27:.34+rand()*.123);
      if(reserved(x,z))continue;
      if(verge(x,z)){
        const h=1.32+.14*height;
        // Frame the central sightline without moving the seeded forest.
        const side=Math.abs(x)<2.8 ? (x<0?-2.8:2.8) : x;
        plant(side,ground(side,z),z,h,h*.56,"sapling",32);
        trees.push({x:side,z,radius:h*.56,height:h});
        continue;
      }
      trees.push({x,z,radius,height});
      if(Math.abs(x)<27 && z>=-64 && z<28)barrier(x,z,height*.056,height*.056);
      plant(x,ground(x,z),z,height,radius,cedar?"cedar":"oak",d);
    }
  }
  // A staggered line of shade trees reinforces the avenue. The gate,
  // bus stop and the two shop entrances retain their clear views.
  yield* checkpoint();
  const avenue=generator(7768);
  for(const side of [-1,1]){
    for(let i=0;i<13;i++){
      const x=side*(10+i*6.65+avenue()*1.37),z=28.2-avenue()*2.7;
      const h=6.5+avenue()*3.77;
      plant(x,ground(x,z),z,h,h*(.29+.12*avenue()),i%5===2?"cedar":"oak",i<3?5:19);
      trees.push({x,z,height:h,radius:h*.34});
      if(Math.abs(x)<27)barrier(x,z,.64,.64);
    }
    for(let i=0;i<10;i++){
      const x=side*(33+i*5.91+avenue()*2.4),z=59.1+avenue()*3.12,h=6.4+avenue()*4.22;
      plant(x,ground(x,z),z,h,h*.37,avenue()<.6?"oak":"cedar",19);
    }
  }
  for(const [x,z,h] of [[-4.1,60,8.6],[6.9,62,7.1],[-.2,67,10.6],[-6.2,69,7.5],[6.5,71,8.7]]){
    plant(x,ground(x,z),z,h,h*.39,"oak",12);
  }
  // Lower the forest edge in groups between mature trees, out past the
  // walkable verge. The long sightlines between the drifts remain open.
  for(const {x,z} of occupied){
    const d=Math.max(Math.abs(x)-21.7,z-21,-58.1-z);
    if(d<9 || d>23 || rand()<.49)continue;
    for(let k=0;k<3;k++){
      const a=rand()*tau,b=1.6+rand()*2.4,X=x+b*Math.cos(a),Z=z+b*Math.sin(a);
      if(Math.abs(X)<27 && Z>=-64 && Z<28)continue;
      const h=1.8+rand()*2.6;
      if(reserved(X,Z))continue;
      const young=verge(X,Z)?h*.48:h;
      plant(X,ground(X,Z),Z,young,young*.53,"sapling",32);
    }
  }
  // Graduated canopy at the forest edge. Trunk, side shoots and leader
  // meet on a shared, wind-weighted stem. Keep these in the existing
  // quadrants so the aerial view requires no extra materials or calls.
  const bole=new T.Color(0x2e271f),slopeTint=new T.Color(0x385743);
  const treeColours=[0x566e44,0x617c47,0x446143,0x707340,0x808742,0x5e7541,0x4c6348];
  yield* checkpoint();
  yield* foothills(T,root,materials,textures,daylight,ground,soil,invalidate,checkpoint,(base,rnd,layer,moisture)=>{
    const {frame,crown}=section(base.x,base.z);
    const coat=new T.Color(treeColours[Math.floor(rnd()*treeColours.length)]);
    coat.lerp(slopeTint,.14+.34*moisture);
    const pine=rnd()<.105+.24*moisture;
    const h=(pine?1.13:1)*layer*(.78+.45*rnd());
    const r=h*(pine?.34:.585)*(.80+.36*rnd()),phase=tau*rnd();
    const lean=new V(Math.cos(phase),0,Math.sin(phase)).multiplyScalar((rnd()-.5)*h*.22);
    const p=t=>base.clone().addScaledVector(lean,t).addScaledVector(up,t*h);
    const top=p(.86),low=p(.19+Math.abs(lean.x)*.093),center=p(.59);
    const root=base.clone();root.y-=1.62;
    limb(frame,[[root,h*.024,0],[low,h*.019,.04],[top,.012,.19]],3,bole);
    const light=.78+.39*rnd(),count=pine?5:6;
    for(let j=0;j<count;j++){
      const t=j/(count-1),a=phase+j*2.4;
      const start=low.clone().lerp(top,.74*t);
      const reach=r*(pine?1-.6*t*t:.92+.16*Math.sin(t*Math.PI)-.32*t*t)*(.81+.39*rnd());
      const tip=start.clone().add(new V(Math.sin(a)*reach,h*(pine?.042+.143*rnd():.077+.20*rnd()),Math.cos(a)*reach));
      const flex=.04+.10*t;
      // A few actual woody forks are visible through openings in the sprays.
      if(j===0 || j===2 && base.y<11 && h>6){
        const elbow=start.clone().lerp(tip,.61);
        limb(frame,[[start,.075,flex],[elbow,.013,.58]],3,bole);
      }
      spray(crown,start,tip,r*(1.55-.41*t),(.48+.87*rnd())*(j%2?1:-1),pine?3:j%3,
        coat,light*(.39+.85*t),center,flex);
    }
    // Behind a sloping trunk a dark counterbranch closes the crown. Its
    // axis points uphill instead of extending the top into a spike.
    if(!pine){
      const hook=p(.79);
      hook.x+=r*.62*Math.cos(phase);hook.z+=r*.62*Math.sin(phase);
      spray(crown,low,hook,r*1.5,-phase,0,coat,light*.68,center,.04);
    }
    // A spreading broadleaf leader bends away from the trunk,
    // keeping the upper sprays staggered rather than forming a spike.
    const apex=p(.955+.062*Math.cos(phase));
    apex.x+=r*(pine?.14:.6)*Math.sin(phase);
    apex.z-=r*(pine?.14:.6)*Math.cos(phase);
    spray(crown,center,apex,r*1.49,phase,pine?3:1,coat,light*1.21,center,.12);
  });
  yield* checkpoint();
  const perch=lowBranch();
  // The outer shoulder of the bend has room for a trunk. Extend one
  // lateral towards each browsing stop, adjusting for the sloping ground.
  const trail=new T.CatmullRomCurve3(ridge.trail.map(([x,z])=>new V(x,0,z)),true);
  for(const stop of [0,.5])for(const young of [false,true]){
    const scale=young?ridge.young[0]:1;
    const at=young?(stop+1-10/trail.getLength())%1:stop;
    const foot=trail.getPointAt(at),heading=trail.getTangentAt(at);
    if(young)foot.addScaledVector(new V(-heading.z,0,heading.x),3);
    foot.y=ground(foot.x,foot.z);
    const slope=(dx,dz,r)=>Math.atan((ground(foot.x+dx*r,foot.z+dz*r)-ground(foot.x-dx*r,foot.z-dz*r))/(2*r));
    const tilt=slope(heading.x,heading.z,ridge.length*scale*.14);
    const bank=slope(-heading.z,heading.x,ridge.length*scale*.085);
    const food=new V(15,6.1,0).multiplyScalar(scale)
      .applyEuler(new T.Euler(-bank,-Math.atan2(heading.z,heading.x),tilt,"YZX")).add(foot);
    const x=food.x+(young&&stop?.45:-1.55),z=food.z-(young&&stop?1.62:.65);
    const base=ground(x,z),height=Math.max(2.24,food.y-base+(young?.49:.88));
    const radius=young?1.03:1.85;
    plant(x,base,z,height,radius,"sapling",4,food);
    trees.push({x,z,radius,height});
  }
  // A single pleated trunk skin runs from submerged toes to the leader.
  // March every basal rib into the real triangulated shore. A height sampled
  // at the centre alone misses up to several decimetres on the bank.
  const swamp=generator(81278),compact=matchMedia("(pointer:coarse)").matches;
  for(let i=0;i<18;i++){
    if(i%4===0)yield* checkpoint();
    const a=.13+i*.161,dx=7.87+1.25*rand(),dz=4.65+rand();
    const x=40+dx*Math.cos(a),z=-2-dz*Math.sin(a),h=6+5*rand();
    const habit=generator(5712+i*1847),rise=soil(x,z);
    const calibre=(.57+.055*h)*(.83+.23*habit());
    const {frame,crown}=section(x,z),wood=new T.Color(0x725746).multiplyScalar(.79+habit()*.37);
    const leaf=new T.Color([0xa64924,0xbf7838,0x994426,0x95843c,0xb55b2f][i%5]);
    const center=new V(x,h*.6,z);
    const leanX=.49*Math.sin(i),leanZ=.41*Math.cos(i);
    const axis=t=>new V(x+leanX*t,rise+(h-rise)*t,z+leanZ*t);
    const lobes=5+i%3,n=lobes*(compact?4:6),phase=habit()*tau;
    const flutes=Array.from({length:lobes},()=>.53+.67*habit());
    const ribs=Array.from({length:n},(_,k)=>{
      const angle=(k+.13*habit())*tau/n;
      const ridge=.5+.5*Math.cos(angle*lobes);
      return {angle:angle+phase,flare:ridge**2*flutes[Math.round(k*lobes/n)%lobes],scar:habit()};
    });
    // As the bole narrows the wide flutes become shallow fissures. The
    // second and third rings follow the local exposure of each root toe.
    for(const [level,radius,flare,contour] of [
      [-.23,.29,.441,1],[-.04,.291,.425,1],[.025,.267,.381,.94],[.10,.245,.283,.68],
      [.22,.217,.192,.34],[.37,.20,.097,.1],[.66,.176,.036,0],[1.12,.15,.009,0],
      [.4*h,.116,.003,0],[.73*h,.058,0,0],[h-rise,.012,0,0]
    ]){
      const f=level/(h-rise),origin=axis(f),row=frame.bend.length;
      for(let k=0;k<n;k++){
        const {angle,flare:peak,scar}=ribs[k];
        const theta=angle+.084*Math.sin(f*12+phase)+.29*contour*peak;
        const r=calibre*(radius*(.934+scar*.123)+flare*peak);
        const X=origin.x+r*Math.cos(theta),Z=origin.z+r*Math.sin(theta);
        const Y=origin.y+(soil(X,Z)-rise)*contour;
        const damp=T.MathUtils.smoothstep(Y,Math.max(-.23,rise-.065),Math.max(-.095,rise+.25));
        const shade=(.70+.19*peak+.09*scar)*(.46+.54*damp);
        frame.p.push(X,Y,Z);
        frame.bend.push(Math.max(0,f*.04));
        frame.rgb.push(wood.r*shade,wood.g*shade,wood.b*shade);
        frame.uv.push(.237*Math.cos(angle),level+phase,.237*Math.sin(angle));
        if(level>-.23){
          const u=row+k,v=row+(k+1)%n;
          frame.idx.push(u-n,u,v-n,v-n,u,v);
        }
      }
    }
    // Breathing knees emerge in short, broken runs beside saturated roots.
    // Their lower rings are well below both the waterline and the soil.
    const knee=generator(8530+i*40);
    for(let j=0;j<6;j++){
      const t=phase+j*2.4;
      const reach=.49+knee()*.57;
      const X=x+reach*Math.cos(t),Z=z+reach*Math.sin(t),y=soil(X,Z);
      if(y<-.36 || y>-.076 || knee()<.29)continue;
      const size=.036+knee()*.051,H=size*(1.65+1.87*knee());
      const bent=knee()*size;
      const joint=(level,r)=>[new V(X+bent*level,y+H*level,Z-.37*bent*level),size*r,0];
      limb(frame,[joint(-.82,1.47),joint(.14,1),joint(.64,.65),joint(.94,.48),joint(1,.014)],
        compact?6:9,wood.clone().multiplyScalar(.52),knee);
    }
    barrier(x,z,.46,.46);trees.push({x,z,height:h,radius:1.65});
    const skirt=.163+.21*habit(),spread=.86+.36*habit();
    const twig=wood.clone().multiply(new T.Color(.54,.72,.92));
    for(let j=0;j<83;j++){
      const f=skirt+(.98-skirt)*(j+rand())/83,theta=j*2.4+rand()*.4;
      const shelf=.81+.19*Math.sin(17.*f+2.*i)+.10*swamp();
      const r=(1.08+.94*rand())*(1.1-f)*1.32*shelf*spread;
      const dir=new V(Math.cos(theta),0,Math.sin(theta)),side=new V(-dir.z,0,dir.x);
      const b=axis(f),tip=b.clone().addScaledVector(dir,r);tip.y+=.32*f+.11*rand();
      const mid=b.clone().lerp(tip,.55);mid.y-=(.041+swamp()*.175)*Math.min(1,r);
      const flex=f*.04;
      // A broad collar carries the weight of the shaded, older branches.
      // Match the wind at the fork to the parent limb rather than bending
      // the slender shoot and the branch at different rates.
      const thick=.013+.016*(1-f)*calibre;
      const branch=[[b,thick,flex]];
      const crook=Math.min(.59,(.18*calibre)/(.55*r));
      const low=f<.47 && r>.65;
      if(low){
        const shoulder=b.clone().lerp(mid,crook);
        shoulder.y+=.041;
        branch.push([shoulder,thick*1.3,flex+crook*.025]);
      }
      branch.push([mid,.54*thick,flex+.025],[tip,.003,flex+.075]);
      limb(frame,branch,low&&!compact?6:4,twig,habit);
      for(let k=-2;k<=2;k++){
        const t=.18+rand()*.34;
        const at=t/.55;
        const base=!low?b.clone().lerp(mid,at):at<crook?
          b.clone().lerp(branch[1][0],at/crook):branch[1][0].clone().lerp(mid,(at-crook)/(1-crook));
        const end=tip.clone().addScaledVector(side,k*r*.249);end.y+=rand()*.53-.26;
        end.addScaledVector(dir,r*(habit()-.66)*.36);
        const coat=leaf.clone().lerp(new T.Color(0xd79651),(.31*f+.28*swamp())*Math.abs(k)*.5);
        const width=.31+rand()*.27;
        const light=(.78+rand()*.37)*(.78+.61*f)*(.78+.42*swamp());
        // The rachis begins on the deflected branch rather than hanging
        // between the stem and its tip. Offshoots droop at the perimeter.
        const roll=k*.51+(swamp()-.5)*.78;
        spray(crown,base,end,width,roll,3,coat,light,center,flex+.025*at,true,rand,true);
        if(low && Math.abs(k)===2 && (!compact || k<0)){
          const spur=base.clone().lerp(end,.37);
          spur.y+=.085*width;
          const bend=flex+.025*at;
          limb(frame,[[base,.008,bend],[spur,.0025,bend+(1-bend)*.37]],3,twig,habit);
        }
        if(k && j%(compact?5:2)===0){
          const fork=mid.clone().lerp(tip,.39);
          const distal=end.clone().addScaledVector(dir,.093);
          distal.y-=.24+.32*swamp();
          spray(crown,fork,distal,width*.53,-.4*roll,3,leaf,light*.74,center,flex+.0445,false,swamp,true);
        }
      }
    }
  }
  for(let i=0;i<40;i++){
    const x=i<22?84+rand()*4:24+rand()*56,z=i<22?10-i*2.78:11.5+rand()*2.4;
    plant(x,soil(x,z),z,5+rand()*5,2+rand()*2.2,"oak",30);
  }
  // The east district footprint includes a wide transition to the outer
  // lawn. Its steepest slopes sit *inside* that footprint but beyond the
  // walkable garden. Follow the tessellated soil there, not the lower,
  // coarsely sampled mountain surface. Leave a clearing behind the trail.
  const edgeRnd=generator(6139);
  function fringe(x,z,h,r,kind,depth){
    const y=soil(x,z);
    if(kind==="shrub"){
      // Fan new shoots out from a common root. The exposed ends catch
      // light while overlapping, shaded fronds conceal the bank below.
      const {crown}=section(x,z),stem=new V(x,y-.039,z);
      const coat=new T.Color(treeColours[Math.floor(rand()*treeColours.length)]);
      const phase=tau*rand(),n=compact?8:12;
      for(let i=0;i<n;i++){
        const t=i/n,theta=phase+2.4*i;
        const reach=r*(1-.64*t)*(.74+.55*rand());
        const tip=stem.clone().add(new V(Math.sin(theta)*reach,h*(.42+.68*t+.31*rand()),Math.cos(theta)*reach));
        spray(crown,stem,tip,h*.82,(rand()-.5)*1.87,i%3,coat,.57+.62*t,stem,0);
      }
      return;
    }
    plant(x,y-.042,z,h,r,kind,depth);
    if(h>2.4)trees.push({x,z,radius:r,height:y+h});
  }
  for(const [x0,z0,dx,dz,extent] of [[27,-49,1,0,67],[81,-49,0,1,62],[83,10,-1,0,55]]){
    yield* checkpoint();
    const tree=(u,v,h,r,species,level)=>fringe(x0+dx*u+dz*v,z0+dz*u-dx*v,h,r,species,level);
    for(let band=0;band<3;band++){
      const count=Math.ceil(extent/(band===0?3.39:4.18));
      for(let i=0;i<count;i++){
        const u=extent*(i+.83*edgeRnd())/count;
        const wave=.5+.32*Math.sin(u*.37+z0)+.18*Math.cos(u*.74+x0);
        const back=band===1;
        const v=2.9+1.16*wave+edgeRnd()*1.8+band*2.69;
        const h=back?3.44+wave*3.25+edgeRnd()*3.4:band===2?
          1.89+6.35*edgeRnd():1.94+2.93*wave+edgeRnd()*2.2;
        const pine=edgeRnd()<.09+wave*.18;
        const r=h*(pine?.211:.32+.12*edgeRnd());
        tree(u,v,h,r,pine?"cedar":"oak",band===0&&!compact?13:29);
        if(band>1)continue;
        // Multi-stem understory groups at the toe and between the larger
        // trunks. Low branches cover their bases, preserving canopy gaps.
        const n=band===0?(compact?6:9):5;
        for(let j=0;j<n;j++){
          const offset=u-1.75+edgeRnd()*3.92;
          const retreat=1.52+edgeRnd()*(v-1.52);
          const h=.36+(.53+wave*.61)*edgeRnd()*(band+.93);
          tree(offset,retreat,h,h*(.70+edgeRnd()*.43),"shrub",32);
        }
      }
    }
  }
  // A second, taller tree line separates the museum eaves from the far
  // meadow. Keep the walk on the south side and the grazing trails clear.
  for(const [x,z,h,r,species] of [
    [-17.2,-63.8,13.1,4.76,"oak"],[-11.43,-65.1,16.1,4.91,"oak"],
    [-7.6,-62.8,18.41,3.79,"cedar"],[-3.58,-64.6,19.35,5.25,"oak"],
    [1.43,-63.62,18.05,5.49,"oak"],[5.89,-62.87,20.39,4.25,"cedar"],
    [9.69,-64.42,18.92,5.66,"oak"],[14.25,-62.99,15.22,4.71,"oak"],
    [18.76,-64.1,16.52,3.77,"cedar"],[22.62,-63.44,12.46,4.93,"oak"]
  ]){
    plant(x,soil(x,z),z,h,r,species,26,null,true);
    trees.push({x,z,radius:r,height:h});
    if(z>=-64)barrier(x,z,h*.056,h*.056);
  }
  yield* finishStages(checkpoint);
  return perch;
}
// The outer foothills are a single continuous surface. A periodic field of
// overlapping crowns stores local slope, openness and pigments in one texture.
// This preserves the scale of trees under the aerial camera without extending
// the individually modelled forest all the way to the horizon.
function crownRelief(T,rand){
  const size=256,n=size*size;
  const heights=new Float32Array(n),pixels=new Uint8Array(n*4);
  const at=(x,z)=>(x&255)+((z&255)<<8);
  function dome(x,z,r,height,pigment){
    for(let u=Math.floor(x-r);u<=x+r;u++)for(let v=Math.floor(z-r);v<=z+r;v++){
      const d=((u-x)**2+(v-z)**2)/(r*r);
      if(d>=1)continue;
      const i=at(u,v),h=height-r*(1-Math.sqrt(1-d));
      if(h>heights[i]){heights[i]=h;pixels[i*4+3]=pigment;}
    }
  }
  for(let i=0;i<390;i++){
    const x=rand()*size,z=rand()*size,r=6+rand()*9,h=r*(.7+.8*rand()),colour=rand()*255;
    dome(x,z,r,h,colour);
    for(let k=0;k<8;k++){
      const a=rand()*Math.PI*2,len=rand()*r;
      dome(x+len*Math.cos(a),z+len*Math.sin(a),r*(.25+.46*rand()),h+.18*r-.4*len,colour);
    }
  }
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const i=at(x,z),j=i*4;
    const dx=heights[at(x-1,z)]-heights[at(x+1,z)],dz=heights[at(x,z-1)]-heights[at(x,z+1)];
    const s=127/Math.sqrt(dx*dx+dz*dz+4);
    pixels[j]=128+s*dx;pixels[j+1]=128+s*dz;
    pixels[j+2]=Math.min(255,heights[i]*11);
  }
  const tex=new T.DataTexture(pixels,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

// Occlusion on the wooded slopes beyond the garden's two sun cameras.
// Rasterise the same triangles that support the trees. A texel covers
// three metres, well below the spacing of the outermost survey rings.
function woodedRelief(T,terrain){
  const size=256,top=new Uint8Array(size*size);
  const p=terrain.attributes.position.array,index=terrain.index.array;
  for(let i=0;i<index.length;i+=3){
    const a=3*index[i],b=3*index[i+1],c=3*index[i+2];
    const x=p[a]/3+127.5,z=(p[a+2]+18.55)/3+127.5;
    const u=(p[b]-p[a])/3,v=(p[b+2]-p[a+2])/3;
    const s=(p[c]-p[a])/3,t=(p[c+2]-p[a+2])/3;
    const inv=1/(u*t-v*s);
    if(!Number.isFinite(inv))continue;
    const left=Math.ceil(x+Math.min(0,u,s)),right=x+Math.max(0,u,s);
    const low=Math.ceil(z+Math.min(0,v,t)),high=z+Math.max(0,v,t);
    for(let j=low;j<=high;j++)for(let k=left;k<=right;k++){
      const r=((k-x)*t-(j-z)*s)*inv,l=((j-z)*u-(k-x)*v)*inv;
      if(r<0 || l<0 || l+r>1)continue;
      const y=p[a+1]+r*(p[b+1]-p[a+1])+l*(p[c+1]-p[a+1]);
      top[j*size+k]=Math.min(255,Math.max(0,Math.round(24+2*y)));
    }
  }
  const map=new T.DataTexture(top,size,size,T.RedFormat);
  map.name="woodland-skyline";
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

// March towards the moving sun in park coordinates. A wider cone at
// each step softens the transition between a shaded fold and its crest.
const hillLight=`
  uniform sampler2D woodlandTop;
  float hillSun(vec3 point,vec3 ray){
    if(ray.y<.005)return 0.;
    if(ray.y>.88)return 1.;
    vec3 run=ray/max(.08,length(ray.xz));
    vec2 centre=vec2(.5)+vec2(point.x,point.z+18.55)/768.;
    float openSky=1.,d=5.4;
    for(int i=0;i<7;i++){
      vec2 at=centre+run.xz*d/768.;
      float top=texture2D(woodlandTop,at).r*127.5-12.;
      float gap=point.y+run.y*d-top;
      float penumbra=1.45+.065*d;
      openSky=min(openSky,smoothstep(-penumbra,penumbra,gap+.55));
      d*=1.77;
    }
    return mix(openSky,1.,smoothstep(.71,.88,ray.y));
  }
`;

function* foothills(T,root,materials,textures,daylight,ground,soil,invalidate,checkpoint,plant){
  // Keep the distant ridges independent of changes to the paths and trees.
  let state=20364;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const geom=new T.BufferGeometry(),positions=[],uv=[],faces=[];
  const relief=crownRelief(T,rand);
  textures.push(relief);
  // Nested basins, not an abrupt rim at the boundary of each walkable
  // district. Interpolate signed height samples in metres at four scales.
  const rings=[17,22,26,30,34,38,42,46,50,54,58,62,66,70,74,78,82,86,90,95,101,107,114,121,128];
  const segments=256,smooth=T.MathUtils.smoothstep;
  const mobile=matchMedia("(pointer:coarse)").matches;

  // Preserve the exact triangles used for placing the trees. Refine only
  // beyond them, where the former 30 m radial steps cut pyramids in the sky.
  const transition=rings.length;
  for(let d=131;d<335;d+=d<225?(mobile?5:3):(mobile?9:6))rings.push(d);
  rings.push(335);
  function cell(x,y){
    let h=Math.imul(x,374761393)+Math.imul(y,668265263);
    h=Math.imul(h^(h>>>13),1274126177);
    return ((h^(h>>>16))>>>0)/2147483648-1;
  }
  function terrain(x,y,size){
    x/=size;y/=size;
    const i=Math.floor(x),j=Math.floor(y),t=smooth(x-i,0,1),v=smooth(y-j,0,1);
    return (cell(i,j)*(1-t)+cell(i+1,j)*t)*(1-v)+(cell(i,j+1)*(1-t)+cell(i+1,j+1)*t)*v;
  }
  function forestFloor(x,z,d){
    const north=Math.hypot(Math.max(0,Math.abs(x)-38),Math.max(0,-z-104,z+61));
    const east=Math.hypot(Math.max(0,x-85,18-x),Math.max(0,z-13,-z-52));
    const west=Math.hypot(Math.max(0,-x-56,x+18),Math.max(0,z-13,-z-51));
    const reach=Math.min(north,east,west,d-19);
    // Keep the coarse outer triangles below both sidewalks even near
    // the tunnel portals where the normal foothills begin to rise.
    if(z>=20 && z<=82 && Math.abs(x)<113)return ground(x,z)-4;
    const low=ground(x,z)-3.9;
    const rise=smooth(reach,0,34),back=smooth(reach,18,144);
    // Long, dissected ridges. High-frequency variation stays below the
    // height of the foreground trees so the tree belt hides the transition.
    const spur=terrain(x,z,29),erosion=terrain(x+7,z-27,11);
    const channel=Math.abs(terrain(.67*x+.74*z,.74*x-.67*z,56));
    const foot=5+1.8*erosion+3.4*spur+1.08*terrain(x,z,5);
    const original=low+rise*(foot+6.4*channel)+back*(13+33*channel+9*spur+erosion*4)+smooth(d,146,280)*12;
    if(d<=128)return original;
    // Bend the watershed instead of stacking height grids with aligned
    // axes. Subordinate valleys become shallower towards their headwaters.
    const u=.82*x+.57*z+12*terrain(z-13,x,42);
    const v=.82*z-.57*x+8*terrain(x+52,z,27);
    const drain=Math.abs(terrain(u*.61,v,41));
    const fold=1-Math.abs(terrain(v*1.32,u+21,19));
    const summit=terrain(u*.69,v,59);
    const crag=terrain(u+v*.33,v-47,8.1)+.58*terrain(v*.74,u,4.4);
    const crest=low+37+summit*13+spur*5+fold*6-drain*13+crag*1.64;
    const blend=smooth(d,128,171);
    // The same crowns that supply the shading also break up the silhouette.
    const ix=Math.floor(x*.028*256)&255,iz=Math.floor(z*.028*256)&255;
    const tuft=relief.image.data[4*(ix+iz*256)+2]/255;
    return T.MathUtils.lerp(original,crest,.81*blend)-smooth(d,142,307)*(7+8*drain)
      +smooth(d,128,145)*((tuft-.5)*2.47+.39*terrain(u,v,2.6));
  }
  let previous=0,previousCount=0,timberStart=0;
  for(const [j,d] of rings.entries()){
    if(j%12===0)yield* checkpoint();
    const count=j<transition?segments:segments*(mobile?2:3);
    const start=positions.length/3;
    for(let i=0;i<count;i++){
      const a=i/count*2*Math.PI,c=Math.cos(a),s=Math.sin(a);
      // Ease from the garden's long rectangle to a circular mountain skyline.
      const oval=1/Math.pow((c/(22+d))**6+(s/(40+d))**6,1/6);
      const radius=T.MathUtils.lerp(oval,28+d,smooth(d,50,175));
      const x=c*radius,z=s*radius-18.55;
      const height=forestFloor(x,z,d);
      positions.push(x,height,z);
      uv.push(x/48,z/48);
    }
    // Stitch integer subdivisions to the parent edge with shared vertices.
    // The final sector wraps onto index zero on both rings.
    if(j){
      const factor=count/previousCount;
      for(let i=0;i<previousCount;i++){
        const a=previous+i,b=previous+(i+1)%previousCount,k=i*factor;
        const mid=Math.floor(factor/2);
        faces.push(a,b,start+k+mid);
        for(let q=0;q<factor;q++)
          faces.push(start+k+q,q<mid?a:b,start+(k+q+1)%count);
      }
    }
    if(d===114)timberStart=faces.length;
    previous=start;previousCount=count;
  }
  // Sample the triangles just generated, including the seam at angle zero.
  // The lawn and the slope intersect. Whichever is higher is the soil line.
  const base=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
  const density=mobile?.76:1;
  for(let j=2;j<24;j++){
    if(j%4===2)yield* checkpoint();
    const count=Math.ceil(density*(j<13?96:j<19?145:205));
    for(let i=0;i<count;i++){
      const a=Math.floor((i+rand())*segments/count);
      const k=(j*segments+a)*6+(rand()<.5?0:3);
      base.fromArray(positions,3*faces[k]);
      u.fromArray(positions,3*faces[k+1]);v.fromArray(positions,3*faces[k+2]);
      base.lerp(u.lerp(v,rand()),Math.sqrt(rand()));
      const {x,z}=base;
      if(avenueClearing(x,z) || inRavine(x,z) || district(x,z)>0 || z< -58 && z> -108 && Math.abs(x)<41 || inClearing(x,z))continue;
      const moisture=.5+.5*terrain(x,z,19);
      if(moisture<.24 && rand()<.53)continue;
      base.y=Math.max(soil(x,z),base.y)-.39;
      const altitude=smooth(base.y,14.,33.);
      const stature=6.1+2.94*moisture+1.23*terrain(x,z,8);
      plant(base,rand,stature*(1-.46*altitude),moisture);
    }
  }
  // A ragged margin beyond the migration clearing. Here the panoramic
  // hillside is still buried below the visible, more finely sampled terrace.
  yield* checkpoint();
  for(let band=0;band<4;band++){
    const n=(mobile?25:35)+band;
    for(let i=0;i<n;i++){
      const x=99*((i+rand())/n-.5),z=-108.5-rand()*2.81-band*3.72;
      base.set(x,soil(x,z)-.39,z);
      plant(base,rand,4.41+1.47*band+1.81*terrain(x,z,8),.5+.5*terrain(x,z,19));
    }
  }
  // A broken succession of shorter trees wraps the bare shoulders of
  // the wetland, behind the reeds and away from the grazers' paths.
  for(const side of [-1,1]){
    const n=mobile?21:36;
    for(let i=0;i<n;i++){
      const z=-67-(i+rand())*42/n,x=side*(39.6+rand()*5+1.04*Math.sin(.61*z));
      const wet=.5+.5*terrain(x,z,6);
      base.set(x,soil(x,z)-.27,z);
      plant(base,rand,1.7+3.95*wet+rand(),wet);
    }
  }
  // The western sports hall and glasshouse sit beside a large clearing.
  // Tuck a mixed-age windbreak outside its accessible perimeter, bridging
  // the strip between the cut turf and the distant canopy.
  for(const [x0,z0,x1,z1] of [[-57,14,-57,-53],[-56,-52,-28,-52]]){
    const n=Math.ceil(Math.hypot(x1-x0,z1-z0)*(mobile?.58:.84));
    for(let i=0;i<n;i++){
      const t=(i+rand())/n;
      const inset=rand()*6.2+.82*Math.sin(5*t*Math.PI);
      const x=x0+t*(x1-x0)-(x1===x0?inset:0),z=z0+t*(z1-z0)-(z1===z0?inset:0);
      const wet=.5+.5*terrain(x,z,7);
      if(mountainFloor(x,z,-3.8)!==null || (x< -43 && z< -51))continue;
      base.set(x,soil(x,z)-.24,z);
      plant(base,rand,2.41+2.31*wet+.51*inset+1.8*rand(),wet);
    }
  }
  // Allow the waterfall and the trail to read through a broken canopy.
  yield* checkpoint();
  const fir=generator(37531);
  for(let k=0;k<(mobile?440:740);k++){
    const x=-42-fir()*72,z=-49-fir()*72,y=mountainHeight(x,z);
    if(y<4 || mountainFloor(x,z,-2.85)!==null || (x> -81 && x< -43 && z> -75 && z< -58)
       || Math.hypot(x+83,z+80)<9.8 || (x> -80 && z> -81 && y>41))continue;
    const steep=Math.abs(mountainHeight(x+.75,z)-y)+Math.abs(mountainHeight(x,z+.75)-y);
    if(steep>2.15)continue;
    base.set(x,y-.47,z);
    plant(base,fir,(3.1+fir()*4.6)*(1-y*.007),.4+.5*fir());
  }
  // Smaller trees root on the exposed banks and around bridge footings.
  // They follow the cut terrain, never the buried lawn or the channel.
  for(let k=0;k<(mobile?420:810);k++){
    const x=-43-fir()*42,z=-49-fir()*48,y=mountainHeight(x,z);
    if(y<3 || mountainFloor(x,z,-1.8)!==null || (x< -69 && z> -74 && z< -60)
       || (x< -50 && z> -72.5 && z< -58 && y<21)
       || (x> -79 && z> -81 && y>43) || Math.hypot(x+83,z+80)<8)continue;
    if(Math.abs(mountainHeight(x+.47,z)-y)>1.8)continue;
    base.set(x,y-.21,z);
    plant(base,fir,1.56+fir()*2.63,.8);
  }
  // Broken bands of wind-pruned evergreens around the exposed ridge.
  // The summit sight cone, waterfall lip and stair landings stay clear.
  yield* checkpoint();
  const sapling=generator(26132);
  for(let k=0;k<86;k++){
    const a=sapling()*2*Math.PI,r=6+sapling()*18;
    const cx=-82+Math.sin(a)*r,cz=-78+Math.cos(a)*r*1.16;
    const stature=2.6+sapling()*3.7;
    for(let j=0;j<(mobile?4:6);j++){
      const x=cx+8*(sapling()-.5),z=cz+7*(sapling()-.5);
      const y=mountainHeight(x,z);
      if(y<9 || mountainFloor(x,z,-3.15)!==null || Math.hypot(x+83,z+80)<8.8 ||
         (x> -79 && Math.abs(z+67)<5) || (x> -71 && z> -75 && z< -58) ||
         (x> -79 && z> -75 && y>44))continue;
      const dx=mountainHeight(x+.36,z)-mountainHeight(x-.36,z);
      const dz=mountainHeight(x,z+.36)-mountainHeight(x,z-.36);
      const grade=Math.hypot(dx,dz);
      if(grade>2.64)continue;
      base.set(x,y-.55,z);
      plant(base,sapling,stature*(1-.20*grade)*(.84+.32*sapling()),.3+.43*sapling());
    }
  }
  // The far switchback sits below a weathered spur. Fir groups root
  // on the milder grades on either side of its bare shale ribs. Keep
  // this independent of the seed stream for the summit and the trail.
  const spur=generator(57523);
  for(let i=0;i<23;i++){
    const cx=-43-i*1.43,cz=-109.2-5.7*spur();
    const h=2.9+3.6*spur();
    for(let j=0;j<(mobile?4:6);j++){
      const x=cx+(spur()-.5)*5.2,z=cz+(spur()-.5)*5.9;
      const y=mountainHeight(x,z);
      if(y<5||mountainFloor(x,z,-3.5)!==null)continue;
      const dx=mountainHeight(x+.32,z)-mountainHeight(x-.32,z);
      const dz=mountainHeight(x,z+.32)-mountainHeight(x,z-.32);
      const grade=Math.hypot(dx,dz);
      if(grade>1.68)continue;
      base.set(x,y-.52,z);
      plant(base,spur,h*(1-.22*grade)*(.82+.32*spur()),.38+.43*spur());
    }
  }
  geom.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setIndex(faces);computeNormals(geom);
  const cover=woodedRelief(T,geom);
  textures.push(cover);
  yield* checkpoint();
  const woodland=yield* watershed(T,root,materials,textures,daylight,cover,geom,timberStart,generator(60691),mobile,soil,checkpoint);
  buildHighlands(T,root,materials,daylight,relief,mobile,invalidate,woodland);
  const mat=new T.MeshBasicMaterial({map:relief});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.uniforms.woodlandTop={value:cover};
    s.vertexShader=hillLight+"uniform vec3 gardenRay;varying vec3 hillNormal,hillPoint;varying float airDepth,litSlope;\n"+s.vertexShader
      .replace("#include <project_vertex>",`#include <project_vertex>
        litSlope=hillSun(position,gardenRay);hillPoint=position;hillNormal=normal;airDepth=length(mvPosition.xyz);
      `);
    weatherOverTerrain(s,daylight.uniforms.gardenWeather);
    s.fragmentShader=`
      ${forestAir}
      varying vec3 hillNormal,hillPoint;varying float airDepth,litSlope;
      uniform vec3 gardenLeaf,gardenRay,gardenSun,gardenSky;
      uniform float gardenSunPower,gardenAmbient,gardenNight;
      uniform vec4 gardenWeather;
    `+s.fragmentShader.replace("#include <map_fragment>",`
      // Tri-planar projection keeps bark and crown scale intact on steep
      // slopes. Three pitches separate notches, boughs and fine foliage.
      vec3 hn=normalize(hillNormal);
      vec3 weight=hn*hn;
      vec3 land=hillPoint*.028;
      vec4 detail=texture2D(map,land.xz*.39);
      vec4 canopy=weight.y*texture2D(map,land.xz)+weight.x*texture2D(map,land.zy)+weight.z*texture2D(map,land.xy);
      vec4 leaves=texture2D(map,land.xz*3.17+land.y*vec2(.76,.51));
      vec2 slope=.42*(canopy.rg-.5)+.63*(leaves.rg-.5);
      vec3 surface=normalize(hn+vec3(slope.x,.05,slope.y));
      float sun=max(0.,dot(surface,gardenRay));
      vec3 hue=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
      float family=clamp(.26*canopy.a+.43*detail.a+.31*leaves.a,0.,1.);
      vec3 woods=mix(vec3(.016,.041,.026),vec3(.084,.156,.058),family);
      woods=mix(woods,hue*dot(woods,vec3(.21,.72,.07)),.31);
      woods=mix(woods,vec3(.69,.76,.79),gardenWeather.z*.68);
      float openSky=.30+.27*detail.b+.25*canopy.b+.33*leaves.b;
      vec3 skyLight=mix(vec3(.72,.84,.94),gardenSky,.32)*gardenAmbient;
      vec3 direct=gardenSun*gardenSunPower*sun*(.32+.82*detail.b)*(.10+.90*litSlope);
      vec3 forest=woods*openSky*(skyLight*vec3(.44,.54,.62)+direct*1.09)*(1.-.58*gardenNight);
      forest+=vec3(.006,.012,.021)*openSky*gardenNight;
      // Cool scattered light collects in low passes. Maintain separation
      // between wetland, tree line and high crest as the camera rises.
      vec4 haze=woodlandAir(airDepth,hillPoint,gardenWeather,gardenSky,gardenNight);
      // Light fades quickly beneath the first stand. The edge of this
      // irregular shadow follows the varying crown height, not a ring.
      float edge=1.-smoothstep(15.,33.,hillPoint.y+6.*(detail.a-.5));
      forest*=mix(1.,.64+.42*detail.b+.39*canopy.b,smoothstep(67.,129.,airDepth));
      forest*=1.-.57*edge;
      diffuseColor.rgb=mix(forest,haze.rgb,haze.a);
    `);
  };
  materials.push(mat);
  const mesh=new T.Mesh(geom,mat);
  mesh.name="woodland-foothills";mesh.raycast=()=>{};
  root.add(mesh);
}
// A canopy break should show a succession of smaller crowns as the eye
// travels to the far watershed. Each swathe grows from an exact point of
// the mountain TIN. This remains in place during turns and reflections;
// no arrangement depends on the camera and nothing turns to face it.
function* watershed(T,root,materials,textures,daylight,cover,terrain,start,rand,mobile,soil,checkpoint){
  const canvas=document.createElement('canvas'),pitch=128;
  canvas.width=pitch*4;canvas.height=pitch*2;
  const ctx=canvas.getContext("2d");
  // Eight tree silhouettes assembled from overlapping whorls and shoots.
  // The lower tiers are occluded by the rosette above. Leave a soft edge
  // in the alpha channel for hardware minification across the valley.
  for(let k=0;k<8;k++){
    const pine=k>=5;
    ctx.save();ctx.translate(k%4*pitch,(k>>2)*pitch);
    ctx.beginPath();ctx.rect(4,4,pitch-8,pitch-8);ctx.clip();
    for(let i=0;i<63;i++){
      const t=(i+rand())/63,a=i*2.4;
      const r=(pine?.028+.89*(1-t)**1.19:.92*Math.sin(Math.PI*(.24+.75*t))**(.38+.053*k))*(.49+.58*rand());
      const x=64+51*r*Math.sin(a)+(pine?2:9)*Math.cos(5*t+k);
      const y=99-t*(pine?90:78+k*1.6)+12*r*Math.cos(a)+4*Math.sin(a*3+k);
      const light=(.54+.44*t)*(.54+.51*rand());
      for(let j=0;j<37;j++){
        const th=rand()*Math.PI*2,reach=Math.sqrt(rand());
        const w=reach*(pine?.085+1.14*(1-t):.73+.31*r+.10*Math.sin(t*21));
        const u=x+Math.cos(th)*w*(pine?17:14);
        const v=y+Math.sin(th)*w*10+(pine?6.1*w*w:2*w);
        const lum=Math.min(255,Math.round(232*light*(.44+rand()*.54+.46*(.5-.71*Math.sin(th)))));
        // Preserve the green-channel occlusion used on the high ridges.
        // The other channels carry the lateral and vertical inclinations
        // of each fan and its parent bough. Average the normals in the mip chain.
        const flank=(x-64)/59,shoulder=(66-y)/62;
        const right=.52*flank+.38*Math.cos(th)*reach+.12*Math.sin(a);
        const rise=.39*shoulder-.53*Math.sin(th)*reach+.11*Math.cos(a*1.7);
        ctx.fillStyle='rgb('+Math.round(128+118*right)+','+lum+','+Math.round(128+118*rise)+')';
        ctx.beginPath();ctx.ellipse(u,v,.78+3.1*rand(),.61+rand()*2.14,.7*Math.sin(th),0,Math.PI*2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);textures.push(map);
  map.premultiplyAlpha=true;
  const foliage=new T.MeshBasicMaterial({map,alphaTest:.43,side:T.DoubleSide,vertexColors:true});
  materials.push(foliage);
  foliage.name="distant-timber";
  foliage.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.uniforms.woodlandTop={value:cover};
    s.vertexShader=hillLight+`
      attribute vec2 crossAxis;
      varying vec3 crownSun;
      varying vec4 timberHaze;
      uniform vec3 gardenLeaf,gardenRay,gardenSun,gardenSky;
      uniform float gardenSunPower,gardenAmbient,gardenNight;
      uniform vec4 gardenWeather;
      attribute vec3 hillside;
      ${forestAir}
    `+s.vertexShader.replace("#include <color_vertex>",`
      #include <color_vertex>
      vec3 dir=normalize(hillside);
      float sun=dot(gardenRay,dir);
      float light=hillSun(position,gardenRay);
      // Project sunlight on the actual bough axes, including mirrored
      // stands. Its direction is independent of camera and view distance.
      crownSun=vec3(dot(gardenRay.xz,crossAxis),gardenRay.y,light);
      float crown=fract(uv.y*2.);
      float tint=clamp(dot(color,vec3(.21,.72,.07)),.0,.6);
      vec3 hue=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
      vec3 sap=mix(color,hue*tint,.27);
      float top=smoothstep(.37,.98,crown);
      sap=mix(sap,vec3(.69,.76,.79),gardenWeather.z*top*.78);
      vec3 sky=mix(vec3(.72,.84,.94),gardenSky,.32)*gardenAmbient;
      vec3 beam=gardenSun*gardenSunPower*max(.02,.78*sun+.32)*smoothstep(-.26,.38,sun);
      vColor.rgb=sap*(sky*(.34+.36*top)+beam*(.16+1.37*top)*(.075+.925*light))*(1.-.56*gardenNight);
      vColor.rgb+=vec3(.008,.016,.026)*gardenNight*(.7+.5*top);
      vec3 eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
      timberHaze=woodlandAir(length(eye),position,gardenWeather,gardenSky,gardenNight);
    `);
    weatherOverTerrain(s,daylight.uniforms.gardenWeather);
    s.fragmentShader="varying vec3 crownSun;uniform vec3 gardenSun;uniform float gardenSunPower;varying vec4 timberHaze;\n"+s.fragmentShader.replace("#include <map_fragment>",`
      vec4 patchTree=texture2D(map,vMapUv);
      diffuseColor.a*=patchTree.a;
      vec3 layer=patchTree.rgb/max(.01,patchTree.a);
      vec2 tilt=2.*layer.rb-1.;
      float sunlit=dot(tilt,crownSun.xy);
      float flank=crownSun.z*gardenSunPower;
      float shoot=smoothstep(.39,.91,layer.g+.32*sunlit);
      vec3 tint=mix(vec3(.086,.17,.27),vec3(1.63,1.40,1.15),layer.g);
      tint*=clamp(1.+1.6*flank*sunlit,.36,1.65);
      diffuseColor.rgb*=tint;
      diffuseColor.rgb+=vec3(.054,.054,.013)*gardenSun*flank*shoot*shoot;
    `).replace("#include <opaque_fragment>",`
      outgoingLight=mix(outgoingLight,timberHaze.rgb,timberHaze.a);
      #include <opaque_fragment>
    `);
  };
  const pos=terrain.attributes.position.array,norm=terrain.attributes.normal.array,idx=terrain.index.array;
  const v=new T.Vector3(),m=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const parts=()=>Array.from({length:8},()=>({p:[],n:[],uv:[],rgb:[],idx:[],axis:[]}));
  const outer=parts(),inner=parts(),sow=generator(3228219);
  for(let j=0;j<idx.length;j+=3){
    if(j%12288===0)yield* checkpoint();
    const near=j<start,bank=near?inner:outer;
    const seed=near?sow:rand;
    const A=3*idx[j],B=3*idx[j+1],C=3*idx[j+2];
    a.fromArray(pos,A);b.fromArray(pos,B);c.fromArray(pos,C);
    // Sample by projected area, so steep slopes keep a credible spacing
    // and the silhouettes never become regular rows at ring crossings.
    const area=.5*Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z));
    const n=Math.floor(area*(near?(mobile?.11:.157):(mobile?.082:.118))+seed());
    if(!n)continue;
    m.fromArray(norm,A).add(v.fromArray(norm,B)).add(v.fromArray(norm,C)).normalize();
    for(let i=0;i<n;i++){
      const r=Math.sqrt(seed()),t=seed();
      v.copy(a).multiplyScalar(1-r).addScaledVector(b,r*t).addScaledVector(c,r*(1-t));
      const {x,z}=v;
      // Do not seed the visitor's walks or the wetland. The rolling lawn
      // and the TIN overlap. Plant on whichever surface reaches daylight.
      if(avenueClearing(x,z) || inRavine(x,z))continue;
      let verge=1;
      if(near){
        const band=Math.min(
          Math.max(Math.abs(x)-36,z-30,-114-z),
          Math.max(-x-55,x+28,z-13,-z-52),
          Math.max(x-83,24-x,z-14,-z-53));
        if(band<.4)continue;
        const edge=1.8*Math.sin(.33*x+.25*z)+1.35*Math.sin(.57*z-.37*x);
        verge=T.MathUtils.smoothstep(band+edge,0,15);
        if(seed()>.55+.45*verge)continue;
        v.y=Math.max(v.y,soil(x,z));
      }
      const y=v.y;
      const aspect=Math.atan2(z+18.55,x);
      const batch=bank[Math.floor(4+aspect*4/Math.PI)&7],start=batch.p.length/3;
      const water=.5+.19*Math.cos(.17*x+.04*z)+.21*Math.sin(.21*z+.34*y)+.10*Math.sin(y*.49+x*.31);
      const pine=seed()<.22+.33*water;
      const stature=near?.42+.55*verge:1;
      const h=stature*(pine?1.31:1)*(2.52+seed()*3.57)*(.72+water*.54);
      const radius=h*(pine?.439:.752)*(.66+seed()*.73);
      const heading=aspect+(seed()-.5)*1.55,dx=Math.sin(heading),dz=-Math.cos(heading);
      const turn=seed()<.5?-1:1;
      const glade=(.38+.46*water+.22*seed())*(pine?.62:1);
      // Groups on a shared spur catch daylight together. Break up the
      // line of equally bright tips without spending another texture fetch.
      const exposure=T.MathUtils.smoothstep(.5+.28*Math.cos(.081*x+.185*z+.31*y)
        +.22*Math.sin(.32*x-.11*z+.21*y),.19,.84);
      const tone=(.71+.41*seed())*(near?.70+.24*verge:1)*(.59+.71*exposure);
      const tile=pine?5+Math.floor(seed()*3):Math.floor(seed()*5);
      const level=cover.image.data;
      const cell=Math.floor(x/3+128)+256*Math.floor((z+18.55)/3+128);
      level[cell]=Math.max(level[cell],Math.min(255,Math.round(24+2*(y+.73*h))));
      const X=Math.round(127*turn*dx),Z=Math.round(127*turn*dz);
      const red=(.013+glade*(.057+.045*exposure))*tone,green=(.045+glade*.114)*tone;
      const blue=(.034+.018*glade+.025*(1-exposure))*tone;
      for(let sign=-1;sign<=1;sign+=2){
        const u=sign*radius,incline=u*(m.x*dx+m.z*dz)*(near?.63:1);
        const px=x+u*dx,pz=z+u*dz;
        const nx=m.x*.82+sign*dx*.32,ny=m.y*.8+.28,nz=m.z*.82+sign*dz*.32;
        const s=((tile%4)+.5+sign*turn*.49)*.25,t=(tile>>2)+.019;
        batch.axis.push(X,Z,X,Z);
        batch.p.push(px,y-.48*h-.49*incline,pz,px,y+.94*h-.49*incline,pz);
        batch.n.push(nx,ny,nz,nx,ny,nz);
        batch.uv.push(s,t*.5,s,(t+.962)*.5);
        batch.rgb.push(red,green,blue,red,green,blue);
      }
      batch.idx.push(start,start+1,start+2,start+2,start+1,start+3);
    }
  }
  for(const bank of [inner,outer])for(const batch of bank){
    yield* checkpoint();
    const g=new T.BufferGeometry();
    g.setIndex(batch.idx);
    g.setAttribute("position",new T.Float32BufferAttribute(batch.p,3));
    g.setAttribute("crossAxis",new T.Int8BufferAttribute(batch.axis,2,true));
    g.setAttribute("hillside",new T.Float32BufferAttribute(batch.n,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(batch.uv,2));
    g.setAttribute("color",new T.Float32BufferAttribute(batch.rgb,3));
    const layer=new T.Mesh(g,foliage);
    layer.name=bank===outer?"distant-timber":"lower-montane-forest";
    layer.raycast=()=>{};root.add(layer);
  }
  return map;
}
