// A single continuous skin from the tip of the tail to the atlas joint.
// Distances are metres. +X is forward, +Y up and the feet straddle Z = 0.
export function makeBrachiosaurus(T,materials){
  const {sin,cos,abs,PI,max,min}=Math, tau=2*PI;
  const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
  const compact=globalThis.matchMedia?.("(pointer:coarse)").matches;
  const colour=v=>new T.Color(v);
  const root=new T.Group(),head=new T.Group(),jaw=new T.Group();
  root.name="brachiosaurus";root.userData.decorative=true;
  head.name="brachiosaurus-atlas";jaw.name="brachiosaurus-mandible";
  root.add(head);head.add(jaw);
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
  materials.push(skin);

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
    function surface(profile,sections,sides,paint,wrap=8,folds=null,axis=null,spine=null,lip=false){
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
        spine?.push({x:px,y:py,sides});
        if(j)arc+=Math.hypot(px-prev[0],py-prev[1],pz-prev[2]);
        prev=row;
        const from=sample(max(0,t-.01)),to=sample(min(end,t+.01));
        const slope=axis??Math.atan2(to[1]-from[1],to[0]-from[0]);
        for(let i=0;i<sides;i++){
          const u=i/sides,a=u*tau,up=cos(a),side=sin(a);
          const ripple=folds?folds(arc,up,px,py):1;
          const square=lip?.364*ease((px-.51)*2.6):0;
          const x=px-sin(slope)*r*up*ripple,y=py+cos(slope)*r*up*ripple*(1+square*side*side);
          const z=pz+w*side*ripple*(1+square*up*up);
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
    return {surface,oval,mesh,get count(){return positions.length/3;}};
  }
  // Bake the relative positions and matching normal changes only once.
  // Three shares these buffers across the herd but clones each set of weights.
  function morphs(mesh,count,offsets){
    const g=mesh.geometry,{position,normal}=g.attributes;
    const targets=Array.from({length:count},()=>new Float32Array(position.array.length));
    for(let i=0;i<position.count;i++){
      const d=offsets(position.getX(i),position.getY(i),position.getZ(i),i);
      for(let j=0;j<count;j++)targets[j].set(d[j],3*i);
    }
    const sample=new T.BufferGeometry().setIndex(g.index);
    const points=position.clone();
    sample.setAttribute("position",points);
    g.morphTargetsRelative=true;
    g.morphAttributes.position=targets.map(a=>new T.BufferAttribute(a,3));
    g.morphAttributes.normal=targets.map(a=>{
      for(let k=0;k<a.length;k++)points.array[k]=position.array[k]+a[k];
      sample.computeVertexNormals();
      const n=sample.attributes.normal.clone();
      for(let k=0;k<a.length;k++)n.array[k]-=normal.array[k];
      return n;
    });
    mesh.updateMorphTargets();
  }
  const trunk=batch(),spine=[];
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
  ],202,38,(x,y,z,v,s,side)=>{
    const flank=sin(7.8*s+.9*sin(v*5)+side);
    const throat=ease((y-5.65)*.58)*ease(-v*1.6);
    const wrinkle=.23*ease((flank-.1)*1.5);
    const vein=.068*cos(23*v+.71*sin(s*1.02))*ease((y-5.1)*.7)*ease(1.1-abs(v));
    const dorsal=ease((v-.19)*2.4);
    const mottling=sin(s*2.19+v*3+.82*side)+.64*sin(s*3.44-v*7)+.32*flank;
    const mask=ease(1.29-abs(mottling)*1.76)*dorsal;
    const spot=ease((cos(6.82*s+v*6)+sin(17*v+1.62*s)+.58*sin(s*3.8)-.87)*2);
    return hide(x,y,z,v).multiplyScalar((1-wrinkle*(throat+.28))*(1-.39*ease((v-.76)*6)+vein+.28*spot-.27*mask));
  },10,(s,v,x,y)=>{
    const alongNeck=ease((y-6)*.52)*ease((14-y)*.65);
    const sternum=.107*ease(-v*2.6-1.25)*alongNeck;
    const tendon=.032*cos(v*19+.46*sin(1.7*s))*alongNeck*(1-v*v);
    const muscle=.081*Math.exp(-((x-2.04-.77*v)**2)*2.6)*(1-v*v);
    return 1+sternum+tendon+muscle+.018*sin(s*8+sin(v*6))*ease(-v+.48)
      +.032*ease(-v)*alongNeck*sin(s*6.4)+.032*ease((v-.89)*10);
  },null,spine);
  const body=trunk.mesh("brachiosaurus-hide",root);
  body.userData.spineGrid={rows:spine.length-1,pitch:spine[0].sides,sides:spine[0].sides};

  // Forelimbs carry the higher shoulder girdle. The hind knee bends
  // forward, with a narrower ankle behind it. Stagger resting footfalls.
  const feet=[];
  for(const fore of [true,false])for(const sign of [-1,1]){
    const limbs=batch(),sections=[],stride=sign*(fore?.24:-.31);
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
    // Pleats gather at the loaded wrist. Keep the original ring and
    // vertex order so that the baked occlusion remains on the same skin.
    const pleat=(y,u)=>ease((1.03-y)*2)*ease((y-.12)*5)*
      cos(27*y+1.29*u+.46*sin(13*y+3*u+sign));
    limbs.surface(rows.map(([x,y,z,r,w])=>[x+stride*ease(1-y/4),y,z*sign,r,w]),34,20,
      (x,y,z,u)=>{
        const grime=ease((.34-y+.062*sin(7*x+z*9)+.036*cos(17*z))*4);
        return hide(x,y,z,.23*u).lerp(olive,.44*grime)
          .multiplyScalar((.61+.41*ease(y/2.4))*(.66+.34*ease(abs(z)))*
            (1+.25*pleat(y,u)-.41*grime));
      },6,(s,v,x,y)=>1+.019*cos(s*12+.9*v)+.027*cos(s*6.5)*ease(1.5-y)
        +.041*pleat(y,v)+.055*ease((.37-y)*4)*ease(y*12),-PI/2,sections);
    // Three tapered keratin claws fan out of the hind pad. Their tips
    // belong to the sole solve, including on a slope or a tight turn.
    if(!fore)for(let i=0;i<3;i++){
      const toe=i-1,size=1-.12*toe;
      const base=-1.81+stride-.052*abs(toe);
      const profile=[];
      for(let j=0;j<=8;j++){
        const k=j/8;
        const r=Math.sqrt(k*(1-k))*2*(1.36-.86*k);
        profile.push([base+.36*k*size,.17-.092*k*k,sign*(.84+.218*toe+.128*k*k),
          .123*r,.116*r]);
      }
      limbs.surface(profile,8,8,(x,y,z,u,s)=>colour(0x47392e)
        .lerp(buff,.55*ease(s*3.1+.21*u)).multiplyScalar(.64+.36*ease(y*6)),1,null,0);
    }

    const leg=limbs.mesh("brachiosaurus-leg-"+feet.length,root);
    leg.userData.skinJoints=[{base:0,sides:sections[0].sides,pitch:sections[0].sides,
      cut:Math.round((sections.length-1)*.432),x:fore?2.14:-2.22,side:sign,radius:fore?1.13:1.35}];
    const [hx,hy,hz]=rows[fore?3:2],[kx,ky]=rows[fore?5:4],[ax,ay]=rows[9];
    const hip=new T.Vector3(hx,hy,sign*hz);
    const kneeX=kx+stride*ease(1-ky/4)-hx,kneeY=ky-hy;
    const ankleX=ax+stride*ease(1-ay/4)-hx,ankleY=ay-hy;
    feet.push({name:leg.name,hip,kneeX,kneeY,ankleX,ankleY,bend:fore?-1:1,
      x:(fore?2.49:-2.19)+stride,z:sign*(fore?.84:.92),offset:(fore?.25:0)+(sign>0?.5:0),
      upper:kneeX**2+kneeY**2,lower:(ankleX-kneeX)**2+(ankleY-kneeY)**2});
    // Interpolate between hip, knee and ankle. Below the ankle the whole
    // foot follows the contact point rigidly, including the hind claws.
    morphs(leg,8,(x,y,z,i)=>{
      const u=clamp((hy-y)/(hy-ky)),v=clamp((ky-y)/(ky-ay));
      const foot=.68*v+.32*ease(v),joint=.68*u+.32*ease(u)-foot;
      // Tilt each skin section with the bones so flexion does not shear
      // the elbow. Blend the bend over the width of the joint.
      const section=sections[Math.floor(i/sections[0].sides)];
      const width=section?(x-section.x)*ease((hy-y)*1.8)*ease((y-ay)*2):0;
      const lower=width*ease(ky-y+.5);
      return [[foot,0,0],[0,foot,0],[0,0,foot],[joint,0,0],[0,joint,0],[0,0,joint],
        [0,width-lower,0],[0,lower,0]];
    });
  }

  const skull=batch(),lower=batch();
  // The high narial arch recedes into the maxilla. Flatten the bite
  // plane and square off the sides of the muzzle to fit the dental arcade.
  skull.surface([
    [-.42,0,0,0,0],[-.21,.001,0,.342,.293],[.02,.009,0,.399,.34],
    [.22,.029,0,.454,.359],[.411,.104,0,.494,.361],[.58,.125,0,.513,.337],
    [.71,.083,0,.46,.304],[.833,-.021,0,.34,.271],[1.038,-.071,0,.262,.266],
    [1.235,-.105,0,.244,.298],[1.353,-.151,0,.213,.273],[1.419,-.212,0,.137,.205],
    [1.446,-.245,0,0,0]
  ],39,24,(x,y,z,v,s,side)=>{
    const cheek=ease(1.32-((x-.382)/.328)**2-((y+.102)/.176)**2);
    const socket=ease(1.64-((x-.32)/.23)**2-((y-.132)/.157)**2);
    const nares=ease(1.38-((x-1.136)/.162)**2-((y+.008)/.079)**2);
    const ridge=ease((y+.05)*4)*ease((x-.19)*1.8)*ease((1.18-x)*3);
    const rim=ease((x-.456)*3.1)*ease((-v-.58)*4);
    const freckles=cos(42*x-7*y)*sin(38*y+7*z);
    return hide(x,y,z,v).lerp(colour(0x896038),ridge*.48)
      .lerp(colour(0x3d352b),rim*.91)
      .multiplyScalar((1-.47*socket+.36*cheek-.58*nares+.12*freckles+.09*ease((.07-x)*3))*
        (1-.68*ease((-v-.91)*11)+.16*ease((v-.68)*4)));
  },4,null,0,null,true);
  jaw.position.set(.245,-.232,0);
  lower.surface([[-.24,-.016,0,0,0],[.04,-.085,0,.172,.286],[.34,-.142,0,.165,.26],
    [.626,-.165,0,.134,.221],[.922,-.192,0,.12,.262],[1.059,-.199,0,.115,.263],
    [1.129,-.204,0,.074,.208],[1.162,-.204,0,0,0]
  ],21,16,(x,y,z,v)=>buff.clone().lerp(earth,ease(v+.77))
    .lerp(colour(0x392221),ease((v-.46)*2.3)).multiplyScalar(.82+.088*sin(21*x+2*v)),3,null,0,null,true);
  const iris=[],lids=[];
  for(const s of [-1,1]){
    const socket=skull.count;
    skull.oval(.313,.137,s*.337,.101,.079,.039,0x382d24);
    const first=skull.count;
    skull.oval(.328,.144,s*.368,.058,.048,.024,0x75502d);
    skull.oval(.338,.147,s*.387,.037,.038,.014,0x141612);
    skull.oval(.354,.165,s*.4,.006,.006,.003,0xd2c7a7,8);
    iris.push({socket,first,end:skull.count,s});
    const lid=skull.count;
    skull.surface([[.087,.159,s*.302,0,0],[.247,.211,s*.346,.033,.037],
      [.342,.211,s*.345,.039,.037],[.549,.189,s*.291,0,0]],12,8,0x706047);
    lids.push({first:lid,end:skull.count,s});
    skull.oval(1.155,-.009,s*.289,.075,.035,.018,0x26211c);
    skull.oval(.033,-.043,s*.33,.024,.041,.012,0x514631,8);
  }
  // Existing baked light belongs to the original vertices only. New
  // folds and oral tissue use local pigment and receive live lighting.
  const headBake=skull.count,jawBake=lower.count;
  for(const s of [-1,1]){
    skull.surface([[.194,.136,s*.34,0,0],[.239,.097,s*.349,.022,.021],
      [.316,.084,s*.36,.024,.024],[.386,.097,s*.356,.021,.023],[.451,.13,s*.334,0,0]],14,8,0x65503a);
    skull.surface([[1.043,-.048,s*.259,0,0],[1.077,.005,s*.266,.019,.019],
      [1.144,.026,s*.279,.018,.022],[1.224,.023,s*.283,.015,.025],[1.25,-.017,s*.281,0,0]],14,8,0x7e684a);
    skull.surface([[.67,-.219,s*.225,0,0],[.84,-.261,s*.226,.029,.023],
      [1.048,-.281,s*.238,.03,.025],[1.207,-.302,s*.26,.035,.022],
      [1.333,-.314,s*.238,.031,.025],[1.398,-.318,s*.187,0,0]],20,8,0x46372c);
  }
  // The tongue and the row of broad spoon-shaped crowns sit inside
  // the lip. The outer lip stays continuous as the mandible hinges.
  const enamel=skull.count;
  const tongue=lower.count;
  lower.oval(.727,-.124,0,.336,.049,.158,0x78433c);
  for(const sign of [-1,1])for(let j=0;j<6;j++){
    const a=j*.216,x=1.322-.321*(1-cos(a)),z=.147*sign*sin(a+.104);
    const y=-.329+.019*j/6,h=.044+.011*cos(a);
    skull.surface([[x,y+.034,z,0,0],[x,y,z,.032,.026],
      [x-.006,y-.52*h,z,.032,.023],[x-.014,y-.94*h,z,.019,.018],
      [x-.022,y-h,z,0,0]],6,8,(x,y,z,v)=>colour(0xc6b591).multiplyScalar(.84+.13*v),1,null,-PI*.5);
  }
  const face=skull.mesh("brachiosaurus-head",head);
  const chin=lower.mesh("brachiosaurus-jaw",jaw);
  face.geometry.userData.bakedVertices=headBake;
  chin.geometry.userData.bakedVertices=jawBake;
  const facialSkin=skin.clone();
  facialSkin.defines={...skin.defines,BROWSE_HEAD:1};
  materials.push(facialSkin);
  for(const mesh of [face,chin]){
    mesh.material=facialSkin;
    const g=mesh.geometry,p=g.attributes.position,wetness=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      wetness[i]=mesh===face?(iris.some(r=>i>=r.first&&i<r.end)?1:i>=enamel?.63:0)
        :i>=tongue?.74:0;
    }
    g.setAttribute("moisture",new T.BufferAttribute(wetness,1));
  }
  morphs(face,2,(x,y,z,i)=>{
    const eye=iris.find(r=>i>=r.socket&&i<r.end);
    const lid=lids.find(r=>i>=r.first&&i<r.end);
    // Stretch the upper eyelid from its fixed brow. Tuck the cornea
    // and dark orbital margin together behind the closed lid.
    const closing=lid?ease(1-((x-.32)/.202)**2)*ease((.248-y)/.076):0;
    return [eye?[0,.91*(.127-y),-.057*eye.s]:[0,-.079*closing,.018*closing*(lid?.s??0)],
      eye&&i>=eye.first?[.014*eye.s,0,0]:[0,0,0]];
  });
  morphs(chin,1,(x,y,z,i)=>{
    const throat=ease((.64-x)*2.18)*ease(-y*6.4);
    return [i>=tongue?[.028,.026,0]:[0,-.047*throat,.16*z*throat]];
  });
  // Integrate the neck tangent along the spine so lowering the head
  // preserves the length and thickness of the neck. Sample the arc twice
  // to avoid shortening at the midpoint of the reach.
  function browseCurve(amount){
    let x=spine[0].x,y=spine[0].y;
    const bend=y=>-1.065*amount*ease((y-4.95)/3)*(1-.45*ease((y-11)/3));
    return spine.map((row,i)=>{
      const prev=spine[i-1]??row,a=bend((prev.y+row.y)*.5),dx=row.x-prev.x,dy=row.y-prev.y;
      x+=dx*cos(a)-dy*sin(a);
      y+=dx*sin(a)+dy*cos(a);
      return {x,y,c:cos(bend(row.y)),s:sin(bend(row.y))};
    });
  }
  const mid=browseCurve(.5),low=browseCurve(1);
  function deltas(x,y,z,i){
    const row=spine[i],dx=x-row.x,dy=y-row.y;
    const bend=p=>[p.x+p.c*dx-p.s*dy-x,p.y+p.s*dx+p.c*dy-y,0];
    const neck=ease((row.y-5.2)/9.05),rise=y-5.2;
    const tail=ease((-x-3)/10.1),length=max(0,-row.x-2.84);
    // Sweep the tail in an arc about the hips. Rotate its cross sections
    // with the spine so the outer edge retains its thickness in a turn.
    // Half and full bends share the two existing morph channels.
    const sweep=radius=>{
      const a=length/radius,r=radius-z;
      return [length-r*sin(a),0,r*(1-cos(a))];
    };
    const ribs=ease((2.7-abs(x-.1))/2.24)*ease((6.1-y)/1.8);
    return [
      [.104*rise*neck,-.104*(x-3)*neck,0],
      [0,0,1.18*neck],
      [0,.17*tail,(1.02+.38*sin(.64*x))*tail],
      sweep(8.2),sweep(4.10),
      [0,(y-4.4)*ribs*.021,z*ribs*.032],
      bend(mid[i]),bend(low[i]),
      [.13*tail**2,.36*tail**3,1.23*tail**3],
      [.052*ribs*z,.049*ribs*z*x,.037*ribs*(y-4)],
      [.04*sin(PI*neck),.13*sin(PI*neck),.49*sin(PI*neck)],
      [.06*sin(PI*neck),-.16*sin(PI*neck),.039*z*ribs]
    ];
  }
  const atlas=[9.052,14.169,0];
  const anchors=deltas(...atlas,spine.findIndex(row=>row.x>=atlas[0]));
  morphs(body,anchors.length,(x,y,z,i)=>deltas(x,y,z,Math.floor(i/spine[0].sides)));

  // Solve each elbow/knee on its anatomical side, relative to the moving
  // shoulder or pelvis. The caller owns the foot path and stance locking.
  const shift=new T.Vector3();
  function plant(leg,f,trunk,step){
    shift.copy(f.hip).applyQuaternion(trunk.quaternion).add(trunk.position).sub(f.hip);
    // The shoulder glides a little with the stride and rises on lift.
    shift.x+=.12*(step?.dx??0);
    shift.y+=.26*max(0,step?.dy??0);
    leg.position.copy(shift);
    const w=leg.morphTargetInfluences;
    w[0]=(step?.dx??0)-shift.x;w[1]=(step?.dy??0)-shift.y;w[2]=(step?.dz??0)-shift.z;
    const dx=f.ankleX+w[0],dy=f.ankleY+w[1],d=max(.01,Math.hypot(dx,dy));
    const along=(f.upper-f.lower+d*d)/(2*d);
    // Soften the final few degrees of extension to avoid a knee snap.
    const reach=f.upper-along*along;
    const across=f.bend*Math.sqrt(reach>.08?reach:.08/(2-reach/.08));
    w[3]=(along*dx-across*dy)/d-f.kneeX;
    w[4]=(along*dy+across*dx)/d-f.kneeY;
    w[5]=w[2]*along/d;
    w[6]=(f.kneeX*w[4]-f.kneeY*w[3])/f.upper;
    w[7]=((f.ankleX-f.kneeX)*(w[1]-w[4])-(f.ankleY-f.kneeY)*(w[0]-w[3]))/f.lower;
  }

  const parts=new WeakMap();
  function pose(t,reaction=0,motion={},instance=root){
    let rig=parts.get(instance);
    if(!rig){
      rig={trunk:instance.getObjectByName(body.name),skull:instance.getObjectByName(head.name),
        mandible:instance.getObjectByName(jaw.name),legs:feet.map(f=>instance.getObjectByName(f.name))};
      parts.set(instance,rig);
    }
    const {trunk,skull,mandible,legs}=rig;
    const alert=ease(reaction),feed=motion.feed??0,walk=motion.walk??0;
    const phase=tau*(motion.phase??0),curve=motion.curve??0,look=motion.look??0;
    const sway=motion.weight??walk*sin(phase),bob=walk*sin(2*phase-.4);
    const blink=motion.blink??0,rock=motion.rock??0;
    skull.children[1].morphTargetInfluences[0]=blink;
    skull.children[1].morphTargetInfluences[1]=(1-blink)*(.73*look+.24*(motion.survey??0));
    trunk.position.set(.051*bob+.16*feed,.059*bob-.081*walk-.083*feed-.042*(motion.impact??0),.184*sway);
    trunk.rotation.set(.024*sway,-.029*walk*cos(phase),.009*bob-.009*feed-.024*rock);
    for(let i=0;i<feet.length;i++){
      const f=feet[i];
      plant(legs[i],f,trunk,motion.step?.(f.x,f.z,f.offset));
    }
    const browse=ease((sin(.39*t-.82)+.35)*.82);
    // A bite closes as the cropped frond recoils. Keep the jaws
    // together while walking and let the heavy neck absorb footfall.
    const bite=2*(motion.chew??.5)-1;
    const shock=motion.impact??0;
    motion.inertia??=0;
    motion.inertia+=(shock-motion.inertia)*(1-Math.exp(-(motion.dt??0)*4));
    const weight=trunk.morphTargetInfluences;
    weight[0]=(.9*browse+.21*sin(.73*t)-.29-.052*bob+.118*motion.inertia-.16*rock)*(1-feed);
    weight[0]+=(.6-weight[0])*alert;
    weight[1]=(.72*sin(.324*t+.47)+.26*cos(.776*t)+1.36*look+.46*curve)*(1-.91*feed);
    weight[1]+=(.86-weight[1])*alert;
    // The animal looks over one shoulder before the neck catches up.
    // Keep the state on the individual, since the young share this rig.
    const aim=weight[1];
    if(motion.dt!==undefined){
      motion.neckAim??=aim;
      motion.neckAim+=(aim-motion.neckAim)*(1-Math.exp(-motion.dt*(2.8+1.6*alert)));
      weight[1]=motion.neckAim;
    }
    weight[2]=sin(t*.56+.31*sin(.43*t))-.46*sway;
    // Anticipate the calf approaching from the inside of the bend.
    // The tail follows the sweep of the hips instead of cutting through
    // the follower. Keep the small travelling wave clear of its shoulder.
    const space=motion.tailSpace??0;
    const tailTarget=.14*curve*(1-space)+space;
    motion.tailBend??=tailTarget;
    motion.tailBend+=(tailTarget-motion.tailBend)*(1-Math.exp(-(motion.dt??1)*3.5));
    const bend=motion.tailBend;
    weight[3]=4*bend*(1-bend);
    weight[4]=bend*(2*bend-1);
    weight[5]=motion.breath??sin(t*1.16);
    weight[8]=.44*sin(.66*t-1.3)-.38*walk*sin(phase-1.36);
    weight[2]*=1-.75*space;
    weight[8]*=1-.75*space;
    weight[9]=sway;
    // Compression of the lower neck on contact fades towards the
    // atlas. The lower ribs expand as weight transfers to the forefeet.
    weight[11]=.7*motion.inertia+.16*shock+.29*feed*(.7-.3*bite);
    weight[10]=.46*sin(.43*t-.57)+.28*walk*sin(phase-1.09)+.54*look-.48*sway+.27*(weight[1]-aim);
    weight[6]=4*feed*(1-feed);
    weight[7]=feed*(2*feed-1);
    const p=skull.position.set(...atlas);
    for(let i=0;i<anchors.length;i++){
      const a=anchors[i];
      p.x+=a[0]*weight[i];p.y+=a[1]*weight[i];p.z+=a[2]*weight[i];
    }
    // The torso uses linear rotation channels at bind-space vertices.
    // Apply those same offsets at the atlas, including on a lowered neck.
    const roll=trunk.rotation;
    p.x-=roll.z*atlas[1];
    p.y+=roll.z*atlas[0];
    p.z+=roll.x*atlas[1]-roll.y*atlas[0];
    p.add(trunk.position);
    const yaw=-.27*aim-(.22*sin(t*.71)+.29*look)*(1-feed)-.52*alert+.13*(motion.survey??0);
    const pitch=(.084-.25*browse+.063*sin(.84*t))*(1-feed)-(.48+.035*bite)*feed-.095*alert;
    skull.rotation.set(.044*sin(.964*t),yaw,pitch,"YXZ");
    skull.quaternion.premultiply(trunk.quaternion);
    // A short cropping stroke precedes closure. The throat swells
    // after the bite, with a smaller follow-through when lifting away.
    if(feed<.78)motion.grip=undefined;
    else if(feed>.839)motion.grip??=t;
    // Time the first closure from arrival, even when the lookout only
    // has one short pause to browse before following the herd.
    const chew=motion.grip===undefined?ease(.53+.64*bite)
      :ease(.52+.72*cos((t-motion.grip)*(instance.scale.x<.9?4.85:4.02)));
    const target=(.012+.206*feed)*chew+alert*(.16+.026*cos(6*t));
    motion.gape??=target;
    motion.gape+=(target-motion.gape)*(1-Math.exp(-23*(motion.dt??1)));
    mandible.rotation.z=-.011-motion.gape;
    motion.bolus??=0;
    motion.bolus+=(feed*(1-chew)-motion.bolus)*(1-Math.exp(-3.61*(motion.dt??1)));
    mandible.children[0].morphTargetInfluences[0]=motion.bolus;
    mandible.rotation.y=.027*feed*sin(3.21*t+.62*sin(.79*t));
  }
  pose(0);
  return {root,pose};
}

// Physical browsable fronds at both stops on each of the two tracks.
// Each crown is one indexed draw, bending from its trunk towards the bite.
// The little leaflets share a rachis, but the tips have more freedom to flex.
export function browseCanopy(T,parent,materials,ridge,surface,pair){
  const {sin,cos,max,min,hypot}=Math;
  const vec=(...v)=>new T.Vector3(...v);
  let seed=8471;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  materials.push(foliage);
  const crowns=[
    [0,15.8,-87.7,14.96,12.67,-85.62],
    [0,-15.64,-99.55,-13.85,16.18,-100.94],
    [1,-6,-80.49,-6.76,10.62,-81.48],
    [1,7.03,-107.75,6.24,10.91,-106.58]
  ].map(([j,x,z,bx,by,bz])=>{
    const positions=[],colors=[],faces=[],pull=[],side=[],depth=[];
    const size=j?.68:1,dy=surface(x,z)-by;
    const tip=vec(bx-x,0,bz-z),len=tip.length();
    const base=new T.Color(0x79634a),light=new T.Color(0x91a14a),dark=new T.Color(0x26432a);
    function vertex(p,c,lightness){
      positions.push(...p.toArray());
      colors.push(c.r*lightness,c.g*lightness,c.b*lightness);
      const flex=T.MathUtils.smoothstep(p.y,-1.85*size,0)*T.MathUtils.smoothstep(p.dot(tip)/(len*len),.08,1);
      pull.push(0,-.6*flex,0);
      side.push(flex,0,0);
      depth.push(0,0,flex);
      return positions.length/3-1;
    }
    // Irregular taper, flared roots and ragged, overlapping old leaf bases.
    const sides=14;
    const tint=Array.from({length:sides},()=>.64+rand()*.7);
    for(let i=0;i<=36;i++){
      const t=i/36,r=size*(.19+.19*(1-t)**8+.018*sin(i*2.61)+.05*(i%2));
      for(let k=0;k<sides;k++){
        const a=k*2*Math.PI/sides;
        const flake=sin(4.61*a+1.82*i)*.5+.5;
        const radius=r+size*(.033*flake+.013*cos(7*a));
        const h=(dy-.24)*(1-t)-.37*size*t+.055*size*sin(3*a+i*1.67);
        const m=vertex(vec(radius*cos(a)+.18*sin(3.2*t),h,radius*sin(a)),base,
          tint[k]*(.61+.32*t)*(.37+.53*rand()+.54*(i%2)+.21*flake));
        const n=k===sides-1?m-k:m+1;
        if(i)faces.push(m-sides,m,n,n,n-sides,m-sides);
      }
    }
    for(let i=0;i<21;i++){
      const a=Math.atan2(tip.z,tip.x)+i*2.4;
      const v=vec(cos(a),0,sin(a)),w=vec(-v.z,0,v.x);
      const tier=i/21,r=i?size*(1.63+.72*rand()-.28*tier):len;
      const arch=size*(i?1.07+2*tier:.88),fall=size*(i?1.91-.48*tier:1.46);
      const tone=dark.clone().lerp(light,.13+rand()*.22+.45*tier);
      const joints=j?14:18;
      for(let k=0;k<=joints;k++){
        const t=k/joints;
        const p=v.clone().multiplyScalar(r*t);
        p.y=-.48*size+arch*sin(1.85*t)-fall*t*t;
        if(!i)p.y=size*(-.47+1.21*t-.74*t*t);
        const h=size*.031*(1-.83*t);
        const l=vertex(p.clone().addScaledVector(w,-h),tone,.94);
        vertex(p.clone().addScaledVector(w,h),tone,1.2);
        if(k)faces.push(l-12,l-11,l,l,l-11,l+1);
        const spread=size*(.06+.37*sin(Math.PI*t)**.6)*(.78+.36*rand());
        for(const sign of [-1,1]){
          const end=p.clone().addScaledVector(w,sign*spread).addScaledVector(v,.2*size*(1+t));
          end.y+=spread*(rand()*.68-.55);
          // Paired leaflets arch upward, rolling away from the shaft.
          const broad=p.clone().lerp(end,.33),outer=p.clone().lerp(end,.68);
          const width=(.043+.024*rand())*size;
          const glint=rand()*.36;
          broad.y+=spread*.18;outer.y+=spread*.21;
          const m=vertex(broad.clone().addScaledVector(v,-width),tone,.52+glint);
          vertex(broad.addScaledVector(v,width),tone,.81+glint);
          outer.y-=width*.44;
          vertex(outer.clone().addScaledVector(v,-width*.67),tone,.79+glint);
          outer.y+=width*.72;
          vertex(outer.addScaledVector(v,width*.67),tone,1+glint);
          vertex(end,tone,1.12+glint);
          faces.push(l,m,m+1,m,m+2,m+1,m+1,m+2,m+3,m+2,m+4,m+3);
        }
      }
    }
    const g=new T.BufferGeometry().setIndex(faces);
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    g.morphTargetsRelative=true;
    g.morphAttributes.position=[pull,side,depth].map(buffer=>new T.Float32BufferAttribute(buffer,3));
    const mesh=new T.Mesh(g,foliage);
    mesh.name="cycad-browse-"+j;
    mesh.position.set(x-ridge.x,by-ridge.y,z-ridge.z);
    mesh.raycast=()=>{};
    parent.add(mesh);
    const {root,motion}=pair[j];
    return {mesh,root,motion,head:root.getObjectByName("brachiosaurus-atlas"),target:tip.add(mesh.position)};
  });
  const mouth=vec(),bite=vec();
  return dt=>{
    for(const {mesh,root,head,motion,target} of crowns){
      // Measure the actual opening at the front tooth row. The new growth
      // bends at the stalk, so the bitten end follows both jaws while the
      // leaf base stays rooted. Release drags briefly before springing back.
      const jaw=head.children[0];
      bite.set(.985,-.093,0).applyQuaternion(jaw.quaternion).add(jaw.position);
      mouth.set(1.23,-.361,0).lerp(bite,.49).applyQuaternion(head.quaternion).add(head.position)
        .multiply(root.scale).applyQuaternion(root.quaternion).add(root.position).sub(target);
      const range=hypot(mouth.x,mouth.z);
      const hold=(1-T.MathUtils.smoothstep(range,.49,.91))*
        (1-T.MathUtils.smoothstep(mouth.y,.01,.19))*
        T.MathUtils.smoothstep(motion.feed,.83,.932);
      const w=mesh.morphTargetInfluences;
      const release=Math.exp(-dt*7.1);
      const move=dt?1-(1-hold)*release:0;
      w[0]+=(hold*min(1.51,max(-.14,-mouth.y/.6))-w[0])*move;
      w[1]+=(hold*mouth.x-w[1])*move;
      w[2]+=(hold*mouth.z-w[2])*move;
    }
  };
}
