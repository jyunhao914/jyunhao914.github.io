// Both games use metres on the XZ plane. The HUD and renderer belong to
// the sports centre, including their lifetime and the replay button.
export function lanesGame(T,kind,scene,camera,canvas,hud,listen){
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
    return texture(512,1024,(ctx,w,h)=>{
      ctx.fillStyle=light?"#b08859":"#452c20";ctx.fillRect(0,0,w,h);
      const width=light?32:64;
      for(let i=0;i<w;i+=width){
        for(let j=-rand()*500;j<h;){
          const extent=348+rand()*223;
          ctx.fillStyle="hsl("+(light?33:22)+" 47% "+((light?62:27)+9*rand())+"%)";
          ctx.fillRect(i+.6,j+.5,width-1,extent-1);
          for(let n=0;n<105;n++){
            const x=i+rand()*width,y=j+rand()*extent,reach=min(j+extent,y+rand()*250);
            ctx.strokeStyle=rand()<.45?"#fff3d617":"#29120518";ctx.lineWidth=.3+rand();
            ctx.beginPath();ctx.moveTo(x,y);
            ctx.bezierCurveTo(x+3,y+19,x-2,reach-16,x,reach);ctx.stroke();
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
      grad.addColorStop(0,"#19796f");grad.addColorStop(1,"#0a504c");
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
    const skirt=mat(0x3f231f),rubber=mat(0x0f645b),ivory=mat(0xf0e5c7);
    rubber.name=skirt.name="court-solid";
    const feltMat=mat(0xffffff,.96,0,felt);
    box(wood,0,-.805,0,12,.08,12);
    box(skirt,0,-.11,0,2*(W+.091),.18,2*(L+.091));
    box(gold,0,-.078,0,2*(W+.094),.009,2*(L+.094));
    box(feltMat,0,-.012,0,2*W,.024,2*L);
    const rug=mat(0x1c2a2c,.94),edge=mat(0x966d49);
    box(rug,0,-.753,0,3.14,.018,4.65);
    for(const sign of [-1,1]){
      for(const t of [0,.028]){
        box(edge,sign*(1.50-t),-.743,0,.009,.001,4.49-t*2);
        box(edge,0,-.743,sign*(2.245-t),3-t*2,.001,.009);
      }
      for(const end of [-1,1]){
        cylinder(skirt,sign*.59,-.46,end*1.21,.091,.065,.59);
        cylinder(gold,sign*.59,-.707,end*1.21,.071,.071,.048);
      }
      box(wood,sign*(W+.072),-.004,0,.106,.088,2*(L+rail));
      box(wood,0,-.004,sign*(L+.072),2*(W+.019),.088,.106);
      box(gold,sign*(W+.115),.041,0,.004,.003,2*L);
      box(gold,0,.041,sign*(L+.115),2*W,.003,.004);
    }
    const pockets=[],cushions=[],hole=glow(0x07070b);
    function pocket(x,z){
      const corner=!!z,r=corner?.076:.069;
      pockets.push({x,z,r});
      cylinder(dark,x,.018,z,r+.014,r+.014,.05);
      cylinder(hole,x,.044,z,r,r,.001);
      const rim=mesh(new T.TorusGeometry(r+.007,.003,6,36),gold,scene,x,.044,z);
      rim.rotation.x=PI*.5;
    }
    for(const s of [-1,1]){
      pocket(s*(W+.012),0);
      for(const e of [-1,1]){
        pocket(s*W,e*L);
        const a=.08,b=L-.081;
        box(rubber,s*(W+.015),.009,e*(a+b)*.5,.031,.045,b-a);
        cushions.push([s*W,s*W,e>0?a:-b,e>0?b:-a]);
      }
      const span=W-.081;
      cushions.push([-span,span,s*L,s*L]);
      box(rubber,0,.009,s*(L+.015),span*2,.045,.031);
      for(let i=-3;i<=3;i++){
        if(i)cylinder(ivory,s*(W+.072),.041,L*i/4,.008,.008,.002,4);
        if(abs(i)<2)cylinder(ivory,W*i/2,.041,s*(L+.072),.008,.008,.002,4);
      }
    }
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
      const m=mesh(sphere,mat(0xffffff,.19,0,map));
      m.rotation.set(-1.3,rand()*.7-.35,PI/2);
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
    cylinder(mat(0x55799e),0,0,0,.006,.006,.009,14,stick);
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
        b.vx-=impulse*x;b.vz-=impulse*z;
      }
    }
    function physics(dt){
      for(const b of balls){
        if(b.sunk)continue;
        b.x+=dt*b.vx;b.z+=dt*b.vz;roll(b,dt);
        if(pockets.some(p=>hypot(p.x-b.x,p.z-b.z)<p.r-.008)||abs(b.x)>W+.01||abs(b.z)>L+.01){
          b.sunk=true;b.mesh.visible=b.shadow.visible=false;
          if(b.n)count++;
          hud(score(),b.n?`${b.n} 號球入袋`:"母球入袋，停球後重新放置");
        }else cushion(b);
      }
      for(let i=0;i<balls.length;i++)if(!balls[i].sunk){
        for(let j=i+1;j<balls.length;j++)if(!balls[j].sunk)collide(balls[i],balls[j],2*R,.96,dt);
      }
      let moving=false;
      for(const b of balls)if(!b.sunk&&brake(b,dt*.65))moving=true;
      if(moving)return;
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
        if(strikeTime)return;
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
    const boards=mat(0xffffff,.21,0,maple),gutter=mat(0x393944,.33);
    const ink=mat(0x41271f),red=glow(0xf7664b);
    const deep=mat(0x122232),teal=mat(0x28495b),blue=glow(0x7de4e9);
    box(dark,0,-.34,-9,14,.16,30);
    box(dark,0,3.87,-9,14,.13,30);
    box(wood,0,1.72,-20.9,14,4.3,.25);
    box(dark,0,.28,-20.45,14,.81,.14);
    box(deep,0,1.62,-20.24,14,1.8,.13);
    box(amber,0,.77,-20.157,14,.028,.012);
    box(blue,0,2.49,-20.157,14,.021,.012);
    for(let i=-34;i<=34;i++)box(wood,i*.19,3.13,-20.4,.07,1.26,.21);
    // A continuous, matte graphic behind the numbered pinsetter hoods.
    const type=texture(2048,192,(c,w,h)=>{
      const fade=c.createLinearGradient(0,0,0,h);
      fade.addColorStop(0,"#192f38");fade.addColorStop(.7,"#365861");fade.addColorStop(1,"#1a343c");
      c.fillStyle=fade;c.fillRect(0,0,w,h);
      for(let n=0;n<3;n++){
        c.beginPath();c.moveTo(0,h);
        for(let x=0;x<=w;x+=2)c.lineTo(x,h*(.5+n*.145+.14*cos(x*.018+n*.1)+.09*sin(x*.043+n)));
        c.lineTo(w,h);c.fillStyle=["#2a474b","#213c41","#172b30"][n];c.fill();
      }
      c.font="500 62px system-ui";c.textAlign="center";c.textBaseline="middle";
      for(let i=0;i<9;i++){
        const x=(i+.5)*w/9;
        c.strokeStyle=i===4?"#f9c775":"#f5f0d899";
        c.lineWidth=2;c.beginPath();c.arc(x,99,46,0,tau);c.stroke();
        c.fillStyle=i===4?"#f9c775":"#f5f0d8";c.fillText(i+1,x,96);
        c.fillStyle="#0b161b";c.fillRect(i*w/9-4,0,8,h);
      }
    });
    mesh(new T.PlaneGeometry(spacing*9,1.29),new T.MeshBasicMaterial({map:type}),scene,0,1.66,-20.095);
    for(let i=-4;i<=4;i++){
      const x=i*spacing;
      mesh(laneGeometry,boards,scene,x,-.078,-8.4).name="court-floor";
      box(ink,x,.001,.39,2*width,.002,.036);
      for(const s of [-1,1]){
        box(gutter,x+s*(width+.09),-.122,-8.4,.19,.044,22.72);
        box(steel,x+s*(width+.119),-.073,-8.4,.095,.035,22.72);
        box(wood,x+s*(width+.196),-.058,-8.4,.051,.16,22.72);
        box(i===0?amber:steel,x+s*(width+.181),.024,-8.4,.012,.005,22.72);
      }
      box(teal,x,1.57,-20.16,1.39,1.43,.06);
      box(deep,x,.802,-19.89,spacing-.024,.27,.49);
      box(i===0?amber:white,x,.725,-19.625,.48,.048,.039);
      box(steel,x,.938,-19.84,spacing-.024,.054,.54);
      for(const s of [-1,1])box(deep,x+s*.686,.314,-19.87,.073,.7,.47);
      for(let j=0;j<6;j++){
        const z=1.65-3.93*j;
        box(deep,x,3.71,z,spacing-.04,.17,3.86);
        box(steel,x,3.58,z,.14,.094,2.86);
        box(white,x,3.522,z,.089,.029,2.8);
      }
    }
    for(const s of [-1,1]){
      box(deep,6.65*s,1.8,-9,.12,4,26);
      box(amber,6.58*s,1.25,-9,.033,.041,26);
      for(let i=0;i<38;i++)box(wood,6.56*s,2.4,2-i*.606,.065,2,.083);
    }
    const marks=[];
    for(let i=-3;i<=3;i++){
      const x=i*.128,z=-4.1+abs(i)*.185;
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
    const pinMap=texture(16,256,(c,w,h)=>{
      c.fillStyle="#fffdf2";c.fillRect(0,0,w,h);
      c.fillStyle="#c43328";for(const y of [91,112])c.fillRect(0,y,w,10);
    });
    const pinMat=mat(0xffffff,.23,0,pinMap);
    pinMat.name="court-solid";
    const pins=[],nearby=[];
    for(let i=0;i<4;i++)for(let j=0;j<=i;j++){
      const x=(j-i*.5)*.3048,z=-length-i*.264;
      const m=mesh(pinGeo,pinMat),s=shadow(x,z,.24,.2);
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
    const ballMap=texture(512,256,(c,w,h)=>{
      c.fillStyle="#183964";c.fillRect(0,0,w,h);
      for(let i=0;i<165;i++){
        c.strokeStyle=i%3?"#27bace66":"#493986a6";
        c.lineWidth=rand()*6;
        const y=rand()*h;c.beginPath();c.moveTo(0,y);
        c.bezierCurveTo(141,y+85*cos(y*.03),330,y-132,w,y);c.stroke();
      }
    });
    const ball={mesh:mesh(new T.SphereGeometry(R,40,28),mat(0xffffff,.16,.12,ballMap)),r:R,mass:6.8,
      shadow:shadow(0,0,.35,.27)};
    for(const [x,z] of [[-.023,-.015],[.023,-.015],[.005,.04]]){
      const socket=cylinder(dark,x,sqrt(R*R-x*x-z*z)-.001,z,.011,.012,.004,14,ball.mesh);
      socket.quaternion.setFromUnitVectors(new V(0,1,0),socket.position.clone().normalize());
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
      ball.mesh.quaternion.identity();ball.mesh.visible=ball.shadow.visible=true;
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
      running=true;group.visible=false;hud(score(),"投球中");
    }
    function knock(p){
      if(p.down||hypot(p.vx,p.vz)<.67)return;
      p.down=true;p.azimuth=Math.atan2(p.vx,p.vz);
      p.tipSpeed=5.8+min(7,hypot(p.vx,p.vz));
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
        if(abs(ball.x)>width&&ball.z> -length+.19){
          ball.gutter=true;
          ball.vx=0;ball.x=Math.sign(ball.x)*(width+.087);
        }
        roll(ball,dt);
        if(ball.z< -19.76)ball.mesh.visible=ball.shadow.visible=false;
      }
      for(const p of pins){
        if(!p.mesh.visible)continue;
        p.x+=p.vx*dt;p.z+=p.vz*dt;
        if(p.down){
          p.angle=min(PI*.5,p.angle+dt*p.tipSpeed);
          p.r=.06+.055*sin(p.angle);
        }
        if(abs(p.x)>.61||p.z< -19.76){p.down=true;p.mesh.visible=p.shadow.visible=false;continue;}
        if(ball.mesh.visible&&!ball.gutter)collide(ball,p,R+p.r,.49);
      }
      for(let i=0;i<pins.length;i++){
        const a=pins[i];if(!a.mesh.visible)continue;
        for(let j=i+1;j<pins.length;j++){
          const b=pins[j];
          if(b.mesh.visible)collide(a,b,a.r+b.r,.49);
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
        p.mesh.position.set(p.x,.155*cos(p.angle)+.06*tilt,p.z);
        p.mesh.rotation.set(p.angle,p.azimuth,0,"YXZ");
        p.shadow.position.set(p.x,.002,p.z);
        p.shadow.scale.y=.2+.21*tilt;p.shadow.rotation.z=-p.azimuth;
      }
      ball.mesh.position.set(ball.x,R-(ball.gutter?.083:0),ball.z);
      ball.shadow.position.set(ball.x-.009,.003,ball.z-.009);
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
