// Small wildlife is modelled in millimetres, facing local +X. Each moving
// section is one indexed surface and is shared by all members of its species.
export function gardenInsects(T,root,{materials,textures,ground}){
  const {sin,cos,PI,abs,pow}=Math, tau=2*PI;
  const group=new T.Group();
  group.name="garden-insects";
  root.add(group);
  const entries=[];
  function material(m){materials.push(m);return m;}
  const shell=material(new T.MeshStandardMaterial({vertexColors:true,metalness:.093,roughness:.37}));
  const carapace=material(new T.MeshStandardMaterial({vertexColors:true,metalness:.15,roughness:.42}));
  // A broad reflection of the sky breaks up on the elytra. Fine facets
  // follow the head in bind space and a darker pseudopupil follows the eye.
  function finish(m,compound){
    m.customProgramCacheKey=()=>compound?"compound-eye":"elytra";
    if(compound)m.defines={INSECT_EYE:1};
    m.onBeforeCompile=s=>{
      const varying="varying vec3 insectP;varying float facets;\n";
      s.vertexShader=varying+`
        #ifdef INSECT_EYE
          attribute float ommatidia;
        #endif
      `+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        insectP=position;
        #ifdef INSECT_EYE
          facets=ommatidia;
        #else
          facets=0.;
        #endif
      `);
      s.fragmentShader=varying+s.fragmentShader.replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        vec3 p=insectP;
        vec2 u=vec2(p.x+p.z*.617,p.y-p.z*.456)*mix(4.2,2.86,facets);
        u.x+=.5*mod(floor(u.y),2.);
        float cell=smoothstep(.31,.55,length(fract(u)-.5));
        float fleck=fract(sin(dot(floor(u),vec2(42.14,21.61)))*715.3);
        float detail=1.-smoothstep(.44,1.34,length(fwidth(u)));
        float viewD=max(0.,dot(normal,normalize(vViewPosition)));
        diffuseColor.rgb*=1.+detail*((fleck-.5)*.19-cell*(.079+.35*facets));
        diffuseColor.rgb*=1.-.84*facets*smoothstep(.929,.978,viewD);
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.06,.78,.32),vec3(.58,1.,1.16),
          smoothstep(-.86,4.1,p.y)),facets);
        roughnessFactor=mix(roughnessFactor+.09*detail*(fleck-.5),.211,facets);
      `).replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 skyRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float dome=smoothstep(-.63,.82,skyRay.y);
        float gloss=.25+.75*pow(1.-viewD,2.);
        vec3 sheen=vec3(.106,.134,.153)*dome*gloss*(.64+.33*facets);
        sheen+=vec3(.14,.19,.22)*smoothstep(.92,.999,skyRay.y)*(.32+.39*facets);
        reflectedLight.indirectSpecular+=sheen*min(1.,.54*length(irradiance));
      `);
    };
  }
  finish(shell,false);
  finish(carapace,true);
  const velvet=material(new T.MeshStandardMaterial({vertexColors:true,roughness:.78}));
  // Use signed leaf coordinates for a folded midrib and ascending
  // lateral veins. Integrate their contrast away below a pixel.
  velvet.onBeforeCompile=s=>{
    s.vertexShader="attribute vec2 lamina;varying vec2 venation;\n"+s.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nvenation=lamina;");
    s.fragmentShader="varying vec2 venation;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float u=abs(venation.x),v=venation.y;
      float pixel=max(.001,fwidth(venation.x));
      float rib=1.-smoothstep(.014,.055+pixel,u);
      float vein=9.*v-u*(.72+.45*v)+.064*sin(v*32.)+.08*venation.x;
      float veinWidth=max(.001,fwidth(vein));
      float network=1.-smoothstep(.018,.049+veinWidth,abs(fract(vein+.5)-.5));
      float pigment=.57*rib*(1.-v)*min(1.,.086/pixel)+
        .31*network*(1.-u*u)*min(1.,.075/veinWidth);
      diffuseColor.rgb*=1.+step(.0001,v)*pigment*vec3(1.46,.91,.62);
    `);
  };
  function mesh(parent,g,m){
    const o=new T.Mesh(g,m);
    o.raycast=()=>{};
    parent.add(o);
    return o;
  }

  // Sweep tapered cross sections along a spine, or along a jointed limb.
  function surface(){
    const p=[],rgb=[],idx=[],facets=[];
    function rings(rows,n,point,tint,eye=0){
      const start=p.length/3,c=new T.Color(tint);
      for(let i=0;i<=rows;i++)for(let j=0;j<n;j++){
        const u=tau*j/n,v=point(i,cos(u),sin(u));
        p.push(v[0],v[1],v[2]);
        const tone=v[3]??1;
        const paint=v[4]??c;
        rgb.push(paint.r*tone,paint.g*tone,paint.b*tone);facets.push(eye);
        if(i){
          const a=start+i*n+j,b=start+i*n+(j+1)%n;
          idx.push(a-n,b-n,a,b-n,b,a);
        }
      }
    }
    function oval(x,y,z,l,h,w,color,n=10,eye=0){
      const rows=n/2;
      rings(rows,n,(i,c,s)=>{
        const a=PI*i/rows,r=sin(a);
        return [x-l*cos(a),y+h*r*c,z+w*r*s,.82+(.24+eye*.31)*c*r];
      },color,eye);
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
      g.setAttribute("ommatidia",new T.Float32BufferAttribute(facets,1));
      return g;
    }
    return {oval,tube,geometry,rings,get count(){return facets.length;}};
  }

  // Forked head and thorax horns on the rhinoceros beetle. The stag beetle
  // has a much flatter head with paired, inward-curving toothed mandibles.
  function scarab(stag){
    const back=surface(),head=surface(),leg=surface();
    const chitin=stag?0x53342e:0x5b3021,russet=stag?0x784832:0x8d4d28;
    const black=0x30241f;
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
    // Three prolegs / middle / hind contacts per half-cycle. Give
    // each tripod a horizontal reach and an independent lift channel.
    for(const d of [-1,1])for(let j=-1;j<=1;j++){
      const x=j*13,k=x+j*8;
      leg.tube([[x,10,d*7,1.4],[x+j*4,11,d*14,2.5],[k,13,d*21,1.48],
        [k+j*4,6,d*23,1.09],[k+j*8,2,d*26,1.39],[k+j*10,1,d*27,.8],
        [k+j*12,.8,d*30,.59],[k+j*13,.1,d*30,.06]],black,8);
      for(let i=0;i<3;i++)leg.tube([[k+j*(4+i),6-i,d*(23+i*.65),.85],[k+j*(4+i),7-i,d*(26+i*.65),.04]],chitin);
    }
    const limbs=leg.geometry(),pos=limbs.attributes.position;
    const motion=Array.from({length:4},()=>new Float32Array(pos.count*3));
    for(let i=0;i<pos.count;i++){
      const triplet=Math.sign(pos.getZ(i))*(abs(pos.getX(i))>11?1:-1);
      const reach=T.MathUtils.smoothstep(abs(pos.getZ(i)),8,26);
      const slot=triplet>0?0:2;
      motion[slot][i*3]=reach;
      motion[slot+1][i*3+1]=reach;
    }
    limbs.morphTargetsRelative=true;
    limbs.morphAttributes.position=motion.map(arr=>new T.BufferAttribute(arr,3));
    return {back:back.geometry(),head:head.geometry(),limbs};
  }

  function texture(draw,width=256,height=width){
    const tile=document.createElement("canvas");
    tile.width=width;tile.height=height;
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
      // Use the actual ruled segment between successive cedar rail
      // sections. The analytic curve sits half a millimetre above it.
      const rail=a=>.9205+.16*cos(.72*a)+.14*pow(a/3.6,8);
      const start=Math.floor((z+27)/.225)*.225;
      const slope=bridge?(rail(start+.225)-rail(start))/.225:0;
      const y=bridge?rail(start)+slope*(z+27-start):.484;
      const item=animal(stag?"stag-beetle":"rhinoceros-beetle",x,y,z,.147),o=item.o;
      o.rotation.order="XYZ";
      o.rotation.x=-Math.atan(slope);
      o.rotation.y=sign*1.57+(stag?.32:.20);
      const thorax=mesh(o,back,shell),skull=mesh(o,head,shell),legs=mesh(o,limbs,shell);
      const patch=mesh(o,contact,shadow);patch.rotation.x=-PI/2;patch.position.y=.3;
      skull.position.set(20,12,0);
      const anchor=o.position.clone();
      const forward=new T.Vector3(.001,0,0).applyEuler(o.rotation);
      item.move=t=>{
        const q=t+sign*3.5,search=pow(.5+.5*sin(q*1.42),4);
        thorax.position.y=.35*sin(q*2.2);
        skull.rotation.z=.09+.14*search+.022*sin(q*4.8);
        skull.rotation.y=.10*sin(q*1.79)*search;
        // Integrate stance in travelled millimetres. A planted claw
        // cancels the body's translation, including when backing up.
        const phase=(.5+.5*sin(q*.96+.43*sin(.81*q)));
        const distance=(bridge?16:26)*(T.MathUtils.smoothstep(phase,.08,.91)-.5);
        o.position.copy(anchor).addScaledVector(forward,distance);
        for(let n=0;n<2;n++){
          // End each excursion on double support, never mid-swing.
          const stride=bridge?8:26/3,u=distance/stride+n*.5;
          const cycle=u-Math.floor(u),swing=Math.max(0,(cycle-.61)/.39);
          const w=legs.morphTargetInfluences;
          w[2*n]=stride*(.305-cycle+T.MathUtils.smoothstep(swing,.14,.86));
          w[2*n+1]=2.16*sin(PI*swing)**2;
        }
      };
    }
  }

  // The forewing and hindwing have separate roots and stroke phases.
  // Keep one atlas per species. Local x is chord, v runs from hinge to tip.
  function wings(dragon,blue){
    let seed=dragon?317:blue?781:201;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const map=texture(ctx=>{
      for(let k=0;k<2;k++){
        ctx.save();ctx.translate(256*k,0);
        const line=(width,paint,d)=>{
          ctx.lineWidth=width;ctx.strokeStyle=paint;
          ctx.stroke(new Path2D(d));
        };
        const dot=(x,y,w,h,tilt,color)=>{
          ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,tilt,0,tau);ctx.fill();
        };
        const ink=dragon?"#4c392a":"#1e1b21";
        const path=dragon?(k?
          "M130 508 Q98 466 39 381 C-2 309 41 151 95 50 Q158 -47 208 103 C226 213 187 428 130 508Z":
          "M130 508 Q73 404 48 291 Q24 138 91 56 C162 -44 222 74 219 137 Q211 315 130 508Z"
          ):k?
          "M129 504 C87 499 38 455 26 390 Q8 354 20 326 Q8 266 27 234 Q18 193 57 152 Q83 78 145 56 Q212 19 229 86 C255 190 218 348 129 504Z":
          "M127 504 Q70 441 40 365 Q3 316 33 274 Q27 216 68 161 Q97 80 192 19 Q226 6 234 51 C249 168 212 323 127 504Z";
        const shape=new Path2D(path),g=ctx.createLinearGradient(18,120,214,480);
        const colors=dragon?["#ace1dd76","#ecddbd56","#bdede479","#e7b760ad"]:
          blue?["#152947","#358dcf","#75dedc","#122633"]:
          ["#ed9b37","#ffb340","#ec631a","#a3371b"];
        colors.forEach((v,j)=>g.addColorStop(j/3,v));
        ctx.fillStyle=g;ctx.fill(shape);ctx.save();ctx.clip(shape);
        if(dragon){
          // Stagger adjacent crossveins between the radial sectors. Their
          // spacing shrinks towards the nodus and the narrow wing base.
          for(let row=0;row<31;row++)for(let j=0;j<13;j++){
            const y=13+row*16,x=(j+(row%2)*.5)*19;
            const b=2.5*rand();
            line(1.46,"#392c22d9",`M${x} ${y} l9 -6 10 6 M${x+9} ${y-6} l${b-1.25} -10`);
            if(rand()<.26)dot(x+8,y,8,6,0,"#ffe4a72a");
          }
          for(let i=0;i<7;i++){
            const x=38+i*29;
            line(2.36+i*.18,"#392f24e6",`M130 506 Q${x} 341 ${x} 166 Q${x} 102 ${x+12} 15`);
          }
          line(3,ink,"M132 501 Q184 377 194 243 L220 238");
          line(3.2,ink,"M129 508 Q104 430 109 300 L175 261");
          line(6,"#423226",path);
          dot(194,77,16,24,-.25,"#793e26");
          dot(193,76,8,19,-.25,"#b86231");
        }else{
          // Dark margins, a closed discal cell, radial forks and a row
          // of submarginal eyespots over a wash of coloured scales.
          line(17,ink,"M131 498 Q66 410 85 259 Q121 194 175 224 Q178 357 131 498Z");
          for(const [x,y,a,b,c,d] of [[107,461,63,452,20,394],[89,388,63,388,0,320],
            [86,318,54,330,-8,242],[86,260,47,238,0,201],[121,224,98,171,23,108],
            [145,215,111,147,105,36],[159,221,166,113,163,20],[171,227,202,161,244,103],
            [165,294,223,293,247,232],[151,397,194,395,248,311]]){
            line(6.3+rand()*3,ink,`M${x} ${y} Q${a} ${b} ${c} ${d}`);
          }
          line(49,ink,path);
          line(9,"#564339",path);
          line(4,"#ead0a1",path);
          const arc=k?[[44,359],[38,297],[47,246],[69,188],[110,131],[155,81],[191,67],[209,101]]:
            [[63,368],[47,309],[56,261],[79,209],[107,159],[154,100],[190,65],[208,96]];
          for(const [j,[x,y]] of arc.entries()){
            dot(x,y,17,21,.38,ink);
            dot(x+1,y-4,10,j>4?14:9,.43,blue?"#d3f7ea":"#ffe8c0");
            if(j>3)dot(x+9,y+20,4,6,.72,"#fcecc9");
          }
          if(!k){
            line(16,ink,"M118 137 Q192 169 242 226");
            for(let i=0;i<4;i++)dot(132+i*25,119+i*14,8+rand()*3,15,.46,"#ffebc7");
          }
          for(let i=0;i<2400;i++){
            dot(256*rand(),512*rand(),.7,1.7,rand()-.5,rand()<.5?"#f7d68a40":"#211f2949");
          }
        }
        ctx.restore();line(dragon?4:3,ink,path);
        ctx.restore();
      }
    },512);
    const mat=material(new T.MeshStandardMaterial({map,side:T.DoubleSide,transparent:dragon,
      alphaTest:dragon?.04:.36,depthWrite:!dragon,roughness:dragon?.23:.52,metalness:dragon?.18:.04}));
    mat.forceSinglePass=true;
    mat.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        float rimWing=1.-abs(dot(normal,normalize(vViewPosition)));
        vec3 skyWing=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float gleamWing=smoothstep(.13,.99,skyWing.y);
        reflectedLight.indirectSpecular+=vec3(.32,.47,.54)*gleamWing*(.16+.56*rimWing*rimWing)*
            min(1.,length(irradiance)*.58);
      `);
    };
    function membrane(hind){
      const length=dragon?(hind?54:58):(hind?39:53);
      const width=dragon?(hind?19:14):(hind?34:36);
      const grid=new T.PlaneGeometry(width,length,7,13),p=grid.attributes.position;
      const uv=grid.attributes.uv,flex=new Float32Array(p.count*3);
      for(let i=0;i<p.count;i++){
        const n=uv.getY(i),x=p.getX(i);
        const rake=dragon?(hind?-11:6):(hind?-16:5);
        const chord=x*n;
        const y=.45*sin(PI*n)*cos(x*.47)+.0014*(length*n)**2-.0035*x*x;
        p.setXYZ(i,x+rake*n,y,length*n);
        uv.setX(i,(uv.getX(i)+Number(hind))*.5);
        flex[3*i+1]=(.32*chord-5.85*n**3);
        flex[3*i+2]=-.048*chord;
      }
      grid.computeVertexNormals();
      grid.morphTargetsRelative=true;
      const d=new T.BufferAttribute(flex,3);
      grid.morphAttributes.position=[d];
      // Use matching normals so a receding wing changes its reflected sky.
      const tmp=new T.BufferGeometry().setIndex(grid.index);
      const bent=p.clone();
      for(let i=0;i<flex.length;i++)bent.array[i]+=flex[i];
      tmp.setAttribute("position",bent);tmp.computeVertexNormals();
      const dn=tmp.attributes.normal;
      for(let i=0;i<flex.length;i++)dn.array[i]-=grid.attributes.normal.array[i];
      grid.morphAttributes.normal=[dn];
      return grid;
    }
    return {fore:membrane(false),hind:membrane(true),mat};
  }
  const blueWing=wings(false,true),copperWing=wings(false,false),clearWing=wings(true,false);
  function flyer(dragon){
    const p=surface(),dark=dragon?0x163038:0x363130;
    const teal=0x30bfc6,buff=0xf1d699,jet=0x231d21;
    const abdomen=dragon?5.1:2.34;
    // Overlapping sclerites taper to paired anal appendages.
    const stripe=new T.Color(teal),base=new T.Color(dark),cream=new T.Color(0xc9a35f);
    const pale=new T.Color(0x89ded1);
    for(let j=0;j<10;j++){
      const radius=dragon?1.68+.79*pow(1-j/9,2)+.31*pow(sin(PI*j/9),3):2.92-.174*j;
      const side=j===7||j===8?pale:stripe;
      p.rings(5,16,(i,c,a)=>{
        const x=-4.34-(j+1-i*.208)*abdomen;
        const r=radius*(i===0?.79:i===1?.874:i===4?.96:i===5?.922:1);
        const pigment=dragon?(i>1&&i<5&&c<.95&&c>-.35?side:base):(i===1?cream:base);
        const brightness=(.97+.3*c)*(i===0?.43:i===5?.63:1);
        return [x,r*c,r*a,brightness,pigment];
      },dark);
    }
    p.oval(-4.34-10*abdomen,0,0,1.27,1.43,1.42,dark,10);
    if(dragon)for(const d of [-1,1]){
      p.tube([[-54.1,0,d*.86,.64],[-56.7,.52,d*1.02,.39],[-58.15,.71,d*.57,.13]],jet);
    }
    p.oval(-1,.08,0,8.92,4.94,4.29,dark,18);
    p.oval(3.54,.48,0,4.39,4.21,4.05,dragon?0x126983:0x493832,16);
    for(const d of [-1,1]){
      if(dragon){
        for(let h=0;h<3;h++){
          const x=1-h*2.87;
          p.tube([[x-1,-2.48,d*2.84,.23],[x+1,.07,d*3.98,.78],[x+2.27,2.27,d*3.55,.64],[x+2.88,3.12,d*2.19,.31]],
            h===1?0x9deadd:teal,8);
        }
        p.tube([[-7,2.57,d*.92,.23],[-1,4.85,d*.98,.66],[3.9,4.28,d*1.49,.35]],0x4ac3bc);
      }else{
        for(let i=0;i<7;i++)p.oval(i*1.99-6,.87,d*(4.13-.091*(i-3)**2),.51,.72,.41,buff,6);
        for(let i=0;i<33;i++){
          const a=i*2.399,x=-6+.37*i,y=cos(a)*4.21,z=sin(a)*3.86*d;
          p.tube([[x,y*.83,z*.81,.27],[x-.73,y*1.11,z*1.18,.076]],i%4?0x674939:buff,4);
        }
      }
    }
    const brow=p.count;
    p.oval(8.57,.91,0,4.31,3.82,4.1,dragon?0x254946:jet,14);
    for(const d of [-1,1]){
      const size=dragon?4.04:2.29;
      p.oval(9.53,1.97,d*(dragon?3.36:3.13),size,size*1.08,size*.894,
        dragon?0x648f94:0x64543d,28,1);
      p.oval(12.23,-.87,d*1.03,1.58,1.32,1.19,dragon?0xc4ba70:buff,10);
      if(dragon){
        p.tube([[11.4,3,d*.77,.19],[13.21,4.44,d*.98,.109],[14.3,5.37,d*1.19,.048]],jet);
        p.oval(11.81,.41,d*.86,1.75,.97,1.45,0x899768,12);
      }else{
        p.tube([[10,2,d*2,.36],[16,6.43,d*4,.28],[23,9.17,d*8,.21],[28,10.23,d*11,.29]],dark);
        p.oval(28.65,10.41,d*11.28,1.64,.61,.66,dark,8);
        p.oval(29.71,10.49,d*11.38,.67,.54,.56,buff,6);
      }
    }
    const feeler=p.count;
    if(!dragon){
      p.tube([[12,-1,0,.23],[13,-4,.1,.24],[12.11,-6.8,.11,.19],[10.44,-8.71,.53,.14],[9.73,-10.6,.48,.084]],0x6e4121);
    }
    const hip=p.count,tarsi=[];
    // While airborne the hooked tarsi fold against the thorax. The
    // abdomen stays free to counter-pitch as the forelegs catch the perch.
    for(const d of [-1,1])for(let j=-1;j<=1;j++){
      const x=j*4.47,k=x+j*2.47;
      const path=[[x,-1.75,d*2.97,.74],[x+1.31,-3.28,d*4.05,.51],
        [k+1.8,-4.3,d*6.81,.53],[k+1.31,-5.32,d*6.91,.38],
        [k+1.21,-8.61,d*5.25,.28],[k-.02,-9.75,d*4.63,.24],
        [k-.74,-9.9,d*3.81,.135],[k-.96,-10.07,d*3.59,.067]];
      tarsi.push({start:p.count,tip:p.count+42});
      p.tube(path,dark);
      if(dragon)for(let h=0;h<3;h++){
        const y=-5.36-.94*h,z=6.89-.46*h;
        p.tube([[k+1.36,y,z*d,.17],[k+2.27,y-.61,d*(z-.33),.04]],jet,4);
      }
    }
    const g=p.geometry(),pos=g.attributes.position;
    g.userData.tarsi=tarsi;
    const bend=Array.from({length:3},()=>new Float32Array(pos.count*3));
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      if(i<brow){
        const u=T.MathUtils.smoothstep(-x,5,dragon?55:26);
        bend[1][3*i+1]=(dragon?6.37:3.44)*u;
        bend[1][3*i+2]=1.61*u;
      }else if(i<feeler){
        bend[2][3*i]=-z*.223;
        bend[2][3*i+2]=(x-6)*.223;
      }else{
        const u=T.MathUtils.smoothstep(-y,2.8,10);
        bend[0][3*i]=(i>=hip?-5.27:3.32)*u;
        bend[0][3*i+1]=(i>=hip?3.81:6.32)*u;
        bend[0][3*i+2]=i>=hip?-.236*z*u:0;
      }
    }
    g.morphTargetsRelative=true;
    g.morphAttributes.position=bend.map(arr=>new T.BufferAttribute(arr,3));
    return g;
  }
  const odonate=flyer(true),lepidoptera=flyer(false);

  // Flower and reed tips are in the same local coordinates as the feet.
  // The tip is the origin. A slender stem continues down to its actual bed.
  function roost(dragon,height,byStone){
    const p=surface(),leaf=0x60863a;
    const stem=[[-49,-height-55,26,5.5],[-57,-height*.61,-6,4.71],[-19,-height*.31,-22,3.26],
      [6,-height*.116,-10,2.87],[1,-17,0,2.15],[0,-5,0,1.19]];
    // One of the two nectar stems passed through the seventh tread.
    // Root it in the strip of soil west of the tread, arching back to
    // the same flower head. All perches and landing paths stay fixed.
    if(byStone){
      stem[0][0]=-116;stem[0][2]=-256;
      stem[1][0]=-94;stem[1][2]=-194;
      stem[2][0]=-41;stem[2][2]=-76;
    }
    p.tube(stem,leaf,10);
    const coordinates=[];
    function blade(x,y,z,d,r,length,width,tone,curve){
      const c=cos(d),s=sin(d),green=new T.Color(tone);
      const pale=new T.Color(0xb6ba62),fan=sin(d*3.1);
      p.rings(15,8,(i,w,h)=>{
        const t=i/15,f=sin(PI*t),b=width*pow(f,.61)*w;
        const u=t*length,petal=length<60;
        if(petal){
          const flute=1.43*w*w+.42*sin(w*19)+.44*cos(10*t);
          const v=curve*f-r*t+f*(h*.48+flute);
          return [x+c*u-s*b,y+v,z+s*u+c*b,.64+.39*t+.12*h+.11*w+.07*sin(w*14)];
        }
        coordinates.push(Math.round(w*32767),Math.round(t*32767));
        // A fluted leaf twists axially and eases out of the stalk.
        // Alternate small teeth down each margin instead of serrating
        // the primary vein. Keep the existing ring and vertex counts.
        const rim=pow(abs(w),6),rib=abs(w)<.01;
        const edge=1+rim*(.041*sin(i*3.33+d)+.048*fan);
        const lateral=b*edge*(.83+.32*t)+width*fan*.54*t*f;
        const roll=fan*(t-.19)*.72;
        const v=curve*(.94+.26*fan)*f-r*t+f*(h*.51+.84*rim-.21*abs(b))+roll*b;
        const tint=green.clone().lerp(pale,(rib?.17:.033)+.091*t+.04*rim);
        return [x+c*u-s*lateral,y+v,z+s*u+c*lateral,
          .46+.33*t+.31*f+.12*h+.17*w+.047*cos(i*2.7-w),tint];
      },tone);
    }
    for(let j=0;j<6;j++){
      const y=(-.19-.097*j)*height;
      const k=stem.findIndex(row=>row[1]>=y),a=stem[k-1],b=stem[k];
      const q=(y-a[1])/(b[1]-a[1]);
      blade(a[0]+(b[0]-a[0])*q,y,a[2]+(b[2]-a[2])*q,j*2.413,dragon?-47:52,144+37*cos(j),dragon?9:22,
        j%2?0x33733b:leaf,dragon?61:32);
    }
    if(dragon){
      // A reed seed head whose central portion supports both rows of claws.
      p.rings(40,18,(i,c,s)=>{
        const x=-34+i*1.87;
        const q=sin(PI*i/40);
        const r=.32+pow(q,.51)*(4.42+.36*sin(3.48*i+4*c));
        return [x,-4.97+r*c,r*s,.86+.22*c+.14*sin(i*6.22+s*9)];
      },0x886136);
      for(let i=0;i<163;i++){
        const a=i*2.399,x=-29+i*.381,h=4.63-.0024*x*x+.42*sin(a*7);
        p.oval(x,h*cos(a)-4.97,h*sin(a),2.06,.71,.66,i%3?0xac813f:0xcaa35c,6);
        p.tube([[x,-4.97+h*cos(a),h*sin(a),.32],
          [x+2.35,-4.97+(h+1.2)*cos(a),(h+1.2)*sin(a),.044]],0xc7a859,4);
      }
    }else{
      for(let k=0;k<19;k++){
        const d=tau*k/19;
        blade(0,-3,0,d,13+5*cos(k*4.3),34+6*cos(k*3.17),7.88,
          k%3?0xd27289:0xec969a,2.8+2.6*sin(d*7));
      }
      p.oval(0,-4,0,15,4.03,14,0xcd7929,18);
      for(let i=0;i<89;i++){
        const d=i*2.4,r=1.43*Math.sqrt(i);
        p.oval(r*cos(d),-.42-.66*pow(r/14,3),r*sin(d),1.09,1.15,1.11,i%3?0xf9b744:0x88451f,6);
      }
    }
    const g=p.geometry();
    // Leaf UVs take the place of the unused four-byte eye attribute.
    const bladeData=new Int16Array(g.attributes.position.count*2);
    bladeData.set(coordinates,stem.length*10*2);
    g.deleteAttribute("ommatidia");
    g.setAttribute("lamina",new T.BufferAttribute(bladeData,2,true));
    return g;
  }
  // Clamp the last joints against the real seed scales and anthers.
  // The top is shared across each species. Six casts at creation replace
  // per-frame intersection tests, even while the insect is out of range.
  function fitClaws(body,plant){
    const g=body.geometry,tips=g.userData.tarsi;
    if(g.userData.fitted)return;
    g.userData.fitted=true;
    const ray=new T.Raycaster(),p=g.attributes.position;
    const from=new T.Vector3(),axis=new T.Vector3(0,-1,0);
    plant.updateWorldMatrix(true,false);
    for(const {start,tip} of tips){
      from.set(p.getX(tip),16,p.getZ(tip)).applyMatrix4(plant.matrixWorld);
      ray.set(from,axis);
      // Scenery opts out of visitor picking, so query the mesh directly.
      const hits=[];
      T.Mesh.prototype.raycast.call(plant,ray,hits);
      const hit=hits.sort((a,b)=>a.distance-b.distance)[0];
      if(!hit)continue;
      const y=plant.worldToLocal(hit.point).y;
      const offset=y-(p.getY(tip)+10);
      for(let i=start;i<tip+6;i++){
        const reach=T.MathUtils.smoothstep(i-start,15,42);
        p.setY(i,p.getY(i)+offset*reach);
      }
    }
    g.computeVertexNormals();
  }
  const flights=[
    [false,1.04,.87,8.2,.38],[false,1.31,.73,8.65,.49],[false,3.6,.78,4.38,1.02],
    [true,20.86,.87,-26.25,.41],[true,21,.48,-26.7,1.3],[true,15.6,.54,-27.5,1.14],
    [true,-6.2,.73,9.15,1.13],[true,-5.96,.55,6.42,.78],[false,16,.83,-24,.75],
    [false,32,.94,7.45,.83],[false,37,1.12,-31.9,.74],[false,28,.89,-44.31,.94]
  ];
  for(const [i,[dragon,x,height,z,span]] of flights.entries()){
    const stop=i===0||i===1||i===3||i===5;
    const y=dragon?height:Math.max(0,ground(x,z))+height;
    const item=animal(dragon?"dragonfly":"butterfly",x,y,z,span*1.3+.51);
    const {o}=item,skin=dragon?clearWing:i%2?blueWing:copperWing;
    const body=mesh(o,dragon?odonate:lepidoptera,carapace);
    const sails=[];
    for(const d of [-1,1])for(const hind of [false,true]){
      const wing=mesh(o,hind?skin.hind:skin.fore,skin.mat);
      wing.position.set(hind?-3.32:2.42,hind?1.72:3.15,d*2.17);
      wing.scale.z=d;
      sails.push({d,hind,wing});
    }
    const yaw=i===0?-.21:i===3?-.16:i*.931;
    const cx=cos(yaw),cz=-sin(yaw),side=i%2?-1:1;
    const base=y-(dragon?.11:.179);
    let plant;
    if(stop){
      plant=mesh(group,roost(dragon,1000*(base-ground(x,z)),i===1),velvet);
      plant.name=dragon?"reed-perch":"nectar-flower";
      plant.rotation.y=yaw;
      plant.scale.setScalar(.001);
      plant.position.set(x,base,z);
      fitClaws(body,plant);
    }
    const duration=5.85+.53*cos(i*1.67),rest=stop?(dragon?2.37:3.23):0;
    const delay=i===0?.27:i===3?duration-2.14:i*.731;
    const smooth=T.MathUtils.smoothstep;
    const slope=dragon?.38:.61;
    item.move=t=>{
      const clock=(t+delay)%(duration+rest);
      const r=Math.min(1,clock/duration);
      // Stop on the tangent. A smooth distance law makes the velocity
      // vanish at contact. Darts change speed without reversing direction.
      const progress=stop?r*r*(3-2*r):r;
      const angle=tau*progress;
      const q=angle+(dragon?.214:.119)*sin(3*angle);
      const sq=sin(q),cq=cos(q);
      const along=span*(sq+.14*sin(2*q)),across=-side*span*slope*(1-cq);
      const dx=cq+.28*cos(2*q),dz=-side*slope*sq;
      const tx=-sq-.56*sin(2*q),tz=-side*slope*cq;
      const speed=(stop?6*r*(1-r):1)*(1+(dragon?.642:.357)*cos(3*angle))*tau/duration;
      const curvature=(dx*tz-dz*tx)/Math.sqrt(dx*dx+dz*dz);
      const bank=Math.atan(span*speed*speed*curvature/4.1);
      // Slow wing closure after contact. Spread before the push off.
      const air=stop?smooth(Math.min(clock,duration-clock),0,.48):1;
      const approach=stop?smooth(Math.min(clock,duration-clock),.13,.73):1;
      const settle=stop?smooth(clock-duration,.03,.39)*(1-smooth(clock,duration+rest-.39,duration+rest)):0;
      const power=stop?1-smooth(clock-duration,.03,.21)*(1-smooth(clock,duration+rest-.21,duration+rest)):1;
      const flutter=dragon?131*t+1.32*sin(4*t+i):33*t+1.14*sin(3.4*t)+i;
      const glide=dragon?1:.52+.48*smooth(sin(5.9*t+i),-.78,.42);
      const bob=dragon?.009*sin(9*t+i):.026*sin(13*t+i)+.004*cos(flutter);
      const lift=(dragon?.19:.28)*sin(PI*r)**2;
      const climb=air*(.123+lift+.071*sin(q*2.4)+bob);
      const rise=stop?climb:.12+.15*sin(2*q+.54*i)+bob;
      o.position.set(x+cx*along-cz*across,base+.01+rise,z+cz*along+cx*across);
      o.rotation.set(bank*air,yaw-Math.atan2(dz,dx),
        air*((dragon?-.057:.14)+.13*sin(q*2+.49)+.09*cos(4.4*t+i)),"YXZ");
      const w=body.morphTargetInfluences;
      w[0]=approach;
      w[1]=.12*sin(2.9*t+i)+air*(.56*sin(q*2+.22*sin(q))-bank*.33);
      w[2]=.92*bank+.53*sin(3.66*t+i)*settle;
      for(const {d,hind,wing} of sails){
        const phase=flutter-(hind?(dragon?1.81:.34):0)+d*.17*bank;
        const stroke=sin(phase);
        const fold=dragon?.023+.049*sin(2.47*t+i):1.28+.156*sin(2.89*t+i);
        const high=dragon?.09:.47;
        const sweep=(dragon?.56:.898)*stroke*glide;
        const beat=high+(fold-high)*settle+sweep*power*(1+.153*d*bank);
        wing.rotation.set(-d*beat,d*((hind?.091:-.048)+.078*cos(phase)*power),
          (dragon?.31:.19)*cos(phase)*power,"YXZ");
        wing.morphTargetInfluences[0]=cos(phase-.33)*glide*power;
      }
    };
    item.plant=plant;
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
      if(item.plant)item.plant.visible=o.visible;
      if(o.visible){
        item.move(elapsed);
        moving=!reduced;
      }
    }
    return moving;
  };
}
