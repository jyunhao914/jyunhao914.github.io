import {computeNormals} from "./geometry-normals.js?v=light191";
import {treeSway} from "./garden-occlusion.js?v=nature200";
import {paintFlora} from "./flora-atlas.js?v=light191";
// The glasshouse has six raised beds. All the trunks and underplanting sit
// inside those existing footprints, with the cross aisles clear for visitors.
export function glasshousePlants(T,root,{materials,textures,invalidate,daylight,lamps},raisedBeds){
  const {PI,sin,cos,pow}=Math,tau=2*PI,V=T.Vector3;
  let seed=431793;
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const noise=()=>rnd()-.5;
  // Independent of the bed layout, so changing a blossom never repositions
  // a neighbouring tree, basket or trunk.
  let detailSeed=63791;
  const detail=()=>((detailSeed=(1664525*detailSeed+1013904223)>>>0)/4294967296);
  const shift=(p,a,d,h)=>new V(p.x+d*cos(a),p.y+h,p.z+d*sin(a));
  const garden=new T.Group();
  garden.name="conservatory-plants";root.add(garden);
  const color=new T.Color(),flex=[],sample=new V();
  let lastTint;
  // Each path light actually installed between the beds contributes to the
  // nearest leaves, with most of the light emitted through its side panels.
  // Bake the distance term only. Dusk and sunrise still use the live dimmer.
  const lights=lamps.filter(([x,z])=>x< -26&&x> -47&&Math.abs(z+36)<2.2);
  function nightLight(g){
    const {position:p,normal:n}=g.attributes;
    const spill=new Uint8Array(p.count);
    for(let j=0;j<p.count;j++){
      const dy=.459-p.getY(j);
      if(dy< -2.4)continue;
      let gain=0;
      for(let i=0;i<lights.length;i++){
        const dx=lights[i][0]-p.getX(j),dz=lights[i][1]-p.getZ(j);
        const d2=dx*dx+dy*dy+dz*dz;
        if(d2>7.5)continue;
        const face=Math.abs(n.getX(j)*dx+n.getY(j)*dy+n.getZ(j)*dz)/Math.sqrt(.03+d2);
        const horizontal=(dx*dx+dz*dz)/(.15+d2);
        gain+=(.45+.55*face)*(.25+.75*horizontal)*(1-d2/7.5)/(.27+d2);
      }
      spill[j]=Math.min(255,Math.round(gain*107));
    }
    g.setAttribute("spill",new T.BufferAttribute(spill,1,true));
  }
  function lightFromPath(s){
    s.uniforms.gardenNight=daylight.uniforms.gardenNight;
    s.vertexShader="attribute float spill;varying float warm;\n"+s.vertexShader
      .replace("#include <begin_vertex>","#include <begin_vertex>\nwarm=spill;");
    s.fragmentShader="uniform float gardenNight;varying float warm;\n"+s.fragmentShader
      .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*warm*vec3(1.94,1.09,.53)*gardenNight;`);
  }
  // Both flower-bed levels store their vertices in garden coordinates.
  // They share a single material; use the same dimmer on either side of the cut.
  for(const {object} of raisedBeds.levels)nightLight(object.geometry);
  const bedMaterial=raisedBeds.levels[0].object.material;
  const bladeDetail=bedMaterial.onBeforeCompile;
  bedMaterial.onBeforeCompile=(shader,renderer)=>{
    bladeDetail.call(bedMaterial,shader,renderer);
    lightFromPath(shader);
  };
  function batch(){
    const p=[],rgb=[],uv=[],idx=[];
    function add(v,c,b=1,u=0,t=0){
      const i=p.length/3;
      if(lastTint!==c)color.setHex(lastTint=c);
      rgb.push(color.r*b,color.g*b,color.b*b);
      p.push(v.x,v.y,v.z);uv.push(u,t);
      return i;
    }
    function quad(i,j,k,l){idx.push(i,j,k,k,j,l);}
    function finish(name,mat){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(p,3));
      g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
      if(mat.map)g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      else g.setAttribute("surface",new T.Float32BufferAttribute(uv,2));
      if(name==="glasshouse-palm-and-fern")g.setAttribute("bend",new T.Float32BufferAttribute(flex,1));
      g.setIndex(idx);computeNormals(g);
      if(!mat.transparent)nightLight(g);
      const o=new T.Mesh(g,mat);
      o.name=name;o.raycast=()=>{};garden.add(o);materials.push(mat);
    }
    return {add,quad,idx,finish};
  }
  const wood=batch(),leaves=batch(),shade=batch();
  function stem(points,radii,c,n=5,skin=0){
    if(skin===1){
      const curve=new T.CatmullRomCurve3(points);
      points=curve.getPoints(6);
      const size=t=>radii[t]+(radii[t+1]-radii[t])/2;
      radii=[radii[0],size(0)*1.03,radii[1]*1.09,radii[1],radii[1]*.95,size(1),radii[2]];
    }
    const axis=new V(),u=new V(),v=new V(),depth=new V(0,0,1);
    for(let j=0;j<points.length;j++){
      const a=points[j];
      axis.subVectors(points[j+1]??a,points[j-1]??a).normalize();
      u.crossVectors(j?v:depth,axis).normalize();
      v.crossVectors(axis,u);
      for(let i=0;i<n;i++){
        const t=i*tau/n,r=radii[j];
        const b=sample.copy(a).addScaledVector(u,r*cos(t)).addScaledVector(v,r*sin(t));
        const q=wood.add(b,c,(.95+.085*sin(t*3+j*.17)+.13*rnd())*(skin===2&&j%2?.92:1),skin,j);
        if(j){
          const k=i===n-1?q+1-n:q+1;
          wood.quad(q-n,k-n,q,k);
        }
      }
    }
    return points;
  }
  function map(w,h,draw){
    const canvas=document.createElement("canvas");
    canvas.width=w;canvas.height=h;draw(canvas.getContext("2d"));
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
    textures.push(t);
    return t;
  }
  function line(c,x,y,u,v,w,color){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  // Palm, sword fern, heliconia and frangipani. Preserve the fine spaces
  // between leaflets at close range, while sharing one mipmapped atlas.
  const w=384,h=704;
  const atlas=map(4*w,h,c=>{
    for(let slot=0;slot<4;slot++){
      c.save();c.translate(w*slot,0);
      if(slot<2){
        const fern=slot===1,n=fern?29:35;
        for(const side of [-1,1])for(let i=0;i<n;i++){
          const t=(i+rnd()*.51)/n,y=659-620*t;
          const len=(.13+.86*pow(sin(PI*t),.68))*(147+40*rnd());
          const bend=len*(fern?.37:.66);
          const value=Math.floor(148+rnd()*102),r=fern?9.5:6.2;
          c.save();c.translate(w/2,y);c.scale(side,1);
          c.fillStyle="rgb("+value+","+(value+6)+","+value+")";
          c.beginPath();c.moveTo(-1,0);
          c.bezierCurveTo(len*.46,-bend*.68-r,len*.73,-bend*.96-r,len,-bend);
          c.bezierCurveTo(len*.86,-bend+r,len*.4,-bend*.6+r,0,4);
          c.fill();
          line(c,0,0,len*.83,-bend*.92,.94,"#61644677");c.restore();
        }
        line(c,w/2,696,w/2,19,6,"#e6e2a4");
        line(c,w/2,285,w/2,12,2,"#f8e4ae");
      }else{
        const large=slot===2,m=w/2;
        const grad=c.createLinearGradient(12,0,w-12,0);
        grad.addColorStop(0,"#b1b578");grad.addColorStop(.49,"#f6ffe2");
        grad.addColorStop(.51,"#a7b38d");grad.addColorStop(.88,"#eef6d8");grad.addColorStop(1,"#c7d69d");
        c.fillStyle=grad;c.beginPath();c.moveTo(m,692);
        c.bezierCurveTo(-22,502,-61,130,m,8);
        c.bezierCurveTo(439,172,385,496,m,692);c.fill();c.clip();
        for(const side of [-1,1])for(let i=0;i<86;i++){
          const y=697-8*i;
          line(c,m,y,m+side*202,y-75,2+rnd(),"#131f1e16");
          line(c,m,y-2,m+side*202,y-77,.95,"#fffaba5a");
          if(large && rnd()<.086){
            c.globalCompositeOperation="destination-out";
            line(c,m+side*(25+rnd()*70),y-27,m+side*202,y-75,2+rnd()*6,"#000");
            c.globalCompositeOperation="source-over";
          }
        }
        line(c,m,694,m,18,large?6:3,"#ffefb4");
      }
      c.restore();
    }
  });

  paintFlora(atlas,"fronds",invalidate);
  // Keep the original planting and seed stream. Small-scale irregularities
  // are independent of bed positions, trunk forks and the basket anchors.
  const coarse=globalThis.matchMedia?.("(pointer:coarse)").matches;
  let shootSeed=65913;
  const variation=()=>((shootSeed=(Math.imul(shootSeed,1664525)+1013904223)>>>0)/4294967296);
  const scratch=new V(),axis=new V(),across=new V(),normal=new V();
  // Palm pinnae diverge from a common, bowed rachis. Make each one a
  // separate tapered ribbon so the crown reads from below and in profile.
  // Both edges meet the same shaft station, with matching wind weights.
  function palmLeaf(base,a,len,rise,sag,width,c,phase,roll){
    // Keep long fronds dense even where the tip hangs vertically.
    const steps=(coarse?11:15)+Math.round(Math.hypot(len,rise)*5.2);
    const point=new V();
    let previous;
    for(let j=0;j<=steps;j++){
      // Space the pinnae more tightly as the rachis curves down.
      const u=j/steps,t=u+.044*sin(PI*u),angle=a+t*roll*.33;
      point.set(base.x+len*t*cos(angle),base.y+rise*t+sag*t*(1-t),base.z+len*t*sin(angle));
      const turn=t*roll*.33;
      axis.set(len*(cos(angle)-turn*sin(angle)),rise+sag*(1-2*t),len*(sin(angle)+turn*cos(angle))).normalize();
      across.set(-axis.z,0,axis.x).normalize().applyAxisAngle(axis,.32*roll+.17*sin(4*t+phase));
      normal.crossVectors(across,axis);
      const flexion=t*t*.126,span=.011-.009*t;
      const m=flex.length;
      for(const sign of [-1,1]){
        flex.push(flexion);
        leaves.add(scratch.copy(point).addScaledVector(across,sign*span),0xa5b15d,.65+.39*t,
          .875+sign*.006,.4+t*.3);
      }
      if(j)leaves.quad(previous,previous+1,m,m+1);
      previous=m;
      if(!j)continue;
      for(const side of [-1,1]){
        const fan=.49+.49*t+.25*variation();
        const reach=width*(.44+.66*sin(t*PI))*(.84+.36*variation());
        const flutter=.14*sin(phase+4.2*j+side)+.23*variation();
        const hinge=.35-.51*t+.29*variation();
        const load=.26+.41*variation()+.13*t;
        const pigment=(.72+.51*variation())*(.74+.36*t);
        const chord=(coarse?.045:.036)*(.76+.39*variation())*(1.04-.17*t);
        const sections=coarse?2:3;
        for(let k=0;k<=sections;k++){
          const f=k/sections,tip=f*f;
          const w=chord*(k===0?.31:k===sections?.025:1);
          const lift=reach*(hinge*f-load*tip);
          const lateral=side*reach*f*(1.16-.47*t);
          const v=flex.length;
          for(const edge of [-1,1]){
            scratch.copy(point).addScaledVector(across,lateral-.25*edge*side*w)
              .addScaledVector(axis,f*reach*fan+w*edge)
              .addScaledVector(normal,lift+edge*w*flutter);
            // Gravity bends the free end independently of the rib's roll.
            scratch.y-=.24*tip*reach;
            flex.push(flexion+.022*tip);
            leaves.add(scratch,c,pigment*(.74+.53*f+.13*edge*sin(phase+3*f)),.875+edge*.048,.24+.53*f);
          }
          if(k)leaves.quad(v-2,v-1,v,v+1);
        }
      }
    }
  }

  function frond(slot,base,a,len,rise,sag,width,c,n=7){
    const roll=noise()*.94;
    const phase=detail()*tau,shade=.91+detail()*.18;
    if(slot===0)return palmLeaf(base,a,len,rise,sag,width,c,phase,roll);
    const wax=slot===2,fern=slot===1;
    // Rotate the entire cross section about the growing midrib. The
    // old vertical offset pinched the blade flat on near-vertical shoots.
    const curl=roll*(wax?.72:.54),angle0=(variation()-.5)*(fern?.6:1.06);
    const groove=(wax?.26:.13)+variation()*.18;
    const cols=wax?(coarse?5:7):3;
    if(wax)n=coarse?12:18;
    const split=wax&&rise<.42 && sin(phase*5)>-.53 ? Math.round(n*(.51+.21*cos(phase*4))):-1;
    const splitSide=sin(phase)>0?1:-1;
    const center=new V();
    for(let j=0;j<=n;j++){
      const t=j/n,arc=sin(PI*t),angle=a+curl*t;
      const dx=cos(angle),dz=sin(angle);
      const y=rise*t+sag*t*(1-t);
      center.set(base.x+dx*len*t,base.y+y,base.z+dz*len*t);
      axis.set((dx-dz*t*curl)*len,rise+sag*(1-2*t),(dz+dx*t*curl)*len).normalize();
      const tilt=angle0+roll*(t-.41)+.17*sin(phase+4.7*t);
      across.set(-axis.z,0,axis.x).normalize().applyAxisAngle(axis,tilt);
      normal.crossVectors(across,axis);
      // The waxy blades carry their own silhouette, including a pointed
      // tip and uneven shoulders, independent of the scanned fern cutout.
      const shape=sin(PI*pow(t,1+.21*sin(phase)));
      const open=width*(wax?.013+.92*pow(Math.max(0,shape),.57+.16*cos(phase)):
        Math.min(1,.09+(fern?5:4.3)*t)*(.81+.23*arc));
      const bend=(wax?.091:.049)*t*t;
      const light=shade*(.55+.52*t+.29*arc);
      for(let k=0;k<cols;k++){
        const i=k*2/(cols-1)-1,d=Math.abs(i);
        const wave=sin(15*t+phase+2.43*i)+.46*sin(28*t+phase-2.7*i);
        const drop=fern?-.43*d*d:groove*d*(1-1.22*t)-.15*d*d;
        const scar=j===split&&i===splitSide;
        const edge=scar?.81:1;
        const curlEdge=wax?d*d*d*(-.116+.133*wave+.049*i+.14*sin(phase+7*t)):0;
        const drift=sin(7*t+phase+2*i)*.087;
        sample.copy(center).addScaledVector(across,open*i*edge*(1+drift+.041*d*wave))
          .addScaledVector(normal,open*(drop+curlEdge+(wax?.041:.082)*d*d*wave))
          .addScaledVector(axis,open*d*d*(.077*wave+.09*i*cos(phase)));
        flex.push(bend);
        const u=wax?.625+.074*i*(.51+.49*shape):(slot+.5+.493*i)/4;
        const colour=scar?0x86804a:c;
        const vi=leaves.add(sample,colour,light*(1.12-.126*d+.06*i*sin(phase+3*t)),
          u,wax?.18+t*.63:.024+t*.967);
        if(j&&k)leaves.quad(vi-cols-1,vi-cols,vi-1,vi);
      }
    }
  }

  function palm(base,height){
    const points=[],radii=[],lean=rnd()*tau;
    for(let i=0;i<=36;i++){
      const t=i/36;
      points.push(shift(base,lean+.6*t,.38*t*t,t*height));
      radii.push(.125-.046*t+.052*pow(1-t,14)+(i%2?.004:0));
    }
    stem(points,radii,0x9b886d,10,2);
    const crown=points.at(-1);
    stem([points[32],crown,shift(crown,0,0,.47)],[.091,.15,.061],0x7d852e,10);
    for(let j=0;j<21;j++){
      const t=j/20,a=lean+2.4*j,reach=1.21+.59*cos(3.7*t)+.35*rnd();
      const tip=shift(crown,a,.23,.18+.12*t);
      stem([crown,tip],[.043,.018],0x677d39);
      frond(0,tip,a,reach,-1.54+2.36*t+.22*rnd(),3.8-2.3*t,.31+.23*rnd(),j<6?0x62713b:j<14?0x779a59:0x9ba856,9);
    }
  }
  // Five overlapping, cupped petals. The local plane tilts away from
  // the inflorescence axis, so the outer flowers face across the aisle.
  function plumeria(hub,axis,angle,r,c){
    const radial=new V(),across=new V(),up=new V(0,1,0);
    const xAxis=new V().crossVectors(axis,up).normalize();
    const yAxis=new V().crossVectors(axis,xAxis);
    const center=hub.clone().addScaledVector(axis,r*.33);
    const throat=wood.add(center,0xff9f18,.87,4);
    for(let i=0;i<5;i++){
      const a=angle+i*tau/5;
      radial.copy(xAxis).multiplyScalar(cos(a)).addScaledVector(yAxis,sin(a));
      across.crossVectors(axis,radial);
      const reach=r*(.92+.16*detail());
      function petal(d,w,h,tint,gain){
        return wood.add(sample.copy(center).addScaledVector(radial,d*reach)
          .addScaledVector(across,w*r).addScaledVector(axis,h*r),tint,gain,4);
      }
      const j=petal(.35,-.15,.26,0xffcb46,1);
      petal(.35,.19,.24,0xffda79,1.15);
      petal(.71,-.19,.31,c,.92);
      petal(.67,.49,.49,c,1.15);
      petal(.98,.01,.38,c,1.03);
      petal(.92,.41,.46,c,1.18);
      petal(.99,.24,.42,c,1.09);
      wood.idx.push(throat,j,j+1);
      wood.quad(j,j+2,j+1,j+3);
      wood.quad(j+2,j+4,j+3,j+5);
      wood.idx.push(j+4,j+6,j+5);
    }
  }
  function flowerTree(base,scale,rose){
    const rotation=detail()*tau;
    const fork=shift(base,rotation,.19,1.41*scale);
    const trunk=stem([base,shift(base,rotation+.7,.1,.65*scale),fork],[.14,.095,.079],0x96846e,10,1);
    for(let i=0;i<7;i++){
      const a=rotation+2.39996*i+.28*(detail()-.5);
      // Branch from actual rings, not from estimates of trunk height.
      const start=trunk[6-i%3];
      const span=.33+.32*detail();
      const elbow=shift(start,a,span*scale,.31+.62*rnd());
      const joint=shift(elbow,a+noise(),.27*scale,(.36+.28*detail())*scale);
      const arm=stem([start,elbow,joint],[.061,.044,.029],0x958774,7,1);
      for(let k=0;k<4;k++){
        const origin=arm[6-k%3];
        const angle=a+(k===3?-.78:k===1?.85:k===2?-1.79:.07)+.47*(detail()-.5);
        const tip=shift(origin,angle,.23+.36*rnd(),scale*(.18+.59*rnd()));
        const twig=stem([origin,shift(origin,angle,.18,.12),tip],[.025,.019,.009],0x948673,5,1);
        for(let j=0;j<9;j++){
          // Older leaves arch below the branch tip, the newest stand
          // upright. Successive petioles emerge at different leaf scars.
          const age=j/8,turn=j*2.39996+angle+.37*(detail()-.5);
          const base=tip.clone().lerp(twig[5],.51*age);
          const length=(.18+.152*rnd())*scale;
          const spread=.32+.76*Math.sqrt(age);
          const reach=length*spread;
          const height=length*(.82-1.46*age+.52*noise());
          frond(3,base,turn,reach,height,length*(.71+.63*age),length*(.135+.093*detail()),
            j===0?0xa8bf66:j<4?0x78a35c:j<7?0x578958:0x497950,4);
        }
        if(rnd()<.24)continue;
        const cluster=shift(tip,angle,.056,.212+.06*detail());
        stem([tip,cluster],[.006,.004],0x83a145);
        const layout=seed;
        for(let j=0;j<6;j++){
          const tilt=.28+.925*Math.sqrt(j/5),a=j*2.39996+angle;
          const axis=new V(cos(a)*sin(tilt),cos(tilt),sin(a)*sin(tilt));
          const r=.032+.012*detail(),size=.047+.024*detail()+.027*j/5;
          const center=cluster.clone().addScaledVector(axis,size);
          const throat=center.clone().addScaledVector(axis,r*.34);
          stem([cluster,throat],[.0023,.0032],j>2?0xc3805e:0xa6a44a,3);
          plumeria(center,axis,a,r,rose?(j%3?0xff8895:0xffcdc3):0xfff8ed);
        }
        seed=layout;
        for(let j=0;j<9;j++)rnd(); // Preserve the original rosette sequence.
      }
    }
  }
  function heliconia(base,s){
    for(let i=0;i<10;i++){
      // Heliconias send up alternating ranks on several pseudostems.
      // Young furled leaves sit above the outer, weight-bearing leaves.
      const rank=i%3,stage=i/9;
      const offset=rank*2.4+.45*sin(base.x+base.z);
      const a=offset+(i%2?PI:0)+.88*(variation()-.5);
      const h=s*(.24+.28*rnd()+.31*stage);
      const joint=shift(base,offset,.072*s,.24*h);
      const tip=shift(joint,a,s*(.065+.143*(1-stage)),h*.76);
      const knee=shift(joint,a,.039*s,h*.41);
      const layout=seed;
      stem([base,joint,knee,tip],[.021,.018,.012,.0075],0x68813a);
      seed=layout;
      for(let k=0;k<10;k++)rnd();
      const reach=s*(.48+.37*rnd())*(1.2-.73*stage);
      const rise=s*(-.23+.39*rnd()+.98*stage);
      const hue=stage>.88?0x94ab53:variation()>.5?0x66884e:0x4c7951;
      frond(2,tip,a,reach,rise,s*(1.5-.96*stage),s*(.123+.064*variation()),hue);
    }
    for(let j=0;j<2;j++){
      const a=PI*j+s+.63*sin(base.x*2.9+j+base.z);
      const top=shift(base,a,.18*s,1.05*s+.12*j);
      stem([base,top],[.014,.009],0x6b9639);
      const spine=shift(top,a,.084,.29);
      stem([top,spine],[.009,.004],0xe3611d,6);
      for(let i=0;i<7;i++){
        // Boat-shaped bracts along one inclined rachis. The upper lip
        // catches daylight, while the keel and base remain carmine.
        const angle=a+i*PI+.24*sin(i*2.3+base.x),mid=shift(top,a,.013*i,i*.046);
        const len=.19-.015*i,w=.032-.002*i;
        for(let k=0;k<6;k++){
          const t=k/5,belly=sin(t*PI),h=.11*t*t+.023*t;
          const p=shift(mid,angle,len*t,h);
          const r=w*(.048+.99*belly);
          const c=k===5?0xffc33d:k===4||i>=5?0xff8224:k<2?0xbf2925:0xed4934;
          const low=wood.add(shift(p,0,0,-r*.86),c,.78);
          for(const side of [-1,1])wood.add(shift(p,angle+side*PI/2,r*.79,r*.91),c,1.3);
          if(k){
            wood.quad(low-3,low-2,low,low+1);
            wood.quad(low-1,low-3,low+2,low);
          }
        }
        const flower=shift(mid,angle,.04,.061);
        stem([mid,flower,shift(flower,angle+.62,.016,.054)],[.005,.007,.002],0xffca44,4);
      }
    }
  }
  function hangingFern(x,z,drop){
    const hook=new V(x,7.6-.375*Math.abs(z+36),z),base=new V(x,drop,z);
    const rim=shift(base,0,0,.213);
    // Three wires converge on the steel rafter above each basket.
    stem([shift(base,0,0,-.001),base,shift(base,0,0,.16),rim,shift(rim,0,0,.029)],
      [.001,.116,.21,.23,.218],0xa05734,18,3);
    const lip=shift(rim,0,0,.029);
    for(let i=0;i<18;i++){
      const a=tau*i/18,b=tau*(i+1)/18;
      const q=wood.add(lip,0x2c200d);
      wood.add(shift(lip,a,.218,0),0x3e331f);wood.add(shift(lip,b,.218,0),0x3e331f);
      wood.idx.push(q,q+1,q+2);
    }
    for(let i=0;i<3;i++){
      const anchor=shift(rim,i*tau/3,.217,0);
      stem([hook,anchor],[.004,.004],0x393932,4);
    }
    for(let i=0;i<33;i++){
      const a=i*2.4,t=i/32;
      const start=shift(rim,a,.17*rnd(),.01);
      frond(1,start,a,.28+rnd()*.33,-.75+1.22*t,1.37-.91*t,
        .091+.039*rnd(),i%3===0?0x8fba58:0x659359,5);
    }
    for(let i=0;i<4;i++){
      const a=i*1.56+drop,stretch=.64+.5*detail(),phase=detail()*tau;
      const points=[shift(lip,a,.12,-.01),shift(lip,a,.22,.013)],radii=[.004,.004];
      for(let j=0;j<13;j++){
        const tip=shift(lip,a+.075*sin(phase+.65*j),.258+.052*sin(.41*j),-j*.091*stretch);
        points.push(tip);radii.push(.003);
        const size=(.86+.33*detail())*(1-.45*j/12);
        frond(3,tip,a+(.81+.54*detail())*(j%2?1:-1),.093*size,-.072*size,.14*size,.059*size,
          j<8?0x547e44:0x91b452,2);
      }
      const layout=seed;
      stem(points,radii,0x457338,4);
      seed=layout;
      for(let j=0;j<13*4;j++)rnd();
    }
  }
  const contact=map(96,96,c=>{
    const gradient=c.createRadialGradient(48,48,0,48,48,47);
    gradient.addColorStop(0,"#0f1008b7");gradient.addColorStop(1,"#0f100800");
    c.fillStyle=gradient;c.fillRect(0,0,96,96);
  });
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      // Each hook follows one of the 2.1 metre rafter bays.
      hangingFern(-30.2-j*4.2,-36+side*2.15,3.39+.88*rnd());
    }
    for(let j=0;j<3;j++){
      const x=-30-j*6.25,z=-36+side*3.83;
      const base=new V(x+noise()*.51,.143,z+.26*side);
      if((j===1)===(side===1))palm(base,3.61+.21*rnd());
      else flowerTree(base,.91+.18*rnd(),j!==0);
      for(const d of [-1,1]){
        heliconia(new V(x+d*1.32,.144,z+.28*noise()),.96+.48*rnd());
        for(let i=0;i<4;i++){
          const start=new V(x+d*(.34+.441*i),.15,z-.82*side);
          for(let k=0;k<12;k++){
            frond(1,start,k*2.4,.23+.27*rnd(),.17+.5*rnd(),.78,.096,0x759952,4);
          }
        }
      }
      let first;
      for(const v of [0,1])for(const u of [0,1]){
        const q=shade.add(new V(x+4.4*(u-.5),.151,z+3.14*(v-.5)),0xffffff,1,u,v);
        first??=q;
      }
      shade.quad(first,first+2,first+1,first+3);
    }
  }
  const stems=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide});
  stems.onBeforeCompile=s=>{
    lightFromPath(s);
    s.vertexShader="attribute vec2 surface; varying vec2 skin; varying vec3 bark;\n"+s.vertexShader
      .replace("#include <begin_vertex>",`#include <begin_vertex>
        skin=surface;bark=position;`);
    s.fragmentShader=`
      varying vec2 skin; varying vec3 bark;
      float speck(vec3 p){
        vec3 q=fract(p*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float mottling(vec3 p){
        vec3 b=floor(p),a=fract(p);a=a*a*(3.-2.*a);
        vec3 i=vec3(1,0,0);
        return mix(mix(mix(speck(b),speck(b+i),a.x),mix(speck(b+i.yxz),speck(b+i+i.yxz),a.x),a.y),
          mix(mix(speck(b+i.yzx),speck(b+i+i.yzx),a.x),mix(speck(b+i.yxz+i.yzx),speck(b+1.),a.x),a.y),a.z);
      }
    `+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      if(skin.x>.5 && skin.x<3.5){
        float palm=step(1.5,skin.x)*(1.-step(2.5,skin.x));
        float clay=step(2.5,skin.x);
        float stain=mottling(bark*vec3(13.,7.,13.));
        vec3 vein=bark*vec3(67.,18.,67.)+stain*1.4;
        float grain=mottling(vein);
        float nearMask=1.-smoothstep(.003,.029,length(fwidth(bark)));
        float fleck=nearMask>.001?mottling(239.*bark):.5;
        float ring=abs(fract(skin.y*.73+.08*grain+.12*stain)-.5);
        diffuseColor.rgb*=.61+.48*stain+.28*grain+nearMask*(fleck-.5)*.46;
        diffuseColor.rgb*=1.-.47*palm*(1.-smoothstep(.01,.086,ring));
        diffuseColor.rgb+=vec3(.081,.093,.057)*smoothstep(.64,.83,stain+.16*grain)*(1.-clay);
        diffuseColor.rgb*=1.+clay*.13*sin(133.*bark.y);
      }`)
      .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        if(skin.x>3.5)reflectedLight.indirectDiffuse+=
          diffuseColor.rgb*ambientLightColor*vec3(.47,.41,.32);`);
  };
  wood.finish("glasshouse-branches-and-blooms",stems);
  // The bake already supplies occlusion between leaflets. Scatter a little
  // of the ambient sky through backlit laminae, keeping the veins and the
  // actual day/night lighting rather than a fixed emissive tint.
  const leafMat=new T.MeshLambertMaterial({
    map:atlas,color:new T.Color(1.32,1.29,1.31),alphaTest:.37,vertexColors:true,side:T.DoubleSide
  });
  leafMat.onBeforeCompile=shader=>{
    lightFromPath(shader);
    const {gardenSunPower,gardenRay,gardenSun,parkWind}=daylight.uniforms;
    Object.assign(shader.uniforms,{gardenSunPower,gardenRay,gardenSun,parkWind});
    // Match the projected silhouettes in the shared sun pass. Little wind
    // reaches these beds, so only the exposed tips can flutter under glass.
    shader.vertexShader="attribute float bend; uniform vec4 parkWind;\n"+shader.vertexShader
      .replace("#include <begin_vertex>","#include <begin_vertex>\n"+treeSway);
    shader.fragmentShader="uniform float gardenSunPower; uniform vec3 gardenRay,gardenSun;\n"+shader.fragmentShader;
    // Keep the normalised pigment separate from the lighting baked
    // into the scan. Otherwise its transverse ribs read like corrugations.
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
      float bladeMask=step(.5,vMapUv.x)*(1.-step(.75,vMapUv.x));
      float distRib=abs(vMapUv.x-.625);
      float longitudinal=(vMapUv.y-.18)/.63;
      float stem=(1.-smoothstep(.0003,.0028+fwidth(distRib),distRib))
        *(1.-smoothstep(.004,.022,fwidth(distRib)));
      float slope=(longitudinal-1.65*distRib-5.*distRib*distRib)*194.;
      slope+=.87*sin(slope*.34)+.48*sin(slope*.22)+step(.625,vMapUv.x);
      float vein=pow(.5+.5*cos(slope),8.)*(1.-smoothstep(.7,3.6,fwidth(slope)));
      vec3 pigment=vec3(.55,.57,.56)+vec3(.134,.117,.062)*vein;
      pigment+=vec3(.64,.42,.115)*stem*(1.-.63*longitudinal);
      // Use the stored blade width for edge wear. Filter small veinlets
      // and the pale apical taper before they turn into distant flicker.
      float margin=smoothstep(.048,.074,distRib/(.51+.49*sin(3.14159*clamp(longitudinal,0.,1.))));
      float fine=slope*3.13+.8*sin(472.*distRib+slope*.3);
      pigment*=1.+.047*sin(fine)*(1.-smoothstep(.6,3.,fwidth(fine)));
      pigment+=vec3(.28,.127,-.045)*(margin*.68+smoothstep(.9,1.,longitudinal));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*pigment,.79*bladeMask);
    `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      float through=max(0.,-dot(N,gardenRay));
      vec3 eye=normalize(vViewPosition);
      float wax=smoothstep(.48,.55,vMapUv.x);
      float rib=1.-smoothstep(.003,.024,abs(fract(vMapUv.x*4.)-.5));
      float spec=max(0.,dot(normal,normalize(eye+mat3(viewMatrix)*gardenRay)));
      float edge=1.-max(0.,dot(normal,eye));
      vec3 sun=gardenSun/max(.08,max(gardenSun.r,max(gardenSun.g,gardenSun.b)));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*
        (ambientLightColor*vec3(.25,.21,.15)+sun*gardenSunPower*(.06+through*.64)*vec3(.9,1.,.67));
      float sky=max(0.,N.y);
      vec3 gloss=sun*gardenSunPower*pow(spec,27.)*.13+ambientLightColor*(.018+.053*edge*edge)*sky;
      vec3 veil=ambientLightColor*(.013+.025*edge*edge)*(.4+.6*sky)*bladeMask;
      reflectedLight.indirectDiffuse+=(gloss*(.26+.58*wax+.16*rib)*vColor.g+veil)*(1.-.93*gardenNight);
    `);
  };
  leaves.finish("glasshouse-palm-and-fern",leafMat);
  shade.finish("glasshouse-root-shade",new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}));
  return garden;
}
