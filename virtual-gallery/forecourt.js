import {roost} from "./dovecote-site.js?v=path178";
import {bankSoil} from "./bank-flora.js?v=nature200";
import {districtPath,district} from "./garden-districts.js?v=ground183";
import {herd,ridge} from "./ridge-habitat.js?v=light138";
import {shrubSway} from "./garden-occlusion.js?v=nature200";
import {stream} from "./perimeter-garden.js?v=nature200";

// Nine linear-intensity masks for the finest details on the stems. Each is
// draped over a curved shoot, rooted in the garden, never facing the camera.
function shootAtlas(T,rand){
  const canvas=document.createElement("canvas");
  const size=256;
  canvas.width=size*3;canvas.height=size*4;
  const ctx=canvas.getContext("2d");
  // Three cultivated shade leaves. Veins fan away from a pale central
  // rib and rejoin at an arch inside the margin. Their pigmented fields
  // travel with the blade, even at grazing angles and under wind.
  let pigment=34061;
  const speck=()=>((pigment=(Math.imul(pigment,1664525)+1013904223)>>>0)/4294967296);
  for(let j=0;j<3;j++){
    ctx.save();ctx.translate(size*j,0);
    ctx.beginPath();ctx.rect(0,0,size,size);ctx.clip();
    const base=ctx.createLinearGradient(0,0,size,0);
    for(const [u,ink] of [[0,"#d0c388"],[.062,"#939775"],[.34,"#a0a493"],[.47,"#828875"],
      [.5,"#9ca784"],[.54,"#bfc0a5"],[.73,"#abb19e"],[.96,"#858974"],[1,"#c9c18d"]])
      base.addColorStop(u,ink);
    ctx.fillStyle=base;ctx.fillRect(0,0,size,size);
    // Broad pigment variation and smaller patches of paler cells. This
    // uses a private seed so the placement of the beds never changes.
    for(const n of [7,18,48,128]){
      const tile=document.createElement("canvas"),pen=tile.getContext("2d");
      tile.width=n;tile.height=n;
      const img=pen.createImageData(n,n);
      for(let i=0;i<img.data.length;i+=4){
        const v=speck()*244;
        img.data.set([v,v*.92+16,134+.46*v,255],i);
      }
      pen.putImageData(img,0,0);
      ctx.globalAlpha=n<24?.29:.129;ctx.drawImage(tile,0,0,size,size);ctx.globalAlpha=1;
    }
    for(const sign of [-1,1]){
      for(let n=0;n<13;n++){
        const a=28+n*20+speck()*7;
        const reach=sign*(96+speck()*28),rise=61+48*speck()+17*j;
        for(const [dy,lineWidth,ink] of [[2,4,"#343f211f"],[.5,1.8,"#363a264f"],[-1,1.37,"#fce99464"]]){
          ctx.beginPath();ctx.moveTo(128,a+dy);
          ctx.bezierCurveTo(128+reach*.56,a+dy-rise*.41,128+reach*.89,a+dy-rise*.51,128+reach,a+dy-rise);
          ctx.lineWidth=lineWidth;ctx.strokeStyle=ink;ctx.stroke();
        }
      }
    }
    ctx.fillStyle="#49503370";ctx.fillRect(124,0,4,size);
    ctx.fillStyle="#e2d69e";ctx.beginPath();ctx.moveTo(127,0);
    ctx.lineTo(131,size);ctx.lineTo(125,size);ctx.fill();
    ctx.restore();
  }
  ctx.translate(0,size);

  const gray=l=>"rgb("+l+","+l+","+l+")";
  const line=(x,y,u,v,w,c)=>{
    ctx.strokeStyle=c;ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  };
  function blade(x,y,dx,dy,w,l){
    const u=x+dx,v=y+dy;
    const bend=(rand()-.5)*w*.9;
    // Split the lamina down its central vein so oblique light picks up its fold.
    for(const side of [1,-1]){
      const t=bend+w*side;
      ctx.fillStyle=gray(Math.round(l*(side>0?.71:1)));
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+dx*.28+dy*t,y+dy*.28-dx*t,x+dx*.72+dy*t*.83,y+dy*.72-dx*t*.83,u,v);
      ctx.lineTo(x+dx*.48+dy*bend*.57,y+dy*.48-dx*bend*.57);
      ctx.fill();
    }
    line(x,y,x+.78*dx,y+.78*dy,.75,gray(l*.84));
  }
  for(let tile=0;tile<9;tile++){
    ctx.save();
    ctx.translate(size*(tile%3),size*Math.floor(tile/3));
    ctx.beginPath();ctx.rect(3,3,250,250);ctx.clip();
    if(tile<3){
      const lean=(rand()-.5)*34;
      line(128,253,128+lean,26,3.4,"#7b5d3d");
      for(let j=0;j<13;j++){
        const t=j/13,side=j%2?1:-1;
        const x=128+lean*t,y=228-184*t;
        const dx=side*(.5+rand()*.48)*(94-30*t*t),dy=-22-37*rand()*(1-t);
        line(x,y,x+dx,y+dy,1.9,"#7f6f49");
        for(let k=0;k<9;k++){
          const f=(k+rand())/9,a=Math.atan2(dy,dx)+(k%2?1:-1)*(.47+.91*rand());
          const len=tile===1?21+rand()*25:16+rand()*20;
          blade(x+dx*f,y+dy*f,len*Math.cos(a),len*Math.sin(a),[.32,.19,.42][tile],(.4+.55*rand())*(169+80*f));
        }
      }
      blade(128+lean,33,-8,-27,.22,221);
    }else if(tile===3){
      line(128,253,128,14,3.6,"#97968b");
      for(let j=0;j<34;j++){
        const f=j/34,sign=j%2?1:-1;
        const dx=sign*(.89+.11*rand())*(64+55*Math.sin(f*Math.PI))*(1-f*f);
        blade(128,227-f*196,dx,-18-rand()*24,.113,145+102*rand());
      }
      blade(128,42,3,-35,.29,181);
    }else if(tile<6){
      const rush=tile===5;
      const n=rush?6:18;
      for(let i=0;i<n;i++){
        const a=(i+rand())/n*2-1,x=128+a*39,u=128+a*114;
        const y=9+rand()*97+65*a*a,w=rush?5+rand()*5:.9+rand()*2.24;
        const l=87+165*rand(),elbow=x+(u-x)*(.22+rand()*.47);
        const h=y-42*a*a;
        ctx.beginPath();ctx.moveTo(x-w,253);
        ctx.bezierCurveTo(x-w*1.45,162,elbow-w,h,u,y);
        ctx.bezierCurveTo(elbow+w,h+2,x+w,169,x+w,253);
        const rib=ctx.createLinearGradient(x,252,u,y);
        rib.addColorStop(0,gray(.31*l));rib.addColorStop(.63,gray(.83*l));
        rib.addColorStop(1,gray(Math.min(255,1.22*l)));
        ctx.fillStyle=rib;ctx.fill();
        ctx.beginPath();ctx.moveTo(x,253);
        ctx.bezierCurveTo(x,162,elbow,h,u,y);
        ctx.bezierCurveTo(elbow+w,h+2,x+w,169,x+w,253);
        ctx.fillStyle=gray(l*(rush?.54:.52));ctx.fill();
      }
    }else{
      // Seed heads, flat umbels and flower spikes. Tint the florets with the
      // specimen's colour, keeping the narrow stems dull green.
      const umbel=tile===7,spike=tile===8;
      line(128,253,128,umbel?52:12,6,"#476638");
      for(let j=0;j<(spike?37:81);j++){
        const t=rand(),side=j%2?1:-1;
        const u=128+side*(umbel?102:t*(spike?57:83))*Math.sqrt(rand());
        const v=umbel?11+rand()*19+(u-128)**2*.0017:10+91*t;
        if(umbel||spike){
          line(128,umbel?55:v+6,u,v,1,umbel?"#698456":"#b7b7b7");
          const luminance=101+rand()*149;
          for(let k=0;k<5;k++){
            const a=j*.91+k*1.257;
            ctx.fillStyle=gray(luminance*(.81+.19*Math.sin(a)));
            ctx.beginPath();ctx.ellipse(u+Math.cos(a)*4,v+Math.sin(a)*2.4,spike?6:4,2.7,a,0,Math.PI*2);ctx.fill();
          }
          ctx.fillStyle="#bf9543";ctx.fillRect(u-1,v-1,2.5,2.5);
        }else line(128,v+22,u,v,1.7+rand()*2,gray(88+149*rand()));
      }
    }
    ctx.restore();
  }
  const tex=new T.CanvasTexture(canvas);
  tex.anisotropy=3;tex.premultiplyAlpha=true;
  return tex;
}

function understory(T,atlas,daylight,parkShadows){
  const m=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,alphaTest:.27,vertexColors:true});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.uniforms.bedShade=parkShadows;
    s.vertexShader=`
      uniform sampler2D bedShade;
      uniform vec4 parkWind,gardenWeather;
      uniform vec3 gardenLeaf,gardenSky,gardenRay,gardenSun;
      uniform float gardenSunPower,gardenAmbient,gardenNight;
      varying vec2 cuticle;
      attribute float bend;
    `+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      ${shrubSway}
    `).replace("#include <color_vertex>",`#include <color_vertex>
      vec3 field=texture2D(bedShade,(position.xz+vec2(64.,83.))/128.).rgb;
      vec3 hue=gardenLeaf/max(.06,dot(gardenLeaf,vec3(.21,.72,.07)));
      vec3 pigment=mix(color,hue*dot(color,vec3(.21,.72,.07)),.29*step(.25,uv.y));
      // The evergreen azaleas set bronze buds in the colder months.
      // The corollas use the opaque upper atlas row, as do their leaves.
      if(uv.y>.75 && color.r>1.36*color.g && color.b>.155*color.r){
        float bloom=smoothstep(.005,.12,gardenLeaf.g-gardenLeaf.r);
        pigment=mix(vec3(.117,.124,.036)*color.r,color,bloom);
      }
      pigment=mix(pigment,vec3(.61,.65,.62),gardenWeather.z*.55*normal.y);
      vec3 toViewer=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
      vec3 eye=normalize(toViewer);
      float through=pow(max(0.,dot(-eye,gardenRay)),4.);
      float transmission=pow(max(.0,dot(normal,-gardenRay)),2.)*(.21+.61*through);
      float sun=.26+.97*max(.0,dot(normal,gardenRay))+transmission;
      vec3 sky=mix(vec3(.74,.79,.88),gardenSky,.36)*gardenAmbient;
      vec3 rim=gardenSun*gardenSunPower*sun*(1.-.85*field.g);
      vec3 bounce=sky*(.81+.46*normal.y)*(1.-.13*field.r);
      // Skylight remains visible in the shaded banks behind the trees.
      bounce+=vec3(.073,.107,.13)*gardenAmbient*(.7+.3*normal.y);
      vec3 spill=vec3(1.,.67,.34)*gardenNight*(.08+1.52*field.b);
      float moon=max(0.,normal.y)*gardenNight*(1.-field.b)*(.58+.21*sun);
      float exposed=.5+.5*sin(dot(position,vec3(6.9,5.64,-4.28)))*cos(dot(position,vec3(5.4,-4.73,8.14)));
      rim*=mix(vec3(.58,.71,.84),vec3(1.18,1.12,.91),exposed);
      rim+=gardenSun*vec3(1.6,1.19,.54)*gardenSunPower*through*(1.-field.r)*(.19+.67*exposed);
      float skyView=.48+.52*max(0.,normal.y);
      // Thin leaf edges transmit light even on the shadowed side of
      // a hedge. Retain a cool fill under the older, denser branches.
      bounce+=skyView*gardenAmbient*vec3(.08,.128,.21);
      // A sky sheen on the blade folds and a warm scattering lobe
      // on leaves seen against the sun. Keep deep shaded bases matte.
      float thin=step(.75,uv.y);
      vec3 n=normal*(dot(normal,eye)<.0?-1.:1.);
      float halfLight=pow(max(.0,dot(n,normalize(eye+gardenRay))),18.);
      float glancing=pow(1.-min(1.,abs(dot(eye,n))),3.);
      float light=clamp(color.g*3.1,.0,1.);
      // Occluded leaves reflect a much dimmer hemisphere. The leaves
      // darken under a water film but catch a broader, cool sky reflection.
      float blade=step(.25,uv.y)*smoothstep(.64,1.1,color.g/max(.001,color.r));
      float film=blade*gardenWeather.y;
      float facing=clamp(reflect(-eye,n).y,0.,1.);
      float visibility=(1.-.55*field.r)*(.42+.58*light);
      vec3 reflected=sky*visibility*(.053+.36*glancing)*(.28+.72*facing)*facing;
      vec3 shine=sky*glancing*.069+gardenSun*gardenSunPower*(1.-.92*field.g)*halfLight*.12;
      pigment*=1.-film*.24;
      cuticle=vec2(thin*film*visibility*gardenAmbient, length(toViewer));
      vec3 trans=gardenSunPower*gardenSun*(1.-.89*field.g)*max(.0,dot(-n,gardenRay))*(.33+through);
      bounce+=thin*trans*vec3(1.43,1.22,.46);
      vColor.rgb=pigment*(bounce+rim+spill)+moon*vec3(.009,.024,.036)+thin*shine*light
        +reflected*(.27*blade+film*(.53+1.34*thin));
    `);
    // Preserve pigment at the translucent margins of small, mipmapped leaves.
    s.fragmentShader="varying vec2 cuticle;\n"+s.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
      diffuseColor.rgb/=max(.46,sampledDiffuseColor.a);
      // Keep the shaded outer leaves cooler than sunlit tips.
      float leaf=step(.25,vMapUv.y);
      float light=smoothstep(.39,.89,sampledDiffuseColor.g);
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.87,.96,1.08),vec3(1.12,1.06,.93),light),leaf);
    `).replace("#include <color_fragment>",`#include <color_fragment>
      // Water reflects skylight, independently of the leaf pigment.
      // A dark rim, refracted highlight and a small sky glint. Anchor
      // water beads to the bending lamina, fading before subpixel sizes.
      vec2 cell=vMapUv*vec2(11.,35.);
      float footprint=length(fwidth(cell));
      if(cuticle.x>.005 && cuticle.y<2.8 && footprint>.00001 && footprint<.26){
        vec3 h=fract(floor(cell).xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        h=fract((h.xxy+h.yzz)*h.zyx);
        vec2 q=(fract(cell)-.24-.52*h.xy)/(.052+.127*h.z*h.z);
        float radius=dot(q,q);
        float weight=cuticle.x*(1.-smoothstep(.092,.26,footprint))*(1.-smoothstep(1.,2.8,cuticle.y));
        float bead=1.-smoothstep(.43,1.36,radius);
        diffuseColor.rgb*=1.-weight*bead*.46;
        q+=vec2(.24,-.34);
        float glint=1.-smoothstep(.024,.34,dot(q,q));
        diffuseColor.rgb+=weight*vec3(.66,.84,1.)*(.63*glint+.16*bead*max(0.,-q.y));
      }
    `);
  };
  m.customProgramCacheKey=()=>"garden-understory";
  return m;
}

export function plantBanks(T,root,materials,daylight,ground,trees,parkShadows,textures,barriers){
  let seed=3928;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const atlas=shootAtlas(T,rand),material=understory(T,atlas,daylight,parkShadows);
  textures.push(atlas);materials.push(material);
  const {PI,sin,cos,sqrt}=Math,turn=2*PI,roots=[],plots=new Map();
  const colour=new T.Color();
  function plot(x,z){
    const key=Math.floor(x/17)+Math.floor((z+4)/22)*8;
    if(!plots.has(key))plots.set(key,{positions:[],uv:[],colour:[],normals:[],bend:[],faces:[]});
    return plots.get(key);
  }
  // Real inflorescences on the approach. Paper-thin masked cards here
  // used to disappear edge-on, leaving their tips suspended in mid-air.
  // The stalk, seedlets and florets share the same bend at each junction.
  const besideRill=(x,z)=>x>9 && x<28 && z> -34 && z< -21;
  function flowers(p,x,y,z,a,r,h,width,tile,tone){
    const umbel=tile===7,grain=tile===6;
    const n=(besideRill(x,z)||tile===8)?(mobile?7:12):(mobile?11:17),rows=mobile?3:5;
    const pigment=grain?[.61,.487,.208]:umbel?[1.24,1.19,1.04]:[.67,.33,1.09];
    const stalk=grain?[.25,.23,.075]:[.125,.21,.061];
    const c=cos(a),s=sin(a),lean=.13*h*sin(9*a);
    const top=umbel?.938:1;
    const offset=t=>r*(.68+.32*t)*t+lean*t*(1-t);
    // Attach florets to the actual straight segments of a bent stem.
    function stem(t){
      const v=t*rows/top,j=Math.min(rows-1,Math.floor(v)),f=v-j;
      return offset(top*j/rows)*(1-f)+offset(top*(j+1)/rows)*f;
    }
    const point=(t,dir,d,dy,ink,f)=>{
      const u=cos(dir),v=sin(dir),l=f*tone;
      p.positions.push(x+c*stem(t)+d*u,y+h*t+dy,z+s*stem(t)+d*v);
      p.bend.push(.091*h*t*t);
      // Use the atlas's solid midrib strip for these opaque details.
      p.uv.push(1/6,.88);
      p.colour.push(ink[0]*l,ink[1]*l,ink[2]*l);
      p.normals.push(.6*u,.8,.6*v);
    };
    for(let j=0;j<=rows;j++){
      const t=top*j/rows;
      const start=p.bend.length;
      for(let k=0;k<3;k++){
        point(t,a+k*turn/3,.0023-.0011*t,0,stalk,.52+.46*t);
        if(j){
          const b=start+k,e=start+(k+1)%3;
          p.faces.push(b-3,e-3,e,e,b,b-3);
        }
      }
    }
    for(let i=0;i<n;i++){
      const b=p.bend.length,q=(i+.5)/n;
      const dir=a+2.39996*i+.41*sin(i*7+a),t=umbel?top:1-(grain?.241:.181)*q;
      const d=width*(umbel?1.05*sqrt(q):(.18+.55*q)*(.8+.2*sin(16*dir)));
      const high=umbel?h*(.062-.024*q+.007*cos(5*dir)):width*(grain?1.53:.54);
      const f=.99+.29*cos(7*dir),size=width*(umbel?.243:grain?.103:.188)*(.86+.19*cos(7*dir));
      if(umbel){
        // A compound flower opens from the tip of each radial stalk.
        point(t,dir,0,0,stalk,.84);
        point(t,dir-.056,d,high,stalk,.82);
        point(t,dir+.056,d,high,stalk,.97);
        p.faces.push(b,b+1,b+2);
        const m=mobile?6:10;
        point(t,dir,d,high,[.96,.62,.11],.89*f);
        for(let k=0;k<m;k++){
          const phi=dir+k*turn/m,reach=k%2?size:size*(.66+.17*sin(4*phi+dir));
          const u=d*cos(dir)+reach*cos(phi),v=d*sin(dir)+reach*sin(phi);
          point(t,Math.atan2(v,u),Math.hypot(u,v),high+reach*(.21+.21*sin(2*phi+dir)+.15*cos(5*phi)),pigment,k%2?1.28*f:.91*f);
          p.faces.push(b+3,b+4+k,b+4+(k+1)%m);
        }
        continue;
      }
      // The violet blooms by the bridge and entrance have a cupped,
      // scalloped corolla. Upper buds remain more tightly rolled.
      if(tile===8){
        const m=mobile?6:10,open=.38+.62*sqrt(q);
        const reach=d*1.12,rise=high*(.62+.22*sin(7*dir)),spread=size*open;
        const flower=(dir%3)<1.2?[.398,.193,.696]:[.533,.268,.85];
        point(t,dir,0,0,flower,.39*f);
        point(t,dir,reach*.77,rise*.75,flower,.5*f);
        for(let k=0;k<m;k++){
          const phi=k*turn/m,g=cos(phi),rad=spread*(k%2?1.21:.73);
          const u=reach-rad*g*.68,v=rad*sin(phi);
          point(t,dir+Math.atan2(v,u),Math.hypot(u,v),rise+rad*(g*.76+(k%2?.28:0)),flower,(k%2?1.38:1.06)*f);
          const o=b+2+k,w=b+2+(k+1)%m;
          p.faces.push(b,o,w,b+1,w,o);
        }
        continue;
      }
      // Tapered husks. Start a single awn at the end of each grain,
      // instead of an angular spike with a free-floating cap.
      const j=p.bend.length;
      const sweep=.64+.13*cos(11*dir),awn=.38+.69*sin(dir)**2;
      point(t,dir,0,0,pigment,.49*f);
      for(let k=0;k<3;k++){
        const phi=dir+k*turn/3,u=d*.89*cos(dir)+size*.83*cos(phi),v=d*.89*sin(dir)+size*.83*sin(phi);
        point(t,Math.atan2(v,u),Math.hypot(u,v),high*sweep,pigment,f*(1.18-.29*k));
        const m=j+k+1,o=j+1+(k+1)%3;
        p.faces.push(j,m,o,m,o,j+4);
      }
      point(t,dir,d,high+size*.7,pigment,1.17*f);
      point(t,dir+.037,d+.42*size,high*(1+awn),pigment,1.44*f);
      p.faces.push(j+2,j+4,j+5);
    }
  }
  // Keep the shaft and each pair of pinnae in the same batch. The pinnae
  // pivot on the actual shaft vertices, with matching wind weights. A flat
  // cutout here used to fold whole rows into one dark crease on the bend.
  function frond(p,x,y,z,a,r,h,width,lift,tint,tone,roll){
    const c=cos(a),s=sin(a),flex=h*.064;
    const g=colour.setHex(tint),n=mobile?7:10;
    const widthSeed=.87+.146*sin(6*a);
    let previous;
    for(let j=0;j<=n;j++){
      const u=j/n,b=flex*u*u,run=r*(.69+.62*u),rise=h+4*lift*(1-2*u);
      const inv=1/Math.hypot(run,rise);
      const reach=r*u*(.69+.31*u),X=x+c*reach,Z=z+s*reach,Y=y+h*u+4*lift*u*(1-u);
      const side=.0029*(1-.82*u),base=p.bend.length;
      const shade=tone*(.35+.86*u);
      for(const k of [-1,1]){
        p.positions.push(X-s*side*k,Y,Z+c*side*k);
        p.normals.push(-c*rise*inv,run*inv,-s*rise*inv);
        p.colour.push(.25*shade,.32*shade,.073*shade);
        p.uv.push(.5,.88);p.bend.push(b);
      }
      if(j)p.faces.push(previous,previous+1,base,base,previous+1,base+1);
      previous=base;
      if(j<2)continue;
      for(const k of [-1,1]){
        const q=sin(24*u+a*4+k),length=width*(1.27-1.07*u*u)*(.95+.089*q)*widthSeed;
        const half=Math.min(.158*length,(r+h+lift)*.18/n);
        const turn=.28+.51*u+.11*q,tilt=.51*roll+.3*sin(a+u*4.6);
        const lateral=k*length*cos(turn),forward=length*sin(turn);
        const high=rise*inv*forward+tilt*lateral+.067*length;
        const out=run*inv*forward;
        const at=p.bend.length;
        // Seven points give each pinnule a swept tip, a raised vein, and
        // unequal sides. Sample only the opaque row in the foliage atlas.
        for(const [t,w] of pinna){
          const offset=w*half;
          const lateralAt=lateral*t-k*sin(turn)*offset;
          const forwardAt=out*t+run*inv*cos(turn)*offset;
          const drop=length*t*(.246-.44*t+.084*q*t)-.23*Math.abs(offset);
          p.positions.push(X+c*forwardAt-s*lateralAt,Y+high*t+rise*inv*cos(turn)*offset+drop,Z+s*forwardAt+c*lateralAt);
          const slope=rise*inv-.23*w+.17*sin(a+u*9+k),lean=tilt+k*(.14-.48*t),norm=1/Math.hypot(slope,run*inv,lean);
          p.normals.push((-c*slope+s*lean)*norm,run*inv*norm,(-s*slope-c*lean)*norm);
          const f=shade*(.52+.87*t)*(.99+.17*q+.25*w);
          p.colour.push(g.r*f*(.95+.43*t),g.g*f*1.09,g.b*f*(1.03-.55*t));
          p.uv.push((2.5+.472*w)/3,(3.02+.96*t)/4);
          p.bend.push(b+.042*t*length);
        }
        for(const m of pinnaFaces)p.faces.push(at+m);
      }
    }
  }
  const pinna=[[0,0],[.24,-1],[.42,0],[.34,1],[.67,-.71],[.69,.69],[1,0]];
  const pinnaFaces=[0,1,2,0,2,3,1,4,2,2,4,5,3,2,5,4,6,5];
  // Spread the shoots around a central crown. Each arch has its own lean,
  // roll and exposure. Normals follow the canopy, so the light does not flip
  // discontinuously across its fine leaves as the observer walks past.
  function shoot(p,x,y,z,a,r,h,width,lift,tile,tint,tone,far=false){
    const c=cos(a),s=sin(a),roll=(rand()-.5)*(tile>=6?.55:1.53);
    const wx=s*width*cos(roll),wy=width*sin(roll),wz=-c*width*cos(roll);
    const base=p.bend.length,u=tile%3,v=2-Math.floor(tile/3);
    const flip=rand()<.5;
    const nearFern=tile===3 && !far && z>2 && z<15 && Math.abs(x)<12;
    const steps=far?1:nearFern?4:(tile===5||tile===4)?3:2;
    const brook=besideRill(x,z);
    if(tile>=6 && !far && (brook || (z>3 && z<14 && Math.abs(x)<10)) && h>.16){
      flowers(p,x,y,z,a,r,h,width,tile,tone);
      return;
    }
    // Spend the leaflet budget only along the pond and the stone
    // garden footpath. Deep in the bed a five-ring arch suffices.
    if(nearFern && h+lift>(mobile?.31:.25) &&
        ((x< -9.44 && x> -9.97 && z>4.22 && z<13.9) || (x>2 && x<5.6 && z<10))){
      frond(p,x,y,z,a,r,h,width,lift,tint,tone,roll);
      return;
    }
    const flex=h*(tile<3?.027:tile===3?.064:.1);
    // Curve near sprays across the central stem as well as along it.
    // Rotate the two halves in opposite directions to break up edge-on
    // silhouettes without duplicating texture samples or shadow casters.
    const folded=!far && ((tile<3 && z>2 && z<15 && Math.abs(x)<12) ||
      (brook && tile<6 && h>.31));
    const columns=folded?3:2;
    const g=colour.setHex(tint);
    for(let j=0;j<=steps;j++){
      const f=tile>=6&&j===1?.76:j/steps,f2=f*f;
      const w=tile>=6?.7+.38*f:tile>=4?(brook?.23+1.05*f:.67+.56*f):1+.08*f-.23*f2;
      const reach=r*(.66*f+.34*f2);
      const X=x+c*reach,Y=y+f*h+4*lift*f*(1-f),Z=z+s*reach;
      const up=.35+.58*f,n=sqrt(1-up*up);
      const l=tone*(tile>=6?.35+.68*f:.24+.56*f+.55*f2);
      for(let k=0;k<columns;k++){
        const t=k/(columns-1),d=(2*t-1)*w;
        const bend=folded?width*Math.abs(d)*(.2+.13*sin(a+f*3)):0;
        p.positions.push(X+wx*d-c*bend,Y+wy*d-bend*.76,Z+wz*d-s*bend);
        p.uv.push((u+.009+.982*(flip?1-t:t))/3,(v+.012+.976*j/steps)/4);
        const light=l*(folded?1.14-.27*Math.abs(d):1.);
        p.colour.push(g.r*light,g.g*light,g.b*light);
        const tilt=folded?a+d*.63:a;
        p.normals.push(cos(tilt)*n,up,sin(tilt)*n);
        p.bend.push(flex*f2);
        if(j&&k){
          const b=base+j*columns+k;
          p.faces.push(b-1-columns,b-columns,b-1,b-columns,b,b-1);
        }
      }
    }
  }

  // Keep the curving arrival path, bridge, benches, plinths and windows clear.
  function soil(x,z,r){
    if(x>19.26-r && x<24.95+r && z> -22.45-r && z< -18.95+r)return false;
    const corner=Math.hypot(Math.max(0,Math.abs(x)-15),Math.max(0,z-14.5,-52-z));
    if(Math.abs(corner-3)<1.3+r)return false;
    if(z>0){
      const centre=.28-2.65*T.MathUtils.smoothstep(z,1,14);
      const half=2.43-1.115*T.MathUtils.smoothstep(z,1,8);
      if(Math.abs(x-centre)<half+r+.1 || (Math.abs(x)<5.3+r && z<3.73+r))return false;
    }
    for(const box of barriers){
      if(Math.abs(x-box.x)<box.width*.5+r && Math.abs(z-box.z)<box.depth*.5+r)return false;
    }
    return true;
  }
  // Close to the path, new shoots stand out against the mature foliage.
  // Their tapering stems and paired leaves all share the bed's draw call.
  // An independent seed leaves the existing planting and shadow map intact.
  let flushSeed=32730;
  const bud=()=>((flushSeed=(Math.imul(1664525,flushSeed)+1013904223)>>>0)/4294967296);
  function leafPairs(p,x,y,z,a,r,h,tint,style,flowering=false){
    const c=cos(a),s=sin(a),twist=h*(bud()-.5)*.21;
    const width=style===2?.28:style===1?.15:.23;
    const count=mobile?3:5;
    const gloss=.71+.51*bud(),warm=bud(),flex=h*.037;
    const g=colour.setHex(tint);
    const pigment=[g.r*(.86+.51*warm),g.g*(.93+.26*warm),g.b*(1.33-.37*warm)];
    let last;
    for(let j=0;j<=count;j++){
      const t=j===0 ? 0 : .39+.61*(j-1)/(count-1);
      const ring=p.bend.length;
      const spread=r*t*(.39+.61*t),sweep=twist*4*t*(1-t);
      const X=x+c*spread-s*sweep,Z=z+s*spread+c*sweep,Y=y+h*t*(1.34-.34*t);
      const stem=.0054*(1.-.71*t);
      for(const side of [-1,1]){
        p.positions.push(X-s*side*stem,Y,Z+c*side*stem);
        p.normals.push(c*.8,.6,s*.8);
        p.colour.push(.16,.137,.041);
        p.uv.push(.51,.864);p.bend.push(flex*t*t);
      }
      if(j)p.faces.push(last,last+1,ring,last+1,ring+1,ring);
      // A second plane keeps a narrow branch visible edge-on. Leave
      // the leaf pairs on the actual joint, away from the open throat.
      if(flowering){
        for(const side of [-1,1]){
          p.positions.push(X+c*side*stem,Y,Z+s*side*stem);
          p.normals.push(-s*.8,.6,c*.8);
          p.colour.push(.148,.119,.037);
          p.uv.push(.51,.864);p.bend.push(flex*t*t);
        }
        if(j)p.faces.push(last+2,last+3,ring+2,last+3,ring+3,ring+2);
      }
      last=ring;
      if(j===0)continue;
      for(const side of [-1,1]){
        // The tip whorl turns around the stalk; older leaves bow
        // downwards while new growth points toward the light.
        const whorl=flowering && j===count;
        const theta=a+side*(1.68-.84*t+bud()*.37+(whorl?.61:0))+.51*sin(a+4.9*j);
        const f=cos(theta),b=sin(theta),tip=-.19+.56*t+bud()*.55-.25*r/h-(whorl?.61:0);
        const len=(.062+.082*bud())*(1.12-.32*t)*(style===1?1.24:flowering?.81:1);
        const tilt=(bud()-.5)*1.12,shade=gloss*(.61+.65*t)*(.71+.58*bud());
        const base=p.bend.length;
        const curl=.68+.29*sin(theta*5+j),sweep=.09*cos(theta*3.5+j);
        for(const [u,w,light] of [[0,0,.46],[.39,-.94,.77],[.43,0,1.24],[.35,.87,.96],[.75,-.77,.95],[.72,0,1.37],[.71,.86,.78],[1,0,1.15]]){
          const arc=u*(1-u),offset=len*(w*width+sweep*u*u);
          const lift=len*(u*tip+curl*arc-.042*Math.abs(w));
          p.positions.push(X+f*len*u-b*offset,Y+lift+tilt*offset,Z+b*len*u+f*offset);
          const slope=tip+curl*(1-2*u),k=tilt-.33*w,n=1/Math.hypot(1,slope,k);
          p.normals.push((b*k-f*slope)*n,n,(-f*k-b*slope)*n);
          const l=light*shade;
          const flush=(t-.72)*(.92+.61*sin(a*3));
          p.colour.push(pigment[0]*l*(1+.69*flush),pigment[1]*l*(1+.31*flush),pigment[2]*l);
          p.uv.push((style+.5+w*.426)/3,(3.04+.92*u)/4);
          p.bend.push(flex*t*t+len*.073*u);
        }
        for(const n of [0,1,2,0,2,3,1,4,2,4,5,2,2,5,3,5,6,3,4,7,5,5,7,6])
          p.faces.push(base+n);
      }
    }
  }
  const shrubs=[0x587443,0x547b57,0x788e47,0x998e4c,0x68793b,0x426951];
  function shrub(x,z,h,shade,far){
    const width=h*(.63+.36*rand()),y=ground(x,z);
    if(y<-.16 || !soil(x,z,width))return;
    const p=plot(x,z),phase=rand()*turn;
    const type=shade%3;
    // Cover the low arc of each woodland shrub with fewer, broader
    // shoots. Keep a curved profile on its outer silhouette.
    const count=far?8:17;
    for(let i=0;i<count;i++){
      const t=i/count,a=phase+i*2.4+rand()*.8;
      const r=width*sqrt(1-t*t)*(.72+.46*rand())*(1+.21*cos(a-phase));
      const top=h*(.24+.6*t**.73)*(.82+.28*rand())*(1+.14*sin(phase+a));
      const span=(far?.83:.49)*width*(1.03-.33*t);
      shoot(p,x,y-.11,z,a,r,top+.1,span,h*(.14+.17*rand()),type,shrubs[shade],(.6+.68*rand())*(.61+.64*t),far && i%3!==0);
    }
    if(!far && z>1 && z<16 && Math.abs(x)<14){
      const shoots=mobile?3:4;
      for(let j=0;j<shoots;j++){
        const f=(j+bud())/shoots,a=phase+2.399*j+bud()*.77;
        const reach=width*(.53+.64*Math.sqrt(1-f*f))*(.76+.29*bud());
        const rise=h*(.35+.61*f)*(.85+.26*bud());
        leafPairs(p,x,y-.036,z,a,reach,rise+.036,shrubs[shade],type);
      }
    }
    roots.push([x,z,width*1.52,h*.81]);
  }
  // A few individual ribbon blades escape from the edges of the low
  // rosettes. Their rolled tips hang at different angles to the wind.
  function bladeFan(p,x,y,z,phase,h){
    const n=mobile?4:6,steps=mobile?6:10;
    for(let i=0;i<n;i++){
      const a=phase+i*2.4,s=sin(a),c=cos(a);
      const arch=h*(.36+.175*cos(4*a));
      const rise=h*(.36+.26*sin(a*7)),reach=h*(.42+.63*arch/h);
      const width=.006+.003*sin(a*18),twist=.69*sin(phase+3*a);
      const base=p.bend.length;
      for(let j=0;j<=steps;j++){
        const t=j/steps,tip=t*t;
        const X=x+c*reach*(.13+.87*tip),Z=z+s*reach*(.13+.87*tip);
        const Y=y-.012+rise*t+4*arch*t*(1-t);
        const A=a+twist*tip,v=width*(1.-tip*.98),tone=(.41+.93*t)*(.93+.39*sin(a));
        const lean=rise+4*arch*(1-2*t),run=reach*(.02+1.74*t),length=Math.hypot(lean,run);
        for(let k=-1;k<=1;k+=2){
          p.positions.push(X+k*v*sin(A),Y+k*v*twist,Z-k*v*cos(A));
          p.uv.push((1.5+.47*k)/3,(3.02+.96*t)/4);
          p.colour.push(.23*tone,.34*tone,.097*tone);
          p.normals.push(-c*lean/length,run/length,-s*lean/length);
          p.bend.push(.082*h*tip);
        }
        const b=base+j*2;
        if(j)p.faces.push(b-2,b-1,b,b-1,b+1,b);
      }
    }
  }
  const mobile=matchMedia("(pointer:coarse)").matches;
  // Reserve the raked gravel for the stones and the two planted islands.
  function raked(x,z){
    if(x<2 || x>8.4 || z<5.3 || z>13.8)return false;
    const lip=Math.hypot((x-5.32)/2.72,(z-9.54)/3.83)+.069*sin((z-9.54)*1.17+(x-5.32)*1.3);
    return lip<1.02 && Math.min(Math.hypot(x-5.58,z-8.02),Math.hypot(x-6.04,z-11.56))>.84;
  }
  function tuft(x,z,h,tile,bloom=-1,y=ground(x,z)){
    const fern=tile===3,rush=tile===5;
    const width=h*(fern?.96:rush?.62:.83);
    if(y<-.49 || !soil(x,z,width*.83) || raked(x,z))return;
    if(besideRill(x,z))y=bankSoil(ground,x,z);
    const phase=rand()*turn,p=plot(x,z);
    const count=fern?6:4;
    const tint=fern?(phase<3?0x70934a:0x528052):rush?0x648852:(phase<3.8?0x78924e:0x91974c);
    if(!fern && z>3 && z<14 && Math.abs(x)<10 && h>.21)bladeFan(p,x,y,z,phase,h);
    else if(!mobile && rush && besideRill(x,z) && h>.44)bladeFan(p,x,y-.04,z,phase,h);
    const tone=.6+.67*rand();
    for(let i=0;i<count;i++){
      const a=phase+i*2.4+rand()*.69;
      const f=(i+rand())/count;
      const r=width*(1-f*.84);
      const rise=fern?.17+f*.53:rush?.46+.63*f:.31+.58*f;
      shoot(p,x,y-.08,z,a,r,h*rise+.06,width*(fern?.236:rush?.41:.39),h*(fern?.29:rush?.09:.14),tile,tint,tone*(.61+.66*rand()));
    }
    if(bloom>=6){
      const heads=2;
      for(let j=0;j<heads;j++){
        const a=phase+j*2.4+rand()*.71;
        const tint=bloom===6?0xc2ad77:bloom===7?0xffefc9:0xb698ca;
        shoot(p,x,y-.07,z,a,h*(.1+.37*rand()),h*(1.04+rand()*.59)+.08,(bloom===7?.121:.084)*h,0,bloom,tint,.71);
      }
    }
    roots.push([x,z,width*1.3]);
  }
  // Offset the planting line from its long axis. Each band has a taller
  // woody heart, a lower fern skirt and occasional runs of seed heads.
  function band(x,z,rx,rz,h,shade,flower=-1,far=false){
    const n=Math.ceil((rx*rz*1.6+Math.max(rx,rz)*.82)/(h*h));
    const angle=rand()*turn;
    const along=rz>rx,long=Math.max(rx,rz),short=Math.min(rx,rz);
    for(let i=0;i<n;i++){
      const t=2*(i+rand())/n-1,f=sqrt(1-t*t);
      const u=t*long,v=(.39*sin(t*4+angle)+(rand()-.5)*1.3*f)*short;
      const cx=x+(along?v:u),cz=z+(along?u:v);
      if(districtPath(cx,cz)||district(cx,cz)>0 && (cx< -23||cx>28.5))continue;
      const height=h*(.5+.51*f)*(.75+.42*rand());
      shrub(cx,cz,height,rand()<.8?shade:(shade+1)%shrubs.length,far);
      if(far)continue;
      for(let j=0;j<3;j++){
        const a=j*2.094+rand()*1.85,r=height*(.63+.62*rand());
        const tile=sin(t*6+angle)>.2?4:3;
        tuft(cx+r*cos(a),cz+r*sin(a),.20+.42*height*rand(),tile,rand()<.41?flower:-1);
      }
    }
  }

  // The entrance opens onto a broad clearing. Layer the two outer banks,
  // leaving an uninterrupted sightline through the doors from the approach.
  for(const side of [-1,1]){
    for(let i=0;i<32;i++)tuft(side*(3.12+rand()*1.98),4.11+rand()*.73,.24+rand()*.32,4,rand()<.32?6:-1);
  }
  for(let i=0;i<35;i++)tuft(7.63+rand()*2.87,-.24+rand()*.2,.25+.22*rand(),4,-1,.31);
  for(const spec of [
    [-10.15,2.05,3.67,.53,1.28,1],[-12.4,6,2.53,1.74,1.15,0,7],
    [-10.65,10.17,1.35,4.6,.92,2,8],[-12.88,12.71,2.42,1.21,.82,4,6],
    [11.39,2.38,3.09,1.42,1.1,0,7],[10.85,7.8,1.6,2.84,1.26,1,7],
    [13.08,11.54,1.74,2.9,.82,4,6],[7.34,5.37,2.4,1.22,.76,2,8],
    [4.04,20.68,4.14,.67,.76,1,7],[-8.87,20.86,3.74,1.21,.83,0,6]
  ])band(...spec);
  for(let i=0;i<92;i++){
    const z=4.63+rand()*9.14;
    tuft(4.14+z*.48+rand()+.54*sin(z*.85),z,.28+.4*rand(),4,rand()<.45?6:-1);
  }
  for(let i=0;i<58;i++)tuft(-9.52-rand()*.43,4.04+rand()*9.79,.41+.34*rand(),3,rand()<.22?7:-1);

  // Cooler planting around the bronze loop, low terraces by the porcelain
  // fins, and linking groups along the glazed galleries on the east side.
  for(const spec of [
    [-14.7,-11.24,.72,5.45,.94,1,7],[-14.54,-19.91,.76,3.37,.85,4,6],
    [-9.72,-23.55,4.28,.81,.95,2,8],[-4.86,-27.45,.97,4.18,1.4,1,7],
    [-8.09,-33.86,6.48,1.14,1.21,0,7],[-13.22,-41.1,.97,3.88,1.04,2,6],
    [-6.78,-51.47,4.28,.84,.91,1,7],[6.35,-51.56,4.03,.94,.83,2,6],
    [12.36,-8.65,.84,5.18,.89,2,8],[13.65,-15.27,1.49,2.93,.99,1,7],
    [11.99,-19.54,3.46,1.51,1.26,0,6],[8.47,-26.4,.7,5,1.11,2,7],
    [12.02,-34.14,3.52,1.39,1.15,1,7],[11.83,-43.61,1.02,4.91,.89,4,6]
  ])band(...spec);
  for(const side of [-1,1]){
    for(let i=0;i<43;i++){
      const t=rand();
      tuft(side*(1.88+3.42*t),-51.71+.92*(rand()-.5),.18+.33*t*rand(),3,rand()<.24?7:-1);
    }
    // Broad flags and flowering rushes root in the shallows. Keep deliberate
    // breaks for the view from the footbridge down to the moving fish.
    for(let i=0;i<248;i++){
      const x=9.95+rand()*16.11,[centre,r]=stream(x);
      const z=centre+side*(r+.12+.91*rand());
      const h=.48+.21*sin(x*2.45*side)+.14*sin(5*x+.9*side)+.2*rand();
      if(rand()<.52)tuft(x,z,h,5,rand()<.34?8:-1);
      else tuft(x,z+.21*side,h*.85,4,rand()<.27?6:-1);
    }
    band(13.13,-27+side*5.56,2.44,.88,.76,3,7);
    band(23.72,-27+side*5.37,3.34,1.23,1.15,1,6);
    for(const z of [-46,-16,8])band(side*22.74,z,1.41,3.11,1.17,0,7);
    for(const z of [-55.48,18.34])band(side*19.73,z,2.09,1.94,1.29,2,6);
  }
  band(27.75,-26.38,1.31,4.11,1.58,0,7);
  band(30.76,-26.15,1.91,7.6,1.92,2,-1,true);
  for(const {x,z} of trees){
    if((Math.abs(x)<21 && z> -58 && z<21) || Math.abs(x)>33 || z< -70 || z>33)continue;
    band(x,z,1.74+1.55*rand(),1.64+1.55*rand(),1.18+.86*rand(),Math.floor(rand()*5),-1,true);
  }
  // Ease the ends of the stream into the woodland. Shallow, staggered
  // copses break up the exposed slopes between the first two rows of trees.
  for(const side of [-1,1]){
    const end=18+8.2*side;
    for(let i=0;i<64;i++){
      const z=stream(end)[0]+rand()*3.85-1.93;
      tuft(end+side*(.28+.81*rand()),z,.23+rand()*.41,i%3===0?4:3,i%17===0?7:-1);
    }
    for(let i=0;i<23;i++){
      const z=-62+i*4.17+rand()*2.21;
      const x=34+2.78*sin(z*.73)+rand()*4;
      const h=1.29+rand()*.86;
      band(side*x,z,1.96+rand(),2.62+rand()*2.4,h,Math.floor(rand()*6),-1,true);
      if(rand()<.55)band(side*(x+6),z+1.68,2.53,3.5,1.44,2,-1,true);
    }
  }
  // Taper the taller borders into the lawn. Loose groups of plumes trace
  // the bank, with clear patches in between and below the gallery sightline.
  for(const [cx,cz,dx,dz,span,count,flower] of [
    [10.35,11.64,-.58,3.92,1.12,67,6],[9.13,9.54,-1.75,-2.33,.79,34,8],
    [8.95,14.12,-1.42,1.07,.72,21,7],[-11.35,12.85,-1.42,2.27,.83,32,6],
    [14.18,-18.7,.9,-3.45,.8,31,6],[-14.09,-13.2,-.78,-5.04,.74,41,7]
  ]){
    const length=Math.hypot(dx,dz);
    for(let j=0;j<count;j++){
      const t=(j+rand())/count;
      const skirt=sin(PI*t)**.56;
      const offset=span*(.24*sin(t*7.4)+skirt*(rand()-.55)*1.63);
      const x=cx+t*dx-dz/length*offset,z=cz+t*dz+dx/length*offset;
      const h=(.18+.42*skirt)*(.54+rand()*.82)*(1-.38*Math.abs(offset)/span);
      tuft(x,z,h,j%5===0?3:4,rand()<.36?flower:-1);
    }
  }
  // Discontinuous fern skirts at the toe of each stone group, and the
  // lower edge of the maple canopy. Keep the raked stretches clear.
  for(const [x,z,r] of [[5.55,8.03,.76],[6.13,11.59,.74],[7.18,10.59,.54],[5.68,12.96,.38],
    [10.02,-24.92,.86],[11.55,-29.52,.77],[13.02,-24.02,.63],[23.31,-30.11,.9]]){
    for(let i=0;i<26;i++){
      const t=i*2.4,a=(.72+.48*rand())*r;
      tuft(x+cos(t)*a,z+sin(t)*a,.18+.21*rand(),i%2?3:4,rand()<.14?7:-1);
    }
  }
  // Hand-set drifts of broad shade foliage between the finer grasses.
  // Each leaf has a folded midrib, a curved tip and progressive twist. It
  // shares its wind, illumination and shadow pass with the finer sprays.
  function rosette(x,z,h,warm){
    if(!soil(x,z,.64*h))return;
    h*=.78;
    if(raked(x,z))return;
    const y=ground(x,z);
    if(y<-.2)return;
    const p=plot(x,z),phase=rand()*turn,count=mobile?8:12;
    const hue=rand();
    for(let j=0;j<count;j++){
      const angle=phase+2.4*j+.46*rand(),c=cos(angle),s=sin(angle);
      const f=(j+rand())/count,lean=(rand()-.5)*.54;
      const reach=h*(.45+.63*f)*(.8+.54*rand());
      const rise=h*(1.1-.81*f)*(.67+.38*rand());
      const arch=h*(.13+.31*f),span=h*(.052+.064*rand());
      const tone=(.56+.52*rand())*(1.16-.27*f),tip=h*(.028+.11*rand());
      const steps=mobile?6:8;
      colour.setHex(warm ? (hue<.65?0x989f56:0x7c9449) : (hue<.52?0x6d894a:0x5e7b45));
      for(let i=0;i<=steps;i++){
        const t=i/steps,arc=4*t*(1-t);
        const across=span*(.008+sin(PI*t)**1.03)*(.64+.61*t)*(.98+.06*cos(t*16+j));
        const lift=rise*t+arch*arc-tip*t**4;
        const length=reach*t*(.42+.58*t);
        const twist=lean*h*t*t*.71;
        const cx=x+c*length+s*twist,cz=z+s*length-c*twist;
        const slope=rise+arch*(4-8*t)-4*tip*t**3;
        const horizontal=reach*(.42+1.16*t),base=p.bend.length;
        for(let k=-1;k<=1;k++){
          const twistEdge=lean+.17*sin(j+4*t),tilt=.32*k+twistEdge;
          const weight=1/Math.hypot(slope,horizontal,tilt*h);
          const gain=tone*(.21+1.14*sqrt(t))*(k ? .94+k*lean : 1.12);
          p.positions.push(cx+s*k*across,y-.025+lift+across*(k*twistEdge+.19*Math.abs(k)),cz-c*k*across);
          p.normals.push((-c*slope-s*tilt*h)*weight,horizontal*weight,(-s*slope+c*tilt*h)*weight);
          p.uv.push(((j%3)+.5+.485*k)/3,(3.02+.96*t)/4);
          p.colour.push(colour.r*gain,colour.g*gain,colour.b*gain);
          p.bend.push(.041*h*t*t);
        }
        if(i)for(const n of [base,base+1])p.faces.push(n-3,n-2,n,n-2,n+1,n);
      }
    }
    roots.push([x,z,h*1.15]);
  }
  // Leave the mineral bed open. Curve planted borders into the clearings
  // rather than tracing the whole stone perimeter with a continuous hedge.
  for(const [x,z,dx,dz,count,h] of [
    [6.73,12.09,1.83,-2.43,12,.43],[8.44,8.52,-1.44,-2.47,11,.56],
    [8.55,11.71,1.46,-1.89,14,.48],[5.02,7.72,-.62,.79,6,.32],
    [7.84,12.33,1.78,1.65,9,.37],[4.03,13.59,1.14,.18,7,.26],
    [3.63,4.62,2.08,.06,7,.43],[-3.34,4.36,-1.86,.33,7,.45],
    [-9.43,5.41,-.42,7.28,17,.58],[-5.11,6.23,.34,2.96,9,.31],
    [13.86,-23.95,-2.32,.23,7,.48],[13.41,-30.54,2.2,.82,7,.4],
    [21.12,-30.45,1.98,-.11,6,.48],[21.45,-23.7,2.64,.42,8,.42]
  ]){
    const warm=rand()<.39;
    for(let i=0;i<count;i++){
      const t=(i+rand())/count,f=sin(PI*t);
      const px=x+dx*t+h*(rand()-.5)*1.18,pz=z+dz*t+h*(rand()-.5)*1.51;
      const height=h*(.42+.58*f)*(.69+.71*rand());
      rosette(px,pz,height,warm);
      if(rand()<.65 && Math.hypot((px-5.32)/2.72,(pz-9.54)/3.83)>1.05)tuft(px+h*.62,pz+.42*h,h*(.32+.51*rand()),3);
    }
  }
  // A few low, irregular pockets of sedge and pale seedheads at the
  // lantern and the bank. Grass never sprouts through the stepping stones.
  for(const [x,z,dx,dz,h] of [[3.73,12.73,.71,.62,.32],[6.27,13.17,.85,-.46,.26],
    [8.22,11.5,.35,-2.22,.37],[5.52,6.12,1.58,.42,.41],[-5.21,9.32,.18,2.55,.37],
    [-4.89,5.01,1.31,-.23,.25],[3.39,5.02,.87,-.12,.27]]){
    for(let i=0;i<22;i++){
      const a=rand()*turn,t=rand(),r=.49*sqrt(rand())*sin(t*PI);
      const px=x+t*dx+r*cos(a),pz=z+t*dz+r*sin(a);
      if(px<3.58 && px>1 && pz>5.4)continue;
      tuft(px,pz,h*(.55+.71*rand())*(1-.62*r),rand()<.42?3:4,rand()<.23?6:-1);
    }
  }
  // Stagger flower drifts around the outer bank rather than rim the stone path.
  for(const [x,z,angle] of [[3.51,4.65,.35],[-4.58,4.32,-.27],[8.1,9.71,1.34],[7.14,12.42,.94]]){
    for(let j=0;j<13;j++){
      const f=rand()-.5,span=f*1.46;
      const X=x+span*cos(angle)+.26*(rand()-.5),Z=z+span*sin(angle)+.36*(rand()-.5);
      tuft(X,Z,(.21+.27*rand())*(1.-.47*Math.abs(f)),rand()<.4?3:4,j%3?8:7);
    }
  }
  // On the far slope, deep banks of ferns break up the contours. Keep
  // low growth in the foreground so it never covers a face or tail.
  const routes=[ridge,...herd].map(site=>{
    const path=new T.CatmullRomCurve3(site.trail.map(([x,z])=>new T.Vector3(x,0,z)),true);
    return {site,path,points:path.getSpacedPoints(Math.ceil(path.getLength()))};
  });
  function vergeHeight(x,z){
    let nearest=16;
    for(const {points} of routes)for(const p of points){
      nearest=Math.min(nearest,(p.x-x)**2+(p.z-z)**2);
    }
    return .13+.87*T.MathUtils.smoothstep(sqrt(nearest),.75,3.1);
  }
  seed=913225;
  for(let k=0;k<136;k++){
    const cx=rand()*72-36,cz=-65-rand()*39;
    const scale=.5+1.05*rand(),shade=Math.floor(rand()*shrubs.length);
    const tilt=turn*rand();
    for(let i=0;i<(mobile?7:11);i++){
      const a=rand()*turn,b=rand()*2.64,u=b*cos(a),v=b*sin(a)*.54;
      const x=cx+cos(tilt)*u-sin(tilt)*v,z=cz+sin(tilt)*u+cos(tilt)*v;
      const height=scale*(1.18-.28*b)*vergeHeight(x,z);
      if(height<.16)continue;
      if(i<3)shrub(x,z,height,shade,true);
      else tuft(x,z,height*(.52+.49*rand()),rand()<.75?3:4);
    }
  }
  // Feed at the outer edge of each drift. Both stops use the same
  // arc-length parameter and muzzle reach as the moving grazers.
  for(const {site,path} of routes){
    if(!site.reach||site===ridge)continue;
    for(const stop of [0,.5]){
      const facing=path.getTangentAt(stop),base=path.getPointAt(stop);
      const food=base.clone().addScaledVector(facing,site.reach);
      const rise=ground(base.x,base.z)-ground(food.x,food.z);
      const size=T.MathUtils.clamp(.64+rise+.12*(site.height-3),.43,1.15);
      tuft(food.x,food.z,size,3);
      const drift=rand()*turn;
      for(let i=0;i<(mobile?11:17);i++){
        const a=drift+2.4*i,r=rand()**.76;
        const along=.33+cos(a)*r*.93,side=sin(a)*r*1.66;
        const x=food.x+along*facing.x-side*facing.z,z=food.z+along*facing.z+side*facing.x;
        tuft(x,z,size*(1-.56*r)*(.65+.56*rand()),i%4?3:4);
      }
    }
  }
  // Keep the southern approach open. Low planting on the far rim
  // leaves the ledges and the flock's departure arcs clear.
  for(const [dx,dz,h] of [[-3.53,-1.74,.64],[-2.78,-2.25,1.16],[-1.98,-2.49,.83],
    [.48,-2.63,.88],[1.25,-2.25,1.05],[2.12,-1.69,.72],[2.85,-1,.51]]){
    const x=roost.x+dx,z=roost.z+dz;
    shrub(x,z,h,5,false);
    for(let j=0;j<9;j++){
      const px=x+rand()*.96-.48,pz=z+rand()*.52+.09;
      if(j%3)tuft(px,pz,.22+.26*rand(),4,j%2?6:8);
      else rosette(px,pz,.21+.34*rand(),false);
    }
  }
  // Satsuki beside the pool and the raised bank of the stone court.
  // A staggered flush grows on the outside of each evergreen mound.
  // Apex, whorl and throat use the same position and wind weight.
  function azalea(x,z,h,blush){
    if(!soil(x,z,h*.54)||raked(x,z))return;
    const y=ground(x,z),p=plot(x,z);
    const phase=bud()*turn,tint=bud()<.43?0x506934:0x556e41;
    const n=mobile?14:22;
    for(let j=0;j<n;j++){
      const t=(j+bud())/n,a=phase+j*2.399+.56*bud(),c=cos(a),s=sin(a);
      const run=h*(.59+.29*bud())*sqrt(1-t*t);
      const rise=h*(.42+.64*t)*(.88+.21*bud());
      const flex=.037*rise,shade=.66+.46*t+.21*bud();
      const X=x+c*run,Y=y-.026+rise,Z=z+s*run;
      shoot(p,x,y-.06,z,a,run*.93,rise,h*(.27+.11*bud()),.12*h,
        j%3,tint,shade);
      // Each tip ends in glossy oval leaves turning out from the stem.
      leafPairs(p,x,y-.026,z,a,run,rise,tint,2,true);
      if(bud()<.31+.11*cos(phase+2*a))continue;
      const pitch=.36+.65*t+.52*bud()+.14*sin(phase+2.4*j),slant=sin(pitch),up=cos(pitch);
      const size=.029+.021*bud(),spin=turn*bud();
      const warm=blush+.095*bud()+.064*cos(phase+j);
      const stage=(u,v,w,nx,ny,l,cream=0)=>{
        const along=w*up-v*slant;
        p.positions.push(X+size*(along*c-u*s),Y+size*(slant*w+v*up),Z+size*(along*s+u*c));
        const axis=up-ny*slant,norm=1/Math.hypot(1,nx,ny);
        p.normals.push((axis*c-nx*s)*norm,(slant+ny*up)*norm,(axis*s+nx*c)*norm);
        p.colour.push(1.62*l,l*(warm+cream),l*(warm+.048+.52*cream));
        p.uv.push(.17+u*.11,.874+v*.085);
        p.bend.push(flex+size*w*.031);
      };
      // The five petal bases are fused. Separate, gently reflexed lips
      // overlap beyond the throat. Six samples per lobe retain the
      // original bud sequence, including plants further along the path.
      const base=p.bend.length,segments=mobile?3:5;
      stage(0,0,0,0,0,.31);
      for(let i=0;i<5;i++){
        const theta=spin+i*turn/5;
        const l=shade*(.85+.34*bud()),span=.83+.25*bud(),bend=.84+.29*bud();
        const skew=bud()*.13-.065,flare=.085+.21*bud(),ridge=.15*bud();
        const first=p.bend.length;
        for(let k=0;k<=segments;k++){
          const t=2*k/segments-1,round=sqrt(1-t*t);
          const a=theta+t*PI/5,dx=cos(a),dy=sin(a);
          const q=theta+skew+t*.69,ox=cos(q),oy=sin(q);
          const lip=span*(.69+.36*round+.063*sin(q*13));
          const vein=dy>.45?.61+.27*cos(21*a):.83+.12*cos(18*a);
          stage(dx*.44,dy*.44,.69,-dx*.85,-dy*.85,l*vein,.036);
          stage(ox*lip,oy*lip,bend+flare*round+ridge*t,-ox*.22+t*.39*oy,-oy*.22-t*.39*ox,
            l*(1.02+.34*round),.11+.17*round);
          const n=first+2*k;
          if(k)p.faces.push(base,n-2,n,n-2,n-1,n,n,n-1,n+1);
        }
      }
      // Slender filaments ending in a distinct pollen-bearing anther.
      for(let k=0;k<(mobile?3:5);k++){
        const q=spin+k*2.4,dx=.31*cos(q),dy=.27*sin(q)-.11;
        const n=p.bend.length,tip=1.16+.22*cos(q*4);
        stage(.13*dx-.022,.13*dy,.22,0,0,1.6,.64);
        stage(.13*dx+.022,.13*dy,.22,0,0,1.6,.64);
        stage(dx,dy,tip,0,0,1.7,.69);
        stage(dx-.052,dy+.024,tip,0,0,1.26,.51);
        stage(dx+.024,dy+.061,tip+.036,0,0,1.78,.52);
        stage(dx+.042,dy-.031,tip,0,0,1.13,.38);
        p.faces.push(n,n+1,n+2,n+3,n+4,n+5);
      }
    }
    roots.push([x,z,h*1.27,h*.89]);
  }
  for(const [x,z,h,blush] of [
    [4.15,5.03,.51,.21],[4.66,5.12,.66,.18],[5.16,5.38,.46,.46],
    [8.16,7.58,.81,.29],[8.52,8.18,.56,.18],[8.34,8.76,.39,.34],
    [8.44,10.53,.59,.61],[8.85,11.44,.74,.55],[8.69,12.09,.39,.7],
    [-9.87,7.64,.58,.52],[-9.89,8.13,.78,.22],[-9.9,8.77,.58,.17],
    [-5.02,4.45,.49,.28],[-4.29,4.46,.58,.38],[-3.74,4.61,.37,.61]
  ])azalea(x,z,h,blush);
  // Small spleenwort colonies grow from the damp seams, not from
  // the combed gravel. Seat each crown directly on the moss mesh.
  const bed=root.getObjectByName("raked-court");
  if(bed)for(const [x,z,h,phase] of [
    [4.91,8.14,.17,.86],[4.76,8.056,.086,2.45],[5.232,8.358,.118,2.06],
    [5.76,8.685,.086,.86],[6.14,8.34,.144,2.41],[5.713,11.223,.18,-2.3],
    [5.824,11.146,.093,-1.44],[6.27,10.995,.131,2.63],[7.159,10.246,.15,-1.14]
  ]){
    const y=bed.support(x,z,ground(x,z)),p=plot(x,z);
    const count=mobile?4:6;
    for(let i=0;i<count;i++){
      const t=i/count,a=i*2.4+phase;
      frond(p,x,y-.014,z,a,h*(1.22-t),h*(.34+.53*t),h*.154,
        h*(.21+.16*cos(a)),i%2?0x76964a:0x658939,.82+.22*sin(a),.57*sin(i+phase));
    }
  }
  for(const p of plots.values()){
    const g=new T.BufferGeometry();
    // Unit normals do not require a full floating-point component.
    const normals=new Int16Array(p.normals.length);
    for(let i=0;i<normals.length;i++)normals[i]=Math.round(32767*p.normals[i]);
    g.setAttribute("normal",new T.BufferAttribute(normals,3,true));
    for(const [name,values,size] of [["position",p.positions,3],
      ["color",p.colour,3],["uv",p.uv,2],["bend",p.bend,1]]){
      g.setAttribute(name,new T.Float32BufferAttribute(values,size));
    }
    g.setIndex(p.faces);g.computeBoundingSphere();g.boundingSphere.radius+=.2;
    const mesh=new T.Mesh(g,material);
    mesh.name="garden-understory";mesh.raycast=()=>{};
    root.add(mesh);
  }
  return roots;
}
