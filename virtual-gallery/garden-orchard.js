import {orchardHarvest} from "./orchard-harvest.js?v=pick134";
// Each planting is one indexed mesh. Local +Z faces the promenade on
// both sides, so signs and crops can share the same dimensions in metres.
export function gardenOrchard(T,root,{materials,textures,ground,barrier,barriers}){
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
    const wash=c.createLinearGradient(0,0,256,127);
    for(const [i,tint] of ["#a4b996","#e4eba6","#b8cd9d","#dfe692"].entries())wash.addColorStop(i/3,tint);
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
    line(128,252,128,3,k===1?6:3,"#e2eab8");
  });
  tile(6,()=>{
    c.fillStyle="#684835";c.fillRect(0,0,256,256);
    for(let j=0;j<1900;j++){
      const x=rand()*256,y=rand()*295;
      line(x,y,x+vary()*5,y-3-rand()**3*63,rand()**2*5,j%3?"#170c0540":"#f9d1a335");
    }
  });
  tile(7,()=>{
    c.fillStyle="#699036";c.fillRect(0,0,256,256);
    for(let j=0;j<256;j++){
      for(let i=0;i<9;i++){
        const x=32*i+4*sin(j*.043+i)+5*vary();
        line(x,j,x+13+7*vary(),j,2,"#173e20bf");
      }
    }
  });
  tile(8,()=>{
    c.fillStyle="#c47b28";c.fillRect(0,0,256,256);
    for(let j=-1;j<10;j++)for(let i=-1;i<9;i++){
      const x=i*32+16*(j%2),y=j*29;
      c.fillStyle="#ebae36";c.beginPath();c.arc(x,y,14,0,tau);c.fill();
      c.fillStyle="#995427";c.beginPath();c.arc(x+1,y-3,8,0,tau);c.fill();
      line(x-8,y+5,x+6,y+5,4,"#f2cf66");
    }
  });
  tile(9,()=>{
    c.fillStyle="#d22715";c.fillRect(0,0,256,256);
    for(let j=0;j<9;j++)for(let i=0;i<12;i++){
      c.fillStyle="#f3bd69";c.beginPath();c.ellipse(9+21*i+j%2*10,8+j*29,3,6,.12,0,tau);c.fill();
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
    g.addColorStop(0,"#392a1c");g.addColorStop(.45,"#493622");g.addColorStop(.86,"#755438");g.addColorStop(1,"#80664600");
    c.fillStyle=g;c.fillRect(0,0,256,256);
    for(let j=0;j<1700;j++){
      const a=tau*rand(),r=125*rand()**.63,x=128+r*sin(a),y=128+r*cos(a);
      line(x,y,x+vary()*9,y+vary()*7,rand()*4,j%3?"#170f0940":"#bca77269");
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
  const material=new T.MeshLambertMaterial({map:atlas,vertexColors:true,alphaTest:.36,side:T.DoubleSide});
  materials.push(material);
  const wind={value:0};
  material.onBeforeCompile=s=>{
    s.uniforms.orchardTime=wind;
    s.vertexShader="uniform float orchardTime;attribute float flexibility;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      float pulse=sin(position.x*1.12+orchardTime*1.57+position.z*.66);
      transformed.x+=flexibility*pulse;
      transformed.y+=flexibility*.52*cos(position.z*1.94+orchardTime*2.61+pulse);
    `);
    s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>","outgoingLight+=.081*diffuseColor.rgb;\n#include <opaque_fragment>");
  };
  const mobile=globalThis.matchMedia?.("(pointer:coarse)").matches;
  const white=0xffffff,stem=0x617238,green=0x66833f;
  const offset=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z);
  const polar=(p,a,r,h)=>offset(p,r*sin(a),h,r*cos(a));
  let xyz,uv,rgb,flex,index,fruits;
  // Record contiguous vertices, including the crown, calyx or stems that
  // travel with the fruit. A bunch is harvested as a single unit.
  function harvestable(anchor,draw){
    const first=count();
    draw();
    fruits.push({first,end:count(),anchor});
  }
  const count=()=>xyz.length/3;
  function vertex(p,tint,texture,u,v,value=1,bend=0){
    xyz.push(p.x,p.y,p.z);color.set(tint).multiplyScalar(value);
    rgb.push(color.r,color.g,color.b);flex.push(bend);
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
    for(let j=0;j<=steps;j++){
      const u=j/steps,q=polar(p,a,length*u,h*u+4*bow*u*(1-u));
      for(const s of [-1,0,1]){
        const end=polar(q,a+PI/2,w*s,w*(twist*s-.2*abs(s)));
        vertex(end,tint,tile,(s+1)*.5,u,(.69+.39*u)*(s===1?.87:1),u*u*min(.063,length*.103));
        if(j&&s>-1)strip(count()-1,3);
      }
    }
  }
  function fruit(p,r,h,tint,kind=-1,n=9){
    const tex=kind===6?7:kind===9?8:kind===3?9:0;
    const rows=n<7?4:7;
    for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
      const t=j/rows,a=tau*i/n,q=-cos(PI*t);
      const ratio=kind===1?1-.47*q:kind===3?1+.36*q:kind===7?1+.053*sin(5*a)+.096*q:1;
      const radius=r*sin(PI*t)*ratio;
      const y=h*(kind===7?q*(j===0||j===rows?.74:1):q);
      vertex(offset(p,sin(a)*radius,y,cos(a)*radius*(kind===6?1.27:1)),tint,tex,i/n,t,.73+.34*t+.09*cos(a));
      if(j&&i)strip(count()-1,n+1);
    }
  }
  function tree(base,k,scale){
    const h=scale*(1+vary()*.32),fork=offset(base,.088*vary(),h,.12*vary());
    branch(base,fork,.129*h,.086*h,white,6,10);
    for(let j=0;j<6;j++){
      const a=j*2.4+vary()*.47;
      const start=fork.clone().lerp(base,j*.075),elbow=polar(start,a,(.27+rand()*.34)*h,(.44+rand()*.63)*h);
      branch(start,elbow,.067*h,.034*h);
      for(let s=0;s<4;s++){
        const az=a+s*1.68;
        const tip=polar(elbow,az,h*(.22+.36*rand()),(.14+rand()*.64)*h);
        branch(elbow,tip,.027,.009);
        const tint=k===1?0x50733e:k===2?0x487034:0x658337;
        leaf(tip.clone().lerp(elbow,.32),az,.46,.29,.22+vary()*.57,.07,tint,13);
        leaf(tip.clone().lerp(elbow,.58),az+1.9,.45,.22,-.19+vary()*.46,.056,tint,13);
        const m=mobile?7:10;
        for(let q=0;q<m;q++){
          const point=tip.clone().lerp(elbow,(q%5)*.19);
          const len=.23+.25*rand(),w=(k===1?.104:.086)*(.74+.45*rand());
          leaf(point,az+q*2.4,len,w,vary()*.46,.078,q%4?tint:0x849e48);
        }
        if(s===0 || s===2 || rand()<.23){
          const stemPoint=tip.clone().lerp(elbow,.26);
          const length=k===1?.125:.078;
          const q=offset(stemPoint,.043,-length-.074,.038);
          const bud=offset(q,0,length*.86,0);
          branch(stemPoint,bud,.008,.004,stem,0,4);
          const hue=k===1?(rand()>.47?0x58812c:0x354d26):
            k===2?(rand()>.58?0xffb32c:0xf67c13):(rand()>.38?0xc82c1c:0xe46d26);
          harvestable(bud,()=>fruit(q,k===1?.079:.083,length,hue,k));
        }
      }
    }
  }
  function palm(base,banana,scale){
    const h=(banana?2.33:4.21)*scale,bend=vary()*.86;
    let p=base;
    for(let j=1;j<=10;j++){
      const u=j/10,r=(banana?.149:.176)-u*.058;
      const end=offset(base,bend*u*u,h*u,.17*sin(u*PI));
      branch(p,end,r+(banana?.004:.014),r,banana?white:0xeddeba,banana?12:6,9,j-1);
      p=end;
    }
    for(let j=0;j<13;j++){
      const a=j*2.39+vary()*.38,L=(1.25+rand()*.62)*scale;
      const y=-.78+.175*j,bow=.44;
      if(banana){
        leaf(p,a,L,.23+rand()*.16,y,bow,j%3?0x649135:0x95ad42,1,7);
      }else{
        let last=p;
        for(let i=1;i<=11;i++){
          const u=i/11,t=polar(p,a,L*u,y*u+4*bow*u*(1-u));
          branch(last,t,.024-.017*u,.022-.018*u,stem,0,4);
          last=t;
          for(const sign of [-1,1]){
            const l=.19+.36*sin(u*PI);
            leaf(t,a+sign*(1.34-.43*u),l,.064,-.16-.35*rand(),.058,j%3?0x4a6e2c:0x719035,5,1);
          }
        }
      }
    }
    if(!banana){
      for(let i=0;i<12;i++){
        const q=polar(p,i*2.4,.257,-.12-.21*(i%2));
        const bud=q.clone().lerp(p,.32);
        branch(p,bud,.02,.016,stem,0,4);
        harvestable(bud,()=>fruit(q,.118,.151,i%2?0x989c36:0xb4a442));
      }
      return;
    }
    for(let j=0;j<5;j++){
      const q=polar(p,j*1.83,.081,-.121*j);
      leaf(q,j*1.83,.201*.94,.079,-.56-.057*j,.122,j%3?0x958046:0xa38244,1,3);
    }
    // A pendant raceme. Each hand of bananas curves back up toward
    // daylight. An unopened violet bract sits below the youngest fruit.
    const hand=offset(p,.067+vary()*.42,-.236,.56+vary()*.16);
    branch(p,hand,.038,.024,green,0);
    branch(hand,offset(hand,0,-.87,0),.027,.018,green,0);
    harvestable(hand,()=>{
      for(let j=0;j<5;j++)for(let i=0;i<9;i++){
        const a=tau*i/9+j*.36,q=offset(hand,0,-.136*j,0);
        const reach=.17+.033*rand()-.007*j;
        const b=polar(q,a,reach*.54,-.048),end=polar(q,a,reach,.007),tip=polar(q,a,reach+.043,.093);
        const tint=j<2?0xf7c02a:j<4?0xd6cf39:0xabb83e;
        branch(q,b,.014,.036,tint,0,6);branch(b,end,.036,.037,tint,0,6);branch(end,tip,.037,.014,tint,0,5);
        branch(tip,polar(tip,a,.006,.011),.015,.007,deepBrown,0,5);
      }
    });
    fruit(offset(hand,0,-.823,0),.067,.137,0x873c59);
    for(let i=0;i<4;i++)leaf(offset(hand,0,-.735,0),i*1.6,.086,.032,-.118,.02,0x922d42,2);
  }
  const deepBrown=0x4f3423;
  function groundCrop(p,k){
    if(k===9){
      for(let j=0;j<28;j++){
        const f=j/28;
        leaf(p,2.4*j,.52*(1-f*.84),.07,.15+f*.58,.084,j%2?0x507244:0x71954e,5,3);
      }
      const top=offset(p,0,.664,0);
      const bud=offset(top,0,-.18,0);
      branch(p,bud,.033,.025,green,0);
      harvestable(bud,()=>{
        fruit(top,.119,.193,white,9,12);
        for(let j=0;j<13;j++)leaf(offset(top,0,.16,0),j*2.4,.146-.01*j,.038,.14+.016*j,.028,green,5);
      });
    }
    if(k===3){
      for(let j=0;j<9;j++){
        const a=j*2.4,t=polar(p,a,.09,.064+.126*rand());
        branch(p,t,.004,.003,green,0,3);
        for(const s of [-1,0,1])leaf(t,a+s,.117,.044,.01,.018,j%3?0x608632:0x80a63d,3);
      }
      for(let j=0;j<6;j++){
        const a=j*2.44,q=polar(p,a,.17+.058*rand(),.06+.042*rand());
        const calyx=offset(q,0,.05,0);
        branch(p,calyx,.004,.0025,green,0,4);
        harvestable(calyx,()=>{
          fruit(q,.04,.056,white,3,8);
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
      harvestable(offset(p,.14,0,.23),()=>fruit(offset(p,.14,.178,.23),.194,.181,white,6,14));
    }
    if(k===5){
      const stake=offset(p,0,1.5,.028);
      branch(p,stake,.017,.014,0xb0915f,0,6);
      branch(p,offset(stake,0,-.096,0),.018,.008,stem,0,5);
      for(let j=0;j<9;j++){
        const a=2.39*j,base=offset(p,0,.19+j*.131,0),q=polar(base,a,.237,.104);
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
          harvestable(bud,()=>fruit(end,.064,.058,i===2?0xff6121:0xd93218,-1,7));
        }
      }
    }
  }
  function vines(z){
    for(const x of [-3,-1,1,3]){
      const p=V(x,0,z);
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
      const end=offset(tip,0,-.164,.308);
      branch(tip,end,.007,.004,stem,0,4);
      const hue=j%3?0x52315b:0x95b540;
      harvestable(end,()=>{
        for(let k=0;k<(mobile?15:23);k++){
          const d=k/(mobile?15:23),q=polar(end,k*2.4,.06*(1-d),-.237*d);
          fruit(q,.036,.041,k%4?hue:(j%3?0x6d4679:0xb0c94a),-1,5);
        }
      });
    }
  }
  function plot(k){
    xyz=[];uv=[];rgb=[];flex=[];index=[];fruits=[];
    const direction=k<5?1:-1;
    const x=69-direction*3.55,z=1-10*(k%5);
    function obstacle(u,v,w,d,h=1){
      const X=x+direction*v,Z=z-direction*u;
      if(barrier)barrier(X,Z,d,w,h);
      else barriers?.push({x:X,z:Z,width:d,depth:w,height:h});
    }
    if([0,1,2,4,7].includes(k)){
      for(const [i,[u,v]] of [[.09,.13],[-2.49,-.22],[2.37,-.51],[-1.43,-3.55],[1.49,-3.68]].entries()){
        const p=V(u,0,v);
        const size=(i===0?1.04:.86)+vary()*.18;
        panel(offset(p,0,.009,0),2.14,2.13,white,11,true);
        if(k===0||k===4)palm(p,k===0,size);
        else tree(p,k,size);
        obstacle(u,v,.29,.29,2);
        for(let j=0;j<6;j++){
          const a=j*1.04+vary()*.42;
          branch(offset(p,0,.11,0),polar(p,a,.31+.18*rand(),.008),.073,.008,white,6,5);
        }
        for(let j=0;j<72;j++){
          const q=polar(p,tau*rand(),.34+rand()*.61,0);
          leaf(q,tau*rand(),.09,.019,.11*rand()+.07,.064,j%2?green:0x98a347,5,1);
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
        for(let i=-3;i<=3;i++)panel(V(i,.113,v),1.003,width,white,10,true);
        for(const sign of [-1,1]){
          branch(V(-3.57,.058,v+sign*width*.5),V(3.57,.058,v+sign*width*.5),.075,.075,white,6,6);
          branch(V(3.5*sign,.058,v-width*.5),V(3.5*sign,.058,v+width*.5),.074,.074);
        }
        obstacle(0,v,7.14,width+.14,.18);
        for(let j=-Math.floor(3.24/step);j<=Math.floor(3.24/step);j++){
          const u=j*step+.16*vary();
          groundCrop(V(u,.112,v+vary()*.19),k);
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
    for(const [name,values,n] of [["position",xyz,3],["uv",uv,2],["color",rgb,3],["flexibility",flex,1]])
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
  xyz=uv=rgb=flex=index=null;
  const harvest=orchardHarvest(T,orchard);
  function frame(position,now,reduced){
    wind.value=reduced?0:now*.001;
    const local=position.z-root.position.z;
    orchard.visible=position.x>14 || position.y>8;
    if(orchard.visible)for(const row of orchard.children){
      row.visible=position.y>10 || abs(row.position.z-local)<32;
    }
    harvest.update();
  }
  return {frame,harvest};
}
