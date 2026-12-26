// Profiles use a common working length. Bake the scale into the vertices so
// both the returned group and the picking coordinates are in garden metres.
export function ridgeBiped(T,materials,kind){
  const rex=kind==="tyrannosaurus",duck=kind==="parasaurolophus",
    feather=kind==="deinonychus",twin=kind==="dilophosaurus";
  if(!rex&&!duck&&!feather&&!twin)throw new RangeError("Unknown ridge species");
  const scale=rex?1:duck?.82:feather?.276:.56;
  const {sin,cos,abs,min,max,PI}=Math;
  const ease=(x,lo,hi)=>T.MathUtils.smoothstep(x,lo,hi);
  const color=hex=>new T.Color(hex);
  const [flank,back,belly,accent]=(rex?[0x806c51,0x282728,0xbda686,0x734632]:
    duck?[0x717658,0x414336,0xbba382,0x80583e]:
    feather?[0x514f49,0x232328,0xbaac93,0x86482a]:[0x866948,0x42362e,0xc3a47c,0x804432]).map(color);
  const horn=color(0x3c352b),tip=color(0x231d18),mouth=color(0x3c2220),ridge=color(0xaf8048);
  const root=new T.Group();
  root.name=kind;
  root.userData.decorative=true;

  let seed=4286002955;
  const rand=()=>{seed=Math.imul(seed,16807)>>>0;return seed/4294967296;};
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide});
  materials.push(mat);
  // Independent influence arrays survive Group.clone(true). Keep the skin
  // and two hind legs in three meshes so the vertex shader only samples the
  // relevant targets, including when drawing their animated shadows.
  function surface(){
    return {vertices:[],tints:[],uv:[],idx:[],targets:Array.from({length:8},()=>[])};
  }
  const body=surface(),legs=[];
  let mesh=body;
  const [tail,raise,scan,gape,breath,graze,turn,swing]=body.targets;
  // Tail inertia, eyelid closure and the scapular slide are separate
  // from the cranial yaw, jaw and ribcage. Each foot has an independent toe curl.
  const whip=[],closeEye=[],loading=[];
  body.targets.push(whip,closeEye,loading);
  let iris=false,lip=false,lid=false;
  const hx=rex?3.285:duck?3.68:feather?3.18:3.54;
  const hy=rex?3.82:duck?4.16:feather?3.97:3.77;
  let region="body",toe=false,sickle=false;
  function vertex(x,y,z,tint,u,v){
    const {vertices,tints,uv}=mesh;
    vertices.push(x*scale,y*scale,z*scale);tints.push(tint.r,tint.g,tint.b);uv.push(u,v);
    if(mesh!==body){
      // Three rigid links meet at the knee and hock. The toes follow
      // the ball of the foot and have a separate recovery motion.
      const links=mesh.links;
      let fraction=1;
      for(let i=0;i<3;i++){
        const {x:ax,y:ay,dx,dy}=links[i];
        const nx=toe?1:1-ease(y,ay+.078,ay+.67);
        const next=toe?1:1-ease(y,ay+dy-.34,ay+dy+.36);
        const w=i===0?nx:fraction;
        const a=((x-ax)*(1-next)+dx*next)*w*scale;
        const b=((y-ay)*(1-next)+dy*next)*w*scale;
        mesh.targets[2*i].push(a,b,0);
        mesh.targets[2*i+1].push(-b,a,0);
        fraction=next;
      }
      mesh.targets[6].push(0,0,scale*(toe?1:1-ease(y,.32,2.78)));
      // Expand the belly of the calf behind the shin, tapering into
      // the tendon. Keep the crease in front of the hock narrow.
      const calf=scale*ease(y,.91,1.31)*(1-ease(y,1.42,1.91));
      const femur=scale*ease(y,1.74,2.2)*(1-ease(y,2.84,3.49));
      const outside=z-mesh.side*mesh.hipWidth;
      mesh.targets[7].push(-.068*calf+.084*femur,.025*femur,
        outside*(.177*calf+.145*femur));
      // Extend the loaded digits. In recovery the distal phalanges
      // fold more sharply than the proximal ones and the fan closes.
      const u=toe&&!sickle?max(0,(x-mesh.foot)/(duck?.49:.733)):0;
      mesh.targets[8].push(-.129*u*u*scale,-(.181*u+.151*u*u)*scale,
        -.36*u*(z-mesh.offset)*scale);
      return vertices.length/3-1;
    }
    // Blend the neck across the shoulder. Head and jaw share the same
    // pitch and yaw, with the lower mandible hinged behind the eye.
    const trunk=region==="body",chin=region==="chin";
    const neck=trunk?ease(x,1.34,hx-.25):+(region==="head"||chin);
    const pull=scale*neck;
    const dx=x-1.72,dy=y-3.24;
    raise.push(-.20*dy*pull,.20*dx*pull,0);
    scan.push(-z*pull,0,dx*pull);
    turn.push(dx*pull,0,z*pull);
    // The bill reaches vegetation by pitching at the shoulders and folding
    // the neck, then counter-rotating the skull. This avoids an elongated
    // neck or a crest that points down into the torso.
    const head=region==="head"||chin;
    const bend=(duck?1.018:rex?.812:.874)*(head?1:trunk?ease(x,1.116,2.615):0);
    const incline=(duck?.122:.128)*(head?1:ease(x,-.27,1.32));
    const chinLift=head?(duck?.478:.55):0;
    const tx=hx+(x-hx)*cos(chinLift)-(y-hy)*sin(chinLift)-1.72;
    const ty=hy+(y-hy)*cos(chinLift)+(x-hx)*sin(chinLift)-2.93;
    const gx=1.72+tx*cos(bend)+ty*sin(bend);
    const gy=-.07+ty*cos(bend)-tx*sin(bend);
    graze.push(scale*(gx*cos(incline)+gy*sin(incline)-x),
      scale*(3+gy*cos(incline)-gx*sin(incline)-y),0);
    const arm=region==="limbs"?Math.sign(z)*scale*ease(-y,-3.06,-1.77):0;
    swing.push(arm*(2.88-y)*.155,arm*(x-1.84)*.155,arm*.03);

    const angle=chin?(duck?.12:feather?.36:.431):0;
    const c=cos(angle),s=sin(angle),a=x-hx,b=y-(hy-.13);
    // The lip retracts over the teeth when calling. At rest the
    // gingival margin closes over the teeth on both sides.
    const retract=lip?.129*ease(a,.32,.88):0;
    gape.push(((c-1)*a+s*b)*scale,((c-1)*b-s*a+retract)*scale,0);
    const f=trunk?ease(-x,.9,7.25):0;
    tail.push(f*f*.15*scale,f*.16*scale,f*1.07*scale);
    // The distal tail bends after the base. A second, phase-shifted
    // target lets the tip catch up instead of swinging like a rigid rod.
    const end=trunk?ease(-x,3.5,7.61)*scale:0;
    whip.push(.045*end,.206*end,.714*end);
    const blink=iris||lid?(hy+(rex?.187:.117)-y)*scale:0;
    closeEye.push(0,blink*(lid?.854:.97),
      (iris?-.042:lid?.024:0)*Math.sign(z)*scale);
    // The side carrying weight drops slightly while the opposite
    // shoulder rises. Rotate the whole flank, including the socket.
    const load=trunk?scale*(1-ease(abs(x-1.51),.09,1.17))*ease(abs(z),.24,.59):0;
    const rock=trunk?scale*(1-ease(abs(x),1.03,2.61))*.065:0;
    loading.push(.115*load*Math.sign(z),z*rock-.043*load*Math.sign(z),
      (3.01-y)*rock+.043*load);

    const rib=trunk?scale*ease(x,-1.4,.48)*(1-ease(x,1.1,2.6)):0;
    breath.push(0,(y-3.0)*.032*rib,z*.047*rib);
    return vertices.length/3-1;
  }
  function paint(x,y,z,up){
    const wave=3.61*x+1.28*sin(2.5*x+.91*y)+1.8*up+.68*sin(7*y+x)+.27*sin(13*z);
    const bars=ease(sin(wave)+.31*sin(8*x-3*y),.05,.96);
    const mottle=.26*cos(x*12+z*3)*sin(9*y+z)+.12*sin(31*y-9*x+2*z);
    // Broken bars sweep back from the spine. Continue the pale
    // underside past the throat and wrap bands around the distal tail.
    const end=ease(-x,1.41,4.78);
    const band=ease(sin(4.08*x+.89*up+.24*sin(7.4*x))+mottle,-.21,.61);
    const ink=up+.81*bars+mottle+end*(.83*band-.48*bars);
    const hide=flank.clone().lerp(back,ease(ink,.17,1.51));
    const wash=.146*bars*ease(up,-.43,.27)*(1-end);
    const throat=.34*ease(x,1.57,2.86);
    return hide.lerp(accent,wash).lerp(belly,ease(-up+mottle*.44+throat,.32+end*.39,1.02))
      .multiplyScalar(.88+.18*rand());
  }
  // Rings progress along +X for the torso and down the leg for the limbs.
  // A cubic profile gives the animal continuous contours between joints.
  function loft(rows,shade=paint,n=14,vertical=false,steps=2){
    const count=(rows.length-1)*steps;
    let run=0,last;
    for(let j=0;j<=count;j++){
      const k=min(rows.length-2,Math.floor(j/steps)),t=j/steps-k;
      const row=rows[k].map((b,i)=>{
        const a=rows[max(k-1,0)][i],c=rows[k+1][i],d=rows[min(k+2,rows.length-1)][i];
        return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
      });
      const [cx,cy,cz,h,w]=row;
      if(last)run+=Math.hypot(cx-last[0],cy-last[1],cz-last[2]);
      last=row;
      for(let i=0;i<=n;i++){
        const theta=(i/n-.5)*2*PI,up=cos(theta),side=sin(theta);
        const x=cx+(vertical?up*h:0),y=cy+(vertical?0:up*h);
        let z=cz+side*w;
        if(region==="body"){
          // Scapula, last ribs and the fold where the femur meets the flank.
          const flank=(1-up*up)**2;
          const ribs=.026*sin(x*18+2.6*y+.8*sin(4*y))*ease(x,.31,.72)*(1-ease(x,1.12,1.81));
          const shoulder=.13*Math.exp(-((x-1.88+.38*(y-3.1))**2)*8);
          const hip=.10*Math.exp(-((x+.23-.15*sin(y*2))**2)*6);
          const throat=.033*sin(22*x+3*y+sin(y*8))*ease(x,1.87,2.7);
          z+=side*w*flank*(ribs+shoulder+hip+throat);
        }
        const rgb=typeof shade==="function"?shade(x,y,z,up,j/count):shade;
        const a=vertex(x,y,z,rgb,run*2.45,i/n*max(1,PI*(h+w)*2));
        if(i&&j)mesh.idx.push(a-n-2,a-n-1,a-1,a-1,a-n-1,a);
      }
    }
  }
  function bead(x,y,z,a,b,c,tint,n=8){
    loft([-.999,-.67,0,.67,.999].map(f=>{
      const r=Math.sqrt(1-f*f);
      return [x+a*f,y,z,r*b,r*c];
    }),tint,n,false,1);
  }
  function profile(rows,shade,n=18,z=0){
    loft(rows.map(([x,y,h,w])=>[x,y,z,h,w]),shade,n);
  }
  function plume(x,y,z,tx,ty,tz,width,shade,side){
    // A bent shaft with a narrower leading vane. Split the vane in
    // three places to overlap its neighbours, even on the shallow back.
    const dx=tx-x,dy=ty-y,dz=tz-z;
    const cross=width/max(.01,Math.hypot(dx,dy));
    let last=vertex(x,y,z,shade,0,.5);
    for(let i=1;i<=4;i++){
      const u=i*.25,h=sin(PI*u),b=h*(1-.66*u);
      const X=x+dx*u,Y=y+dy*u+h*.041,Z=z+dz*u+h*.028*side;
      if(i===4){
        const tip=vertex(tx,ty,tz,shade.clone().multiplyScalar(.82),1,.5);
        mesh.idx.push(last,last+1,tip,last+1,last+2,tip);
        break;
      }
      const n=vertex(X+dy*cross*b,Y-dx*cross*b,Z,shade.clone().multiplyScalar(.71),u,0);
      vertex(X,Y,Z+.012*side,shade.clone().multiplyScalar(1.09),u,.5);
      vertex(X-.77*dy*cross*b,Y+.77*dx*cross*b,Z,shade.clone().multiplyScalar(.8),u,1);
      if(i===1)mesh.idx.push(last,n,n+1,last,n+1,n+2);
      else for(let k=0;k<2;k++)mesh.idx.push(last+k,last+1+k,n+k,n+k,last+1+k,n+1+k);
      last=n;
    }
  }
  // The four builds differ in tail stiffness, ribcage, pelvis, shoulder
  // height and neck carriage, in addition to the more conspicuous skulls.
  const torso=rex?[
    [-7.33,2.04,.005,.006],[-6.77,2.081,.085,.071],[-5.25,2.39,.217,.155],
    [-3.3,2.83,.424,.321],[-1.91,3.06,.67,.493],[-.86,3.123,.869,.643],
    [.01,3.09,.993,.716],[.88,2.996,1.08,.769],[1.63,3.01,.93,.685],
    [2.21,3.154,.724,.507],[2.63,3.42,.679,.486],[3.039,3.702,.607,.437],
    [3.47,3.753,.454,.318],[3.74,3.785,.01,.01]
  ]:duck?[
    [-7.24,2.37,.004,.004],[-6.21,2.55,.163,.085],[-4.89,2.78,.353,.178],
    [-3.36,2.97,.562,.293],[-2.08,3.078,.762,.486],[-1.03,3.092,.922,.655],
    [.08,2.99,1.104,.718],[1.08,2.82,1.143,.79],[1.92,2.89,.929,.673],
    [2.43,3.13,.657,.45],[2.92,3.65,.508,.385],[3.47,4.06,.398,.312],
    [3.89,4.169,.26,.226],[4.08,4.12,.01,.01]
  ]:feather?[
    [-7.56,3.064,.01,.01],[-6.69,3.047,.098,.065],[-4.83,3.151,.172,.1],
    [-2.45,3.23,.341,.208],[-1.10,3.22,.56,.354],[0,3.12,.78,.535],
    [1.1,3.02,.827,.574],[1.75,3.054,.663,.475],[2.19,3.24,.481,.371],
    [2.58,3.66,.431,.332],[3.077,3.93,.398,.325],[3.52,3.99,.013,.01]
  ]:[
    [-7.36,2.03,.006,.006],[-6.59,2.11,.103,.082],[-5.039,2.41,.181,.123],
    [-3.06,2.862,.352,.238],[-1.49,3.018,.593,.377],[-.12,3.01,.767,.533],
    [1.10,2.869,.891,.608],[1.909,2.914,.715,.481],[2.43,3.056,.442,.312],
    [2.78,3.372,.335,.263],[3.12,3.739,.351,.279],[3.619,3.812,.286,.207],
    [3.79,3.8,.009,.01]
  ];
  loft(torso.map(([x,y,h,w])=>[x,y,0,h,w]),paint,28,false,7);
  // Narrow, loosely overlapping feather vanes on the back and sides.
  if(feather)for(const side of [-1,1]){
    for(let j=3;j<10;j++){
      const [x,y,h,w]=torso[j],[tx,ty,th,tw]=torso[j+1];
      for(let k=0;k<5;k++)for(let row=0;row<3;row++){
        const t=(k+.14*row)/5,a=.22+.54*row;
        const X=x+(tx-x)*t,Y=y+(ty-y)*t+cos(a)*(h+t*(th-h))*.94;
        const Z=(w+(tw-w)*t)*sin(a)*side*.958;
        plume(X,Y,Z,X-.39-.15*sin(2.6*k+row),Y+.096-.094*row,Z+.105*side,
          .09,k%4?flank:back,side);
      }
    }
  }
  if(feather){
    for(const s of [-1,1])for(let i=0;i<38;i++){
      const x=-6.73+i*.124;
      const y=3.036+.046*(x+6.73);
      plume(x,y,s*.071,x-.91,y-.073,s*(.20+.17*sin(i*.086)),.096,i%8<2?flank:back,s);
    }
  }else if(duck){
    for(let j=2;j<10;j++){
      const [x,y,h]=torso[j-1],[tx,ty,th]=torso[j];
      const n=Math.ceil((tx-x)*7);
      for(let i=0;i<n;i++){
        const t=i/n;
        bead(x+(tx-x)*t,y+h+t*(ty+th-y-h)-.035,0,.082,.083,.063,back,5);
      }
    }
  }
  region="limbs";
  for(const side of [-1,1]){
    const breadth=rex?1.11:duck?.94:feather?.69:.75;
    // Match the lengths of the two hind limbs. The femur swings
    // outside the flank, the shank angles inward under the pelvis.
    const foot=-.042,ankle=foot-(feather?.421:.35);
    const hipWidth=rex||duck?.552:.403;
    const hip=side*hipWidth,offset=side*(rex?.401:duck?.442:feather?.288:.296);
    mesh=surface();
    mesh.targets.push([]);
    Object.assign(mesh,{side,foot,offset,hipWidth});
    function link(x,y,ex,ey){
      const dx=ex-x,dy=ey-y;
      return {x,y,dx,dy,length2:dx*dx+dy*dy};
    }
    const knee=feather?.809:rex?.619:.607;
    mesh.links=[link(.07,2.924,knee,2.03),link(knee,2.03,ankle,.878),link(ankle,.878,foot,.138)];
    legs.push(mesh);
    const leg=(x,y,r,w,z=offset)=>[x,y,z,breadth*r,breadth*w];
    const tone=(x,y,z,up)=>flank.clone().lerp(back,.16+.16*sin(16*y+3*x)+.092*up)
      .lerp(horn,.74*ease(-y,-1.18,-.05)).multiplyScalar(.79+.19*rand());
    const shank=(x,y,z,up)=>{
      const muscle=ease(y,1,1.49)*(1-ease(y,1.67,1.97));
      const centre=knee+(ankle-knee)*(2.03-y)/1.152;
      const tendon=1-ease(abs(x-centre-.082),.024,.115);
      const rows=(.038+.08*sin(62*y+z*5))*ease(up,-.1,.9)*ease(-y,-1.04,-.57);
      return tone(x,y,z,up).multiplyScalar(1+rows+muscle*(.074-.235*tendon));
    };
    loft([leg(-.11,3.586,.014,.01,.72*hip),leg(-.083,3.36,.45,.303,.86*hip),
      leg(.07,2.924,.673,.464,hip),leg(knee-.175,2.37,.62,.44,hip*1.17),
      leg(knee-.037,2.03,.464,.36,hip*1.17),leg(knee-.114,1.79,.364,.29,hip*1.14),
      leg(knee-.54*(knee-ankle),1.456,.367,.274,hip*1.025),
      leg(ankle+.021,1.073,.192,.151,offset*1.15),
      leg(ankle-.041,.877,.189,.188,offset*1.1),
      leg(foot-.209,.534,.131,.118,offset*1.045),
      leg(foot-.03,.235,.143,.148),leg(foot,.112,.17,.169),
      leg(foot,.029,.045,.049)],shank,14,true);
    // The inner toe in Deinonychus is held off the ground and carries
    // a curved, retractile sickle claw, independent of its two load toes.
    toe=true;
    for(let i=-1;i<=1;i++){
      const z=offset+i*side*.153*breadth;
      const splay=i*side*(duck?.109:.163)*breadth;
      if(feather&&i===-1){
        sickle=true;
        loft([[foot-.011,.165,z,.033,.04],[foot+.134,.267,z,.087,.065],
          [foot+.228,.358,z,.076,.066],[foot+.3,.386,z,.021,.027]],horn,8);
        loft([[foot+.181,.32,z,.02,.031],[foot+.281,.396,z,.062,.036],
          [foot+.433,.416,z,.042,.022],[foot+.542,.342,z,.024,.013],
          [foot+.58,.236,z,.001,.001]],tip,8);
        sickle=false;
        continue;
      }
      const length=(duck?.435:.568)-abs(i)*.094;
      const r=(duck?.129:.108)*breadth;
      const pad=(x,y,z,up,t)=>tone(x,y,z,up).multiplyScalar(
        .79+.23*ease(up,-.55,.54)+.127*cos(10*PI*t)*ease(up,.08,.94));
      loft([[foot-.115,.134,offset,.058,.074],[foot,.118,z,.114,r],
        [foot+length*.318,.091,z+splay*.264,.089,r*.89],
        [foot+length*.582,.087,z+splay*.589,.079,r*.82],
        [foot+length*.812,.079,z+splay*.888,.078,r*.908],
        [foot+length,.058,z+splay,.046,r*.618]],pad,8);
      loft([[foot+length-.125,.075,z+.81*splay,.059,.063],
        [foot+length+.002,.082,z+splay,.058,duck?.071:.056],
        [foot+length+(duck?.043:.162),.019,z+splay*1.147,.009,duck?.038:.004]],
        (x,y,z,up,t)=>horn.clone().lerp(tip,.637-.473*t+.32*up),7);
    }
    toe=false;mesh=body;
    const ax=rex?1.916:duck?1.927:1.862;
    const az=side*(rex?.444:duck?.476:.382);
    const hand=rex?2.384:duck?1.82:feather?2.26:2.486;
    const height=rex?2.037:duck?.749:feather?1.457:1.675;
    const elbow=rex?1.694:duck?1.622:1.462;
    const wrist=rex?2.219:duck?1.966:feather?2.391:2.411;
    const wy=rex?2.253:duck?1.003:feather?1.973:1.961;
    const palm=az*(feather?1.4:1.313);
    const arm=(x,y,z,r)=>[x,y,z,r,r*.84];
    // The triceps tapers behind the elbow. Blend into the outer
    // forearm and draw the wrist in toward the chest.
    loft([arm(ax-.1,3.199,az*.9,.03),arm(ax,2.94,az*1.065,.253),
      arm((ax+elbow)*.5,2.586,az*1.332,.196),arm(elbow,2.337,az*1.415,.143),
      arm(elbow+.018,2.227,az*1.42,.103),arm(elbow+.038,2.173,az*1.4,.022)],tone,10,true);
    if(duck)loft([arm(elbow,2.32,az*1.36,.087),arm(elbow,2.209,az*1.37,.138),
      arm(elbow+.19,1.58,az*1.39,.133),arm(wrist,wy,palm,.097),arm(wrist,wy-.06,palm,.051)],tone,10,true);
    else loft([[elbow-.087,2.299,az*1.425,.031,.029],[elbow+.046,2.286,az*1.438,.124,.124],
      [elbow+(wrist-elbow)*.387,2.27+(wy-2.29)*.38,az*1.472,.135,.119],
      [wrist-.034,wy+.016,palm,.081,.085],[wrist+.077,wy-.041,palm,.061,.059]],tone,10);
    loft([arm(wrist-.034,wy+.059,palm,.046),arm(wrist+.016,wy-.007,palm,.093),
      arm(hand,height,palm,.085),arm(hand,height-.117,palm,.029)],tone,10,true);
    if(feather){
      for(let i=0;i<20;i++){
        const t=i/19,x=1.416+t*.917,y=2.271-.29*t;
        const span=.43+.66*sin(t*2.39);
        plume(x,y,palm,x-.78*span,y-.92*span,palm+side*.23,.102,i%5===1?flank:back,side);
      }
      for(let i=0;i<12;i++){
        const t=i/11,x=1.516+.792*t,y=2.263-.268*t;
        plume(x,y,palm+side*.084,x-.418,y-.501,palm+side*.19,.117,i%3===0?belly:flank,side);
      }
    }
    for(let i=0;i<(rex?2:3);i++){
      const x=hand+(i-1)*.069,y=height-.102+(i-1)*.047,z=palm+side*(i-1)*.052;
      const reach=duck?.102:(rex?.163:.236)*(i===1?1.15:.85);
      loft([arm(hand,height+.044,palm,.047),arm(x,y,z,.049),arm(x+.029,y-.076,z,.04),
        arm(x+(duck?.009:.039),y-reach,z-side*.039,.023),
        arm(x+(duck?.017:-.025),y-reach-.041,z-side*.067,.005)],
        (x,y,z,u,t)=>flank.clone().lerp(tip,ease(t,.14,.748)),7,true);
    }
  }

  region="head";
  const skull=(rows,shade,n=14,z=0)=>profile(rows.map(([x,y,h,w])=>[x+hx,y+hy,h,w]),shade,n,z);
  const crown=(x,y,z,u)=>{
    const eye=1-ease(Math.hypot((x-hx-.184)*2.61,(y-hy-.165)*5.26),.34,1.34);
    const cheek=.16*cos(8*y+3*x)+.14*sin(x*13+6*z)+.09*sin(23*x-14*y);
    const stripe=ease(sin(7.2*x-4*y+.23*sin(y*17))+cheek,.19,.87);
    return flank.clone().lerp(back,.18+cheek+.12*u)
      .lerp(accent,ease(y-hy,.06,.5)*(rex?.47:.68)).lerp(back,eye*.79+.143*stripe)
      .multiplyScalar(.83+rand()*.33);
  };
  const length=rex?1.692:duck?1.23:feather?1.506:1.364;
  const jawWidth=rex?.434:duck?.246:feather?.214:.206;
  const a=jawWidth;
  if(rex)skull([[-.572,.038,.131,.197],[-.284,.053,.494,.438],
    [.054,.118,.592,.483],[.341,.144,.503,.437],[.601,.111,.372,.352],
    [1.026,.139,.352,.338],[1.361,.119,.328,.303],[1.583,.081,.279,.238],
    [1.684,.005,.157,.131],[1.71,-.044,.027,.053]],crown,20);
  else skull([[-.527,.01,.024,.027],[-.284,.095,.281,a*.799],[.014,.102,.381,a*1.067],
    [.247,.118,.329,a*1.02],[.462,.078,.263,a*.844],[.676,.056,.211,a*.731],
    [length*.708,duck?-.096:.025,duck?.151:.193,a*.667],
    [length*.882,duck?-.175:twin?.049:.011,duck?.08:twin?.171:.176,a*.698],
    [length*.965,duck?-.194:-.002,duck?.077:.17,a*.476],
    [length,duck?-.224:-.087,.009,.012]],crown,18);
  if(duck){
    // Hollow-backed tubular crest and broad cropping bill.
    skull([[-1.644,.928,.019,.011],[-1.56,.962,.102,.081],[-1.379,.969,.141,.086],
      [-.91,.81,.137,.095],[-.412,.567,.148,.101],[.077,.322,.187,.131],
      [.303,.171,.132,.113],[.49,.113,.034,.031]],
      (x,y,z,u)=>accent.clone().lerp(back,.48*ease(hx-x,.1,1.61)).lerp(ridge,.59*ease(u,.15,1)),12);
    skull([[.787,-.186,.064,.124],[1.051,-.173,.085,.189],[1.198,-.168,.079,.218],
      [1.294,-.188,.054,.183],[1.337,-.19,.009,.131]],horn,12);
  }
  for(const side of [-1,1]){
    const z=side*a;
    if(twin){
      skull([[-.25,.243,.016,.018],[-.08,.391,.199,.041],[.182,.436,.212,.047],
        [.553,.426,.203,.052],[.814,.311,.155,.044],[1.033,.186,.123,.031],[1.107,.124,.016,.015]],
        (x,y,z,u)=>accent.clone().lerp(ridge,ease(u,.44,.93)).lerp(back,ease(-u,.29,.91)),12,z*.68);
    }
    if(feather)for(let i=0;i<17;i++){
      const t=i/16;
      plume(hx-.174+.65*t,hy+.16+.101*sin(PI*t),z*.516,hx-.51+.768*t,
        hy+.337+.091*sin(PI*t)+rand()*.044,z*.645,.052,i%3?back:accent,side);
    }
    const eyeX=hx+.182,eyeY=hy+(rex?.192:.123),eyeZ=z*(rex?1.061:1.023);
    // Round cornea and pupil viewed along the local socket normal.
    // Let the lids sweep across the eye during a blink.
    const eye=(x,y,z,r,h,depth,tint,n)=>{
      for(let ring=0;ring<=4;ring++){
        const v=ring*PI/8;
        for(let i=0;i<=n;i++){
          const u=2*PI*i/n,dx=r*cos(u)*sin(v),dy=h*sin(u)*sin(v);
          const rgb=typeof tint==="function"?tint(x+dx,y+dy):tint;
          const k=vertex(x+dx,y+dy,z+side*(depth*cos(v)-.23*dx),rgb,i/n,ring*.25);
          if(i&&ring){
            if(side>0)mesh.idx.push(k-n-2,k-1,k-n-1,k-1,k,k-n-1);
            else mesh.idx.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k);
          }
        }
      }
    };
    bead(eyeX-.023,eyeY,z*.933,.153,.108,.084,back,12);
    iris=true;
    eye(eyeX,eyeY,eyeZ,.078,.052,.054,tip,12);
    const irisTone=(x,y)=>color(0x613615).lerp(ridge,ease(eyeY-y,-.036,.031)*.77);
    eye(eyeX+.006,eyeY,eyeZ+.037*side,.044,.041,.025,irisTone,14);
    eye(eyeX+.01,eyeY,eyeZ+.057*side,.024,.025,.011,color(0x0c0b09),14);
    eye(eyeX+.021,eyeY+.012,eyeZ+.065*side,.006,.005,.004,color(0xe6e6dc),8);
    iris=false;
    // Taper both lids into the socket, covering the edge of the iris.
    lid=true;
    for(const k of [-1,1]){
      const lids=[];
      for(let i=-4;i<=4;i++){
        const u=i*.25,v=Math.sqrt(1-u*u);
        lids.push([eyeX+.119*u,eyeY+k*(.011+.035*v)-.003*u,
          eyeZ+side*(.104*v-.065-.031*u),(.008+.011*v)*v,.036*v]);
      }
      loft(lids,(x,y,z,u)=>flank.clone().lerp(back,.59-.24*k*u),8);
    }
    lid=false;
    bead(eyeX-.011,eyeY+.094,z*.94,.171,.073,.083,crown,12);
    if(rex){
      // Orbital ridge and the arch of the jugal below the eye.
      skull([[-.233,.142,.02,.013],[.011,.315,.117,.133],[.173,.347,.089,.135],
        [.298,.309,.056,.083],[.358,.237,.062,.047],[.438,.176,.009,.007]],crown,10,z*.809);
      skull([[-.27,-.043,.031,.016],[.022,-.035,.135,.129],[.192,.026,.084,.109],
        [.322,.071,.052,.066],[.453,.107,.014,.011]],crown,10,z*.753);
    }
    if(rex)bead(hx+.238,hy+.44,z*.506,.193,.128,.135,crown);
    // The fleshy lip follows the taper of the snout. The dentition sits
    // inside it, becoming visible only when the mandible actually opens.
    if(!duck){
      const muzzle=[[.037,-.07,.044,.021,.71],[.215,-.089,.175,.063,.782],
        [.43,-.061,.163,.079,.623],[.59,-.07,.149,.081,.57],
        [.738,-.087,.144,.074,.534],[.892,-.099,.139,.066,.43],
        [.97,-.113,.104,.059,.235],[.996,-.129,.061,.026,0]];
      lip=true;
      loft(muzzle.map(([u,y,h,w,b])=>[hx+u*length,hy+y,z*b,h,w*(rex?1:.64)]),
        (x,y,z,up)=>crown(x,y,z,up).lerp(back,.66*ease(-up,.49,1)),14);
      lip=false;
    }else{
      // Cheek tissue closes the rear of the bill over the tooth battery.
      loft([[hx-.08,hy-.061,z*.62,.041,.01],[hx+.17,hy-.082,z*.78,.164,.065],
        [hx+.379,hy-.117,z*.71,.149,.063],[hx+.615,hy-.124,z*.54,.107,.054],
        [hx+.97,hy-.17,z*.48,.068,.032],[hx+1.105,hy-.21,z*.34,.011,.012]],crown,12);
    }
    const nose=hx+length*.836,level=hy+(duck?-.099:rex?.155:twin?.118:.049);
    const lateral=z*(duck?.575:rex?.633:twin?.556:.664);
    bead(nose,level,lateral,.093,.048,.033,crown,12);
    bead(nose+.017,level+.007,lateral+side*.026,.047,.021,.016,tip,10);
  }

  // A separate mouth cavity and mandible share the hinge and cheek line.
  skull([[-.193,-.133,.026,.013],[.074,-.153,.099,a*.91],[.573,-.182,.049,a*.673],
    [length*.73,duck?-.233:-.148,.052,a*.632],[length*.899,duck?-.264:-.143,.039,a*.531],
    [length*.975,duck?-.247:-.128,.007,.017]],mouth,12);
  // Short cheek flanges keep the jaw rooted through the opening cycle.
  for(const sign of [-1,1]){
    const z=a*.592*sign;
    const v0=vertex(hx-.11,hy-.095,z,mouth,0,0);
    const v1=vertex(hx+.49,hy-.113,z,mouth,1,0);
    region="chin";
    const v2=vertex(hx+.433,hy-.269,z,mouth,1,1);
    const v3=vertex(hx-.089,hy-.219,z,mouth,0,1);
    mesh.idx.push(v0,v1,v2,v0,v2,v3);
    region="head";
  }
  function teeth(lower){
    if(duck)return;
    for(const side of [-1,1])for(let i=0;i<12;i++){
      const f=i/11,x=hx+.442+f*(length*.88-.442);
      const y=hy+(lower?(rex?-.236:-.242):-.132);
      const z=side*a*(.567-.16*f)*(lower?.88:1);
      const h=(rex?.211:.162)*(.59+.29*rand()+.22*sin(PI*f))*(lower?.797:1),d=lower?-1:1;
      const section=[[x,y,z,.038,.024],[x-.002,y-d*h*.53,z,.024,.016],[x-.032,y-d*h,z,.001,.001]];
      loft(lower?section.reverse():section,color(0xdac6a0),7,true,1);
    }
  }
  teeth(false);
  region="chin";
  const mandible=(x,y,z,u)=>flank.clone().lerp(belly,(.28-.26*u)*ease(x-hx,-.15,.52))
    .lerp(back,.86*ease(u,.21,.91)+.07*sin(19*x+7*y));
  if(rex)skull([[-.55,-.132,.109,.114],[-.18,-.206,.369,a*.993],[.233,-.258,.348,a*.951],
    [.617,-.316,.221,a*.787],[1.016,-.308,.167,a*.74],[1.378,-.315,.151,a*.643],
    [1.561,-.283,.117,a*.461],[1.639,-.215,.019,.05]],mandible,16);
  else skull([[-.267,-.167,.016,.02],[-.071,-.223,.173,a*.899],[.256,-.252,.159,a*.897],
    [.604,-.266,.102,a*.749],[length*.803,duck?-.297:-.256,.087,a*.659],
    [length*.946,duck?-.298:-.238,.078,a*.581],[length,duck?-.311:-.184,.004,.031]],mandible,14);
  if(!duck)skull([[.05,-.183,.027,.081],[.436,-.151,.078,a*.602],[length*.49,-.184,.061,a*.57],
    [length*.87,-.218,.054,a*.45],[length*.929,-.229,.009,.018]],mouth,10);
  if(duck)skull([[.974,-.307,.018,.09],[1.107,-.316,.052,.162],[1.227,-.31,.05,.181],[1.318,-.302,.009,.137]],horn,10);
  teeth(true);
  function finish(surface,name){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(surface.vertices,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(surface.tints,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(surface.uv,2));
    geometry.setIndex(surface.idx);geometry.computeVertexNormals();
    geometry.morphTargetsRelative=true;
    geometry.morphAttributes.position=surface.targets.map(a=>new T.Float32BufferAttribute(a,3));
    // Rotating limb normals need the same link weights as the skin. Cache
    // the basis once so clones never need per-frame mesh uploads.
    if(surface!==body){
      const n=geometry.attributes.normal;
      const attrs=surface.targets.map(()=>new T.BufferAttribute(new Float32Array(n.count*3),3));
      for(let i=0;i<n.count;i++){
        const y=geometry.attributes.position.getY(i)/scale;
        let influence=1-ease(y,2.924+.078,2.924+.67);
        for(let j=0;j<3;j++){
          const link=surface.links[j],k=link.y+link.dy;
          const next=1-ease(y,k-.34,k+.36);
          const w=influence*(1-next),x=n.getX(i)*w,b=n.getY(i)*w;
          attrs[j*2].setXYZ(i,x,b,0);
          attrs[j*2+1].setXYZ(i,-b,x,0);
          influence=next;
        }
      }
      // Carry the light across flexing scales, including on the toes.
      const test=new T.BufferGeometry().setIndex(geometry.index);
      const points=geometry.attributes.position.clone();
      test.setAttribute("position",points);
      for(const k of [7,8]){
        const target=geometry.morphAttributes.position[k];
        for(let i=0;i<points.array.length;i++)
          points.array[i]=geometry.attributes.position.array[i]+target.array[i];
        test.computeVertexNormals();
        for(let i=0;i<n.array.length;i++)
          attrs[k].array[i]=test.attributes.normal.array[i]-n.array[i];
      }
      geometry.morphAttributes.normal=attrs;
    }
    geometry.boundingSphere=new T.Sphere(new T.Vector3(-scale,2.6*scale,0),7.58*scale);
    const animal=new T.Mesh(geometry,mat);
    animal.name=kind+"-"+name;animal.userData.decorative=true;root.add(animal);
    surface.vertices.length=surface.uv.length=surface.idx.length=surface.tints.length=0;
    for(const target of surface.targets)target.length=0;
  }
  finish(body,"hide");
  finish(legs[0],"left-leg");finish(legs[1],"right-leg");
  root.children[0].userData.spineGrid={sides:28,pitch:29,rows:(torso.length-1)*7,phase:.5};
  for(const [i,leg] of legs.entries())root.children[i+1].userData.skinJoints=[{
    sides:14,pitch:15,base:0,phase:.5,side:leg.side,cut:8,x:.071*scale,radius:(rex?1.09:duck?.994:.873)*scale
  }];

  // Coefficients of a planar rotation minus identity. The two components
  // transform both the link vector and the surrounding skin. At the toes
  // the three offsets sum to the exact displacement requested by the path.
  function orient(weights,i,link,x,y){
    weights[i]=(link.dx*x+link.dy*y)/link.length2-1;
    weights[i+1]=(link.dx*y-link.dy*x)/link.length2;
  }
  // Pick the metatarsal angle from the available reach. On a downslope
  // or outside a bend, open the hock before straightening the knee. If
  // even the full chain is too short, lower the pelvis over both feet.
  const [upper,lower,metatarsal]=legs[0].links;
  const kneeReach=(Math.sqrt(upper.length2)+Math.sqrt(lower.length2))*.981;
  const heelLength=Math.sqrt(metatarsal.length2);
  const reach=kneeReach+heelLength;
  function hipLimit(target){
    const x=legs[0].foot+(target?.dx??0)/scale-upper.x;
    return .138+(target?.dy??0)/scale-upper.y+Math.sqrt(max(0,reach*reach-x*x));
  }
  function plant(leg,part,target,bob,sway,phase,walk){
    const {foot,links}=leg;
    const fold=ease(phase,.596,.719)*(1-ease(phase,.732,.922))*walk;
    const x=(target?.dx??0)/scale,y=(target?.dy??0)/scale+.154*fold;
    const [thigh,shin,heel]=links;
    const weights=part.morphTargetInfluences;
    const dx=foot+x-thigh.x,dy=.138+y-bob-thigh.y;
    const d=Math.hypot(dx,dy);
    const axis=Math.atan2(dx,-dy)-Math.atan2(heel.dx,-heel.dy);
    const bound=(d*d+heel.length2-kneeReach*kneeReach)/(2*d*heelLength);
    const spread=Math.acos(min(1,max(-1,bound)));
    const aim=.219*x-.187*fold+.35*(target?.roll??0);
    const tilt=max(axis-spread,min(axis+spread,aim));
    const heelX=heel.dx*cos(tilt)-heel.dy*sin(tilt);
    const heelY=heel.dy*cos(tilt)+heel.dx*sin(tilt);
    const hx=dx-heelX,hy=dy-heelY;
    // Circle intersection for the forward-facing knee.
    const d2=max(.001,hx*hx+hy*hy);
    const along=(d2+thigh.length2-shin.length2)/(2*d2);
    const normal=Math.sqrt(max(0,thigh.length2/d2-along*along));
    const kx=along*hx-normal*hy,ky=along*hy+normal*hx;
    orient(weights,0,thigh,kx,ky);
    orient(weights,2,shin,hx-kx,hy-ky);
    orient(weights,4,heel,heelX,heelY);
    weights[6]=(target?.dz??0)/scale-sway;
    weights[7]=.93*(target?.load??0)+.34*fold;
    weights[8]=fold;
    part.position.set(0,bob*scale,sway*scale);
  }
  function pose(seconds,reaction=0,motion={},instance=root){
    const t=seconds*(feather?1.7:twin?1.24:duck?.83:1);
    const r=min(1,max(0,reaction)),walk=motion.walk??0;
    const cycle=(motion.phase??0)*2*PI;
    const feed=(motion.feed??0)*(1-r);
    const alarm=(motion.alarm??0)*(1-r),focus=(motion.focus??0)*(1-r);
    const curve=motion.curve??0;
    const wave=sin(cycle-.29)*walk;
    const transfer=motion.weight??wave;
    const sway=-.163*transfer+.115*curve*walk;
    const left=motion.step?.((legs[0].foot+.20)*scale,legs[0].offset*scale,0);
    const right=motion.step?.((legs[1].foot+.20)*scale,legs[1].offset*scale,.5);
    const rise=walk*(-.051-.048*cos(2*cycle-.72))-.036*(motion.impact??0)-.081*feed;
    const bob=min(rise,hipLimit(left),hipLimit(right));
    const animal=instance.children[0],weights=animal.morphTargetInfluences;
    animal.position.set(0,bob*scale,sway*scale);
    weights[0]=.44*sin(.594*t)+.23*sin(.83*t+.29)+.10*r
      +.31*wave-.55*curve-.23*focus*(motion.look??0);
    const sniff=.10*cos(3.95*t+.31*sin(t))+.04*sin(2.41*t);
    weights[1]=(.19*sin(.79*t+.42)+.068*cos(1.81*t))*(1-feed)+.838*r
      +.64*alarm-.27*focus+feed*sniff-.085*walk*sin(2*cycle)+.125*(motion.impact??0);
    const yaw=(.132*sin(.612*t-.17)+.069*sin(.948*t+.368))*(1-.62*walk)
      +(.54*(motion.look??0)+.20*curve)*(1-.59*feed)-.067*wave+.12*(motion.survey??0);
    weights[2]=sin(yaw);weights[6]=cos(yaw)-1;
    weights[3]=.007+.011*max(0,sin(t*1.73))+.88*r+.036*focus
      +feed*(duck?.297:.061)*(motion.chew??.5);
    weights[4]=motion.breath??sin(t*1.83+.1);
    weights[5]=feed;
    weights[7]=.92*wave+.22*walk*cos(2*cycle);
    weights[8]=.38*sin(.67*t-1.71)+.24*walk*sin(cycle-1.21)-.49*curve+.156*r;
    weights[9]=motion.blink??0;
    weights[10]=transfer;
    const phase=motion.phase??0;
    plant(legs[0],instance.children[1],left,bob,sway,phase,walk);
    plant(legs[1],instance.children[2],right,bob,sway,(phase+.5)%1,walk);
  }
  pose(0);
  return {root,pose};
}
