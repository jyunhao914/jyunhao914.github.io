import {paintFlora} from "./flora-atlas.js?v=blend135";
import {district} from "./garden-districts.js?v=herds133";
import {inClearing,verge,ridge} from "./ridge-habitat.js?v=herds133";
import {treeSway} from "./garden-occlusion.js?v=ridge132";
// Build a small linear-colour atlas from individual twigs, leaf pairs and their
// midribs. Each spray has open forks and a broken outline, even in its mipmaps.
function generator(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

function sprays(T){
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
  for(let tile=0;tile<4;tile++){
    ctx.setTransform(1,0,0,1,(tile%2)*size,(tile>>1)*size);
    const point=tile===3,mid=size*.5,lean=(rand()-.5)*90;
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
        const n=point?12:6+Math.round(rand()*5);
        for(let i=0;i<n;i++){
          const f=(i+rand()*.4)/n,c=bx+f*(tx-bx),d=by+f*(ty-by);
          const a=Math.atan2(ty-by,tx-bx)+(i%2?1:-1)*(.45+rand()*.92);
          const len=(point?33:18+tile*6)*(.58+.6*rand());
          leaf(c,d,a,len,point?.098:.334-tile*.037,value*(.71+.61*f));
        }
      }
    }
  }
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

const shared=new WeakMap();
function treeMaterials(T,root,materials,daylight,parkShadows){
  if(shared.has(root))return shared.get(root);
  const atlas=sprays(T);
  const leaves=new T.MeshBasicMaterial({map:atlas,alphaTest:.36,vertexColors:true,side:T.DoubleSide});
  leaves.addEventListener("dispose",()=>atlas.dispose());
  const bark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  materials.push(leaves,bark);
  for(const mat of [leaves,bark]){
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
      `+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vec2 q=position.xz+vec2(0.,19.);
        float edge=1.-smoothstep(55.,64.,max(abs(q.x),abs(q.y)));
        lamp=texture2D(pathLight,.5+q/128.).b*edge*gardenNight*exp(-.29*max(0.,position.y-.5));
        ${treeSway}
      `);
      if(mat===bark){
        s.vertexShader="attribute vec3 woodAxis; varying vec3 grainPoint,stemView;\n"+s.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\ngrainPoint=woodAxis;stemView=(modelViewMatrix*vec4(position,1.)).xyz;");
        s.fragmentShader=`
          varying vec3 grainPoint,stemView;
          varying float lamp;
          uniform float gardenNight;
          float seedWood(vec2 p){
            vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
            q+=dot(q,q.yzx+33.33);
            return fract((q.x+q.y)*q.z);
          }
          float grain(vec2 p){
            vec2 i=floor(p),f=fract(p);
            f=f*f*(3.-2.*f);
            return mix(mix(seedWood(i),seedWood(i+vec2(1,0)),f.x),
              mix(seedWood(i+vec2(0,1)),seedWood(i+1.),f.x),f.y);
          }
        `+s.fragmentShader.replace("#include <color_fragment>",`
          #include <color_fragment>
          vec3 p=grainPoint;
          vec2 knot=vec2(p.x+.56*p.z,p.y);
          float scale=length(fwidth(p));
          float patches=grain(knot*3.);
          float lichen=grain(vec2(p.z-.47*p.x,p.y)*5.2+patches*1.3);
          float bend=grain(vec2(p.x-p.z,p.y*.39)*14.);
          vec2 channels=p.xz*71.+2.39*patches+.95*lichen+.78*bend;
          float fibre=grain(vec2(channels.x+.46*channels.y,p.y*12.9));
          float split=grain(vec2(channels.y-.52*channels.x,p.y*10.1));
          float ridges=(.76*fibre+.62*split-.69)*(1.-smoothstep(.009,.055,scale));
          float flecks=grain(channels*2.06+vec2(p.y*94.,-p.y*109.))-.5;
          ridges+=flecks*(1.-smoothstep(.003,.014,scale))*.83;
          float moss=smoothstep(.58,.89,lichen+.20*flecks);
          float fine=1.-smoothstep(.002,.017,scale);
          float cork=grain(knot*vec2(193.,41.)+patches*3.2);
          float grooves=smoothstep(.52,.78,split+.26*lichen);
          diffuseColor.rgb*=1.+(.19-.33*grooves+.31*(cork-.5)*fine)*(1.-smoothstep(.017,.092,scale));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.154,.16,.104),moss*.54);
          diffuseColor.rgb*=.83+.31*patches+.11*lichen+.88*ridges;
        `).replace("#include <normal_fragment_maps>",`
          #include <normal_fragment_maps>
          // Follow the same cork furrows in relief as in colour. Attenuate
          // sub-pixel detail before differentiating to avoid glitter in motion.
          float relief=(.0047*ridges-.0022*grooves+.0019*cork)*fine;
          vec3 dx=dFdx(stemView),dy=dFdy(stemView);
          vec3 sx=cross(dy,normal),sy=cross(normal,dx);
          float det=dot(dx,sx);
          vec3 gradient=dFdx(relief)*sx+dFdy(relief)*sy;
          normal=normalize(normal-sign(det)*gradient/max(1e-9,abs(det)));
        `).replace("#include <opaque_fragment>",`
          outgoingLight+=diffuseColor.rgb*vec3(.117,.129,.14)*(1.-gardenNight);
          outgoingLight+=vec3(.007,.010,.015)*gardenNight;
          outgoingLight+=diffuseColor.rgb*vec3(1.,.65,.37)*lamp*1.84;
          #include <opaque_fragment>
        `);
      }else{
        s.vertexShader=s.vertexShader.replace("#include <color_vertex>",`
          #include <color_vertex>
          vec3 hue=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
          vec3 pigment=mix(color,hue*dot(color,vec3(.21,.72,.07)),.19);
          if(uv.x>.667){
            // The spring flush ripens into a bronze or green canopy. Only
            // in autumn does the yellow-red pigment dominate the whole tree.
            float autumn=smoothstep(.04,.23,gardenLeaf.r-gardenLeaf.g);
            float flush=smoothstep(.31,.57,gardenLeaf.g);
            vec3 mature=mix(pigment,vec3(.91,1.22,.43)*dot(color,vec3(.21,.72,.07)),flush*.33);
            float blush=smoothstep(.66,1.28,color.r/max(.002,color.g));
            vec3 autumnTint=mix(vec3(1.86,.91,.25),vec3(2.53,.34,.17),blush);
            vec3 copper=autumnTint*dot(color,vec3(.21,.72,.07));
            pigment=mix(mature,copper,autumn*(.59+.26*blush));
          }
          vec3 eye=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);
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
          vec3 sun=gardenSun*gardenSunPower*(.115+.89*light);
          // Light transmitted through thin leaves is warmer than light
          // reflected from their waxy surface. Keep the interior cool.
          sun+=vec3(1.47,1.16,.49)*gardenSunPower*through*(.42+1.08*top);
          sun*=.24+1.05*sky;
          ambient*=mix(vec3(.62,.72,.84),vec3(1.04,1.05,1.04),sky);
          pigment=mix(pigment,vec3(.7,.77,.83),gardenWeather.z*top*.66);
          vColor.rgb=pigment*(ambient+sun)*(.86-.37*gardenNight);
          vColor.rgb+=vec3(.061,.066,.053)*rim*light*gardenSunPower*(.31+.7*gardenWeather.y);
          vColor.rgb+=gardenNight*vec3(.024,.043,.059)*(.55+.68*top)*(.67+.55*light);
          vColor.rgb+=pigment*vec3(1.,.72,.46)*lamp*(1.17-.57*normal.y);
        `);
        s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`
          vec4 twig=texture2D(map,vMapUv);
          // When grazing a spray, thin out its edge before the mip level
          // averages neighbouring twigs into a single sharp streak.
          vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
          float face=abs(dx.x*dy.y-dx.y*dy.x)/max(.00000001,dot(dx,dx)+dot(dy,dy));
          float openness=smoothstep(.044,.214,face);
          vec3 tint=twig.rgb/max(.01,twig.a);
          // Warm luminous leaf faces, with cooler recesses inside the cluster.
          float wax=smoothstep(.28,.81,tint.g);
          // The plate already contains leaf-on-leaf occlusion. Retain the
          // blue skylight in deep folds instead of multiplying it out twice.
          tint=mix(tint,tint*vec3(.72,.8,.9)+vec3(.15,.17,.17),.8*(1.-wax));
          tint*=mix(vec3(.91,1.,1.12),vec3(1.28,1.19,.98),wax);
          diffuseColor*=vec4(tint,twig.a*(.32+.68*openness));
        `);
      }
    };
    mat.customProgramCacheKey=()=>mat===leaves?"grove-foliage":"grove-bark";
  }
  const kit={bark,leaves};shared.set(root,kit);
  return kit;
}

// Build continuous tapered stems, anchored twigs and rolled sprays in local
// metres. A tree's crown and all its limbs agree on each joint's wind weight.
export function treeBuilder(T,root,materials,daylight,parkShadows,forecourt=false){
  const V=T.Vector3,up=new V(0,1,0),east=new V(1,0,0),tau=2*Math.PI,rand=generator(forecourt?329:5021);
  const grain=generator(9371);
  const {bark,leaves}=treeMaterials(T,root,materials,daylight,parkShadows);
  const bank=()=>({p:[],n:[],uv:[],rgb:[],bend:[],idx:[]});
  const sections=new Map();
  function section(x,z){
    const key=forecourt?0:(x<0?0:1)+(z< -18?2:0);
    if(!sections.has(key))sections.set(key,{frame:bank(),crown:bank()});
    return sections.get(key);
  }
  function vertex(g,p,colour,tone,bend){
    g.p.push(p.x,p.y,p.z);
    g.rgb.push(colour.r*tone,colour.g*tone,colour.b*tone);
    g.bend.push(bend);
  }
  function limb(g,joints,sides,wood){
    const phase=grain()*tau;
    let left,distance=0;
    for(let i=0;i<joints.length;i++){
      const [point,radius,flex]=joints[i],first=g.bend.length;
      if(i)distance+=point.distanceTo(joints[i-1][0]);
      const axis=joints[Math.min(joints.length-1,i+1)][0].clone().sub(joints[Math.max(0,i-1)][0]).normalize();
      if(!left)left=axis.clone().cross(Math.abs(axis.y)>.9?east:up).normalize();
      else left.addScaledVector(axis,-left.dot(axis)).normalize();
      const across=left.clone().cross(axis);
      for(let k=0;k<sides;k++){
        const a=tau*k/sides,groove=Math.sin(5*a+phase+.36*i)+.36*Math.sin(9*a-phase);
        const r=radius*(1+.075*groove);
        const p=point.clone().addScaledVector(left,r*Math.cos(a)).addScaledVector(across,r*Math.sin(a));
        vertex(g,p,wood,.82+groove*.065+.12*grain(),flex);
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
  function spray(g,base,tip,width,roll,tile,coat,tone,center,flex,fine=false){
    // Short shoots near the trunk carry smaller leaf pairs. Keep the width
    // proportional so the leaflet pattern never smears sideways.
    width=Math.min(width,tip.distanceTo(base)*1.22);
    const axis=tip.clone().sub(base).normalize();
    const side=axis.clone().cross(up).normalize().applyAxisAngle(axis,roll);
    const arch=axis.clone().cross(side).multiplyScalar(width*(tile>3?.09+rand()*.083:.11+rand()*.18));
    const j=g.bend.length,left=tile>3?2:tile%2,bottom=1-(tile>3?tile-4:tile>>1),flip=rand()<.5;
    const rows=tile>3?3:fine?2:1;
    // Bend each shoot asymmetrically without changing the pivot at the
    // bud. Keep the distant crown on the same four triangles.
    const curl=Math.sin(base.x*34.06+tip.y*17.82+tip.z*9.36);
    const twist=tile>3?Math.sin(base.x*31+tip.z*21)*.28:.0;
    for(let row=0;row<=rows;row++)for(let i=-1;i<=1;i++){
      const f=row/rows,mid=row>0 && row<rows;
      const p=base.clone().lerp(tip,f).addScaledVector(side,width*i*(mid?.56:.45));
      if(i)p.addScaledVector(arch,(.44+f*.75)*(1.+.36*curl*i));
      p.addScaledVector(side,curl*width*f*f*.083);
      if(mid)p.y+=width*(tile>3?.045:.085);
      if(tile>3){
        p.y-=width*f*f*(.18+twist*.5);
        p.y+=i*width*twist*f;
      }
      const normal=p.clone().sub(center).multiplyScalar(.5);
      normal.addScaledVector(axis,.28).addScaledVector(side,i*.53);
      normal.y+=.37+(mid?.31:0)+twist*i;normal.normalize();
      const brightness=(.51+.65*f)*(.88+rand()*.22);
      vertex(g,p,coat,tone*brightness,flex+(1-flex)*f);
      g.n.push(normal.x,normal.y,normal.z);
      g.uv.push((left+.5+i*(flip?-.498:.498))/3,(bottom+.003+f*.994)*.5);
      if(i>-1 && row){
        const n=g.bend.length-1;
        g.idx.push(n-4,n-1,n-3,n-3,n-1,n);
      }
    }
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
    limb(frame,trunk,13,wood);
    for(let i=0;i<6;i++){
      const dir=horizontal(angle+i*2.4),end=base.clone().addScaledVector(dir,gaugeBase*(3.9+branch()*2));
      end.y-=.045;
      const mid=base.clone().lerp(end,.46);mid.y+=.015;
      limb(frame,[[trunk[1][0],.054,0],[mid,.03,0],[end,.01,0]],5,wood);
    }
    // Bearing, spread and terminal height are independent. This creates
    // cantilevered boughs instead of a ball repeated at every trunk.
    const arms=[[3,3.29,.94,.52],[4,.42,.91,.63],[4,-1.3,.77,.55],
      [5,2.07,.69,.565],[6,-.49,.93,.735],[6,1.11,.71,.69],
      [7,-2.37,.71,.756],[7,2.50,.78,.817],[8,.8,.52,.901],
      [8,-1.28,.42,.859],[9,2.4,.32,.937],[9,.04,.31,.965]];
    // Copper Japanese maple at the rock basin. A shaded branch carries
    // older olive leaves while the exposed tips flush a much lighter bronze.
    const palette=front?[0x854336,0xa6442c,0x935239,0x7d4936,0x916133]:
      west?[0x708048,0x8b8945,0x728e58,0x567446,0x748547]:
        [0x637a40,0x7d8646,0x90843d,0x577248,0x898340];
    const lightTip=new T.Color(front?0xc67132:0x9db753);
    const basal=new T.Color(front?0x685137:0x3d6a42);
    for(const [joint,bearing,reach,rise] of arms){
      const [start,gauge,flex]=trunk[joint];
      const direction=angle+bearing+(branch()-.5)*.38;
      const dir=horizontal(direction),tangent=horizontal(direction+1.57);
      const end=start.clone().addScaledVector(dir,r*reach*(.87+.19*branch()));
      end.y=base.y+h*(rise+(branch()-.5)*.052);
      const elbow=start.clone().lerp(end,.28).addScaledVector(tangent,r*(branch()-.5)*.22);
      elbow.y+=scale*(.05+.17*branch());
      const knuckle=elbow.clone().lerp(end,.52).addScaledVector(tangent,r*(branch()-.5)*.19);
      knuckle.y+=scale*.051;
      const girth=Math.max(.009,gauge*.72);
      limb(frame,[[start,girth,flex],[elbow,.69*girth,.27],[knuckle,.41*girth,.40],[end,.004,.55]],8,wood);
      const coat=new T.Color(palette[Math.floor(branch()*palette.length)]);
      const count=reach>.6?9:6;
      for(let k=0;k<count;k++){
        const t=(k+.4)/(count-.6),left=(k%2?1:-1);
        const bud=t<.5?elbow.clone().lerp(knuckle,t*2):knuckle.clone().lerp(end,2*t-1);
        const az=direction+left*(.59+1.06*branch()),twigDir=horizontal(az);
        const extension=r*(.132+branch()*.145)*(1-.42*t);
        const twig=bud.clone().addScaledVector(twigDir,extension);
        twig.y+=scale*(.087+.19*branch()-.086*t);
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
          const size=scale*(.324+.205*branch())*(.88+.19*t);
          blush.copy(colour).lerp(lightTip,.58*t*f);
          const leafTip=leafRoot.clone().addScaledVector(horizontal(az+sign*(1.45-.96*f)*(.75+.45*branch())),size);
          leafTip.y+=size*((branch()-.5)*.66+.32-.79*f);
          const tone=(.57+rise*.65)*(.63+.65*branch())*(.81+.36*t);
          spray(crown,leafRoot,leafTip,size,(branch()-.5)*2.05,4+(m%2),blush,tone,center,flexAtNode,true);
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
    const {frame,crown,stem,wood,coat,base}=host;
    const at=base.y+1.31;
    const i=stem.findIndex(j=>j[0].y>=at);
    const from=stem[i-1][0],to=stem[i][0];
    const start=from.clone().lerp(to,(at-from.y)/(to.y-from.y));
    const rest=base.clone().add(new V(.66,1.63,-.86));
    const p=(x,y,z)=>rest.clone().add(new V(x,y,z));
    const shoulder=start.clone().lerp(rest,.53).add(new V(-.085,.06,-.055));
    const fork=p(.40,.04,-.07),end=p(.96,.28,-.16);
    limb(frame,[[start,.112,0],[shoulder,.079,0],[p(-.22,0,.026),.051,0],
      [rest,.042,0],[p(.18,0,-.022),.037,0],[fork,.031,0],
      [p(.65,.163,-.058),.022,.05],[end,.004,.15]],13,wood);
    // Keep a firm span between the two forks, with sprays at the tips.
    for(const [origin,mid,tip] of [[fork,p(.54,.17,.13),p(.68,.42,.35)],
      [shoulder,p(-.46,.22,.09),p(-.58,.41,.06)],[fork,p(.58,-.06,-.2),p(.82,-.07,-.31)]]){
      limb(frame,[[origin,.024,0],[mid,.012,.04],[tip,.003,.18]],8,wood);
      for(let j=0;j<4;j++){
        const dir=j%2?-1:1;
        const bud=mid.clone().lerp(tip,j/4);
        const leaf=bud.clone().add(new V(dir*(.15+.034*j),.11-.05*j,.12*dir));
        spray(crown,bud,leaf,.21,.37*dir,j%3,coat,.69,origin,.15,true);
      }
    }
    return rest.addScaledVector(up,.042);
  }
  function plant(x,y,z,h,r,kind,depth,food=null){
    const specimen=forecourt,near=depth<8,far=depth>21,cedar=kind==="cedar",willow=kind==="willow";
    const {frame,crown}=section(x,z);
    const phase=rand()*tau,thick=h*(specimen?.033:.015+rand()*.008);
    const base=new V(x,y,z),foot=new V(x,y-(far?1:.35),z);
    const wood=new T.Color(specimen?0x746c5d:0x685d4c).multiplyScalar(.76+rand()*.36);
    const coat=new T.Color(cedar?0x526c4c:willow?0x7a904d:specimen?0x648043:palette[Math.floor(rand()*palette.length)]);
    coat.multiplyScalar(.81+rand()*.37);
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
        limb(frame,[[hip,thick*.61,0],[mid,thick*.46,0],[end,.027,0]],specimen?7:4,wood);
      }
    }
    const leaders=cedar||far?1:specimen?3:rand()<.6?2:1;
    let firstShoulder;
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
      if(k===0)firstShoulder=shoulder;
      const offset=specimen ? .24*k : 0;
      const start=offset?fork.clone().lerp(firstShoulder,offset):fork;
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
      limb(frame,trunk,specimen?(k===0?19:11):near?7:4,wood);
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
        limb(frame,bough,specimen?6:near?4:3,wood);
        const level=(tip.y-base.y)/h,light=(.43+.78*level)*(.74+rand()*.49);
        const shoots=specimen?5:near?2:1;
        for(let n=0;n<shoots;n++){
          const u=shoots===1?1:.24+.76*n/(shoots-1);
          const side=(n%2?-1:1)*(.45+rand()*.51);
          const bud=elbow.clone().lerp(tip,u);
          if(shoots>1){
            const fork=bud.clone();
            bud.addScaledVector(turn,r*side*(specimen?.22:.18)).addScaledVector(dir,r*.12);
            bud.y+=r*(rand()*.23-.04);
            limb(frame,[[fork,specimen?.021:.013,.38+.17*u],[bud,.004,.71]],3,wood);
          }
          const fans=specimen?4:near?3:far?3:5;
          for(let m=0;m<fans;m++){
            const az=a+2.4*m+3*side+rand()*.77,reach=horizontal(az);
            const leafSize=(specimen?.335:near?.536:far?.89:.737)*r*(.81+rand()*.38);
            const end=bud.clone().addScaledVector(dir,leafSize*.24).addScaledVector(reach,leafSize*.63);
            end.y+=leafSize*(willow?-.97+rand()*.48:cedar?-.67+rand()*.96:-.36+rand()*1.34);
            const tile=cedar?3:willow?2:Math.floor(rand()*3);
            spray(crown,bud,end,leafSize*1.18,(rand()-.5)*Math.PI,tile,coat,light*(.78+.38*rand()),center,shoots===1?.55:.71,specimen);
          }
        }
      }
      const count=specimen?9:cedar?9:6;
      for(let i=0;i<count;i++){
        const f=i/(count-1),az=phase+i*2.4;
        const bud=(near?shoulder:fork).clone().lerp(leader,.58+.42*f);
        const rise=h*(.115+rand()*.083);
        const target=bud.clone().addScaledVector(horizontal(az),r*(.19+.2*rand()));
        target.y+=rise;
        spray(crown,bud,target,r*(cedar?.84:.68),(rand()-.5)*Math.PI,cedar?3:i%3,coat,.81+.35*f,center,.24+.08*f,specimen);
      }
    }
  }
  function finish(){
    for(const {frame,crown} of sections.values())for(const g of [frame,crown]){
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(g.p,3));
      geo.setAttribute("color",new T.Float32BufferAttribute(g.rgb,3));
      geo.setAttribute("bend",new T.Float32BufferAttribute(g.bend,1));
      geo.setIndex(g.idx);
      if(g===crown){
        geo.setAttribute("normal",new T.Float32BufferAttribute(g.n,3));
        geo.setAttribute("uv",new T.Float32BufferAttribute(g.uv,2));
      }else{
        geo.setAttribute("woodAxis",new T.Float32BufferAttribute(g.uv,3));
        geo.computeVertexNormals();
      }
      geo.computeBoundingSphere();geo.boundingSphere.radius+=.45;
      const mesh=new T.Mesh(geo,g===crown?leaves:bark);
      mesh.name=g===crown?"woodland-canopy":"woodland-branches";
      mesh.raycast=()=>{};
      root.add(mesh);
    }
  }
  return {plant,finish,spray,section,palette,lowBranch,limb};
}

export function buildGrove(T,root,{materials,textures,daylight,parkShadows,barrier,ground,trees,invalidate}){
  const V=T.Vector3,up=new V(0,1,0),tau=Math.PI*2,rand=generator(730741);
  const {plant,finish,spray,section,palette,lowBranch,limb}=treeBuilder(T,root,materials,daylight,parkShadows);
  paintFlora(shared.get(root).leaves.map,"canopy",invalidate);
  const occupied=[];
  // Reserve the gaps behind the adult for the wider track of its calf.
  const reserved=(x,z)=>district(x,z)>0||inClearing(x,z)||(Math.abs(x)<17 && z< -81 && z> -100);
  // Keep the Japanese maples separate from the outer tree belt so that
  // the existing woodland's seeded planting scheme stays intact.
  const garden=treeBuilder(T,root,materials,daylight,parkShadows,true);
  for(const [x,z,height,radius,kind] of [[7.07,9.32,3.23,1.71,"maple"],
      [9.61,-23.77,3.08,1.95,"maple"],[10.33,-29.83,4.36,1.71,"cedar"],
      [23.48,-30.22,4.56,2.41,"willow"],[-8.85,1.87,3.16,1.91,"maple"]]){
    trees.push({x,z,radius,height});
    garden.plant(x,ground(x,z),z,height,radius,kind,0);
    barrier(x,z,.48,.48);
  }
  garden.finish();
  for(const [inner,outer,spacing,count] of [[0,9,5.3,51],[9,22,5.7,120],[22,40,7.6,122]]){
    for(let i=0,n=0;i<count*24 && n<count;i++){
      const x=(rand()*2-1)*(21.7+outer),z=-18.55+(rand()*2-1)*(39.55+outer);
      const d=Math.max(Math.abs(x)-21.7,z-21,-58.1-z);
      if(d<inner || d>outer || (x> -4.9 && x<.1 && z>16 && z<35) ||
        (Math.abs(x)<6 && z> -63 && z< -55) || (x>6 && x<27 && z> -34 && z< -20))continue;
      if(occupied.some(p=>(x-p.x)**2+(z-p.z)**2<spacing**2))continue;
      occupied.push({x,z});n++;
      const cedar=rand()<(inner?.22:.09),slender=rand()<.14;
      const height=(5.7+rand()*6.2)*(inner?1.07:.9)*(cedar?1.24:1);
      const radius=height*(cedar?.2:slender?.27:.34+rand()*.123);
      if(reserved(x,z))continue;
      if(verge(x,z)){
        const h=1.32+.14*height;
        plant(x,ground(x,z),z,h,h*.56,"sapling",32);
        trees.push({x,z,radius:h*.56,height:h});
        continue;
      }
      trees.push({x,z,radius,height});
      if(Math.abs(x)<27 && z>=-64 && z<28)barrier(x,z,height*.056,height*.056);
      plant(x,ground(x,z),z,height,radius,cedar?"cedar":"oak",d);
    }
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
  // Scatter low growth along the first slopes so that a line of crowns,
  // not a hard change of material, meets the detailed stand of trees.
  foothills(T,root,materials,textures,daylight,ground,(base,rnd)=>{
    if(inClearing(base.x,base.z)||district(base.x,base.z)>0)return;
    const {crown}=section(base.x,base.z);
    const coat=new T.Color(palette[Math.floor(rnd()*palette.length)]).lerp(new T.Color(0x74805c),.4);
    const h=3.4+rnd()*3.3,phase=tau*rnd();
    const center=base.clone().addScaledVector(up,.45*h);
    base.y-=h*.48;
    for(let i=0;i<4;i++){
      const a=phase+2.4*i;
      const tip=base.clone().add(new V(Math.sin(a)*h*.66,h*(.88+rnd()*.4),Math.cos(a)*h*.66));
      spray(crown,base,tip,h*1.49,Math.sin(a),i%3,coat,.76+rnd()*.42,center,.02);
    }
  });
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
  // A tapered, buttressed trunk with whorls of fine, drooping fronds.
  // Uneven spacing keeps the view from the south bank open.
  for(let i=0;i<18;i++){
    const a=.13+i*.161,dx=7.87+1.25*rand(),dz=4.65+rand();
    const x=40+dx*Math.cos(a),z=-2-dz*Math.sin(a),h=6+5*rand();
    const {frame,crown}=section(x,z),wood=new T.Color(0x825640);
    const leaf=new T.Color([0xaf5726,0xc48030,0x9c4726,0xa48433,0xbb6e31][i%5]);
    const center=new V(x,h*.6,z);
    const axis=t=>new V(x+.23*t*Math.sin(i),h*t,z+.28*t*Math.cos(i));
    limb(frame,[[-.045,.46],[.01,.24],[.09,.16],[.44,.098],[.77,.057],[1,.012]]
      .map(([t,r])=>[axis(t),r,t*.04]),10,wood);
    barrier(x,z,.46,.46);trees.push({x,z,height:h,radius:1.65});
    for(let j=0;j<83;j++){
      const f=.19+.79*(j+rand())/83,theta=j*2.4+rand()*.4;
      const r=(1.08+.94*rand())*(1.1-f)*1.36;
      const dir=new V(Math.cos(theta),0,Math.sin(theta)),side=new V(-dir.z,0,dir.x);
      const b=axis(f),tip=b.clone().addScaledVector(dir,r);tip.y+=.48*f+.11*rand();
      const mid=b.clone().lerp(tip,.55);mid.y-=.13;
      limb(frame,[[b,.025,0],[mid,.014,.02],[tip,.004,.06]],4,wood);
      for(let k=-2;k<=2;k++){
        const base=b.clone().lerp(tip,.18+rand()*.34);
        const end=tip.clone().addScaledVector(side,k*r*.23);end.y+=rand()*.61-.24;
        spray(crown,base,end,.58+rand()*.37,k*.63,2,leaf,.78+rand()*.37,center,.05,true);
      }
    }
  }
  for(let i=0;i<40;i++){
    const x=i<22?84+rand()*4:24+rand()*56,z=i<22?10-i*2.78:11.5+rand()*2.4;
    plant(x,ground(x,z),z,5+rand()*5,2+rand()*2.2,"oak",30);
  }
  finish();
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

function foothills(T,root,materials,textures,daylight,ground,plant){
  // Keep the distant ridges independent of changes to the paths and trees.
  let state=20364;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const geom=new T.BufferGeometry(),positions=[],uv=[],faces=[];
  const relief=crownRelief(T,rand);
  textures.push(relief);
  const rings=[17,22,26,30,34,38,42,46,50,55,60,66,72,80,90,102,115,128,143,158,174,189,206,222,242,263,282,305,335];
  const segments=160,smooth=T.MathUtils.smoothstep;
  for(const [j,d] of rings.entries()){
    for(let i=0;i<segments;i++){
      const a=i/segments*2*Math.PI,c=Math.cos(a),s=Math.sin(a);
      // Ease from the garden's long rectangle to a circular mountain skyline.
      const oval=1/Math.pow((c/(22+d))**6+(s/(40+d))**6,1/6);
      const radius=T.MathUtils.lerp(oval,28+d,smooth(d,50,175));
      const x=c*radius,z=s*radius-18.55;
      const edge=smooth(d+3*Math.sin(x*.27+z*.14)+2*Math.cos(z*.4),26,64);
      const ridge=.47+.25*Math.sin(x*.041+z*.026)+.19*Math.cos(z*.053-x*.017)+.09*Math.sin(13*a);
      const shoulder=2*Math.sin(.16*x+.045*z)+1.4*Math.sin(.17*z-.084*x);
      const rise=smooth(d,74,233)*(13+22*ridge)+smooth(d,32,82)*5;
      // Keep the distant forest floor beneath the open feeding terraces.
      const clearing=smooth(-z,61,70)*(1-smooth(-z,105,120))*(1-smooth(Math.abs(x),39,51));
      const height=ground(x,z)-4+(1-district(x,z))*(1-clearing)*edge*(8+shoulder+4*ridge+rand()*1.8+rise);
      positions.push(x,height,z);
      uv.push(x/48,z/48);
      if(j){
        const from=(j-1)*segments+i,next=(j-1)*segments+(i+1)%segments;
        faces.push(from,next,from+segments,from+segments,next,next+segments);
      }
    }
  }
  for(const row of [5,6,7,8])for(let i=0;i<segments;i++){
    if(rand()>.61)continue;
    const j=row*segments+i;
    const p=new T.Vector3().fromArray(positions,3*j);
    const q=new T.Vector3().fromArray(positions,3*(j+segments));
    plant(p.lerp(q,rand()),rand);
  }
  geom.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setIndex(faces);geom.computeVertexNormals();
  const mat=new T.MeshBasicMaterial({map:relief});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.vertexShader="varying vec3 hillNormal;varying float airDepth;\n"+s.vertexShader
      .replace("#include <project_vertex>",`#include <project_vertex>
        hillNormal=normal;airDepth=length(mvPosition.xyz);
      `);
    s.fragmentShader=`
      varying vec3 hillNormal;varying float airDepth;
      uniform vec3 gardenLeaf,gardenRay,gardenSun,gardenSky;
      uniform float gardenSunPower,gardenAmbient,gardenNight;
      uniform vec4 gardenWeather;
    `+s.fragmentShader.replace("#include <map_fragment>",`
      vec4 detail=texture2D(map,vMapUv*.32);
      vec4 canopy=texture2D(map,vMapUv+.047*detail.rg);
      vec4 leaves=texture2D(map,vMapUv*3.4);
      vec2 slope=canopy.rg*2.-1.;
      vec3 surface=normalize(hillNormal+vec3(slope.x,.14,slope.y)*.79);
      float sun=max(0.,dot(surface,gardenRay));
      vec3 hue=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
      vec3 woods=mix(vec3(.036,.078,.043),vec3(.143,.181,.056),.64*canopy.a+.36*detail.a);
      woods=mix(woods,hue*dot(woods,vec3(.21,.72,.07)),.42);
      woods=mix(woods,vec3(.69,.76,.79),gardenWeather.z*.68);
      vec3 skyLight=mix(vec3(.72,.84,.94),gardenSky,.45)*gardenAmbient;
      vec3 direct=gardenSun*gardenSunPower*(.08+sun);
      float openness=(.14+.87*canopy.b+.13*detail.b)*(.52+.74*leaves.b);
      vec3 forest=woods*openness*(skyLight*.68+direct)*(1.-.58*gardenNight);
      forest+=vec3(.009,.016,.024)*openness*gardenNight;
      float haze=smoothstep(96.,365.,airDepth)*smoothstep(72.,155.,length(vMapUv*48.+vec2(0.,18.55)));
      // Air between the tree belt and the back ridges separates the
      // treetops from the skyline, even at the lower orbit angles.
      float valley=smoothstep(48.,104.,airDepth)*smoothstep(72.,118.,length(vMapUv*48.+vec2(0.,18.55)));
      diffuseColor.rgb=mix(forest,gardenSky*.74,.69*haze+.22*valley*(1.-haze));
    `);
  };
  materials.push(mat);
  const mesh=new T.Mesh(geom,mat);
  mesh.name="woodland-foothills";mesh.raycast=()=>{};
  root.add(mesh);
}
