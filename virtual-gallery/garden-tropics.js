import {treeSway} from "./garden-occlusion.js?v=forest186";
import {paintFlora} from "./flora-atlas.js?v=clear153";
// The glasshouse has six raised beds. All the trunks and underplanting sit
// inside those existing footprints, with the cross aisles clear for visitors.
export function glasshousePlants(T,root,{materials,textures,invalidate,daylight,lamps},raisedBeds){
  const {PI,sin,cos,pow}=Math,tau=2*PI,V=T.Vector3;
  let seed=431793;
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const noise=()=>rnd()-.5;
  const shift=(p,a,d,h)=>new V(p.x+d*cos(a),p.y+h,p.z+d*sin(a));
  const garden=new T.Group();
  garden.name="conservatory-plants";root.add(garden);
  const color=new T.Color(),flex=[];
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
  for(const {object} of raisedBeds.levels){
    nightLight(object.geometry);
    object.material.onBeforeCompile=lightFromPath;
  }
  function batch(){
    const p=[],rgb=[],uv=[],idx=[];
    function add(v,c,b=1,u=0,t=0){
      const i=p.length/3;
      color.setHex(c);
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
      g.setIndex(idx);g.computeVertexNormals();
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
        const b=a.clone().addScaledVector(u,r*cos(t)).addScaledVector(v,r*sin(t));
        const q=wood.add(b,c,(.95+.085*sin(t*3+j*.17)+.13*rnd())*(skin===2&&j%2?.92:1),skin,j);
        if(j){
          const k=i===n-1?q+1-n:q+1;
          wood.quad(q-n,k-n,q,k);
        }
      }
    }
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
  // A curved rachis supports two folded halves. The edges droop independently
  // as a frond rolls and tapers toward its outer end.
  function frond(slot,base,a,len,rise,sag,width,c,n=7){
    const roll=noise()*.94;
    const wax=slot===2,lateral=slot===0?.24:.14;
    for(let j=0;j<=n;j++){
      const t=j/n;
      const center=shift(base,a+t*roll*.49,len*t,rise*t+sag*t*(1-t));
      // A gradual twist along the midrib opens the older leaves toward the light.
      // The palm and heliconia have tapered petioles, never a square hinge.
      const openness=Math.min(1,.11+4.5*t)*(.83+.17*sin(PI*t));
      const torsion=roll*(.43+.65*t)+.22*sin(a+t*4.1);
      for(let i=-1;i<=1;i++){
        const surface=width*openness;
        const p=shift(center,a+PI/2+t*roll*.39,i*surface,
          surface*(torsion*i-i*i*(slot<2?.44:.22)+i*i*lateral*sin(9*t+a+2*i)));
        flex.push((slot===0?.145:wax?.09:.049)*t*t);
        const vi=leaves.add(p,c,(.76+.39*t+.19*sin(t*PI))*(i===0?1.19:1.02),
          (slot+.5+.493*i)/4,.007+t*.986);
        if(j&&i>-1)leaves.quad(vi-4,vi-3,vi-1,vi);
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
  // Folded petals overlap in a spiral around a lemon-yellow throat.
  function plumeria(center,angle,r,c){
    for(let i=0;i<5;i++){
      const a=angle+i*tau/5,mid=shift(center,a,r*.66,r*.29),tip=shift(center,a+.3,r*.95,r*.38);
      const b=wood.add(center,0xffbc2c);
      wood.add(shift(mid,a-PI/2,r*.39,0),c,.78);wood.add(shift(mid,a+PI/2,r*.32,.01),c);
      wood.add(shift(tip,a-PI/2,r*.21,0),c);wood.add(shift(tip,a+PI/2,r*.2,-.004),c);
      wood.idx.push(b,b+1,b+2);wood.quad(b+1,b+3,b+2,b+4);
    }
  }
  function flowerTree(base,scale,rose){
    const fork=shift(base,1,.18,1.41*scale);
    stem([base,shift(base,2,.1,.65*scale),fork],[.14,.095,.079],0x96846e,10,1);
    for(let i=0;i<7;i++){
      const a=2.39*i;
      const start=shift(fork,1,-.027*(i%3),-.19*(i%3));
      const elbow=shift(start,a,.44*scale,.32+.59*rnd());
      const joint=shift(elbow,a+noise(),.28*scale,.51*scale);
      stem([start,elbow,joint],[.061,.044,.031],0x988367,7,1);
      for(let k=0;k<4;k++){
        const angle=a+k*1.67,tip=shift(joint,angle,.29+.34*rnd(),scale*(.15+.74*rnd()));
        stem([joint,shift(joint,angle,.26,.1),tip],[.026,.023,.012],0xa09075,5,1);
        for(let j=0;j<9;j++){
          frond(3,tip,j*2.41+angle,.32+.21*rnd(),.38*noise(),.49,.09,j%3===1?0x87a45e:0x679267,4);
        }
        if(rnd()<.24)continue;
        const cluster=shift(tip,angle,.053,.133);
        stem([tip,cluster],[.007,.004],0x83a145);
        for(let j=0;j<9;j++){
          const center=shift(cluster,j*2.4,.011*j,.065-j*.006);
          plumeria(center,j,.04+.018*rnd(),rose?(j%3?0xff8694:0xffd0c4):0xfff6d3);
        }
      }
    }
  }
  function heliconia(base,s){
    for(let i=0;i<10;i++){
      const a=2.41*i+.45*sin(base.x+base.z),h=s*(.26+.46*rnd());
      const tip=shift(base,a,s*(.12+.075*sin(a+base.x)),h);
      stem([base,tip],[.018,.012],0x48722f);
      frond(2,tip,a,(.32+.38*rnd())*s,s*(.25+.52*rnd()),1.13*s,.13*s,
        i%2?0x6e9b6c:0x48826a,11);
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
    for(let i=0;i<3;i++){
      const anchor=shift(rim,i*tau/3,.217,0);
      stem([hook,anchor],[.004,.004],0x393932,4);
    }
    for(let i=0;i<33;i++){
      const a=i*2.4,t=i/32;
      const start=shift(rim,a,.17*rnd(),.01);
      frond(1,start,a,.28+rnd()*.33,-.75+1.22*t,1.37-.91*t,
        .091+.039*rnd(),i%3===0?0x8fba58:0x659359,7);
    }
    for(let i=0;i<4;i++){
      const a=i*1.56+drop,points=[],radii=[];
      for(let j=0;j<13;j++){
        const tip=shift(rim,a,.27+.091*sin(.35*j),-j*.091);
        points.push(tip);radii.push(.003);
        frond(3,tip,a+1.1*(j%2?1:-1),.094,-.075,.158,.061,0x6f9c32,3);
      }
      stem(points,radii,0x457338,4);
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
            frond(1,start,k*2.4,.23+.27*rnd(),.17+.5*rnd(),.78,.096,0x759952,5);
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
      if(skin.x>.5){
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
      }`);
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
    shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      float through=max(0.,-dot(N,gardenRay));
      vec3 sun=gardenSun/max(.08,max(gardenSun.r,max(gardenSun.g,gardenSun.b)));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*
        (ambientLightColor*vec3(.25,.21,.15)+sun*gardenSunPower*(.08+through*.79)*vec3(1.16,1.,.59));
    `);
  };
  leaves.finish("glasshouse-palm-and-fern",leafMat);
  shade.finish("glasshouse-root-shade",new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}));
  return garden;
}
