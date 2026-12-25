// Small wildlife is modelled in millimetres, facing local +X. Each moving
// section is one indexed surface and is shared by all members of its species.
export function gardenInsects(T,root,{materials,textures,ground}){
  const {sin,cos,PI,abs,pow}=Math, tau=2*PI;
  const group=new T.Group();
  group.name="garden-insects";
  root.add(group);
  const entries=[];
  function material(m){materials.push(m);return m;}
  const shell=material(new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.33}));
  const velvet=material(new T.MeshStandardMaterial({vertexColors:true,roughness:.78}));
  function mesh(parent,g,m){
    const o=new T.Mesh(g,m);
    o.raycast=()=>{};
    parent.add(o);
    return o;
  }

  // Sweep tapered cross sections along a spine, or along a jointed limb.
  function surface(){
    const p=[],rgb=[],idx=[];
    function rings(rows,n,point,tint){
      const start=p.length/3,c=new T.Color(tint);
      for(let i=0;i<=rows;i++)for(let j=0;j<n;j++){
        const u=tau*j/n,v=point(i,cos(u),sin(u));
        p.push(v[0],v[1],v[2]);
        const tone=v[3]??1;
        rgb.push(c.r*tone,c.g*tone,c.b*tone);
        if(i){
          const a=start+i*n+j,b=start+i*n+(j+1)%n;
          idx.push(a-n,b-n,a,b-n,b,a);
        }
      }
    }
    function oval(x,y,z,l,h,w,color,n=10){
      const rows=n/2;
      rings(rows,n,(i,c,s)=>{
        const a=PI*i/rows,r=sin(a);
        return [x-l*cos(a),y+h*r*c,z+w*r*s,.82+.24*c*r];
      },color);
    }
    function tube(path,color,n=6){
      const pts=path.map(p=>new T.Vector3(...p));
      const tangent=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
      const up=new T.Vector3(0,1,0),across=new T.Vector3(0,0,1);
      rings(path.length-1,n,(i,c,s)=>{
        if(c===1){
          tangent.subVectors(pts[i+1]??pts[i],pts[i-1]??pts[i]).normalize();
          a.crossVectors(i?b:abs(tangent.z)>.88?up:across,tangent).normalize();
          b.crossVectors(tangent,a);
        }
        const [x,y,z,r]=path[i];
        return [x+r*(c*a.x+s*b.x),y+r*(c*a.y+s*b.y),z+r*(c*a.z+s*b.z),1+.12*c];
      },color);
    }
    function geometry(){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(p,3));
      g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
      g.setIndex(idx);g.computeVertexNormals();
      return g;
    }
    return {oval,tube,geometry};
  }

  // Forked head and thorax horns on the rhinoceros beetle. The stag beetle
  // has a much flatter head with paired, inward-curving toothed mandibles.
  function scarab(stag){
    const back=surface(),head=surface(),leg=surface();
    const chitin=stag?0x352427:0x492721,russet=stag?0x62312a:0x763a26;
    const black=0x20191a;
    back.oval(-10,10,0,23,9.8,14,black,20);
    for(const d of [-1,1]){
      back.oval(-12,13,d*5.75,22,10.3,8.95,russet,20);
      for(let k=0;k<7;k++){
        const z=k*1.68+1.1,h=Math.sqrt(1-((z-5.75)/8.95)**2);
        const ridge=[];
        for(let j=0;j<=10;j++){
          const a=.39+j*.194,r=sin(a);
          ridge.push([-12-22*cos(a),13+10.2*r*h,d*(5.75+(z-5.75)*r),.18*r]);
        }
        back.tube(ridge,stag?0x462320:0x53271a,4);
      }
      head.oval(7,1,d*10.7,3.6,2.9,2.3,0x140f10,12);
      head.tube([[6,1,d*8,1],[8,2,d*14,.88],[16,3,d*17,.54],[18,6,d*20,.38]],black);
      for(let j=0;j<4;j++)head.oval(18-j*.74,6-j*.83,d*(20+j*.27),1.48,.45,.77,chitin,6);
    }
    back.oval(11,14,0,14.9,stag?8.6:12.2,14.4,chitin,20);
    head.oval(4,0,0,10.4,stag?6.9:7.65,12,chitin,18);
    if(stag){
      for(const d of [-1,1]){
        head.tube([[9,1,d*7,4],[14,1,d*10,3.2],[22,2,d*12,2.38],[30,3.4,d*10,2.15],
          [37,5,d*5.9,1.52],[40,7.3,d*1.7,.08]],chitin,10);
        for(const [x,z,l] of [[19,11,8],[25,10,3.5],[29,9,3],[34,6,2.8]]){
          head.tube([[x,2,d*z,2],[x+2,2.5,d*(z-l*.72),1.12],[x+4,3,d*(z-l),.06]],black);
        }
      }
    }else{
      back.tube([[15,22,0,6],[17,26,0,4],[20,29,0,2.2],[26,30,0,1.65],[29,29,0,.1]],chitin,12);
      head.tube([[9,1,0,5],[14,3,0,4.4],[20,8,0,3.4],[25,15,0,3.15],[28,21,0,3]],chitin,12);
      for(const d of [-1,1]){
        head.tube([[27,19,0,3],[29,23,d*4,2.27],[31,26,d*6,2.13],[35,29,d*7,.28]],chitin,10);
        head.tube([[31,26,d*6,1.85],[33,28,d*3.6,.27]],chitin,8);
      }
    }
    // Six jointed legs with hooked tarsi. Move alternating tripods very
    // slightly while the beetles explore the cedar handrail.
    for(const d of [-1,1])for(let j=-1;j<=1;j++){
      const x=j*13,k=x+j*8;
      leg.tube([[x,10,d*7,1.4],[x+j*4,11,d*14,2.5],[k,13,d*21,1.48],
        [k+j*4,6,d*23,1.09],[k+j*8,2,d*26,1.39],[k+j*10,1,d*27,.8],
        [k+j*12,.8,d*30,.59],[k+j*13,.1,d*30,.06]],black,8);
      for(let i=0;i<3;i++)leg.tube([[k+j*(4+i),6-i,d*(23+i*.65),.85],[k+j*(4+i),7-i,d*(26+i*.65),.04]],chitin);
    }
    const limbs=leg.geometry(),pos=limbs.attributes.position;
    const movement=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const triplet=Math.sign(pos.getZ(i))*(abs(pos.getX(i))>11?1:-1);
      movement[i*3]=triplet*2.2*T.MathUtils.smoothstep(abs(pos.getZ(i)),9,27);
      movement[i*3+1]=triplet*(1-T.MathUtils.smoothstep(pos.getY(i),0,12));
    }
    limbs.morphTargetsRelative=true;
    limbs.morphAttributes.position=[new T.BufferAttribute(movement,3)];
    return {back:back.geometry(),head:head.geometry(),limbs};
  }

  function texture(draw){
    const tile=document.createElement("canvas");
    tile.width=tile.height=256;
    draw(tile.getContext("2d"));
    const map=new T.CanvasTexture(tile);
    map.colorSpace=T.SRGBColorSpace;
    textures.push(map);
    return map;
  }
  const shadow=material(new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(ctx=>{
    const g=ctx.createRadialGradient(128,128,0,128,128,128);
    g.addColorStop(0,"rgba(10,3,1,.8)");g.addColorStop(1,"rgba(10,3,1,0)");
    ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
  })}));
  const contact=new T.PlaneGeometry(106,57);
  function animal(name,x,y,z,radius){
    const o=new T.Group();
    o.name=name;o.scale.setScalar(.001);o.position.set(x,y,z);
    group.add(o);
    const item={o,bounds:new T.Sphere(new T.Vector3(x,y,z+root.position.z),radius)};
    entries.push(item);
    return item;
  }
  for(const stag of [false,true]){
    const {back,head,limbs}=scarab(stag);
    for(const bridge of [true,false]){
      const sign=stag?1:-1,x=bridge?16.79:-20.32,z=bridge?-26.56+sign*.072:8+sign*.13;
      const a=z+27,y=bridge?.9205+.16*cos(.72*a)+.14*pow(a/3.6,8):.484;
      const item=animal(stag?"stag-beetle":"rhinoceros-beetle",x,y+.0005,z,.13),o=item.o;
      o.rotation.order="XYZ";
      o.rotation.x=bridge?Math.atan(.1152*sin(.72*a)):0;
      o.rotation.y=sign*1.57+(stag?.32:.20);
      const thorax=mesh(o,back,shell),skull=mesh(o,head,shell),legs=mesh(o,limbs,shell);
      const patch=mesh(o,contact,shadow);patch.rotation.x=-PI/2;patch.position.y=.3;
      skull.position.set(20,12,0);
      item.move=t=>{
        const q=t+sign*3.5,search=pow(.5+.5*sin(q*1.42),4);
        thorax.position.y=.35*sin(q*2.2);
        skull.rotation.z=.09+.14*search+.022*sin(q*4.8);
        skull.rotation.y=.10*sin(q*1.79)*search;
        legs.morphTargetInfluences[0]=sin(q*7.8)*search;
      };
    }
  }

  // Each tile spans one side of the thorax. Pigmented wing cells are
  // bounded by the veins, with a second, shorter hindwing underneath.
  function wings(dragon,blue){
    const map=texture(ctx=>{
      const ink=dragon?"#343326":"#17161c";
      const paths=dragon?[
        "M122 253 Q80 174 22 59 Q-2 10 28 13 Q82 48 117 175Z",
        "M129 253 Q117 153 156 40 Q180 -4 187 44 Q192 110 129 253Z"
      ]:[
        "M116 247 C22 228 16 182 36 159 Q26 127 58 121 Q64 99 102 101 Q164 105 116 247",
        "M110 242 C68 138 153 47 225 10 Q256 24 235 91 Q239 126 220 142 Q229 163 200 176 Q192 204 110 242"
      ];
      for(const [i,data] of paths.entries()){
        const path=new Path2D(data),g=ctx.createLinearGradient(0,30,0,245);
        const colors=dragon?["#8fccc683","#f5edd177","#8ec2bb52"]:
          blue?["#255dab","#57d4e1","#1c3659"]:["#ffac34","#ec6720","#ba3814"];
        colors.forEach((color,j)=>g.addColorStop(j*.5,color));
        ctx.fillStyle=g;ctx.strokeStyle=ink;ctx.lineWidth=dragon?1.7:17;
        ctx.fill(path);ctx.stroke(path);
        ctx.save();ctx.clip(path);
        ctx.lineWidth=dragon?.88:4.8;
        for(let j=0;j<13;j++){
          const x=-64+j*39;
          ctx.beginPath();ctx.moveTo(120,249);
          ctx.quadraticCurveTo(i?143:87,146,x,45);
          ctx.stroke();
        }
        if(dragon){
          ctx.lineWidth=.78;
          for(let j=1;j<32;j++){
            ctx.beginPath();ctx.moveTo(0,j*8);ctx.lineTo(245,j*8-13);ctx.stroke();
          }
          ctx.fillStyle="#682b20";ctx.fillRect(i?140:6,44,25,8);
        }else{
          ctx.lineWidth=22;ctx.stroke(path);
          ctx.lineWidth=4;ctx.setLineDash([6,8]);ctx.strokeStyle="#ffeabb";ctx.stroke(path);
          ctx.setLineDash([]);ctx.fillStyle="#fff1b8";
          for(let j=0;j<7;j++){
            ctx.beginPath();ctx.ellipse(i?227-j*j*.91:48+j*j*1.12,i?55+j*19:160+j*9,3,5,.4,0,tau);ctx.fill();
          }
        }
        ctx.restore();
      }
    });
    const mat=material(new T.MeshStandardMaterial({map,side:T.DoubleSide,transparent:dragon,
      alphaTest:dragon?.03:.42,depthWrite:!dragon,roughness:.58,metalness:dragon?.23:0}));
    mat.forceSinglePass=true;
    const g=new T.PlaneGeometry(dragon?42:63,dragon?62:59,5,7);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getY(i)+(dragon?31:29.5);
      pos.setXYZ(i,x+(dragon?-2:0),.0019*z*z-.003*x*x,z);
    }
    g.computeVertexNormals();
    return {g,mat};
  }
  const blueWing=wings(false,true),copperWing=wings(false,false),clearWing=wings(true,false);
  function flyer(dragon){
    const p=surface(),dark=dragon?0x135454:0x27201a;
    const end=dragon?-57:-23;
    p.tube([[end,0,0,.12],[end+2,0,0,2],[end*.55,0,0,dragon?1.7:3],[0,0,0,3]],dark,10);
    if(dragon)for(let i=1;i<=9;i++)p.oval(-i*5.43-3,0,0,1.7,1.94,1.94,0x43c8db,8);
    p.oval(0,0,0,10,5.1,4.5,dark,12);
    p.oval(10,1,0,4,4,4,dark);
    for(const d of [-1,1]){
      p.oval(10.9,2,d*3.2,dragon?4.8:2.4,dragon?4.9:2.53,dragon?3.78:2,dragon?0x539455:0x0d0e0e);
      if(!dragon){
        p.tube([[11,2,d*2,.53],[18,8,d*4,.4],[29,11,d*11,.39]],dark);
        p.oval(29,11,d*11,1.6,.78,.78,dark,6);
      }
      for(let j=-1;j<=1;j++)p.tube([[j*4,-2,d*2,.68],[j*6,-4,d*6,.45],[j*11+2,-10,d*4,.23]],dark);
    }
    return p.geometry();
  }
  const odonate=flyer(true),lepidoptera=flyer(false);
  const flights=[
    [false,1.04,.87,8.2,.38],[false,1.31,.73,8.65,.49],[false,3.6,.78,4.38,1.02],
    [true,20.86,.87,-26.25,.41],[true,21,.48,-26.7,1.3],[true,15.6,.54,-27.5,1.14],
    [true,-6.2,.73,9.15,1.13],[true,-5.96,.55,6.42,.78],[false,16,.83,-24,.75],
    [false,32,.94,7.45,.83],[false,37,1.12,-31.9,.74],[false,28,.89,-44.31,.94]
  ];
  for(const [i,[dragon,x,height,z,span]] of flights.entries()){
    const y=dragon?height:Math.max(0,ground(x,z))+height;
    const item=animal(dragon?"dragonfly":"butterfly",x,y,z,span+.49);
    const {o}=item,{g,mat}=dragon?clearWing:i%2?blueWing:copperWing;
    mesh(o,dragon?odonate:lepidoptera,velvet);
    const left=mesh(o,g,mat),right=mesh(o,g,mat);
    right.scale.z=-1;
    item.move=t=>{
      const a=.63*t+i*7.38;
      // Dragonflies alternate brief darts with sustained hovering. Butterflies
      // bob between blossoms and bank, folding both pairs of wings together.
      const q=dragon?a+.47*sin(a*2):a+.21*sin(a*2.4);
      const b=q*1.64+i;
      o.position.set(x+span*sin(q),y+.18*sin(1.75*a)+.049*sin(a*7),z+span*.58*sin(b));
      o.rotation.set(.27*sin(q*2),Math.atan2(-.95*cos(b),cos(q)),.13*sin(a*4),"YXZ");
      const beat=dragon?.11+.45*sin(139*t+i):.48+(.44+.41*pow(cos(2.8*a),2))*sin(31*t+i);
      left.rotation.x=-beat;right.rotation.x=beat;
    };
  }
  let elapsed=0,previous;
  return function frame(position,now,reduced,frustum){
    if(!reduced)elapsed+=Math.min(100,Math.max(0,now-(previous??now)))*.001;
    previous=now;
    let moving=false;
    for(const item of entries){
      const {o,bounds}=item;
      const range=bounds.radius<.2?5:13;
      o.visible=bounds.center.distanceToSquared(position)<range*range&&(!frustum||frustum.intersectsSphere(bounds));
      if(o.visible){
        item.move(elapsed);
        moving=!reduced;
      }
    }
    return moving;
  };
}
