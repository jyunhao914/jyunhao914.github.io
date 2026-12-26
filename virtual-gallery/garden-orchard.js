import {treeSway} from "./garden-occlusion.js?v=lantern143";
import {orchardHarvest} from "./orchard-harvest.js?v=pick134";
// Each planting is one indexed mesh. Local +Z faces the promenade on
// both sides, so signs and crops can share the same dimensions in metres.
export function gardenOrchard(T,root,{materials,textures,ground,barrier,barriers,daylight}){
  const {cos,sin,PI,abs,max,min}=Math,tau=2*PI;
  const V=(...p)=>new T.Vector3(...p),color=new T.Color();
  let seed=2756;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const vary=()=>rand()-.5;
  const names=["香蕉","酪梨","柳丁","草莓","椰子","蕃茄","西瓜","蘋果","葡萄","鳳梨"];
  const kinds=["Banana","Avocado","Orange","Strawberry","Coconut","Tomato","Watermelon","Apple","Grape","Pineapple"];
  const orchard=new T.Group();orchard.name="garden-orchard";root.add(orchard);
  // One small atlas for the botanical labels, veins, rind, bark and mulch.
  const canvas=document.createElement("canvas");
  canvas.width=2048;canvas.height=1024;
  const c=canvas.getContext("2d");
  function line(x,y,X,Y,w,tint){
    c.strokeStyle=tint;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function tile(id,make){
    c.save();c.translate(id%8*256,(id>>3)*256);
    c.beginPath();c.rect(0,0,256,256);c.clip();make();c.restore();
  }
  tile(0,()=>{c.fillStyle="#fff";c.fillRect(0,0,256,256);});
  for(let k=1;k<=5;k++)tile(k,()=>{
    // Slits in the banana blade, serrated strawberry leaflets, grape lobes.
    const width=t=>{
      const wave=sin(PI*t);
      if(k===1)return 108*wave**.38*(1-.1*t);
      if(k===2)return 112*wave**.89;
      if(k===3)return 109*wave**.49*(.955+.045*sin(136*t));
      if(k===4)return 98*wave**.34*(.89+.22*sin(4.92*PI*t)+.04*sin(151*t));
      return 112*(1-t)**.57;
    };
    c.beginPath();
    for(const side of [-1,1])for(let i=0;i<=128;i++){
      const t=side===1?1-i/128:i/128;
      c.lineTo(128+side*width(t),250-t*244);
    }
    c.closePath();c.clip();
    // Two opposing laminae meet at the pale midrib. Ripples have
    // different pitches on either side, as in a real unfolding leaf.
    const wash=c.createLinearGradient(0,0,256,0);
    const shades=["#aec68c","#e1e7bd","#ccd497","#fcf4c5","#a2b784","#d4e2bb","#c6cb7f"];
    shades.forEach((tone,i)=>wash.addColorStop(i/(shades.length-1),tone));
    c.fillStyle=wash;c.fillRect(0,0,256,256);
    for(let j=0;j<92;j++){
      const y=3*j;
      for(const s of [-1,1]){
        line(128,y,128+s*134,y-(k===1?19:62),rand()*2.4,j%2?"#ffffff27":"#1a37132a");
        if(k===1&&rand()<.045){
          c.globalCompositeOperation="destination-out";
          line(128+s*(18+rand()*57),y,128+s*125,y-13,1+rand()*5,"black");
          c.globalCompositeOperation="source-over";
        }
      }
    }
    if(k===1){
      for(let i=0;i<630;i++){
        const x=rand()*256,y=rand()*256;
        c.fillStyle=i%2?"#47562a21":"#fbf9b22a";
        c.beginPath();c.ellipse(x,y,.3+rand()*2.6,.23+rand(),-.31,0,tau);c.fill();
      }
      for(let y=0;y<265;y+=3+rand()*2){
        for(const side of [-1,1]){
          const dest=128+side*123;
          line(128,y,dest,y-18,2.1,"#45562a26");
          line(128,y+.88,dest,y-17,.88,"#fdffdb55");
        }
      }
    }
    line(126,252,127,3,k===1?8:4,"#36442842");
    c.beginPath();c.moveTo(123,254);c.lineTo(128,3);c.lineTo(132,254);
    c.fillStyle="#e6edb3";c.fill();
  });
  tile(6,()=>{
    c.fillStyle="#684835";c.fillRect(0,0,256,256);
    for(let j=0;j<1900;j++){
      const x=rand()*256,y=rand()*295;
      line(x,y,x+vary()*5,y-3-rand()**3*63,rand()**2*5,j%3?"#170c0540":"#f9d1a335");
    }
  });
  tile(7,()=>{
    c.fillStyle="#83a444";c.fillRect(0,0,256,256);
    for(let j=0;j<256;j++){
      for(let i=0;i<9;i++){
        const x=32*i+4*sin(j*.043+i)+5*vary();
        line(x,j,x+9+7*vary(),j,2,"#214e31ae");
      }
    }
  });
  tile(8,()=>{
    // Interlocking bracts overlap along diagonal spirals. The exposed
    // upper edges are gold, the creases and dry tips remain olive.
    c.fillStyle="#684723";c.fillRect(0,0,256,256);
    const dx=256/13,dy=256/14;
    for(let j=-1;j<16;j++)for(let i=-1;i<14;i++){
      const x=(i+.5*(j&1))*dx,y=j*dy;
      const stain=c.createLinearGradient(0,y-dy*.61,0,y+dy*.58);
      stain.addColorStop(0,"#ffce55");stain.addColorStop(.42,"#e2a239");
      stain.addColorStop(.74,(i+j)%4?"#ae752b":"#98813a");stain.addColorStop(1,"#5b5122");
      c.fillStyle=stain;c.beginPath();
      for(let k=0;k<6;k++){
        const a=PI/3*k;
        c.lineTo(x+sin(a)*dx*.55,y+cos(a)*dy*.65);
      }
      c.closePath();c.fill();
      const q=sin(i*55+j*4)*2;
      line(x-6,y+2,x+q,y-2,2.3,"#826127");line(x+q,y-2,x+5,y+3,2.2,"#966734");
      line(x-5,y+5,x+q,y,1.5,"#ffda77");line(x+q,y,x+4,y+6,1.5,"#fbca66");
      line(x+q,y+1,x+q-1,y+5,1.7,"#634516");
    }
  });
  tile(9,()=>{
    c.fillStyle="#f43d2d";c.fillRect(0,0,256,256);
    for(let j=0;j<9;j++)for(let i=0;i<12;i++){
      const x=9+21*i+j%2*10+vary()*4,y=8+j*29+vary()*6;
      c.fillStyle="#821a176b";c.beginPath();c.ellipse(x,y,5,8,.12,0,tau);c.fill();
      c.fillStyle="#f5cb78";c.beginPath();c.ellipse(x,y-1,2.1,4,.12,0,tau);c.fill();
    }
  });
  tile(10,()=>{
    c.fillStyle="#614735";c.fillRect(0,0,256,256);
    for(let j=0;j<4100;j++){
      const x=rand()*256,y=rand()*256;
      line(x,y,x+vary()*11,y+vary()*14,.4+rand()*2,j%3?"#190f0c44":"#deb27857");
    }
  });
  tile(11,()=>{
    const g=c.createRadialGradient(128,128,0,128,128,127);
    g.addColorStop(0,"#231915");g.addColorStop(.41,"#453523");g.addColorStop(.77,"#624837e9");g.addColorStop(1,"#76644300");
    c.fillStyle=g;c.fillRect(0,0,256,256);
    for(let j=0;j<1700;j++){
      const a=tau*rand(),r=125*rand()**.63,x=128+r*sin(a),y=128+r*cos(a);
      if(r<119-16*rand())line(x,y,x+vary()*9,y+vary()*7,rand()*4,j%3?"#170f0940":"#bca77269");
    }
  });
  // Fibrous leaf sheaths overlap down the banana pseudostem.
  tile(12,()=>{
    const glow=c.createLinearGradient(0,0,0,256);
    glow.addColorStop(0,"#a5aa4c");glow.addColorStop(.65,"#b1a359");glow.addColorStop(1,"#88733c");
    c.fillStyle=glow;c.fillRect(0,0,256,256);
    for(let j=0;j<670;j++){
      const x=rand()*256,y=rand()*283;
      line(x,y,x+vary()*4,y-6-rand()*89,1+rand()*3,j%2?"#fbeba82f":"#38271442");
    }
    for(let j=0;j<9;j++){
      const x=j*32;
      line(x,256,x+19,146,3,"#7e4f2da3");
      line(x+19,146,x+31,121,2,"#452d1e97");
    }
  });
  // Fine clusters fill gaps between the larger curling leaves.
  tile(13,()=>{
    for(let s=0;s<4;s++){
      const x0=20+s*67,y0=12+rand()*53;
      line(128,256,x0,y0,3,"#697e3e");
      for(let j=0;j<11;j++){
        const f=j/12,a=(j%2?1:-1)*(.47+rand()*.61);
        const x=128+(x0-128)*f,y=256+(y0-256)*f;
        c.save();c.translate(x,y);c.rotate(a);
        c.fillStyle=["#ccec9b","#a9b570","#c4dd89","#829c66"][j%4];
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-24,-18,-7,-53,0,-66);
        c.bezierCurveTo(14,-43,24,-18,0,0);c.fill();
        line(0,0,0,-58,1.6,"#f1ffb075");c.restore();
      }
    }
  });
  // Pale masks for ripening fruit; albedo is carried by each individual.
  for(const tileId of [14,15])tile(tileId,()=>{
    c.fillStyle="#e5e3d8";c.fillRect(0,0,256,256);
    for(let i=0;i<1900;i++){
      const x=rand()*256,y=rand()*256,r=.25+rand()**4*1.42;
      if(tileId===14)line(x,y,x+vary()*1.7,y+rand()*28,r,"#92834629");
      const spot=i%11===0;
      c.fillStyle=spot?(tileId===14?"#7a492488":"#90643443"):i%2?"#fffbcd85":"#ab984329";
      c.beginPath();c.ellipse(x,y,r,spot?r*1.19:r*.68,.11,0,tau);c.fill();
    }
  });
  for(let i=0;i<10;i++){
    const x=(i%5)*400,y=512+(i>=5?256:0);
    c.save();c.translate(x,y);
    c.fillStyle="#18342c";c.fillRect(0,0,400,256);
    c.strokeStyle="#bb9864";c.lineWidth=3;c.strokeRect(13,13,374,230);
    c.textAlign="center";c.fillStyle="#fff4df";
    c.font='bold 98px "Songti TC",serif';c.fillText(names[i],200,136);
    c.fillStyle="#ddbc85";c.font="36px Georgia,serif";c.fillText(kinds[i],200,201);
    c.restore();
  }
  const atlas=new T.CanvasTexture(canvas);textures.push(atlas);
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  // Use the same cutout and displacement for the sun map and the visitor.
  // Branches and the seed tray are rigid. Each blade flexes at its own base.
  const material=new T.MeshStandardMaterial({map:atlas,roughness:.81,vertexColors:true,alphaTest:.36,side:T.DoubleSide});
  materials.push(material);
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.vertexShader=`
      uniform vec4 parkWind;
      attribute float bend,botanical;
      varying vec3 plantCoord;
      varying float organ;
    `+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      ${treeSway}
      plantCoord=position;organ=botanical;
    `);
    s.fragmentShader=`
      uniform vec3 gardenRay,gardenSun;
      uniform float gardenSunPower,gardenNight;
      varying vec3 plantCoord;
      varying float organ;
    `+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float foliage=step(.5,organ)*(1.-step(1.5,organ));
      float skin=step(1.5,organ)*(1.-step(2.5,organ));
      float bark=step(2.5,organ)*(1.-step(3.5,organ));
      vec2 localUV=fract(vMapUv*vec2(8.,4.));
      float vein=abs(localUV.x-.5);
      float phase=(localUV.y-.156*vein)*367.;
      float scale=length(fwidth(plantCoord));
      float ridge=pow(max(.0,cos(phase)),5.)*(1.-smoothstep(.6,3.6,fwidth(phase)));
      float centre=1.-smoothstep(.008,.022+fwidth(vein),vein);
      float speckle=sin(plantCoord.y*541.+plantCoord.x*173.)*cos(plantCoord.z*433.+plantCoord.x*287.);
      float age=sin(plantCoord.z*8.7+plantCoord.y*4.8)*sin(plantCoord.x*7.7+plantCoord.z*4.4);
      float fine=1.-smoothstep(.0015,.012,scale);
      diffuseColor.rgb*=1.+foliage*(.16*ridge+.19*centre+.143*age)+skin*(.054*speckle*fine+.082*age);
      diffuseColor.rgb*=1.+bark*.18*age;
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.87-.29*foliage-.396*skin+.06*age,.36,.97);
    `).replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      float tissue=dot(diffuseColor.rgb,vec3(.23,.62,.15));
      float relief=foliage*(.00033*ridge+.0011*centre)+.00009*skin*fine*speckle+.0038*bark*tissue;
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 sx=cross(dy,normal),sy=cross(normal,dx);
      float det=dot(dx,sx);
      vec3 gradient=dFdx(relief)*sx+dFdy(relief)*sy;
      normal=normalize(normal-sign(det)*gradient/max(1e-8,abs(det)));
    `).replace("#include <opaque_fragment>",`
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      float back=smoothstep(-.21,.65,-dot(n,gardenRay));
      float transmit=foliage*gardenSunPower*(.11+.51*back);
      outgoingLight+=diffuseColor.rgb*gardenSun*vec3(1.12,1.04,.62)*transmit;
      outgoingLight+=diffuseColor.rgb*(.042+.04*skin)*(1.-gardenNight);
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=>"orchard-cuticle";
  const mobile=globalThis.matchMedia?.("(pointer:coarse)").matches;
  const white=0xffffff,stem=0x617238,green=0x66833f;
  const offset=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z);
  const polar=(p,a,r,h)=>offset(p,r*sin(a),h,r*cos(a));
  let xyz,uv,rgb,flex,index,fruits,parts;
  // Record contiguous vertices, including the crown, calyx or stems that
  // travel with the fruit. A bunch is harvested as a single unit.
  function harvestable(anchor,draw){
    const first=count();
    draw();
    fruits.push({first,end:count(),anchor});
  }
  const count=()=>xyz.length/3;
  function vertex(p,tint,texture,u,v,value=1,bend=0){
    parts.push(texture===13||texture>=1&&texture<=5?1:texture>=14&&texture<=15||texture===9?2:
      texture===6||texture===12?3:0);
    xyz.push(p.x,p.y,p.z);color.set(tint).multiplyScalar(value);
    rgb.push(color.r,color.g,color.b);flex.push(bend*5.8);
    if(texture<16)uv.push(((texture%8)*256+2+u*252)/2048,1-((texture>>3)*256+254-v*252)/1024);
    else{
      const k=texture-16;
      uv.push(((k%5)*400+2+396*u)/2048,1-(512+(k>=5?256:0)+254-v*252)/1024);
    }
  }
  function strip(k,b){index.push(k-b-1,k-b,k,k-b-1,k,k-1);}
  function panel(p,w,h,tint,texture,level=false){
    const k=count();
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
      vertex(offset(p,(x-.5)*w,level?0:(y-.5)*h,level?(.5-y)*h:0),tint,texture,x,y);
    }
    index.push(k,k+1,k+2,k,k+2,k+3);
  }
  function branch(a,b,r,tip,tint=white,tile=6,n=6,course=0){
    const dir=b.clone().sub(a).normalize();
    const x=V(0,abs(dir.z)>.93?1:0,abs(dir.z)>.93?0:1).cross(dir).normalize();
    const y=dir.clone().cross(x);
    for(const end of [0,1])for(let j=0;j<=n;j++){
      const radius=end?tip:r,u=j/n;
      const p=(end?b:a).clone().addScaledVector(x,radius*cos(tau*u)).addScaledVector(y,radius*sin(tau*u));
      const v=tile===12?(course+end)*.1:end;
      vertex(p,tint,tile,u,v,tile===12 ? .83+.17*v : end?1:.76);
      if(j&&end)strip(count()-1,n+1);
    }
  }
  // Project a folded blade along its midrib. Broad leaves arch under
  // their own weight, with the tip free to move independently in wind.
  function leaf(p,a,length,w,h,bow,tint,tile=2,steps=2){
    const twist=vary()*.84;
    // Low detail still advances the seed so locations and harvest IDs
    // agree across phones and desktops.
    if(!steps)return;
    for(let j=0;j<=steps;j++){
      const u=j/steps,q=polar(p,a,length*u,h*u+4*bow*u*(1-u));
      for(const s of [-1,0,1]){
        const end=polar(q,a+PI/2,w*s,w*(twist*s-.2*abs(s)));
        vertex(end,tint,tile,(s+1)*.5,u,(.69+.39*u)*(s===1?.87:1),u*u*min(.063,length*.103));
        if(j&&s>-1)strip(count()-1,3);
      }
    }
  }
  // Skin and flesh follow a different profile for each species. The
  // slight angular asymmetry is held fixed for all rings of one fruit.
  function fruit(p,r,h,tint,kind=-1,n=9){
    const tex=kind===6?7:kind===9?8:kind===3?9:kind===4?14:15;
    const rows=n<7?4:n<9?5:8;
    const phase=tau*rand(),lean=.13*vary(),stretch=kind===6?1.18+.37*rand():.97+.05*rand();
    const size=.88+.2*rand();
    const shade=new T.Color(tint).multiplyScalar(.88+.24*rand());
    if(!n)return;
    const sunSide=kind===7?new T.Color(0xf89645):kind===5?new T.Color(0xfabc45):shade;
    for(let j=0;j<=rows;j++){
      const t=j/rows,q=-cos(PI*t),s=sin(PI*t);
      for(let i=0;i<=n;i++){
        const a=tau*i/n,radial=cos(phase+a);
        let ratio=s,level=q;
        if(kind===1)ratio*=1-.51*q+.052*cos(a*3+phase);
        if(kind===3)ratio=s**.87*(1+.43*q);
        if(kind===4)ratio*=1+.077*cos(3*a+phase)-.13*q;
        if(kind===7||kind===5){
          const lobes=sin(5*a+phase);
          ratio=s**.71*(1+.039*lobes+(kind===7?.133:.026)*q);
          level=q*(1-.31*abs(q)**17)+.019*lobes*s;
        }
        if(kind===9)ratio=s**.51*(1-.093*q);
        if(kind===6&&q<-.87)level=-.91;
        const radius=r*size*ratio*(1+.029*radial);
        const y=h*level;
        const tone=shade.clone().lerp(sunSide,.41*max(0,radial)**3*s);
        const volume=.63+.37*t+.12*cos(a)+.075*radial;
        const point=offset(p,sin(a)*radius+lean*y,y,cos(a)*radius*stretch);
        vertex(point,tone,tex,i/n,t,volume);
        if(j&&i)strip(count()-1,n+1);
      }
    }
  }
  function sepals(p,rad,number){
    for(let j=0;j<number;j++){
      const a=j*tau/number;
      const b=count(),tip=polar(p,a,rad,-.23*rad);
      vertex(offset(p,0,.15*rad,0),0x667635,0,.5,.5,.89);
      for(const side of [-1,1])vertex(polar(p,a+.63*side,rad*.37,-.024*rad),0x698146,0,.5,.5);
      vertex(tip,0x99a444,0,.5,.5);
      index.push(b,b+1,b+3,b,b+3,b+2);
    }
  }
  function tree(base,k,scale){
    const h=(k===1?1.14:k===7?1.02:.96)*scale*(1+vary()*.28);
    const a0=tau*rand(),fork=polar(base,a0,.1+.089*rand(),h);
    const heel=base.clone().lerp(fork,.23);
    const elbow=polar(base,a0+1.21,.043,h*.66);
    tube([[offset(base,0,-.042,0),.209*h,0xb8b199,.69],[heel,.122*h,white,.96],
      [elbow,.091*h,white],[fork,.071*h,white]],11,6,.14);
    for(let j=0;j<6;j++){
      const a=a0+j*2.4+vary()*.47;
      const start=j<3?fork:fork.clone().lerp(elbow,(j-2)*.29);
      const bend=polar(start,a,.29*h,(.13+.26*rand())*h);
      const node=polar(start,a+.39*vary(),(.46+.31*rand())*h,(.44+.51*rand())*h);
      tube([[start,.059*h,white],[bend,.046*h,white],[node,.028*h,white]],6,6,.13);
      for(let s=0;s<4;s++){
        const az=a+s*1.64+.38*vary();
        const origin=s===0?bend:node.clone().lerp(bend,.13*s);
        const tip=polar(origin,az,h*(.29+.41*rand()),(.088+rand()*.56)*h);
        const knuckle=origin.clone().lerp(tip,.55);knuckle.y+=.073*h;
        tube([[origin,.019,white],[knuckle,.011,white],[tip,.004,white]],4,6);
        const tint=new T.Color(k===1?0x396838:k===2?0x3f692f:0x577a32).lerp(new T.Color(0x8ea445),rand()*.49);
        const fresh=tint.clone().lerp(new T.Color(0xb3c268),.46);
        const m=10;
        for(let q=0;q<m;q++){
          const t=q/m,point=t<.5?origin.clone().lerp(knuckle,t*2):knuckle.clone().lerp(tip,t*2-1);
          const detail=mobile&&q>6?0:2;
          const direction=az+q*2.4+vary()*.63;
          const length=(k===1?.32:.22)*(.62+.79*rand());
          const outer=polar(point,direction,.21+.17*rand(),.156+vary()*.22);
          if(q%3===0){
            if(detail)branch(point,outer,.008,.002,0x81844c,0,3);
            leaf(outer,direction,.29,.16,.07+vary()*.3,.034,tint,13,detail);
            leaf(outer,direction-.9,length,.084,-.043,.057,fresh,2,detail);
          }
          leaf(point,direction,length,(k===1?.079:.069)*(.74+.45*rand()),vary()*.27,.062,q%5?tint:fresh,2,detail);
        }
        if(s===0||s===2||rand()<.14){
          const stemPoint=tip.clone().lerp(knuckle,.46);
          const length=(k===1?.119:k===2?.074:.081)*(.83+.28*rand());
          const q=polar(stemPoint,az,.058,-length-.078-.081*rand());
          const bud=offset(q,0,length*(k===7?.63:.95),0);
          branch(stemPoint,bud,.005,.003,stem,0,4);
          const hue=k===1?(rand()>.47?0x698334:0x394928):
            k===2?(rand()>.58?0xf7ab28:0xfa8219):(rand()>.23?0xc72b1b:0xba4020);
          harvestable(bud,()=>{
            fruit(q,k===1?length*.59:length*1.08,length,hue,k,mobile?8:11);
            if(k===2)sepals(bud,.019,5);
          });
        }
      }
    }
  }
  // A connected tube following the local tangent. Parallel transport keeps
  // the seam on the same side of a bending sheath or curled fruit.
  function tube(nodes,sides,texture,ripple=0){
    let side;
    for(let j=0;j<nodes.length;j++){
      const [center,r,tint,shade=1,bend=0]=nodes[j],t=j/(nodes.length-1);
      const axis=nodes[min(j+1,nodes.length-1)][0].clone().sub(nodes[max(j-1,0)][0]).normalize();
      if(!side)side=V(0,abs(axis.z)>.91?1:0,abs(axis.z)>.91?0:1).cross(axis).normalize();
      else side.addScaledVector(axis,-side.dot(axis)).normalize();
      const cross=axis.clone().cross(side);
      for(let k=0;k<=sides;k++){
        const a=k*tau/sides;
        const radius=r*(1+ripple*(.62*sin(a*3+.61*t)+.38*sin(5*a-.51*t)));
        const p=center.clone().addScaledVector(side,cos(a)*radius).addScaledVector(cross,sin(a)*radius);
        vertex(p,tint,texture,k/sides,t,shade*(.95+.06*cos(3*a+.91*t)),bend);
        if(k&&j)strip(count()-1,sides+1);
      }
    }
  }
  // The petiole grows above the sheath before the blade unfolds.
  // Left and right laminae roll down independently. The outside edges
  // twist and split more as old leaves lose water.
  function bananaFrond(start,angle,reach,rise,bow,width,tone,age){
    const dry=age>.94;
    const length=mobile?9:14,cols=mobile?4:6;
    const skew=vary()*.42,roll=vary()*1.35,phase=tau*rand();
    const lineAt=t=>polar(start,angle+skew*t,reach*(t+.084*sin(t*PI)),
      rise*t+bow*4*t*(1-t));
    const ribs=[];
    for(let i=0;i<=5;i++){
      const u=i/5;
      ribs.push([lineAt(u*.92),width*(.092-.085*u),dry?0xb28a54:0xc3ca76,.83+.27*u,.046*u*u]);
    }
    tube(ribs,4,0);
    const leafColor=new T.Color(tone),old=new T.Color(dry?0x774632:0xb3973d);
    const collar=.10+rand()*.087;
    for(let j=0;j<=length;j++){
      const f=j/length,t=collar+f*(1-collar),mid=lineAt(t);
      const az=angle+PI/2+skew*t*1.42;
      const camber=roll*(t-.24)+.18*sin(phase+t*4.6);
      for(let k=0;k<=cols;k++){
        const v=2*k/cols-1,u=abs(v),wave=sin(f*23+v*4+phase);
        const span=width*(.86+.11*sin(PI*f)+.069*wave)*(dry?.57:1);
        const sag=span*(v*camber-u**1.35*(.42+.29*age+.12*wave));
        const q=polar(mid,az,span*v,sag+.045*wave*u*u*age);
        const end=sin(f*8+v*4.12)*.17+.52*f+.61*u;
        const pigment=leafColor.clone().lerp(old,T.MathUtils.smoothstep(end*age,.49,1.01));
        const light=(.72+.33*f+.15*sin(2.1*f))*(1-.23*u*u+.046*wave);
        vertex(q,pigment,1,k/cols,f,light,t*t*.047);
        if(j&&k)strip(count()-1,cols+1);
      }
    }
  }
  function bananaHand(stemTop,angle,ripe,scale){
    const reach=.673*scale,tip=polar(stemTop,angle,reach,-.31*scale);
    const upper=polar(stemTop,angle,.32*scale,.022);
    tube([[stemTop,.051,0x6a8841],[upper,.046,0x9caa53],[polar(upper,angle,.21*scale,-.092),.036,0x94a248],
      [tip,.029,0x7a8a46]],7,14);
    const levels=4+Math.floor(rand()*3),hands=.117*scale;
    const axis=t=>polar(tip,angle+.27*t,.046*scale*sin(2.3*t),-hands*levels*t);
    const mid=axis(.51),end=axis(1);
    // Every finger curves up from the central rachis. The blossom is part
    // of this same pick, so no spike is left floating during regrowth.
    harvestable(tip,()=>{
      tube([[tip,.031,0x768037],[mid,.027,0x89994a],[end,.019,0x999047]],6,14);
      const yellow=new T.Color(0xffd351),green=new T.Color(0x91b146),gold=new T.Color(0xe8b436);
      const start=rand()*.61;
      for(let j=0;j<levels;j++){
        const order=j/(levels-1),center=axis(j/levels);
        const count=10-Math.floor(order*2);
        for(let i=0;i<count;i++){
          const a=start+tau*i/count+.31*j+vary()*.083;
          const size=scale*(.92+.17*rand()-.23*order);
          const len=size*(.186+.049*rand()),curl=size*(.108+.054*rand());
          const width=size*(.031+.005*rand());
          const yellowness=T.MathUtils.clamp(ripe-.5*order+vary()*.24,0,1);
          const pigment=green.clone().lerp(yellow,yellowness).lerp(gold,.18*rand());
          const nodes=[];
          const ribs=mobile?5:7;
          for(let k=0;k<=ribs;k++){
            const t=k/ribs;
            const r=width*(.30+.76*Math.pow(sin(PI*t),.52));
            const p=polar(center,a+.047*sin(t*PI),len*(t+.21*sin(t*PI))+.016,
              curl*(t*t-.258*sin(PI*t)));
            const glow=.62+.46*t+.06*cos(a);
            nodes.push([p,r,pigment,glow]);
          }
          tube(nodes,mobile?5:7,14,.084);
          const last=nodes.at(-1)[0];
          branch(last,polar(last,a,.003,.008),.010,.004,deepBrown,0,4);
        }
      }
      const bud=offset(end,0,-.072,0);
      tube([[end,.018,0x987047],[bud,.061,0xa6496c],[offset(bud,0,-.058,0),.078,0x943445],
        [offset(bud,0,-.127,0),.054,0x6c2340],[offset(bud,0,-.219,0),.003,0x562340]],11,14,.084);
      for(let i=0;i<4;i++){
        leaf(bud,i*1.6,.109,.037,-.089,.028,i%2?0xb65556:0x983651,2,4);
      }
    });
  }
  function palm(base,banana,scale,order){
    const height=(banana?2.26:4.02)*scale;
    const angle=order*2.4+vary()*.84;
    const lean=(banana?.19:.54)+vary()*.45;
    const radius=(banana?.142:.174)*scale**.53;
    const at=t=>polar(base,angle+.36*t,lean*t**1.5,height*t);
    const trunk=[],steps=banana?12:24;
    for(let j=0;j<=steps;j++){
      const u=j/steps,r=radius*(1-.39*u+.37*(1-u)**14+.095*sin(PI*u));
      const tone=banana?new T.Color(0xcf9153).lerp(new T.Color(0xc2dd82),u):new T.Color(0xdeceae);
      trunk.push([at(u),r,tone,.68+.28*u+.063*sin(u*8)]);
      if(!banana&&j>0&&j<steps){
        trunk.push([at(u+.005),r*1.061,0x9a7954,.71]);
        trunk.push([at(u+.012),r*1.043,0xe9d2ba,.91]);
      }
    }
    tube(trunk,mobile?9:13,banana?12:6,.047);
    const crown=at(1);
    if(banana){
      // Overlapping, curling remnants of leaf sheaths, fading toward the ground.
      for(let i=0;i<13;i++){
        const a=angle+i*2.39,u=.26+rand()*.70;
        const w=.32+.47*rand(),span=.20+.31*rand(),flare=.042+.088*rand();
        for(let j=0;j<=7;j++){
          const t=j/7,f=max(.006,u-span*t),r=radius*(1-.39*f+.37*(1-f)**14+.095*sin(PI*f));
          const peel=at(f);
          for(let k=-1;k<=1;k++){
            const q=polar(peel,a-.36*t+w*k*(1-.78*t),r*1.031+t*t*flare+.008*abs(k),-.075*k*t-.06*abs(k)*t);
            vertex(q,i%3?0xe7cca1:0xbf956f,12,.5+k*.25,1-t,.83+.14*sin(t*PI)+.17*k);
            if(j&&k>-1)strip(count()-1,3);
          }
        }
      }
      const bearing=order===0?-.43:1.04*vary()+.73*sin(angle);
      const n=11+Math.floor(4*rand());
      for(let j=0;j<n;j++){
        const age=1-j/(n-1);
        let a=angle+j*2.399+vary()*.41;
        if(age>.48&&cos(a-bearing)>.65)a+=(sin(a-bearing)>0?1:-1)*.93;
        const dying=age>.94;
        const l=scale*(dying?.42+rand()*.47:(.53+1.16*sin(.28+age*2.74))*(.84+.25*rand()));
        const h=scale*(dying?-1.06-rand()*.56:1.55-2.61*age+vary()*.47);
        const base=at(1-.11*age**2);
        const tone=dying?0xbb8c53:age>.74?0x889540:age>.21?0x538141:0x8db945;
        bananaFrond(base,a,l,h,scale*(.24+.51*age),scale*(.238+.102*rand()),tone,age);
      }
      // The young successor shoot bears no fruit yet.
      if(order!==2){
        const sucker=polar(base,angle+1.91,.4+.23*rand(),.03),size=(.56+.59*rand())*scale;
        const tip=offset(sucker,.045,.41*size,.047);
        tube([[sucker,.086,0xc0ae71],[tip,.039,0xb5ce74]],7,12);
        for(let j=0;j<5;j++){
          bananaFrond(tip,j*2.4+angle,size*(.71-.11*j),size*(-.13+.23*j),.25*size,.14*size,
            j%2?0x5e9140:0x84a839,.84-.19*j);
        }
      }
      bananaHand(crown,bearing,[1.08,.43,.84,.34,.75][order],min(1.07,.63+.39*scale));
      return;
    }
    const n=15;
    for(let j=0;j<n;j++){
      const a=angle+j*2.39+vary()*.38,L=(1.43+rand()*.74)*scale;
      const age=1-j/(n-1),y=(1.42-age*2.78)*scale,bow=.43+.29*age;
      let last=crown;
      const m=16;
      for(let i=1;i<=m;i++){
        const u=i/m,t=polar(crown,a+.09*sin(PI*u),L*u,y*u+4*bow*u*(1-u));
        const show=!mobile||j%5!==3;
        if(show)branch(last,t,.035-.029*u,.032-.028*u,age>.89?0x917441:0x829541,0,4);
        last=t;
        for(const sign of [-1,1]){
          const l=(.14+.51*sin(u*PI))*(.85+.24*rand());
          leaf(t,a+sign*(1.45-.55*u),l,.059,-l*(.39+.47*rand()+.54*age),.079,
            age>.89?0xa18957:j%3?0x4b743b:0x799040,5,!show?0:mobile?1:2);
        }
      }
    }
    // Offset clusters follow separate branching flower stalks.
    for(let k=0;k<3;k++){
      const a=angle+k*2.094,axil=polar(crown,a,.216,-.154);
      branch(crown,axil,.031,.023,stem,0);
      for(let j=0;j<3+(order+k)%2;j++){
        const q=polar(axil,a-1.39+.86*j,.228+.045*rand(),-.094-.194*(j%2));
        const bud=q.clone().lerp(axil,.39);
        branch(axil,bud,.018,.013,stem,0,4);
        const size=.92+.12*rand();
        harvestable(bud,()=>fruit(q,.128*size,.156*size,j%2?0x9ca54a:0xc1ad49,4,11));
      }
    }
  }
  const deepBrown=0x4f3423;
  function groundCrop(p,k){
    if(k===9){
      for(let j=0;j<28;j++){
        const f=j/28;
        leaf(p,2.4*j+.3*vary(),(.45+.18*rand())*(1-f*.84),.062,.067+f*.52+vary()*.14,.094,
          j<4?0x968a49:j%2?0x497453:0x6e915d,5,mobile&&j%4===2?0:3);
      }
      const top=offset(p,vary()*.12,.494+.17*rand(),vary()*.09);
      const bud=offset(top,0,-.153,0);
      branch(p,bud,.033,.025,green,0);
      harvestable(bud,()=>{
        fruit(top,.116,.163,rand()<.67?0xfef5d3:0xc7e48a,9,12);
        for(let i=0;i<9;i++)leaf(bud,i*.7,.144,.027,.118,.042,0x98a351,5,2);
        for(let j=0;j<13;j++)leaf(offset(top,0,.141,0),j*2.4,.127-.009*j,.03,.106+.011*j,.028,green,5);
      });
    }
    if(k===3){
      for(let j=0;j<9;j++){
        const a=j*2.4,t=polar(p,a,.09,.064+.126*rand());
        branch(p,t,.004,.003,green,0,3);
        for(const s of [-1,0,1])leaf(t,a+s,.117,.044,.01,.018,j%3?0x608632:0x80a63d,3);
      }
      if(p.x*p.z%1>.47){
        const bloom=offset(p,.121,.226,.051);
        branch(p,bloom,.003,.0015,0x829546,0,3);
        for(let j=0;j<5;j++)leaf(bloom,j*tau/5,.029,.014,.007,.009,0xfff4e9,2,1);
        fruit(bloom,.009,.011,0xf5b451,-1,5);
      }
      for(let j=0;j<6;j++){
        const a=j*2.44+vary()*.27,q=polar(p,a,.14+.076*rand(),.056+.05*rand());
        const calyx=offset(q,0,.05,0);
        branch(p,calyx,.004,.0025,green,0,4);
        harvestable(calyx,()=>{
          fruit(q,.038,.049,rand()<.12?0xffd2ad:0xffdbce,3,8);
          for(let i=0;i<5;i++)leaf(calyx,i*1.25,.033,.013,-.014,.012,green,5,1);
        });
      }
    }
    if(k===6){
      for(let j=0;j<4;j++){
        const angle=j*1.67+vary();
        let last=p;
        for(let q=0;q<5;q++){
          const next=polar(p,angle+.21*sin(q),q*.203,.048);
          if(q)branch(last,next,.011,.008,stem,0,4);
          for(const s of [-1,1])leaf(next,angle+s*1.44,.234,.104,.056,.052,0x719145,4);
          last=next;
        }
      }
      const r=.134+.073*rand(),a=vary()*2.14;
      const melon=polar(p,a,.25,.91*r);
      const stemEnd=offset(melon,0,.028,-.93*r);
      branch(offset(p,0,.047,0),stemEnd,.009,.006,stem,0,4);
      harvestable(stemEnd,()=>fruit(melon,r,r,rand()<.5?0xf4edd4:0xa6d190,6,14));
    }
    if(k===5){
      const stake=offset(p,0,1.5,.028);
      branch(p,stake,.017,.014,0xb0915f,0,6);
      branch(p,offset(stake,0,-.096,0),.018,.008,stem,0,5);
      const phase=rand()*tau;
      for(let j=0;j<9;j++){
        const a=phase+2.39*j+vary()*.5,base=offset(p,0,.19+j*.131,0),q=polar(base,a,.237,.104);
        branch(base,q,.011,.006,stem,0,4);
        for(let i=0;i<5;i++){
          const t=q.clone().lerp(base,.16*i);
          leaf(t,a+(i%2?1:-1),.182,.069,-.103,.064,i%2?0x6e9333:0x486c2b,4);
        }
        if(j%2)continue;
        for(let i=0;i<3;i++){
          const end=polar(q,a+i*2.1,.069,-.093-.034*i);
          const bud=offset(end,0,.054,0);
          branch(q,bud,.006,.004,green,0,3);
          const ripeness=rand()-.13*i;
          const hue=ripeness<.04?0xabac44:ripeness<.23?0xe07733:0xdb3720;
          harvestable(bud,()=>{
            fruit(end,.061,.058,hue,5,7);
            sepals(offset(end,0,.042,0),.034,5);
          });
        }
      }
    }
  }
  function vines(z){
    for(const x of [-3,-1,1,3]){
      const p=V(x,0,z);
      // The main vine emerges alongside the post, winds up to the first
      // wire and divides into two arms carrying the hanging fruit.
      const nodes=[];
      for(let i=0;i<=14;i++){
        const h=i/14;
        const root=polar(p,x+h*7.3,.085+.036*cos(h*11),2.1*h);
        nodes.push([root,.016+.022*(1-h)**3,0xd2bf99,.84+.14*h]);
      }
      tube(nodes,5,6,.15);
      const joint=nodes.at(-1)[0];
      for(const side of [-1,1]){
        const yoke=offset(joint,side*.37,-.059,side*.14);
        tube([[joint,.019,0xcdb084],[yoke,.014,0xc6a474],[offset(p,.8*side,2.11,side*.31),.006,0xb9b472]],4,6);
        for(let i=0;i<3;i++){
          const knot=joint.clone().lerp(yoke,.17+.37*i);
          leaf(knot,i*2.39+x,.21,.096,-.14+.13*cos(i+x),.061,0x698541,4);
        }
      }
      branch(p,offset(p,0,2.29,0),.052,.041);
      branch(p,offset(p,.161,2.134,0),.04,.02);
      branch(offset(p,0,2.12,-.49),offset(p,0,2.12,.49),.043,.043);
    }
    for(const side of [-1,1])branch(V(-3.2,2.153,z+.35*side),V(3.2,2.153,z+.35*side),.035,.026);
    for(let j=0;j<27;j++){
      const x=-3.2+j*.248,tip=V(x,2.124+.115*rand(),z+.21*vary());
      branch(offset(tip,0,0,-.36),offset(tip,0,.01,.35),.015,.009);
      for(let k=0;k<9;k++){
        const q=offset(tip,0,0,vary()*.69);
        leaf(q,2.39*k,.324,.147,-.19+.41*rand(),.094,k%3?0x658735:0x94a343,4);
      }
      if(j%2)continue;
      const end=offset(tip,.1*vary(),-.114-.19*rand(),.213+.143*rand());
      branch(tip,end,.007,.004,stem,0,4);
      const hue=j%3?0x54355c:0x99b348;
      const lean=.083*vary(),n=22+Math.floor(vary()*6);
      leaf(tip,1.66,.29,.132,-.39,.08,0x669450,4,3);
      harvestable(end,()=>{
        for(let k=0;k<n;k++){
          const d=k/n,q=polar(end,k*2.4+.38*vary(),.059*(1-d*d)+.011*rand(),-.241*d);
          q.x+=lean*d;
          fruit(q,.034,.038,k%4?hue:(j%3?0x776181:0xc1d360),8,mobile?(k%3===1?0:5):6);
        }
      });
    }
  }
  function plot(k){
    xyz=[];uv=[];rgb=[];flex=[];index=[];fruits=[];parts=[];
    const direction=k<5?1:-1;
    const x=69-direction*3.55,z=1-10*(k%5);
    function obstacle(u,v,w,d,h=1){
      const X=x+direction*v,Z=z-direction*u;
      if(barrier)barrier(X,Z,d,w,h);
      else barriers?.push({x:X,z:Z,width:d,depth:w,height:h});
    }
    if([0,1,2,4,7].includes(k)){
      for(const [i,[u,v]] of [[.09,.13],[-2.49,-.22],[2.37,-.51],[-1.43,-3.55],[1.49,-3.68]].entries()){
        const p=V(u+(i?vary()*.53:0),0,v+(i?vary()*.83:0));
        const size=i===0?1.04:.80+.36*rand();
        panel(offset(p,0,.009,0),2.14,2.13,white,11,true);
        if(k===0||k===4)palm(p,k===0,size,i);
        else tree(p,k,size);
        obstacle(p.x,p.z,.31,.31,2);
        for(let j=0;j<6;j++){
          const a=j*1.04+vary()*.42,r=.33+.29*rand();
          const foot=polar(p,a,.088,.093),knot=polar(p,a+.27,r*.58,.023),end=polar(p,a-.14,r,-.018);
          tube([[foot,.057,white,.56],[knot,.032,white,.69],[end,.007,white,.83]],5,6);
          branch(knot,polar(p,a+.75,r*.82,-.014),.024,.004,white,6,4);
        }
        for(let j=0;j<54;j++){
          const q=polar(p,tau*rand(),.26+rand()*.69,.011);
          const a=tau*rand();
          if(j%3===0)leaf(q,a,.17+.14*rand(),.049,.002,.014,j%2?0x8c7838:0x96744f,2,2);
          else leaf(q,a,.046+.083*rand(),.018,.04+.04*rand(),.017,j%2?0x527539:0x8c9942,5,1);
        }
      }
    }else if(k===8){
      for(const v of [.45,-2.44,-5.15]){
        vines(v);
        for(const u of [-3,-1,1,3]){
          obstacle(u,v,.17,.17,2.12);
          panel(V(u,.014,v),1.24,1.21,white,11,true);
        }
      }
    }else{
      const step=k===3?.56:k===6?1.48:k===5?.91:1.01;
      for(let row=0;row<3;row++){
        const v=.65-row*2.28;
        const width=k===6?1.58:k===3?.74:1.02;
        for(let i=-3;i<=3;i++)panel(V(i,.113,v),1,width,white,10,true);
        for(const sign of [-1,1]){
          branch(V(-3.57,.058,v+sign*width*.5),V(3.57,.058,v+sign*width*.5),.075,.075,white,6,6);
          branch(V(3.5*sign,.058,v-width*.5),V(3.5*sign,.058,v+width*.5),.074,.074);
        }
        obstacle(0,v,7.14,width+.14,.18);
        for(let j=-Math.floor(3.24/step);j<=Math.floor(3.24/step);j++){
          const u=j*step+.16*vary();
          groundCrop(V(u,.113,v+vary()*(k===6?.36:.19)),k);
        }
      }
    }
    // The name boards sit just outside the stone paving, leaving the
    // entire promenade available for passing, turning or approaching.
    const u=direction*.82;
    branch(V(u,0,1.76),V(u,1.058,1.76),.043,.043);
    const begin=count();
    panel(V(u,.883,1.806),.827,.477,0xac8a54,0);
    panel(V(u,.883,1.811),.813,.463,white,16+k);
    // Angle the face a few degrees toward the approaching visitor.
    for(let i=3*begin;i<xyz.length;i+=3)xyz[i+2]+=.16*(xyz[i]-u)*direction;
    obstacle(u,1.74,.78,.17);
    const geometry=new T.BufferGeometry();
    for(const [name,values,n] of [["position",xyz,3],["uv",uv,2],["color",rgb,3],["bend",flex,1],["botanical",parts,1]])
      geometry.setAttribute(name,new T.Float32BufferAttribute(values,n));
    geometry.setIndex(index);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const patch=new T.Mesh(geometry,material);
    patch.name="orchard-"+kinds[k].toLowerCase();
    patch.userData.label=names[k];patch.userData.decorative=true;
    patch.raycast=()=>{};patch.rotation.y=direction*PI*.5;patch.position.set(x,ground(x,z),z);
    patch.userData.fruits=fruits;
    orchard.add(patch);
  }
  names.forEach((_,i)=>plot(i));
  xyz=uv=rgb=flex=index=parts=null;
  const harvest=orchardHarvest(T,orchard);
  function frame(position,now,reduced){

    const local=position.z-root.position.z;
    orchard.visible=position.x>14 || position.y>8;
    if(orchard.visible)for(const row of orchard.children){
      row.visible=position.y>10 || abs(row.position.z-local)<32;
    }
    harvest.update();
  }
  return {frame,harvest};
}
