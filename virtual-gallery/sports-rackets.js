// Singles practice. X runs along the baseline. Y=0 is the playing surface
// (the floor, or the top of the table), and the player faces -Z.
export function racketGame(T,kind,scene,camera,canvas,hud,listen,impact=()=>{},invalidate=()=>{}){
  const {PI,sin,cos,abs,min,max,hypot,exp,atan2,tan}=Math;
  const {clamp}=T.MathUtils,table=kind==="table",shuttle=kind==="badminton";
  const W=table?.7625:shuttle?2.59:3.05,L=table?1.37:6.705;
  const net=table?.1525:shuttle?1.55:.91,R=table?.028:shuttle?.063:.087;
  const hand=table?.242:shuttle?1.54:.95,baseline=L*(table?1.04:shuttle?.83:.89);
  const floor=table?-.76:-.012,line=table?.02:.047,reach=W*(shuttle?.238:table?.244:.216);
  const unit=table?.286:1,V=T.Vector3;
  const mat=(color,roughness=.62,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map});
  const light=color=>new T.MeshBasicMaterial({color});
  function texture(w,h,paint){
    const c=document.createElement("canvas");c.width=w;c.height=h;paint(c.getContext("2d"),w,h);
    const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m;
  }
  function mesh(g,m,x,y,z,parent=scene){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
  }
  const blocks=new Map(),cube=new T.BoxGeometry();
  function box(m,x,y,z,w,h,d){
    if(!blocks.has(m))blocks.set(m,[]);
    blocks.get(m).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  function disk(m,x,y,z,a,b,h,parent=scene,n=24){
    return mesh(new T.CylinderGeometry(a,b,h,n),m,x,y,z,parent);
  }
  function shadow(size){
    const m=mesh(new T.PlaneGeometry(size,size),shadowMaterial,0,.004,0);
    m.rotation.x=-PI/2;return m;
  }
  const shade=texture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,"#000a");g.addColorStop(.38,"#0006");g.addColorStop(1,"#0000");
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const shadowMaterial=new T.MeshBasicMaterial({map:shade,transparent:true,opacity:.34,depthWrite:false});
  // Stitched vinyl panels, stretched over foam bolsters. Fine grain is
  // milled into the fabric rather than being repeated in screen space.
  let seed=375;
  const random=()=>(seed=Math.imul(seed,16807)>>>0)/4294967296;
  const bolster=texture(128,192,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,0);
    for(const [x,color] of [[0,"#5d6969"],[.031,"#fffafa"],[.17,"#e9e6e3"],[.94,"#d0d5d8"],[1,"#778185"]])g.addColorStop(x,color);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    const seam=c.createLinearGradient(0,0,0,h);
    for(const [x,a] of [[0,.52],[.05,.08],[.6,.03],[.9,.2],[1,.68]])seam.addColorStop(x,"rgba(8,16,18,"+a+")");
    c.fillStyle=seam;c.fillRect(0,0,w,h);
    c.fillStyle="#05203820";
    for(let i=0;i<15800;i++)c.fillRect(w*random(),h*random(),1,.8);
    c.strokeStyle="#fff8e3bb";c.setLineDash([2,2]);c.strokeRect(3,3,w-6,h-6);
  });
  const dark=mat(0x1e252a),navy=mat(0x213337),metal=mat(0x738284,.4,.33),white=mat(0xfffae1);
  const padding=mat(table?0x596261:shuttle?0x505f4d:0x495b57,.8,0,bolster);
  const hardware=mat(0x3a4749,.45,.3);
  const leather=mat(0x436163,.5,0,bolster);
  const ash=mat(0xbb9264);
  hardware.name=leather.name=ash.name="court-solid";
  const accent=mat(table?0xf15547:shuttle?0x9cbdb2:0xffc269),strip=light(0xffedc7),wood=mat(0xcda776,.75);
  const paper=light(0xffffff);paper.name="court-washi";
  const surface=texture(640,1024,(c,w,h)=>{
    const g=c.createRadialGradient(w*.46,h*.44,16,w*.5,h*.5,h*.59);
    g.addColorStop(0,"#ffffff");g.addColorStop(1,"#c3cbca");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    // Fine stippling, ball marks and the faint arcs left by shoes.
    // Keep play lines as separate geometry so their edges stay sharp.
    c.fillStyle="#152b3420";
    for(let i=0;i<53000;i++)c.fillRect(w*random(),h*random(),1,1);
    c.strokeStyle="#faf4dd1b";
    for(let i=0;i<(table?36:116);i++){
      const a=random()*2*PI;
      c.beginPath();c.arc(w*random(),h*random(),table?3:9+22*random(),a,a+.4+random());c.stroke();
    }
    if(!table)for(let i=1;i<4;i++){
      c.fillStyle="#1027142c";c.fillRect(w/4*i,0,1,h);
      c.fillStyle="#fffaed2c";c.fillRect(w/4*i+1,0,1,h);
    }
  });
  const base=mat(table?0x39495e:shuttle?0x396657:0x356d65,.68,0,surface),lines=mat(0xfffaed),wall=mat(0x8e8878);
  scene.background=new T.Color(0x222e3a);
  const sun=new T.DirectionalLight(0xfff4e1,2.15);sun.position.set(-4,9,3);
  scene.add(sun,new T.HemisphereLight(0xe1f5ff,0xc7af9e,1.55));

  // Laminated floor, acoustic slats, roof trusses and a painted relief
  // behind the far end. The table sits in a tighter, padded enclosure.
  const grain=texture(768,768,(c,w,h)=>{
    // End joints wrap across the tile. A quiet satin varnish reveals
    // plank-by-plank colour changes without the old horizontal bands.
    c.fillStyle=table?"#634934":"#715741";c.fillRect(0,0,w,h);
    for(let i=0;i<24;i++){
      const x=i*32,offset=Math.floor(h*random());
      let start=0;
      for(let j=0;j<3;j++){
        const length=j===2?h-start:Math.floor(198+112*random()),v=Math.floor(30*random());
        const tint=table?[136+v*.68,97+v*.62,63+v*.56]:
          [175+v*.85,134+v*.77+(shuttle?5:-3),93+v*.76];
        const data=Array.from({length:26},()=>[random()**2,.55+random()*1.7,random()*length,random()*133]);
        for(const y of [start-offset,start-offset+h]){
          c.fillStyle="rgb("+tint.join(",")+")";c.fillRect(x+.45,y+.65,31.55,length-.45);
          c.fillStyle="#ffeac937";c.fillRect(x+.55,y+.55,.6,length-.7);
          for(const [f,u,dy,l] of data){
            c.fillStyle=f>.34?"#361b1212":"#fff7ca16";
            c.fillRect(x+.55+f*30,y+dy,u*.65,min(l,length-dy));
          }
        }
        start+=length;
      }
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(table?2:8,table?2:6);
  wood.map=texture(128,512,(c,w,h)=>{
    c.fillStyle="#efd6c6";c.fillRect(0,0,w,h);
    for(let k=0;k<1150;k++){
      c.fillStyle=k%2?"#ffffff50":"#51341322";c.fillRect(w*random(),(h+180)*random()-180,.8,180*random());
    }
  });
  const boards=mat(0xffffff,table?.44:.32,0,grain),span=8*unit,depth=table?3.42:L+3.9*unit,top=9.3*unit;
  mesh(new T.BoxGeometry(span*2.6,.132,depth*2.2),boards,0,floor-.066,0).name="court-floor";
  // Leave the centre opaque for ball tracking. The table room has
  // corner lights and a longer runout behind the end line.
  box(wall,0,top*.5,-depth,table?2.7:2*span,top-2*floor,.14*unit);
  box(dark,0,top,0,2*span,.14*unit,2*depth);
  const mural=texture(1024,320,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,"#c5b89c");g.addColorStop(.5,"#f7ecd5");g.addColorStop(1,"#c2bbac");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle="#b65d42";c.beginPath();c.arc(w*.73,h*.46,h*.104,0,2*PI);c.fill();
    // A separate sequence keeps the wash and paper independent of play.
    let ink=3151;
    const speck=()=>(ink=Math.imul(ink,48271)>>>0)/4294967296;
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(0,h);
      let crest=0;
      for(let x=0;x<=w;x++){
        crest=.91*crest+5*(speck()-.5);
        const y=h*(.39+.14*i+.12*cos(.013*x+1.35*i)+.06*sin(.024*x+i)+.02*sin(x*.087+2*i))+crest;
        c.lineTo(x,y);
      }
      const wash=c.createLinearGradient(0,h*(.28+.14*i),0,h*(.67+.14*i));
      wash.addColorStop(0,["#aaa891","#81877a","#58675e","#23372e"][i]);
      wash.addColorStop(1,i===3?"#40524a":"#ddd6bf");
      c.lineTo(w,h);c.fillStyle=wash;c.fill();
    }
    for(let i=0;i<27000;i++){
      c.fillStyle=i%2?"#fbf7dd25":"#452e1516";c.fillRect(speck()*w,speck()*h,2,1);
    }
  });
  mesh(new T.PlaneGeometry(table?2.61:12,3.75*unit),mat(0xfffbf5,.75,0,mural),0,3.44*unit,-depth+.085*unit);
  // The glass and frames occupy actual openings. Project the garden
  // beyond the mullions so the reflected view also has parallax.
  const garden=new T.TextureLoader().load(new URL("./materials/study-garden-preview.webp",import.meta.url).href,invalidate);
  garden.colorSpace=T.SRGBColorSpace;
  const trees=new T.MeshBasicMaterial({map:garden});
  trees.name="court-garden";
  const veil=mat(0xb6d0d1,.38);
  veil.transparent=true;veil.opacity=.16;veil.depthWrite=false;
  const sill=table?.02:1.88,lintel=5.27*unit,bay=16*unit;
  if(table){
    mesh(new T.PlaneGeometry(10,3.8),trees,0,.51,-depth-2);
    for(const sign of [-1,1]){
      const x=sign*(1.35+span)/2;
      box(navy,x,(top+lintel)/2,-depth,span-1.35,top-lintel,.14*unit);
      box(navy,x,(floor-.144)/2,-depth,span-1.35,-.144-floor,.14*unit);
      mesh(new T.PlaneGeometry(span-1.35,lintel+.144),veil,x,(lintel-.144)/2,-depth+.025);
      box(wood,x,-.144,-depth+.04,span-1.34,.03,.122);
      for(const dx of [1.337,1.82,2.243]){
        box(dark,dx*sign,.65,-depth+.049,.051,1.65,.097);
        box(wood,dx*sign,.65,-depth+.103,.035,1.65,.025);
      }
      const center=sign*(1.35+span)*.5;
      box(paper,center,.078,-depth+.061,span-1.35,.41,.009);
      for(const dx of [1.58,2.025])box(wood,dx*sign,.078,-depth+.079,.011,.41,.015);
      for(const y of [.01,.14,.27])box(wood,center,y,-depth+.079,span-1.35,.012,.015);
    }
  }
  for(const side of [-1,1]){
    const sideX=side*span;
    box(navy,sideX,(sill+floor)/2,0,.15*unit,sill-floor,2*depth);
    box(navy,sideX,(top+lintel)/2,0,.15*unit,top-lintel,2*depth);
    for(const s of [-1,1]){
      const gap=depth-bay/2+s*unit;
      box(navy,sideX,(sill+lintel)/2,s*(depth-gap*.5),.15*unit,lintel-sill,gap);
    }
    const glass=mesh(new T.PlaneGeometry(bay,lintel-sill),veil,side*7.905*unit,(sill+lintel)/2,-unit);
    const view=mesh(new T.PlaneGeometry(30*unit,11.2*unit),trees,side*10.4*unit,2.73*unit,-unit);
    glass.rotation.y=view.rotation.y=-side*PI/2;
    // Deep fluted sills, cross bars and a bank of narrow oak fins.
    for(const y of [sill,lintel]){
      box(wood,side*7.85*unit,y,-unit,.37*unit,.093*unit,bay+.3*unit);
      box(dark,side*7.77*unit,y-.066*unit,-unit,.19*unit,.039*unit,bay);
    }
    box(dark,side*7.88*unit,4.55*unit,-unit,.11*unit,.055*unit,bay);
    // Slide a translucent screen up from the sill, below the clear glass.
    box(paper,side*7.82*unit,sill+.47*unit,-unit,.025*unit,.94*unit,bay);
    for(const y of [.31,.62,.94])box(wood,side*7.79*unit,sill+y*unit,-unit,.032*unit,.032*unit,bay);
    for(let i=0;i<=10;i++){
      const z=(-9+1.6*i)*unit;
      if(i<10)for(let k=1;k<4;k++)box(wood,side*7.79*unit,sill+.47*unit,z+.4*k*unit,.035*unit,.94*unit,.029*unit);
      box(dark,side*7.866*unit,(sill+lintel)/2,z,.2*unit,lintel-sill,.083*unit);
      box(wood,side*7.728*unit,(sill+lintel)/2,z,.166*unit,lintel-sill,.054*unit);
    }
    const baseHeight=(table?-.112:1.42)-floor;
    for(let i=0;i<19;i++){
      const dz=depth*2/19;
      box(padding,side*(span-.172*unit),floor+baseHeight/2,-depth+dz*(i+.5),.163*unit,baseHeight,dz-.011*unit);
    }
    box(dark,side*(span-.25*unit),floor+.043*unit,0,.09*unit,.086*unit,2*depth);
    box(wood,side*(span-.15*unit),table?-.092:1.462,0,.211*unit,.086*unit,2*depth);
    for(let i=0;i<64;i++){
      const z=depth*((i+.5)/32-1);
      const low=z< -9*unit||z>7*unit?1.55*unit:5.33*unit;
      box(wood,side*(span-.12*unit),(7.6*unit+low)/2,z,.15*unit,7.6*unit-low,.142*unit);
    }
    if(!table)for(let i=0;i<11;i++)box(wood,side*(6.1+.17*i),3.7,-depth+.1,.11,5.8,.13);
    box(strip,side*(span-.196*unit),table?-.071:1.526,0,.04*unit,.022*unit,2*depth);
    for(let i=0;i<7;i++){
      const z=(i-3)*2.86*unit;
      if(side===1)box(dark,0,top-.32*unit,z,2*span,.44*unit,.21*unit);
      box(strip,side*3.62*unit,top-.59*unit,z,4.23*unit,.08*unit,.17*unit);
    }
  }
  for(let i=-7;i<=7;i++){
    const h=table&&abs(i)>4?-.16:1.44*unit;
    box(padding,i*1.038*unit,(floor+h)/2,-depth+.21*unit,1.015*unit,h-floor,.23*unit);
  }
  box(strip,0,1.455*unit,-depth+.33*unit,table?2.66:15.56,.029*unit,.04*unit);

  box(dark,0,floor+.043*unit,-depth+.306*unit,2*span,.086*unit,.09*unit);
  // Leave the marked run-off clear. Place the seats, drinks and towels
  // against the side wall beyond the sidelines, including in doubles play.
  const cloth=mat(0xe4d7bc,.88,0,bolster);
  ash.map=wood.map;
  const flask=mat(0x578782,.36,.51),bag=mat(0x28323f,.69,0,bolster);
  bag.name=flask.name=cloth.name="court-solid";
  for(const side of [-1,1]){
    const x=side*(span-(table?.41:.86)),z=table?-1.19:-4.6;
    const length=table?1.19:3.18,d=table?.34:.46;
    for(const sign of [-1,1]){
      box(hardware,x,floor+.201,z+sign*length*.366,d*.84,.405,.06);
      box(hardware,x,floor+.014,z+sign*length*.366,d*.98,.028,.107);
      box(ash,x+sign*d*.335,floor+.429,z,.314*d,.043,length);
      for(const end of [-1,1])box(metal,x+sign*d*.335,floor+.451,z+end*length*.366,.012,.002,.012);
    }
    box(hardware,x,floor+.31,z,.06,.086,length*.79);
    box(ash,x,floor+.429,z,.314*d,.043,length);
    for(const sign of [-1,1])box(hardware,x+sign*d*.36,floor+.387,z,.034,.042,length*.91);
    if(side===-1){
      box(cloth,x,floor+.47,z-.19,d+.035,.028,.255);
      box(cloth,x-side*(d*.5+.009),floor+.393,z-.19,.023,.173,.255);
    }
    // Insulated bottle with a tapered shoulder, cap seal and grip.
    const bottleZ=z-side*(table?.27:.39);
    const bottle=new T.LatheGeometry([[0,0],[.034,0],[.039,.006],[.039,.172],[.036,.182],[.024,.199],
      [.024,.208],[.028,.209],[.028,.228],[0,.228]].map(v=>new T.Vector2(...v)),18);
    mesh(bottle,side>0?flask:metal,x,floor+.451,bottleZ);
    disk(dark,x,floor+.657,bottleZ,.028,.028,.012);
    disk(accent,x,floor+.478,bottleZ,.0396,.0396,.006);
    const print=shadow(.183);print.position.set(x,floor+.453,bottleZ);
    if(side===1){
      // Fabric racket bag with a gusset, zipper and folded shoulder strap.
      const packZ=z+(table?.188:.54);
      box(bag,x,floor+.549,packZ,.239,.195,.592);
      box(leather,x-.108,floor+.54,packZ,.051,.122,.484);
      box(accent,x-.134,floor+.605,packZ,.012,.006,.461);
      box(dark,x,floor+.649,packZ,.009,.006,.589);
      for(const k of [-1,1]){
        box(dark,x-.137,floor+.555,packZ+.152*k,.009,.166,.024);
        box(dark,x-.058,floor+.652,packZ+.152*k,.158,.011,.024);
        box(metal,x-.143,floor+.535,packZ+.152*k,.007,.026,.03);
      }
    }
    const contact=shadow(1);
    contact.position.set(x,floor+.003,z);contact.scale.set(1.5*d,length*1.23,1);
  }
  if(!table){
    // Courtside umpire stand with two ladder rails, individual
    // rungs, armrests and a removable padded seat.
    const x=-4.56,z=0;
    for(const s of [-1,1]){
      for(const end of [-1,1]){
        box(hardware,x+s*.32,floor+.765,end*.33,.052,1.53,.052);
        box(dark,x+s*.32,floor+.047,end*.33,.076,.094,.076);
      }
      box(hardware,x+s*.32,floor+.174,z,.048,.048,.65);
      box(accent,x+s*.32,floor+1.19,z+.33,.054,.081,.054);
      box(hardware,x+s*.32,floor+1.48,z,.06,.085,.71);
      box(hardware,x-.22,floor+1.76,s*.262,.042,.56,.042);
      box(hardware,x,floor+1.805,s*.262,.47,.039,.039);
      box(hardware,x+.21,floor+1.668,s*.262,.038,.26,.038);
    }
    for(let i=1;i<=5;i++)box(ash,x,floor+.254*i,z+.33,.58,.042,.107);
    box(leather,x,floor+1.58,z,.541,.113,.55);
    box(leather,x-.243,floor+1.859,z,.082,.488,.56);
    const contact=shadow(1.35);contact.position.set(x,floor+.003,0);
  }
  const floorShade=shadow(1);
  floorShade.position.y=floor+.001;floorShade.scale.set(3.26*W,2.74*L,1);
  if(table){
    box(base,0,-.042,0,2*W,.078,2*L);
    box(mat(0x356786,.57,0,surface),0,-.008,0,2*W,.015,2*L);
    for(const s of [-1,1]){
      box(white,0,-.025,L*s,2*W,.012,.003);
      box(dark,0,-.066,L*s,2*W,.032,.006);
      for(const edge of [-1,1]){
        box(metal,edge*.746,-.044,L*s,.027,.065,.009);
        box(accent,edge*.708,-.065,L*s,.05,.019,.008);
      }
      box(metal,s*.59,-.51,0,.034,.034,2.15);
      for(const e of [-1,1]){
        box(hardware,s*.59,-.405,e*1.07,.049,.71,.048);
        disk(dark,s*.59,-.744,e*1.07,.046,.046,.032);
        box(hardware,s*.74,-.074,e*.315,.022,.067,.432);
        box(accent,s*.59,-.64,e*1.07,.051,.035,.05);
      }
    }
    box(lines,0,.0005,0,.005,.001,2*L);
  }else{
    box(base,0,-.008,0,W*2+.97,.015,L*2+1.52);
    const zone=shuttle?1.98:2.135;
    if(!shuttle)box(mat(0x2c5375,.65,0,surface),0,0,0,2*W,.001,2*zone);
    for(const s of [-1,1]){
      box(lines,0,.002,s*zone,W*2,.002,line);
      box(lines,0,.002,s*(zone+L)*.5,line,.002,L-zone);
      if(shuttle){
        box(lines,s*(W+.46-line/2),.002,0,line,.002,2*L);
        box(lines,0,.002,s*(L-.76),2*W+.92,.002,line);
      }
    }
  }
  const post=W+(shuttle?.46:table?.1525:.22);
  for(const s of [-1,1]){
    box(lines,s*(W-line/2),.002,0,line,.002,2*L);
    box(lines,0,.002,s*(L-line/2),2*W+(shuttle?.92:0),.002,line);
    disk(dark,s*post,net*.5,0,.026*unit,.044*unit,net*1.055);
    disk(accent,s*post,net*1.035,0,.03*unit,.03*unit,.057*unit);
    if(table)box(metal,s*(post+W)*.5,-.012,0,post-W+.096*unit,.062*unit,.12*unit);
  }
  if(table)for(const side of [-1,1]){
    const end=W*side;
    // C-clamps close around the edge of the table. The previous plate
    // sat visibly in mid-air, with no fixture underneath.
    box(hardware,end,-.05,0,.014,.1,.062);
    box(hardware,end-.016*side,-.098,0,.06,.016,.062);
    disk(metal,end-.031*side,-.112,0,.009,.009,.062);
    disk(dark,end-.031*side,-.142,0,.022,.022,.012);
    disk(metal,post*side,.016,0,.014,.014,.039);
    box(white,side*(post-.012),net*.5,0,.01,net,.003);
  }
  const netBottom=shuttle?.78:.014*unit;
  if(!table){
    for(const side of [-1,1]){
      const x=side*post;
      box(hardware,x+side*.168,.053,0,.435,.104,.286);
      for(const sign of [-1,1])box(metal,x+side*.31,.11,sign*.09,.023,.034,.026);
      box(white,x-side*.027,(net+netBottom)/2,0,.033,net-netBottom,.009);
      disk(metal,x,.46*net,0,.071,.071,.035);
      box(dark,x+side*.168,.118,0,.388,.029,.247);
      box(metal,x+side*.168,.153,0,.104,.046,.097);
      disk(hardware,x,net*.214,0,.067,.072,.446*net);
      const foot=shadow(.79);foot.position.set(x+side*.154,.005,0);
    }
  }
  const grid=texture(64,64,c=>{
    c.fillStyle="#091423";c.fillRect(0,0,64,5);c.fillRect(0,0,5,64);
    c.fillStyle="#5a6361";c.fillRect(0,0,64,1);c.fillRect(0,0,1,64);
  });
  grid.wrapS=grid.wrapT=T.RepeatWrapping;
  const cells=table?118:shuttle?182:123;
  grid.repeat.set(cells,cells*(net-netBottom)/(2*post));
  const netMat=new T.MeshBasicMaterial({map:grid,transparent:true,opacity:.79,side:T.DoubleSide,depthWrite:false});
  // The centre is the collision height used below. Raise the bindings at
  // the posts, keeping the net clear of the table and the floor.
  const sag=table?.002:shuttle?.022:.042;
  function lace(g,bottom){
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+sag*(p.getX(i)/post)**2*(bottom?Number(p.getY(i)>0):1));
    g.computeVertexNormals();
    return g;
  }
  mesh(lace(new T.PlaneGeometry(2*post,net-netBottom,32),true),netMat,0,(net+netBottom)*.5,0);
  const tape=mat(0xfff7e2);
  tape.name="court-solid";
  mesh(lace(new T.BoxGeometry(2*post,.038*unit,.022*unit,32),false),tape,0,net,0);
  box(dark,0,netBottom,0,2*post,.013*unit,.011*unit);
  for(const [m,matrices] of blocks){
    const instances=new T.InstancedMesh(cube,m,matrices.length);
    matrices.forEach((q,i)=>instances.setMatrixAt(i,q));scene.add(instances);
  }

  // The blade profile, dipped edge and grip are independent layers.
  // Coordinates are in head radii so the compact touch view can enlarge
  // the entire tool without detaching its handle or changing player reach.
  function bladeProfile(){
    const shape=new T.Shape();
    shape.moveTo(0,1.12);
    if(table){
      shape.bezierCurveTo(.68,1.12,1.01,.64,1.01,.058);
      shape.bezierCurveTo(1.01,-.69,.49,-.74,.18,-1.11);
      shape.lineTo(-.18,-1.11);
      shape.bezierCurveTo(-.49,-.74,-1.01,-.69,-1.01,.058);
      shape.bezierCurveTo(-1.01,.64,-.68,1.12,0,1.12);
    }else{
      shape.lineTo(.65,1.12);shape.quadraticCurveTo(.96,1.12,.97,.76);
      shape.lineTo(.95,-.58);shape.quadraticCurveTo(.95,-.84,.63,-.99);
      shape.lineTo(.18,-1.26);shape.lineTo(-.18,-1.26);
      shape.lineTo(-.63,-.99);shape.quadraticCurveTo(-.95,-.84,-.95,-.58);
      shape.lineTo(-.97,.76);shape.quadraticCurveTo(-.96,1.12,-.65,1.12);
      shape.closePath();
    }
    return shape;
  }
  const rimMaterial=mat(0x131b24,.43);
  rimMaterial.name="court-solid";
  function paddle(own){
    const group=new T.Group(),face=mat(own?0xdf493d:0x276bb7,.42);
    const radius=table?.095:shuttle?.206:.227;
    const grip=radius*(shuttle?2.62:2.04);
    if(table){
      // Turned flared handle with a contrasting strip in the laminate.
      const handle=new T.LatheGeometry([[0,-2.38],[.18,-2.38],[.21,-2.35],[.181,-2.18],
        [.145,-1.46],[.175,-1.17],[.246,-.94],[.216,-.88],[0,-.88]]
        .map(([x,y])=>new T.Vector2(x*radius,y*radius)),20);
      const gripBody=mesh(handle,ash,0,0,0,group);
      gripBody.scale.z=.67;
      for(const sign of [-1,1]){
        mesh(new T.BoxGeometry(.066*radius,1.36*radius,.029*radius),dark,
          0,-1.65*radius,sign*.11*radius,group);
        mesh(new T.BoxGeometry(.036*radius,1.31*radius,.015*radius),accent,
          0,-1.65*radius,sign*.126*radius,group);
      }
    }else{
      const wrap=texture(64,256,c=>{
        c.fillStyle="#232731";c.fillRect(0,0,64,256);
        for(let j=-1;j<8;j++){
          c.fillStyle="#0e1317";c.setTransform(1,.5,0,1,0,j*32);c.fillRect(0,0,64,5);
          c.fillStyle="#868181";c.fillRect(0,4,64,2);
        }
      });
      const gripMat=mat(0xffffff,.63,0,wrap);
      disk(gripMat,0,-grip*.91,0,.152*radius,.174*radius,.56*grip,group,12);
      for(const y of [-1.19,-.633])disk(accent,0,y*grip,0,.185*radius,.185*radius,.059*grip,group);
    }
    if(shuttle){
      const strings=texture(256,256,c=>{
        c.fillStyle="#fff8ea";
        for(let i=0;i<256;i+=14){c.fillRect(i,0,2,256);c.fillRect(0,i,256,2);}
      });
      const strands=new T.MeshBasicMaterial({map:strings,transparent:true,side:T.DoubleSide,depthWrite:false});
      const head=mesh(new T.CircleGeometry(radius,40),strands,0,0,0,group);
      head.scale.y=1.29;
      disk(metal,0,-1.56*radius,0,.045*radius,.056*radius,.72*radius,group);
      const rim=mesh(new T.TorusGeometry(radius,.065*radius,8,44),face,0,0,0,group);
      rim.scale.y=1.29;
      for(const sign of [-1,1]){
        const guard=mesh(new T.TorusGeometry(radius,.071*radius,8,7,.49),dark,0,0,0,group);
        guard.geometry.rotateZ(sign===1?PI-.245:-.245);guard.scale.y=1.29;
      }
    }else{
      const shape=bladeProfile();
      const edge=new T.ExtrudeGeometry(shape,{depth:.116,bevelSegments:2,bevelSize:.031,bevelThickness:.021});
      mesh(edge,rimMaterial,0,0,-.058*radius,group).scale.setScalar(radius);
      const cover=new T.ShapeGeometry(shape);
      const uv=cover.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)*.48,.53+uv.getY(i)*.411);
      face.color.setHex(0xffffff);
      face.map=texture(256,288,(c,w,h)=>{
        const g=c.createLinearGradient(0,0,56,h);
        g.addColorStop(0,own?"#f55541":"#4c9be5");g.addColorStop(1,own?"#a91622":"#13478c");
        c.fillStyle=g;c.fillRect(0,0,w,h);
        if(table){
          c.fillStyle="#250b062b";
          for(let y=2;y<h;y+=4)for(let x=1;x<w;x+=4)c.fillRect(x,y,2,2);
          c.fillStyle="#3b212785";c.fillRect(64,208,128,2);
          for(let i=0;i<3;i++)c.fillRect(107+16*i,214,12,6);
        }else{
          c.fillStyle="#14202c";
          c.beginPath();c.moveTo(0,0);c.lineTo(85,0);c.lineTo(0,143);c.fill();
          c.beginPath();c.moveTo(w,h);c.lineTo(w,70);c.lineTo(66,h);c.fill();
          c.lineWidth=8;c.strokeStyle="#f5cd85";c.beginPath();c.moveTo(74,h);c.lineTo(w,67);c.stroke();
          c.fillStyle="#080f2022";
          for(let i=0;i<w;i+=6)for(let j=0;j<h;j+=6)c.fillRect(i+(j%12)*.5,j,3,6);
        }
      });
      for(const sign of [-1,1]){
        const sheet=mesh(cover,face,0,0,sign*.081*radius,group);
        sheet.scale.setScalar(radius);
        if(sign===-1)sheet.rotation.y=PI;
      }
    }
    scene.add(group);
    group.name=own?"player-racket":"opponent-racket";
    return {group,shadow:shadow(radius*2.91),x:0,want:0,velocity:0,swing:0,stretch:0,side:own?1:-1};
  }
  const player=paddle(true),cpu=paddle(false),ball=new T.Group();
  ball.name="rally-ball";scene.add(ball);
  const ballShade=shadow(R*4.9);
  // Keep the cue in the plane of the strings so it always lines up with
  // the player's input, including the paddle hanging over the table edge.
  const strikeZ=baseline+R*1.13,marker=new T.Group();
  marker.name="return-target";marker.visible=false;
  scene.add(marker);
  const ring=light(0xffdb72);
  mesh(new T.RingGeometry(reach*.82,reach,56),ring,0,0,0,marker);
  mesh(new T.RingGeometry(reach*.78,reach*1.05,56),light(0x1c3030),0,0,-.003*unit,marker);
  const pulse=mesh(new T.RingGeometry(reach*1.03,reach*1.092,56),ring,0,0,0,marker);
  const cue=mesh(new T.CircleGeometry(.044*W,24),ring,0,0,0,marker);
  marker.position.set(0,hand,strikeZ-.07*unit);
  marker.scale.setScalar(table?.78:.68);
  if(shuttle){
    mesh(new T.SphereGeometry(.064,20,14),white,0,.107,0,ball);
    disk(dark,0,.064,0,.061,.061,.027,ball);
    // Overlapping curved feather vanes on a single indexed mesh. A
    // raised centre spine and a narrow binding keep the skirt open.
    const plumage=new T.BufferGeometry(),vertices=[],index=[];
    for(let i=0;i<16;i++){
      const start=vertices.length/3;
      for(let j=0;j<=7;j++){
        const f=j/7,a=i*PI/8+f*.19,r=.048+.088*f;
        const width=.005+.03*sin(PI*(.07+f*.79))**2;
        for(let k=-1;k<=1;k++){
          const d=r+(1-abs(k))*.004;
          vertices.push(cos(a)*d-sin(a)*width*k,.064-f*.206+abs(k)*.009,sin(a)*d+cos(a)*width*k);
        }
        if(j)for(let k=0;k<2;k++){
          const q=start+3*j+k;
          index.push(q-3,q-2,q,q,q-2,q+1);
        }
      }
    }
    plumage.setAttribute("position",new T.Float32BufferAttribute(vertices,3));plumage.setIndex(index);
    plumage.computeVertexNormals();
    const feather=mat(0xfffcf3,.72);feather.side=T.DoubleSide;feather.name="court-solid";
    mesh(plumage,feather,0,0,0,ball);
    for(const f of [.24,.39]){
      mesh(new T.TorusGeometry(.052+.088*f,.004,6,24),white,0,.064-.206*f,0,ball).rotation.x=PI/2;
    }
  }else{
    const cover=texture(512,256,(c,w,h)=>{
      c.fillStyle=table?"#ffa43c":"#e4ff24";c.fillRect(0,0,w,h);
      if(table){
        // Offset a small stamped ring so the rotation is visible.
        c.strokeStyle="#643b24";c.lineWidth=3;c.beginPath();c.arc(w*.257,h*.31,18,0,2*PI);c.stroke();
        c.fillStyle="#65341d";
        for(let i=0;i<3;i++)c.fillRect(w*.257+6*i-7,h*.31-4,3,9);
      }else{
        // Cut the twenty-eight ports through the shell. The cavity
        // remains visible at grazing angles without floating black discs.
        for(const band of [-2,-1,1,2]){
          const count=abs(band)===1?10:4,y=band===1?.408:band===-1?.592:band===2?.182:.818;
          for(let i=-1;i<=count;i++){
            c.beginPath();
            c.ellipse((i+(band>0?.25:.75))*w/count,y*h,11/sin(PI*y),11,0,0,PI*2);
            c.lineWidth=4;c.strokeStyle="#8a9323";c.stroke();
            c.globalCompositeOperation="destination-out";c.fill();c.globalCompositeOperation="source-over";
          }
        }
      }
    });
    const shell=mat(0xffffff,.42,0,cover);
    if(!table){
      shell.alphaTest=.43;
      const lining=mat(0x4c561e,.86);lining.side=T.BackSide;
      mesh(new T.SphereGeometry(R*.92,24,14),lining,0,0,0,ball);
    }
    mesh(new T.SphereGeometry(R,40,26),shell,0,0,0,ball);
  }

  // Keep a short tapered trace behind the ball. It stays in court space
  // so that the table, strings and net can occlude it normally.
  const traceGeo=new T.BufferGeometry(),tracePositions=new T.BufferAttribute(new Float32Array(30),3);
  const traceColors=[],traceIndices=[],trail=Array.from({length:5},()=>new V());
  const cross=new V(),lineOfSight=new V();
  for(let i=0;i<trail.length;i++){
    const alpha=.46*(1-i/4)**1.6;
    for(let j=0;j<2;j++)traceColors.push(1,table?.52:.96,shuttle?.91:.23,alpha);
    if(i){const k=i*2;traceIndices.push(k-2,k-1,k,k,k-1,k+1);}
  }
  traceGeo.setAttribute("position",tracePositions);
  traceGeo.setAttribute("color",new T.Float32BufferAttribute(traceColors,4));
  traceGeo.setIndex(traceIndices);
  const trace=mesh(traceGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
    depthWrite:false}),0,0,0);
  trace.frustumCulled=false;trace.material.forceSinglePass=true;
  function traceBall(dt){
    trace.visible=Boolean(shot);
    if(!shot)return;
    trail[0].copy(ball.position);
    lineOfSight.subVectors(camera.position,ball.position);
    for(let i=1;i<trail.length;i++){
      const point=trail[i],prev=trail[i-1];
      point.lerp(prev,dt/(.025+dt));
      cross.subVectors(point,prev).cross(lineOfSight).setLength(R*(1-i/5));
      if(i===1){
        tracePositions.setXYZ(0,prev.x+cross.x,prev.y+cross.y,prev.z+cross.z);
        tracePositions.setXYZ(1,prev.x-cross.x,prev.y-cross.y,prev.z-cross.z);
      }
      tracePositions.setXYZ(i*2,point.x+cross.x,point.y+cross.y,point.z+cross.z);
      tracePositions.setXYZ(i*2+1,point.x-cross.x,point.y-cross.y,point.z-cross.z);
    }
    tracePositions.needsUpdate=true;
  }
  const axisY=new V(0,1,0);
  let width=0,height=0,extent=.7;
  function frameCourt(){
    if(width===canvas.clientWidth&&height===canvas.clientHeight)return;
    width=canvas.clientWidth;height=canvas.clientHeight;
    const aspect=max(.18,width/max(1,height)),portrait=clamp((1.13-aspect)*1.5,0,1);
    // In portrait, look down the length of the court from higher up. Fit
    // both ends of play, including a high clear, the grip and the target.
    const y=W*((shuttle?2.31:1.92)+portrait*1.24),eye=L+W*(1.51+portrait*1.24);
    const bottom=max(atan2(y,eye-L-.06*unit),
      atan2(y-hand+.71*unit,eye-strikeZ-.19*unit));
    const top=min(atan2(y-hand-.58*unit,eye+baseline),
      atan2(y-(shuttle?4.43:table?.43:2.33),eye-.33*baseline));
    const pitch=(bottom+top)/2;
    const margin=clamp(1-143/max(1,height),.5,.86);
    const vertical=tan(bottom-pitch)/margin;
    const depth=(eye-strikeZ)*cos(pitch)+(y-hand)*sin(pitch);
    const horizontal=(W+reach*1.06)/(aspect*depth);
    camera.aspect=aspect;
    camera.fov=360/PI*Math.atan(max(vertical,horizontal));
    camera.position.set(0,y,eye);
    camera.lookAt(0,y-sin(pitch),eye-cos(pitch));
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    marker.quaternion.copy(camera.quaternion);
    const compact=1-T.MathUtils.smoothstep(min(width,height),325,660);
    ball.scale.setScalar(1+compact*(shuttle?.28:.45));
    player.group.scale.setScalar(1+compact*.14);
    cpu.group.scale.copy(player.group.scale);
    extent=abs(new V(W,hand,strikeZ).project(camera).x);
  }

  const touch=matchMedia("(pointer: coarse)").matches;
  const ready=touch?"點一下發球，左右滑動接球，先得 5 分":"點擊或空白鍵發球，滑鼠或 ← → 移動，先得 5 分";
  const points=[0,0],keys=new Set(),direction=new V();
  const score=()=>`你 ${points[0]}　對手 ${points[1]}　·　${rally} 拍`;
  let rally=0,shot=null,cooldown=0,finished=false,preparing=0,queued=false;
  const say=(text,done=false)=>hud(score(),text,done);
  const duration=shuttle?1.54:table?1.19:1.39;
  const swingTime=.32;
  const gap=(p,goal)=>abs(goal-p.x);
  function launch(hitter){
    const serve=!shot,from=serve?hitter.x:shot.to;
    const offset=(from-hitter.x)/reach,own=hitter===player;
    const power=own&&Boolean(shot?.power);
    let to;
    if(own){
      // Move the racket across the ball, or use one side of the strings
      // to find an angle. Timing a press near impact adds pace and width.
      const aim=(serve?-.64:-.83)*from/W+.58*offset+.106*hitter.velocity/W;
      to=W*clamp(power?aim*1.22+(aim<0?-.23:.23):aim,-.92,.92);
      cpu.want=cpu.x;
    }else{
      // Start with an easy retrieval. Later returns vary between a
      // change of direction and a second shot to the same corner.
      const last=player.x<0?-1:1;
      const side=rally<3?(Math.random()<.5?-1:1):last*(Math.random()<.7?-1:1);
      to=side*W*(.34+Math.random()*.19+min(.29,rally*.036));
    }
    hitter.stretch=from-hitter.x;
    hitter.swing=1;
    for(const point of trail)point.set(from,hand,hitter.side*baseline);
    const pace=1-min(.22,.024*rally);
    // The opponent has to physically reach the contact point. Fatigue and
    // reaction time create openings without random misses on easy shots.
    const delay=.17+.082*Math.random()+min(.13,.011*rally)+(power?.081:0);
    const speed=max(.45,1.41-.10*rally)*1.23/duration;
    shot={sign:-hitter.side,from,to,serve,power:false,time:0,delay,speed,
      duration:duration*pace*(power?.78:1),
      loft:shuttle?(power?1.58:serve?2.27:2.61):table?(power?.136:.171):(power?.88:1.04)};
    // The racket meets the ball at the beginning of the flight. Scale
    // impact by return speed rather than the number of frames rendered.
    impact("racket",from,hand,hitter.side*baseline,clamp((serve?.54:.69)*duration/shot.duration,0,1));
    rally++;
    marker.visible=!own;
    marker.position.x=to;
    if(!own){
      cue.visible=true;ring.color.setHex(0xffd14c);
      pulse.scale.setScalar(1.38);
    }
    if(own)say(power?"強擊！準備接下一球":"移動紅拍對準金圈，變綠自動回擊");
    else say(touch?"對準金圈，球到時點一下強擊":"對準金圈，球到時點擊或按空白鍵強擊");
  }
  function miss(){
    const won=shot.sign<0;
    points[won?0:1]++;finished=max(...points)>=5;
    shot=null;cooldown=.78;marker.visible=false;
    const message=won?"你得分":"對手得分";
    say(finished?(won?"你贏了！":"對手獲勝"):`${message}，點一下再發球`,finished);
  }
  function arc(t,a,b,h){
    return a+(b-a)*t+4*t*(1-t)*h;
  }
  // A frame can straddle the impact. Recover the exact contact point
  // rather than playing the sound after the ball leaves it.
  function strikeFloor(s,u,previous,at,strength){
    if(previous<at&&u>=at)impact("bounce",s.from+(s.to-s.from)*at,0,
      s.sign*baseline*(2*at-1),min(1,strength*duration/s.duration));
  }
  function trajectory(s,u,previous){
    // A modest drag term brings the shuttle down onto the strings.
    // A table serve bounces once on each half. Other balls bounce once.
    const drag=.84,decay=exp(-drag*u),normal=1-exp(-drag);
    const f=shuttle?(1-decay)/normal:u;
    const p=ball.position;
    p.x=s.from+(s.to-s.from)*f;p.z=s.sign*baseline*(2*f-1);
    if(shuttle){
      p.y=arc(u,hand,hand,s.loft);
      direction.set(s.to-s.from,4*s.loft*(1-2*u)*normal/(drag*decay),s.sign*2*baseline).normalize();
      ball.quaternion.setFromUnitVectors(axisY,direction);
    }else{
      const contact=R*ball.scale.x;
      if(table&&s.serve){
        strikeFloor(s,u,previous,.18,.51);strikeFloor(s,u,previous,.79,.45);
        if(u<.18)p.y=arc(u/.18,hand,contact,.011);
        else if(u<.79)p.y=arc((u-.18)/.61,contact,contact,.263);
        else p.y=arc((u-.79)/.21,contact,hand,.034);
      }else{
        const bounce=table?.783:.759;
        strikeFloor(s,u,previous,bounce,.58);
        p.y=u<bounce?arc(u/bounce,hand,contact,s.loft):arc((u-bounce)/(1-bounce),contact,hand,table?.035:.168);
      }
      // Integrate spin rather than snapping the stamp and ports to
      // the same orientation on every return. The bounce adds topspin.
      const dt=u-previous;
      ball.rotation.x+=s.sign*dt*(table?17:10)*(u>.78?1.31:1);
      ball.rotation.y+=(s.to-s.from)*dt*2.8;
    }
    if(s.sign>0){
      const aligned=gap(player,s.to)<=reach;
      pulse.scale.setScalar(1+.38*(1-u));
      cue.visible=!aligned;
      ring.color.setHex(!aligned?0xffd14c:s.power?0x9df5ff:0x69ffad);
    }
  }
  function move(p,dt){
    const limit=dt*W*(p===player?3.66:shot?.sign<0?shot.speed:1.02);
    const dx=clamp(p.want-p.x,-limit,limit);
    p.velocity+=(dx/max(dt,.001)-p.velocity)*(1-exp(-dt*18));
    p.x+=dx;p.swing=max(0,p.swing-dt/swingTime);
  }
  function display(p){
    const sweep=sin(p.swing*PI),side=p.side;
    const returning=shot?.sign===side;
    const ready=returning ? T.MathUtils.smoothstep(shot.time/shot.duration,.84,1) : 0;
    // Show the short wrist extension that closes the gap at the edge of
    // the playable area, leaving the racket centred over its control point.
    const stretch=returning?(shot.to-p.x)*ready*(1-T.MathUtils.smoothstep(gap(p,shot.to),reach,1.28*reach)):p.stretch*p.swing;
    const x=p.x+stretch;
    p.group.position.set(x,hand+.27*unit*sweep,(strikeZ-.37*unit*sweep)*side);
    p.group.rotation.set(.18*side-.75*sweep*side,-.21*p.x/W,-side*(.41-.82*sweep)+.077*p.velocity/W);
    p.shadow.position.set(x+.06*unit,.005,side*min(abs(p.group.position.z),L-.16*unit));
  }
  function prepare(){
    queued=false;preparing=.19;
    rally=0;say("發球中，先得 5 分獲勝");
  }
  function update(dt){
    frameCourt();
    if(finished)return;
    dt=clamp(dt,0,.085);
    if(keys.size){
      const right=keys.has("ArrowRight")||keys.has("KeyD"),left=keys.has("ArrowLeft")||keys.has("KeyA");
      player.want=clamp(player.want+dt*2.48*W*(Number(right)-Number(left)),-W,W);
    }
    if(shot?.sign<0&&shot.time>shot.delay)cpu.want=shot.to;
    else if(!shot||shot.sign>0)cpu.want=0;
    move(player,dt);move(cpu,dt);
    const recovering=cooldown>0;
    if(shot){
      const previous=shot.time/shot.duration;shot.time+=dt;
      const u=min(1,shot.time/shot.duration);
      trajectory(shot,u,previous);
      if(u===1){
        const receiver=shot.sign>0?player:cpu;
        if(gap(receiver,shot.to)>reach)miss();
        else launch(receiver);
      }
    }else if(cooldown>0){
      cooldown=max(0,cooldown-dt);
      ball.position.y=max(R*ball.scale.x,ball.position.y-dt*(1.1-cooldown)*unit*9);
      if(!cooldown){
        if(queued)prepare();
        else{rally=0;say(ready);}
      }
    }else{
      if(preparing>0){
        preparing=max(0,preparing-dt);
        if(!preparing)launch(player);
      }
      const toss=shot?0:preparing?preparing/.19:1;
      ball.position.set(player.x,hand+unit*(.28*toss+.09*sin(toss*PI)),baseline-.235*unit*toss);
      if(shuttle)ball.quaternion.identity();
    }
    display(player);display(cpu);
    traceBall(dt);
    const lateral=table?min(.104,.32*ball.position.y):0;
    ballShade.position.set(clamp(ball.position.x+lateral,-W+.08*unit,W-.08*unit),.006,
      clamp(ball.position.z-lateral,-L+.1*unit,L-.1*unit));
    ballShade.scale.setScalar(.8+.24*ball.position.y/unit);
    // One more frame after the result to return the ball to the server.
    return !finished&&(shot||recovering||cooldown||preparing||keys.size||player.swing||cpu.swing||
      abs(cpu.x-cpu.want)+abs(player.x-player.want)>.00001||
      abs(player.velocity)+abs(cpu.velocity)>.0001);
  }
  function steer(e){
    const b=canvas.getBoundingClientRect();
    if(!b.width||finished)return;
    player.want=W*clamp((2*(e.clientX-b.left)/b.width-1)/max(.01,extent),-1,1);
  }
  function action(){
    if(finished||preparing)return;
    if(!shot){
      if(!cooldown)prepare();
      else if(!queued){queued=true;say("準備下一球");}
    }else if(shot.sign>0&&!shot.power){
      if(shot.duration-shot.time<=.47){
        shot.power=true;say("已蓄力，保持對準");
      }else say("再等一下，球靠近紅拍時強擊");
    }
  }
  listen(canvas,"pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);steer(e);action();
  });
  listen(canvas,"pointermove",e=>{if(e.isPrimary)steer(e);});
  listen(window,"keydown",e=>{
    if(e.target?.matches("button,select,input,textarea")||e.ctrlKey||e.metaKey||e.altKey)return;
    if(["ArrowRight","ArrowLeft","KeyA","KeyD"].includes(e.code)){
      e.preventDefault();
      if(!keys.has(e.code)){
        const sign=e.code==="ArrowRight"||e.code==="KeyD"?1:-1;
        player.want=clamp(player.want+sign*.069*W,-W,W);
        keys.add(e.code);
      }
    }
    if((e.code==="Space"||e.code==="Enter")&&!e.repeat){e.preventDefault();action();}
  });
  listen(window,"keyup",e=>keys.delete(e.code));
  listen(window,"blur",()=>keys.clear());
  say(ready);update(0);
  return update;
}
