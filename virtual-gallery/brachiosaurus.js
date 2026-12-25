// A single continuous skin from the tip of the tail to the atlas joint.
// Distances are metres. +X is forward, +Y up and the feet straddle Z = 0.
export function makeBrachiosaurus(T,materials){
  const {sin,cos,abs,PI,max,min}=Math, tau=2*PI;
  const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
  const compact=globalThis.matchMedia?.("(pointer:coarse)").matches;
  const colour=v=>new T.Color(v);
  const root=new T.Group(),head=new T.Group(),jaw=new T.Group();
  root.name="brachiosaurus";root.userData.decorative=true;
  root.add(head);head.add(jaw);
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
  materials.push(skin);

  // Small scales with irregular seams and occasional larger scutes.
  // This tile is shared by the head, limbs and trunk.
  const size=128,texels=new Uint8Array(size*size*4);
  const cells=[];
  let seed=791;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<256;i++)cells.push([.13+.74*rand(),.16+.68*rand(),.85+.15*rand()]);
  for(let i=0;i<size*size;i++){
    const x=(i%size)/8,y=Math.floor(i/size)/8;
    let near=4,second=4,tint=1;
    for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){
      const a=Math.floor(x)+j,b=Math.floor(y)+k,c=cells[(a&15)+16*(b&15)];
      const d=(x-a-c[0])**2+(y-b-c[1])**2;
      if(d<near){second=near;near=d;tint=c[2];}
      else second=min(second,d);
    }
    const l=255*tint*(.71+.28*ease((second-near)*6));
    texels.set([l,l,l,255],4*i);
  }
  const map=new T.DataTexture(texels,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;skin.map=map;
  skin.addEventListener("dispose",()=>map.dispose());

  const earth=colour(0x7c7056),olive=colour(0x595b43),buff=colour(0xb09b75);
  function hide(x,y,z,v){
    const patch=sin(2.8*x+.71*y+sin(y*2.34)+2.7*z)+.72*sin(3.64*y-4.1*z-.89*x)+.4*sin(5.5*x+y*5.1);
    const band=sin(3*x-1.7*y+sin(4.8*z+x)+.57*patch);
    const freckles=cos(12*x-6*y+9*z)*sin(8*y+z*17);
    const c=earth.clone().lerp(olive,ease(.52+patch*.37));
    c.lerp(buff,.7*ease((-v-.14)*1.3)+.14*ease((patch-.8)*1.1));
    return c.multiplyScalar((1-.28*ease(band+.02)*ease(v+.73)+freckles*.079)*(.64+.36*ease(.94+v)));
  }

  // Cross sections follow the tangent of the spine. Each control is
  // [x, y, z, depth in the sagittal plane, width across the body].
  function batch(){
    const positions=[],indices=[],colours=[],uv=[];
    function surface(profile,sections,sides,paint,wrap=8,folds=null,axis=null){
      if(compact){
        sides=max(8,Math.round(sides*.72));
        sections=max(7,Math.round(sections*.78));
      }
      const end=profile.length-1;
      const sample=t=>{
        const i=min(end-1,Math.floor(t)),s=t-i;
        return profile[i].map((b,k)=>{
          const a=profile[max(0,i-1)][k],c=profile[i+1][k],d=profile[min(end,i+2)][k];
          return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
        });
      };
      let arc=0,prev,base=positions.length/3;
      for(let j=0;j<=sections;j++){
        const t=j/sections*end;
        const row=sample(t),[px,py,pz,r,w]=row;
        if(j)arc+=Math.hypot(px-prev[0],py-prev[1],pz-prev[2]);
        prev=row;
        const from=sample(max(0,t-.01)),to=sample(min(end,t+.01));
        const slope=axis??Math.atan2(to[1]-from[1],to[0]-from[0]);
        for(let i=0;i<sides;i++){
          const u=i/sides,a=u*tau,up=cos(a),side=sin(a);
          const ripple=folds?folds(arc,up,px,py):1;
          const x=px-sin(slope)*r*up*ripple,y=py+cos(slope)*r*up*ripple,z=pz+w*side*ripple;
          const c=typeof paint==="function"?paint(x,y,z,up,arc,side):colour(paint);
          colours.push(c.r,c.g,c.b);positions.push(x,y,z);uv.push(wrap*u,arc*1.63);
          if(j){
            const k=base+(j-1)*sides+i,n=k+(i===sides-1?1-sides:1);
            indices.push(k,n,k+sides,n,n+sides,k+sides);
          }
        }
      }
    }
    function oval(x,y,z,rx,ry,rz,col,n=12){
      const p=[];
      for(let j=0;j<=8;j++){
        const a=PI*j/8;
        p.push([x-rx*cos(a),y,z,ry*sin(a),rz*sin(a)]);
      }
      surface(p,8,n,col,1);
    }
    function mesh(name,parent){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      g.setAttribute("color",new T.Float32BufferAttribute(colours,3));
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);g.computeVertexNormals();
      const m=new T.Mesh(g,skin);
      m.name=name;m.raycast=()=>{};m.userData.decorative=true;
      parent.add(m);return m;
    }
    return {surface,oval,mesh};
  }
  const trunk=batch();
  trunk.surface([
    [-13.3,2.18,.87,0,0],[-12.66,2.07,.65,.067,.058],[-11,1.95,0,.123,.116],
    [-9.28,2.03,-.56,.217,.196],[-7.22,2.61,-.71,.36,.32],[-5.47,3.46,-.38,.54,.46],
    [-4.23,4.01,-.14,.78,.69],[-3.41,4.27,-.03,1.14,.95],[-2.44,4.29,0,1.58,1.32],
    [-1.51,4.2,0,1.77,1.48],[-.48,4.2,0,1.94,1.61],[.57,4.35,0,1.99,1.59],
    [1.55,4.66,0,1.93,1.43],[2.37,4.94,0,1.78,1.32],[3.04,5.36,0,1.49,1.12],
    [3.77,6.01,0,1.22,.912],[4.51,6.9,0,1.016,.747],[5.11,7.93,0,.859,.62],
    [5.68,9.23,0,.734,.53],[6.09,10.59,0,.615,.448],[6.56,11.8,0,.499,.366],
    [7.17,12.93,0,.418,.32],[8.01,13.79,0,.36,.286],[8.77,14.12,0,.326,.256],
    [9.16,14.17,0,.283,.25],[9.37,14.12,0,0,0]
  ],136,32,(x,y,z,v,s,side)=>{
    const flank=sin(7.8*s+.9*sin(v*5)+side);
    const throat=ease((y-5.65)*.58)*ease(-v*1.6);
    const wrinkle=.23*ease((flank-.1)*1.5);
    const vein=.068*cos(23*v+.71*sin(s*1.02))*ease((y-5.1)*.7)*ease(1.1-abs(v));
    const spot=ease((cos(6.82*s+v*6)+sin(17*v+1.62*s)+.58*sin(s*3.8)-.87)*2);
    return hide(x,y,z,v).multiplyScalar((1-wrinkle*(throat+.28))*(1-.32*ease((v-.76)*6)+vein+.24*spot));
  },10,(s,v,x,y)=>1+.014*sin(s*8+sin(v*6))*ease(-v+.48)+.025*ease(-v)*ease((y-6)*.5)*sin(s*6.4)+.032*ease((v-.89)*10));
  const body=trunk.mesh("brachiosaurus-hide",root);

  // Forelimbs carry the higher shoulder girdle. The hind knee bends
  // forward, with a narrower ankle behind it. Stagger resting footfalls.
  const limbs=batch();
  for(const fore of [true,false])for(const sign of [-1,1]){
    const stride=sign*(fore?.24:-.31);
    const rows=fore?[
      [1.86,6.08,.52,0,0],[2,5.53,.76,.67,.45],[2.19,4.77,.89,.85,.65],
      [2.35,4.12,.945,.77,.57],[2.16,3.41,.971,.658,.519],[2.08,2.89,.95,.584,.474],
      [2.23,2.32,.91,.478,.428],[2.37,1.35,.86,.386,.363],[2.39,.85,.84,.421,.402],
      [2.43,.46,.84,.454,.43],[2.48,.18,.84,.518,.456],[2.49,-.015,.84,.51,.46],
      [2.5,-.045,.84,0,0]
    ]:[
      [-2.43,5.59,.56,0,0],[-2.39,4.86,.78,.83,.53],[-2.31,4.2,.84,1.08,.73],
      [-2.2,3.37,.91,.942,.677],[-1.93,2.54,.91,.72,.55],[-2.09,2.06,.89,.61,.49],
      [-2.33,1.47,.87,.52,.431],[-2.43,1.08,.876,.463,.401],[-2.38,.65,.91,.465,.426],
      [-2.29,.39,.918,.551,.48],[-2.22,.18,.919,.599,.522],[-2.19,-.02,.921,.598,.517],
      [-2.18,-.05,.92,0,0]
    ];
    limbs.surface(rows.map(([x,y,z,r,w])=>[x+stride*ease(1-y/4),y,z*sign,r,w]),34,20,
      (x,y,z,u)=>hide(x,y,z,.23*u).multiplyScalar((.64+.38*ease(y/2.4))*(.66+.34*ease(abs(z)))),
      6,(s,v,x,y)=>1+.019*cos(s*12+.9*v)+.027*cos(s*6.5)*ease(1.5-y),-PI/2);
    if(!fore)for(let i=0;i<3;i++){
      limbs.oval(-1.652+stride-.067*abs(i-1),.126,sign*(.85+(i-1)*.226),.13,.114,.112,0x625443,8);
    }
  }
  limbs.mesh("brachiosaurus-legs",root);

  const skull=batch(),lower=batch();
  // A pronounced nasal arch, cheek, narrow lower jaw and broad lip.
  skull.surface([
    [-.42,0,0,0,0],[-.21,.001,0,.332,.283],[.02,.014,0,.393,.33],
    [.22,.046,0,.431,.34],[.411,.09,0,.458,.35],[.58,.114,0,.482,.341],
    [.71,.082,0,.448,.32],[.833,-.011,0,.354,.302],[1.038,-.093,0,.27,.296],
    [1.235,-.142,0,.231,.305],[1.353,-.175,0,.196,.265],[1.419,-.191,0,.124,.171],
    [1.446,-.2,0,0,0]
  ],39,24,(x,y,z,v)=>hide(x,y,z,v).multiplyScalar(
    1-.49*ease(1.26-((x-.32)/.21)**2-((y-.14)/.13)**2)+.21*cos(x*23+y*8)*ease(-v+.38)
    -.52*ease((-v-.85)*7)+.16*ease((.07-x)*3)
  ),4,null,0);
  jaw.position.set(.245,-.232,0);
  lower.surface([[-.24,-.016,0,0,0],[.04,-.085,0,.153,.279],[.34,-.142,0,.152,.257],
    [.626,-.172,0,.105,.23],[.922,-.189,0,.084,.246],[1.059,-.191,0,.074,.234],
    [1.129,-.196,0,.055,.173],[1.162,-.204,0,0,0]
  ],21,16,(x,y,z,v)=>buff.clone().lerp(earth,ease(v+.84))
    .lerp(colour(0x291e18),ease((v-.53)*2.34)),3,null,0);
  for(const s of [-1,1]){
    skull.oval(.313,.137,s*.313,.122,.094,.054,0x3a332a);
    skull.oval(.328,.144,s*.364,.055,.053,.027,0x875021);
    skull.oval(.338,.148,s*.38,.041,.042,.018,0x151716);
    skull.oval(.354,.166,s*.395,.011,.011,.006,0xd2c7a7,8);
    skull.surface([[.11,.179,s*.301,0,0],[.247,.221,s*.322,.031,.037],
      [.342,.216,s*.34,.032,.037],[.481,.16,s*.317,0,0]],12,8,0x5f5642);
    skull.oval(1.141,-.026,s*.271,.072,.041,.022,0x29261f);
    skull.oval(.033,-.043,s*.316,.032,.051,.018,0x453e34,8);
  }
  skull.mesh("brachiosaurus-head",head);
  lower.mesh("brachiosaurus-jaw",jaw);

  // Keep the shoulder fixed, spreading the bend along successive neck
  // segments. The head follows the same deformed atlas point. Morphs avoid
  // streaming the skin to the GPU or rebuilding its geometry every frame.
  const atlas=[9.052,14.169,0];
  function deltas(x,y,z){
    const neck=ease((y-5.2)/9.05),rise=y-5.2;
    const tail=ease((-x-3)/10.1);
    const ribs=ease((2.7-abs(x-.1))/2.24)*ease((6.1-y)/1.8);
    return [
      [.104*rise*neck,-.104*(x-3)*neck,0],
      [0,0,1.18*neck],
      [0,.17*tail,1.02*tail],
      [0,0,.5*sin(.64*x)*tail],
      [0,(y-4.4)*ribs*.021,z*ribs*.032]
    ];
  }
  const g=body.geometry,position=g.attributes.position;
  const anchors=deltas(...atlas);
  const targets=anchors.map(()=>new Float32Array(position.count*3));
  for(let i=0;i<position.count;i++){
    const offsets=deltas(position.getX(i),position.getY(i),position.getZ(i));
    for(let j=0;j<targets.length;j++)targets[j].set(offsets[j],i*3);
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=targets.map(a=>new T.BufferAttribute(a,3));
  body.updateMorphTargets();
  const weight=body.morphTargetInfluences;
  function pose(t,reaction=0){
    const look=ease(reaction);
    const browse=ease((sin(.39*t-.82)+.35)*.82);
    weight[0]=.9*browse+.21*sin(.73*t)-.29;
    weight[0]+=(.6-weight[0])*look;
    weight[1]=.72*sin(.324*t+.47)+.26*cos(.776*t);
    weight[1]+=(.86-weight[1])*look;
    weight[2]=sin(t*.56+.31*sin(.43*t));
    weight[3]=cos(.85*t+.5);
    weight[4]=sin(t*1.16);
    head.position.set(atlas[0]+anchors[0][0]*weight[0],atlas[1]+anchors[0][1]*weight[0],anchors[1][2]*weight[1]);
    head.rotation.set(.044*sin(.964*t),-.27*weight[1]-.22*sin(t*.71)-.52*look,.084-.25*browse+.063*sin(.84*t)-.095*look,"YXZ");
    jaw.rotation.z=-.019-(.017+.06*browse)*(.5+.5*cos(t*3.46+.52*sin(t)))-look*(.16+.026*cos(6*t));
  }
  pose(0);
  return {root,pose};
}
