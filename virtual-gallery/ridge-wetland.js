import {ridge,herd,backwater,riverBank} from "./ridge-habitat.js?v=light138";

const {abs,sin,cos,PI,max,min,hypot,floor}=Math;
const tau=2*PI,clamp=v=>max(0,min(1,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};

// Finely divided pinnae, overlapping sedge fans and dry seed heads. The
// horizontal axis follows each individual rachis from the root to the tip.
function foliage(T,rand){
  const image=document.createElement("canvas");
  image.width=1024;image.height=512;
  const c=image.getContext("2d");
  function leaf(x,y,dx,dy,w,value){
    c.fillStyle="rgb("+value+","+value+","+value+")";
    const n=w/max(1,hypot(dx,dy));
    c.beginPath();c.moveTo(x,y);
    c.bezierCurveTo(x+.14*dx-dy*n,y+.14*dy+dx*n,x+.66*dx-dy*n*.5,y+.62*dy+dx*n*.4,x+dx,y+dy);
    c.bezierCurveTo(x+.45*dx+.6*dy*n,y+.55*dy-.61*dx*n,x+.17*dx+.36*dy*n,y+.17*dy-.38*dx*n,x,y);
    c.fill();
  }
  for(let row=0;row<2;row++)for(let slot=0;slot<4;slot++){
    c.save();c.translate(256*slot,256*row);c.beginPath();c.rect(2,2,252,252);c.clip();
    if(row===0){
      // The lowest third of each pinna sits in shade under adjacent
      // leaflets. Taper the pairs at both ends and leave some gaps in
      // the mature fronds. Curved rachises are built by the mesh.
      const count=[18,27,13,9][slot];
      for(let i=0;i<count;i++)for(const hand of [-1,1]){
        const t=(i+.19*(hand+1)+.28*rand())/count,x=17+t*216;
        const span=sin(PI*(.042+.94*t))**.64*(.87+.21*rand());
        const dx=min(250-x,span*(16+rand()*24)+9);
        const dy=hand*span*(86+24*rand())*(rand()<.063?.64:1);
        const width=(slot===3?281:166)/count*(.76+.45*rand());
        const value=126+floor(rand()*100)+hand*15;
        leaf(x,128,dx,dy,width,value);
        leaf(x,128,dx*.88,dy*.88,width*.19,228);
        leaf(x,128,dx*.4,dy*.37,width*.38,114);
      }
      c.fillStyle="#bbaf7b";c.beginPath();c.moveTo(2,123);c.lineTo(252,128);c.lineTo(2,133);c.fill();
      leaf(215,128,36,0,6,226);
    }else{
      for(let j=0;j<[60,35,32,27][slot];j++){
        const y=rand()*2-1,h=104+rand()*131-42*abs(y),x=y*(81+rand()*49);
        const width=[3.3,4,5,7.5][slot];
        const value=112+floor(rand()*137),start=128+(22+19*rand())*y;
        leaf(0,start,h,x-38*y,width*(.61+.74*rand()),value);
        if(slot>1)leaf(0,start,h*.97,(x-38*y)*.95,width*.23,211);
      }
      if(slot===1)for(let i=0;i<13;i++){
        const y=(rand()*2-1)*81,h=177+rand()*67;
        leaf(0,128+y*.32,h,y*.68,2,174);
        leaf(h-49,128+y*.84,49,y*.16,6,254);
      }
    }
    c.restore();
  }
  const atlas=new T.CanvasTexture(image);
  atlas.premultiplyAlpha=true;
  return atlas;
}

// Raster the paths, plant shadows and damp river margins into one reusable
// terrain mask. The animals and their worn routes share a spline in metres.
export function ridgeWetland(T,garden,daylight,lightField,materials,textures,surface,tracks,giants){
  const compact=globalThis.matchMedia?.("(pointer:coarse)").matches;
  let state=76213;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const field=new T.Group();
  field.name="oxbow-meadow";
  field.userData.decorative=true;
  garden.add(field);
  const W=512,H=288,rate=W/96,mask=new Uint8Array(W*H*4);
  function stamp(x,z,r,ch,power){
    const u=(x+48)*rate,v=(z+114)*rate,radius=r*rate;
    for(let j=max(0,floor(v-radius));j<=min(H-1,v+radius);j++){
      const dz=(j+.5-v)/radius;
      for(let i=max(0,floor(u-radius));i<=min(W-1,u+radius);i++){
        const dx=(i+.5-u)/radius,idx=4*(j*W+i)+ch,d=1-dx*dx-dz*dz;
        if(d>0)mask[idx]=max(mask[idx],power*d*d);
      }
    }
  }
  const at=(x,z,ch)=>mask[(floor((z+114)*rate)*W+floor((x+48)*rate))*4+ch]/255;
  for(const site of [ridge,...herd]){
    const spline=new T.CatmullRomCurve3(site.trail.map(([x,z])=>new T.Vector3(x,0,z)),true);
    const samples=spline.getSpacedPoints(Math.ceil(spline.getLength()*3));
    const span=.46+site.length*.063;
    for(const p of samples)stamp(p.x,p.z,span*(.89+rand()*.27),0,170+85*rand());
  }
  const nearest=z=>backwater[z< -93?0:1];
  for(let j=0;j<H;j++){
    const z=(j+.5)/rate-114;
    for(let i=0;i<W;i++){
      const x=(i+.5)/rate-48,idx=4*(j*W+i);
      const wet=riverBank(nearest(z),x,z);
      mask[idx+2]=255*clamp(.77-.19*wet);
      const field=sin(.47*x+.23*z+sin(z*.58))+cos(.67*z-.17*x+.43*sin(.88*x));
      const broken=sin(x*1.26-z*1.1)+sin(z*1.35+x*.59)+sin(z*3.91+x*2.94)*.62;
      mask[idx+3]=255*clamp(.44+.22*field+.12*broken+.18*(rand()-.5));
    }
  }
  const terrain=new T.DataTexture(mask,W,H,T.RGBAFormat);
  terrain.minFilter=T.LinearMipmapLinearFilter;terrain.magFilter=T.LinearFilter;
  terrain.generateMipmaps=true;terrain.needsUpdate=true;
  textures.push(terrain);
  // Four feet per animal, ordered hind/fore on each side. A broad
  // exclusion per trunk keeps distant pixels and fronds out of the loop.
  const giantFeet=giants.flatMap(a=>a.pads);
  const giantBodies=giants.map(a=>a.contact);
  const printScale=giants.map(a=>a.scale);
  function bindTracks(s){
    s.uniforms.tracks={value:tracks};
    s.uniforms.sauropodFeet={value:giantFeet};
    s.uniforms.sauropodBodies={value:giantBodies};
    s.uniforms.padScale={value:printScale};
  }
  const footprint=`
    const int giants=${giants.length};
    uniform vec4 sauropodFeet[8*giants],sauropodBodies[giants];
    uniform float padScale[giants];
    vec2 wristSize(int j){
      return j%4==0?vec2(.61,.52):vec2(.519,.46);
    }
    uniform vec4 tracks[4];
    vec2 padFrame(vec2 delta,vec2 axis){
      return vec2(dot(delta,axis),dot(delta,vec2(-axis.y,axis.x)));
    }
  `;
  function shade(shader){
    bindTracks(shader);
    shader.uniforms.oxbow={value:terrain};
    shader.fragmentShader=footprint+"uniform sampler2D oxbow;\n"+shader.fragmentShader.replace(
      "#include <color_fragment>",`#include <color_fragment>
      if(bed.y< -60. && bed.y> -114. && abs(bed.x)<48.){
        vec2 meadowUV=(bed+vec2(48.,114.))/vec2(96.,54.);
        vec4 fieldD=texture2D(oxbow,meadowUV);
        float groundD=clamp(.46*variation.x+.24*variation.y+.49*(grain-1.),-.95,.95);
        float growthD=smoothstep(.03,.97,fieldD.a+.41*groundD);
        float wearD=smoothstep(.09,.91,fieldD.r+.42*groundD-.19*growthD);
        float bankD=smoothstep(.34,.86,fieldD.b+.14*groundD);
        float mossD=smoothstep(.36,.69,fieldD.b+.14*(grain-1.))*(1.-bankD);
        vec3 grassD=mix(vec3(.065,.077,.028),vec3(.031,.063,.026),growthD);
        grassD=mix(grassD,vec3(.051,.078,.022),mossD);
        vec3 loamD=mix(vec3(.053,.034,.023),vec3(.094,.071,.045),clamp(.51+groundD,0.,1.));
        float fringeD=smoothstep(.53,.99,wearD+.24*groundD-.23*growthD);
        vec3 soilD=mix(grassD,loamD,.29*wearD+.49*fringeD);
        soilD=mix(soilD,vec3(.057,.092,.028),.46*growthD*(1.-wearD));
        vec3 gravelD=mix(vec3(.109,.084,.053),vec3(.037,.034,.021),smoothstep(.62,.81,fieldD.b));
        soilD=mix(soilD,gravelD,.91*bankD);
        float debrisD=texture2D(woodland,turn*bed*.18+variation*.047).g-.216;
        float mottlingD=dot(texture2D(map,bed*.79).rgb,weights)-.1;
        soilD*=clamp(.55+.43*grain+.63*(macro-.2)+2.05*fibre+1.22*debrisD+1.96*mottlingD,.38,1.69);
        soilD*=1.-.71*fieldD.g;
        // Soft occlusion underneath the ball and the two splayed outer
        // digits. Widen the penumbra as the claws come off the ground.
        for(int i=0;i<4;i+=2){
          vec4 foot=tracks[i];
          vec2 p=padFrame(bed-foot.xz,tracks[i+1].xy);
          float air=smoothstep(.005,.187,foot.w);
          p.y=abs(p.y);
          vec2 pad=(p-vec2(.027,0.))*vec2(1.56,2.09);
          vec2 claw=vec2((p.x-.21)*2.81,(p.y-.271-.33*p.x)*5.4);
          float dist=min(dot(pad,pad),dot(claw,claw));
          soilD*=mix(.23+.72*air,1.,smoothstep(.012,1.+air,dist));
        }
        // Darken the outer edge of the compressed pad. A raised foot
        // casts a broader, much fainter patch, leaving the soil visible.
        for(int k=0;k<giants;k++){
          vec2 delta=(bed-sauropodBodies[k].xy)/padScale[k];
          if(dot(delta,delta)>30.)continue;
          for(int j=0;j<8;j+=2){
            int i=8*k+j;
            vec4 foot=sauropodFeet[i];
            vec2 d=padFrame(bed-foot.xz,sauropodFeet[i+1].xy)/padScale[k];
            float air=smoothstep(.0,.25,foot.w/padScale[k]);
            float r=length(d/wristSize(j));
            float contact=1.-smoothstep(.81,1.17+.81*air,r);
            float soft=1.-smoothstep(.98,1.84+.31*air,r);
            soilD*=(1.-contact*(.73-.64*air))*(1.-soft*(.33-.2*air));
          }
        }
        // The scrub at the forest edge casts a cool, uneven penumbra.
        float edgeD=smoothstep(0.,6.4,max(abs(bed.x)-35.,-bed.y-104.)+variation.y*2.);
        soilD*=mix(vec3(1.),vec3(.39,.53,.55),edgeD);
        float falloffD=smoothstep(0.,.125,min(min(meadowUV.x,1.-meadowUV.x),min(meadowUV.y,1.-meadowUV.y)));
        diffuseColor.rgb=mix(diffuseColor.rgb,soilD,falloffD*(1.-.82*gardenWeather.z));
      }
    `);
  }

  const group=()=>({p:[],n:[],uv:[],c:[],idx:[]});
  const herbs=group(),rock=group(),water=group();
  function vertex(g,x,y,z,nx,ny,nz,u,v,tint,light){
    const i=g.p.length/3;
    g.p.push(x,y,z);g.n.push(nx,ny,nz);g.uv.push(u,v);
    g.c.push(tint.r*light,tint.g*light,tint.b*light);return i;
  }
  const colour=hex=>new T.Color(hex);
  // A second stream keeps bark, light and foliage variation independent
  // of the seeded paths and exposed stone along the banks.
  let leafSeed=90872;
  const vary=()=>{leafSeed=(Math.imul(leafSeed,1664525)+1013904223)>>>0;return leafSeed/4294967296;};
  const fronds=[0x64864a,0x537c49,0x7d9647,0x4e6c39,0x768f40,0x486a46,0x68894a].map(colour);
  const grasses=[0x85904c,0x77834a,0x5f793c,0x6e8446,0x989654,0x627342,0x476536].map(colour);
  const pick=arr=>arr[floor(rand()*arr.length)];
  const litter=colour(0x845632),wetGreen=colour(0x435b36),flush=colour(0x97a652);
  function fan(x,y,z,r,h,phase,slot,paint,fern,crown=false,arching=1){
    const dx=cos(phase),dz=sin(phase),tilt=.67*rand()-.335,steps=fern?4:1;
    const width=r*(fern?.15+.136*rand():1.04);
    const arch=fern?(.17+rand()*.24)*r*arching:0;
    const hook=fern?r*(vary()-.5)*.36:0;
    const twist=fern?vary()*.94-.47:0;
    const illumination=fern?.96+vary()*.41:1.17+vary()*.46;
    for(let j=0;j<=steps;j++){
      const u=j/steps,reach=fern?r*(u+.077*sin(PI*u)):r*.46*u*rand();
      const X=x+dx*reach,Z=z+dz*reach,Y=y+h*u+4*arch*u*(1-u);
      const roll=tilt+twist*(2*u-1);
      const slope=fern?h/r+4*arch/r*(1-2*u):-.52;
      for(let k=-1;k<=1;k+=crown?1:2){
        const side=k*width,offset=side+hook*u*u;
        const dome=crown?(1-k*k)*width*.32*sin(PI*u):0;
        const lit=illumination*((fern?.34:.56)+1.04*u)*(.91+.19*rand())*(crown?.86+.36*(1-k*k):1);
        const bank=crown?k*.49-roll:.19*k-roll;
        const edge=vertex(herbs,X-dz*offset,Y+roll*side+dome,Z+dx*offset,
          -slope*dx-bank*dz,.86,-slope*dz+bank*dx,
          (slot+.01+.98*u)*.25,(fern?.75:.25)+.244*k,paint,lit);
        if(k>-1&&j>0){
          const n=edge-(crown?3:2);
          herbs.idx.push(n-1,n,edge-1,edge-1,n,edge);
        }
      }
    }
  }
  function sedge(x,z,size,lush=false){
    const y=surface(x,z)-.05;
    const phi=rand()*tau,slot=lush?2+(rand()<.4):rand()<.32?1:0;
    const pigment=pick(grasses);
    const wet=at(x,z,2),patch=at(x,z,3);
    const paint=pigment.clone().lerp(wetGreen,.42*wet+.17*patch);
    const span=size*(.97+.63*patch);
    for(let i=0;i<2;i++){
      fan(x,y,z,span*(.76+.48*rand()),size*(.65+.67*rand()),phi+1.53*i,slot,paint,false);
    }
    stamp(x,z,span*1.14,1,77);
  }
  function fern(x,z,r,trunk=0,axis=0){
    const h=surface(x,z)+trunk-.04;
    const count=floor((trunk?13:6)+rand()*(trunk?7:4)),phi=rand()*tau;
    const slot=trunk?(rand()>.51?1:0):floor(rand()*4),pigment=pick(fronds);
    const age=vary(),sweep=.48*age+.48+vary()*.52;
    const X=x+trunk*.116*cos(axis),Z=z+trunk*.116*sin(axis);
    const size=r*(.76+.48*vary());
    const shade=.14+.48*at(x,z,2);
    for(let i=0;i<count;i++){
      const k=(i+vary()*.45)/count,a=phi+2.4*i+(vary()-.5)*.61;
      const light=cos(a-phi)*.22,old=trunk&&k<.16+.13*age;
      const reach=old?.32+.61*vary():1.16-.42*k*k+light;
      const len=size*reach*(.76+.36*rand());
      const dy=size*((trunk?-.67:-.09)+1.11*k+.34*rand()-.16*age);
      const paint=pigment.clone().lerp(wetGreen,shade).lerp(flush,.55*k*k);
      if(old)paint.lerp(litter,.42+.54*vary());
      fan(X,h,Z,len,dy,a,slot,paint,true,trunk>1.13,old?.38:sweep);
    }
    stamp(x,z,size*1.39,1,trunk?153:121);
    if(trunk)stamp(X-.29*trunk,Z-.33*trunk,size*1.57,1,162);
  }

  // Clustered, split stone ledges. Vary the bedding angle and expose
  // flatter weathered crowns under the cycad canopy.
  const rocks=[0x695e4e,0x51544e,0x494b45,0x837968,0x625f4e].map(colour);
  const bark=colour(0x493b2c),moss=colour(0x61683d);
  function slab(x,z,r,h,angle,tree=false){
    const count=tree?7:r>.47?10:6,axis=cos(angle),tangent=sin(angle);
    const y=surface(x,z),breadth=tree?1:.41+.43*rand(),paint=tree?bark:pick(rocks);
    const seed=tau*rand(),slope=h*(rand()-.5)*.39;
    const rings=tree?[[-.19,1.86],[.08,1.07],[.54,.81],[.89,.73],[.97,1.14],[1.01,.22]]:[[-.42,.84],[.18,1],[.75,.75],[1,.32],[1.05,0]];
    for(let j=0;j<rings.length;j++)for(let i=0;i<count;i++){
      const t=tau*i/count,a=cos(t),b=sin(t);
      const radius=r*rings[j][1]*(.92+.13*sin(3*t+.76*j)+.14*cos(5*t+seed));
      const u=radius*a,v=radius*b*breadth;
      const f=rings[j][0],lean=tree?h*.116*f*(1.8-.8*f):0;
      const X=x+(u+lean)*axis-v*tangent,Z=z+v*axis+(u+lean)*tangent;
      const Y=y+h*rings[j][0]+(tree?0:slope*a*(1-.29*j)+h*.07*sin(seed+4*t));
      const cover=tree?paint:paint.clone().lerp(moss,(j>=2?.22:.05)*rand());
      const k=vertex(rock,X,Y,Z,0,1,0,X+Y*.49,Z+Y*.59,cover,
        (tree?.38+.48*sin(PI*f):.36+.212*j)*(.66+rand()*.51));
      if(j){
        const e=i+1===count?k+1-count:k+1;
        rock.idx.push(k-count,k,e-count,e-count,k,e);
      }
    }
    stamp(x,z,r*1.63,1,213);
  }

  // The open banks keep the herd and their stopping points visible.
  // Draw narrow growth near the tracks, taller clumps where soil is moist.
  const cover=compact?3450:8210;
  for(let j=0;j<cover;j++){
    const x=rand()*81-40.5,z=-64-rand()*45;
    const channel=nearest(z),wet=riverBank(channel,x,z);
    const vigour=at(x,z,3),track=at(x,z,0);
    if(wet<-.22||track>.61||rand()>.63+.72*vigour)continue;
    const size=(.215+.43*rand())*(.71+vigour*.66)*(1-.63*track);
    sedge(x,z,size*(wet<.99?1.35:1),wet<1.3);
  }
  for(let j=0;j<(compact?190:390);j++){
    const x=rand()*80-40,z=-65-rand()*44;
    const wet=riverBank(nearest(z),x,z),vigour=at(x,z,3);
    if(wet<.3||at(x,z,0)>.15||vigour<.34)continue;
    const size=(.45+rand()*.87)*(.61+.68*vigour);
    fern(x,z,size);
    if(!compact)for(let k=0;k<5;k++){
      const a=rand()*tau,r=(.49+rand())*size;
      sedge(x+cos(a)*r,z+sin(a)*r,r*.44);
    }
  }
  for(const channel of backwater){
    const {west,east,level,centre,width}=channel;
    for(let i=0;i<=(east-west)*2;i++){
      const x=west+.5*i;
      for(const side of [-1,1]){
        const z=centre(x)+side*(width(x)+1.03);
        const k=vertex(water,x,level,z,0,1,0,x,z,colour(0xffffff),1);
        if(side===1&&i)water.idx.push(k-3,k-2,k-1,k-1,k-2,k);
      }
    }
    for(let j=0;j<(east-west)*(compact?3:7);j++){
      const x=west+rand()*(east-west),z=centre(x)+(rand()<.5?-1:1)*(width(x)+rand()*.71);
      if(at(x,z,0)>.4)continue;
      if(rand()<.36){
        const r=.081+.41*rand()**2;
        slab(x,z,r,r*(.45+.39*rand()),-.44+rand()*.63);
      }else sedge(x,z,.26+.61*rand(),true);
    }
  }
  const trees=[[-33,-100],[-27,-103],[-17,-102],[-13,-96],[-3,-106],[6,-108],
    [14,-99],[21,-104],[27,-108],[36,-94],[32,-83],[14,-89],[-15,-90],
    [-35,-86],[-31,-81],[-21,-80],[-9,-83],[10,-80],[19,-82],[36,-74]];
  for(const [cx,cz] of trees){
    const r=1+rand()*1.52,theta=rand()*tau;
    for(let j=0;j<(compact?7:14);j++){
      const a=theta+rand()*tau,l=r*rand()*1.38;
      const x=cx+l*cos(a),z=cz+l*sin(a),wet=riverBank(nearest(z),x,z);
      if(wet<.12||at(x,z,0)>.12)continue;
      if(j<3&&wet>.31){
        // Leave an opening along the main southern sightline at both
        // ends of the lower pool, directly beneath the animal camera.
        const scale=cz< -96?1:cz> -84&&abs(cx)>14?.17:.47;
        const height=(1.36+rand()*3.24)*scale*(j===0?1.19:.75);
        slab(x,z,.088+.12*rand(),height,a,true);
        fern(x,z,(scale<.23?.47:.91)+height*.32,height,a);
      }else if(rand()<.54){
        const width=r*rand()*.65+.27;
        slab(x,z,width,width*(.37+.52*rand()),theta+rand()*.41);
      }else fern(x,z,.91+rand()*.62);
    }
  }

  // Exposed strata follow the contour of the lower terrace. Parallel
  // ledges and broken pieces at their feet support small sheltered ferns.
  state=57291;
  for(let j=0;j<25;j++){
    const x=-31+rand()*62,z=-77.7+.86*sin(x*.43)+.59*rand();
    const heading=.31*sin(x*.48),span=.48+1.29*rand();
    if(at(x,z,0)>.084)continue;
    for(let i=0;i<(compact?5:9);i++){
      const dx=span*(rand()*2-1),X=x+dx,Z=z+dx*heading+.68*rand();
      const r=span*(.28+.54*rand())*(1-.32*abs(dx)/span);
      if(at(X,Z,0)>.22)continue;
      if(i<2)slab(X,Z,r*1.33,.71*r,heading);
      else if(i===3)fern(X,Z,r*.86);
      else sedge(X,Z,r*.84,true);
    }
  }
  // Small hummocks and dry rushes fill the pockets between the tracks.
  for(let j=0;j<(compact?89:177);j++){
    const x=rand()*76-38,z=-65-rand()*40;
    if(at(x,z,0)>.26||riverBank(nearest(z),x,z)<.14)continue;
    const size=.24+.43*rand();
    for(let k=0;k<(compact?6:12);k++){
      const a=rand()*tau,r=rand()*1.31,X=x+cos(a)*r,Z=z+.69*sin(a)*r;
      sedge(X,Z,size*(1.22-.47*r),k<2);
    }
  }
  // The disturbed upper bank gives way to sheltered colonies of
  // shade-loving ferns before it meets the continuous canopy.
  for(let j=0;j<(compact?44:79);j++){
    const x=84*rand()-42,z=-107.4-4.8*rand()+1.37*cos(x*.64);
    if(riverBank(backwater[0],x,z)<.08)continue;
    const r=(1.03+rand())*(.85+.29*sin(x*.58));
    fern(x,z,r);
    for(let i=0;i<3;i++)sedge(x+(rand()-.5)*r*2,z+r*rand(),r*.56,true);
  }
  const atlas=foliage(T,rand);
  textures.push(atlas);
  function finish(g,label,mat){
    const geom=new T.BufferGeometry();
    for(const [key,source,k] of [["position",g.p,3],["normal",g.n,3],["uv",g.uv,2],["color",g.c,3]]){
      geom.setAttribute(key,new T.Float32BufferAttribute(source,k));
    }
    geom.setIndex(g.idx);
    if(g===rock)geom.computeVertexNormals();
    const mesh=new T.Mesh(geom,mat);
    mesh.name=label;mesh.userData.decorative=true;
    mesh.raycast=()=>{};
    field.add(mesh);
    materials.push(mat);
    lightField?.receive(mat,g===herbs);
    return mesh;
  }
  const mat=new T.MeshStandardMaterial({map:atlas,roughness:.91,side:T.DoubleSide,vertexColors:true,alphaTest:.29});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    bindTracks(s);
    s.vertexShader=footprint+"uniform vec4 parkWind;\n"+s.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      float wave=sin(dot(position.xz,parkWind.xy)*1.27-parkWind.w*2.61);
      float stem=fract(4.*uv.x);
      transformed.xz+=parkWind.xy*parkWind.z*stem*stem*(wave*.073+.021);
      // Bow the rushes against the footprint plane. Only low foliage
      // moves. Large fronds and the tree canopy retain their own wind.
      if(position.x< -13.){
        for(int i=0;i<4;i+=2){
          vec4 foot=tracks[i],axis=tracks[i+1];
          vec2 d=padFrame(transformed.xz-foot.xz,axis.xy);
          float floorY=foot.y+dot(d,axis.zw);
          float h=max(0.,transformed.y-floorY);
          vec2 q=vec2(d.x-.063,d.y*1.14);
          float pressure=(1.-smoothstep(.311,1.083,dot(q,q)))
            *(1.-smoothstep(.91,1.63,h))*(1.-smoothstep(.026,.34,foot.w));
          transformed.y-=pressure*(h+.018);
          transformed.xz+=pressure*stem*d.y*vec2(-axis.y,axis.x)*.31;
        }
      }
      for(int k=0;k<giants;k++){
        vec2 delta=(position.xz-sauropodBodies[k].xy)/padScale[k];
        if(dot(delta,delta)>30.)continue;
        for(int j=0;j<8;j+=2){
          int i=8*k+j;
          vec4 foot=sauropodFeet[i],axis=sauropodFeet[i+1];
          vec2 d=padFrame(transformed.xz-foot.xz,axis.xy);
          float h=max(0.,transformed.y-foot.y-dot(d,axis.zw));
          vec2 local=d/(padScale[k]*wristSize(j));
          // Low blades tuck beneath the pad. Taller stems bend aside
          // before contact and follow the ankle back up on release.
          float press=(1.-smoothstep(.90,1.86,length(local)))
            *(1.-smoothstep(.68,1.45,h))*(1.-smoothstep(.008,.24,foot.w/padScale[k]));
          transformed.y-=press*(h+.016);
          transformed.xz+=press*stem*(transformed.xz-foot.xz)*.44;
        }
      }
    `);
    s.fragmentShader="uniform float gardenAmbient,gardenNight;\n"+s.fragmentShader
      .replace("#include <map_fragment>",`#include <map_fragment>
          diffuseColor.rgb/=max(.45,sampledDiffuseColor.a);`)
      .replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
          normal*=faceDirection;
        `)
      .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
          reflectedLight.directSpecular*=.16;
          reflectedLight.indirectSpecular*=.12;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.16*gardenAmbient+vec3(.08,.15,.24)*gardenNight);
        `);
  };
  finish(herbs,"ridge-cycads-ferns-and-rushes",mat);
  const stone=new T.MeshStandardMaterial({roughness:.96,vertexColors:true,side:T.DoubleSide});
  // Use the same fine vegetation mask at two different scales for
  // broken mineral flecks. No extra sampler image or material download.
  stone.onBeforeCompile=s=>{
    s.uniforms.oxbow={value:terrain};
    s.vertexShader="varying vec3 cliffP;\n"+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      cliffP=position;`);
    s.fragmentShader="uniform sampler2D oxbow;varying vec3 cliffP;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec3 pD=cliffP;
      vec2 facetD=vec2(pD.x+.53*pD.z,pD.y+.48*pD.z);
      vec2 rockUV=fract(facetD*vec2(.083,.123));
      float seamD=texture2D(oxbow,rockUV).a-.5;
      float gritD=texture2D(oxbow,fract(facetD*vec2(.44,.61)+seamD*.012)).a-.5;
      diffuseColor.rgb*=.81+.38*seamD+.36*gritD;
      if(vColor.r>1.93*vColor.b && vColor.g<.74*vColor.r){
        float scarD=sin(45.*pD.y+1.67*sin(26.*pD.z+18.*pD.x)+2.*gritD);
        diffuseColor.rgb*=.79+.55*smoothstep(.2,.87,scarD)+.32*gritD;
      }`);
  };
  const cliffs=finish(rock,"ridge-basalt-and-tree-ferns",stone);
  lightField?.castMoving(cliffs,true);
  const stream=new T.MeshStandardMaterial({color:0x182822,roughness:.35,side:T.DoubleSide});
  stream.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.uniforms.oxbow={value:terrain};
    s.vertexShader="varying vec3 oxPosition;\n"+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      oxPosition=position;`);
    s.fragmentShader=`
      varying vec3 oxPosition;
      uniform sampler2D oxbow;
      uniform vec3 gardenSky,gardenRay,gardenSun;
      uniform vec4 parkWind;
      uniform float gardenSunPower,gardenAmbient,gardenNight;
    `+s.fragmentShader.replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      vec2 atD=oxPosition.xz;
      float tD=parkWind.w;
      float ripD=sin(9.2*atD.x+3.2*atD.y-tD*1.62+1.3*sin(atD.y*4.1+.48*tD)+sin(5.*atD.x));
      float swellD=cos(15.*atD.y-5.8*atD.x-tD*1.91+ripD);
      vec3 oxNormal=normalize(vec3(.037*ripD+.024*swellD,1.,.037*swellD+.017*sin(atD.x*22.+tD*1.7)));
      normal=mat3(viewMatrix)*oxNormal;
    `).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      vec3 Vd=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 Rd=reflect(-Vd,oxNormal);
      vec2 oxUV=(atD+vec2(48.,114.))/vec2(96.,54.);
      float shoreD=texture2D(oxbow,oxUV).b;
      float treeD=texture2D(oxbow,oxUV+Rd.xz*.065).a;
      float openD=smoothstep(.26,.91,Rd.y+.43*(treeD-.51));
      vec3 canopyD=vec3(.022,.038,.031)*gardenAmbient*(.7+.74*treeD);
      vec3 skyD=mix(canopyD,gardenSky*.54,openD);
      float incidenceD=1.-abs(dot(Vd,oxNormal));
      float glintD=pow(max(.0,dot(Rd,gardenRay)),220.)*gardenSunPower;
      reflectedLight.indirectSpecular+=mix(.24,.8,incidenceD)*skyD+glintD*gardenSun;
      reflectedLight.indirectDiffuse+=vec3(.008,.016,.013)*gardenAmbient*
        (.53+.81*smoothstep(.79,1.,shoreD))+vec3(.002,.005,.009)*gardenNight;
    `);
  };
  finish(water,"ridge-backwaters",stream);
  return {shade};
}
