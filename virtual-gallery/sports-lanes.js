// Both games use metres on the XZ plane. The HUD and renderer belong to
// the sports centre, including their lifetime and the replay button.
export function lanesGame(T,kind,scene,camera,canvas,hud,listen,impact=()=>{}){
  const {sin,cos,min,max,abs,sqrt,hypot,PI}=Math,clamp=T.MathUtils.clamp;
  const V=T.Vector3,axis=new V(),spin=new T.Quaternion(),tau=2*PI;
  const bowling=kind==="bowling";
  scene.background=new T.Color(0x19191e);
  const daylight=new T.HemisphereLight(0xfff4e5,0xb89b81,1.61);
  const lamp=new T.DirectionalLight(0xfff2db,2);
  lamp.position.set(3,7,4);
  scene.add(daylight,lamp);
  const mat=(color,roughness=.55,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map});
  const glow=color=>new T.MeshBasicMaterial({color});
  const dark=mat(0x211e23),steel=mat(0x454651,.37,.56),gold=mat(0xd2a156,.29,.57);
  const amber=glow(0xffce78),white=glow(0xfff4ce);
  function mesh(g,m,parent=scene,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
  }
  // Batch repeated, fixed elements such as rail trim and the ceiling strips.
  const unit=new T.BoxGeometry(),blocks=new Map();
  function box(m,x,y,z,w,h,d){
    if(!blocks.has(m))blocks.set(m,[]);
    blocks.get(m).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  function cylinder(m,x,y,z,top,bottom,h,n=32,parent=scene){
    return mesh(new T.CylinderGeometry(top,bottom,h,n),m,parent,x,y,z);
  }
  function texture(w,h,draw){
    const c=document.createElement("canvas");c.width=w;c.height=h;
    draw(c.getContext("2d"),w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  let seed=937;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function timber(light){
    return texture(light?624:512,1024,(ctx,w,h)=>{
      ctx.fillStyle=light?"#b08859":"#684932";ctx.fillRect(0,0,w,h);
      const width=light?16:64;
      for(let i=0;i<w;i+=width){
        for(let j=-rand()*500;j<h;){
          const extent=light?213+rand()*488:348+rand()*223;
          ctx.fillStyle="hsl("+(light?31+rand()*4:31)+" 37% "+((light?61:45)+9*rand())+"%)";
          ctx.fillRect(i+.3,j+.3,width-.6,extent-.6);
          for(let n=0;n<(light?66:105);n++){
            const x=i+rand()*width,y=j+rand()*extent,reach=min(j+extent,y+rand()*250);
            ctx.strokeStyle=rand()<.45?"#fff3d617":"#29120518";ctx.lineWidth=.3+rand();
            ctx.beginPath();ctx.moveTo(x,y);
            ctx.bezierCurveTo(x+1.35,y+19,x-.75,reach-16,x,reach);ctx.stroke();
          }
          j+=extent;
        }
      }
      if(light){
        const shine=ctx.createLinearGradient(0,0,w,0);
        for(const [stop,color] of [[0,"#561d0440"],[.14,"#a86b3714"],[.31,"#ffe9bb3b"],[.42,"#fff4c616"],
          [.65,"#fff2c227"],[.84,"#fff2c216"],[1,"#5027154b"]])shine.addColorStop(stop,color);
        ctx.fillStyle=shine;ctx.fillRect(0,0,w,h);
      }
    });
  }
  const wood=mat(0xffffff,.43,0,timber(false));
  wood.name="court-solid";
  const shadeMap=texture(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,"#000d");g.addColorStop(.48,"#0007");g.addColorStop(1,"#0000");
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  });
  const shade=new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false});
  const flat=new T.PlaneGeometry();
  function shadow(x,z,w,d){
    const m=mesh(flat,shade,scene,x,.001,z);m.rotation.x=-PI*.5;m.scale.set(w,d,1);return m;
  }
  function roll(ball,dt){
    const speed=hypot(ball.vx,ball.vz);
    if(speed<.001)return;
    axis.set(ball.vz/speed,0,-ball.vx/speed);
    ball.mesh.quaternion.premultiply(spin.setFromAxisAngle(axis,speed*dt/ball.r));
  }
  // Resolve contact along the common normal, retaining tangential velocity.
  function collide(a,b,r,restitution,dt=0){
    let x=b.x-a.x,z=b.z-a.z;
    let d=hypot(x,z);
    if(d>=r||!d)return 0;
    // A fast cue ball may travel a third of a ball diameter per tick.
    // For cuts, reconstruct the contact normal at the instant of impact.
    const vx=a.vx-b.vx,vz=a.vz-b.vz,closing=x*vx+z*vz;
    let rewind=0;
    if(dt&&closing>0){
      const overlap=r*r-d*d;
      const t=overlap/(closing+sqrt(closing*closing+overlap*(vx*vx+vz*vz)));
      if(t<=dt){rewind=t;x+=vx*t;z+=vz*t;d=r;}
    }
    x/=d;z/=d;
    const split=b.mass/(a.mass+b.mass),overlap=r-d;
    a.x-=x*overlap*split;a.z-=z*overlap*split;
    b.x+=x*overlap*(1-split);b.z+=z*overlap*(1-split);
    const impact=(a.vx-b.vx)*x+(a.vz-b.vz)*z;
    if(impact<=0)return 0;
    const impulse=(1+restitution)*impact;
    a.vx-=x*impulse*split;a.vz-=z*impulse*split;
    b.vx+=x*impulse*(1-split);b.vz+=z*impulse*(1-split);
    if(rewind){
      const shift=rewind*impulse;
      a.x-=x*shift*split;a.z-=z*shift*split;
      b.x+=x*shift*(1-split);b.z+=z*shift*(1-split);
    }
    return impact;
  }
  function brake(b,amount){
    const v=hypot(b.vx,b.vz);
    if(v<=amount){b.vx=0;b.vz=0;return false;}
    const ratio=1-amount/v;b.vx*=ratio;b.vz*=ratio;return true;
  }
  function indicator(radius,n){
    const group=new T.Group(),g=new T.SphereGeometry(radius,8,6),dots=[];
    for(let i=0;i<n;i++)dots.push(mesh(g,white,group));
    const ring=mesh(new T.RingGeometry(radius*4.4,radius*5.3,36),amber,group);
    ring.rotation.x=-PI*.5;
    group.name="court-guide";scene.add(group);return {group,dots,ring};
  }

  function pool(){
    const W=.635,L=1.27,R=.03,rail=.123;
    const felt=texture(512,1024,(c,w,h)=>{
      const grad=c.createRadialGradient(260,463,55,260,463,646);
      grad.addColorStop(0,"#376f62");grad.addColorStop(1,"#1b4e47");
      c.fillStyle=grad;c.fillRect(0,0,w,h);
      for(let j=0;j<55000;j++){
        c.fillStyle=j%2?"#99f1d017":"#0e201d1a";c.fillRect(w*rand(),h*rand(),1,2);
      }
      for(let i=0;i<19;i++){c.strokeStyle="#0010150c";c.strokeRect(i,i,w-2*i,h-2*i);}
      c.strokeStyle="#ffffdb61";c.lineWidth=1.3;c.beginPath();
      c.moveTo(0,768);c.lineTo(w,768);c.stroke();
      c.fillStyle="#1d3634";c.beginPath();c.arc(256,256,5,0,tau);c.fill();
      c.fillStyle="#e7ead8";c.beginPath();c.arc(256,256,2,0,tau);c.fill();
    });
    wood.map.wrapS=wood.map.wrapT=T.RepeatWrapping;wood.map.repeat.set(2,2);
    const skirt=mat(0x402013),rubber=mat(0x265f51,.91),ivory=mat(0xf6eccb,.22);
    rubber.name=skirt.name="court-solid";
    const feltMat=mat(0xffffff,.96,0,felt);
    box(wood,0,-.805,0,12,.08,12);
    // Open frame under the slate. No solid plane through the drop pockets.
    for(const s of [-1,1]){
      box(skirt,s*(W+.102),-.077,0,.035,.214,2*(L+.084));
      box(skirt,0,-.077,s*(L+.102),2*(W+.084),.214,.035);
      box(gold,s*(W+.121),-.103,0,.004,.008,2*(L+.084));
      box(gold,0,-.103,s*(L+.121),2*(W+.084),.008,.004);
    }
    const weave=texture(192,192,(c,w,h)=>{
      // Alternating bundles of rush with a darker warp at the fold.
      c.fillStyle="#918769";c.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=4){
        c.fillStyle=y%8?"#eadca759":"#f6e9be45";
        c.fillRect(0,y,w,2.3);
        c.fillStyle="#483f2f60";
        for(let x=y%8?0:12;x<w;x+=24)c.fillRect(x,y,2.7,3);
      }
      for(let j=0;j<7500;j++){
        c.fillStyle=j%2?"#f5dfcd17":"#14141850";c.fillRect(rand()*w,rand()*h,1,2);
      }
    });
    weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(9,13);
    const rug=mat(0xffffff,.94,0,weave),edge=mat(0x334138);
    box(rug,0,-.753,0,3.14,.018,4.65);
    for(const sign of [-1,1]){
      box(edge,sign*1.534,-.743,0,.071,.001,4.65);
      box(edge,0,-.743,sign*2.289,3,.001,.071);
      box(edge,sign*.767,-.743,0,.037,.001,4.507);
      for(const end of [-1,1]){
        cylinder(skirt,sign*.52,-.46,end*1.12,.091,.065,.59);
        cylinder(gold,sign*.52,-.707,end*1.12,.071,.071,.048);
      }
    }
    // Continuous walnut staves with a turned highlight at the outside edge,
    // the long grain of each piece meeting its neighbour at 45 degrees.
    const veneer=texture(1024,128,(c,w,h)=>{
      c.fillStyle="#7e5234";c.fillRect(0,0,w,h);
      for(let i=0;i<1250;i++){
        const y=rand()*145-8,x=rand()*1.4*w-.4*w,len=45+rand()*w*.7;
        c.strokeStyle=rand()<.53?"#ffbd8019":"#1c090628";c.lineWidth=.1+rand()*1.3;
        c.beginPath();
        for(let j=x;j<x+len;j+=4)c.lineTo(j,y+3*cos(.019*j+.022*y)+2*sin(.04*j+.07*y)+rand()*.4);
        c.stroke();
      }
      const sheen=c.createLinearGradient(0,0,0,h);
      for(const [at,rgb] of [[0,"#1507009c"],[.036,"#eca658a1"],[.075,"#ffecc938"],[.125,"#ffd88400"],[.91,"#80340012"],[1,"#240e0691"]])sheen.addColorStop(at,rgb);
      c.fillStyle=sheen;c.fillRect(0,0,w,h);
    });
    const walnut=mat(0xffffff,.29,0,veneer);walnut.name="court-solid";
    const pockets=[],cushions=[],leather=mat(0x28170f,.59),hole=mat(0x0a0707,.89);
    // Six real holes in the slate, lined all the way to the bottom.
    const a=W+rail,b=L+rail,round=.088,slate=new T.Shape();
    slate.moveTo(-a+round,-b);slate.lineTo(a-round,-b);slate.absarc(a-round,-b+round,round,-PI/2,0);
    slate.lineTo(a,b-round);slate.absarc(a-round,b-round,round,0,PI/2);
    slate.lineTo(-a+round,b);slate.absarc(-a+round,b-round,round,PI/2,PI);
    slate.lineTo(-a,-b+round);slate.absarc(-a+round,-b+round,round,PI,PI*1.5);
    function pocket(x,z){
      const r=z?.076:.069;
      pockets.push({x,z,r});
      const cut=new T.Path();
      cut.absarc(x,-z,r,0,tau,true);slate.holes.push(cut);
      const lip=[[r,0],[r+.003,.003],[r+.008,.005],[r+.015,.006],[r+.023,.001]];
      mesh(new T.LatheGeometry(lip.reverse().map(([u,y])=>new T.Vector2(u,y)),48),leather,scene,x,0,z);
      // A leather hood on the far half of each opening, recessed towards
      // the bed so that a ball can fall under the curved jaws.
      const angle=z?Math.atan2(x/W,z/L):Math.sign(x)*PI/2,half=z?2.29:1.53;
      const hood=[[r+.025,.001],[r+.025,.045],[r+.021,.05],[r+.01,.051],
        [r+.004,.049],[r,.042],[r,0],[r+.025,.001]];
      mesh(new T.LatheGeometry(hood.map(([u,y])=>new T.Vector2(u,y)),42,angle-half,2*half),leather,scene,x,0,z);
      const strip=new T.TorusGeometry(r+.017,.0015,6,42,2*half);
      strip.rotateZ(angle-PI/2-half);strip.rotateX(-PI/2);
      mesh(strip,gold,scene,x,.051,z).name="pocket-rim";
      const throat=[[0,-.175],[r-.013,-.14],[r-.001,-.009],[r,0]];
      mesh(new T.LatheGeometry(throat.reverse().map(([u,y])=>new T.Vector2(u,y)),48),hole,scene,x,0,z);
    }
    // Sweep each cushion and its rigid rail along the actual contact segment.
    // Taper the cloth back at the jaws and cut the mitres clear of the wells.
    function railRun(s,long,part,material,profile){
      const points=[],uv=[],idx=[],length=long?L:W;
      for(const [j,[d,y]] of profile.entries()){
        const clearance=d<.082?sqrt(.082**2-d*d):0;
        const ends=long?[sqrt(max(0,.076**2-(d-.012)**2)),length-clearance]:[-length+clearance,length-clearance];
        if(d>=.082){ends[0]=long?ends[0]:-length-d;ends[1]=length+d;}
        for(const [i,t] of ends.entries()){
          points.push(long?s*(W+d):t,y,long?part*t:s*(L+d));
          uv.push(i,d/rail);
        }
        const k=j*2;
        if(j)idx.push(k-2,k-1,k,k-1,k+1,k);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
      geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      geo.setIndex(idx);geo.computeVertexNormals();material.side=T.DoubleSide;
      mesh(geo,material);
    }
    for(const s of [-1,1]){
      pocket(s*(W+.012),0);
      for(const e of [-1,1]){
        pocket(s*W,e*L);
        const a=.08,b=L-.081;
        cushions.push([s*W,s*W,e>0?a:-b,e>0?b:-a]);
      }
      const span=W-.081;
      cushions.push([-span,span,s*L,s*L]);
      for(const e of [0,-1,1]){
        railRun(s,!!e,e,rubber,[[.008,0],[.001,.024],[0,.034],[.004,.038],[.02,.043],[.036,.043]]);
        railRun(s,!!e,e,walnut,[[.034,.042],[.037,.045],[.048,.046],[.063,.046],[.077,.046],[.0819,.046],[.082,.046],[.088,.046],[.115,.046],[.121,.044],[rail,.038],[rail,0]]);
      }
      for(const t of [.04,.111]){
        for(const e of [-1,1])box(gold,s*(W+t),.0464,e*L*.5,.002,.001,L-.2);
        box(gold,0,.0464,s*(L+t),W*2-.18,.001,.002);
      }
      for(let i=-3;i<=3;i++){
        if(i)cylinder(ivory,s*(W+.072),.046,L*i/4,.009,.009,.002,4);
        if(abs(i)<2)cylinder(ivory,W*i/2,.046,s*(L+.072),.009,.009,.002,4);
      }
    }
    const bed=new T.ShapeGeometry(slate,24),uv=bed.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)/(2*W),.5+uv.getY(i)/(2*L));
    const surface=mesh(bed,feltMat);surface.rotation.x=-PI*.5;surface.name="pool-slate";
    const colors=["#fbf6df","#f3b914","#2158bd","#dc3828","#794098","#e97811","#117d4d","#8c2833","#171821"];
    const sphere=new T.SphereGeometry(R,28,18),balls=[];
    function addBall(n,x,z){
      const color=colors[n>8?n-8:n];
      const map=texture(256,128,(c,w,h)=>{
        c.fillStyle=n>8?colors[0]:color;c.fillRect(0,0,w,h);
        if(n>8){c.fillStyle=color;c.fillRect(0,35,w,58);}
        c.font="bold 23px sans-serif";c.textAlign="center";c.textBaseline="middle";
        for(const u of [64,192]){
          c.fillStyle=n?colors[0]:"#a33322";c.beginPath();c.arc(u,64,n?17:3,0,tau);c.fill();
          if(n){c.fillStyle="#19191b";c.fillText(n,u,65);}
        }
      });
      const m=mesh(sphere,mat(0xffffff,.19,0,map));m.name="pool-ball-"+n;
      m.rotation.set(-1.36+rand()*.39,rand()*.77-.37,PI/2+rand()*2.35-1.18);
      const b={mesh:m,x,z,r:R,mass:1,vx:0,vz:0,n,shadow:shadow(x,z,.096,.096),sunk:false};
      balls.push(b);return b;
    }
    const cue=addBall(0,0,L*.5),order=[1,10,3,7,8,11,9,4,14,2,6,13,5,15,12];
    for(let row=0;row<5;row++)for(let j=0;j<=row;j++){
      addBall(order.shift(),(2*j-row)*(R+.00018),-L*.5-row*(R+.00018)*sqrt(3));
    }
    const ray=new T.Raycaster(),target=new V(),plane=new T.Plane(new V(0,1,0),-R);
    const {group,dots,ring}=indicator(.006,28);
    const stick=new T.Group();scene.add(stick);
    const pathGeometry=new T.SphereGeometry(.0044,8,6);
    const path=Array.from({length:10},()=>mesh(pathGeometry,white,group));
    cylinder(mat(0xe0b57b),0,-.38,0,.006,.011,.75,14,stick);
    cylinder(dark,0,-.92,0,.012,.014,.34,14,stick);
    cylinder(gold,0,-.762,0,.012,.012,.018,14,stick);
    cylinder(ivory,0,-.015,0,.0062,.0062,.021,18,stick);
    cylinder(dark,0,-.004,0,.0064,.0064,.002,18,stick);
    cylinder(mat(0x496b80),0,0,0,.006,.006,.007,18,stick);
    let dx=0,dz=-1,power=.85,strikeTime=0,active=false,shots=0,count=0,finished=false;
    const score=()=>`進球 ${count} / 15　·　${shots} 桿`;
    const hint=()=>shots?"點球出桿，點袋口助攻，拖曳調力道":"點白球開球，或拖曳瞄準後放開";
    function guide(){
      // Show the centre of the cue ball at the first impact.
      let hit=null,reach=min((W-R-Math.sign(dx)*cue.x)/(abs(dx)||.00001),
        (L-R-Math.sign(dz)*cue.z)/(abs(dz)||.00001));
      for(const b of balls){
        if(!b.n||b.sunk)continue;
        const x=b.x-cue.x,z=b.z-cue.z,along=x*dx+z*dz,side=x*dz-z*dx;
        if(along<=0||abs(side)>=R*2)continue;
        const contact=along-sqrt(4*R*R-side*side);
        if(contact<reach){reach=contact;hit=b;}
      }
      reach=max(.001,reach);
      ring.position.set(cue.x+reach*dx,.003,cue.z+reach*dz);
      // The line of centres gives the outgoing direction on a cut shot.
      for(const [i,o] of path.entries()){
        o.visible=!!hit;
        if(!hit)continue;
        const t=(.063+.028*i)/(2*R);
        const x=hit.x+(hit.x-ring.position.x)*t,z=hit.z+(hit.z-ring.position.z)*t;
        o.visible=abs(x)<W&&abs(z)<L;
        o.position.set(x,.006,z);
      }
      for(const [i,o] of dots.entries()){
        const d=(i+1)*max(.041,reach/(dots.length+1));
        o.visible=d<reach-.031;
        o.position.set(cue.x+d*dx,.006,cue.z+d*dz);
        o.material=i<dots.length*power?amber:white;
      }
      const pull=R+.014+power*.18;
      stick.position.set(cue.x-dx*pull,R+.011,cue.z-dz*pull);
      stick.quaternion.setFromUnitVectors(new V(0,1,0),new V(dx,-.119,dz).normalize());
    }
    // The centre of the object ball must see both the pocket and the
    // "ghost" position of the cue ball. Never steer a ball after release.
    function clearPath(from,to,object){
      const x=to.x-from.x,z=to.z-from.z,length=x*x+z*z;
      if(length<.000001)return false;
      return balls.every(b=>{
        if(!b.n||b.sunk||b===object)return true;
        const u=b.x-from.x,v=b.z-from.z,t=clamp((u*x+v*z)/length,0,1);
        return hypot(u-x*t,v-z*t)>=R*2;
      });
    }
    function planPocket(p){
      let best;
      for(const b of balls){
        if(!b.n||b.sunk||!clearPath(b,p,b))continue;
        const travel=hypot(p.x-b.x,p.z-b.z);
        const x=(p.x-b.x)/travel,z=(p.z-b.z)/travel;
        const ghost={x:b.x-x*2*R,z:b.z-z*2*R};
        if(abs(ghost.x)>W-R||abs(ghost.z)>L-R||!clearPath(cue,ghost,b))continue;
        const run=hypot(ghost.x-cue.x,ghost.z-cue.z);
        const u=(ghost.x-cue.x)/run,v=(ghost.z-cue.z)/run;
        const cut=u*x+v*z;
        if(cut<.34)continue;
        const speed=sqrt(1.3*run+(1.3*travel+.64)/(.96*cut)**2);
        const cost=speed+travel*.28;
        if(speed<4.97&&(!best||cost<best.cost))best={u,v,speed,cost,n:b.n};
      }
      return best;
    }
    const strength=()=>`力道 ${Math.round(power*100)}%`;
    function aim(nx,ny,drag){
      if(active||finished)return false;
      layout();
      ray.setFromCamera({x:nx,y:ny},camera);
      if(!ray.ray.intersectPlane(plane,target))return false;
      const touchRadius=max(.035,Math.tan(camera.fov*PI/360)*camera.position.length()*26/height);
      let label="";
      if(!drag){
        // Tapping the white ball plays the displayed line, including
        // the initial break. A precise drag can still make a thin cut.
        const p=pockets.find(p=>hypot(target.x-p.x,target.z-p.z)<max(touchRadius,p.r+.01));
        if(p){
          const plan=planPocket(p);
          if(!plan){
            power=0;hud(score(),"路線受阻，試試其他袋口或點球出桿");return true;
          }
          dx=plan.u;dz=plan.v;power=(plan.speed-.42)/4.55;
          guide();hud(score(),`${plan.n} 號球　·　${strength()}`);return true;
        }
        let nearest=null,d=touchRadius;
        for(const b of balls)if(!b.sunk){
          const dist=hypot(b.x-target.x,b.z-target.z);
          if(dist<d){d=dist;nearest=b;}
        }
        if(nearest===cue){
          if(!power)power=shots ? .58 : .85;
          guide();hud(score(),strength()+"　·　放開出桿");return true;
        }
        if(nearest){
          target.set(nearest.x,R,nearest.z);
          label=nearest.n+" 號球　·　";
        }
      }
      const x=target.x-cue.x,z=target.z-cue.z,d=hypot(x,z);
      if(d<.035){power=0;hud(score(),"放開取消");return true;}
      dx=x/d;dz=z/d;power=clamp(d/1.4,label ? .39 : .1,1);
      guide();hud(score(),label+strength()+"　·　放開出桿");return true;
    }
    function fire(){
      if(active||finished||!power)return;
      active=true;shots++;strikeTime=.12;group.visible=false;
      const speed=.42+power*4.55;cue.vx=dx*speed;cue.vz=dz*speed;
      hud(score(),"已出桿");
    }
    function cushion(b){
      for(const [x1,x2,z1,z2] of cushions){
        const x=b.x-clamp(b.x,x1,x2),z=b.z-clamp(b.z,z1,z2),d=hypot(x,z);
        if(!d||d>R)continue;
        b.x+=x*(R/d-1);b.z+=z*(R/d-1);
        const impulse=1.8*min(0,b.vx*x+b.vz*z)/(d*d);
        if(impulse*d<-.15)impact("cushion",b.x,R,b.z,min(1,-impulse*d*.19));
        b.vx-=impulse*x;b.vz-=impulse*z;
      }
    }
    function physics(dt){
      for(const b of balls){
        if(b.sunk){
          if(b.mesh.visible){
            b.drop+=dt;
            const t=T.MathUtils.smoothstep(b.drop,0,.13);
            b.mesh.position.set(b.x+(b.well.x-b.x)*t,R-4.905*b.drop*b.drop,b.z+(b.well.z-b.z)*t);
            roll(b,dt*.35);
            if(b.drop>.16)b.mesh.visible=false;
          }
          continue;
        }
        b.x+=dt*b.vx;b.z+=dt*b.vz;roll(b,dt);
        const well=pockets.find(p=>hypot(p.x-b.x,p.z-b.z)<p.r-.008);
        if(well||abs(b.x)>W+.01||abs(b.z)>L+.01){
          b.sunk=true;b.shadow.visible=false;b.drop=0;
          b.well=well||pockets.reduce((p,q)=>hypot(q.x-b.x,q.z-b.z)<hypot(p.x-b.x,p.z-b.z)?q:p);
          impact("pocket",b.well.x,0,b.well.z,min(1,.5+hypot(b.vx,b.vz)*.17));
          if(b.n)count++;
          hud(score(),b.n?`${b.n} 號球入袋`:"母球入袋，停球後重新放置");
        }else cushion(b);
      }
      for(let i=0;i<balls.length;i++)if(!balls[i].sunk){
        for(let j=i+1;j<balls.length;j++)if(!balls[j].sunk){
          const a=balls[i],b=balls[j],hit=collide(a,b,2*R,.96,dt);
          if(hit>.06)impact("clack",(a.x+b.x)*.5,R,(a.z+b.z)*.5,min(1,hit/3.1));
        }
      }
      let moving=false;
      for(const b of balls)if(!b.sunk&&brake(b,dt*.65))moving=true;
      if(moving||balls.some(b=>b.sunk&&b.mesh.visible))return;
      active=false;finished=count===15;
      if(finished){hud(score(),"清桌完成",true);return;}
      if(cue.sunk){
        for(let k=0;k<32;k++){
          cue.z=L*.5-.07*k;cue.x=0;
          if(!balls.some(b=>!b.sunk&&hypot(b.x,b.z-cue.z)<R*2.1))break;
        }
        cue.sunk=false;cue.mesh.visible=cue.shadow.visible=true;
      }
      // Start the next aim on a live ball.
      const remaining=balls.filter(b=>b.n&&!b.sunk);
      const next=remaining.find(b=>clearPath(cue,b,b))||remaining[0];
      const d=hypot(next.x-cue.x,next.z-cue.z);
      dx=(next.x-cue.x)/d;dz=(next.z-cue.z)/d;power=.58;
      group.visible=stick.visible=true;guide();hud(score(),hint());
    }
    let aspect=0,height=0,remainder=0;
    function layout(){
      if(camera.aspect===aspect&&height===canvas.clientHeight)return;
      height=canvas.clientHeight;aspect=camera.aspect;
      camera.fov=32;
      const tilt=.35,wide=aspect>1.15;
      const direction=new V(wide?sin(tilt):0,cos(tilt),wide?0:sin(tilt));
      const tan=Math.tan(camera.fov*PI/360),margin=max(.45,1-142/max(1,height));
      const across=wide?L+rail:W+rail,along=wide?W+rail:L+rail;
      const distance=along*sin(tilt)+max(across/(.94*aspect),along*cos(tilt)/margin)/tan;
      camera.position.copy(direction).multiplyScalar(distance);
      camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    function update(dt){
      layout();
      if(strikeTime>0){
        strikeTime=max(0,strikeTime-dt);
        const pull=R+(.014+power*.18)*(strikeTime/.12)**2;
        stick.position.set(cue.x-dx*pull,R+.011,cue.z-dz*pull);
        if(strikeTime)return true;
        impact("cue",cue.x,R,cue.z,.15+.85*power);
        stick.visible=false;
      }
      if(active){
        remainder+=dt;
        while(remainder>=1/240&&active){physics(1/240);remainder-=1/240;}
        if(!active)remainder=0;
      }
      for(const b of balls)if(!b.sunk){
        b.mesh.position.set(b.x,R,b.z);b.shadow.position.set(b.x-.005,.001,b.z-.006);
      }
      return active;
    }
    function key(code){
      if(active||finished)return;
      if(!power)power=shots ? .58 : .85;
      if(code==="Enter"||code==="Space"){fire();return;}
      if(code==="ArrowUp"||code==="ArrowDown"){
        power=clamp(power+(code==="ArrowUp"?.05:-.05),.1,1);
      }else{
        const a=Math.atan2(dx,-dz)+(code==="ArrowRight"?.009:-.009);
        dx=sin(a);dz=-cos(a);
      }
      guide();hud(score(),strength()+"　·　空白鍵出桿");
    }
    guide();hud(score(),hint());
    return {aim,fire,key,update,cancel:()=>hud(score(),hint())};
  }

  function alley(){
    const width=.535,spacing=1.51,length=18.29,R=.109;
    const laneGeometry=new T.BoxGeometry(width*2,.156,22.72);
    const maple=timber(true);maple.wrapT=T.RepeatWrapping;maple.repeat.y=6;
    const boards=mat(0xffffff,.237,0,maple),gutter=mat(0x464851,.32,.38);
    const ink=mat(0x41271f),red=glow(0xf7664b);
    const deep=mat(0x292a25),teal=mat(0x434a3d),rim=glow(0xf3d8ac);
    const paper=glow(0xffffff);paper.name="court-washi";
    // Quarter-round troughs share their exact cross-section with the
    // rolling ball. For a given centre, support is the highest point of
    // the deck, trough or cap plus the corresponding chord of the sphere.
    const span=.19,channel=[],channelPos=[],channelIdx=[];
    for(let j=0;j<=20;j++){
      const x=span*j/20,y=-.004+sqrt(.14**2-(span*.5)**2)-sqrt(.14**2-(x-span*.5)**2);
      channel.push([x,y]);
      channelPos.push(x,y,-19.76,x,y,2.96);
      const k=j*2;
      if(j)channelIdx.push(k-2,k-1,k,k,k-1,k+1);
    }
    channel.unshift([0,0]);channel.push([span,.009]);
    function gutterY(x){
      let y=0;
      for(const [u,v] of channel)y=max(y,v+sqrt(max(0,R**2-(x-u)**2)));
      return y;
    }
    const troughMesh=new T.BufferGeometry();
    troughMesh.setAttribute("position",new T.Float32BufferAttribute(channelPos,3));
    troughMesh.setIndex(channelIdx);troughMesh.computeVertexNormals();
    const troughs=new T.InstancedMesh(troughMesh,gutter,18);
    troughs.name="bowling-troughs";scene.add(troughs);
    box(dark,0,-.34,-9,14,.16,30);
    box(dark,0,3.87,-9,14,.13,30);
    box(wood,0,1.72,-20.9,14,4.3,.25);
    box(dark,0,.28,-20.45,14,.81,.14);
    box(deep,0,1.62,-20.24,14,1.8,.13);
    box(amber,0,.77,-20.157,14,.028,.012);
    box(rim,0,2.49,-20.157,14,.021,.012);
    for(let i=-34;i<=34;i++)box(wood,i*.19,3.13,-20.4,.07,1.26,.21);
    // A continuous, matte graphic behind the numbered pinsetter hoods.
    const type=texture(3072,288,(c,w,h)=>{
      // Hand-layered ridge profiles across all nine panels, with a
      // different low-frequency horizon and fine canopy on each ridge.
      const fade=c.createLinearGradient(0,0,0,h);
      fade.addColorStop(0,"#a59479");fade.addColorStop(.53,"#e0d2b6");fade.addColorStop(.86,"#98997f");fade.addColorStop(1,"#273431");
      c.fillStyle=fade;c.fillRect(0,0,w,h);
      const sunset=c.createRadialGradient(w*.45,84,0,w*.45,84,525);
      sunset.addColorStop(0,"#e4d5b994");sunset.addColorStop(1,"#cdcbba00");
      c.fillStyle=sunset;c.fillRect(0,0,w,h);
      for(let n=0;n<5;n++){
        const ink=["#a5a188","#828676","#676f61","#43544b","#21342d"][n];
        const layer=c.createLinearGradient(0,68+n*30,0,h);
        layer.addColorStop(0,ink);layer.addColorStop(1,n===4?"#1f2b25":"#cfccb4");
        c.fillStyle=layer;c.beginPath();c.moveTo(0,h);let crest=0;
        for(let x=0;x<=w;x++){
          crest=.94*crest+(rand()-.5)*3;
          const y=115+32*n+crest+29*cos(.009*x+n*2)+14*sin(.021*x+n)+6*sin(x*.051+n*.41)+3*cos(x*.13+n);
          if(n>=3&&rand()<.32){
            const reach=rand()*rand()*17;
            c.lineTo(x-1,y);c.lineTo(x,y-reach);c.lineTo(x+1,y);
          }else c.lineTo(x,y);
        }
        c.lineTo(w,h);c.closePath();c.fill();
      }
      for(let j=0;j<57000;j++){
        c.fillStyle=j%2?"#effafa14":"#030e1a20";c.fillRect(rand()*w,rand()*h,1,1);
      }
      c.font="500 86px system-ui";c.textAlign="center";c.textBaseline="middle";
      for(let i=0;i<9;i++){
        const x=(i+.5)*w/9;
        c.fillStyle=i===4?"#813821":"#213031c9";c.strokeStyle=i===4?"#f4c377":"#f5f0d888";
        c.lineWidth=2;c.beginPath();c.arc(x,144,67,0,tau);c.fill();c.stroke();
        c.fillStyle=i===4?"#ffdd9f":"#f5f0d8";c.fillText(i+1,x,140);
        c.fillStyle="#071116bb";c.fillRect(i*w/9-3,0,6,h);
      }
    });
    mesh(new T.PlaneGeometry(spacing*9,1.29),new T.MeshBasicMaterial({map:type}),scene,0,1.66,-20.095);
    const ribs=mat(0x1c2b35,.43,.18),deckLight=glow(0xffecd1);
    const litGrille=texture(256,64,(c,w,h)=>{
      c.fillStyle="#253442";c.fillRect(0,0,w,h);
      c.fillStyle="#090e11";
      for(let x=4;x<w;x+=8)for(let y=6;y<h;y+=8)c.fillRect(x,y,5,4);
    });
    const grille=mat(0xffffff,.63,.18,litGrille);
    for(let i=-4;i<=4;i++){
      const x=i*spacing;
      mesh(laneGeometry,boards,scene,x,-.078,-8.4).name="court-floor";
      box(ink,x,.001,.39,2*width,.002,.036);
      for(const s of [-1,1]){
        const rotation=s>0?0:PI;
        const basis=new T.Matrix4().makeRotationY(rotation);
        troughs.setMatrixAt((i+4)*2+(s>0?1:0),basis.setPosition(x+s*width,0,s>0?0:-16.8));
        box(steel,x+s*(width+.19),-.004,-8.4,.012,.023,22.72);
        box(wood,x+s*(width+.205),-.063,-8.4,.028,.14,22.72);
        box(i===0?amber:steel,x+s*(width+.199),.009,-8.4,.005,.003,22.72);
        for(let j=1;j<9;j++)box(dark,x+s*(width+.206),.009,2.96-2.52*j,.027,.002,.016);
      }
      box(teal,x,1.57,-20.16,1.39,1.43,.06);
      box(deep,x,.802,-19.89,spacing-.024,.27,.49);
      box(dark,x,.785,-19.626,1.38,.18,.077);
      box(ribs,x,.785,-19.581,1.31,.147,.018);
      box(i===0?amber:white,x,.777,-19.568,.5,.023,.017);
      box(deckLight,x,.668,-19.87,1.08,.026,.205);
      for(const s of [-1,1]){
        box(grille,x+.48*s,.785,-19.567,.24,.105,.012);
        box(steel,x+s*.707,1.59,-20.047,.022,1.27,.04);
        box(steel,x+s*.64,.353,-19.82,.047,.685,.44);
        box(amber,x+s*.634,.574,-19.587,.025,.084,.019);
      }
      box(steel,x,1.017,-20.022,1.49,.025,.047);
      box(amber,x,2.339,-20.063,1.48,.009,.025);
      for(let j=0;j<10;j++)box(ribs,x+(j-4.5)*.119,.314,-20.345,.083,.65,.082);
      box(steel,x,.938,-19.84,spacing-.024,.054,.54);
      for(const s of [-1,1])box(deep,x+s*.686,.314,-19.87,.073,.7,.47);
      for(let j=0;j<6;j++){
        const z=1.65-3.93*j;
        box(deep,x,3.71,z,spacing-.04,.17,3.86);
        box(steel,x,3.58,z,.14,.094,2.86);
        for(const s of [-1,1]){
          box(ribs,x+s*.749,3.57,z,.036,.186,3.93);
          box(ribs,x+s*.32,3.6,z,.019,.076,3.86);
          box(steel,x,3.58,z+s*1.54,1.51,.047,.049);
        }
        box(white,x,3.522,z,.089,.029,2.8);
      }
    }
    for(const s of [-1,1]){
      box(deep,6.65*s,1.8,-9,.12,4,26);
      box(amber,6.58*s,1.25,-9,.033,.041,26);
      box(steel,6.56*s,1.15,-9,.12,.058,26);
      box(wood,6.56*s,3.455,-9,.16,.107,26);
      box(amber,6.51*s,3.395,-9,.025,.025,26);
      for(let i=0;i<38;i++){
        const z=2-i*.606;
        box(wood,6.56*s,2.36,z,.065,2.085,.083);
        if(i%5===1){
          box(paper,6.46*s,2.36,z,.123,1.56,.41);
          for(const side of [-1,1])box(wood,6.434*s,2.36,z+side*.219,.14,1.59,.031);
          for(let j=-2;j<=2;j++)box(wood,6.434*s,2.36+.39*j,z,.14,.029,.41);
        }
      }
    }
    const marks=[];
    for(let i=-3;i<=3;i++){
      const x=i*width*10/39,z=-4.1+abs(i)*.185;
      marks.push(x-.018,.003,z,x+.018,.003,z,x,.003,z-.13);
      cylinder(ink,x,.001,-1.12,.009,.009,.003,10);
    }
    const arrows=new T.BufferGeometry();arrows.setAttribute("position",new T.Float32BufferAttribute(marks,3));
    arrows.computeVertexNormals();mesh(arrows,ink);
    // Turn a continuous pin profile and wrap two narrow red neck bands.
    const profile=[[0,0],[.024,0],[.027,.007],[.033,.025],[.048,.064],[.059,.107],
      [.061,.132],[.057,.158],[.044,.191],[.03,.223],[.024,.247],[.023,.264],
      [.024,.281],[.026,.295],[.031,.308],[.038,.324],[.038,.341],[.032,.36],
      [.022,.374],[.011,.38],[0,.382]];
    const pinGeo=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y-.155)),24);
    pinGeo.rotateY(-PI/2);
    const pinMap=texture(192,256,(c,w,h)=>{
      c.fillStyle="#fffdf2";c.fillRect(0,0,w,h);
      c.fillStyle="#ae261c";for(const y of [91,112])c.fillRect(0,y,w,10);
      c.fillStyle="#ddd7c6";c.fillRect(0,233,w,19);
      c.fillStyle="#37282b";c.fillRect(0,249,w,7);
      for(const x of [48,144]){
        c.strokeStyle="#193648";c.lineWidth=1.5;c.beginPath();c.ellipse(x,174,11,10,0,0,tau);c.stroke();
        c.fillStyle="#bf3325";c.beginPath();c.moveTo(x-8,176);c.lineTo(x-2,169);c.lineTo(x+1,172);c.lineTo(x+4,170);c.lineTo(x+8,176);c.fill();
      }
    });
    const pinMat=mat(0xffffff,.23,0,pinMap);
    pinMat.name="court-solid";
    const pins=[],nearby=[];
    for(let i=0;i<4;i++)for(let j=0;j<=i;j++){
      const x=(j-i*.5)*.3048,z=-length-i*.264;
      const m=mesh(pinGeo,pinMat),s=shadow(x,z,.24,.2);
      m.name="bowling-pin-"+(pins.length+1);
      pins.push({mesh:m,shadow:s,x0:x,z0:z,mass:1.55});
      for(const n of [-4,-3,-2,-1,1,2,3,4])nearby.push(new T.Matrix4().makeTranslation(x+n*spacing,.155,z));
    }
    const extra=new T.InstancedMesh(pinGeo,pinMat,nearby.length);
    const contacts=new T.InstancedMesh(flat,shade,nearby.length);
    const spot=new T.Matrix4().makeRotationX(-PI/2).scale(new V(.226,.196,1));
    nearby.forEach((m,i)=>{
      extra.setMatrixAt(i,m);
      contacts.setMatrixAt(i,spot.setPosition(m.elements[12],.001,m.elements[14]));
    });
    scene.add(extra,contacts);
    function setPins(fresh){
      for(const p of pins){
        if(fresh||(!p.down&&p.mesh.visible)){
          Object.assign(p,{x:p.x0,z:p.z0,vx:0,vz:0,down:false,angle:0,azimuth:0,r:.06});
          p.mesh.rotation.set(0,0,0);p.mesh.visible=p.shadow.visible=true;
        }else p.mesh.visible=p.shadow.visible=false;
      }
    }
    // Evaluate coloured resin in 3D so that the wisps meet at the UV
    // seam. Socket masks use the same tangent planes as the drilled walls.
    const sockets=[[-.019,-.023,.0105],[.018,-.024,.011],[.006,.058,.013]].map(([x,z,r])=>({
      direction:new V(x,sqrt(R*R-x*x-z*z),z).normalize(),r,depth:sqrt(R*R-r*r)
    }));
    const ballMap=texture(512,256,(c,w,h)=>{
      const pixels=c.createImageData(w,h),data=pixels.data;
      for(let i=0;i<h;i++)for(let j=0;j<w;j++){
        const theta=PI*(i+.5)/h,phi=tau*(j+.5)/w;
        const x=-cos(phi)*sin(theta),y=cos(theta),z=sin(phi)*sin(theta);
        const wave=3.4*x+1.7*y-2.5*z+2.2*sin(4.72*y+1.78*cos(5*x)+2*z)+.34*cos(14*z+7*y);
        const tone=.5+.5*cos(wave+.43*sin(wave*3.6)+.08*cos(18*x+12*z));
        const mica=rand()**8,ivory=max(0,cos(7*wave+2*y))**14*.43+tone**6*.34;
        const k=(i*w+j)*4;
        data[k]=16+mica*28+46*(1-tone)**2+152*ivory;
        data[k+1]=23+mica*28+112*tone*tone+126*ivory;
        data[k+2]=57+mica*30+94*tone+106*ivory;
        data[k+3]=sockets.some(({direction:d,depth})=>R*(x*d.x+y*d.y+z*d.z)>depth)?0:255;
      }
      c.putImageData(pixels,0,0);
    });
    const resin=mat(0xffffff,.165,.075,ballMap);
    resin.alphaTest=.48;
    const ball={mesh:mesh(new T.SphereGeometry(R,64,44),resin),r:R,mass:6.8,
      shadow:shadow(0,0,.35,.27)};
    ball.mesh.name="bowling-resin";
    const bore=mat(0x0c0d14,.67);
    for(const {direction,r,depth} of sockets){
      const section=[[r+.002,depth-.001],[r+.001,depth+.0001],[r-.001,depth-.001],
        [r-.001,depth-.041],[0,depth-.045]];
      const socket=mesh(new T.LatheGeometry(section.map(([u,y])=>new T.Vector2(u,y)),24),bore,ball.mesh);
      socket.quaternion.setFromUnitVectors(new V(0,1,0),direction);
    }
    const {group,dots,ring}=indicator(.014,27);
    let frame=1,rollInFrame=0,standing=10,running=false,settle=0,finished=false,remainder=0;
    let aimX=0,power=.78,cameraZ=0,first=0,freshRack=true;
    const throws=[];
    const hint="點瓶位圖投球，或左右瞄準、上推加力";
    // A pin is only a few pixels wide from the foul line. A second view
    // gives the player a full-width aiming surface for the remaining pins.
    const diagram=texture(384,300,()=>{});
    const ctx=diagram.image.getContext("2d");
    const hudMap=mesh(flat,new T.MeshBasicMaterial({map:diagram,transparent:true,depthTest:false,depthWrite:false}));
    hudMap.renderOrder=40;
    const rack={left:12,top:74,w:0,h:0};
    let lastMap="";
    function updateDiagram(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      rack.w=clamp(min(w*.34,h*.25),94,172);
      rack.h=rack.w*300/384;
      rack.top=h<420?68:78;
      const size=2*Math.tan(camera.fov*PI/360);
      hudMap.position.set((rack.left+rack.w/2-w/2)*size/h,(h/2-rack.top-rack.h/2)*size/h,-1)
        .applyMatrix4(camera.matrixWorld);
      hudMap.quaternion.copy(camera.quaternion);
      hudMap.scale.set(size*rack.w/h,size*rack.h/h,1);
      const mask=pins.reduce((n,p,i)=>n+(!p.down&&p.mesh.visible?1<<i:0),0);
      const arrow=running||finished?null:Math.round(192+aimX*300);
      const key=mask+"/"+arrow;
      if(key===lastMap)return;
      lastMap=key;
      ctx.clearRect(0,0,384,300);
      ctx.beginPath();ctx.roundRect(2,2,380,296,32);
      ctx.fillStyle="rgba(10,30,28,.91)";ctx.fill();
      ctx.strokeStyle="#ffffff55";ctx.lineWidth=3;ctx.stroke();
      if(arrow!==null){
        ctx.beginPath();ctx.moveTo(arrow,264);ctx.lineTo(arrow,32);
        ctx.strokeStyle=abs(aimX)>width?"#ff907d":"#efbf70";ctx.lineWidth=6;ctx.stroke();
        ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();
        ctx.moveTo(arrow,238);ctx.lineTo(arrow-16,270);ctx.lineTo(arrow+16,270);ctx.fill();
      }
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 26px system-ui";
      for(const [i,p] of pins.entries()){
        const x=192+300*p.x0,y=207+(length+p.z0)*210;
        const live=mask&(1<<i);
        ctx.fillStyle=live?"#fff6de":"#ffffff21";
        ctx.beginPath();ctx.arc(x,y,23,0,tau);ctx.fill();
        if(live){ctx.fillStyle="#172622";ctx.fillText(i+1,x,y);}
      }
      diagram.needsUpdate=true;
    }
    // A strike adds two subsequent rolls. A spare adds just one.
    function score(){
      let points=0,i=0;
      for(let k=0;k<10&&i<throws.length;k++){
        const a=throws[i],b=throws[i+1]??0;
        points+=a+b+(a+b>=10?(throws[i+2]??0):0);
        i+=a===10?1:2;
      }
      return `第 ${frame} 局　第 ${rollInFrame+1} 球　·　${points} 分`;
    }
    function reset(){
      Object.assign(ball,{x:0,z:.06,vx:0,vz:0,gutter:false});
      ball.mesh.rotation.set(.61,-.15,-.2);ball.mesh.visible=ball.shadow.visible=true;
      group.visible=true;running=false;settle=0;aimX=0;power=.78;
      guide();
    }
    function guide(){
      for(const [i,o] of dots.entries()){
        const t=(i+1)/dots.length;
        const z=-.23-t*length*.966;
        o.position.set(aimX*(.06-z)/length,.018,z);
        o.material=t<power?amber:white;
      }
      ring.position.set(aimX,.008,-length);
      ring.material=abs(aimX)>width?red:amber;
    }
    const deck=new V();
    let pinScale=0,usingDiagram=false;
    function aim(nx,ny,drag){
      if(running||finished)return false;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const x=(nx+1)*w*.5-rack.left,y=(1-ny)*h*.5-rack.top;
      if(!drag)usingDiagram=x>=0&&x<=rack.w&&y>=0&&y<=rack.h;
      if(usingDiagram){
        aimX=(clamp(x/rack.w,0,1)-.5)*384/300;
        power=.83;
      }else{
        deck.set(1,.17,-length-.4).project(camera);
        if(!drag)pinScale=abs(ny-deck.y)*h<64&&abs(nx)<.57*deck.x?deck.x:0;
        aimX=pinScale?nx/pinScale:nx*(camera.aspect>.9?1.16:.73);
        power=clamp(.66+.52*ny,.22,1);
      }
      guide();hud(score(),abs(aimX)>width?"會洗溝，請往中間移":`力道 ${Math.round(power*100)}%　·　放開投球`);
      return true;
    }
    function fire(){
      if(running||finished)return;
      const speed=4.8+power*5.9;
      ball.vz=-speed;ball.vx=aimX*speed/length;
      running=true;group.visible=false;impact("bowl",ball.x,R,ball.z,.35+.65*power);hud(score(),"投球中");
    }
    function knock(p){
      if(p.down||hypot(p.vx,p.vz)<.67)return;
      p.down=true;p.azimuth=Math.atan2(p.vx,p.vz);
      p.tipSpeed=5.8+min(7,hypot(p.vx,p.vz));p.rock=0;
    }
    function finishRoll(){
      const left=pins.filter(p=>p.mesh.visible&&!p.down).length;
      const n=standing-left;throws.push(n);
      if(!rollInFrame)first=n;
      // Ten after a gutter is a spare. Only a fresh rack can be a strike.
      const strike=n===10&&freshRack;
      const text=strike?"全倒！":left===0?"補中！":ball.gutter&&!n?"洗溝":`擊倒 ${n} 瓶`;
      let fresh=!left;
      if(frame<10){
        if(strike||rollInFrame===1){frame++;rollInFrame=0;fresh=true;}
        else rollInFrame++;
      }else{
        finished=rollInFrame===2||(rollInFrame===1&&first!==10&&left!==0);
        if(!finished)rollInFrame++;
      }
      if(finished){running=false;hud(score(),text+"　十局結束",true);return;}
      standing=fresh?10:left;freshRack=fresh;
      setPins(fresh);reset();hud(score(),text+"　·　"+(fresh?"點瓶位圖或拖曳投球":`還剩 ${left} 瓶，點瓶位圖補中`));
    }
    function physics(dt){
      if(ball.mesh.visible){
        ball.x+=ball.vx*dt;ball.z+=ball.vz*dt;
        if(ball.gutter||(abs(ball.x)>width&&ball.z> -length+.19)){
          ball.gutter=true;
          const target=Math.sign(ball.x)*(width+span*.5);
          ball.vx+=dt*((target-ball.x)*175-21*ball.vx);
          if(abs(ball.x)>abs(target)){ball.x=target;ball.vx=0;}
        }
        roll(ball,dt);
        if(ball.z< -19.76)ball.mesh.visible=ball.shadow.visible=false;
      }
      for(const p of pins){
        if(!p.mesh.visible)continue;
        p.x+=p.vx*dt;p.z+=p.vz*dt;
        if(p.down){
          // At rest the widest part of the belly and the crown touch
          // the deck together, a little past horizontal. Rebound from
          // that contact, losing energy through the coated maple.
          const rest=PI*.5+Math.atan((.061-.038)/(.341-.132));
          if(p.angle+dt*p.tipSpeed>=rest||p.rock){
            p.rock+=dt;
            p.angle=rest-.016*p.tipSpeed*Math.exp(-10.5*p.rock)*abs(sin(33*p.rock));
          }else p.angle+=dt*p.tipSpeed;
          p.r=.06+.055*sin(min(PI*.5,p.angle));
        }
        if(abs(p.x)>.61||p.z< -19.76){p.down=true;p.mesh.visible=p.shadow.visible=false;continue;}
        if(ball.mesh.visible&&!ball.gutter){
          const speed=collide(ball,p,R+p.r,.49);
          if(speed>.13)impact("pin",p.x,.12,p.z,min(1,speed*.16));
        }
      }
      for(let i=0;i<pins.length;i++){
        const a=pins[i];if(!a.mesh.visible)continue;
        for(let j=i+1;j<pins.length;j++){
          const b=pins[j];
          if(b.mesh.visible){
            const speed=collide(a,b,a.r+b.r,.49);
            if(speed>.17)impact("pin",(a.x+b.x)*.5,.12,(a.z+b.z)*.5,min(1,speed*.13));
          }
        }
      }
      for(const p of pins)if(p.mesh.visible){
        knock(p);brake(p,dt*(p.down?3.5:5.1));
      }
      if(!ball.mesh.visible||ball.vz>-.45){
        settle+=dt;
        if(settle>.96)finishRoll();
      }
    }
    function update(dt){
      if(running){
        remainder+=dt;
        while(remainder>=1/200&&running){physics(1/200);remainder-=1/200;}
        if(!running)remainder=0;
      }
      for(const p of pins)if(p.mesh.visible){
        const tilt=sin(p.angle);
        // Support the turned profile on its lowest point through the
        // entire fall, including the transition from base to belly.
        let support=.155;
        if(p.angle){
          const vertical=cos(p.angle);
          support=0;
          for(const [r,y] of profile)support=max(support,(.155-y)*vertical+r*tilt);
        }
        p.mesh.position.set(p.x,support,p.z);
        p.mesh.rotation.set(p.angle,p.azimuth,0,"YXZ");
        const contactOffset=-.105*tilt*cos(p.angle);
        p.shadow.position.set(p.x+sin(p.azimuth)*contactOffset,.002,p.z+cos(p.azimuth)*contactOffset);
        p.shadow.scale.y=.2+.21*tilt;p.shadow.rotation.z=p.azimuth;
      }
      const support=ball.gutter?gutterY(abs(ball.x)-width):R;
      ball.mesh.position.set(ball.x,support,ball.z);
      ball.shadow.position.set(ball.x-.009,support-R+.003,ball.z-.009);
      // Ease back while the pins settle. Once the next throw is enabled
      // the ball is already in frame and the player can immediately aim.
      if(!running)cameraZ=0;
      else if(settle>.4)cameraZ=-16*(1-T.MathUtils.smoothstep(settle,.4,.96));
      else cameraZ+=(max(-16,ball.z)-cameraZ)*(1-Math.exp(-11*dt));
      const narrow=clamp(1-camera.aspect,0,.6);
      camera.fov=39+narrow*28;
      camera.position.set(0,.83+narrow*.46,cameraZ+1.83+narrow*.39);
      camera.lookAt(0,.07,cameraZ-2.35);
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      updateDiagram();
      return running;
    }
    function key(code){
      if(running||finished)return;
      if(code==="Enter"||code==="Space"){fire();return;}
      if(code==="ArrowUp"||code==="ArrowDown")power=clamp(power+(code==="ArrowUp"?.05:-.05),.22,1);
      else aimX=clamp(aimX+(code==="ArrowRight"?.02:-.02),-.6,.6);
      guide();hud(score(),`力道 ${Math.round(power*100)}%　·　空白鍵投球`);
    }
    setPins(true);reset();hud(score(),hint);
    return {aim,fire,key,update,cancel:()=>hud(score(),hint)};
  }

  const game=bowling?alley():pool();
  for(const [material,matrices] of blocks){
    const batch=new T.InstancedMesh(unit,material,matrices.length);
    matrices.forEach((m,i)=>batch.setMatrixAt(i,m));scene.add(batch);
  }
  let finger=null,originX,originY,drag;
  function move(e){
    const rect=canvas.getBoundingClientRect();
    if(hypot(e.clientX-originX,e.clientY-originY)>5)drag=true;
    return game.aim(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height,drag);
  }
  listen(canvas,"pointerdown",e=>{
    if(finger!==null||e.button!==0)return;
    originX=e.clientX;originY=e.clientY;drag=false;
    if(!move(e))return;
    finger=e.pointerId;canvas.setPointerCapture(finger);
  });
  listen(canvas,"pointermove",e=>{if(e.pointerId===finger)move(e);});
  listen(canvas,"pointerup",e=>{
    if(e.pointerId!==finger)return;
    finger=null;
    if(move(e))game.fire();else game.cancel();
  });
  const cancel=e=>{
    if(finger!==null&&(!e||e.pointerId===finger)){finger=null;game.cancel();}
  };
  listen(canvas,"pointercancel",cancel);
  listen(canvas,"lostpointercapture",cancel);
  listen(window,"blur",()=>cancel());
  listen(canvas,"keydown",e=>{
    if(finger!==null||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Enter","Space"].includes(e.code))return;
    e.preventDefault();
    if(e.repeat&&(e.code==="Enter"||e.code==="Space"))return;
    game.key(e.code);
  });
  game.update(0);
  return dt=>game.update(clamp(dt,0,.1));
}
