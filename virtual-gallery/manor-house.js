// Sunny Ridge House. Local origin on the centre line of the great room.
// The cross gallery remains open from the library to the dining room.
const stone=1,oak=2,brass=3,lamp=4,linen=5,paving=6,print=7,copper=8,ember=9,washi=10;
const ivory=0xeee1cb,bronze=0xb58a53,walnut=0xab7550,ebony=0x594135,slate=0x343638,warm=0xffdfa5;
const tau=2*Math.PI;

function wallArt(T){
  const atlas=document.createElement("canvas");
  atlas.width=2048;atlas.height=1024;
  const c=atlas.getContext("2d");
  let n=713;
  const rnd=()=>((n=Math.imul(1664525,n)+1013904223)>>>0)/4294967296;
  // Indigo ridges and grazing light on a linen ground.
  const sky=c.createLinearGradient(0,0,0,770);
  sky.addColorStop(0,"#e1c79d");sky.addColorStop(.47,"#fff1cf");sky.addColorStop(1,"#d2c598");
  c.fillStyle=sky;c.fillRect(0,0,2048,768);
  c.fillStyle="#ac5635";c.beginPath();c.arc(1387,228,90,0,tau);c.fill();
  const shades=["#c6bba6","#b3afa1","#849186","#677e77","#4b6866","#365557","#203c3f"];
  for(let j=0;j<7;j++){
    let drift=0;
    const layer=c.createLinearGradient(0,185+j*82,0,418+j*65);
    layer.addColorStop(0,shades[j]);layer.addColorStop(1,j<6?"#dfd1af":"#213333");
    c.fillStyle=layer;
    c.beginPath();c.moveTo(0,768);
    for(let i=0;i<=2048;i++){
      drift=.94*drift+5*(rnd()-.5);
      const y=267+j*78+72*Math.sin(.0045*i+2*j)+46*Math.sin(.008*i+j)+26*Math.sin(.021*i+3*j)+9*Math.sin(.051*i+j)+drift;
      c.lineTo(i,y);
    }
    c.lineTo(2048,768);c.closePath();c.fill();
  }
  c.fillStyle="#141b1e";
  for(let i=0;i<9;i++){
    const x=709+rnd()*408,y=112+rnd()*111,w=8+rnd()*17;
    c.beginPath();c.moveTo(x-w,y-8);c.lineTo(x,y);c.lineTo(x+w*.83,y-13);c.lineTo(x,y+4);c.fill();
  }
  c.fillStyle="#312920";c.fillRect(0,768,2048,256);
  c.textAlign="center";c.fillStyle="#ffe5b1";
  c.font='600 154px "Songti TC","Noto Serif TC",serif';c.fillText("晴  嵐  山  莊",500,927);
  c.font="40px Georgia, serif";c.fillText("S U N N Y   R I D G E   H O U S E",500,991);
  const colours=["#d1b591","#785440","#a85439","#424335","#f0dfbc","#656157","#425053","#6c7869"];
  for(let row=0;row<2;row++){
    let x=1024;
    while(x<2048){
      const w=6+rnd()*16,h=81+rnd()*40,y=896+128*row-h;
      c.fillStyle=colours[Math.floor(rnd()*colours.length)];c.fillRect(x,y,w-1,h);
      c.fillStyle="#29170d4f";c.fillRect(x+1,y,2,h);c.fillRect(x+2,y+h-31,w-5,8);
      c.fillStyle="#fee5ae";c.fillRect(x+2,y+6,w-5,2);c.fillRect(x+2,y+h-11,w-5,2);
      x+=w+rnd()**8*12;
    }
    const a=c.createLinearGradient(0,768+128*row,0,896+128*row);
    a.addColorStop(0,"#54330aa6");a.addColorStop(.5,"#583c2100");a.addColorStop(1,"#250e0288");
    c.fillStyle=a;c.fillRect(1024,768+128*row,1024,128);
  }
  const map=new T.CanvasTexture(atlas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// Two draw calls, divided only at the glass. A soft contact atlas is
// stamped from the same footprints as the collision plan.
function joinery(T,kit){
  const batch=()=>({xyz:[],norm:[],rgb:[],uv:[],style:[],index:[]});
  const stock=batch(),windows=batch();
  const base=new T.BoxGeometry(),bulb=new T.SphereGeometry(.5,10,8),post=new T.CylinderGeometry(.5,.5,1,16);
  const seat=new T.BoxGeometry(1,1,1,4,4,4);
  const stem=new T.CylinderGeometry(.5,.5,1,4,1,true),leaf=new T.SphereGeometry(.5,6,4);
  const colour=new T.Color();
  const sheet=document.createElement("canvas");
  sheet.width=1024;sheet.height=512;
  const c=sheet.getContext("2d");
  c.fillStyle="white";c.fillRect(0,0,1024,512);
  function shade(x,z,w,d,soft=.3,tone=.64){
    const sx=25.6,sz=25.6;
    // A nested penumbra avoids a separate fullscreen blur.
    for(let i=0;i<7;i++){
      const r=soft*i*i/40;
      c.fillStyle='rgba(0,0,0,'+(tone*(1-i*.12)*.29)+')';
      c.fillRect((x-w*.5-r+20)*sx,(z-d*.5-r+10)*sz,(w+2*r)*sx,(d+2*r)*sz);
    }
  }
  function block(x,z,w,d,h){
    kit.barrier(x+118,z-38,w,d,h);
    shade(x,z,w,d);
  }
  const transform=new T.Matrix4(),normal=new T.Matrix3(),position=new T.Vector3(),dir=new T.Vector3();
  const rot=new T.Quaternion(),scale=new T.Vector3(),turn=new T.Euler();
  function shape(geo,x,y,z,w,h,d,tint,type=0,light=0,angle=0,tilt=0){
    if(type===linen && geo===base && h>.092 && w>.16)geo=seat;
    if(geo===bulb && w<.03)geo=stem;
    if(geo===bulb && h<.034 && d>.24)geo=leaf;
    const g=type===-1?windows:stock;
    const {position:p,normal:n,uv}=geo.attributes,i0=g.xyz.length/3;
    rot.setFromEuler(turn.set(tilt,angle,0,"YXZ"));
    transform.compose(position.set(x,y,z),rot,scale.set(w,h,d));normal.getNormalMatrix(transform);
    colour.set(tint);
    for(let i=0;i<p.count;i++){
      if(geo===seat){
        const bevel=Math.min(w,h,d)*.19;
        const edge=t=>Math.abs(t)>=.5?Math.sign(t)*.5:t?Math.sign(t)*.46:0;
        const bx=edge(p.getX(i))*w,by=edge(p.getY(i))*h,bz=edge(p.getZ(i))*d;
        const outside=(v,size)=>Math.sign(v)*Math.max(0,Math.abs(v)-.5*size+bevel);
        dir.set(outside(bx,w),outside(by,h),outside(bz,d));
        position.set(bx,by,bz).sub(dir);
        dir.normalize();
        position.addScaledVector(dir,bevel).applyQuaternion(rot);
        position.x+=x;position.y+=y;position.z+=z;
        dir.applyQuaternion(rot);
      }else{
        position.fromBufferAttribute(p,i).applyMatrix4(transform);
        dir.fromBufferAttribute(n,i).applyMatrix3(normal).normalize();
      }
      g.xyz.push(position.x,position.y,position.z);g.norm.push(dir.x,dir.y,dir.z);
      g.rgb.push(colour.r,colour.g,colour.b);g.style.push(type,light);
      g.uv.push(uv.getX(i),uv.getY(i));
    }
    for(const j of geo.index.array)g.index.push(i0+j);
  }
  const box=(...args)=>shape(base,...args),ball=(...args)=>shape(bulb,...args);
  const column=(x,y,z,w,h,...args)=>shape(post,x,y,z,w,h,w,...args);
  function finish(g){
    const geo=new T.BufferGeometry();
    for(const [key,name,size] of [["xyz","position",3],["norm","normal",3],["rgb","pigment",3],["uv","uv",2],["style","finish",2]])
      geo.setAttribute(name,new T.Float32BufferAttribute(g[key],size));
    geo.setIndex(g.index);
    return geo;
  }
  function build(){
    base.dispose();post.dispose();bulb.dispose();seat.dispose();stem.dispose();leaf.dispose();
    const contact=new T.CanvasTexture(sheet);kit.textures.push(contact);
    return {skin:finish(stock),glass:finish(windows),contact};
  }
  return {box,ball,column,shade,block,build};
}

function pavilion({box,column,block}){
  function pier(x,z,w,d,h){
    box(x,h/2,z,w,h,d,ivory,stone,.12);
    box(x,.105,z,w+.04,.21,d+.04,slate,stone);
    box(x,h-.19,z,w+.04,.22,d+.04,bronze,brass);
    block(x,z,w,d,h);
    if(z>0){
      const face=z+d/2;
      box(x,2.07,face+.047,.255,1.42,.094,ebony,brass);
      box(x,2.07,face+.116,.096,1.27,.058,warm,lamp);
    }
  }
  function roof(x,z,w,d,h){
    box(x,h,z,w,.29,d,slate,copper);
    box(x,h+.163,z,w+.04,.036,d+.04,bronze,brass);
    box(x,h+.23,z,w-.08,.103,d-.08,slate,copper);
    box(x,h-.218,z,w-.37,.145,d-.38,walnut,oak,.26);
    box(x,h-.37,z,w-.95,.19,d-1.03,ebony,oak,.19);
    for(const side of [-1,1]){
      box(x,h-.308,z+side*(d/2-.49),w-.96,.03,.088,warm,lamp);
      box(x+side*(w/2-.5),h-.31,z,.042,.03,d-1.05,warm,lamp);
      box(x,h+.332,z+side*(d/2-.21),w-.32,.107,.118,slate,copper);
      box(x+side*(w/2-.23),h+.33,z,.121,.105,d-.52,slate,copper);
    }
    for(let i=0;i<w-1;i+=.492)
      box(x-w/2+i+.5,h+.299,z,.029,.041,d-.77,0x55564e,copper);
    for(let i=0;i<w-2;i+=1.41)
      box(x-w/2+i+1.14,h-.48,z,.118,.24,d-1.09,walnut,oak,.19);
  }
  // Z-depths are measured back from the garden terrace. Keep the front
  // run unbroken at the openings onto the three rooms.
  box(0,-.108,-.5,40,.216,19,ivory,paving);
  for(const s of [-1,1]){
    box(s*2.36,.002,6.8,.038,.005,4.36,bronze,brass);
    for(const x of [7.34,17.5]){
      const c=s*x;
      pier(c,4.5,x<10?1.13:1.97,1.33,x<10?6.41:4.4);
      pier(c,-7.8,1.12,1.14,4.4);
    }
    roof(s*12.9,-1.12,13.93,16.47,4.63);
    // Long timber screens at the outer edges, with glass behind them.
    for(let j=0;j<42;j++)box(s*17.94,2.21,-7.2+j*.27,.32,4.25,.092,walnut,oak,.09,.23*s);
    box(s*17.72,2.11,-1.6,.021,4.22,12.2,0xffffff,-1);
    block(s*17.88,-1.67,.48,12.33,4.33);
    for(let i=0;i<2;i++){
      const c=s*(9.2+6.53*i),width=i?1.63:2.76;
      box(c,2.12,4.42,width,4.22,.018,0xffffff,-1);
      for(const t of [-1,0,1])box(c+width*t*.5,2.12,4.42,.056,4.24,.107,slate,brass);
      block(c,4.42,width,.1,4.2);
      box(c,4.13,4.42,width,.12,.164,slate,brass);
      box(c,.041,4.42,width,.08,.164,slate,brass);
    }
    // Tall internal portals break up the long gallery.
    for(const z of [-6.65,1.09]){
      box(s*7.34,3.21,z,.51,6.42,.51,ebony,oak,.2);
      block(s*7.34,z,.56,.56,6.41);
    }
    box(s*7.34,5.2,-1.32,.068,2.44,12.2,0xffffff,-1);
    for(let i=-7;i<5;i++)box(s*7.34,5.22,i,.117,2.4,.072,slate,brass);
    box(s*7.34,4.03,-1.45,.52,.26,11.87,walnut,oak,.3);
    for(let i=0;i<11;i++)box(s*(5.64+i*.107),3.18,4.5,.046,6.32,.26,walnut,oak,.11);
    block(s*6.16,4.5,1.18,.26,6.32);
    box(s*12.64,2.2,-8,10,4.43,.35,0xc2a481,stone,.45);
    block(s*12.64,-8,10,.35,4.42);

  }
  roof(0,-.465,17.82,18.46,6.78);
  // A shallow clerestory lantern crowns the ridge. Exposed bronze mullions,
  // sheet-metal caps and vent grilles carry the facade up to the aerial view.
  roof(0,-1.09,11.89,11.02,8.65);
  box(0,7.14,-1.09,10.11,.22,9.17,slate,copper);
  box(0,7.697,-1.09,9.83,.967,8.92,0x8f7863,oak,.53);
  for(const s of [-1,1]){
    box(0,7.728,-1.09+s*4.501,9.97,.892,.02,0xffffff,-1);
    box(s*4.957,7.728,-1.09,.021,.892,9,0xffffff,-1);
    box(0,7.359,-1.09+s*4.484,9.88,.038,.016,warm,lamp);
    box(s*4.942,7.359,-1.09,.016,.038,8.92,warm,lamp);
    for(let i=-17;i<=17;i++){
      box(i*.292,7.72,-1.09+s*4.531,.055,.994,.161,ebony,oak,.21);
      box(s*4.98,7.72,-1.09+i*.262,.155,.994,.059,ebony,oak,.21);
    }
    for(const x of [10.78,14.78]){
      box(s*x,5.012,-3.61,3.29,.131,6.33,bronze,brass);
      box(s*x,5.133,-3.61,3.22,.115,6.27,0x49595c,copper);
      for(let j=-4;j<=4;j++)box(s*x,5.21,-3.61+j*.678,3.19,.044,.044,slate,copper);
      box(s*x,5.215,-3.61,.052,.047,6.23,ebony,copper);
    }
  }
  box(0,3.26,-7.91,14.94,6.5,.42,ebony,oak,.34);
  block(0,-7.91,14.95,.42,6.5);
  for(let i=-41;i<=41;i++)box(i*.174,3.18,-7.61,.104,6.36,.219,walnut,oak,.22);
  // Continuous clerestory and the nameplate over the open porch.
  box(0,5.67,4.48,13.59,1.5,.018,0xffffff,-1);
  box(0,4.77,4.48,13.59,.23,.34,ebony,oak,.24);
  for(let i=-7;i<=7;i++)box(i*.908,5.66,4.48,.048,1.63,.119,bronze,brass);
  box(0,5.19,6.14,13.48,.45,3.88,ebony,oak,.24);
  box(0,5.44,6.14,13.63,.087,4.02,bronze,brass);
  box(0,4.969,7.87,13.14,.038,.117,warm,lamp);
  box(0,5.47,8.15,4.89,1.23,.16,bronze,brass,.48);
  box(0,5.47,8.25,4.79,1.14,.069,0xffffff,print,1);
}

function furnishings({box,ball,column,block,shade}){
  // Keep the lighter interior wood and paper off the exterior facade.
  const ivory=0xe7e0d0,bronze=0x997750,walnut=0xbe9b76,ebony=0x51463b,slate=0x32393a;
  // Screens are fitted into the fixed perimeter bays. Keep the garden
  // view clear through the centre and the full cross aisle open.
  function screen(x,y,z,w,h){
    box(x,y,z,w,h,.039,0xf3e2c4,washi);
    for(let i=-2;i<=2;i++)
      box(x+i*w*.25,y,z+.03,i%2?.021:.039,h+.06,.062,walnut,oak,.33);
    for(let i=-4;i<=4;i++){
      const py=y+i*h/8;
      box(x,py,z+.031,w+.035,Math.abs(i)===4?.05:.022,.067,walnut,oak,.35);
    }
    box(x,y-h*.5-.098,z+.016,w+.066,.145,.116,ebony,oak,.32);
  }
  for(const side of [-1,1])screen(side*5.57,3.11,-7.38,2.31,4.87);
  function plant(x,z,h=1.8){
    column(x,.305,z,.715,.61,0xb7aea1,stone,.2);
    column(x,.583,z,.739,.071,bronze,brass);
    column(x,.617,z,.658,.015,0x4a3b29);
    block(x,z,.77,.77,.64);
    for(let i=0;i<27;i++){
      const a=i*2.39996,b=.52+.48*Math.cos(i*3.37);
      const w=.41*h*(.48+.39*b),u=w*Math.sin(a),v=w*Math.cos(a),height=h*(.33+.64*(1-b));
      ball(x+.5*u,.597+.5*height,z+.5*v,.024,Math.hypot(w,height)+.045,.032,0x454632,0,.11,a,Math.atan2(w,height));
      ball(x+u,.59+height,z+v,h*.125,.032,h*.296,[0x748449,0x4f6137,0x83954c][i%3],0,.15,a,b-.8);
    }
  }
  function pendant(x,z,top,y,r){
    column(x,(top+y)*.5,z,.017,top-y,bronze,brass);
    column(x,y+r*.68,z,r*.45,r*.93,bronze,brass,.35);
    // Ribbed washi shades, dark caps above and below the diffuser.
    ball(x,y,z,1.91*r,r*2.49,1.91*r,0xffe8c5,washi,1);
    for(const t of [-1,1])column(x,y+t*r*1.191,z,r*.61,.028,ebony,oak,.58);
  }
  function couch(x,z,w,tone){
    block(x,z,w,1.02,.88);
    box(x,.146,z,w-.28,.22,.845,ebony,oak,.15);
    box(x,.278,z,w,.198,1.014,tone,linen,.54);
    box(x,.59,z-.347,w,.63,.28,tone,linen,.42,0,-.08);
    for(const s of [-1,1]){
      box(x+s*(w*.5-.092),.502,z,.187,.32,1.024,tone,linen,.4);
      box(x+s*(w*.5-.092),.676,z,.192,.046,1.024,walnut,oak,.34);
    }
    const seats=w<2?1:3,b=(w-.414)/seats;
    for(let i=0;i<seats;i++){
      const a=x+(i-(seats-1)*.5)*b;
      box(a,.394,z+.139,b-.019,.14,.755,ivory,linen,.55);
      box(a,.704,z-.133,b-.03,.536,.176,ivory,linen,.47,0,-.16);
      if(i!==1)box(a,.715,z+.109,.527,.509,.239,i?0xa17b50:0x42665a,linen,.26,i?-.19:.23,-.25);
    }
  }
  function kettle(x,y,z){
    column(x,y+.021,z,.56,.042,walnut,oak,.4);
    ball(x,y+.113,z,.19,.141,.19,0x79938b,0,.62);
    column(x,y+.187,z,.134,.018,bronze,brass,.6);
    ball(x,y+.147,z-.083,.058,.039,.112,0x79938b,0,.61,0,.59);
    ball(x,y+.207,z,.036,.035,.036,0x60452e,oak,.5);
    for(const s of [-1,1]){
      column(x+s*.164,y+.078,z+.066,.09,.072,ivory,0,.76);
      column(x+s*.164,y+.116,z+.066,.074,.004,0x7d3b15,0,.58);
    }
  }
  // The stepped marble hearth and inset enamel landscape form the far
  // sightline of the uninterrupted entrance aisle.
  box(0,2.91,-7.17,7.79,5.82,.65,ivory,stone,.33);
  box(0,3.33,-6.78,6.52,2.561,.14,bronze,brass,.58);
  box(0,3.33,-6.695,6.39,2.414,.044,0xffffff,print,0);
  box(0,.274,-6.686,8.3,.553,1.66,0x89705a,stone,.33);
  box(0,.955,-6.8,6.3,.824,.25,0x211817);
  box(0,.844,-6.648,5.95,.556,.077,warm,ember);
  for(let i=0;i<17;i++)ball(-2.78+i*.346,.593,-6.52,.437,.097,.414,0x37251d,stone,.06,.24*i);
  box(0,1.42,-6.77,6.7,.14,.72,0xb69d80,stone,.62);
  box(0,.39,-5.84,8.28,.023,.053,warm,lamp);
  block(0,-6.71,8.3,1.696,5.84);
  for(const s of [-1,1]){
    box(s*3.93,2.99,-7.146,.076,5.44,.12,warm,lamp);
    plant(s*5.68,-6.26,2.43);
    plant(s*9.1,3.62,1.91);
    plant(s*16.22,-5.97,1.87);
    plant(s*16.18,5.51,1.72);
    // Close the corners with a narrow bank of woven drapery.
    for(let i=0;i<9;i++){
      const x=s*(16.04+i*.069),z=4.19-.083*Math.sin(i*2.4);
      box(x,2.088,z,.093,4.106,.092,i%3?ivory:0xbaa98c,linen,.17);
    }
    const x=s*3.9;
    couch(x,-2.13,3.26,0xbdab8d);
    box(x,.014,-.882,4.71,.028,4.69,0x796957,linen,.42);
    box(x,.031,-.882,4.52,.009,4.52,0xbaa98b,linen,.38);
    column(x,.205,-.191,1.14,.35,walnut,oak,.26);
    column(x,.424,-.191,1.52,.117,0xe5d4b7,stone,.42);
    column(x,.378,-.191,1.537,.021,bronze,brass,.49);
    block(x,-.191,1.45,1.45,.48);kettle(x,.483,-.191);
    column(s*5.94,.287,-1.83,.647,.56,ebony,oak,.39);
    column(s*5.94,.584,-1.83,.714,.062,ivory,stone,.5);
    column(s*5.94,.857,-1.83,.069,.49,bronze,brass,.29);
    column(s*5.94,1.164,-1.83,.5,.44,warm,lamp);
    block(s*5.94,-1.83,.67,.67,1.38);
  }
  for(let i=0;i<7;i++){
    const a=i*2.39996,d=2.46*Math.sqrt((i+.2)/7);
    pendant(1.34*d*Math.cos(a),-2.45+.66*d*Math.sin(a),6.32,4.63+.48*Math.sin(i*1.37),.248+.055*(i%3));
  }
  // The library uses a shared atlas with varying sections of spines.
  box(-12.48,1.984,-7.297,8.39,3.915,.868,ebony,oak,.18);
  block(-12.48,-7.297,8.4,.88,3.96);
  for(let i=-2;i<=2;i++){
    const x=-12.48+i*1.62;
    box(x-.81,1.924,-6.79,.082,3.79,.205,walnut,oak,.28);
    box(x,.427,-6.79,1.51,.763,.16,walnut,oak,.32);
    for(let j=0;j<7;j++){
      const y=.822+j*.406;
      box(x,y+.21,-6.822,1.54,.382,.166,0xffffff,print,2+(i+j+2)%2);
      box(x,y,-6.772,1.56,.043,.32,walnut,oak,.27);
      if(j%3===0)box(x,y+.027,-6.626,1.52,.012,.018,warm,lamp);
    }
  }
  box(-12.56,.012,-1.5,7.4,.024,5.68,0x77624a,linen,.38);
  for(const x of [-15,-9.98]){
    couch(x,-2.13,1.49,0x53645d);
    column(x,.23,-.206,.48,.42,walnut,oak,.3);
    column(x,.475,-.206,.96,.089,ivory,stone,.4);
    block(x,-.206,.92,.92,.52);kettle(x,.52,-.206);
    pendant(x,-.206,4.4,2.55,.32);
  }
  box(-12.49,.746,-3.914,3.24,.096,1.14,walnut,oak,.5);
  for(const x of [-13.79,-11.19])box(x,.373,-3.914,.13,.746,.9,ebony,oak,.41);
  for(let i=0;i<8;i++)box(-13.52+i%3,.839+Math.floor(i/3)*.077,-3.87,.38,.071,.25,i%2?0x575343:ivory,linen,.43,.047*i);
  block(-12.49,-3.914,3.25,1.15,.95);
  // Ten settings on an oak table. Brass seat rails, porcelain and
  // candlelight are visible down at a seated visitor's eye height.
  box(12.49,.79,-1.41,5.93,.12,1.57,walnut,oak,.52);
  block(12.49,-1.41,6,1.66,.86);
  for(const s of [-1,1]){
    box(12.49+s*1.79,.394,-1.41,.26,.77,1.24,ebony,oak,.41);
    for(let i=-2;i<=2;i++){
      const x=12.49+i*1.15,z=-1.41+s*1.16;
      box(x,.466,z,.617,.117,.603,0xbdab8d,linen,.41);
      box(x,.78,z+s*.266,.638,.52,.112,0x5e7769,linen,.51);
      for(const side of [-1,1])for(const edge of [-1,1])
        box(x+side*.246,.236,z+edge*.242,.056,.472,.056,walnut,oak,.23);
      block(x,z,.607,.629,1.04);
      const p=-1.41+s*.503;
      column(x,.866,p,.334,.027,bronze,brass,.72);
      column(x,.88,p,.292,.016,ivory,0,.91);
      column(x,.916,p,.13,.064,ivory,0,.8);
      for(const u of [-1,1])box(x+u*.22,.864,p,.018,.022,.236,bronze,brass,.78);
      column(x+.202,.928,p-s*.228,.081,.156,0xd0d8ca,0,.52);
    }
  }
  for(let j=-3;j<=3;j++){
    const x=12.49+j*.73;
    pendant(x,-1.41,4.29,2.35+.36*(j%2)**2,.215);
    if(j%2){
      column(x,.886,-1.41,.135,.061,bronze,brass,.82);
      column(x,.972,-1.41,.091,.132,warm,lamp);
    }else{
      ball(x,.977,-1.41,.208,.235,.208,0x809082,0,.44);
      column(x,1.071,-1.41,.082,.117,bronze,brass,.52);
      for(let k=0;k<7;k++){
        const a=k*2.4,span=.059+k*.017,h=.28-k*.019;
        const dx=Math.sin(a)*span,dz=Math.cos(a)*span;
        ball(x+.5*dx,1.09+.5*h,-1.41+.5*dz,.008,Math.hypot(h,span),.008,0x4e692d,0,.19,a,Math.atan2(span,h));
        ball(x+dx,1.09+h,-1.41+dz,.111,.095,.12,k%2?0xc67751:0xffeccd,0,.68,a,.33);
      }
    }
  }
  box(12.51,1.31,-7.64,5.92,2.55,.628,walnut,oak,.24);
  block(12.51,-7.64,5.93,.634,2.59);
  for(let i=-3;i<=3;i++){
    box(12.51+i*.828,1.62,-7.306,.77,1.68,.127,0x4f3b2c,oak,.47);
    for(let j=0;j<3;j++){
      const y=.81+j*.56;
      box(12.51+i*.828,y,-7.2,.816,.053,.492,ivory,stone,.53);
      for(let k=-1;k<=1;k++){
        const x=12.51+i*.828+k*.204,h=.159+.102*Math.sin(x*7.56+i+j)+.08;
        const tone=[0x769891,0x8d6048,0x8e8456,0x462e1f,0xced0ba][(i+7+j+k)%5];
        column(x,y+.026+h*.5,-7.089,.157,h,tone,0,.51);
        column(x,y+.057+h,-7.089,.078,.076,tone,0,.62);
      }
    }
  }
  shade(0,-7,34,2.06,1.2,.39);
}

function finishes(T,kit,contact){
  const {materials,textures,daylight,stone,grain,surroundings}=kit;
  const art=wallArt(T);
  textures.push(art);
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),...daylight.uniforms,hStone:{value:stone},hWood:{value:grain},
    hArt:{value:art},hContact:{value:contact},hSky:{value:surroundings},hTime:{value:0}};
  const shared=`
    varying vec3 face,pointH,dye,sight;
    varying vec2 trimH,tex;
  `;
  const vertexShader=shared+`
    attribute vec3 pigment;
    attribute vec2 finish;
    #include <fog_pars_vertex>
    void main(){
      pointH=position;face=normal;dye=pigment;tex=uv;trimH=finish;
      vec4 world=modelMatrix*vec4(position,1.);
      sight=cameraPosition-world.xyz;
      vec4 mvPosition=viewMatrix*world;
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`;
  const head=shared+`
    uniform sampler2D hStone,hWood,hSky,hArt,hContact;
    uniform vec3 gardenSky,gardenSun,gardenRay;
    uniform float gardenAmbient,gardenNight,gardenSunPower,hTime;
    #include <fog_pars_fragment>
    float seams(vec2 uv){
      vec2 s=abs(fract(uv+.5)-.5)/max(vec2(.0001),fwidth(uv));
      return smoothstep(.0,.76,min(s.x,s.y));
    }
    vec3 skyH(vec3 r){
      vec2 st=vec2(fract(atan(r.z,-r.x)/6.283185+.99999),asin(clamp(r.y,-1.,1.))/3.141593+.5);
      return mix(texture2D(hSky,st).rgb,gardenSky,.21)*gardenAmbient;
    }
    void main(){
      vec3 p=pointH,n=normalize(face),v=normalize(sight);
      vec3 r=reflect(-v,n);
      float fres=pow(1.-clamp(abs(dot(n,v)),0.,1.),4.);
      float night=gardenNight;`;
  const tail=`
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  const house=new T.ShaderMaterial({fog:true,uniforms,vertexShader,fragmentShader:head+`
      vec2 plane=abs(n.y)>.6?p.xz:(abs(n.x)>.6?p.zy:p.xy);
      vec3 c=dye;
      float style=trimH.x;
      float lit=trimH.y;
      float X=abs(p.x);
      float wing=smoothstep(7.1,7.7,X);
      float ceiling=mix(6.21,4.21,wing);
      float rim=abs(ceiling-p.y);
      float interior=(1.-smoothstep(3.86,8.8,p.z))*(1.-smoothstep(17.1,19.9,X));
      interior*=1.-smoothstep(ceiling-.1,ceiling+.62,p.y);
      // Finish changes stop at the lintel and at the outside of the walls.
      float room=(1.-smoothstep(3.86,4.31,p.z))*(1.-smoothstep(16.97,17.61,X))
        *(1.-smoothstep(ceiling-.27,ceiling,p.y))*smoothstep(-7.75,-7.5,p.z);
      float opening=smoothstep(-6.,5.,p.z);
      float depthH=interior*(1.-.59*opening);
      float ceilingLight=exp(-rim*2.3)*.34;
      float groundH=1.-smoothstep(.05,1.32,p.y);
      float seat=texture2D(hContact,vec2((p.x+20.)*.025,1.-(p.z+10.)*.05)).r;
      float soft=mix(1.,seat,groundH*(1.-smoothstep(.03,.53,p.y)));
      vec3 glint=vec3(0.);
      if(style>.5 && style<1.5){
        c*=.49+.83*texture2D(hStone,plane*.37).rgb;
        c*=mix(.76,1.,seams(plane*vec2(.54,1.06)));
      }else if(style>1.5 && style<2.5){
        vec2 woodUV=plane*vec2(.39,.72);
        vec3 grain=texture2D(hWood,woodUV).rgb;
        vec3 finish=.42+1.06*mix(grain,vec3(dot(grain,vec3(.32,.56,.12))),.34);
        finish*=.96+.08*cos(plane.x*7.78+plane.y*.31);
        c*=mix(.43+1.09*grain,finish,room);
      }else if(style>2.5 && style<3.5){
        c*=.63+.66*skyH(r);
        glint=c*(.15+fres*.68+2.*pow(max(.0,dot(r,gardenRay)),40.));
      }else if(style>4.5 && style<5.5){
        vec2 d=fwidth(plane);
        float weave=cos(plane.x*742.)*sin(plane.y*715.);
        c*=.9+.28*texture2D(hStone,plane*2.).rgb+.085*weave*(1.-smoothstep(.002,.006,d.x+d.y));
      }else if(style>5.5 && style<6.5){
        c*=.53+.73*texture2D(hStone,plane*.41).rgb;
        c*=mix(.68,1.,seams(plane*vec2(.625,1.19)));
        glint=skyH(r)*(.03+.21*fres)*smoothstep(-.16,8.,p.z);
      }else if(style>6.5 && style<7.5){
        if(n.z>.5){
          vec2 st=trimH.y<.5?vec2(.004,.252)+tex*vec2(.992,.746):
            trimH.y<1.5?vec2(.004,.004)+tex*vec2(.485,.244):
            vec2(.503,.003+.125*(trimH.y-2.))+tex*vec2(.494,.119);
          c=texture2D(hArt,st).rgb;
        }else c=vec3(.144,.068,.025);
        lit=trimH.y<.5?.94:trimH.y<1.5?1.29:.73;
      }else if(style>7.5){
        c*=.81+.4*texture2D(hStone,plane*.37).rgb;
      }
      // Project the eaves onto surfaces below them along the moving sun.
      float dz=max(.12,gardenRay.y);
      vec2 roof=p.xz+gardenRay.xz*(6.61-p.y)/dz;
      vec2 low=p.xz+gardenRay.xz*(4.47-p.y)/dz;
      float shade=(1.-smoothstep(8.72,9.02,abs(roof.x)))*(1.-smoothstep(9.07,9.41,abs(roof.y+.465)))*step(p.y,6.6);
      float lower=(1.-smoothstep(6.8,7.2,abs(abs(low.x)-12.9)))*(1.-smoothstep(8.,8.48,abs(low.y+1.12)))*step(p.y,4.46);
      float skyHorizon=1.-max(shade,lower);
      if(p.y>6.8 && p.y<8.45){
        vec2 high=p.xz+gardenRay.xz*(8.45-p.y)/dz;
        skyHorizon*=1.-(1.-smoothstep(5.8,6.14,abs(high.x)))*(1.-smoothstep(5.4,5.69,abs(high.y+1.09)));
      }
      float directional=.82+.31*n.y+.16*n.x-.13*n.z;
      if(style>1.5&&style<2.5 && p.z<-7.4)directional*=.54+.31*cos(p.x*36.11);
      if(style>7.5 && style<8.5 && p.y>4.79 && n.y>.5){
        glint=.016*skyH(r)*(1.-.71*night);
        if(p.y>5.1 && p.y<5.21 && X>8.95)glint+=.17*skyH(r);
      }
      if(style>4.5&&style<5.5 && p.y>.17)directional*=.56+.48*smoothstep(.31,.77,p.y);
      float direct=max(0.,dot(n,gardenRay))*skyHorizon*gardenSunPower;
      vec3 sky=mix(vec3(.91,.92,1.),gardenSky,.24)*gardenAmbient;
      vec3 light=sky*(.56+.21*n.y)*(.97-.51*depthH)*(1.-.63*night)+gardenSun*direct*.81;
      float sconces=exp(-1.49*abs(p.z-4.95)-1.58*min(abs(X-7.34),abs(X-17.5))-.41*abs(p.y-2.2));
      float hearth=exp(-.91*abs(p.z+6.6)-.67*max(0.,X-3.)-.82*abs(p.y-.65));
      float table=exp(-.47*abs(abs(p.x)-12.5)-.41*abs(p.z+1.41)-.62*abs(p.y-.82));
      float pendant=exp(-.34*X-.43*abs(p.z+2.3)-.86*abs(p.y-5.));
      float lampTable=exp(-1.89*abs(X-5.94)-1.89*abs(p.z+1.83)-.69*abs(p.y-1.2));
      float sp=exp(-1.26*abs(p.z+6.83)-.43*abs(p.y-4.77))*(.5+.5*cos(p.x*2.71));
      float wingWash=exp(-.82*abs(p.z+6.9)-.48*abs(p.y-3.15))*(.61+.39*cos((X-12.48)*2.43));
      float floorLights=groundH*(.5+.5*cos(1.28*p.x))*(.5+.5*cos(1.14*p.z));
      float lamplight=(lit*.34+interior*.053+ceilingLight*.28+sconces*1.17+table*.64+pendant*.78+
        lampTable*1.67+sp*(1.-wing)*1.84+wingWash*wing*1.2+floorLights*.21)*(.51+.74*night);
      if(style>6.5&&style<7.5)lamplight+=trimH.y<.5?.55:trimH.y<1.5?.89:.32;
      light+=vec3(1.,.75,.476)*lamplight+vec3(1.,.47,.17)*hearth*.86;
      // Bounce from the two pale paper recesses onto the back wall.
      light+=room*vec3(.98,.83,.66)*exp(-.8*abs(X-5.57)-1.08*abs(p.z+7.2)-.39*abs(p.y-2.75))*.62;
      float dark=(1.-mix(.54,.41,room)*depthH*(1.-opening))*smoothstep(-.77,.23,p.y);
      vec3 finalH=c*light*soft*dark*max(.29,directional)+glint*(1.-.66*night);
      if(style>3.5&&style<4.5)finalH=c*(1.36+.62*max(dot(n,v),0.));
      if(style>9.5){
        float bulb=trimH.y;
        float ripple=tex.y*18.;
        float rib=1.-smoothstep(.015,.096,abs(fract(ripple)-.5));
        float weave=texture2D(hStone,tex*vec2(2.,4.)).r;
        float paperLight=.46+.18*night+.18*opening+.12*smoothstep(.06,.49,tex.y);
        finalH=c*mix(paperLight,1.05+.66*abs(dot(n,v)),bulb)*(.88+.21*weave)
          *(1.-.21*rib*bulb*(1.-smoothstep(.1,.43,fwidth(ripple))));
      }else if(style>8.5){
        float t=hTime,yy=tex.y;
        float b=p.x+.035*sin(t*7.43+yy*3.77)+.073*cos(yy*7.83-t*6.39+p.x*7.34);
        float flick=.43+.1*cos(b*4.+t*.56)+.12*sin(22.*b+3.77*t)+.17*cos(54.*b-7.4*t);
        float fire=1.-smoothstep(.0,max(.24,flick),yy);
        finalH=mix(vec3(.018,.011,.005),vec3(2.56,.54,.044),fire*fire+.5*fire);
        finalH+=vec3(1.95,1.43,.74)*smoothstep(.72,.99,fire);
      }
      gl_FragColor=vec4(finalH,1.);`+tail});
  const glass=new T.ShaderMaterial({fog:true,uniforms,vertexShader,side:T.DoubleSide,transparent:true,depthWrite:false,fragmentShader:head+`
      vec3 reflection=skyH(r)*vec3(.67,.84,.91)*(1.-.78*night);
      reflection+=vec3(1.,.75,.55)*pow(max(.0,dot(r,gardenRay)),147.)*gardenSunPower;
      gl_FragColor=vec4(reflection,.23+.52*fres-.12*night);`+tail});
  glass.forceSinglePass=true;
  materials.push(house,glass);
  return {house,glass,time:uniforms.hTime};
}

export function manorHouse(T,root,kit){
  const stock=joinery(T,kit);
  pavilion(stock);
  furnishings(stock);
  const {skin,glass,contact}=stock.build();
  const finish=finishes(T,kit,contact);
  const home=new T.Group();
  home.name="manor-house";home.position.set(118,0,-38);
  for(const [name,geo,mat] of [["manor-hall",skin,finish.house],["manor-windows",glass,finish.glass]]){
    const m=new T.Mesh(geo,mat);
    m.name=name;
    m.raycast=()=>{};
    home.add(m);
  }
  root.add(home);
  return {frame(eye,now,reduced){
    if(!reduced)finish.time.value=(now*.001)%4096;
  }};
}
