import {computeNormals} from "./geometry-normals.js?v=light191";
import {treeSway} from "./garden-occlusion.js?v=nature200";
import {orchardHarvest} from "./orchard-harvest.js?v=pick134";
// Each planting is one indexed mesh. Local +Z faces the promenade on
// both sides, so signs and crops can share the same dimensions in metres.
export function gardenOrchard(T,root,{materials,textures,ground,barrier,barriers,daylight}){
  const {cos,sin,PI,abs,max,min}=Math,tau=2*PI;
  const V=(...p)=>new T.Vector3(...p),color=new T.Color();
  let seed=2756;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const vary=()=>rand()-.5;
  // Keep the planting survey and all pick IDs independent of visual detail.
  let finishSeed=425312;
  const detail=()=>((finishSeed=Math.imul(1664525,finishSeed)+1013904223>>>0)/4294967296);
  let boardSeed=71652;
  const finish=()=>((boardSeed=Math.imul(1664525,boardSeed)+1013904223>>>0)/4294967296);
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
      if(k===2)return 110*wave**.74*(1-.13*t+.011*sin(t*177));
      if(k===3)return 109*wave**.49*(.955+.045*sin(136*t));
      if(k===4)return 103*wave**.39*(.76+.32*sin(4.92*PI*t)+.055*sin(151*t));
      return 112*(1-t)**.57;
    };
    c.beginPath();
    for(const side of [-1,1])for(let i=0;i<=128;i++){
      const t=side===1?1-i/128:i/128;
      c.lineTo(128+side*width(t)*(1+.043*sin(14*t+side)+.019*sin(33*t+side)),250-t*244);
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
        line(128,y,128+s*134,y-(k===1?19:62),rand()*2.4,j%2?"#ffffff17":"#1a371319");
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
    if(k===1){
      // Older banana leaves tear open along the lateral veins. Cut the
      // finished wash so the stippling cannot fill these openings again.
      for(const side of [-1,1])for(let i=0;i<9;i++){
        const y=36+i*21+sin(i*19+side)*8;
        const root=128+side*(39+23*sin(i*3.71+side*1.7)),edge=128+side*126;
        const gap=2+7*(.5+.5*sin(i*2.77+side));
        line(root,y,edge,y-17,1.7,"#7b542b9f");
        c.globalCompositeOperation="destination-out";
        c.beginPath();c.moveTo(root,y);
        c.lineTo(edge,y-17);c.lineTo(edge,y-17-gap);c.fill();
        c.globalCompositeOperation="source-over";
      }
    }
    if(k!==1&&k!==5){
      // Recessed secondaries, curving towards the margin on both faces.
      const pairs=k===4?6:10;
      for(const side of [-1,1])for(let j=0;j<pairs;j++){
        const t=(j+.5*detail())/pairs,y=232-187*t,reach=side*(114-69*t*t);
        const dy=k===4?24+j*5:33+detail()*28;
        for(let n=0;n<2;n++){
          c.beginPath();c.moveTo(128,y+n);
          c.bezierCurveTo(128+reach*.33,y-dy*.28+n,128+reach*.89,y-dy*.45+n,128+reach,y-dy+n);
          c.strokeStyle=n?"#43563778":"#ffffcfa5";c.lineWidth=n?.96:1.95;c.stroke();
        }
        for(let i=1;i<=4;i++){
          const f=i/5,x=128+reach*f,v=y-dy*f*.77;
          line(x,v,x+side*(11+detail()*17),v+11,.7,"#ffffdf75");
        }
      }
      for(let i=0;i<880;i++){
        c.fillStyle=i%2?"#50552626":"#effbb521";
        c.fillRect(detail()*256,detail()*256,detail()*4,detail()*2.8);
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
    c.fillStyle="#90ae55";c.fillRect(0,0,256,256);
    for(let j=0;j<256;j++){
      for(let i=0;i<9;i++){
        const x=32*i+3.5*sin(j*.043+i)+6*vary()+2.4*cos(j*.16+3*i);
        const w=10.1+8*vary()+2.4*sin(j*.081+i);
        line(x-3,j,x+w+3,j,2.7,"#34562942");
        line(x,j,x+w,j,1.4,"#184d27bd");
        line(x+w*.37,j,x+w*.68,j,2.2,"#13402088");
        line(x+20,j,x+21+detail()*5,j,1.3,"#46923769");
      }
      // Meet in a pale strip between two stripes at the UV join.
      const edge=c.createLinearGradient(0,0,256,0);
      edge.addColorStop(0,"#86a752");edge.addColorStop(.055,"#86a75200");
      edge.addColorStop(.945,"#86a75200");edge.addColorStop(1,"#86a752");
      c.fillStyle=edge;c.fillRect(0,j,256,1);
    }
  });
  tile(8,()=>{
    // Interlocking bracts overlap along diagonal spirals. The exposed
    // upper edges are gold, the creases and dry tips remain olive.
    c.fillStyle="#685a33";c.fillRect(0,0,256,256);
    const dx=256/11,dy=256/10;
    for(let j=-1;j<16;j++)for(let i=-1;i<14;i++){
      const x=(i+.5*(j&1))*dx+sin(i*4+j)*1.71,y=j*dy+cos(i+j*3)*1.82;
      const stain=c.createLinearGradient(0,y-dy*.61,0,y+dy*.58);
      stain.addColorStop(0,(i+j)%3?"#fbd47a":"#ebbc43");stain.addColorStop(.42,(i+j)%4?"#d69530":"#cb982b");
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
      for(let l=0;l<7;l++){
        const u=x+q+8*detail()-4,b=y+2*detail();
        line(u,b,u-1,b-5*detail(),detail()*2,"#72512acc");
        line(u,b+3,u+.8,b+3+5*detail(),detail()*1.9,"#ffe196cb");
      }
    }
    for(let i=0;i<3400;i++){
      c.fillStyle=i%3?"#58321848":"#fff78e99";
      c.fillRect(256*detail(),256*detail(),.3+detail()*1.84,.4+detail()*2.28);
    }
  });
  tile(9,()=>{
    const gradient=c.createLinearGradient(0,0,0,256);
    gradient.addColorStop(0,"#e28346");gradient.addColorStop(.24,"#ee3223");
    gradient.addColorStop(1,"#ff5139");c.fillStyle=gradient;c.fillRect(0,0,256,256);
    for(let j=0;j<9;j++)for(let i=0;i<12;i++){
      const x=9+21*i+j%2*10+vary()*4,y=8+j*29+vary()*6;
      const dent=c.createRadialGradient(x,y-2,2,x,y,10);
      dent.addColorStop(0,"#640714db");dent.addColorStop(.57,"#a6191555");dent.addColorStop(1,"#dd302400");
      c.fillStyle=dent;c.fillRect(x-10,y-10,20,20);
      line(x-3,y+6,x+3,y+6,1.3,"#ff9e54a1");
      c.fillStyle="#f5cb78";c.beginPath();c.ellipse(x,y-1,2.1,4,.12,0,tau);c.fill();
    }
  });
  tile(10,()=>{
    c.fillStyle="#463322";c.fillRect(0,0,256,256);
    for(let i=0;i<2800;i++){
      const x=detail()*256,y=detail()*256,r=1+detail()**3*8;
      c.fillStyle="#24150691";c.beginPath();c.ellipse(x,y+r*.22,r,r*.65,.4,0,tau);c.fill();
      c.fillStyle=i%2?"#99755780":"#69503eaf";c.beginPath();c.ellipse(x,y-r*.31,r*.74,r*.63,.4,0,tau);c.fill();
    }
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
        c.scale(.91+.18*sin(j*3.5+s),.78+.22*cos(j*4.32+s));
        const lamina=c.createLinearGradient(-15,0,16,0);
        lamina.addColorStop(0,"#81a18c");
        lamina.addColorStop(.48,j%3?"#c4d89d":"#98c078");
        lamina.addColorStop(.55,"#749068");lamina.addColorStop(1,"#abc271");
        c.fillStyle=lamina;
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-24,-18,-7,-53,0,-66);
        c.bezierCurveTo(14,-43,24,-18,0,0);c.fill();
        line(0,0,0,-58,1.6,"#f1ffb075");
        for(let i=1;i<5;i++)for(const side of [-1,1])
          line(0,-8*i,side*(14-i),-13-8*i,1,"#ebffd556");
        c.restore();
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
      uniform vec4 gardenWeather;
      uniform float gardenSunPower,gardenNight,gardenAmbient;
      // Continuous three-dimensional noise across the longitudinal seam.
      float specks(vec3 p){
        p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float stipple(vec3 p){
        vec3 i=floor(p),d=fract(p);
        d=d*d*(3.-2.*d);
        vec3 u=vec3(1.,0.,0.);
        return mix(mix(mix(specks(i),specks(i+u),d.x),
                       mix(specks(i+u.yxz),specks(i+u+u.yxz),d.x),d.y),
                   mix(mix(specks(i+u.yzx),specks(i+u+u.yzx),d.x),
                       mix(specks(i+u.yxz+u.yzx),specks(i+1.),d.x),d.y),d.z);
      }
      varying vec3 plantCoord;
      varying float organ;
    `+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float foliage=step(.5,organ)*(1.-step(1.5,organ));
      float kind=organ-5.;
      float skin=step(1.5,organ)*(1.-step(2.5,organ))+step(-.5,kind);
      float bark=step(2.5,organ)*(1.-step(3.5,organ));
      vec2 localUV=fract(vMapUv*vec2(8.,4.));
      float vein=abs(localUV.x-.5);
      float phase=(localUV.y-.156*vein)*271.;
      float scale=length(fwidth(plantCoord));
      float ridge=pow(max(.0,cos(phase)),5.)*(1.-smoothstep(.6,3.6,fwidth(phase)));
      float centre=1.-smoothstep(.008,.022+fwidth(vein),vein);
      float age=sin(plantCoord.z*8.7+plantCoord.y*4.8)*sin(plantCoord.x*7.7+plantCoord.z*4.4);
      float fine=1.-smoothstep(.0015,.009,scale);
      float wax=.42,grain=0.;
      float apple=1.-step(.3,abs(kind-7.)), grape=1.-step(.3,abs(kind-8.));
      float orange=1.-step(.3,abs(kind-2.)), avocado=1.-step(.3,abs(kind-1.));
      float berry=1.-step(.3,abs(kind-3.)), pineapple=1.-step(.3,abs(kind-9.));
      if(skin>.5){
        float blush=stipple(plantCoord*23.)-.5;
        float fleck=stipple(plantCoord*(avocado>.5?230.:427.));
        float pit=smoothstep(.73,.9,fleck);
        float pore=(fleck-.5)*fine;
        grain=(.00035+.0016*avocado)*pore-.00018*orange*pit*fine
             +(.0032*pineapple+.0009*berry)*dot(diffuseColor.rgb,vec3(.24,.62,.14));
        wax=.4+.081*orange+.14*avocado+.096*grape+.23*pineapple+.105*blush+.13*pore;
        diffuseColor.rgb*=1.+.14*age+blush*.32+pore*(.17+.34*avocado);
        diffuseColor.rgb+=vec3(.15,.114,.087)*pow(pit,3.)*fine*(apple+.22*orange+.31*avocado);
        diffuseColor.rgb+=vec3(.04,.039,.069)*grape*(.66+blush);
      }
      // Pigment varies in object space so it stays put as the
      // reflected sky moves across a wet leaf.
      float wetLeaf=foliage*gardenWeather.y;
      diffuseColor.rgb*=1.+foliage*(.11*ridge+.14*centre+.14*age)+bark*.19*age-.14*wetLeaf;
      diffuseColor.rgb*=vec3(1.)+foliage*vec3(.21*age,.037,.16-.19*age);
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(mix(.87-.29*foliage-.19*wetLeaf+.06*age,wax,skin),.31,.97);
    `).replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      float tissue=dot(diffuseColor.rgb,vec3(.23,.62,.15));
      float relief=foliage*(.00012*ridge+.00054*centre)+grain+.0038*bark*tissue;
      relief+=.01*smoothstep(3.5,4.,organ)*(1.-step(4.5,organ))*tissue;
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
      // Broad sky reflections follow the eye even under the canopy.
      vec3 view=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      float fresnel=pow(1.-clamp(dot(view,n),0.,1.),3.);
      float sky=max(0.,reflect(-view,n).y);
      vec3 skyColour=mix(vec3(.58,.64,.37),vec3(.72,.86,1.),sky);
      outgoingLight+=foliage*gardenAmbient*skyColour*
        (.005+.024*fresnel+.024*pow(sky,6.))*(1.+.79*wetLeaf);
      outgoingLight+=skin*gardenAmbient*skyColour*(1.-.39*grape)*
        (.011+.069*fresnel+(.129+.047*apple)*pow(sky,11.))*(1.35-wax);
      outgoingLight+=diffuseColor.rgb*(.031+.096*skin+.067*bark)*(1.-gardenNight);
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=>"orchard-cuticle";
  const mobile=globalThis.matchMedia?.("(pointer:coarse)").matches;
  const white=0xffffff,stem=0x617238,green=0x66833f;
  const offset=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z);
  const polar=(p,a,r,h)=>offset(p,r*sin(a),h,r*cos(a));
  // Survey once at landscape resolution. Nearby rows are refined in place,
  // one per frame, using their own starting seeds so visit order has no effect.
  const surveys=[];
  let distant=true;
  let xyz,uv,rgb,flex,index,fruits,parts,rings;
  // Record contiguous vertices, including the crown, calyx or stems that
  // travel with the fruit. A bunch is harvested as a single unit.
  function harvestable(anchor,draw){
    const first=count();
    draw();
    fruits.push({first,end:count(),anchor});
  }
  const count=()=>xyz.length/3;
  let lastTint;
  function vertex(p,tint,texture,u,v,value=1,bend=0,organ){
    parts.push(organ??(texture===13||texture>=1&&texture<=5?1:texture>=14&&texture<=15||texture===9?2:
      texture===6||texture===12?3:texture===10?4:0));
    xyz.push(p.x,p.y,p.z);
    if(typeof tint==="number"){
      if(lastTint!==tint)color.setHex(lastTint=tint);
      tint=color;
    }
    rgb.push(tint.r*value,tint.g*value,tint.b*value);flex.push(bend*5.8);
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
    if(distant){
      // At this distance a twig is subpixel. A single tapered ribbon
      // bridges the original endpoints; thicker supports keep their volume.
      if(r<.018){
        const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
        const crossZ=abs(dx)+abs(dy)>abs(dz);
        const x=crossZ?-dy:-dz,y=crossZ?dx:0,z=crossZ?0:dx;
        const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
        const u=r*inv,v=tip*inv;
        vertex(offset(a,-x*u,-y*u,-z*u),tint,tile,0,0,.76);
        vertex(offset(a, x*u, y*u, z*u),tint,tile,1,0,.76);
        vertex(offset(b,-x*v,-y*v,-z*v),tint,tile,0,1);
        vertex(offset(b, x*v, y*v, z*v),tint,tile,1,1);
        strip(count()-1,2);
        return;
      }
      n=3;
    }
    const dir=b.clone().sub(a).normalize();
    const x=V(0,abs(dir.z)>.93?1:0,abs(dir.z)>.93?0:1).cross(dir).normalize();
    const y=dir.clone().cross(x);
    if(r>.013)rings.push([count(),n,2]);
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
  function leaf(p,a,length,w,h,bow,tint,tile=2,steps=2,twist=vary()*1.13){
    // Low detail still advances the seed so locations and harvest IDs
    // agree across phones and desktops.
    if(!steps)return;
    const bend=sin(47*p.x+3.6*p.z+a*3);
    const ratio=1+.34*bend;
    const curl=sin(p.y*13+p.z*38+a*1.43);
    // Offset each tip consistently across the two distances. Avoid a
    // straight horizon of leaf edges at the top of a raised bed.
    h+=.17*length*curl;
    w*=.91+.11*curl;
    if(distant){
      // The alpha-cut leaf texture already defines the outline and serrations.
      // Sample its full width on a ribbon, retaining the arch on long fronds.
      const segments=length>.32?2:1;
      for(let j=0;j<=segments;j++){
        const t=j/segments,az=a+.21*t*bend;
        const q=polar(p,az,length*t,h*t+4*bow*ratio*t*(1-t));
        const dx=w*cos(az),dz=-w*sin(az),dy=w*(twist+.27*t*bend);
        const light=(.54+.51*t)*(.94+.17*bend),sway=t*t*min(.063,length*.103);
        vertex(offset(q,-dx,-dy,-dz),tint,tile,0,t,light,sway);
        vertex(offset(q,dx,dy,dz),tint,tile,1,t,light*.85,sway);
        if(j)strip(count()-1,2);
      }
      return;
    }
    if(!mobile&&steps>1&&p.z>-.85&&tile!==13&&length>.094&&tile!==5)steps++;
    for(let j=0;j<=steps;j++){
      const u=j/steps,curve=sin(u*PI),az=a+.21*u*bend;
      const q=polar(p,az,length*u,h*u+4*bow*ratio*u*(1-u));
      for(const s of [-1,0,1]){
        const sag=w*((twist+.49*u*bend)*s-(.23+.15*bend)*abs(s)+.15*curve
          +.15*s*curve*sin(8*u+2*curl));
        const end=polar(q,az+PI/2,w*s*(1+.102*curve),sag);
        const light=(.54+.51*u+.12*curve)*(s===1?.85:1)*(.94+.17*bend);
        vertex(end,tint,tile,(s+1)*.5,u,light,u*u*min(.063,length*.103));
        if(j&&s>-1)strip(count()-1,3);
      }
    }
  }
  // Skin and flesh follow a different profile for each species. The
  // slight angular asymmetry is held fixed for all rings of one fruit.
  function fruit(p,r,h,tint,kind=-1,n=9){
    const tex=kind===6?7:kind===9?8:kind===3?9:kind===4?14:15;

    const phase=tau*rand(),lean=.13*vary(),stretch=kind===6?1.18+.37*rand():.97+.05*rand();
    const size=.88+.2*rand();
    const shade=new T.Color(tint).multiplyScalar(.88+.24*rand());
    if(!n)return;
    // Each plant ripens at its own rate. Derive the tint from the survey
    // position so simplifying rear rows never changes a neighbour's fruit.
    const stage=.5+.5*sin(101.1*p.x+179.7*p.y+78.6*p.z);
    const apple=kind===7;
    const pigment=kind===9||kind===3||kind===5||apple ? .71 : 1;
    if(kind===3)shade.lerp(new T.Color(0xb8523a),.39*stage);
    if(kind===9)shade.lerp(new T.Color(0x709955),.67*stage);
    if(apple)shade.lerp(new T.Color(0x902327),.42*stage);
    if(kind===2)shade.lerp(new T.Color(0xcdb13f),.38*stage);
    if(distant){
      // A single equator and two poles are enough for the small silhouettes.
      // Keep every grape, its skin, lean and growth anchor in the picking mesh.
      const sides=r>.084?7:5,start=count(),organ=kind>=0?kind+5:2;
      vertex(offset(p,-h*lean,-h,0),shade,tex,.5,0,.62*pigment,0,organ);
      vertex(offset(p,h*lean,h,0),shade,tex,.5,1,pigment,0,organ);
      for(let i=0;i<=sides;i++){
        const a=tau*i/sides;
        vertex(offset(p,r*size*sin(a),0,r*size*stretch*cos(a)),shade,tex,i/sides,.5,
          (.82+.12*cos(a)+.075*cos(phase+a))*pigment,0,organ);
        if(i)index.push(start,start+i+2,start+i+1,start+1,start+i+1,start+i+2);
      }
      return;
    }
    // Spend radial samples at the pedestrian edge. The rear rows and
    // phone geometry retain their original density beyond the first bed.
    const close=p.z>-.96;
    if(close&&kind>=0)n=max(n,kind===8?(mobile?7:9):kind===3?(mobile?9:12):
      kind===5?(mobile?10:13):mobile?14:kind===6?25:19);
    const rows=close&&kind>=0?Math.ceil(.6*n):n<7?4:n<9?5:8;
    rings.push([count(),n,rows+1,true]);
    const sunSide=kind===7?new T.Color(0xf7862a):kind===5?new T.Color(0xf29848):shade;
    for(let j=0;j<=rows;j++){
      const t=j/rows,q=-cos(PI*t),s=sin(PI*t);
      for(let i=0;i<=n;i++){
        const a=tau*i/n,radial=cos(phase+a);
        let ratio=s,level=q;
        if(kind===1)ratio*=1-.46*q+.086*cos(2*q+phase)+.029*cos(a*3+phase);
        if(kind===3)ratio=s**.87*(1+.43*q+.037*cos(3*a+phase));
        if(kind===4)ratio*=1+.077*cos(3*a+phase)-.13*q;
        if(kind===7||kind===5){
          const lobes=sin(5*a+phase);
          ratio=s**(kind===7?.84:.90)*(1+.05*lobes+(kind===7?.112:.047)*q);
          level=q*(1-(kind===7?.29:.17)*abs(q)**20)+.028*lobes*s;
        }
        if(kind===9){
          const ridge=cos(13*a+14*PI*t)*cos(14*PI*t);
          ratio=s**.63*(1-.108*q+.031*ridge);
        }
        if(kind===6&&q<-.87)level=-.91;
        if(kind===4)level+=.022*sin(3*a+phase)*s;
        if(kind===3)level+=.061*radial*s;
        const radius=r*size*ratio*(1+.029*radial);
        const y=h*level;
        const tone=shade.clone().lerp(sunSide,.25*max(0,radial)**3*s);
        if(kind===7)tone.lerp(sunSide,.086*sin(a*16+phase+.71*q)**6*s);
        if(kind===9)tone.lerp(new T.Color(0x547d31),.84*t**2);
        if(kind===4)tone.lerp(new T.Color(0x9ac53d),.38*s*(.69+.25*cos(17*a)));
        if(kind===2)tone.lerp(new T.Color(0xbbc349),.44*t**5);
        if(kind===1)tone.lerp(new T.Color(0x89953a),.29*t*t);
        const volume=(.62+.38*t+.12*cos(a)+.075*radial)*pigment;
        const point=offset(p,sin(a)*radius+lean*y,y,cos(a)*radius*stretch);
        vertex(point,tone,tex,i/n,t,volume*(kind===8?.73+.34*s:1),0,kind>=0?kind+5:2);
        if(j&&i)strip(count()-1,n+1);
      }
    }
  }
  function sepals(p,rad,number){
    if(distant)return;
    for(let j=0;j<number;j++){
      const a=j*tau/number;
      const b=count(),tip=polar(p,a,rad,-.16*rad);
      vertex(offset(p,0,.19*rad,0),0x667635,0,.5,.5,.89);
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
        const tint=new T.Color(k===1?0x245d40:k===2?0x296338:0x396e43).lerp(new T.Color(0x91a64d),rand()*.46);
        const fresh=tint.clone().lerp(new T.Color(0xb0c559),.37);
        const m=10;
        for(let q=0;q<m;q++){
          const t=q/m,point=t<.5?origin.clone().lerp(knuckle,t*2):knuckle.clone().lerp(tip,t*2-1);
          const detail=mobile&&q>6?0:2;
          const direction=az+q*2.4+vary()*.63;
          const length=(k===1?.29:.185)*(.61+.68*rand());
          const outer=polar(point,direction,.21+.17*rand(),.156+vary()*.22);
          if(q%3===0){
            if(detail)branch(point,outer,.008,.002,0x81844c,0,3);
            // At eye level resolve the silhouette into divergent leaves
            // on a real shoot. Keep both survey samples even on a phone.
            const rise=.07+vary()*.3,twist=vary()*1.13;
            if(detail&&!distant&&outer.z>-.89){
              const end=polar(outer,direction,.132,rise*.48);
              branch(outer,end,.003,.0015,0x869253,0,3);
              leaf(end,direction,.17,.065,rise*.52,.025,tint,2,2,twist);
              for(const side of [-1,1])leaf(end,direction+side*1.13,.142,.056,
                -.036+twist*side*.099,.027,side>0?tint:fresh,2,2,-twist*side);
            }else leaf(outer,direction,.29,.16,rise,.034,tint,13,detail,twist);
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
    if(distant){
      if(nodes[0][1]<.018){
        for(let j=1;j<nodes.length;j++){
          const [a,r]=nodes[j-1],[b,s,tint]=nodes[j];
          branch(a,b,r,s,tint,texture);
        }
        return;
      }
      sides=nodes[0][1]>.05?5:3;
    }
    let side;
    rings.push([count(),sides,nodes.length]);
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
    const length=distant?5:mobile?9:14,cols=distant?2:mobile?4:6;
    const skew=vary()*.59,roll=vary()*1.62,phase=tau*rand();
    const lineAt=t=>polar(start,angle+skew*t,reach*(t+.084*sin(t*PI)),
      rise*t+bow*4*t*(1-t)-width*(.38+.34*sin(phase))*t**3);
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
      const camber=roll*(t-.24)+.31*sin(phase+t*5.1);
      for(let k=0;k<=cols;k++){
        const v=2*k/cols-1,u=abs(v),wave=sin(f*23+v*4+phase);
        const span=width*(.84+.13*sin(PI*f)+.066*wave+.083*v*sin(phase+f*13))*(dry?.57:1);
        const sag=span*(v*camber-u**1.35*(.42+.29*age+.12*wave));
        const q=polar(mid,az,span*v,sag+width*.31*wave*u*u*age);
        const end=sin(f*8+v*4.12+phase)*.24+.51*f+.74*u;
        const pigment=leafColor.clone().lerp(old,T.MathUtils.smoothstep(end*age,.49,1.01));
        const light=(.72+.33*f+.15*sin(2.1*f))*(1-.23*u*u+.046*wave);
        vertex(q,pigment,1,skew>0?k/cols:1-k/cols,f,light,t*t*.047);
        if(j&&k)strip(count()-1,cols+1);
      }
    }
  }
  // A banana hand grows from a shared cushion. Its outer rank leaves
  // the stalk below the inner rank, then both turn up towards the light.
  function finger(origin,a,length,rise,radius,pigment,rank,phase,close){
    if(distant){
      tube([[origin,.39*radius,pigment,.45],[polar(origin,a,.77*length,.2*rise),radius,pigment,.78],
        [polar(origin,a+.135*sin(phase),length,rise),.34*radius,pigment]],3,14);
      return;
    }
    const slices=close?(mobile?6:9):5,radial=close?(mobile?6:9):5;
    const first=count(),lean=.135*sin(phase);
    const g=new T.Color(0x768338);
    let last;
    rings.push([first,radial,slices+1]);
    for(let i=0;i<=slices;i++){
      const t=i/slices,t2=t*t,side=.18*rank;
      const x=length*(1.56*t-.56*t2+.086*sin(PI*t));
      const h=rise*(1.19*t2-.19*t-.052*sin(PI*t));
      const angle=a+lean*t2;
      const m=polar(origin,angle,x,h);
      const dx=length*(1.56-1.12*t+.086*PI*cos(PI*t));
      const dy=rise*(2.38*t-.19-.052*PI*cos(PI*t));
      const tilt=Math.atan2(dy,dx);
      // Blunt shoulders, five soft facets and a short narrow flower end.
      const r=radius*(.22+.78*T.MathUtils.smoothstep(t,0,.33))*
        (1-.76*T.MathUtils.smoothstep(t,.72,1))*(.96+.072*sin(PI*t));
      const tint=pigment.clone().lerp(g,.51*(1-t)**4+.115*t**7);
      for(let j=0;j<=radial;j++){
        const q=tau*j/radial,flute=cos(q*5+.26*phase+.27*t);
        const v=r*(1+.035*flute),bend=v*cos(q);
        const p=polar(m,angle+PI/2,v*sin(q),bend*cos(tilt));
        p.x-=sin(angle)*bend*sin(tilt);
        p.z-=cos(angle)*bend*sin(tilt);
        const light=(.31+.72*T.MathUtils.smoothstep(t,.035,.72))*
          (.83+.11*cos(q)*cos(tilt)-.10*sin(tilt)*cos(q)-.088*sin(q)**2+.054*flute+side);
        vertex(p,tint,14,j/radial,t,light,0,5);
        if(i&&j)strip(count()-1,radial+1);
      }
      last=m;
    }
    // Cap the end with the shrivelled flower, extending along the tangent.
    const scar=count(),start=scar-radial-1;
    const point=polar(last,a+lean,.0015,.006+.003*sin(phase));
    vertex(point,0x39221a,0,.5,.5,1,0,5);
    for(let j=0;j<radial;j++){
      const k=start+j;
      rgb[k*3]=.088;rgb[k*3+1]=.045;rgb[k*3+2]=.019;
      index.push(k,k+1,scar);
    }
  }
  function bananaHand(stemTop,angle,ripe,scale){
    const reach=.673*scale,tip=polar(stemTop,angle,reach,-.31*scale);
    const upper=polar(stemTop,angle,.32*scale,.022);
    tube([[stemTop,.051,0x6a8841],[upper,.046,0x9caa53],[polar(upper,angle,.21*scale,-.092),.036,0x94a248],
      [polar(upper,angle,.306*scale,-.18),.034,0x8f9b47],[tip,.029,0x7a8a46]],9,14);
    const levels=4+Math.floor(rand()*3),hands=.117*scale;
    const axis=t=>polar(tip,angle+.27*t,.046*scale*sin(2.3*t),-hands*levels*t);
    const end=axis(1),close=stemTop.z>-1;
    harvestable(tip,()=>{
      const stalk=[];
      for(let i=0;i<levels;i++){
        const p=axis(i/levels);
        stalk.push([p,.033,0x819346],[offset(p,0,-.014,0),.044,0x83843c,.65],
          [offset(p,0,-.035,0),.023,0x6e7f38]);
      }
      stalk.push([end,.018,0x70633a]);
      tube(stalk,7,14);
      const yellow=new T.Color(0xf3c034),green=new T.Color(0x6e982e),gold=new T.Color(0xc58e20);
      const start=rand()*.61;
      for(let j=0;j<levels;j++){
        const order=j/(levels-1),center=axis(j/levels);
        const pairs=10-Math.floor(order*2);
        for(let i=0;i<pairs;i++){
          const a=start+tau*i/pairs+.33*j+vary()*.068;
          const size=scale*(.99+.09*rand()-.203*order);
          const len=size*(.146+.023*rand()),curl=size*(.126+.023*rand());
          const width=size*(.0182+.0024*rand());
          const ripeness=T.MathUtils.clamp(1.26*ripe-.34-.27*order+vary()*.137,0,1);
          const pigment=green.clone().lerp(yellow,ripeness**1.65).lerp(gold,.086*rand());
          const phase=27*angle+8.13*i+4.51*j;
          for(let rank=0;rank<=1;rank++){
            const az=a+rank*PI/pairs;
            const origin=polar(center,az,.022,-.007-rank*.022);
            finger(origin,az,len*(.91+.16*rank),curl*(1-.10*rank),width,pigment,rank,phase+rank,close);
          }
        }
      }
      const bud=offset(end,0,-.076,0);
      for(let j=0;j<4;j++){
        const p=offset(end,0,-.019*j,0);
        tube([[p,.019,0x7b7643],[offset(p,0,-.011,0),.022,0x86744b],
          [offset(p,0,-.021,0),.017,0x4e4429]],7,14);
      }
      // A waxy tapered heart. Each overlapping bract has its own rolled lip.
      const s=scale*(1.09-.31*ripe),depth=.244*s;
      const base=offset(bud,0,.019,0);
      tube([[base,.016,0x672339],[offset(base,0,-.29*depth,0),.057*s,0x862940],
        [offset(base,0,-.62*depth,0),.049*s,0x701f38],[offset(base,0,-depth,0),.002,0x46182a]],10,14);
      if(!distant)for(let i=0;i<8;i++){
        const dir=i*2.4+angle,open=i>=6;
        const shade=new T.Color(open?0x8c2441:0x702035);
        for(let j=0;j<=7;j++){
          const t=j/7;
          for(let k=-3;k<=3;k++){
            const v=k/3;
            const a=dir+v*(1.29-.88*t)+.22*t;
            const r=s*(.016+.065*max(0,sin(PI*t**.76))**1.25-.013*t+.0009*i);
            const flare=open?.097*t**3*s:0;
            const p=polar(base,a,r+flare,(open?-.69:-1)*t*depth+.027*v*v*t*s+flare*.7);
            const tone=shade.clone().lerp(new T.Color(0xe47877),.047*i+.33*v**8);
            vertex(p,tone,14,.5+.49*v,1-t,.68+.21*t+.092*sin(v*16+dir),0,2);
            if(j&&k>-3)strip(count()-1,7);
          }
        }
      }
      // Keep the following plants on the same survey when varying flower detail.
      for(let i=0;i<4;i++){
        const a=angle+i*1.6+vary()*.24;
        const start=polar(base,a,.052*s,-.028*s);
        tube([[start,.004,0xdda452],[polar(start,a,.012,-.025),.003,0xffdda1]],4,0);
      }
    });
  }
  function palm(base,banana,scale,order){
    const height=(banana?2.26:4.02)*scale;
    const angle=order*2.4+vary()*.84;
    const lean=(banana?.19:.54)+vary()*.45;
    const radius=(banana?.142:.174)*scale**.53;
    const at=t=>polar(base,angle+.36*t,lean*t**1.5,height*t);
    const trunk=[],steps=distant?6:banana?12:24;
    for(let j=0;j<=steps;j++){
      const u=j/steps,r=radius*(1-.39*u+.37*(1-u)**14+.095*sin(PI*u));
      const tone=banana?new T.Color(0xcf9153).lerp(new T.Color(0xc2dd82),u):new T.Color(0xdeceae);
      trunk.push([at(u),r,tone,.68+.28*u+.063*sin(u*8)]);
      if(!distant&&!banana&&j>0&&j<steps){
        trunk.push([at(u+.005),r*1.061,0x9a7954,.71]);
        trunk.push([at(u+.012),r*1.043,0xe9d2ba,.91]);
      }
    }
    tube(trunk,mobile?9:13,banana?12:6,.047);
    const crown=at(1);
    if(banana){
      // The youngest leaf is still rolled into a pale upright cigar.
      const spear=polar(crown,angle,.15*scale,scale*(1.22+.39*sin(angle*4.12)));
      const shoulder=crown.clone().lerp(spear,.71);
      tube([[crown,.038,0x7e9e52],[shoulder,.029,0x9ab649],
        [polar(spear,angle+.93,.12*scale,.03),.004,0xc1d871]],6,0);
      // Overlapping, curling remnants of leaf sheaths, fading toward the ground.
      for(let i=0;i<13;i++){
        const a=angle+i*2.39,u=.26+rand()*.70;
        const w=.32+.47*rand(),span=.20+.31*rand(),flare=.042+.088*rand();
        if(distant)continue;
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
        const tone=dying?0xb68850:age>.74?0x779351:age>.21?0x397954:0x90b841;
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
  // The same shallow camber supports both the soil mesh and the straw.
  // Keep the crop anchors at survey level; let the lip drop at the boards.
  function soilY(x,z,bed){
    const d=min(3.5-abs(x),bed.width*.5-abs(z-bed.z));
    const rim=1-min(1,max(0,d)*7.5);
    const q=bed.phase;
    return .114-.031*rim*rim+.004*sin(q+x*15+z*17)*cos(x*8-z*12)+.002*sin(z*38+x*27);
  }
  function raisedBed(bed,plants,k){
    const {z,width,phase}=bed,transverse=distant?2:mobile?6:10,across=distant?2:mobile?4:6;
    // Mirror adjacent soil tiles at their shared edge. Longer colour
    // variation and broad contact under the foliage cross those seams.
    for(let tile=0;tile<7;tile++)for(let j=0;j<=transverse;j++)for(let i=0;i<=across;i++){
      const u=i/across,v=j/transverse,x=tile-3.5+u,t=z+(.5-v)*width;
      const height=soilY(x,t,bed),d=min(3.5-abs(x),width*.5-abs(t-z));
      let visibility=.82+.14*sin(phase+2.7*x)*cos(6*t+x)+.09*cos(t*9.71+x*8.24);
      visibility*=1-.61*max(0,1-7*d)**2;
      const reach=k===6?.46:k===3?.23:.32;
      for(const p of plants){
        const weight=max(0,1-((p.x-x)**2+(p.z-t)**2)/(reach*reach));
        visibility*=1-.64*weight*weight;
      }
      vertex(V(x,height,t),0xefdcc5,10,tile%2?1-u:u,v,visibility);
      if(i&&j)strip(count()-1,across+1);
    }
    // A weathered timber board has separate long-grain faces, clipped
    // arrises and sealed ends. Local X follows the fibres.
    function plank(cx,cz,length,depth,top,cross=false){
      const col=new T.Color(0xf6e4ca).lerp(new T.Color(0xa9967e),finish()*.68);
      const at=(x,y,t)=>cross?V(cx-t,y,cz+x):V(cx+x,y,cz+t);
      const r=depth/2,b=.009;
      const rim=[[-r,-.012,.37],[r,-.012,.37],[r,top-b,.95],[r-b,top,1.25],[-r+b,top,1.25],[-r,top-b,.95]];
      const pieces=Math.ceil(length/1.14),grain=finish()*.47;
      for(let j=0;j<pieces;j++)for(let f=0;f<rim.length;f++){
        const begin=count();
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          const [t,y,shade]=rim[(f+u)%rim.length],x=length*((j+v)/pieces-.5);
          vertex(at(x,y,t),col,6,grain+.48*u,j%2?1-v:v,shade);
        }
        index.push(begin,begin+2,begin+1,begin,begin+3,begin+2);
      }
      for(const side of [-1,1]){
        const begin=count();
        for(const [t,y,shade] of rim)vertex(at(side*length*.5,y,t),col,6,.5+4*t,.11+4*y,shade*.74);
        for(let j=2;j<rim.length;j++){
          if(side<0)index.push(begin,begin+j-1,begin+j);
          else index.push(begin,begin+j,begin+j-1);
        }
      }
    }
    for(const side of [-1,1]){
      plank(side*3.535,z,width,.07,.15,true);
      for(const sign of [-1,1]){
        plank(sign*1.779,z+side*(width*.5+.035),3.552,.07,.133);
      }
      // Recess the stakes into the soil, within the existing walking limits.
      for(const x of [-3.41,0,3.41]){
        const lateral=z+side*(width*.5-.038);
        plank(x,lateral,.088,.082,.167+finish()*.019);
        const bolt=V(x,.094,z+side*(width*.5+.069));
        branch(bolt,offset(bolt,0,0,side*.005),.012,.0003,0x534a38,0,6);
      }
    }
  }
  // Loosely crossed straw on raised beds, with a few bent ends.
  // Low crowns sit in the straw and young runners start at the crown.
  function mulch(p,k,bed){
    const n=(k===3?112:k===6?163:68)*(mobile?.43:1)*(p.z<0?.28:1);
    if(distant){
      // Six placement samples and six vertex tones per straw. Advance only
      // the finish stream; later beds must match a full-resolution build.
      for(let i=0;i<Math.ceil(n)*12;i++)detail();
      return;
    }
    for(let i=0;i<n;i++){
      const a=tau*detail(),angle=tau*detail(),distance=(k===3?.24:k===6?.51:.38)*detail()**.72;
      const pt=polar(p,a,distance,0),bow=.002+.004*detail(),l=.034+.111*detail();
      const shade=[0xf2c788,0xd6ad64,0xaa7438,0xc4925c,0xe5cc92][i%5];
      const begin=count(),w=.0012+.003*detail();
      for(let j=0;j<3;j++){
        const q=polar(pt,angle+.053*j,.5*l*j,0);
        q.x=T.MathUtils.clamp(q.x,-3.49,3.49);
        q.z=T.MathUtils.clamp(q.z,bed.z-bed.width*.5+.008,bed.z+bed.width*.5-.008);
        q.y=soilY(q.x,q.z,bed)+.0018+bow*j*(2-j);
        for(let side of [-1,1])vertex(polar(q,angle+1.57,side*w,0),shade,0,.5,.5,.44+.42*detail());
      }
      for(const j of [0,1,2,1,3,2,2,3,4,3,5,4])index.push(begin+j);
    }
  }
  function tendril(start,a,len){
    if(distant)return;
    const curl=[];
    for(let j=0;j<=19;j++){
      const u=j/19,r=.031*u**.41,angle=u*14;
      const p=polar(start,a,len*u,.046*sin(PI*u)-len*u*.76);
      curl.push([polar(p,a+1.57,r*cos(angle),r*sin(angle)),.0028-.0021*u,0xadc261,.79+.21*u,.009*u]);
    }
    tube(curl,3,0);
  }
  function groundCrop(p,k,bed){
    mulch(p,k,bed);
    if(k===9){
      for(let j=0;j<28;j++){
        const f=j/28;
        leaf(p,2.4*j+.53*vary()+p.x,(.44+.21*rand())*(1-f*.84),.053,.085+f*.52+vary()*.14,.088,
          j<2+2*sin(p.x*13)?0x937447:j%2?0x35604d:0x648459,5,mobile&&j%4===2?0:3);
      }
      const top=offset(p,vary()*.12,.494+.17*rand(),vary()*.09);
      const bud=offset(top,0,-.153,0);
      branch(p,bud,.033,.025,green,0);
      harvestable(bud,()=>{
        fruit(top,.116,.163,rand()<.67?0xfef5d3:0xc7e48a,9,12);
        for(let i=0;i<9;i++)leaf(bud,i*.7,.144,.027,.118,.042,0x98a351,5,2);
        const cant=.39*sin(29*top.x+43*top.y);
        for(let j=0;j<13;j++)leaf(offset(top,0,.141,0),j*2.4+cant,.156-.009*j,.037,
          (.113+.015*j)*(1+cant*.53),.032,j%3?0x497153:0x678650,5);
      });
    }
    if(k===3){
      for(let j=0;j<9;j++){
        const a=j*2.4+sin(p.x*12+p.z*9),t=polar(p,a,.111,.069+.139*rand());
        branch(p,t,.004,.003,green,0,3);
        for(const s of [-1,0,1])leaf(t,a+s,.123+.022*cos(a*4),.052,.016+.034*sin(a+s),.018,j%3?0x46702a:0x799534,3);
      }
      if(p.x*p.z%1>.47){
        const bloom=offset(p,.121,.226,.051);
        branch(p,bloom,.003,.0015,0x829546,0,3);
        for(let j=0;j<5;j++)leaf(bloom,j*tau/5,.029,.014,.007,.009,0xfff4e9,2,1);
        fruit(bloom,.009,.011,0xf5b451,-1,5);
      }
      for(let j=0;j<6;j++){
        const a=j*2.44+vary()*.27,q=polar(p,a,.14+.076*rand(),.049+.024*rand());
        const calyx=offset(q,0,.05,0);
        tube([[p,.004,green],[p.clone().lerp(calyx,.64).add(V(0,.049,0)),.003,green],[calyx,.0025,green]],4,0);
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
      tendril(offset(p,0,.04,0),1.7,.065);
      const r=.134+.073*rand(),a=vary()*2.14;
      const melon=polar(p,a,.25,.91*r);
      const stemEnd=offset(melon,0,.028,-.93*r);
      branch(offset(p,0,.047,0),stemEnd,.009,.006,stem,0,4);
      harvestable(stemEnd,()=>fruit(melon,r,r,rand()<.5?0xf4edd4:0xa6d190,6,14));
    }
    if(k===5){
      const stake=offset(p,0,1.5,.028);
      branch(p,stake,.017,.014,0xe9d496,12,7);
      for(let j=0;j<3;j++){
        const tie=offset(p,0,.34+.43*j,.014);
        const loop=[];
        for(let i=0;i<=10;i++)
          loop.push([polar(tie,i*.66,.033,.008*sin(i*.62)),.004,0xcda566]);
        tube(loop,3,0);
        branch(offset(tie,0,0,.032),offset(tie,.041,-.031,.041),.004,.003,0xcda566,0,3);
      }
      branch(p,offset(stake,0,-.096,0),.018,.008,stem,0,5);
      const phase=rand()*tau;
      for(let j=0;j<9;j++){
        const a=phase+2.39*j+vary()*.5,base=offset(p,0,.19+j*.131,0),q=polar(base,a,.237,.104);
        branch(base,q,.011,.006,stem,0,4);
        for(let i=0;i<5;i++){
          const t=q.clone().lerp(base,.16*i);
          const age=sin(3.21*a+4.37*i);
          leaf(t,a+(i%2?1:-1)+.34*age,.196+.048*age,.076,-.107+.062*age,.058,i%2?0x627f2e:0x395c26,4);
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
            sepals(offset(end,0,.052,0),.043,5);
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
      if(j%3===1)tendril(tip,cos(j)*1.23,.22);
      if(j%2)continue;
      const end=offset(tip,.1*vary(),-.114-.19*rand(),.213+.143*rand());
      branch(tip,end,.007,.004,stem,0,4);
      const hue=j%3?0x54355c:0x99b348;
      const lean=.083*vary(),n=22+Math.floor(vary()*6);
      leaf(tip,1.66,.29,.132,-.39,.08,0x669450,4,3);
      harvestable(end,()=>{
        branch(end,offset(end,lean,-.223,0),.004,.001,stem,0,4);
        for(let k=0;k<n;k++){
          const d=k/n,q=polar(end,k*2.4+.38*vary(),.059*(1-d*d)+.011*rand(),-.241*d);
          q.x+=lean*d;
          if(!mobile||k%3!==1)
            branch(offset(end,lean*d,-.215*d,0),q,.0019,.001,stem,0,3);
          fruit(q,.034,.038,k%4?hue:(j%3?0x776181:0xc1d360),8,mobile?(k%3===1?0:5):6);
        }
      });
    }
  }
  function plot(k){
    const installed=orchard.children[k];
    xyz=[];uv=[];rgb=[];flex=[];index=[];fruits=[];parts=[];rings=[];
    const direction=k<5?1:-1;
    const x=69-direction*3.55,z=1-10*(k%5);
    function obstacle(u,v,w,d,h=1){
      if(installed)return;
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
        const bed={z:v,width,phase:k*4.73+row*1.2},plants=[];
        obstacle(0,v,7.14,width+.14,.18);
        for(let j=-Math.floor(3.24/step);j<=Math.floor(3.24/step);j++){
          const u=j*step+.16*vary();
          const p=V(u,.113,v+vary()*(k===6?.36:.19));
          plants.push(p);
          groundCrop(p,k,bed);
        }
        raisedBed(bed,plants,k);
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
    geometry.setIndex(index);computeNormals(geometry);geometry.computeBoundingSphere();
    // A duplicated UV seam must not split the highlights or darken
    // half of a fruit. Also weld the coincident ends of each pole.
    const normal=geometry.attributes.normal,w=V(),n=V();
    for(const [first,sides,rows,closed] of rings){
      for(let i=0;i<rows;i++){
        const lo=first+(sides+1)*i,hi=lo+sides;
        if(closed&&(i===0||i===rows-1)){
          for(let j=lo;j<=hi;j++)normal.setXYZ(j,0,i===0?-1:1,0);
        }else{
          w.fromBufferAttribute(normal,lo).add(n.fromBufferAttribute(normal,hi)).normalize();
          normal.setXYZ(lo,w.x,w.y,w.z);normal.setXYZ(hi,w.x,w.y,w.z);
        }
      }
    }
    if(installed)return geometry;
    const patch=new T.Mesh(geometry,material);
    patch.name="orchard-"+kinds[k].toLowerCase();
    patch.userData.label=names[k];patch.userData.decorative=true;
    patch.raycast=()=>{};patch.rotation.y=direction*PI*.5;patch.position.set(x,ground(x,z),z);
    patch.userData.fruits=fruits;
    orchard.add(patch);
  }
  function release(){
    xyz=uv=rgb=flex=index=parts=rings=fruits=null;
  }
  names.forEach((_,i)=>{
    surveys.push({start:[seed,finishSeed,boardSeed],close:false});
    plot(i);
  });
  release();
  function setDetail(k,close){
    [seed,finishSeed,boardSeed]=surveys[k].start;
    distant=!close;
    const patch=orchard.children[k],current=patch.geometry,next=plot(k);
    surveys[k].close=close;
    // Shadow casters share this BufferGeometry. Release the previous GPU
    // buffers and replace attributes without changing the shared object.
    current.dispose();
    current.setIndex(next.index);
    for(const name in next.attributes)current.setAttribute(name,next.attributes[name]);
    current.boundingSphere=next.boundingSphere;
    current.boundingBox=next.boundingBox;
    const point=V(),pos=current.attributes.position;
    // Keep the live records referenced by harvesting, including any picks
    // restored from session storage. Growth must use the new vertex ranges.
    patch.userData.fruits.forEach((f,i)=>{
      f.first=fruits[i].first;f.end=fruits[i].end;
      f.box.makeEmpty();
      for(let j=f.first;j<f.end;j++)f.box.expandByPoint(point.fromBufferAttribute(pos,j));
      f.box.getCenter(f.center);
      if(f.pickedAt){f.base=null;f.size=-1;}
    });
    release();
  }
  const harvest=orchardHarvest(T,orchard);
  function frame(position){
    const local=position.z-root.position.z;
    orchard.visible=position.x>14 || position.y>8;
    // Prioritise nearby rows and retire only one distant mesh on a quiet
    // frame. The 8 m gap avoids rebuilding as the visitor turns at a bed.
    let nearest=-1,near=18*18,farthest=-1,far=26*26;
    for(let k=0;k<orchard.children.length;k++){
      const row=orchard.children[k],dz=row.position.z-local;
      row.visible=position.y>10 || abs(dz)<32;
      const distance=(position.x-row.position.x)**2+dz*dz+(position.y-row.position.y-1)**2;
      if(!surveys[k].close&&distance<near){nearest=k;near=distance;}
      if(surveys[k].close&&distance>far){farthest=k;far=distance;}
    }
    if(nearest>=0)setDetail(nearest,true);
    else if(farthest>=0)setDetail(farthest,false);
    harvest.update();
  }
  return {frame,harvest};
}
