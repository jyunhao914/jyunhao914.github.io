import {treeSway} from "./garden-occlusion.js?v=lantern143";
// Flowering walks, in the same local metres as the paths. The blossom atlas
// is built once; individual twigs grow out of the tips of the woody branches.
export function blossomTrees(T,root,{materials,textures,ground,barriers,daylight}){
  const {sin,cos,PI,max,abs}=Math,tau=PI*2,V=T.Vector3;
  let seed=708665;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const vary=()=>rand()-.5;
  // Keep small-scale variation separate from the seed that places the
  // trees and defines their collision footprints.
  let growth=9631;
  const detail=()=>((growth=Math.imul(1664525,growth)+1013904223>>>0)/4294967296);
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
    c.fillStyle="#897e6d";c.fillRect(0,0,256,512);
    for(let i=0;i<7200;i++){
      const x=rand()*256,y=rand()*512,d=rand()**3;
      line(c,x,y,x+vary()*4,y+5+d*57,d*2+1,rand()<.45?"#120d101e":"#eadcc00e");
    }
    // Mottled patches of lichen and deeper ridges near old forks.
    for(let j=0;j<630;j++){
      const x=detail()*256,y=detail()*512,r=detail()**2;
      const g=c.createRadialGradient(x,y,0,x,y,4+14*r);
      g.addColorStop(0,detail()<.5?"#adba8a65":"#23192572");
      g.addColorStop(1,"#5a626000");
      c.fillStyle=g;c.fillRect(x-18,y-18,36,36);
    }
    // Horizontal lenticels catch light along one edge of the fissure.
    for(let i=0;i<540;i++){
      const x=rand()*256,y=rand()*512,d=rand()**3;
      line(c,x,y,x+d*16+2,y+1,d*2+.8,"#20131399");
      line(c,x,y-1,x+d*15+1,y,.75,"#ffe4bc6c");
    }
  });
  barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping;
  const size=448;
  const flowers=tile(size*3,size*2,c=>{
    function bud(kind,x,y,r,layer){
      const gold=kind===kinds[1],tint=kind.hues[Math.floor(1.65*rand()+layer)];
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
      const g=c.createRadialGradient(-.09,.12,.03,0,0,.97);
      g.addColorStop(0,gold?"#c3690b":kind.shade);
      g.addColorStop(.42,tint);g.addColorStop(.84,tint);
      g.addColorStop(1,gold?"#fffbbc":"#fff5eb");
      c.fillStyle=g;
      for(let i=0;i<petals;i++){
        c.rotate(tau/petals+.17*(detail()-.5));
        c.beginPath();c.moveTo(-.1,0);
        c.bezierCurveTo(-.76,-.47,-.54,-1.1,0,-.87);
        c.bezierCurveTo(.29,-1.18,.78,-.64,.07,.045);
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
            c.beginPath();c.ellipse(tx,ty,5.5,13,rand()*3,0,tau);c.fill();
            c.beginPath();c.ellipse(tx-5,ty+2,4,10,detail()*3,0,tau);c.fill();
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
  });
  const bark=new T.MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:.004,vertexColors:true,roughness:.95});
  flowers.premultiplyAlpha=true;flowers.anisotropy=2;
  bark.onBeforeCompile=s=>{
    s.uniforms.gardenAmbient=daylight.uniforms.gardenAmbient;
    s.fragmentShader="uniform float gardenAmbient;\n"+s.fragmentShader.replace("#include <opaque_fragment>",
      "outgoingLight+=.105*diffuseColor.rgb*gardenAmbient;\n#include <opaque_fragment>");
  };
  const blossoms=new T.MeshLambertMaterial({map:flowers,vertexColors:true,side:T.DoubleSide,alphaTest:.29});
  const clock={value:0};
  blossoms.onBeforeCompile=s=>{
    // Use the same wind field in the colour and sun-depth passes.
    s.uniforms.parkWind=daylight.uniforms.parkWind;
    s.vertexShader="attribute float bend;uniform vec4 parkWind;\n"+s.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\n"+treeSway);
    s.uniforms.gardenAmbient=daylight.uniforms.gardenAmbient;
    s.fragmentShader="uniform float gardenAmbient;\n"+s.fragmentShader.replace("#include <map_fragment>",`
      vec4 flower=texture2D(map,vMapUv);
      vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
      float face=abs(dx.x*dy.y-dx.y*dy.x)/max(.000000001,dot(dx,dx)+dot(dy,dy));
      flower.rgb/=max(.04,flower.a);
      flower.a*=.22+.78*smoothstep(.018,.135,face);
      diffuseColor*=flower;
    `).replace("#include <opaque_fragment>",
      "outgoingLight += (.017+.177*gardenAmbient)*diffuseColor.rgb;\n#include <opaque_fragment>");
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
  const batch=()=>({p:[],uv:[],rgb:[],idx:[],bend:[]});
  function finish(data,mat,name){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(data.p,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(data.uv,2));
    g.setAttribute("color",new T.Float32BufferAttribute(data.rgb,3));
    if(data.bend.length)g.setAttribute("bend",new T.Float32BufferAttribute(data.bend,1));
    g.setIndex(data.idx);g.computeVertexNormals();
    if(mat===blossoms){
      g.computeBoundingSphere();g.boundingSphere.radius+=.22;
    }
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
        const b=g.p.length/3,value=(.54+.19*rand()+.11*sin(a*3))*(j?.92:.51);
        g.p.push(v.x,v.y,v.z);
        g.uv.push(i/n,length*.83);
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
      const fold=(detail()<.5?-1:1)*(.09+.17*detail());
      const skew=length*(detail()-.5)*.46;
      // Give each twig a bowed cross-section and its own terminal
      // direction. The fans share a bud but part as they extend.
      const cross=new V().crossVectors(w,axis);
      for(const y of [0,1])for(const x of [-1,0,1]){
        const pt=(y?end:p).clone().addScaledVector(w,x*length*(y?.46:.33));
        pt.addScaledVector(cross,fold*abs(x)*length*(y?1.27:.68)+skew*y);
        g.p.push(pt.x,pt.y,pt.z);
        g.uv.push((index+.5+.493*x)/3,(variant+.007+.986*y)/2);
        const br=shade*(y?1.36:.56)*(x?.83:1.1);
        g.rgb.push(br,br*(.94+.06*(x?rand():detail())),br*(.97+.08*(x?rand():detail())));
        g.bend.push(y*.74);
      }
      for(const n of [0,1,3,3,1,4,1,2,4,4,2,5])g.idx.push(start+n);
    }
  }

  // Windrows stay on the actual two paved widths. One cutout batch
  // catches the same sunlight and tree shadows as the walkway.
  const settled=batch();
  const drifts=tile(256,256,c=>{
    for(let j=0;j<59;j++){
      const a=detail()*tau,r=detail()**.77*110;
      c.save();c.translate(128+r*cos(a),128+r*sin(a));
      c.rotate(tau*detail());c.scale(.49+.79*detail(),.48+.61*detail());
      c.fillStyle="#fff";
      c.beginPath();c.moveTo(-7,0);
      c.bezierCurveTo(2,-7,10,-5,7,0);c.bezierCurveTo(8,5,4,8,-7,0);c.fill();
      c.restore();
    }
  });
  const zones=[];
  for(const [k,kind] of kinds.entries()){
    const wood=batch(),crown=batch(),roots=batch(),buds=[];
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
      const stemline=new T.CatmullRomCurve3(trunk).getPoints(9);
      branch(wood,stemline,
        [.45,.214,.176,.166,.15,.134,.119,.098,.072,.026].map(r=>r*scale),11);
      for(let i=0;i<6;i++){
        const a=heading+tau*i/6+.41*(detail()-.5);
        // Root flares sink into the turf rather than standing on six
        // exposed spokes. Keep them wholly outside the paved strip.
        branch(wood,[trunk[1],point(base,a,.21,.023),point(base,a+.25,.28+.24*detail(),-.065)],
          [.088,.048+.05*detail(),.013],5);
      }
      const limbs=(plum?5:6)+Math.floor(rand()*3);
      for(let i=0;i<limbs;i++){
        const a=heading+i*2.40+vary()*.63,r=(i<3?1.37:1.94)+.66*rand();
        const stem=i<2?6:i<5?7:9;
        const start=stemline[stem].clone().lerp(stemline[stem-1],i===limbs-1?0:.91*detail());
        const lift=(i<3?1.38:1.09)+1.57*rand()+(gold?.49:0)+(fork.y-start.y)*.88;
        const end=point(start,a,r,lift);
        const elbow=point(start,a+.87*vary(),r*(.21+.2*detail()),lift*(.34+.24*rand()));
        const bend=point(start,a+.41*(detail()-.5),r*.74,lift*(.67+.19*detail()));
        const path=new T.CatmullRomCurve3([start,elbow,bend,end]);
        const joints=path.getPoints(6);
        branch(wood,joints,[.084,.073,.059,.043,.031,.014,.004].map(r=>r*scale),6);
        const bough=[joints[2],joints[4],joints[6]];
        for(let m=0;m<6;m++){
          const start=bough[Math.floor(m/2)];
          const theta=a+(m%2?1:-1)*(.44+rand()*.93);
          const height=.14+rand()*.84+(gold?.26:0);
          const knob=point(start,theta+.17,.26+.16*detail(),height*(.39+.19*detail()));
          const tip=point(knob,theta,.29+rand()*.48,height*.36);
          const girth=(m<2?.034:m<4?.022:.009)*scale;
          branch(wood,[start,knob,tip],[girth,girth*.47,.002],4);
          if(tip.y>2.45&&abs(tip.z-kind.z)<half+1.27)buds.push(tip);
          const shade=(.61+rand()*.52)*(.57+.62*T.MathUtils.smoothstep(tip.y,1.5,4.6));
          for(let f=0;f<3;f++){
            const dir=theta+f*1.49+vary();
            const fall=!gold && m>2 && f===2 && start.y>2.95;
            const vector=new V(cos(dir),fall?-.79:rand()*1.57+.13,sin(dir));
            spray(crown,f?tip:knob,vector,scale*(.66+rand()*.56),k,shade);
          }
        }
      }
      for(let i=0;i<7;i++){
        const reach=.23+.29*detail(),angle=detail()*tau;
        const dx=x+(detail()-.5)*3.54,offset=half-.67*reach-detail()**3*(half-.67*reach);
        const dz=kind.z+side*offset;
        const first=settled.p.length/3;
        for(const a of [-1,1])for(const b of [-1,1]){
          const u=b*reach*.5,v=a*reach*.5;
          const brightness=.92+detail()*.42;
          settled.p.push(dx+u*cos(angle)-v*sin(angle),.001,dz+u*sin(angle)+v*cos(angle));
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
    finish(wood,bark,kind.name+"-branches");
    finish(crown,blossoms,kind.name+"-blossoms");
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
    zones.push({petals,center:new V(kind.first+width*.5,2,kind.z+root.position.z),range:width*.5+18});
  }

  const groundPetals=new T.MeshStandardMaterial({map:drifts,vertexColors:true,alphaTest:.31,roughness:.88});
  // Keep the colour of subpixel petals separate from their coverage to
  // avoid dark edges against a sunlit stone. The map encodes coverage.
  groundPetals.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",
      "diffuseColor.a *= texture2D(map,vMapUv).a;");
  };
  materials.push(groundPetals);
  finish(settled,groundPetals,"settled-petals");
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
