// Flowering walks, in the same local metres as the paths. The blossom atlas
// is built once; individual twigs grow out of the tips of the woody branches.
export function blossomTrees(T,root,{materials,textures,ground,barriers}){
  const {sin,cos,PI,max,abs}=Math,tau=PI*2,V=T.Vector3;
  let seed=708665;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const vary=()=>rand()-.5;
  const kinds=[
    {name:"cherry",z:6,first:22.9,count:6,space:4.81,setback:2.55,petal:0xffbacd,
      hues:["#fff1ef","#fad0d4","#eba4bb","#d97898"],shade:"#82344c"},
    {name:"trumpet",z:-46,first:22.6,count:6,space:4.96,setback:2.62,petal:0xffcd38,
      hues:["#fff178","#ffdb35","#f6b21a","#e59322"],shade:"#a64c09"},
    {name:"plum",z:-33,first:33.4,count:4,space:3.62,setback:1.92,petal:0xffe9ea,
      hues:["#fffdfa","#ffeff2","#f6dadd","#ffbecf"],shade:"#ae4050"}
  ];
  const group=new T.Group();group.name="flowering-walks";root.add(group);
  function tile(w,h,paint){
    const canvas=document.createElement("canvas");
    canvas.width=w;canvas.height=h;
    paint(canvas.getContext("2d"));
    const t=new T.CanvasTexture(canvas);textures.push(t);
    t.colorSpace=T.SRGBColorSpace;
    return t;
  }
  function line(c,x,y,u,v,w,color){
    c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  const barkMap=tile(256,512,c=>{
    c.fillStyle="#8d776d";c.fillRect(0,0,256,512);
    for(let i=0;i<7200;i++){
      const x=rand()*256,y=rand()*512,d=rand()**3;
      line(c,x,y,x+vary()*4,y+5+d*57,d*2+1,rand()<.45?"#120d101e":"#eadcc00e");
    }
    // Horizontal lenticels catch light along one edge of the fissure.
    for(let i=0;i<540;i++){
      const x=rand()*256,y=rand()*512,d=rand()**3;
      line(c,x,y,x+d*22+3,y+1,d*3+.8,"#20131399");
      line(c,x,y-1,x+d*19+2,y,.75,"#ffe4bc6c");
    }
  });
  barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping;
  const size=384;
  const flowers=tile(size*3,size*2,c=>{
    function bud(kind,x,y,r,layer){
      const gold=kind===kinds[1],tint=kind.hues[Math.floor(1.65*rand()+layer)];
      c.save();c.translate(x,y);c.scale(r,r*(.38+.62*rand()));c.rotate(rand()*tau);
      const petals=gold?6:5;
      c.fillStyle=tint;
      for(let i=0;i<petals;i++){
        c.rotate(tau/petals);c.beginPath();c.moveTo(-.1,0);
        c.bezierCurveTo(-.88,-.58,-.29,-1.27,0,-.84);
        c.bezierCurveTo(.32,-1.2,.84,-.55,.09,0);
        c.fill();
      }
      c.fillStyle=gold?"#da720fcc":"#ba30567f";
      c.beginPath();c.arc(0,0,.39,0,tau);c.fill();
      c.fillStyle=kind.shade;c.beginPath();c.arc(0,0,.21,0,tau);c.fill();
      if(!gold&&r>8){
        for(let i=0;i<6;i++){
          c.rotate(1.1);line(c,0,0,.35,0,.038,"#fff1cc");
          c.fillStyle="#f9bc58";c.fillRect(.36,-.041,.086,.086);
        }
      }
      c.restore();
    }
    for(let k=0;k<3;k++)for(let variant=0;variant<2;variant++){
      const kind=kinds[k],n=k===2?12:16;
      c.save();c.translate(size*k,variant*size);c.beginPath();c.rect(3,3,size-6,size-6);c.clip();
      let px=192,py=383;
      const lean=56*vary();
      for(let i=0;i<n;i++){
        const f=(i+.42)/n,x=192+lean*f+11*sin(f*7),y=367-302*f,side=i%2?-1:1;
        const width=(.23+.77*sin(f*PI))*(78+57*rand());
        const u=x+width*side,v=y-26-36*rand();
        line(c,px,py,x,y,1.2+(1-f)*3.1,"#594031");
        line(c,x,y,u,v,1.85-f,"#694235");
        px=x;py=y;
        const density=k===2?5:7;
        for(let j=0;j<density;j++){
          const q=(j+rand())/density,bx=x+(u-x)*q,by=y+(v-y)*q;
          const tx=bx+side*(7+rand()*24),ty=by+(j%2?-1:1)*(9+rand()*29);
          line(c,bx,by,tx,ty,1.32,"#774231");
          if(rand()<.38){
            c.fillStyle=rand()<.43?"#6b7436":"#485631";
            c.beginPath();c.ellipse(tx,ty,5.5,13,rand()*3,0,tau);c.fill();
          }
          const count=k===2?2:k===1?5:4;
          for(let b=0;b<count;b++){
            const r=(k===1?14:11)*(.57+.72*rand());
            bud(kind,tx+vary()*33,ty+vary()*37,r,b<2?1.9:b<4?.87:.2);
          }
        }
      }
      c.restore();
    }
  });
  const bark=new T.MeshStandardMaterial({map:barkMap,vertexColors:true,roughness:.92});
  const blossoms=new T.MeshLambertMaterial({map:flowers,vertexColors:true,side:T.DoubleSide,alphaTest:.29});
  const clock={value:0};
  blossoms.onBeforeCompile=s=>{
    s.uniforms.flowerTime=clock;
    s.vertexShader="uniform float flowerTime;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      float tip=fract(uv.y*2.);
      float phase=position.x*1.7+position.z*.85+flowerTime*1.54;
      transformed.x+=tip*tip*(.052*sin(phase)+.019*cos(2.*phase));
      transformed.y+=tip*.017*cos(phase+flowerTime);
    `);
    // A little transmitted light keeps the underside of a spray translucent.
    s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>",
      "outgoingLight += .084*diffuseColor.rgb;\n#include <opaque_fragment>");
  };
  const shadeMap=tile(192,192,c=>{
    for(let i=0;i<310;i++){
      const a=rand()*tau,d=rand()**.67*74,x=96+d*cos(a),y=96+d*sin(a);
      const g=c.createRadialGradient(x,y,0,x,y,9+rand()*14);
      g.addColorStop(0,"rgba(36,20,7,.15)");g.addColorStop(1,"rgba(23,20,9,0)");
      c.fillStyle=g;c.fillRect(x-23,y-23,46,46);
    }
  });
  const shadow=new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false,opacity:.72});
  materials.push(bark,blossoms,shadow);
  const batch=()=>({p:[],uv:[],rgb:[],idx:[]});
  function finish(data,mat,name){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(data.p,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(data.uv,2));
    g.setAttribute("color",new T.Float32BufferAttribute(data.rgb,3));
    g.setIndex(data.idx);g.computeVertexNormals();
    const o=new T.Mesh(g,mat);
    o.name=name;o.raycast=()=>{};group.add(o);
    return o;
  }
  function branch(g,points,radii,n){
    const axis=new V(),lateral=new V(),binormal=new V(),up=new V(0,0,1);
    let length=0;
    for(let j=0;j<points.length;j++){
      const p=points[j],prev=points[j-1];
      axis.subVectors(points[j+1]??p,prev??p).normalize();
      lateral.crossVectors(j?binormal:up,axis).normalize();
      binormal.crossVectors(axis,lateral);
      if(j)length+=p.distanceTo(prev);
      for(let i=0;i<=n;i++){
        const a=tau*i/n,r=radii[j]*(1+.081*sin(5*a+.38*j)+.05*cos(3*a+j));
        const v=p.clone().addScaledVector(lateral,r*cos(a)).addScaledVector(binormal,r*sin(a));
        const b=g.p.length/3,value=(.46+.23*rand()+.16*sin(a*3))*(j?.94:.66);
        g.p.push(v.x,v.y,v.z);
        g.uv.push(i/n,length*1.2);
        g.rgb.push(value,value*.89,value*.9);
        if(j&&i)g.idx.push(b-n-2,b-n-1,b-1,b-n-1,b,b-1);
      }
    }
  }
  function spray(g,p,direction,length,index,shade){
    const axis=direction.clone().normalize(),u=new V(0,0,1).cross(axis).normalize(),v=new V().crossVectors(u,axis);
    const spin=rand()*tau;
    for(let j=0;j<2;j++){
      const a=spin+j*1.47,w=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a));
      const start=g.p.length/3,variant=rand()>.5?1:0;
      const end=p.clone().addScaledVector(axis,length).addScaledVector(w,vary()*.24);
      for(const y of [0,1])for(const x of [0,1]){
        const pt=(y?end:p).clone().addScaledVector(w,(x-.5)*length*(y?.96:.71));
        g.p.push(pt.x,pt.y,pt.z);
        g.uv.push((index+.007+.986*x)/3,(variant+.007+.986*y)/2);
        const br=shade*(y?1:.64);
        g.rgb.push(br,br*(.91+.09*rand()),br*(.9+.10*rand()));
      }
      g.idx.push(start,start+1,start+2,start+2,start+1,start+3);
    }
  }

  const zones=[];
  for(const [k,kind] of kinds.entries()){
    const wood=batch(),crown=batch(),roots=batch();
    const plum=k===2,gold=k===1;
    for(const side of [-1,1])for(let j=0;j<kind.count;j++){
      let x=kind.first+j*kind.space+vary()*.85+side*.32;
      // Keep north/south cross-walks open between the groups of trees.
      if(abs(x-30)<1.64)x=30+Math.sign(x-30)*1.66;
      const z=kind.z+side*(kind.setback+.44*rand());
      const base=new V(x,ground(x,z),z),scale=(.87+.24*rand())*(plum?.79:1);
      barriers.push({x,z,width:.43,depth:.43,height:0});
      const heading=rand()*tau;
      function point(start,a,d,h){return start.clone().add(new V(d*cos(a)*scale,h*scale,d*sin(a)*scale));}
      const run=(plum?.63:gold?.24:.43)*(.56+.72*rand());
      const top=(gold?2.52:plum?1.58:1.99)+vary()*.61;
      const fork=point(base,heading,run,top);
      const trunk=[point(base,0,0,-.19),point(base,0,0,.18),point(base,heading,.42*run,top*.36),
        point(base,heading+.58,.84*run,top*.59),point(base,heading+.14,.92*run,top*.81),fork];
      branch(wood,new T.CatmullRomCurve3(trunk).getPoints(9),
        [.32,.241,.205,.181,.162,.156,.143,.132,.106,.065].map(r=>r*scale),11);
      for(let i=0;i<6;i++){
        const a=heading+tau*i/6;
        branch(wood,[point(base,0,0,.32),point(base,a,.24,.096),point(base,a+.35,.62,-.03)],[.106,.11,.02],5);
      }
      const limbs=(plum?5:6)+Math.floor(rand()*3);
      for(let i=0;i<limbs;i++){
        const a=heading+i*2.40+vary()*.63,r=(i<3?1.28:2.14)+.68*rand();
        const start=i<2?trunk[3]:i<5?trunk[4]:fork;
        const lift=(i<3?1.81:1.13)+1.42*rand()+(gold?.68:0)+(fork.y-start.y)*.82;
        const end=point(start,a,r,lift);
        const elbow=point(start,a+.87*vary(),r*.36,lift*(.37+.36*rand()));
        const bend=point(start,a-.18,r*.74,lift*.79);
        const path=new T.CatmullRomCurve3([start,elbow,bend,end]);
        branch(wood,path.getPoints(6),[.097,.083,.071,.058,.041,.024,.009].map(r=>r*scale),6);
        const bough=[elbow,bend,end];
        for(let m=0;m<6;m++){
          const start=bough[Math.floor(m/2)];
          const theta=a+(m%2?1:-1)*(.44+rand()*.93);
          const height=.14+rand()*.84+(gold?.26:0);
          const knob=point(start,theta+.17,.43,height*.69);
          const tip=point(knob,theta,.29+rand()*.48,height*.36);
          branch(wood,[start,knob,tip],[.035,.017,.005],4);
          const shade=(.61+rand()*.36)*(.72+.33*T.MathUtils.smoothstep(tip.y,1.5,4.6));
          for(let f=0;f<3;f++){
            const dir=theta+f*1.49+vary();
            const fall=!gold && m>2 && f===2 && start.y>2.95;
            const vector=new V(cos(dir),fall?-.79:rand()*1.57+.13,sin(dir));
            spray(crown,f?tip:knob,vector,scale*(.79+rand()*.58),k,shade);
          }
        }
      }
      const first=roots.p.length/3;
      for(const dz of [-1,1])for(const dx of [-1,1]){
        roots.p.push(base.x+dx*.9,base.y+.008,base.z+dz*.9);
        roots.rgb.push(1,1,1);
        roots.uv.push((dx+1)*.5,(dz+1)*.5);
      }
      roots.idx.push(first,first+2,first+1,first+1,first+2,first+3);
    }
    finish(wood,bark,kind.name+"-branches");
    finish(crown,blossoms,kind.name+"-blossoms");
    finish(roots,shadow,kind.name+"-contact");
    const confetti=batch(),color=new T.Color(kind.petal);
    // Curled pairs of small triangular facets turn in the breeze.
    for(let i=0;i<(plum?90:174);i++){
      const x=kind.first+rand()*kind.space*(kind.count-1),z=kind.z+vary()*6.7;
      const phase=rand(),r=.008+.012*rand(),base=confetti.p.length/3;
      for(const [dx,dy,dz] of [[-1,0,0],[.28,.36,-.64],[.28,0,.64],[1,-.25,0]]){
        confetti.p.push(x+dx*r,dy*r,z+dz*r);
        confetti.uv.push(phase,dx);
        confetti.rgb.push(color.r,color.g,color.b);
      }
      confetti.idx.push(base,base+1,base+2,base+2,base+1,base+3);
    }
    const drifting=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    drifting.onBeforeCompile=s=>{
      s.uniforms.flowerTime=clock;
      s.vertexShader="uniform float flowerTime;\n"+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        float t=flowerTime*mix(.075,.146,uv.x);
        float phase=fract(t+uv.x*17.);
        float turn=t*46.+uv.x*73.;
        transformed.x+=sin(phase*7.)*.58+sin(turn)*.18+phase*1.24;
        transformed.y+=(1.-phase)*3.54+.019*uv.y*sin(turn*3.)+.025;
        transformed.z+=cos(turn)*.27;
      `);
    };
    materials.push(drifting);
    const petals=finish(confetti,drifting,kind.name+"-petals");
    const width=(kind.count-1)*kind.space;
    petals.geometry.boundingSphere=new T.Sphere(new V(kind.first+width*.5,2,kind.z),width*.5+5);
    petals.userData.bounds=petals.geometry.boundingSphere.clone().translate(root.position);
    zones.push({petals,center:new V(kind.first+width*.5,2,kind.z+root.position.z),range:width*.5+18});
  }

  const flowerPlots=plantingWalk(T,group,{materials,textures,ground,barriers});
  const gardenCenter=new V(40,.53,-24.5+root.position.z);
  let last;
  return function frame(position,now,reduced,frustum){
    if(!reduced)clock.value+=Math.min(100,max(0,now-(last??now)))*.001;
    last=now;
    let active=false;
    flowerPlots.visible=gardenCenter.distanceToSquared(position)<48*48;
    for(const {petals,center,range} of zones){
      petals.visible=!reduced&&center.distanceToSquared(position)<range*range
        &&(!frustum||frustum.intersectsSphere(petals.userData.bounds));
      active=active||petals.visible;
    }
    return active;
  };
}

// One mesh per garden, including the soil, low cedar edging and the plants.
// Plots are local [x, z, width, depth]; their bottom lies on the room floor.
export function flowerBed(T,root,{materials},plots){
  let seed=912051;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI}=Math,tau=PI*2;
  const p=[],rgb=[],idx=[],color=new T.Color();
  function point(x,y,z,tint,b=1){
    color.setHex(tint);
    rgb.push(color.r*b,color.g*b,color.b*b);
    p.push(x,y,z);
  }
  function panel(x,y,z,w,h,d,tint){
    const corners=[[-1,-1],[-1,1],[1,1],[1,-1]];
    const i=p.length/3;
    for(const [u,v] of corners)point(x+u*w*.5,y+h,z+v*d*.5,tint);
    idx.push(i,i+1,i+2,i+2,i+3,i);
    for(let j=0;j<4;j++){
      const edge=[corners[j],corners[(j+1)%4]],k=p.length/3;
      for(const f of [0,1])for(const [u,v] of edge)point(x+u*w*.5,y+h*f,z+v*d*.5,tint,f?.84:.26);
      idx.push(k,k+1,k+2,k+2,k+1,k+3);
    }
  }
  // A curved blade with a brighter keel and a darker shaded side.
  function blade(x,y,z,a,l,h,w,bend,tint,shade){
    const i=p.length/3,u=cos(a),v=sin(a);
    point(x,y,z,tint,shade*.52);
    point(x+l*.57*u-v*w,y+h*.46+bend,z+l*.57*v+u*w,tint,shade*.89);
    point(x+l*.49*u,y+h*.5+bend+w*.27,z+l*.49*v,tint,shade);
    point(x+l*.58*u+v*w,y+h*.49+bend,z+l*.58*v-u*w,tint,shade*.78);
    point(x+l*u,y+h,z+l*v,tint,shade*1.12);
    idx.push(i,i+1,i+2,i,i+2,i+3,i+2,i+1,i+4,i+3,i+2,i+4);
  }
  function stem(x,z,tx,ty,tz){
    const i=p.length/3;
    for(let j=0;j<3;j++){
      const angle=j*tau/3,u=.0033*cos(angle),v=.0033*sin(angle);
      point(x+u,.142,z+v,0x53632e,.39);
      point(tx+u,ty,tz+v,0x819039);
      const b=i+j*2,c=i+(j+1)%3*2;
      idx.push(b,b+1,c,c,b+1,c+1);
    }
  }
  const palettes=[
    [0xfff5dd,0xf5e5fc,0xf4be35],[0xdb422a,0xff8353,0xfdb34c],
    [0x9862b5,0x5f4b99,0xc6abf0],[0xfba0a1,0xd14473,0xffe2db],
    [0xffc724,0xffe57f,0xff932e]
  ];
  function bloom(x,y,z,r,tint,type){
    const count=type===1?7:12,a=tau*rand(),tilt=.51*rand();
    for(let j=0;j<count;j++){
      const theta=a+j*tau/count;
      const cup=type===1?.63:.08;
      const l=r*(.87+.19*rand()),h=r*(cup+tilt*sin(theta-a)+.2*rand());
      const w=r*(type===1?.49:.23),u=cos(theta),v=sin(theta),b=p.length/3;
      point(x,y,z,tint,.45);
      for(const s of [-1,1]){
        point(x+l*.58*u+s*w*v,y+h*.51+.006,z+l*.58*v-s*w*u,tint,.78);
        point(x+l*u+s*w*.6*v,y+h,z+l*v-s*w*.6*u,tint,1.08);
      }
      idx.push(b,b+1,b+3,b+1,b+2,b+3,b+2,b+4,b+3);
    }
    const i=p.length/3;
    point(x,y+r*.32,z,0xffde51);
    for(let j=0;j<8;j++){
      const angle=j*tau/8;
      point(x+r*.29*cos(angle),y+r*.07,z+r*.29*sin(angle),type===4?0x6a311e:0xb85b10);
      idx.push(i,i+1+(j+1)%8,i+1+j);
    }
  }
  for(const [index,[x,z,w,d]] of plots.entries()){
    panel(x,0,z,w,.136,d,0x6d4128);
    panel(x,.136,z,w-.055,.014,d-.055,0x39261a);
    for(const s of [-1,1]){
      panel(x+s*(w*.5-.02),.09,z,.043,.085,d,0x996446);
      panel(x,.09,z+s*(d*.5-.02),w-.08,.085,.043,0xa16a4a);
    }
    const cols=Math.ceil(w*4.7),rows=Math.ceil(d*4.7);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const u=(i+.23+rand()*.54)/cols,v=(j+.23+rand()*.54)/rows;
      const bx=x+(u-.5)*(w-.086),bz=z+(v-.5)*(d-.086);
      const type=(index+Math.floor(u*1.93+.21*sin(8*v)+.25))%5;
      const h=.28+.18*rand()+.18*sin(v*PI)+.06*cos(9*u+index);
      const leaf=rand()<.36?0x486332:type===2?0x728c68:0x658039;
      for(let k=0;k<11;k++){
        const l=.06+.16*rand();
        blade(bx,.14,bz,rand()*tau,l,(.33+rand()*.55)*h-.1,.012+.025*rand(),.06,leaf,.49+rand()*.58);
      }
      if(rand()<.29)continue;
      const tx=bx+.17*(rand()-.5),tz=bz+.17*(rand()-.5);
      stem(bx,bz,tx,h,tz);
      for(let k=1;k<=3;k++){
        const f=k*.23;
        blade(bx+(tx-bx)*f,.142+f*(h-.142),bz+(tz-bz)*f,k*2.4+i,.08,.09,.02,.012,leaf,.86);
      }
      const palette=palettes[type],tint=palette[Math.floor(rand()*2.35)];
      if(type===2){
        // Tight whorls of violet florets on a taller spike.
        for(let k=0;k<24;k++){
          const a=2.4*k,r=.042-.0011*k;
          const f=k/24,px=tx+(bx-tx)*.31*(1-f),pz=tz+(bz-tz)*.31*(1-f);
          blade(px,h-(h-.142)*.31*(1-f),pz,a,r,.029,.014,0,tint,.54+f*.62);
        }
      }else bloom(tx,h,tz,.036+.04*rand(),tint,type);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  g.setIndex(idx);g.computeVertexNormals();
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  materials.push(m);
  const bed=new T.Mesh(g,m);
  bed.name="garden-flower-beds";bed.raycast=()=>{};
  root.add(bed);
  return bed;
}

function plantingWalk(T,root,{materials,textures,ground,barriers}){
  const plots=[];
  for(const side of [-1,1])for(const [x,w] of [[33.9,3.2],[38.4,3.25],[42.83,3.2],[47.2,3.12]]){
    const z=-24.5+side*2.07;
    plots.push([x,z,w,1.72]);
    barriers.push({x,z,width:w,depth:1.72,height:.18});
  }
  const beds=flowerBed(T,root,{materials,textures},plots);
  beds.position.y=ground(40,-24.5);
  // Stagger warm limestone pavers across the axis and between parterres.
  const slabs=[];
  for(let i=0;i<24;i++)for(let j=0;j<3;j++){
    slabs.push([30+(i+.5)*.875,-24.5+(j-1)*.69,.866,.684]);
  }
  for(const x of [36.14,40.63,45.02])for(const s of [-1,1])for(let i=0;i<3;i++){
    slabs.push([x,-24.5+s*(1.418+.771*i),1.066,.761]);
  }
  const stone=new T.MeshStandardMaterial({roughness:.83});
  materials.push(stone);
  const paving=new T.InstancedMesh(new T.BoxGeometry(),stone,slabs.length);
  const transform=new T.Matrix4(),shade=new T.Color();
  slabs.forEach(([x,z,w,d],i)=>{
    paving.setMatrixAt(i,transform.makeScale(w,.053,d).setPosition(x,-.033,z));
    paving.setColorAt(i,shade.setHex(0xb9a993).multiplyScalar(.81+.085*Math.sin(i*5.49)));
  });
  paving.name="parterre-path";paving.raycast=()=>{};
  root.add(paving);
  return beds;
}
