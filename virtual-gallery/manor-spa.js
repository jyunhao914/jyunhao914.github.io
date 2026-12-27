// East wing in metres. Deck and interior are flush with the garden paths.
// One batch for the architecture and all planting, one for water and one
// for vapour. Surface motion shares a clock and stops with reduced motion.
const {sin,cos,PI}=Math,turn=2*PI;
const teak=0xb99a74,cedar=0x907352,ash=0xc8b590,brass=0xa5875e,iron=0x30312d;
const trav=0xeadcc4,slate=0x626358,cloth=0xfff1d2,lamp=0xffdd95,indigo=0x254544;

function stock(T){
  const pos=[],normal=[],uv=[],ink=[],surface=[],index=[];
  const v=new T.Vector3(),w=new T.Vector3(),n=new T.Vector3(),tone=new T.Color();
  function face(a,b,c,d,color,style=0,shine=0,print=false){
    const i=pos.length/3;
    v.fromArray(b).sub(w.fromArray(a));
    w.fromArray(d).sub(n.fromArray(a));
    n.crossVectors(v,w).normalize();tone.set(color);
    const u=print?1:v.length()*.56,t=print?1:w.length()*.56;
    const x=print?0:(a[0]+a[2])*.41,y=print?0:a[1]*.56;
    for(const p of [a,b,c,d]){
      pos.push(...p);normal.push(n.x,n.y,n.z);
      ink.push(tone.r,tone.g,tone.b);surface.push(style,shine);
    }
    uv.push(x,y,x+u,y,x+u,y+t,x,y+t);
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  function box(x,y,z,width,height,depth,color,style=0,shine=0,slope=0){
    const c=cos(slope)*width*.5,s=sin(slope)*width*.5;
    const a=cos(slope)*height*.5,b=sin(slope)*height*.5;
    const corners=t=>[[x-c+b,y-s-a,t],[x+c+b,y+s-a,t],[x+c-b,y+s+a,t],[x-c-b,y-s+a,t]];
    const f=corners(z+depth/2),r=corners(z-depth/2);
    face(...f,color,style,shine);face(r[1],r[0],r[3],r[2],color,style,shine);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face(f[j],f[i],r[i],r[j],color,style,shine);
    }
  }
  function tube(a,b,radius,color,style=0,shine=0,end=radius,count=8){
    const axis=new T.Vector3().fromArray(b).sub(v.fromArray(a)).normalize();
    const u=new T.Vector3().crossVectors(axis,Math.abs(axis.z)>.9?v.set(1,0,0):v.set(0,0,1)).normalize();
    const q=new T.Vector3().crossVectors(axis,u);
    const ring=(p,k,r)=>[p[0]+r*(u.x*cos(k)+q.x*sin(k)),p[1]+r*(u.y*cos(k)+q.y*sin(k)),p[2]+r*(u.z*cos(k)+q.z*sin(k))];
    let l=ring(a,0,radius),h=ring(b,0,end);
    for(let i=1;i<=count;i++){
      const ll=ring(a,turn*i/count,radius),hh=ring(b,turn*i/count,end);
      face(l,ll,hh,h,color,style,shine);face(h,hh,b,b,color,style,shine);l=ll;h=hh;
    }
  }
  const pole=(x,y,z,r,h,c,style,shine,end,count)=>tube([x,y,z],[x,y+h,z],r,c,style,shine,end,count);
  // Cotton upholstery rounds over its welt. The tilt also carries
  // the seam around the raised backrest.
  function cushion(x,y,z,w,h,d,angle,color){
    const a=cos(angle),b=sin(angle),radius=h*.46;
    const at=(u,t,v)=>[x+a*u-b*t,y+b*u+a*t,z+v];
    const contour=(inset,t)=>{
      const row=[];
      for(const [u,v,k] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]]){
        for(let i=0;i<=3;i++){
          const theta=PI*(k+i/3)/2;
          row.push(at((w*.5-radius)*u+cos(theta)*(radius-inset),t,(d*.5-radius)*v+sin(theta)*(radius-inset)));
        }
      }
      return row;
    };
    let prev=contour(radius,-h*.5);
    for(const [inset,t] of [[.22*radius,-.37],[0,-.1],[0,.08],[.23*radius,.38],[radius,.5]]){
      const next=contour(inset,t*h);
      for(let i=0;i<prev.length;i++){
        const j=(i+1)%prev.length;
        face(prev[i],next[i],next[j],prev[j],t===.08?0xe2d4ba:color,6,.149);
      }
      prev=next;
    }
    face(prev[0],prev[12],prev[8],prev[4],color,6,.19);
    const base=contour(radius,-h*.5);
    face(base[0],base[4],base[8],base[12],color,6,.06);
  }
  function geometry(){
    const g=new T.BufferGeometry();
    for(const [name,array,size] of [["position",pos,3],["normal",normal,3],["uv",uv,2],["pigment",ink,3],["finish",surface,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,size));
    g.setIndex(index);
    return g;
  }
  return {face,box,tube,pole,cushion,geometry};
}

function signs(T){
  const sheet=document.createElement("canvas");
  sheet.width=1024;sheet.height=256;
  const c=sheet.getContext("2d");
  c.textAlign="center";c.fillStyle="#19312f";c.fillRect(0,0,1024,256);
  c.strokeStyle="#d6b781";c.lineWidth=3;c.strokeRect(10,10,1004,236);
  c.fillStyle="#f7dca4";c.font='600 125px "Songti TC","Noto Serif TC",serif';
  c.fillText("松  風  湯  屋",512,144);
  c.font="40px Georgia,serif";c.fillText("P I N E   S P R I N G S",512,211);
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

function shadeMap(T){
  const sheet=document.createElement("canvas");
  sheet.width=512;sheet.height=768;
  const c=sheet.getContext("2d");c.fillStyle="white";c.fillRect(0,0,512,768);
  c.scale(512/22,768/33);c.translate(-133,26);
  function contact(x,z,w,d,opacity=.72){
    c.save();c.translate(x,z);c.scale(w,d);
    const g=c.createRadialGradient(0,0,.12,0,0,1);
    g.addColorStop(0,"rgba(0,0,0,"+opacity+")");g.addColorStop(.56,"rgba(0,0,0,"+opacity*.72+")");
    g.addColorStop(1,"rgba(0,0,0,0)");
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  const texture=new T.CanvasTexture(sheet);
  texture.flipY=false;
  return {contact,texture};
}

// The hot spring has an open south colonnade. Leave the central aisle
// and both sides of the stone bath free for the visitor to walk through.
function spring(s){
  const {box,face,tube,pole,wall,contact,planter}=s;
  box(143,3.56,-22,15.65,.32,7.82,iron,0,.05);
  box(143,3.736,-22,15.26,.05,7.51,brass,3);
  box(143,3.645,-22,16.15,.075,8.16,iron,0,.06);
  for(let j=-18;j<=18;j++){
    box(143+j*.421,3.474,-18.18,.09,.123,.73,ash,2,.13);
    box(143+j*.421,3.474,-17.80,.082,.11,.037,iron,0,.13);
  }
  box(143,3.86,-22,14.96,.201,7.29,0x4b4d44,1);
  for(let i=0;i<=40;i++)box(135.6+i*.37,3.97,-22,.037,.045,7.29,iron);
  box(143,3.35,-22,15.38,.116,7.59,teak,2,.18);
  for(let i=0;i<27;i++)box(143,3.258,-25.57+i*.274,15.18,.08,.233,cedar,2,.24);
  for(const z of [-25.55,-18.58]){
    box(143,3.103,z,14.72,.23,.34,cedar,2,.26);
    box(143,2.975,z,14.55,.03,.26,brass,3,.24);
    box(143,2.946,z,14.49,.025,.041,lamp,5);
    for(const dx of [-7,-2.94,2.94,7]){
      const x=143+dx;
      wall(x,z,.36,.36,3.28);
      box(x,1.57,z,.298,3.14,.298,teak,2,.24);
      box(x,.192,z,.358,.386,.358,slate,1,.12);
      box(x,.402,z,.341,.043,.341,brass,3,.24);
      contact(x,z,.52,.48);
    }
  }
  for(const side of [-1,1]){
    const x=143+side*7;
    wall(x,-22,.25,6.81,2.9);
    box(x,.25,-22,.22,.5,6.73,slate,1,.2);
    for(let j=0;j<41;j++)box(x,1.84,-25.2+j*.158,.17,2.69,.094,teak,2,.17);
    for(const z of [-24.4,-21.2,-19.4]){
      const a=143+6.43*side;
      pole(a,2.59,z,.016,.69,iron);
      pole(a,1.86,z,.182,.74,cloth,5,1,.182,14);
      for(let i=0;i<=6;i++)pole(a,1.86+i*.12,z,.19,i===0||i===6?.035:.009,cedar,2,.26,.19,14);
    }
    const screen=143+4.97*side;
    wall(screen,-25.46,3.9,.34,3.19);
    box(screen,1.53,-25.46,3.85,3.06,.284,0x655f51,1,.28);
    for(let i=0;i<15;i++)box(screen-1.84+i*.26,1.55,-25.264,.1,2.93,.123,teak,2,.36);
    // Linen drapes frame the opening, hemmed with an ivory stripe.
    box(screen,2.764,-18.58,3.76,.05,.06,brass,3);
    for(let i=0;i<5;i++){
      const a=screen+(i-2)*.758;
      box(a,2.27,-18.59,.739,.954,.03,i%2?0x324845:indigo,6,.45);
      box(a,1.834,-18.57,.739,.018,.013,cloth,6,.32);
    }
    planter(screen,-19.56,.5,1.27);
    // Slatted hinoki benches with neatly stacked cotton towels.
    wall(screen,-22.98,.69,3.04,.49);contact(screen,-22.98,.71,2.4);
    for(let j=-2;j<=2;j++)box(screen+j*.135,.473,-22.98,.121,.06,3.04,ash,2,.26);
    for(const z of [-24.15,-21.81])box(screen,.224,z,.576,.446,.094,cedar,2,.15);
    for(let k=0;k<3;k++)box(screen,.537+.069*k,-23.83,.449,.065,.651,cloth,6,.29);
  }
  // Stone trough and perimeter drench lights. The open slot in the
  // rear wall borrows trees and ridgelines from outside the spa.
  wall(143,-25.48,5.67,.32,1.03);
  box(143,.5,-25.48,5.67,1,.32,slate,1,.2);
  box(143,1.02,-25.48,5.65,.19,.39,teak,2,.3);
  for(const dx of [-1.46,1.46]){
    box(143+dx,2,-25.48,.053,2.1,.074,cedar,2,.23);
    // Short sliding lattice wings frame, rather than fill, the garden outlook.
    const side=Math.sign(dx);
    for(let i=0;i<=5;i++)box(143+side*(1.54+.233*i),2.028,-25.367,.026,1.85,.047,teak,2,.22);
    for(let i=0;i<=5;i++)box(143+side*2.125,1.135+.351*i,-25.356,1.217,.026,.066,teak,2,.29);
    box(143+dx,.84,-24.84,.29,.18,1.2,ash,2,.31);
    for(const a of [-.135,.135])box(143+dx+a,.983,-24.84,.032,.132,1.2,teak,2,.27);
    // A gently narrowing sheet accelerates from each wooden spout.
    const outlet=t=>[143+dx,.912-.62*t*t,-24.25+.29*t];
    for(let i=0;i<7;i++)
      tube(outlet(i/7),outlet((i+1)/7),.073-.006*i,0xcee7d8,11,.22,.067-.006*i);
  }
  wall(143,-22.83,6.63,4.32,.43);
  contact(143,-22.83,5.05,3.39);
  box(143,.14,-22.83,6.63,.28,4.32,slate,1,.12);
  for(const side of [-1,1]){
    // Back the coping joints: water must not show through narrow grout
    // seams when the camera is lowered to the height of the rim.
    box(143,.352,-22.83+side*1.998,6.68,.164,.383,slate,1,.06);
    box(143+3.157*side,.352,-22.83,.377,.164,3.6,slate,1,.06);
    for(let i=0;i<8;i++)box(143+(i-3.5)*.84,.36,-22.83+side*1.998,.831,.173,.395,0x9d9a84,1,.19);
    for(let i=0;i<5;i++)box(143+3.157*side,.36,-22.83+(i-2)*.72,.398,.173,.711,0x9d9a84,1,.18);
    box(143,.27,-22.83+side*2.17,6.52,.026,.02,lamp,5);
  }
  box(143,2.884,-18.37,2.42,.67,.128,cedar,2,.21);
  face([141.84,2.593,-18.3],[144.16,2.593,-18.3],[144.16,3.175,-18.3],[141.84,3.175,-18.3],0xffffff,7,.62,true);
}

function poolBar(s){
  const {box,tube,pole,wall,contact,planter,rand}=s;
  box(152.43,3.49,-14.43,4.97,.269,7.53,iron);
  box(152.42,3.355,-14.43,4.91,.051,7.45,brass,3);
  for(let k=0;k<26;k++)box(152.44,3.264,-17.97+k*.284,4.8,.124,.22,teak,2,.31);
  wall(154.62,-14.48,.42,7.22,3.46);
  box(154.62,1.68,-14.48,.42,3.36,7.22,cedar,2,.22);
  for(const side of [-1,1]){
    const z=-14.46+3.38*side;
    box(150.48,1.6,z,.24,3.2,.24,teak,2,.27);wall(150.48,z,.25,.25,3.26);
    for(const x of [153.16,154.27]){
      box(x,1.6,z,.139,3.2,.13,cedar,2,.25);
      wall(x,z,.139,.13,3.27);
    }
    for(let k=0;k<15;k++)box(154.28-.124*k,1.58,z,.071,3.12,.121,teak,2,.16);
    wall(153.46,z,1.86,.13,3.14);
    planter(151.39,z,.43,.94);
  }
  const z0=-14.41;
  box(154.36,1.85,z0,.155,2.8,5.24,0x373b32,0,.15);
  box(154.01,.45,z0,.66,.9,5.4,cedar,2,.12);
  for(let k=0;k<4;k++){
    const y=.96+k*.53;
    box(154.04,y,z0,.788,.075,5.54,ash,2,.33);
    box(154.253,y+.237,z0,.02,.424,5.27,0xbd9459,0,.64);
    box(154.223,y+.427,z0,.03,.022,5.27,lamp,5);
    for(let j=-2;j<=2;j++){
      const z=z0+j*1.02;
      box(154.062,y+.271,z-.516,.464,.531,.048,ash,2,.38);
      const tint=[0x2e523e,0x7b4932,0xc1cbbe,0x352f27,0x575e45][(k+2+j)%5];
      for(let b=-2;b<=2;b++){
        const a=z+b*.127,h=.19+rand()*.1;
        pole(153.91,y+.043,a,.052,h,tint,0,.42,.052,6);
        pole(153.91,y+.043+h,a,.052,.06,tint,0,.41,.021,6);
        pole(153.91,y+.103+h,a,.021,.072,brass,3,.32,.021,6);
        pole(153.91,y+.111,a,.053,.094,(k+j)%2?cloth:indigo,0,.35,.053,6);
      }
    }
  }
  wall(151.92,z0,.972,5.54,1.12);
  box(151.92,.49,z0,.74,.98,5.35,cedar,2,.13);
  for(let j=-36;j<=36;j++)box(151.525,.532,z0+j*.073,.071,.882,.041,teak,2,.27);
  for(const y of [.083,.965])box(151.49,y,z0,.06,.026,5.32,lamp,5);
  box(151.89,1.053,z0,.991,.127,5.54,trav,1,.38);
  contact(151.89,z0,.881,4.15,.79);
  for(const dz of [-1.82,-.61,.61,1.82]){
    const z=z0+dz;
    wall(150.77,z,.49,.49,.783);
    contact(150.77,z,.52,.52,.84);
    pole(150.77,.01,z,.22,.04,iron,0,.11,.22,14);
    pole(150.77,.05,z,.042,.654,brass,3,.22);
    pole(150.77,.68,z,.219,.08,ash,2,.21,.238,18);
    pole(150.77,.761,z,.236,.079,indigo,6,.23,.224,18);
    tube([150.77,.283,z],[150.57,.283,z],.018,brass,3,.34);
    tube([150.57,.283,z-.116],[150.57,.283,z+.116],.018,brass,3,.34);
    pole(151.72,2.58,z,.01,.73,brass,3);
    pole(151.72,2.317,z,.223,.326,0xb78d57,3,.52,.071,14);
    pole(151.72,2.255,z,.071,.14,cloth,5);
    pole(151.71,1.119,z,.134,.019,indigo,0,.24,.134,16);
    pole(151.71,1.138,z,.049,.17,dz>0?0xe5a961:0xb7663f,0,.45,.062,12);
    pole(151.71,1.308,z,.061,.011,0xf9d573,0,.3,.061,12);
    tube([151.71,1.29,z],[151.735,1.405,z+.027],.004,0x564936);
  }
}

function lounging(s){
  const {box,face,tube,pole,cushion,wall,contact}=s;
  // Paired wheeled chaise longues. Keep clear ahead of the headrests
  // so a seated visitor can stand up directly using the walking controls.
  for(const z0 of [-9.35,-4.3,.85]){
    const x=135.34;
    wall(x,z0,.47,.47,.49);
    pole(x,0,z0,.044,2.85,teak,2,.17,.035,12);
    pole(x,2.981,z0,.061,.108,brass,3,.14,.032);
    pole(x,.023,z0,.273,.433,0x86705d,2,.18,.181,18);
    pole(x,.467,z0,.365,.051,teak,2,.24,.365,22);
    // Tea and folded hand towels under the parasol.
    for(const side of [-1,1]){
      const dz=z0+side*.134;
      pole(x+.124,.496,dz,.093,.035,slate,1,.19);
      pole(x+.124,.531,dz,.046,.097,cloth,6,.23,.064);
      pole(x+.124,.628,dz,.058,.004,0x806532,0,.17);
      tube([x-.147,.601,dz-.102],[x-.147,.601,dz+.097],.073,cloth,6,.21,.073,12);
    }
    const tip=(rho,theta,h)=>[x+rho*cos(theta),h,z0+rho*sin(theta)];
    for(let j=0;j<12;j++){
      const a=j*turn/12,b=(j+1)*turn/12;
      const arm=tip(2.033,a,2.189);
      tube([x,2.83,z0],arm,.018,teak,2,.23,.013,5);
      tube([x,2.13,z0],tip(.783,a,2.58),.013,teak,2,.16,.013,5);
      // Radial seams and a scalloped, banded valance.
      for(let k=0;k<4;k++){
        const u=a+(b-a)*k/4,v=a+(b-a)*(k+1)/4;
        const edge=(p,h)=>tip(2.037-.053*sin(12*p/2)**2,p,h-.043*Math.abs(sin(6*p)));
        face(tip(.04,u,3),tip(.04,v,3),edge(v,2.23),edge(u,2.23),j%2?0xfff3d2:0xf6e4c2,6,.16);
        for(const [top,bottom,c] of [[2.23,2.16,cloth],[2.16,2.132,indigo],[2.132,2.11,cloth]]){
          face(edge(u,bottom),edge(v,bottom),edge(v,top),edge(u,top),c,6,.21);
        }
      }
    }
    for(const sign of [-1,1]){
      const z=z0+sign*1.1;
      contact(135.42,z,1.66,.67,.88);
      wall(134.42,z,.215,.826,.83);
      for(const side of [-1,1]){
        const lane=z+side*.352;
        box(135.39,.314,lane,2.031,.091,.084,teak,2,.07);
        for(const dx of [-.813,.812])box(135.39+dx,.147,lane,.073,.291,.074,cedar,2,.04);
        tube([134.55,.111,lane-.047],[134.55,.111,lane+.047],.108,iron,0,.06,.108,14);
        box(134.846,.566,lane,.859,.074,.084,teak,2,.14,-.56);
      }
      cushion(135.797,.408,z,1.236,.153,.812,0,cloth);
      cushion(134.87,.632,z,.879,.132,.805,-.56,cloth);
      cushion(134.697,.889,z,.334,.127,.66,-.56,0xf1ebda);
      for(const side of [-1,1]){
        const q=z+side*.436;
        box(135.495,.602,q,.722,.044,.057,teak,2,.19);
        for(const dx of [-.305,.305])box(135.495+dx,.451,q,.041,.295,.046,brass,3,.08);
      }
      box(136.05,.493,z,.562,.019,.832,indigo,6,.22);
      for(const side of [-1,1]){
        box(136.05,.374,z+side*.421,.562,.247,.017,indigo,6,.19);
        for(const dx of [.18,.225])box(136.05+side*dx,.505,z,.016,.008,.839,ash,6,.27);
      }
    }
  }
}

function swimming(s){
  const {box,tube,pole,wall,contact}=s;
  wall(144,-4,10,16,.18);
  for(const side of [-1,1]){
    const x=144+side*5.24,z=-4+side*8.24;
    for(let k=0;k<16;k++)box(x,.008,k-11.5,.466,.025,.99,trav,1,.14);
    for(let k=0;k<11;k++)box(144+k-5,.008,z,.989,.025,.466,trav,1,.14);
    box(x+side*.287,.004,-4,.065,.006,17,0x71624c);
    box(144,.004,z+side*.287,11,.006,.065,0x71624c);
    for(let k=0;k<6;k++)box(x-side*.234,.019,-10.6+k*2.64,.014,.012,.32,lamp,5);
  }
  // Stainless pool ladder bent around the coping.
  for(const z of [1.41,2.04]){
    pole(149.53,.03,z,.029,.592,0xc5bda2,3,.13);
    let p=[149.53,.622,z];
    for(let i=1;i<=12;i++){
      const a=i*PI/12,q=[149.172+.358*cos(a),.622+.358*sin(a),z];
      tube(p,q,.029,0xc5bda2,3,.15);p=q;
    }
    pole(148.814,.01,z,.029,.618,0xc5bda2,3,.14);
    contact(149.53,z,.26,.092);
    pole(149.53,.018,z,.087,.032,iron);
  }
  wall(149.319,1.72,.538,.709,1.01);
}

function planting(s){
  const {box,pole,tube,face,rand,wall,contact}=s;
  const broad=[0x325935,0x5a8339,0x345824,0x71913a,0x356637];
  function bush(x,y,z,size){
    for(let i=0;i<23;i++){
      const a=2.4*i,r=size*(.23+rand()*.72),h=size*(1.46-.82*r/size)*(.84+rand()*.3);
      const point=(t,w,bend=0)=>[x+cos(a)*r*t*t-sin(a)*w,y+h*(t*1.62-t*t*.74)-bend,z+sin(a)*r*t*t+cos(a)*w];
      for(const side of [-1,1]){
        let last=point(0,0),out=last;
        for(let j=1;j<=4;j++){
          const t=j/4,b=sin(PI*t)*size*.109;
          const next=point(t,0),edge=point(t,b*side,.36*b);
          face(last,next,edge,out,broad[(i+(side>0?1:0))%5],8,j*.033);
          last=next;out=edge;
        }
      }
    }
  }
  function planter(x,z,r,size){
    wall(x,z,r*2,r*2,1);
    contact(x,z,r*1.64,r*1.64);
    pole(x,0,z,r*.7,.72,0xa69579,1,.16,r,16);
    pole(x,.715,z,r*1.03,.068,0xb8a888,1,.18,r*1.03,16);
    pole(x,.779,z,r*.91,.009,0x312218,0,.15,r*.91,16);
    bush(x,.75,z,size);
  }
  function palm(x,z,h,r){
    contact(x,z,1.3,1.6);
    wall(x,z,.87,.87,h);
    const curl=rand()*.54;
    const trunk=t=>[x-curl*t*t,t*h-.04,z+.32*sin(t*PI)];
    for(let i=0;i<20;i++)
      tube(trunk(i/20),trunk((i+1)/20),.202-i*.004,i%2?0x846348:0x965e40,2,.04,.181-i*.004);
    const [u,y,v]=trunk(1);
    for(let j=0;j<14;j++){
      const a=j*2.4,span=r*(.67+.33*rand()),k=1.34-j*.146;
      const leaf=(t,w,l)=>[u+span*t*cos(a)-w*sin(a),y+(3.34*t*(1-t)+t*k-l)*span*.51,v+span*t*sin(a)+w*cos(a)];
      const base=j<6?0x74a43a:0x385c28;
      for(let i=0;i<22;i++){
        const t=i/22,s=(i+1)/22,width=.32*span*sin(PI*(.09+t*.91))**.78;
        const mid=leaf(t,0,0),tip=leaf(s,0,0);
        face(mid,tip,leaf(s,.035,.013),leaf(t,.035,.013),base,8,.03);
        for(const side of [-1,1]){
          const reach=width*(.78+.29*rand())*side;
          const c=leaf(t+.1,reach*.59,.066),d=leaf(t+.18,reach,.24+.14*rand());
          const lime=j<6?0x7b9f4a:0x567432;
          face(mid,leaf(t+.037,0,0),leaf(t+.132,reach*.57,.086),c,i%3?base:lime,8,.035);
          face(c,leaf(t+.132,reach*.57,.086),d,d,i%3?lime:base,8,.04);
        }
      }
    }
  }
  // Border walls double as indirect lights along the terrace.
  wall(154.82,-1.77,.31,16.84,1.09);
  box(154.82,.484,-1.77,.29,.97,16.88,slate,1,.07);
  box(154.82,.981,-1.77,.337,.116,16.88,teak,2,.19);
  box(154.645,.922,-1.77,.019,.024,16.88,lamp,5);
  wall(153.15,-1.74,3.07,16.53,.413);
  box(153.15,.175,-1.74,3.07,.36,16.52,teak,2,.12);
  box(153.15,.354,-1.74,2.87,.031,16.32,0x36291b);
  for(let j=0;j<14;j++)bush(152.5+.54*rand(),.352,-9.23+1.12*j,.88+.47*rand());
  for(const [z,h,r] of [[-7.44,5.82,1.69],[-3.13,4.64,1.72],[1.12,6.14,1.7],[4.55,4.33,1.63]])palm(153.09,z,h,r);
  for(const x of [134.53,137.5,141.4,145.6,149.76]){
    planter(x,5.95,.487,.945);
    pole(x+.81,0,5.98,.11,.71,iron,0,.11);
    pole(x+.81,.716,5.98,.128,.188,lamp,5);
    pole(x+.81,.9,5.98,.149,.047,iron);
    wall(x+.81,5.98,.25,.25,.95);
  }
  for(const side of [-1,1]){
    planter(143+side*8.19,-20.6,.585,1.35);
    planter(143+side*3.79,-24.764,.353,.78);
  }
  return planter;
}

const common=`
  uniform vec3 gardenSky,gardenRay,gardenSun;
  uniform float gardenNight,gardenSunPower,gardenAmbient,spaTime;
  varying vec3 localSpa,eyeSpa,normSpa;
  varying vec2 stSpa;
  varying vec2 kindSpa;
  varying vec3 inkSpa;
`;
const vertex=`
  attribute vec2 finish;
  attribute vec3 pigment;
  void main(){
    vec3 p=position;
    if(finish.x==8.)p.x+=sin(spaTime*1.27+p.z*.93+p.x*.54)*clamp(p.y-1.,0.,4.)*.013;
    localSpa=p;normSpa=normal;stSpa=uv;kindSpa=finish;inkSpa=pigment;
    vec4 worldSpa=modelMatrix*vec4(p,1.);
    eyeSpa=cameraPosition-worldSpa.xyz;
    vec4 mvPosition=viewMatrix*worldSpa;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const colour=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
`;
const opaque=`
  uniform sampler2D spaWood,spaStone,spaMask,spaSign;
  float enclosure(vec2 v,vec2 center,vec2 radius){
    vec2 a=abs(v-center)-radius;
    return 1.-smoothstep(-.061,.061,max(a.x,a.y));
  }
  float repeatZ(float z){
    vec3 d=abs(z-vec3(-9.35,-4.3,.85));
    return min(d.x,min(d.y,d.z));
  }
  float joint(vec2 cell){
    vec2 edge=abs(fract(cell+.5)-.5)/max(fwidth(cell),vec2(.00001));
    return mix(.54,1.,smoothstep(.03,.96,min(edge.x,edge.y)));
  }
  void main(){
    vec3 albedo=inkSpa;
    vec2 pos=localSpa.xz;
    vec3 n=gl_FrontFacing?normSpa:-normSpa;
    float y=localSpa.y,kind=kindSpa.x;
    float dark=1.,shadow=0.;
    float spring=enclosure(pos,vec2(143.,-22.),vec2(7.79,3.93));
    float drinks=enclosure(pos,vec2(152.43,-14.43),vec2(2.45,3.71));
    float roof=max(spring,drinks)*(1.-smoothstep(3.2,3.5,y));
    float lamp=kindSpa.y;
    vec2 trace=pos+gardenRay.xz*max(3.4-y,0.)/max(.17,gardenRay.y);
    shadow=max(enclosure(trace,vec2(143.,-22.),vec2(7.79,3.93)),
               enclosure(trace,vec2(152.43,-14.43),vec2(2.45,3.71)));
    vec2 shade=pos+gardenRay.xz*max(2.52-y,0.)/max(.24,gardenRay.y);
    if(y<2.1)shadow=max(shadow,1.-smoothstep(1.9,2.21,length(vec2(shade.x-135.34,repeatZ(shade.y)))));
    if(kind==1.){
      albedo*=.36+.91*texture2D(spaStone,stSpa).rgb;
    }else if(kind==2.){
      vec3 hinoki=texture2D(spaWood,stSpa).rgb;
      albedo*=.33+1.17*mix(hinoki,vec3(dot(hinoki,vec3(.31,.57,.12))),.32);
      albedo*=1.-.32*roof*exp(-abs(3.05-y)*3.);
      albedo*=1.-.18*spring*exp(-abs(.46-y)*6.);
    }else if(kind==4.){
      vec2 cell=vec2(pos.x*.89,pos.y*1.51);
      bool deck=(pos.x<138.34 && pos.y<4.53 && pos.y> -12.55) ||
                (pos.x>149.71 && pos.y<4.53 && pos.y> -10.);
      if(deck){
        cell=vec2(pos.x*.38,5.58*pos.y);
        cell.x+=.43*floor(cell.y);
        albedo=vec3(.42,.293,.176)*(.42+texture2D(spaWood,pos*vec2(.63,.52)).rgb);
      }else{
        albedo=mix(albedo,vec3(.32,.307,.25),spring)*(.47+.79*texture2D(spaStone,pos*.49).rgb);
      }
      albedo*=joint(cell)*(.92+.14*fract(dot(floor(cell),vec2(.224,.671))));
      dark=texture2D(spaMask,(pos-vec2(133.,-26.))/vec2(22.,33.)).r;
      vec2 palm=pos+gardenRay.xz*4.48/max(.23,gardenRay.y);
      vec2 crown=vec2(palm.x-152.92,mod(palm.y+1.07,4.15)-2.075);
      float s=abs(sin(atan(crown.x,crown.y)*7.));
      shadow=max(shadow,.65*s*(1.-smoothstep(.88,2.39,length(crown))));
      vec2 bank=abs(pos-vec2(144.,-4.))-vec2(5.,8.);
      lamp+=gardenNight*(.22*exp(-length(max(bank,vec2(0.)))*1.54)+.15*drinks+.19*spring+
        .14*exp(-abs(pos.y-5.98))+.092*exp(-abs(pos.x-135.)));
    }else if(kind==6.){
      albedo*=.85+.31*texture2D(spaStone,stSpa*3.).r;
    }else if(kind==7.)albedo=texture2D(spaSign,stSpa).rgb;
    vec3 sky=mix(vec3(.8,.875,.98),gardenSky,.36)*gardenAmbient;
    float sun=max(0.,dot(gardenRay,n));
    if(kind==8.)sun=.28+.73*abs(dot(gardenRay,n));
    float strength=(1.-.89*shadow)*gardenSunPower*(1.-.78*gardenNight);
    vec3 light=sky*(.54+.21*n.y)*(1.-.46*roof)*(1.-.79*gardenNight)+
               strength*.86*sun*gardenSun;
    if(y>.012 && kind!=1.)light*=.58+.42*smoothstep(.0,.57,y);
    lamp+=roof*(.087+.19*gardenNight)+.042*gardenNight;
    if(kind==8.){
      // Light foliage from the shielded luminaires on the low sidewall.
      float leafGlow=exp(-abs(pos.x-154.)*.85-abs(y-.84)*.33);
      lamp+=gardenNight*(.16+.75*leafGlow);
    }
    if(kind==3.){
      vec3 ray=reflect(-normalize(eyeSpa),n);
      lamp+=.72*pow(max(dot(ray,gardenRay),.0),16.)*strength+.18*abs(ray.y);
    }
    vec3 lit=albedo*(light+vec3(1.,.719,.421)*lamp)*dark;
    if(kind==5.)lit=inkSpa*(1.39+gardenNight);
    if(kind==11.){
      float glimmer=sin(32.*localSpa.y+spaTime*12.+27.*localSpa.x)*sin(17.*localSpa.y+spaTime*9.);
      lit+=vec3(.16,.22,.23)*(.68+.55*glimmer+.43*abs(n.x));
    }
    gl_FragColor=vec4(lit,1.);
`+colour+"}";

const ripples=`
  uniform sampler2D spaSky;
  float network(vec2 p,float t){
    float a=sin(5.1*p.x+sin(4.1*p.y-t)+t);
    float b=sin(4.8*p.y+sin(4.9*p.x+t)-t*.72);
    float c=sin(3.4*(p.x+p.y)+a-b-t*.45);
    return pow(max(.0,1.-abs(a+b*.78+c*.54)),7.);
  }
  void main(){
    bool hot=kindSpa.x==10.;
    vec3 v=normalize(eyeSpa);
    vec2 p=localSpa.xz-(hot?vec2(143.,-22.83):vec2(144.,-4.));
    vec2 edge=hot?vec2(2.98,1.81):vec2(5.008,8.008);
    float t=spaTime;
    vec2 bend=sin(6.12*p+sin(3.41*p.yx+t*.83)+t*1.32)+
      .44*sin(11.51*p.yx-t*2.03+1.34*vec2(p.x+p.y,p.x-p.y))+
      .28*sin(19.38*p+t*1.73+p.yx*9.2);
    float fall=length(vec2(abs(p.x)-1.46,p.y+1.13));
    if(hot)bend+=2.2*sin(44.*fall-t*9.)*exp(-fall*1.84);
    vec3 n=normalize(vec3(bend.x*.045,1.,bend.y*.033));
    vec3 r=reflect(-v,n),q=refract(-v,n,.752);
    // Follow the refracted ray to the first mosaic-lined side or floor.
    vec2 gap=(edge-p*sign(q.xz))/max(abs(q.xz),vec2(.0001));
    float travel=min((hot?.56:1.52)/max(.001,-q.y),min(gap.x,gap.y));
    vec2 lower=p+q.xz*travel;
    float depth=travel*-q.y;
    vec2 tile=lower;
    if(travel==gap.x)tile.x+=depth;
    if(travel==gap.y)tile.y+=depth;
    tile*=hot?3.2:7.6;
    vec2 seam=abs(fract(tile)-.5)/max(fwidth(tile),vec2(.001));
    float grout=smoothstep(.0,.58,min(seam.x,seam.y));
    float tint=.86+.19*fract(dot(floor(tile),vec2(.414,.71)));
    float sun=1.-gardenNight;
    float radiance=network(lower,t*.63)*.27+network(lower*.57+t*.094,-t*.52)*.16;
    vec3 bed=(hot?vec3(.26,.41,.32):vec3(.09,.59,.66))*(.89+.11*grout)*tint;
    vec3 body=bed*exp(-travel*vec3(.84,.473,.414))+
        vec3(.009,.148,.154)*(1.-exp(-travel*.8));
    body*=.73+.66*sun*gardenSunPower+radiance*1.84;
    if(!hot){
      float lights=length(vec2(5.-abs(p.x),mod(p.y+7.92,2.64)-1.32));
      body+=gardenNight*vec3(.12,.59,.53)*exp(-lights*1.91);
      body*=mix(.54,1.,smoothstep(.06,.63,min(5.-abs(p.x),8.-abs(p.y))));
    }else{
      body*=.69;
      body+=vec3(.26,.249,.117)*exp(-fall*1.056)+vec3(.8)*exp(-fall*12.)*(1.+bend.y*.54);
    }
    vec2 uv=vec2(fract(atan(r.z,-r.x)/6.283185),asin(clamp(r.y,-1.,1.))/3.141593+.5);
    vec3 sky=texture2D(spaSky,uv).rgb*gardenAmbient;
    sky=mix(sky,gardenSky,smoothstep(.13,.42,r.y)*.71)*(.18+.87*sun);
    float tN=((hot?-2.63:-14.5)-p.y)/min(-.001,r.z);
    vec2 hit=vec2(p.x+tN*r.x,tN*r.y);
    if(r.z<0. && abs(hit.x)<7.74 && hit.y<3.67){
      float slats=smoothstep(.29,.37,abs(fract(hit.x*3.4)-.5));
      sky=mix(vec3(.102,.069,.038),vec3(.262,.172,.098),slats);
      if(hit.y>3.18)sky*=.27;
      if(abs(hit.y-2.91)<.084)sky=vec3(1.,.742,.48);
    }
    if(hot && r.y>.38)sky=vec3(.21,.12,.057);
    float f=.084+.86*pow(1.-clamp(dot(n,v),0.,1.),4.1);
    float glint=pow(max(0.,dot(r,gardenRay)),320.)*gardenSunPower;
    gl_FragColor=vec4(mix(body,sky,f)+(hot?.04:1.38)*glint*gardenSun,1.);
`+colour+"}";

const vapour=`
  uniform sampler2D spaStone;
  void main(){
    vec2 uv=stSpa;
    float t=spaTime*.076+kindSpa.y;
    uv.x+=sin(t*6.1+uv.y*3.2)*uv.y*.079;
    float body=smoothstep(.0,.17,uv.y)*(1.-smoothstep(.15,1.,uv.y))*
      smoothstep(.0,.26,uv.x)*(1.-smoothstep(.69,1.,uv.x));
    vec2 flow=vec2(uv.x*.68,uv.y*.4-t);
    float m=texture2D(spaStone,flow).r+texture2D(spaStone,flow.yx*1.41).r;
    gl_FragColor=vec4(mix(vec3(.93,.947,.91),vec3(.68,.56,.4),gardenNight),body*clamp(.32*m-.213,0.,.26)*(.69+.31*sin(16.*uv.x+5.*uv.y+sin(7.*uv.y-t*6.)+4.*t)));
`+colour+"}";

export function manorSpa(T,root,kit){
  const {materials,textures,daylight,stone,grain,surroundings,barrier}=kit;
  let seed=914;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const sign=signs(T),mask=shadeMap(T);
  textures.push(sign,mask.texture);
  const timer={value:0};
  const shared={...daylight.uniforms,spaTime:timer,spaStone:{value:stone},spaWood:{value:grain},
    spaSky:{value:surroundings},spaSign:{value:sign},spaMask:{value:mask.texture}};
  const group=new T.Group();
  group.name="manor-east-spa";root.add(group);
  function attach(name,g,shader,mist=false){
    const m=new T.ShaderMaterial({
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...shared},fog:true,
      side:T.DoubleSide,transparent:mist,depthWrite:!mist,
      vertexShader:"#include <fog_pars_vertex>\n"+common+vertex,
      fragmentShader:"#include <fog_pars_fragment>\n"+common+shader
    });
    m.forceSinglePass=true;m.name=name;materials.push(m);
    const mesh=new T.Mesh(g,m);
    mesh.name=name;mesh.raycast=()=>{};group.add(mesh);
  }
  const s=stock(T);
  Object.assign(s,{rand,contact:mask.contact,wall:barrier});
  s.box(144,-.082,-9.5,22,.164,33,trav,4);
  s.planter=planting(s);
  spring(s);poolBar(s);lounging(s);swimming(s);
  attach("spa-terrace",s.geometry(),opaque);
  const wet=stock(T),mist=stock(T);
  for(const [x,z,y,w,d,type] of [[144,-4,.008,5.006,8.006,9],[143,-22.83,.331,2.98,1.819,10]])
    wet.face([x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d],0xffffff,type);
  for(let i=0;i<7;i++){
    const x=143+(i%3-1)*1.39,z=-23.95+.39*i,h=1.36+rand()*.75;
    mist.face([x-1.39,.317,z],[x+1.39,.317,z+.6],[x+1.39,h,z+.6],[x-1.39,h,z],0xffffff,0,i*.31,true);
  }
  attach("spa-water",wet.geometry(),ripples);
  attach("spa-steam",mist.geometry(),vapour,true);
  let last;
  return {frame(eye,now,reduced,frustum){
    if(!reduced && last!==undefined)timer.value+=Math.min(.1,Math.max(0,(now-last)*.001));
    last=now;
    return !reduced;
  }};
}
