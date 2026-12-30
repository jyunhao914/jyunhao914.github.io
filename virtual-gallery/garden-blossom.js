import {computeNormals} from "./geometry-normals.js?v=light191";
import {treeSway} from "./garden-occlusion.js?v=nature200";
import {parterre} from "./garden-districts.js?v=ground183";
// Flowering walks, in the same local metres as the paths. The blossom atlas
// is built once; individual twigs grow out of the tips of the woody branches.
export function blossomTrees(T,root,kit){
  const {materials,textures,ground,barriers,daylight}=kit;
  const {sin,cos,PI,min,max,abs}=Math,tau=PI*2,V=T.Vector3;
  let seed=708665;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const vary=()=>rand()-.5;
  // Keep small-scale variation separate from the seed that places the
  // trees and defines their collision footprints.
  let growth=9631;
  const detail=()=>((growth=Math.imul(1664525,growth)+1013904223>>>0)/4294967296);
  // A separate stream keeps the growth of the small branches independent
  // of camera quality, season, and the surveyed trunk locations.
  let spurSeed=16833;
  const botany=()=>((spurSeed=Math.imul(1664525,spurSeed)+1013904223>>>0)/4294967296);
  const compact=matchMedia("(max-width:700px), (pointer:coarse) and (max-height:550px)").matches;
  const kinds=[
    {name:"cherry",z:6,first:22.9,count:6,space:4.81,setback:2.55,petal:0xffbacd,
      hues:["#fff5f2","#ffdfe6","#fbbccd","#eb8faa"],shade:"#82344c"},
    {name:"trumpet",z:-46,first:22.6,count:6,space:4.96,setback:2.62,petal:0xffcd38,
      hues:["#fff68e","#ffe044","#ffc022","#ffae16"],shade:"#a64c09"},
    {name:"plum",z:-33,first:33.4,count:4,space:3.62,setback:1.92,petal:0xffe9ea,
      hues:["#fffef7","#fff7e6","#fff8f3","#ffdede"],shade:"#ae4050"}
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
  let barkSeed=497418;
  const scar=()=>((barkSeed=Math.imul(1664525,barkSeed)+1013904223>>>0)/4294967296);
  const barkMap=tile(256,512,c=>{
    c.fillStyle="#837264";c.fillRect(0,0,256,512);
    for(let i=0;i<7200;i++){
      const x=rand()*256,y=rand()*512,d=rand()**3;
      // Displace the fibres together along the grain, then separate
      // the short ridges. Keep the original seeded planting sequence.
      const drift=4*sin(.09*x+.21*y)+1.3*cos(.12*y);
      const reach=2+d*39,tip=x+vary()*5,weight=.62+2.8*d;
      const tone=rand()<.45?"#120d1036":"#eadcc01d";
      line(c,x,y,tip+drift*.52,y+reach,weight,tone);
    }
    // Mottled patches of lichen and deeper ridges near old forks.
    for(let j=0;j<630;j++){
      const x=detail()*256,y=detail()*512,r=detail()**2;
      const g=c.createRadialGradient(x,y,0,x,y,4+14*r);
      g.addColorStop(0,detail()<.5?"#abab807a":"#23192572");
      g.addColorStop(1,"#5a626000");
      c.fillStyle=g;c.fillRect(x-18,y-18,36,36);
    }
    // Horizontal lenticels catch light along one edge of the fissure.
    for(let i=0;i<540;i++){
      const x=rand()*256,y=rand()*512,d=rand()**3;
      const w=d*17+1.7;
      const slant=sin(y*.22)*w*.078;
      line(c,x-.5*w,y-slant,x+.5*w,y+slant,.8+1.82*d,"#28171680");
      line(c,x-.35*w,y-.63-slant,x+.37*w,y-.42+slant,.78,"#ffe1b688");
    }
    // Narrow, ragged fissures split broad strips of older bark. Wrap
    // both edges of the repeat, including the lighter ridges on their lips.
    c.lineCap="round";
    for(let j=0;j<161;j++){
      let x=scar()*256,y=scar()*512;
      const width=.45+2.7*scar()**2,lean=scar()-.5,steps=3+Math.floor(8*scar());
      for(let k=0;k<steps;k++){
        const r=.18+width*sin(PI*(k+.5)/steps);
        const X=x+lean+5*(scar()-.5),Y=y+1.9+6.6*scar();
        const u=x>249?-256:x<7?256:0,v=Y>506?-512:0;
        function split(dx,dy){
          line(c,x+dx,y+dy,X+dx,Y+dy,r*3.3,"#1d13111c");
          line(c,x+dx,y+dy,X+dx,Y+dy,r,"#170e0d95");
          line(c,x+dx+r,y+dy,X+dx+r,Y+dy,r*.49,"#e8d0a941");
        }
        split(0,0);
        if(u)split(u,0);
        if(v)split(0,v);
        x=(X+256)%256;y=Y%512;
      }
    }
  });
  barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping;
  const size=compact?320:448;
  const flowers=tile(size*3,size*3,c=>{
    function bud(kind,x,y,r,layer){
      const gold=kind===kinds[1],plum=kind===kinds[2],tint=kind.hues[Math.floor(1.65*rand()+layer)];
      c.save();c.translate(x,y);c.rotate(rand()*tau);c.scale(r,r*(.31+.69*rand()));
      // Oblique views reveal a fused, tapering throat on the yellow
      // trumpets. A notched free petal with a pale lip frames each cherry.
      const petals=gold?5:5+(detail()<.14?1:0);
      if(gold){
        c.fillStyle=detail()<.5?"#e6801a":"#ffbc28";
        c.beginPath();c.moveTo(-.42,-.15);c.lineTo(.34,-.24);
        c.quadraticCurveTo(.09,.4,.08,1.21);c.lineTo(-.13,1.28);c.fill();
        c.scale(1,.38+.6*detail());
      }
      const g=c.createRadialGradient(-.08,.08,.02,0,0,.95);
      g.addColorStop(0,gold?"#c3690b":kind.shade);
      g.addColorStop(.34,tint);g.addColorStop(.73,tint);
      g.addColorStop(1,gold?"#fffbbc":"#fff5eb");
      c.fillStyle=g;
      for(let i=0;i<petals;i++){
        c.rotate(tau/petals+.17*(detail()-.5));
        c.beginPath();c.moveTo(-.1,0);
        if(plum)c.bezierCurveTo(-.83,-.47,-.53,-1.,0,-1.);
        else c.bezierCurveTo(-.76,-.47,-.54,-1.1,0,-.87);
        if(plum)c.bezierCurveTo(.49,-1.,.86,-.52,.07,.045);
        else c.bezierCurveTo(.29,-1.18,.78,-.64,.07,.045);
        c.fill();
        line(c,-.12,-.02,.07,-.72,.061,gold?"#f48b2372":"#932e4a51");
      }
      if(!gold&&r>5){
        for(let i=0;i<5;i++){
          c.rotate(1.24);line(c,0,0,.31,0,.034,"#fff1cc");
          c.fillStyle="#ffe785";c.fillRect(.30,-.043,.096,.092);
        }
      }
      c.restore();
    }
    for(let k=0;k<3;k++)for(let variant=0;variant<2;variant++){
      const kind=kinds[k],n=k===2?12:16;
      c.save();c.translate(size*k,variant*size);c.scale(size/384,size/384);c.beginPath();c.rect(3,3,378,378);c.clip();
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
            c.fillStyle=rand()<.43?"#788647":"#384826";
            c.beginPath();c.ellipse(tx,ty,k===2?2.6:4.8,k===2?6:12,rand()*3,0,tau);c.fill();
            c.beginPath();c.ellipse(tx-5,ty+2,k===2?2:4,k===2?4.5:10,detail()*3,0,tau);c.fill();
          }
          const count=k===2?2:k===1?5:4;
          for(let b=0;b<count;b++){
            const r=(k===1?10.7:8.7)*(.52+.8*rand());
            const px=tx+vary()*32,py=ty+vary()*32;
            line(c,tx,ty,px,py,.97,"#916537");
            bud(kind,px,py,r,b<2?1.9:b<4?.87:.2);
          }
        }
      }
      c.restore();
    }
    // A third row carries green leaf growth. Each crown uses this atlas in the
    // visible, reflection and shadow passes. Keep the planting RNG intact.
    let budSeed=93071;
    const sprout=()=>((budSeed=Math.imul(1664525,budSeed)+1013904223>>>0)/4294967296);
    function leaflet(x,y,angle,length,width,colour){
      c.save();c.translate(x,y);c.rotate(angle);c.scale(width,length);
      // A shallow V, fine teeth and veins in the atlas keep the
      // silhouette irregular without adding individual leaf meshes.
      c.beginPath();
      for(const side of [-1,1])for(let j=0;j<=22;j++){
        const t=side===1?1-j/22:j/22;
        const margin=.48*sin(PI*t**.86)**.8*(1-.16*t)*(j%2?.92:1);
        c.lineTo(side*margin-.073*t,-t);
      }
      c.closePath();
      c.fillStyle=colour;c.fill();c.clip();
      const wash=c.createLinearGradient(-.47,0,.47,0);
      wash.addColorStop(0,"#d4da9448");wash.addColorStop(.43,"#314e220c");
      wash.addColorStop(.50,"#1f38227a");wash.addColorStop(1,"#9cb78f1a");
      c.fillStyle=wash;c.fillRect(-.5,-1,1,1);
      line(c,0,0,-.067,-.93,.033,"#e2e99388");
      for(let m=0;m<4;m++)for(const side of [-1,1]){
        const t=m*.17+.1;
        line(c,-.07*t,-t,.46*side,-t-.31,.022,"#d0e1a172");
      }
      c.restore();
    }
    const hues=[["#234b30","#375f38","#518341","#73964b","#a2bd60"],
      ["#275533","#447244","#4c874a","#829d55","#a9b660"],
      ["#304e32","#457040","#5a813f","#7e9f55","#a8ba60"]];
    for(let k=0;k<3;k++){
      c.save();c.translate(k*size,2*size);c.scale(size/384,size/384);
      c.beginPath();c.rect(3,3,378,378);c.clip();
      let sx=192,sy=384;
      for(let i=0;i<16;i++){
        const t=i/16,side=i%2?1:-1;
        // Leave room for whole leaves beyond both the first and last
        // petioles. A clipped leaf in the atlas makes every outer twig
        // look as if its ends have been sheared along the same plane.
        const x=189+sin(t*6)*10+14*t,y=327-232*t;
        const fan=(.45+.55*sin(PI*t))*(.57+.52*sprout());
        const a=x+side*min(116,125*fan),b=y-17-25*sprout();
        line(c,sx,sy,x,y,4.6-.14*i,"#624433");sx=x;sy=y;
        line(c,x,y,a,b,2.05,"#644132");
        for(let m=0;m<7;m++){
          const q=(.56+m)/7,u=x+q*(a-x),v=y+q*(b-y);
          const px=u+side*(7+11*sprout()),py=v+(m%2?-1:1)*(10+17*sprout());
          const az=Math.atan2(px-u,v-py)+.67*(sprout()-.5);
          line(c,u,v,px,py,1.49,"#7a4f32");
          // Simple leaves on Prunus; a palmate cluster of five narrow
          // leaflets at the end of the trumpet-tree petiole.
          const gold=k===1;
          for(let j=0;j<(gold?5:3);j++){
            const spread=(j-(gold?2:1))*(gold?.58:1.07);
            const angle=az+spread+.41*(sprout()-.5);
            const length=min(372-py,py-9,px-8,376-px,
              (k===2?21:gold?26:25)*(.52+.85*sprout())*(1-.14*abs(spread)));
            const colour=hues[k][Math.floor(3.63*sprout()+.08*i)];
            leaflet(px,py,angle,length,length*(gold?.47:.54+.34*sprout()),colour);
          }
        }
      }
      c.restore();
    }
  });
  const bark=new T.MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:.0028,vertexColors:true,roughness:.95});
  flowers.premultiplyAlpha=true;flowers.anisotropy=4;
  bark.onBeforeCompile=s=>{
    s.uniforms.gardenAmbient=daylight.uniforms.gardenAmbient;
    s.fragmentShader="uniform float gardenAmbient;\n"+s.fragmentShader.replace("#include <opaque_fragment>",
      "outgoingLight+=.21*diffuseColor.rgb*gardenAmbient;\n#include <opaque_fragment>");
  };
  const blossoms=new T.MeshLambertMaterial({map:flowers,vertexColors:true,side:T.DoubleSide,alphaTest:.29});
  const details=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const clock={value:0};
  function bloomLight(s,cutout){
    // Use the same wind field in the colour and sun-depth passes.
    s.uniforms.parkWind=daylight.uniforms.parkWind;
    s.vertexShader="attribute float bend;uniform vec4 parkWind;\n"+s.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\n"+treeSway);
    s.uniforms.gardenAmbient=daylight.uniforms.gardenAmbient;
    s.uniforms.gardenRay=daylight.uniforms.gardenRay;
    s.uniforms.gardenSun=daylight.uniforms.gardenSun;
    s.uniforms.gardenSunPower=daylight.uniforms.gardenSunPower;
    s.fragmentShader=`uniform vec3 gardenRay,gardenSun;
      uniform float gardenAmbient,gardenSunPower;\n`+s.fragmentShader;
    if(cutout)s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`
      vec4 flower=texture2D(map,vMapUv);
      vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
      float face=abs(dx.x*dy.y-dx.y*dy.x)/max(.000000001,dot(dx,dx)+dot(dy,dy));
      // Convert filtered, premultiplied sRGB edges back to straight
      // colour. Tiny petals need extra compensation near the cutout.
      flower.rgb=min(vec3(1.),flower.rgb/max(.08,flower.a*(.30+.70*flower.a)));
      flower.a*=.09+.91*smoothstep(.049,.215,face);
      diffuseColor*=flower;
    `);
    // Petals scatter daylight through their thin walls. The sun depth
    // pass has already accounted for shade from the overlying branches.
    s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 litSide=inverseTransformDirection(normal,viewMatrix);
      float sunBack=max(0.,-dot(gardenRay,litSide));
      float thin=smoothstep(.25,.75,max(diffuseColor.r,diffuseColor.g));
      float rim=max(0.,-dot(normalize(vViewPosition),mat3(viewMatrix)*gardenRay));
      float transmitted=(.43+.58*rim*rim)*sunBack*gardenSunPower;
      vec3 through=(.18+.38*thin)*gardenAmbient*vec3(.96,1.,1.09)+
        gardenSun*transmitted*(.21+1.15*thin);
      outgoingLight+=diffuseColor.rgb*(.009+through);
      #include <opaque_fragment>`);
  }
  blossoms.onBeforeCompile=s=>bloomLight(s,true);
  details.onBeforeCompile=s=>bloomLight(s,false);
  materials.push(details);
  const shadeMap=tile(192,192,c=>{
    for(let i=0;i<310;i++){
      const a=rand()*tau,d=rand()**.67*74,x=96+d*cos(a),y=96+d*sin(a);
      const g=c.createRadialGradient(x,y,0,x,y,9+rand()*14);
      g.addColorStop(0,"rgba(36,20,7,.15)");g.addColorStop(1,"rgba(23,20,9,0)");
      c.fillStyle=g;c.fillRect(x-23,y-23,46,46);
    }
  });
  const shadow=new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false,opacity:.50});
  materials.push(bark,blossoms,shadow);
  const batch=()=>({p:[],uv:[],rgb:[],idx:[],bend:[]});
  function finish(data,mat,name){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(data.p,3));
    if(data.uv.length)g.setAttribute("uv",new T.Float32BufferAttribute(data.uv,2));
    g.setAttribute("color",new T.Float32BufferAttribute(data.rgb,3));
    if(data.bend.length)g.setAttribute("bend",new T.Float32BufferAttribute(data.bend,1));
    g.setIndex(data.idx);computeNormals(g);
    if(data.normals)g.setAttribute("normal",new T.Float32BufferAttribute(data.normals,3));
    if(mat===blossoms||mat===details){
      g.computeBoundingSphere();g.boundingSphere.radius+=.22;
    }
    const o=new T.Mesh(g,mat);
    o.name=name;o.raycast=()=>{};group.add(o);
    return o;
  }
  function branch(g,points,radii,n,random=rand){
    // Smooth the bent growth joints without moving the actual attachments.
    // Interpolating the original samples also conserves the placement seed.
    const shades=points.map(()=>Array.from({length:n+1},random));
    const div=compact||n<=4?1:2,sides=compact||n===3?n:n===4?5:n+1;
    const leader=n===11,limb=n===6,joint=leader||limb||n===5;
    // Redistribute the existing rings towards the collar and root flare.
    // Keep every original growth node and the handheld triangle budget.
    const steps=(points.length-1)*div;
    const curve=div===1?null:new T.CatmullRomCurve3(points);
    const tight=curve&&(leader||limb);
    const parameter=i=>{
      if(!tight)return i/div;
      if(i<=(limb?4:6))return i/(limb?4:3);
      return i>=steps-2?points.length-1-(steps-i):(i-2)/2;
    };
    const knots=tight?Array.from({length:steps+1},(_,i)=>curve.getPoint(parameter(i)/(points.length-1)))
      :curve?curve.getPoints(steps):points;
    const axis=new V(),lateral=new V(),binormal=new V(),up=new V(0,0,1);
    const normal=new V();
    g.normals??=[];
    let length=0;
    // Differentiate trees without rotating the grain across the trunk.
    const offset=scar(),shift=scar();
    const golden=g.species===1,plum=g.species===2;
    const colour=.89+.24*offset;
    const stretch=n>6?.77+.29*scar():1.15+.84*scar();
    for(let j=0;j<=steps;j++){
      const p=knots[j],prev=knots[j-1],t=parameter(j);
      const q=Math.min(points.length-2,Math.floor(t)),f=t-q;
      axis.subVectors(knots[j+1]??p,prev??p).normalize();
      lateral.crossVectors(j?binormal:up,axis).normalize();
      binormal.crossVectors(axis,lateral);
      if(j)length+=p.distanceTo(prev);
      const collar=limb?Math.exp(-(((length-.174)/.11)**2)):0;
      const flare=leader?1-T.MathUtils.smoothstep(length,.17,.61):0;
      const radius=(radii[q]*(1-f)+radii[q+1]*f)*(1+.235*collar);
      const shade=limb?.51+.49*T.MathUtils.smoothstep(length,.124,.33):1;
      const damp=joint?1-T.MathUtils.smoothstep(p.y,.065,.71):0;
      // Tilt surface normals at flared roots, and join the two sides of
      // the bark UV seam in the same transported frame.
      const taper=(radii[q]-radii[q+1])/max(.01,points[q].distanceTo(points[q+1]));
      for(let i=0;i<=sides;i++){
        const a=tau*i/sides;
        const swell=n>6?.069+.099*flare:.026+.041*collar;
        const r=radius*(1+swell*sin(5*a+.38*t+tau*offset)+.063*cos(3*a+.5*t+tau*shift));
        normal.copy(lateral).multiplyScalar(cos(a)).addScaledVector(binormal,sin(a));
        const b=g.p.length/3,id=Math.round(i/sides*n)%n;
        const value=(.60+.17*(shades[q][id]*(1-f)+shades[q+1][id]*f)+.096*sin(a*3))*(t>1?.94:.63+t*.31);
        g.p.push(p.x+normal.x*r,p.y+normal.y*r,p.z+normal.z*r);
        normal.addScaledVector(axis,taper).normalize();
        g.normals.push(normal.x,normal.y,normal.z);
        const armpit=limb?1-.38*max(0,normal.y)*collar:1;
        const moss=damp?damp*T.MathUtils.smoothstep(sin(3*a+shift*6)+.67*cos(5*a+t),-.8,.7):0;
        const face=value*colour*shade*armpit*(1-.25*damp);
        g.uv.push(i/sides+offset,length*stretch+shift+(joint?.012*sin(a*2+shift)+.027*collar*cos(a):0));
        g.rgb.push(face*(golden?.99:plum?.84:1.1)*(1-.29*moss),
          face*(golden?1.08:plum?.815:.97)*(1+.32*moss),face*(golden?1.02:plum?.75:.95)*(1-.31*moss));
        if(j&&i)g.idx.push(b-sides-2,b-sides-1,b-1,b-sides-1,b,b-1);
      }
    }
  }
  // One root, shoulder and tip row per complete flowering shoot.
  const sprayVertices=9,sprayIndices=24;
  let stemSeed=93567;
  const twig=()=>((stemSeed=Math.imul(1664525,stemSeed)+1013904223>>>0)/4294967296);
  function spray(g,p,direction,length,index,shade,wood,origin){
    const axis=direction.clone().normalize(),u=new V(0,0,1).cross(axis).normalize(),v=new V().crossVectors(u,axis);
    // Continue the living scaffold all the way through the spray.
    // Only these attached, tapered forks remain after leaf drop.
    const spin=rand()*tau;
    if(wood){
      const turn=u.clone().multiplyScalar(cos(spin)).addScaledVector(v,sin(spin));
      const parent=p.clone().sub(origin).normalize();
      const extension=parent.clone().lerp(axis,.29+.16*twig()).normalize();
      const heel=p.clone().addScaledVector(parent,length*.12).addScaledVector(extension,length*.13);
      const mid=heel.clone().addScaledVector(extension,length*.21).addScaledVector(turn,length*.033);
      const tip=mid.clone().addScaledVector(extension,length*(.19+.23*twig())).addScaledVector(turn,-.041);
      tip.y+=.076*twig();
      branch(wood,[p,heel,mid,tip],[.0052,.0044,.0029,.0006],3,twig);
      const spur=mid.clone().addScaledVector(turn,length*(.09+.14*twig())).addScaledVector(extension,.16*length);
      branch(wood,[mid,spur],[.0024,.0006],3,twig);
      if(twig()>.41){
        const spur=heel.clone().addScaledVector(turn,-length*(.11+.11*twig())).addScaledVector(parent,.21*length);
        spur.y+=.12*twig();
        branch(wood,[heel,spur],[.0032,.0006],3,twig);
      }
    }
    // Exposed terminal forks also carry a lateral tuft. Keep the
    // additional foliage independent of the planting and weather seeds.
    const terminal=wood && p.y>3.25;
    for(let j=0;j<(terminal?3:2);j++){
      const lateral=j===2;
      const a=spin+j*1.29+.28*sin(spin+2*j),w=u.clone().multiplyScalar(cos(a)).addScaledVector(v,sin(a));
      const start=g.p.length/3,variant=(lateral?sin(spin):rand())>.5?1:0;
      const end=p.clone().addScaledVector(axis,length*(lateral?.5:.91))
        .addScaledVector(w,lateral?length*.58:vary()*.43);
      const fold=lateral?.16:(detail()<.5?-1:1)*(.101+.148*detail());
      const skew=length*(lateral?.16:(detail()-.5)*.39);
      // Give each twig a bowed cross-section and its own terminal
      // direction. The fans share a bud but part as they extend.
      const cross=new V().crossVectors(w,axis);
      // Blossom load varies along a branch. Thin spurs leave glimpses
      // of the sky while the heavier, older sprays bow at their tips.
      const load=.84+.23*sin(a*2.3+p.y*3.2+p.x);
      const flush=sin(.93*p.x+.64*p.z+1.51*p.y);
      // Vary the angle relative to the parent instead of exposing
      // a straight cross of identical flower sprays when seen from below.
      end.addScaledVector(axis,length*(.13*flush+.113*sin(spin*3+j)));
      end.addScaledVector(cross,length*(.33*sin(a*3.7+p.y)));
      end.y-=length*(.23*load*load+.18*sin(3.9*spin+j));
      // The twigs beneath the leaves spread away from the bare tips.
      // Let one flush follow the fork and let the other bow away.
      if(wood && !j)end.lerp(p.clone().addScaledVector(p.clone().sub(origin).normalize(),length*.87),.66);
      // Bow the midrib and unfold the outer rows with a twist. The
      // centre of the root stays exactly on its supporting branch.
      const ridge=.14+.08*sin(p.z*4.+a);
      for(const y of [0,.5,1])for(const x of [-1,0,1]){
        const mid=y===.5;
        const pt=p.clone().lerp(end,y).addScaledVector(w,x*length*load*(mid?.54:y?.34:.31));
        const bow=abs(x)*length;
        pt.addScaledVector(axis,x*y*length*.19*sin(p.z+spin)+bow*(.065-.13*y));
        pt.addScaledVector(cross,fold*bow*(.54+.58*y)+skew*y+x*length*.42*(y-.5)*sin(a*2.1));
        pt.y+=bow*(.067-.16*y+.12*sin(2*a+x));
        if(mid){
          pt.y+=ridge*length;
          pt.addScaledVector(cross,.07*length*cos(spin));
        }
        g.p.push(pt.x,pt.y,pt.z);
        g.uv.push((index+.5+.493*x)/3,(1+variant+.007+.986*y)/3);
        const br=shade*(.74+.45*y)*(x?.91:1.03)*(1+.22*flush+.095*sin(a+2.4*x));
        if(lateral||mid)g.rgb.push(br*.89,br*.92,br*.84);
        else g.rgb.push(br,br*(.94+.06*(x?rand():detail())+.10*flush),br*(.97+.08*(x?rand():detail())+.06*flush));
        g.bend.push(y*y*.74);
      }
      for(let i=start;i<start+6;i+=3)for(const n of [0,1,3,3,1,4,1,2,4,4,2,5])g.idx.push(i+n);
    }
  }

  // The low spurs which lean over the edge of each path resolve into
  // actual pedicels, petals and stamens. Use one mesh per walk, receiving
  // the same wind and casting into the same sun atlas as the high sprays.
  function floweringSpur(g,root,end,kind){
    const trumpet=kind===1,plum=kind===2;
    const sides=compact?3:5;
    let weight=0;
    const tint=new T.Color();
    function put(p,color,b=1,sway=weight){
      const id=g.p.length/3;
      g.p.push(p.x,p.y,p.z);g.bend.push(sway);
      tint.setHex(color);
      g.rgb.push(tint.r*b,tint.g*b,tint.b*b);
      return id;
    }
    function frame(axis){
      const a=new V(0,0,1).cross(axis).normalize();
      return [a,new V().crossVectors(axis,a)];
    }
    function rod(a,b,r,R,colour,bendStart=weight){
      const direction=new V().subVectors(b,a).normalize();
      const [u,v]=frame(direction),first=g.p.length/3;
      const n=r>.006?sides:3;
      for(let j=0;j<n;j++){
        const angle=tau*j/n;
        const arm=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle));
        const i=first+2*j,h=first+2*((j+1)%n);
        put(a.clone().addScaledVector(arm,r),colour,.78,bendStart);
        put(b.clone().addScaledVector(arm,R),colour);
        g.idx.push(i,h,i+1,h,h+1,i+1);
      }
    }
    function flower(p,axis,angle){
      const [u,v]=frame(axis);
      const r=(plum?.0195:trumpet?.033:.022)*(.79+.43*botany());
      const depth=trumpet?1.40:.26;
      const open=.80+.27*botany();
      const petal=trumpet?0xffd337:plum?0xfff9eb:botany()<.48?0xffdfeb:0xffbecd;
      const throat=trumpet?0xe48802:plum?0xd4755c:0xda6b81;
      function pos(x,y,z){return p.clone().addScaledVector(u,r*x).addScaledVector(v,r*y).addScaledVector(axis,r*z);}
      function polar(a,d,h){return pos(d*cos(a),d*sin(a),h);}
      // The five golden lobes share a tapered tube; the other flowers
      // have distinct petals with a raised lip and a shallow centre.
      const base=put(p,throat,.57);
      const rings=trumpet?[[.16,.03,.48],[.235,.57,.82],[.31,.82,1.14],[.66,1,.76]]:[[.18,.46,.85],[.26,1,.76]];
      const n=trumpet?10:5;
      for(const [i,[width,hue,b]] of rings.entries()){
        const ring=g.p.length/3;
        for(let j=0;j<n;j++){
          const a=angle+tau*j/n-.2*PI;
          const tip=put(polar(a,width,depth*hue),i===rings.length-1?petal:throat,b);
          const next=ring+(j+1)%n;
          if(i)g.idx.push(tip-n,next-n,tip,tip,next-n,next);
          else g.idx.push(base,next,tip);
        }
      }
      const lips=g.p.length/3-n;
      for(let i=0;i<5;i++){
        const a=angle+tau*i/5;
        const tone=.88+.24*botany(),width=trumpet?.655:plum?.614:.583;
        const y=depth+.06+botany()*.16,l=1.04*open;
        const left=lips+i*n/5,right=lips+(i+1)%5*n/5;
        const mid=put(polar(a,trumpet?.81:.57,y-.127),petal,tone);
        const A=put(polar(a-width,.73,y+.047),petal,tone*.91);
        const B=put(polar(a-.40,l*.915,y+.055),petal,tone*1.11);
        const C=put(polar(a-.18,l,y+.028),petal,tone*1.27);
        const D=put(polar(a,plum?l*1.026:l*(trumpet?.983:.895),y),petal,tone*1.08);
        const E=put(polar(a+.20,l,y-.049),petal,tone*1.21);
        const F=put(polar(a+.42,l*.919,y-.045),petal,tone*1.12);
        const G=put(polar(a+width,.71,y+.079),petal,tone*.97);
        if(trumpet)g.idx.push(left,mid,left+1,left+1,mid,right);
        else g.idx.push(left,mid,right);
        g.idx.push(left,A,mid,A,B,mid,B,C,mid,C,D,mid,D,E,mid,E,F,mid,F,G,mid,G,right,mid);
      }
      // The throat of a trumpet flower is open, narrowing down to the
      // calyx. In the other two species a tuft of fine stamens emerges
      // from the central disc, with a separate ochre pollen sac.
      if(trumpet)return;
      const core=put(pos(0,0,depth+.026),plum?0xf3ce67:0xe08a76,1.16);
      for(let i=0;i<5;i++)g.idx.push(core,lips+i,lips+(i+1)%5);
      for(let j=0;j<(compact?5:11);j++){
        const a=j*2.4+angle,d=.17+.24*botany(),h=depth+.19+.17*botany();
        const tip=put(polar(a,d,h),0xffd03d,1.21);
        const r1=put(polar(a-.105,d+.021,h-.051),0xfff7c4);
        const r2=put(polar(a+.094,d-.027,h-.045),0xfff2b4);
        const m=put(polar(a+.15,d+.01,h-.019),0xe49021);
        g.idx.push(core,r1,r2,r1,tip,r2,r2,tip,m);
      }
    }
    const axis=end.clone().sub(root),swivel=botany()>.5?1:-1;
    const elbow=root.clone().lerp(end,.38);
    elbow.y+=plum?.033:.102;
    elbow.x+=.093*swivel;
    const curve=new T.CatmullRomCurve3([root,elbow,end]);
    const knots=curve.getPoints(7);
    for(let s=1;s<knots.length;s++){
      const f=s/7,older=weight;
      weight=.14*f*f;
      const a=knots[s-1],b=knots[s];
      rod(a,b,.011-.0074*f,.010-.0074*f,0x7c4733,older);
      if(s<3)continue;
      const spin=s*2.39+axis.z;
      const shoot=b.clone().add(new V(.063*cos(spin),plum?.033:trumpet?.08:-.027,.071*sin(spin)));
      rod(b,shoot,.0034,.0022,0x814530);
      // Slim bronze-green leaves, folded along a midrib.
      const leaf=b.clone().lerp(shoot,.85);
      leaf.x+=.033*sin(spin);
      leaf.y+=.021;
      const left=put(b,0x455721),right=put(leaf,0x929c42);
      const centre=b.clone().lerp(leaf,.49);
      centre.y+=.008;
      const keel=put(centre,0x8b973d);
      const wing=new V(-sin(spin),-.47,cos(spin));
      for(const sign of [-1,1]){
        const rim=put(centre.clone().addScaledVector(wing,.016*sign),0x536b31);
        const lo=put(b.clone().lerp(leaf,.27).addScaledVector(wing,.012*sign),0x4e622b);
        const hi=put(b.clone().lerp(leaf,.79).addScaledVector(wing,.009*sign),0x607934);
        g.idx.push(left,lo,keel,lo,rim,keel,rim,hi,keel,keel,hi,right);
      }
      const number=(plum?2:trumpet?6:4)-(compact?1:0);
      for(let j=0;j<number;j++){
        const az=spin+j*2.4;
        const direction=new V(cos(az),botany()*1.33-(plum?.64:trumpet?.62:1.01),sin(az)).normalize();
        const anchor=shoot.clone().addScaledVector(direction,(plum?.018:trumpet?.043:.036)*(.71+.5*botany()));
        const first=g.idx.length;
        rod(shoot,anchor,.0019,.0027,plum?0x9d343f:0x81703e);
        flower(anchor,direction,az);
        g.petals.push([first,g.idx.length]);
      }
    }
  }

  // Evergreen sedges favour sheltered pockets around older root flares.
  // Put them in the existing near-detail batch with the low flowering
  // shoots, so the overstory and ground cover share the same wind field.
  let vergeSeed=97224;
  const fringe=()=>((vergeSeed=Math.imul(1664525,vergeSeed)+1013904223>>>0)/4294967296);
  function rootCover(g,base,z,half){
    const angle=tau*fringe(),density=.42+.58*fringe();
    const count=Math.floor(density*(compact?17:28));
    for(let i=0;i<count;i++){
      const a=angle+tau*(i%3)/3+1.62*(fringe()-.5),r=.25+.39*fringe();
      const x=base.x+r*cos(a),depth=base.z+r*sin(a);
      if(abs(depth-z)<half+.24 || [30,51,69].some(c=>abs(c-x)<1.43))continue;
      const soil=ground(x,depth);
      if(abs(soil-base.y)>.042)continue;
      const h=(.07+.13*fringe())*(1.38-r),size=.75+.57*fringe();
      for(let j=0;j<(compact?5:7);j++){
        const az=a+2.40*j+.55*fringe(),cx=cos(az),sx=sin(az);
        const length=h*(.61+.56*fringe()),lean=fringe(),reach=length*(.30+.79*lean);
        const index=g.p.length/3;
        // The root is buried below the turf. A slight lateral flex on
        // the entire blade keeps its heel planted when the tips flutter.
        for(const [u,d,v,w,light] of [[0,-.024,0,.002,.21],[.32,.76*length,-.011,.014,.72],
            [.25,.81*length,0,.014,1.25],[.40,.73*length,.012,.014,.62],[1,length*(1.24-.70*lean),0,.042,1.11]]){
          g.p.push(x+cx*reach*u-sx*v,soil+d,depth+sx*reach*u+cx*v);
          g.rgb.push(.136*size*light,.236*size*light,.051*size*light);
          g.bend.push(w);
        }
        for(const n of [0,1,2,2,1,4,0,2,3,3,4,2])g.idx.push(index+n);
      }
    }
  }

  // Windrows stay on the actual two paved widths. One cutout batch
  // catches the same sunlight and tree shadows as the walkway.
  // A separate random stream keeps debris density independent of
  // tree positions, stem lengths and the flowering order.
  let petalSeed=578038;
  const drift=()=>((petalSeed=Math.imul(1664525,petalSeed)+1013904223>>>0)/4294967296);
  const drifts=tile(256,256,c=>{
    for(let j=0;j<59;j++){
      const a=detail()*tau,r=detail()**.77*110;
      c.save();c.translate(128+r*cos(a),128+r*sin(a));
      c.rotate(tau*detail());c.scale(.71+.68*detail(),.57+.56*detail());
      const tone=Math.round(184+71*drift());
      c.fillStyle="rgb("+tone+","+tone+","+tone+")";
      c.beginPath();c.moveTo(-7,0);
      c.bezierCurveTo(2,-7,10,-5,7,0);c.bezierCurveTo(8,5,4,8,-7,0);c.fill();
      c.restore();
    }
  });
  // Accumulate windblown petals mostly along the margins, with fewer
  // in the middle where people walk. Each fragment actually cups above
  // the stone, so edge light and the dark reverse change as you pass.
  let debrisSeed=763859;
  const scatter=()=>((debrisSeed=Math.imul(1664525,debrisSeed)+1013904223>>>0)/4294967296);
  function fallen(litter,x,z,side,half,kind){
    const gold=kind===1,plum=kind===2;
    const n=compact?61:96;
    for(let j=0;j<n;j++){
      const phase=tau*scatter(),len=(gold?.023:.016)*(.55+scatter());
      const pitch=T.MathUtils.clamp(x+(scatter()-.5)*4.1,plum?31.24:19.46,plum?49.76:69);
      const band=half-.062-(half-.073)*scatter()**2.8;
      const delta=z+side*band;
      const shade=.82+.72*scatter(),tint=gold?0xffc234:plum?0xfff5dc:scatter()>.4?0xffbbcb:0xfff4ef;
      const sx=sin(phase),cx=cos(phase),i=litter.p.length/3;
      const c=new T.Color(tint),curve=.0018+.005*scatter();
      for(const [u,v,h] of [[-1,0,.35],[0,-.64,.86],[0,0,0],[0,.67,.7],[.84,-.39,.93],[.87,.37,1]]){
        const br=shade*(.76+.44*h);
        litter.p.push(pitch+len*(u*cx+v*sx),-.001+curve*h,delta+len*(u*sx-v*cx));
        litter.rgb.push(br*c.r,br*c.g,br*c.b);
      }
      for(const m of [0,1,2,0,2,3,1,4,2,2,4,5,2,5,3])litter.idx.push(i+m);
    }
  }
  // Fallen leaves on the paving are rolled slightly up at their edges.
  // Their raised midrib follows the long fold; windbanks taper sharply
  // toward the centre, clear of shoes and the planted verge.
  let bankSeed=2282;
  const windrow=()=>((bankSeed=Math.imul(1664525,bankSeed)+1013904223>>>0)/4294967296);
  function deposit(g,x,z,side,half,kind){
    const count=compact?19:32;
    const hues=kind===1?[0x9d8134,0xc6a149,0xb8ac4c]:[0x993f23,0xc88439,0x86402c,0xac6823];
    for(let j=0;j<count;j++){
      const a=windrow()*tau,l=(kind===1?.063:.048)*(.67+.57*windrow());
      const tx=x+4.12*(windrow()-.5);
      const tz=z+side*(half-.09-(half-.12)*windrow()**3);
      const curve=.004+.009*windrow(),fold=.001+.003*windrow();
      const c=new T.Color(hues[Math.floor(windrow()*hues.length)]).multiplyScalar(.71+.52*windrow());
      const index=g.p.length/3;
      for(const [u,v] of [[-1,0],[-.36,-1],[-.36,0],[-.36,1],[.42,-.8],[.42,0],[.42,.8],[1,0]]){
        const w=v*(kind===1?.39:.48),lift=curve*u*u+v*v*fold;
        g.p.push(tx+l*(u*cos(a)+w*sin(a)),.0007+lift,tz+l*(u*sin(a)-w*cos(a)));
        const lum=v>0?.72:v<0?.91:1.1;
        g.rgb.push(c.r*lum,c.g*lum,c.b*lum);
      }
      for(const i of [0,1,2,0,2,3,1,4,2,2,4,5,2,5,3,3,5,6,4,7,5,5,7,6])g.idx.push(index+i);
    }
  }
  // The order is independent of tree placement: a thinning walk must
  // never lose all its blossoms at one end before the next tree starts.
  // Geometry is shared with the depth proxies, including its draw range.
  function thin(mesh,step,parts){
    const g=mesh.geometry,idx=g.index.array;
    const source=idx.slice();
    let fixed=0;
    if(parts){
      // Keep the supporting spur, leaves and shoot before the variable
      // blocks of flower indices, so an entire flower grows as one.
      let start=0;
      for(const [a,b] of parts){
        idx.set(source.subarray(start,a),fixed);fixed+=a-start;start=b;
      }
      idx.set(source.subarray(start),fixed);fixed+=idx.length-start;
    }
    const count=parts?.length??idx.length/step;
    const order=Array.from({length:count},(_,i)=>i);
    for(let i=count-1;i>0;i--){
      const k=Math.floor(arrival()*(i+1));
      [order[i],order[k]]=[order[k],order[i]];
    }
    const ends=[fixed];
    for(const i of order){
      const [a,b]=parts?parts[i]:[i*step,i*step+step];
      idx.set(source.subarray(a,b),ends.at(-1));ends.push(ends.at(-1)+b-a);
    }
    return fraction=>g.setDrawRange(0,ends[Math.round(count*fraction)]);
  }
  // Fraction of flowering twigs, total coverage (flowers + leaves),
  // autumn pigment. The local Taichung planting has winter plum and
  // spring cherry / yellow trumpet. A short overlap keeps new growth.
  const peak=[.983,1,0];
  const stages={
    春季:[[.82,1,0],[.89,.98,0],[.11,.89,0]],
    夏季:[[0,1,0],[0,1,0],[0,1,0]],
    秋季:[[0,.81,1],[0,.89,.54],[0,.69,.93]],
    冬季:[[0,0,1],[0,.32,.73],[.85,.87,0]]
  };
  let shootSeed=19725;
  const arrival=()=>((shootSeed=Math.imul(1664525,shootSeed)+1013904223>>>0)/4294967296);
  function leafYear(index,mesh,fine,parts,fallen,drifts,petals,shed){
    const {uv,color,position}=mesh.geometry.attributes;
    const summer=color.array.slice(),rows=uv.array.slice();
    const indices=mesh.geometry.index,all=indices.array.slice();
    let priority=9751+index;
    const flush=()=>((priority=Math.imul(1664525,priority)+1013904223>>>0)/4294967296);
    const order=[],tints=[];
    const cool=new T.Color(index===1?0x8caa45:0x989440);
    const ochre=new T.Color(index===1?0xbfa449:0xc57d33);
    const russet=new T.Color(index===1?0xc08e3f:0x9e4223);
    for(let i=0;i<uv.count;i+=sprayVertices){
      order.push(flush());
      // Leaves on the same scaffold flush together, sunlit shoots first.
      const x=position.getX(i+1),z=position.getZ(i+1),y=position.getY(i+1);
      const heat=.46+.29*sin(x*.91+z*.66)+.17*sin(z*2.45)+.097*(y-3.6)+.19*(flush()-.5);
      const hue=cool.clone().lerp(ochre,T.MathUtils.smoothstep(heat,0,.48))
        .lerp(russet,T.MathUtils.smoothstep(heat,.48,1));
      // Linear tints relative to the midtone leaf in the green atlas.
      tints.push([hue.r/.166,hue.g/.31,hue.b/.066]);
    }
    const spurCount=thin(fine,0,parts),driftCount=thin(drifts,6),litterCount=thin(fallen,15),petalCount=thin(petals,9);
    const leafCount=thin(shed,24);
    let stage,begin,lastStep,old;
    const current=[];
    return (season,show,now,immediate)=>{
      const next=show?peak:stages[season][index];
      if(next!==stage){
        old=stage?current.slice():next;
        begin=stage?now:-Infinity;stage=next;lastStep=-1;
      }
      const step=immediate?20:Math.min(20,Math.floor((now-begin)/44));
      if(step===lastStep)return false;
      lastStep=step;
      const t=T.MathUtils.smoothstep(step,0,20);
      for(let k=0;k<3;k++)current[k]=step===20?next[k]:old[k]+(next[k]-old[k])*t;
      const [bloom,cover,russet]=current;
      // Change one attached spray at a time, rather than cross-fading
      // transparent planes. Each v coordinate retains its original tip.
      let count=0;
      for(let i=0;i<order.length;i++){
        const flower=order[i]<bloom,leaf=!flower&&order[i]<cover;
        if(!leaf&&!flower)continue;
        for(let k=i*sprayIndices;k<(i+1)*sprayIndices;k++)indices.array[count++]=all[k];
        for(let j=i*sprayVertices;j<(i+1)*sprayVertices;j++){
          const v=rows[j*2+1];
          uv.array[j*2+1]=flower?v:(3*v%1)/3;
          for(let ch=0;ch<3;ch++){
            const value=summer[j*3+ch];
            color.array[j*3+ch]=leaf?value*(1+russet*(tints[i][ch]-1)):value;
          }
        }
      }
      mesh.geometry.setDrawRange(0,count);
      indices.needsUpdate=uv.needsUpdate=color.needsUpdate=true;
      const fraction=Math.min(1,bloom/.84);
      leafCount(russet*(.17+.83*cover));
      spurCount(fraction);driftCount(fraction);litterCount(fraction);petalCount(fraction);
      // Wind already refreshes the sun map during the transition. One
      // final pass also catches still air and reduced-motion viewers.
      return step===20;
    };
  }

  const spent=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91});
  materials.push(spent);
  const groundPetals=new T.MeshStandardMaterial({map:drifts,vertexColors:true,alphaTest:.245,roughness:.88,
    polygonOffset:true,polygonOffsetUnits:-1});
  // Unpremultiplied greyscale stores the brightness of each petal. Edge
  // coverage remains separate so shadows do not turn the boundaries black.
  groundPetals.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",
      "vec4 fleck=texture2D(map,vMapUv);diffuseColor.a*=fleck.a;diffuseColor.rgb*=.6+.5*fleck.r;");
  };
  materials.push(groundPetals);
  const zones=[];
  for(const [k,kind] of kinds.entries()){
    const wood=batch(),crown=batch(),roots=batch(),buds=[],spurs=batch();
    const settled=batch(),litter=batch(),leafBank=batch();
    spurs.petals=[];wood.species=k;
    const plum=k===2,gold=k===1;
    const half=plum?1.1:1.6,color=new T.Color(kind.petal);
    for(const side of [-1,1])for(let j=0;j<kind.count;j++){
      let x=kind.first+j*kind.space+vary()*.85+side*.32;
      // Keep north/south cross-walks open between the groups of trees.
      if(abs(x-30)<1.64)x=30+Math.sign(x-30)*1.66;
      const z=kind.z+side*(kind.setback+.44*rand());
      const base=new V(x,ground(x,z),z),scale=(.87+.24*rand())*(plum?.79:1);
      barriers.push({x,z,width:.43,depth:.43,height:0});
      const heading=rand()*tau;
      function point(start,a,d,h){return start.clone().add(new V(d*cos(a)*scale,h*scale,d*sin(a)*scale));}
      const run=(plum?.73:gold?.41:.67)*(.41+.86*rand());
      const top=(gold?2.52:plum?1.58:1.99)+vary()*.61;
      const fork=point(base,heading,run,top);
      const turn=detail()-.5;
      const trunk=[point(base,0,0,-.19),point(base,0,0,.18),point(base,heading,.32*run,top*.36),
        point(base,heading+turn,.76*run,top*.59),point(base,heading+turn*.71,.91*run,top*.81),fork];
      // Mature trunks develop a swept lower section and a change in
      // direction where the leader forks. Keep the root and fork fixed.
      const crook=(scar()-.5)*(plum?.44:gold?.2:.33);
      for(let i=2;i<=4;i++){
        const bend=crook*(i===2?1:i===3?.59:-.41);
        trunk[i].x+=bend*sin(heading);
        trunk[i].z-=bend*cos(heading);
      }
      const stemline=new T.CatmullRomCurve3(trunk).getPoints(9);
      const maturity=.85+.36*scar();
      branch(wood,stemline,
        [.45,.221,.17,.161,.152,.139,.13,.121,.096,.072].map(r=>r*scale*maturity),11);
      for(let i=0;i<6;i++){
        const a=heading+tau*i/6+.41*(detail()-.5);
        // Root flares sink into the turf rather than standing on six
        // exposed spokes. Keep them wholly outside the paved strip.
        branch(wood,[trunk[1],point(base,a,.21,.023),point(base,a+.25,.28+.24*detail(),-.065)],
          [.088,.048+.05*detail(),.013],5);
      }
      const nodes=[];
      const limbs=(plum?5:6)+Math.floor(rand()*3);
      // Trees beside the same walk are not pruned to a common template.
      // Each has its own dominant leader, wind exposure and crown spread.
      // Shape only the boughs; roots and walk clearances stay put.
      const habit=sin(7.91*x+z*4.26),wind=cos(x*2.31-z*1.35);
      const spread=1.06-.18*habit+.095*wind;
      const leader=heading+PI*wind;
      for(let i=0;i<limbs;i++){
        const a=heading+i*2.40+vary()*.63,r=(i<3?1.37:1.94)+.66*rand();
        const stem=i<2?6:i<5?7:9;
        const start=stemline[stem].clone().lerp(stemline[stem-1],i===limbs-1?0:.91*detail());
        const lift=(i<3?1.38:1.09)+1.57*rand()+(gold?.49:0)+(fork.y-start.y)*.88;
        const end=point(start,a,r,lift);
        const elbow=point(start,a+.87*vary(),r*(.21+.2*detail()),lift*(.34+.24*rand()));
        const bend=point(start,a+.41*(detail()-.5),r*.74,lift*(.67+.19*detail()));
        const lean=(scar()-.5)*(gold?.24:plum?.56:.39);
        elbow.x+=lean*sin(a);elbow.z-=lean*cos(a);
        const path=new T.CatmullRomCurve3([start,elbow,bend,end]);
        const joints=path.getPoints(6);
        // Fall controls the number of seed samples. Preserve the original
        // heights for that decision, independently of the new silhouette.
        const surveyHeight=joints.map(q=>q.y);
        const exposed=cos(a-leader),reach=spread+.18*sin(a*1.83+heading);
        const rise=(gold?.67:.54)*habit+.62*exposed+.29*sin(3*a+x);
        const drift=.48*wind+.24*sin(heading+a);
        for(let n=1;n<joints.length;n++){
          const t=n/6,q=joints[n];
          q.x=start.x+(q.x-start.x)*reach+drift*t*t;
          q.z=start.z+(q.z-start.z)*(reach-.085*wind);
          const outside=abs(q.z-kind.z)>half+.42;
          q.y=max(outside?start.y+.07*t:Math.min(2.57,surveyHeight[n]),
            q.y+scale*t*(rise-.47*t+(.29-.13*exposed)*sin(PI*t)));
        }
        branch(wood,joints,[.084,.073,.059,.043,.031,.014,.004].map(r=>r*scale),6);
        nodes.push(...joints.slice(2,6));
        const bough=[joints[2],joints[4],joints[6]];
        for(let m=0;m<6;m++){
          const start=bough[Math.floor(m/2)];
          const theta=a+(m%2?1:-1)*(.44+rand()*.93);
          const lateral=sin(heading*3.42+theta*2.51+m);
          const height=.09+rand()*.79+(gold?.21:0)+.23*lateral;
          const knob=point(start,theta+.17,.26+.16*detail(),height*(.39+.19*detail()));
          const tip=point(knob,theta,.31+rand()*.39,height*.36-.105);
          const girth=(m<2?.034:m<4?.022:.009)*scale;
          branch(wood,[start,knob,tip],[girth,girth*.47,.002],4);
          if(tip.y>2.45&&abs(tip.z-kind.z)<half+1.27)buds.push(tip);
          const shade=(.68+rand()*.39)*(.71+.54*T.MathUtils.smoothstep(tip.y,1.5,4.6));
          // Short side shoots fill the light gaps beneath the higher
          // forks. Hang them from the middle of the existing branch.
          if(m>=2 && knob.y>3.48){
            const layout=seed,growthState=growth;
            const inner=knob.clone().lerp(tip,.33);
            const sweep=theta+1.81*(m%2?1:-1);
            spray(crown,inner,new V(cos(sweep),-.36+.38*lateral,sin(sweep)),
              scale*(.76+.155*lateral),k,.83*shade);
            seed=layout;growth=growthState;
          }
          for(let f=0;f<3;f++){
            const dir=theta+f*1.49+vary();
            const fall=!gold && m>2 && f===2 && surveyHeight[2+2*Math.floor(m/2)]>2.95;
            const incline=fall?-.85:rand()*1.57-.44+.37*lateral;
            const vector=new V(cos(dir),tip.y>2.84?incline:Math.max(.2,incline),sin(dir));
            // Some shoots break from the inside of a fork. Don't pack
            // every spray onto the last few centimetres of bare wood.
            const inside=f===2&&(m%2||lateral>.42);
            const source=inside?start:f?tip:knob;
            spray(crown,source,vector,scale*(.66+rand()*.56),k,
              shade*(inside?.78:1),f===1?wood:null,knob);
          }
        }
      }
      rootCover(spurs,base,kind.z,half);
      fallen(litter,x,kind.z,side,half,k);
      deposit(leafBank,x,kind.z,side,half,k);
      // Select a real lower bough on either side of the trunk. Outlying
      // shoots reach towards the light at the edge of the pedestrian path.
      for(const dir of [-1,1]){
        const lift=gold?2.73:plum?1.91:2.12;
        const target=new V(x+dir*(.98+.58*botany()),lift+.33*botany(),kind.z+side*(half+.12));
        const score=p=>p.distanceToSquared(target)+.53*max(0.,lift-p.y);
        const bud=nodes.reduce((a,b)=>score(a)<score(b)?a:b);
        const spur=bud.clone().lerp(target,.52);
        spur.x+=dir*(.34+.21*botany());
        spur.y=gold?max(2.28,spur.y-.26):max(1.63,spur.y-.27);
        if((spur.z-kind.z)*side<half*.87)spur.z=kind.z+side*half*.87;
        floweringSpur(spurs,bud,spur,k);
      }
      // Wind drives loose petals along the kerb. A second, less dense
      // plume crosses the walk. The centre remains clear of thick drifts.
      for(let i=0;i<(compact?23:31);i++){
        // Seven initial flurries use the legacy tree RNG, so the next
        // scaffold keeps the same position and collision footprint.
        const sample=i<7?detail:drift;
        const reach=(gold?.36:.28)+.21*sample(),angle=tau*sample();
        const length=reach*(.88+.68*drift()),width=reach*(.51+.72*drift());
        const extent=.5*(abs(length*sin(angle))+abs(width*cos(angle)));
        const along=sample()-.5;
        const dx=T.MathUtils.clamp(x+along*kind.space,plum?31.79:20.13,plum?49.2:69.45);
        const lee=.5+.5*sin(dx*1.72+z);
        const bank=sample()**(i<7?1:3.6+1.9*lee);
        const offset=(half-.013-extent)*(1-bank);
        const dz=kind.z+side*offset;
        const first=settled.p.length/3;
        const height=-.00155+.00048*drift();
        for(const a of [-1,1])for(const b of [-1,1]){
          const u=b*length*.5,v=a*width*.5;
          const brightness=.83+sample()*.83;
          settled.p.push(dx+u*cos(angle)-v*sin(angle),height,dz+u*sin(angle)+v*cos(angle));
          settled.uv.push((b+1)*.5,(a+1)*.5);
          settled.rgb.push(color.r*brightness,color.g*brightness,color.b*brightness);
        }
        settled.idx.push(first,first+2,first+1,first+1,first+2,first+3);
      }
      const first=roots.p.length/3;
      for(const dz of [-1,1])for(const dx of [-1,1]){
        roots.p.push(base.x+dx*.9,base.y+.008,base.z+dz*.9);
        roots.rgb.push(1,1,1);
        roots.uv.push((dx+1)*.5,(dz+1)*.5);
      }
      roots.idx.push(first,first+2,first+1,first+1,first+2,first+3);
    }
    const fine=finish(spurs,details,kind.name+"-spur-blossoms");
    finish(wood,bark,kind.name+"-branches");
    const sprays=finish(crown,blossoms,kind.name+"-blossoms");
    const fallenFlowers=finish(litter,spent,k?kind.name+"-fallen-corollas":"fallen-corollas");
    const drifts=finish(settled,groundPetals,k?kind.name+"-settled-petals":"settled-petals");
    finish(roots,shadow,kind.name+"-contact");
    const confetti=batch(),release=[];
    // Each petal has a real branch of origin. The X/Z displacement is
    // damped at release and again on landing, avoiding airborne resets.
    for(let i=0;i<(plum?90:174);i++){
      const source=buds[Math.floor(rand()*buds.length)];
      const z=kind.z+(rand()-.5)*1.91*half;
      const x=T.MathUtils.clamp(source.x+.83*(detail()-.5),plum?31.25:19.46,plum?49.75:69);
      const phase=rand(),r=.008+.009*rand(),base=confetti.p.length/3;
      const a=tau*detail();
      for(const [u,v] of [[-1,0],[.06,-.65],[.12,.61],[.89,-.39],[1,.35]]){
        const dx=r*(u*cos(a)-v*sin(a)),dz=r*(u*sin(a)+v*cos(a));
        confetti.p.push(x+dx,.002+abs(v)*.004,z+dz);
        confetti.uv.push(phase,u);
        confetti.rgb.push(color.r,color.g,color.b);
        release.push(source.x-x,source.y,source.z-z);
      }
      for(const n of [0,1,2,2,1,3,3,4,2])confetti.idx.push(base+n);
    }
    const drifting=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    drifting.onBeforeCompile=s=>{
      s.uniforms.flowerTime=clock;
      s.uniforms.parkWind=daylight.uniforms.parkWind;
      s.vertexShader="attribute vec3 release;uniform float flowerTime;uniform vec4 parkWind;\n"+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        float t=flowerTime*mix(.061,.117,uv.x);
        float phase=fract(t+uv.x*17.);
        float turn=t*46.+uv.x*73.;
        float fall=min(1.,phase/.78);
        // Ease from rest to terminal velocity, then stay on the paving.
        float h=(fall-.08333*(1.-exp(-12.*fall)))/.91667;
        float drift=4.*fall*(1.-fall);
        transformed.xz+=release.xz*(1.-smoothstep(.0,1.,fall));
        transformed.y+=max(0.,1.-h)*release.y;
        transformed.xz+=drift*(parkWind.xy*parkWind.z*.79+.19*vec2(sin(turn),cos(turn*1.17)));
        transformed.y+=drift*(.012*uv.y*sin(turn*1.76)+.064*cos(turn*.79));
        vColor.rgb*=.43+.57*(1.-smoothstep(.17,.61,fall));
      `);
    };
    materials.push(drifting);
    const petals=finish(confetti,drifting,kind.name+"-petals");
    petals.geometry.setAttribute("release",new T.Float32BufferAttribute(release,3));
    const width=(kind.count-1)*kind.space;
    petals.geometry.boundingSphere=new T.Sphere(new V(kind.first+width*.5,2,kind.z),width*.5+5);
    petals.userData.bounds=petals.geometry.boundingSphere.clone().translate(root.position);
    const shed=finish(leafBank,spent,kind.name+"-shed-leaves");
    const year=leafYear(k,sprays,fine,spurs.petals,fallenFlowers,drifts,petals,shed);
    zones.push({petals,fine,year,id:gold?"gold":kind.name,center:new V(kind.first+width*.5,2,kind.z+root.position.z),range:width*.5+18});
  }

  plantingWalk(T,group,kit,bloomLight);
  let last,season="夏季",focus,watch;
  function frame(position,now,reduced,frustum,focusId){
    // A named flower stop is a local, peak-bloom exhibit. Walking out
    // from that view keeps it until the visitor leaves the planting.
    // No observer ever changes the site's environment preference.
    if(focus!==focusId){
      focus=focusId;
      if(focus!=null)watch=zones.find(zone=>zone.id===focus);
    }
    if(watch&&focus==null&&(abs(watch.center.z-position.z)>7 ||
        abs(watch.center.x-position.x)>watch.range-11))watch=null;
    if(!reduced)clock.value+=Math.min(100,max(0,now-(last??now)))*.001;
    last=now;
    let changing=false;
    for(const zone of zones){
      const {petals,fine,center,range,year}=zone;
      if(year(season,watch===zone,now,reduced))changing=true;
      fine.visible=center.distanceToSquared(position)<(range+6)**2;
      petals.visible=!reduced&&petals.geometry.drawRange.count>0&&center.distanceToSquared(position)<range*range
        &&(!frustum||frustum.intersectsSphere(petals.userData.bounds));
    }
    return changing;
  }
  frame.season=name=>{
    if(!Object.hasOwn(stages,name)||name===season)return;
    season=name;watch=null;
  };
  return frame;
}

// One mesh per garden, including the soil, low cedar edging and the plants.
// Plots are local [x, z, width, depth]; their bottom lies on the room floor.
export function flowerBed(T,root,{materials},plots,bloomLight){
  const small=globalThis.matchMedia?.("(pointer:coarse), (max-width:700px)").matches;
  let seed=912051;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI}=Math,tau=PI*2;
  let p=[],rgb=[],idx=[],bladeUV=[];
  const plants=[],color=new T.Color();
  function point(x,y,z,tint,b=1,u=0,v=0){
    bladeUV.push(Math.round(u*255),Math.round(v*255));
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
    // Curved sections share smooth normals across the full
    // width. The stripe follows the midrib rather than a folded seam.
    if(l>.05&&w>.005){
      const twist=sin(x*33+z*17+4.71*a),curl=cos(a*3+x*16);
      const arch=bend*(.94+.34*curl)+.13*l,reach=l*(1+.22*twist);
      const width=w*(.72+.14*curl),lean=twist*w*1.47;
      const drop=l*(.12+.11*twist);
      point(x,y,z,tint,shade*.29,.5,0);
      const sections=small||w<.013?3:4;
      for(let step=1;step<=sections;step++){
        const t=step/(sections+1),d=reach*t*(.74+.26*t),sweep=lean*t*t;
        const lift=(h-drop)*t+arch*4*t*(1-t);
        const span=width*sin(PI*t**.91)**.72;
        for(const j of [-1,1]){
          const edge=span*j*(1+.11*curl*j);
          const rise=edge*(twist*(t-.42)*1.53+.27*curl);
          point(x+u*d-v*(edge+sweep),y+lift+rise,z+v*d+u*(edge+sweep),tint,
            shade*(.42+.85*t)*(.96+j*twist*.14),(j+1)*.5,t);
        }
        const last=i+2*step;
        if(step>1)idx.push(last-3,last-1,last-2,last-2,last-1,last);
        else idx.push(i,i+1,i+2);
      }
      point(x+u*reach-v*lean,y+h-drop,z+v*reach+u*lean,tint,shade*(1+.19*curl),.5,1);
      const tip=i+2*sections+1;
      idx.push(tip-2,tip,tip-1);
      return;
    }
    // Narrow plumelets, flower spikes and the distant mesh.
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
    const count=type===1?7:12,a=tau*rand(),tilt=.72*rand();
    const open=.5+.5*cos(19*x+31*z);
    for(let j=0;j<count;j++){
      const theta=a+(j+.083*sin(a+3.4*j))*tau/count;
      const cup=(type===1?.39:.035)+.36*open+(j%2?.085:0);
      const l=r*(.81+.25*rand()),h=r*(cup+tilt*sin(theta-a)+.25*rand());
      const w=r*(type===1?.49:.245),u=cos(theta),v=sin(theta),b=p.length/3;
      // A rolled lip and a slightly recessed centre catch different
      // parts of the sky as successive petals tilt away from the stem.
      point(x,y,z,tint,.35);
      for(const s of [-1,1]){
        const lip=.085+.063*sin(theta*5+s*2);
        point(x+l*.59*u+s*w*v,y+h*.49+r*lip,z+l*.59*v-s*w*u,tint,.75+.1*s);
        point(x+l*.89*u+s*w*.73*v,y+h*.91+r*lip,z+l*.89*v-s*w*.73*u,tint,1.07);
      }
      point(x+l*u,y+h,z+l*v,tint,1.13);
      point(x+l*.63*u,y+h*.56-r*.04,z+l*.63*v,tint,.88);
      idx.push(b,b+1,b+6,b,b+6,b+3,b+6,b+1,b+2,b+6,b+2,b+5,b+6,b+5,b+4,b+6,b+4,b+3);
    }
    const i=p.length/3;
    point(x,y+r*.29,z,type===4?0x673519:0xffb72e);
    for(let j=0;j<10;j++){
      const angle=j*tau/10,raised=.12+.27*tilt*sin(angle-a);
      point(x+r*.27*cos(angle),y+r*raised,z+r*.27*sin(angle),j%2?0xf6a12c:0xab5914);
      idx.push(i,i+1+(j+1)%10,i+1+j);
    }
  }
  function planter(x,z,w,d){
    if(bloomLight){
      // The garden's oak kerbs are part of the shared timber batch.
      panel(x,0,z,w-.07,.149,d-.07,0x39261a);
      return;
    }
    panel(x,0,z,w,.136,d,0x6d4128);
    panel(x,.136,z,w-.055,.014,d-.055,0x39261a);
    for(const s of [-1,1]){
      panel(x+s*(w*.5-.02),.09,z,.043,.085,d,0x996446);
      panel(x,.09,z+s*(d*.5-.02),w-.08,.085,.043,0xa16a4a);
    }
  }
  // Small pieces of mulch catch light on the otherwise flat soil.
  // This sequence is independent of plant positions and the aerial LOD.
  let soilSeed=31776;
  const chip=()=>((soilSeed=Math.imul(1664525,soilSeed)+1013904223>>>0)/4294967296);
  function mulch(x,z,w,d){
    for(let n=0;n<w*d*82;n++){
      const cx=x+(chip()-.5)*(w-.19),cz=z+(chip()-.5)*(d-.19);
      const a=tau*chip(),len=.008+.039*chip(),side=len*(.21+.54*chip());
      const tint=n%3?0x694029:0x966c4b,i=p.length/3;
      const light=.34+.51*chip();
      point(cx,.15+.006*chip(),cz,tint,light);
      for(let j=0;j<4;j++){
        const dx=cos(j*PI/2)*len*(.6+.4*chip()),dz=sin(j*PI/2)*side;
        point(cx+cos(a)*dx-sin(a)*dz,.149,cz+sin(a)*dx+cos(a)*dz,tint,light*.46);
        idx.push(i,i+1+(j+1)%4,i+1+j);
      }
    }
  }
  for(const [index,[x,z,w,d]] of plots.entries()){
    planter(x,z,w,d);
    if(bloomLight)mulch(x,z,w,d);
    const cols=Math.ceil(w*4.7),rows=Math.ceil(d*4.7);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const u=(i+.08+rand()*.84)/cols,v=(j+.08+rand()*.84)/rows;
      const bx=x+(u-.5)*(w-.086),bz=z+(v-.5)*(d-.086);
      const type=(index+Math.floor(u*1.93+.21*sin(8*v)+.25))%5;
      const h=.29+.21*rand()+.16*sin(v*PI)+.064*cos(11*u+5*v+index);
      const leaf=rand()<.36?0x395e38:type===2?0x779574:0x63853b;
      for(let k=0;k<11;k++){
        const l=.106+.158*rand();
        // Thin the rosette on phones without moving a single flower.
        const angle=rand()*tau,height=(.32+rand()*.56)*h-.083,width=.011+.019*rand(),light=.49+rand()*.58;
        if(!small||k%3!==2)blade(bx,.14,bz,angle,l,height,width,.068,leaf,light);
      }
      // Keep exact centres, bloom heights and pigment for the aerial view.
      const plant={bx,bz,h,leaf,type};
      plants.push(plant);
      if(rand()<.29)continue;
      const tx=bx+.17*(rand()-.5),tz=bz+.17*(rand()-.5);
      stem(bx,bz,tx,h,tz);
      for(let k=1;k<=3;k++){
        const f=k*.23;
        blade(bx+(tx-bx)*f,.142+f*(h-.142),bz+(tz-bz)*f,k*2.4+i,.08,.09,.02,.012,leaf,.86);
      }
      const palette=palettes[type],tint=palette[Math.floor(rand()*2.35)];
      Object.assign(plant,{tx,tz,tint});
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
  // The outer border grows in clumps beyond the kerb. Preserve both
  // the cross paths and the lawn beyond. Build the two distances from
  // the same tussocks so the seed heads keep their place on approach.
  const fringe=[];
  if(bloomLight)for(const [x,z,w,d] of plots){
    const side=Math.sign(z-parterre.z),phase=rand()*tau;
    for(let j=0;j<22;j++){
      const u=(j+rand())/22;
      const arch=.5+.5*sin(9*u+phase);
      const bx=x+(u-.5)*(w-.53),bz=z+side*(d/2+.12+rand()*(.18+.43*arch));
      const h=.27+.32*arch+.21*rand(),leaf=rand()<.42?0x668042:0x4b6640;
      const plume=rand()<.46?0xb8a174:0xd8cc97;
      const heads=[];
      for(let k=0;k<24;k++){
        const f=rand(),l=(.17+.25*f)*(.7+.45*rand());
        const height=h*(.94-.76*f)*(.6+.41*rand()),width=.006+.011*rand(),light=.65+.39*rand();
        if(!small||k%3!==2)blade(bx,-.012,bz,k*2.4+phase,l,height,width,h*(.11+.24*f),leaf,light);
      }
      for(let k=0;k<3;k++){
        const a=k*2.1+phase+rand(),l=.05+.18*rand(),y=h*(.96+.37*rand());
        const tx=bx+cos(a)*l,tz=bz+sin(a)*l;
        blade(bx,0,bz,a,l,y,.003,0,leaf,.89);
        const tip=.08+.084*rand();
        for(let m=0;m<9;m++){
          const f=m/9;
          blade(tx+cos(a)*f*.038,y+tip*f,tz+sin(a)*f*.038,m*2.4,
            .022*(1-.62*f),.044,.005,.004,plume,.83+.23*f);
        }
        heads.push([tx,y,tz,tip,a]);
      }
      fringe.push({bx,bz,h,leaf,plume,heads});
    }
  }
  const m=new T.MeshStandardMaterial({roughness:.86,vertexColors:true,side:T.DoubleSide});
  m.onBeforeCompile=s=>{
    if(bloomLight)bloomLight(s,false);
    s.vertexShader="varying vec2 bladeUV;\n"+s.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nbladeUV=uv;");
    s.fragmentShader="varying vec2 bladeUV;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float edge=abs(bladeUV.x-.5);
      float px=fwidth(edge);
      float leaf=smoothstep(0.,.14,bladeUV.y)*(1.-smoothstep(.16,.49,px));
      float vein=1.-smoothstep(.009,.036+px,edge);
      float lines=cos(edge*65.+bladeUV.y*4.)*(1.-smoothstep(.01,.052,px));
      diffuseColor.rgb*=1.+leaf*(.43*vein+.086*lines-.23*edge);
    `);
  };
  m.customProgramCacheKey=()=>bloomLight?"garden-bed":"glasshouse-bed";
  materials.push(m);
  const x=plots.reduce((a,b)=>a+b[0],0)/plots.length;
  const z=plots.reduce((a,b)=>a+b[1],0)/plots.length;
  const lod=new T.LOD();
  lod.name="parterre";lod.position.set(x,0,z);lod.raycast=()=>{};
  function detail(name,range){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    g.setAttribute("uv",new T.Uint8BufferAttribute(bladeUV,2,true));
    g.setIndex(idx);computeNormals(g);
    if(bloomLight){
      const bend=new Float32Array(p.length/3);
      for(let j=0;j<bend.length;j++)bend[j]=.62*Math.max(0,p[j*3+1]-.15)**2;
      g.setAttribute("bend",new T.BufferAttribute(bend,1));
    }
    const bed=new T.Mesh(g,m);
    bed.position.set(-x,0,-z);
    bed.name=name;bed.raycast=()=>{};
    lod.addLevel(bed,range,.13);
  }
  detail("garden-flower-beds",0);
  // At a distance the leaf rosette and flowers each subtend only a few
  // pixels. One folded cap per head preserves the planting plan without
  // rasterising hundreds of thousands of individual petals and stems.
  p=[];rgb=[];idx=[];bladeUV=[];
  for(const plot of plots)planter(...plot);
  function cap(x,y,z,r,drop,tint,f){
    const k=p.length/3;
    point(x,y,z,tint,1.22);
    for(let j=0;j<5;j++){
      const a=f+tau*j/5,d=r*(.85+.34*rand());
      point(x+d*cos(a),y-drop*(.64+.56*rand()),z+d*sin(a),tint,.44+.35*rand());
      idx.push(k,k+1+(j+1)%5,k+1+j);
    }
  }
  for(const {bx,bz,h,leaf,type,tx,tz,tint} of plants){
    const phase=rand()*tau;
    cap(bx,.083+.64*h,bz,.166,.55*h-.07,leaf,phase);
    if(tint){
      const spike=type===2;
      cap(tx,h+.014,tz,spike?.054:.071,spike?.135:.031,tint,phase+.68);
    }
  }
  for(const {bx,bz,h,leaf,plume,heads} of fringe){
    cap(bx,h*.76,bz,.26,h*.78,leaf,rand()*tau);
    for(const [x,y,z,tip,a] of heads){
      const i=p.length/3;
      point(bx,h*.57,bz,leaf,.62);
      point(x-.007*sin(a),y,z+.007*cos(a),plume,.86);
      point(x+.007*sin(a),y,z-.007*cos(a),plume,.86);
      idx.push(i,i+1,i+2);
      blade(x,y,z,a,.04,tip,.015,0,plume,.87);
    }
  }
  detail("parterre-from-above",49);
  root.add(lod);
  return lod;
}

function plantingWalk(T,root,kit,bloomLight){
  const {block,pale,timber,bronze,ground,barriers}=kit;
  const {plots,left,length,course,halfWidth,aisles,aisleWidth,step,steps}=parterre;
  const base=ground(40,parterre.z);
  for(const [x,z,w,d] of plots){
    barriers.push({x,z,width:w,depth:d,height:.18});
    for(const s of [-1,1]){
      // Recessed lower boards, a narrow top rail and strapped corners.
      for(const [level,height,thickness,tone] of [[.066,.15,.045,.74],[.159,.032,.057,1.07]]){
        block(timber,x+s*(w/2-.022),base+level,z,thickness,height,d,tone);
        block(timber,x,base+level,z+s*(d/2-.022),w-thickness-.044,height,thickness,tone);
      }
      for(const t of [-1,1])block(bronze,x+s*(w/2-.093),base+.083,z+t*d/2,.038,.166,.016,1.12);
    }
  }
  const beds=flowerBed(T,root,kit,plots,bloomLight);
  beds.position.y=base;
  // Match the flanking promenades, including their picking surface,
  // wet stone response and filtered joints. Stop at their inside edges.
  const run=length/22;
  for(let j=-1;j<=1;j++){
    const offset=j?.5:0;
    for(let i=0;i<22+offset;i++){
      const l=Math.max(0,i-offset),r=Math.min(22,i+1-offset);
      block(pale,left+run*(l+r)*.5,-.074,parterre.z+j*course,run*(r-l),.144,course,
        .89+.057*Math.sin(4.51*i+1.71*j),false,"xz");
    }
  }
  for(const x of aisles)for(const s of [-1,1])for(let i=0;i<steps;i++){
    block(pale,x,-.074,parterre.z+s*(halfWidth+step*(i+.5)),aisleWidth,.144,step,
      .86+.055*Math.cos(x+s*i),false,"xz");
  }
}
