import {planterAtlas} from "./flora-atlas.js?v=clear153";
// Project the foliage into a coarse local light volume. Each blade contributes
// its area once regardless of tessellation. Propagate the ceiling aperture
// downwards, widening the penumbra with distance. Bake into vertex tint once,
// independent of the room shadow pass or the architectural AO atlas.
function canopy(p,c,blades){
  const n=24,layer=n*n,field=new Float32Array(layer*42);
  const cell=x=>Math.max(1,Math.min(n-2,Math.floor(12+x*17)));
  const level=y=>Math.max(0,Math.min(41,Math.floor(y*17)));
  for(const [first,last,nCols] of blades){
    const stride=nCols*3,mid=(nCols>>1)*3,right=stride-3;
    for(let i=first+stride;i<last;i+=stride){
      const j=i+mid;
      const dx=p[j]-p[j-stride],dy=p[j+1]-p[j-stride+1],dz=p[j+2]-p[j-stride+2];
      const area=Math.hypot(dx,dz,.41*dy)*Math.hypot(p[i+right]-p[i],p[i+right+2]-p[i+2],.42*(p[i+right+1]-p[i+1]));
      const k=cell(p[j])+n*cell(p[j+2])+layer*level(p[j+1]);
      field[k]+=area*289;
    }
  }
  for(let i=field.length-layer-1;i>=0;i--){
    if(i%layer<n || i%layer>=layer-n || i%n===0 || i%n===n-1)continue;
    const j=i+layer;
    field[i]+=.46*field[j]+.12*(field[j-1]+field[j+1]+field[j-n]+field[j+n]);
  }
  for(let i=0;i<p.length;i+=3){
    const k=cell(p[i])+n*cell(p[i+2])+layer*Math.min(41,level(p[i+1])+1);
    const dose=.57*field[k]+.1075*(field[k+1]+field[k-1]+field[k+n]+field[k-n]);
    const a=.29+.77/(1+dose);
    c[i]*=a;c[i+1]*=.04+.96*a;c[i+2]*=.12+.88*a;
  }
}

// Look for a clear direction for each ficus leaf before baking its shade.
// Rotate the whole petiole and lamina about the stem node together, without
// detaching the joint. Stations along the midrib approximate the
// taper. No per-frame collision tests or new drawing passes are necessary.
function train(p,blades,limbs){
  const near=[];
  for(const [first,last,n,base,root] of blades){
    if(!root)continue;
    const x=root.x,y=root.y,z=root.z;
    near.length=0;
    for(const b of limbs){
      if(x<b.x0||x>b.x1||y<b.y0||y>b.y1||z<b.z0||z>b.z1)continue;
      near.push(b);
    }
    if(!near.length)continue;
    const stride=n*3,steps=(last-first)/stride-1;
    let best=Infinity,turn=0;
    for(const angle of [0,.46,-.46,.96,-.96,1.57,-1.57,2.16,-2.16,2.78,-2.78]){
      const cos=Math.cos(angle),sin=Math.sin(angle);
      let cost=angle*angle*.083;
      for(let j=1;j<steps;j++){
        const i=first+j*stride,dx=p[i+3]-x,dz=p[i+5]-z;
        const cx=x+dx*cos-dz*sin,cy=p[i+4],cz=z+dx*sin+dz*cos;
        const w=.75*Math.hypot(p[i]-p[i+3],p[i+1]-p[i+4],p[i+2]-p[i+5]);
        for(const b of near){
          const px=cx-b.a.x,py=cy-b.a.y,pz=cz-b.a.z;
          const t=Math.max(0,Math.min(1,(px*b.d.x+py*b.d.y+pz*b.d.z)*b.inv));
          const xx=px-b.d.x*t,yy=py-b.d.y*t,zz=pz-b.d.z*t;
          const radius=b.r+w+.004;
          cost+=Math.max(0,1-(xx*xx+yy*yy+zz*zz)/(radius*radius));
        }
        if(cost>=best)break;
      }
      if(cost<best){best=cost;turn=angle;}
      if(best<.017)break;
    }
    if(!turn)continue;
    const cos=Math.cos(turn),sin=Math.sin(turn);
    for(let i=base;i<last;i+=3){
      const dx=p[i]-x,dz=p[i+2]-z;
      p[i]=x+dx*cos-dz*sin;p[i+2]=z+dx*sin+dz*cos;
    }
  }
}

export function planter(T,parent,x,y,z,seed=33,scale=1,tall=true){
  const group=new T.Group();group.position.set(x,y,z);group.scale.setScalar(scale);
  group.name="indoor-garden";parent.add(group);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const v=(...args)=>new T.Vector3(...args),tau=2*Math.PI;
  const polar=(a,r,h)=>v(Math.cos(a)*r,h,Math.sin(a)*r);
  const p=[],c=[],idx=[],surface=[];
  // Surface IDs stay constant on each triangle: mulch, bark, stoneware,
  // ficus and cast-iron leaf. The fractional part carries new-growth tint.
  function vert(point,col,u=0,t=0,kind=0){
    p.push(...point.toArray());c.push(...col.toArray());surface.push(u,t,kind);
  }
  function stitch(first,sides){
    for(let j=0;j<sides;j++){
      const a=first+j,b=a+sides+1;
      idx.push(a,b,a+1,b,b+1,a+1);
    }
  }
  function vessel(profile,base,kind=1){
    for(let i=0;i<profile.length;i++){
      const [r,h,k]=profile[i],start=p.length/3;
      for(let j=0;j<=52;j++){
        const a=tau*j/52;
        vert(polar(a,r,h),new T.Color(base).multiplyScalar(k*(.975+.045*random())),j/52,h,kind);
      }
      if(i)stitch(start-53,52);
    }
  }
  // The exposed clay foot and the inner wall are darker than the thrown,
  // glazed shoulder. Use the same rim radius and soil depth for both forms.
  const glaze=tall?0xb4b7a5:0x77978c;
  vessel([[.158,0,.42],[.16,.030,.61],[.177,.033,.5],[.198,.061,.91],
    [.233,.244,.94],[.230,.404,1.04],[.238,.419,.93],[.237,.433,1.26],
    [.229,.437,1.13],[.215,.431,.79],[.213,.391,.32]],glaze);
  vessel([[.215,.394,.78],[.16,.399,1],[.001,.40,.81]],0x564739,-1);
  const up=v(0,1,0);
  const coarse=typeof matchMedia==="function"&&matchMedia("(pointer:coarse)").matches;
  // Petioles and small shoots are tapered three-sided tubes. Preserve a
  // broader collar where the wood forks so that mitred ends never show.
  function stalk(a,b,r,tip,ink,kind=0,n=3){
    const along=b.clone().sub(a).normalize(),u=along.clone().cross(v(.92,0,.38)).normalize();
    const w=u.clone().cross(along),first=p.length/3;
    for(const [q,size] of [[a,r],[b,tip]]){
      for(let i=0;i<=n;i++){
        const f=tau*i/n;
        const point=q.clone().addScaledVector(u,size*Math.cos(f)).addScaledVector(w,size*Math.sin(f));
        vert(point,ink.clone().multiplyScalar((q===a?.73:1.12)*(.91+.1*Math.cos(f))),i/n,q.y,kind);
      }
    }
    stitch(first,n);
  }
  const limbs=[];
  function twig(a,b,r,tip){
    if(tall&&r>.0027&&a.y>=.39){
      const d=b.clone().sub(a);
      limbs.push({a,d,r,inv:1/d.lengthSq(),
        x0:Math.min(a.x,b.x)-.2,x1:Math.max(a.x,b.x)+.2,
        y0:Math.min(a.y,b.y)-.2,y1:Math.max(a.y,b.y)+.2,
        z0:Math.min(a.z,b.z)-.2,z1:Math.max(a.z,b.z)+.2});
    }
    const along=b.clone().sub(a).normalize(),u=along.clone().cross(v(.92,0,.38)).normalize(),w=u.clone().cross(along);
    const start=p.length/3;
    const bark=new T.Color(tip<.003?0x7a793c:0x846045);
    for(const [center,radius] of [[a,r],[b,tip]])for(let i=0;i<=6;i++){
      const angle=i*tau/6;
      vert(center.clone().addScaledVector(u,radius*Math.cos(angle)).addScaledVector(w,radius*Math.sin(angle)),
        bark.clone().multiplyScalar(.74+.47*random()),i/6,center.y);
    }
    stitch(start,6);
    if(tip<=.002)for(let i=1;i<5;i++)idx.push(start+7,start+7+i,start+8+i);
    if(r>.004){
      stalk(a.clone().addScaledVector(along,-r*.74),a.clone().addScaledVector(along,r*1.68),r*1.24,r*1.01,bark,0,6);
    }
  }
  const blades=[];
  function leaf(origin,a,length,width,lift,bend,ficus,age){
    const tilt=(random()-.5)*1.48,curl=(random()-.5)*width*2.24;
    const twist=(random()-.5)*1.62,phase=random()*tau,drop=.06+.22*random();
    const colour=new T.Color(ficus?0x205035:0x153f2d)
      .lerp(new T.Color(ficus?0x94bc53:0x80a54f),age*age*.64)
      .multiplyScalar(.73+.51*random());
    const base=p.length,node=ficus?origin:null;
    if(ficus){
      // Separate a short round petiole from the lamina. Its junction is
      // inside the midrib, not simply touching the leaf edge.
      const stem=length*(.12+.058*Math.sin(phase));
      const start=origin.clone().add(polar(a,stem,stem*lift));
      stalk(origin,start,.00148,.00093,new T.Color(0x73883c));
      origin=start;length-=stem;
      width*=.888;
    }
    const out=polar(a,length,0),axis=polar(a+Math.PI/2,1,0);
    // Use a curved cross-section for the long arching leaves. Their rolled
    // margins return under the blade and catch narrow grazing highlights.
    const segments=ficus?(coarse?7:9):(coarse?11:15);
    const broad=!ficus&&!coarse;
    const cross=broad?[-.964,-1,-.54,0,.54,1,.964]:[-1,0,1];
    const first=p.length;
    const shoot=age>.68?T.MathUtils.smoothstep(age,.68,1):0;
    for(let j=0;j<=segments;j++){
      const t=j/segments,s=Math.sin(Math.PI*Math.pow(t,ficus?.91:1.16));
      const span=width*Math.pow(Math.max(.004,s),ficus?.64:.69)*(1+.14*(.5-t))*(1-.34*shoot);
      const centre=origin.clone().addScaledVector(out,t).addScaledVector(axis,curl*t*t);
      centre.y+=length*t*(lift-t*(bend+t*drop));
      const roll=tilt+twist*t+.21*Math.sin(phase+t*6);
      const normal=out.clone().multiplyScalar((-lift+2*bend*t+3*drop*t*t)/length).add(up).normalize();
      const across=axis.clone().multiplyScalar(Math.cos(roll)).addScaledVector(normal,Math.sin(roll));
      normal.multiplyScalar(Math.cos(roll)).addScaledVector(axis,-Math.sin(roll));
      const offset=p.length/3;
      for(let k=0;k<cross.length;k++){
        const d=cross[k],margin=Math.abs(d),lip=broad&&(k===0||k===6);
        const ripple=Math.sin(phase+1.3*d+13*t);
        const side=d*span*(1+.075*d*ripple);
        const point=centre.clone().addScaledVector(across,side);
        const fold=.36*(1-2*t)+.106*ripple+.68*shoot;
        const wave=margin*margin*span*(.104*Math.sin(phase+17*t+2*d)-.124*t);
        point.addScaledVector(normal,Math.abs(side)*fold+wave-(lip?.00137:0));
        const exposure=(lip?.68:1.092-.14*margin)*(.64+.44*t);
        vert(point,colour.clone().multiplyScalar(exposure),d,t,(ficus?2:3)+.82*age);
      }
      if(j)stitch(offset-cross.length,cross.length-1);
    }
    blades.push([first,p.length,cross.length,base,node]);
  }
  for(let i=0;i<(tall?28:56);i++){
    const a=i*2.4+random()*.65,k=random(),h=.082+k*.24;
    const begin=polar(a,.09*random(),.39),end=polar(a,.025+.11*random(),.39+h);
    twig(begin,end,.004,.002);
    leaf(end,a,.158+.239*(1-k),.037+random()*.039,.705+1.85*k+.26*random(),1.05-.31*k,false,.51*k+.49*random());
  }
  if(tall)for(let i=0;i<4;i++){
    const a=i*2.4,base=polar(a,.071,.39),trunk=polar(a+.2,.126,1.14+.1*random());
    const crook=base.clone().lerp(trunk,.54).add(polar(a+1.4,.034,0));
    twig(base,crook,.018,.014);twig(crook,trunk,.014,.009);
    for(let j=0;j<6;j++){
      const b=a+j*2.4+.49*random();
      const start=crook.clone().lerp(trunk,.11+.17*j),end=trunk.clone().add(polar(b,.15+random()*.146,.119*j+.16*random()));
      const mid=start.clone().lerp(end,.56).add(polar(b+1.5,.065,.036));
      twig(start,mid,.008,.005);twig(mid,end,.005,.002);
      for(let m=0;m<3;m++){
        const angle=b+(m-1)*1.12+(random()-.5)*1.12,root=mid.clone().lerp(end,m*.49),tip=root.clone().add(polar(angle,.108,.045+random()*.103));
        twig(root,tip,.0027,.0009);
        for(let n=0;n<4;n++){
          const age=.43*n/3+.57*random();
          leaf(root.clone().lerp(tip,n*.33),angle+(.68+random()*.55)*(n%2===0?1:-1),
            .094+.064*random(),.025+random()*.013,.46+random()*.89+.23*age,.76+random()*.53,true,age);
        }
      }
    }
  }
  if(tall)train(p,blades,limbs);
  // Interleave flattened shingle and granular bark. The shoulder of
  // every chip is irregular; its skirt finishes under the soil.
  for(let i=0;i<(coarse?84:141);i++){
    const a=i*2.4,r=.194*Math.sqrt(random()),centre=polar(a,r,.401-.014*r);
    const size=.0035+.014*random(),stone=new T.Color(i%5?0x806145:0xb4aa91).multiplyScalar(.56+.92*random());
    const start=p.length/3;
    const sizeY=size*(.33+.24*random());
    vert(centre.clone().addScaledVector(up,sizeY),stone,0,0,-1);
    for(let j=0;j<5;j++){
      const edge=polar(a+j*tau/5,size*(.67+.43*random()),0);
      edge.z*=.68;
      vert(edge.clone().add(centre).addScaledVector(up,sizeY*(.32+.39*random())),
        stone.clone().multiplyScalar(.78),0,0,-1);
      vert(edge.multiplyScalar(1.1).add(centre).addScaledVector(up,-.007),stone.clone().multiplyScalar(.34),0,0,-1);
      const b=start+1+j*2,d=start+1+(j+1)%5*2;
      idx.push(start,d,b,b,d,b+1,b+1,d,d+1);
    }
  }
  // Trailing ground cover follows the edge of the pot. Younger leaflets
  // are paler, cupped and more upright, in pairs on each node.
  const mint=new T.Color(0x85a841),ivy=new T.Color(0x33602a);
  for(let i=0;i<(coarse?7:11);i++){
    const angle=i*2.4+random()*.58,a=angle+(random()-.5)*.69;
    const base=polar(angle,.105+.038*random(),.391);
    const end=polar(a,.163+.022*random(),.43+.035*random());
    const mid=base.clone().lerp(end,.49).add(polar(a+1.57,.011,.017));
    stalk(base,mid,.0015,.0011,ivy);stalk(mid,end,.0011,.00089,mint);
    for(let j=0;j<5;j++){
      const f=j<2?.8:j<4?.6:1;
      const root=j<2?base.clone().lerp(mid,f):mid.clone().lerp(end,f);
      const dir=a+(j===4?0:j%2?1.1:-1.1)+random()*.45;
      const extent=.017+.014*random(),height=extent*(.21+random()*.7);
      const ink=ivy.clone().lerp(mint,.14*j+.26*random());
      const start=p.length/3;
      for(let k=0;k<=3;k++){
        const t=k/3,point=root.clone().add(polar(dir,extent*t,height*t+extent*.18*Math.sin(Math.PI*t)));
        const half=extent*(k===0?.04:k===3?.17:.51);
        for(let d=-1;d<=1;d++){
          const q=point.clone().add(polar(dir+Math.PI/2,d*half,d*d*half*.28));
          vert(q,ink.clone().multiplyScalar((.54+.64*t)*(d?.88:1.22)),d,t,2+.12*j);
        }
        if(k)stitch(start+3*(k-1),2);
      }
    }
  }
  // The low pots by the entrance and the end window carry peace lilies.
  // Keep the other arrangements green. A spathe cups behind the spadix,
  // stalk and bract meeting at the same node, with a rolled younger bud.
  if(!tall && (z> -5||z< -38)){
    const side=z>0?-2.36:2.39;
    for(let i=0;i<3;i++){
      const young=i===2,angle=side+[-.38,1.0,.64][i]+.28*Math.sin(x*2+i);
      const front=polar(angle,1,0),across=polar(angle+Math.PI/2,1,0);
      const stemColour=new T.Color(0x74903d);
      const bract=new T.Color(young?0xc8d98a:0xfffde5);
      const size=[.179,.155,.135][i];
      const offset=polar(side+[-.64,.67,.18][i]+.095*Math.sin(7*z+i),[.243,.23,.224][i],0);
      const root=offset.clone().multiplyScalar(.27);root.y=.39;
      const base=offset.clone();base.y=[.89,.818,.759][i]+.017*Math.sin(x*11+i);
      // Clear an opening for each inflorescence. Lower the arch of a
      // neighbouring leaf as one piece, never just its nearest vertex.
      for(const [start,last] of blades){
        let push=0;
        for(let j=start;j<last;j+=3){
          const distance=Math.hypot(p[j]-base.x,p[j+2]-base.z);
          if(distance<.121)push=Math.max(push,(p[j+1]-base.y+.05)*(1-T.MathUtils.smoothstep(distance,.058,.121)));
        }
        if(push>0)for(let j=start;j<last;j+=3){
          const t=surface[j+1];
          p[j+1]-=Math.min(push,.206)*T.MathUtils.smoothstep(t,.01,.34);
        }
      }
      const mid=root.clone().lerp(base,.55).addScaledVector(front,-.023);
      stalk(root,mid,.005,.0037,stemColour,0,5);
      stalk(mid,base,.0037,.0032,stemColour,0,5);
      const n=coarse?9:14,sides=coarse?4:8;
      for(let j=0;j<=n;j++){
        const t=j/n,s=Math.sin(Math.PI*t),spread=size*(.012+.246*Math.pow(s,.74)*(1.27-.72*t));
        const centre=base.clone().addScaledVector(front,size*(.29*t-.136*s+(.19-.09*i)*t*t*t));
        centre.addScaledVector(across,size*(.097*t*t+.029*s));
        centre.y+=size*(1.37*t-.44*t*t*t);
        const index=p.length/3;
        for(let k=0;k<=sides;k++){
          const d=k*2/sides-1,roll=(young?2.75:1.36)*(1.19-.61*t)*d;
          const edge=centre.clone().addScaledVector(across,spread*Math.sin(roll));
          edge.addScaledVector(front,spread*(1-Math.cos(roll)+.19*d*t+.064*d*d*Math.sin(8*t+2*d)));
          edge.y+=spread*d*(.17+.11*Math.sin(t*6));
          const ink=stemColour.clone().lerp(bract,.26+.74*T.MathUtils.smoothstep(t,.012,.36));
          vert(edge,ink.multiplyScalar((.38+.45*t+.12*d*d)*(1+.088*d)),d,t,4);
        }
        if(j)stitch(index-sides-1,sides);
      }
      if(!young){
        const stalkTip=new T.Color(0xedd18c);
        for(let j=0;j<=9;j++){
          const t=[0,.056,.14,.26,.4,.54,.71,.85,.96,1][j];
          const r=size*(j===0?.009:j===1?.038:j===9?.003:j===8?.029:.053-.014*t);
          const centre=base.clone().addScaledVector(front,size*(.13*t+.077*t*t));
          centre.y+=size*.5*t;
          const index=p.length/3;
          for(let k=0;k<=8;k++){
            const a=tau*k/8;
            const q=centre.clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(front,r*Math.sin(a));
            q.y-=r*Math.sin(a)*.42;
            vert(q,stalkTip.clone().multiplyScalar(.46+.56*t),k/8,t,5);
          }
          if(j)stitch(index-9,8);
        }
      }
    }
  }
  // Train the ficus facing the recessed display back from the stone return.
  // Bend entire limbs continuously, including their junctions and petioles.
  if(x===indoorPlan[0][0] && z===indoorPlan[0][1]){
    for(let i=0;i<p.length;i+=3){
      // The lip reaches 238 mm, so training starts outside the ceramic.
      const reach=p[i+2]-.24;
      if(reach>0)p[i+2]=.24+.058*Math.tanh(reach/.058);
      if(surface[i+2]>=3 && p[i+2]<0){
        const seat=T.MathUtils.smoothstep(p[i],.16,.28)*T.MathUtils.smoothstep(-p[i+2],0,.10);
        p[i+1]+=seat*Math.max(0,.50-p[i+1]);
      }
    }
  }
  canopy(p,c,blades);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(p,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(c,3));
  geometry.setAttribute("surface",new T.Float32BufferAttribute(surface,3));
  geometry.setIndex(idx);geometry.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64});
  const detail=planterAtlas(T,parent,mat);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pottedFronds={value:detail};
    shader.vertexShader="attribute vec3 surface;varying vec3 finishCoord;varying vec3 localLeaf;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nfinishCoord=surface;localLeaf=position;");
    shader.fragmentShader=`
    uniform sampler2D pottedFronds;
    varying vec3 finishCoord;
    varying vec3 localLeaf;
    float potGrain(vec2 p){
      vec3 a=fract(vec3(p.xyx)*vec3(.1071,.11369,.12387));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float potNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(potGrain(i),potGrain(i+vec2(1.,0.)),f.x),
                 mix(potGrain(i+vec2(0.,1.)),potGrain(i+1.),f.x),f.y);
    }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float flower=step(3.94,finishCoord.z);
      float pollen=step(4.5,finishCoord.z);
      float blade=step(1.5,finishCoord.z)-flower;
      float broad=step(2.91,finishCoord.z)-flower;
      float ware=step(.5,finishCoord.z)-blade-flower;
      float earth=1.-step(-.5,finishCoord.z);
      float wood=1.-earth-ware-blade-flower;
      float age=max(0.,finishCoord.z-2.-broad)*blade;
      float u=abs(finishCoord.x),t=clamp(finishCoord.y,0.,1.);
      float v=finishCoord.y;
      // Look up different Cycles fronds within the same atlas. The mesh
      // carries the silhouette, not an alpha test in the shadow pass.
      float width=pow(max(.001,sin(t*3.14159)),.74);
      vec2 st=vec2(.625+.25*broad+.086*width*finishCoord.x,.017+.938*t);
      vec4 frond=texture2D(pottedFronds,st);
      vec2 seed=vec2(finishCoord.x,t);
      vec2 path=blade*(seed*vec2(29.,58.)+age*372.)
              +ware*vec2(finishCoord.x*345.,v*226.)
              +earth*localLeaf.xz*270.+wood*vec2(finishCoord.x*28.,v*53.);
      float footprint=length(fwidth(path));
      float fine=1.-smoothstep(.36,1.6,footprint);
      float fleck=mix(.5,potNoise(path+vec2(path.y,-path.x)*.57),fine);
      float mottling=mix(.5,potNoise(path*.18),1.-smoothstep(2.,7.,footprint));
      // The upper surface is the reverse face (the first index of
      // each row is the left-hand margin when viewed from the root).
      float underside=gl_FrontFacing?1.:0.;
      float edge=(1.-smoothstep(.009,.029+fwidth(u),u))*(1.-smoothstep(.052,.32,fwidth(u)));
      float phase=(v-(.121+.062*age)*u+.049*u*u+.008*mottling+step(0.,finishCoord.x)*.025)*(57.+age*21.);
      phase+=.48*sin(phase*.31+age*4.);
      float bias=cos(phase);
      float stria=sin((u-.063*t)*47.+3.*mottling)*fine;
      float branches=pow(.5+.5*cos(phase*3.27+1.7*sin(phase*.43)+6.*mottling),5.)*fine;
      float parallel=pow(.5+.5*sin(56.*u+1.9*t+.47*sin(v*7.)),6.)*fine;
      float rib=pow(max(0.,bias),14.)*(1.-smoothstep(.35,3.,fwidth(phase)));
      float margin=smoothstep(.87,1.,u);
      vec3 leaf=mix(vec3(1.),frond.rgb*1.32,frond.a*.72);
      leaf*=.94+.11*edge+.27*rib+.18*mottling+.118*(fleck-.5)-.11*u+.023*stria;
      leaf+=mix(.092*branches,.13*parallel,broad);
      // Pale vascular tissue and a thinner, amber edge. A fresh shoot
      // retains a little bronze before the mature blade darkens.
      leaf+=vec3(.58,.47,.21)*(edge*(1.-.69*t)+margin*.25+smoothstep(.91,1.,t));
      leaf*=mix(vec3(1.),vec3(1.29,1.07,.89),underside);
      float young=smoothstep(.56,.82,age);
      leaf*=mix(vec3(1.),vec3(1.36,.94,.76),young*t);
      diffuseColor.rgb*=mix(vec3(1.),leaf,blade);
      diffuseColor.rgb+=blade*vec3(.061,.068,.018)*edge*(1.-t);
      float furrow=finishCoord.x*6.283185*47.;
      float flute=cos(furrow)*(1.-smoothstep(.55,3.14,fwidth(furrow)));
      float wheel=sin(v*1040.+mottling*.81)*(1.-smoothstep(.35,3.,fwidth(v)*1040.));
      float lip=smoothstep(.41,.435,v);
      float oxide=smoothstep(.80,.96,fleck);
      float filament=sin((finishCoord.x-.18*t)*31.+.23*sin(14.*t));
      vec2 grain=vec2(16.*finishCoord.x+4.*t,t*21.);
      float grainFade=1.-smoothstep(.29,1.18,length(fwidth(grain)));
      float kernel=sin(6.283185*grain.x)*sin(6.283185*grain.y)*grainFade;
      diffuseColor.rgb*=1.+flower*mix(.056*filament+.15*edge,.155*kernel,pollen);
      // Unglazed foot with an uneven slip boundary. Pool the oxides
      // under the rolled rim, and break the glaze at its rounded crest.
      float bare=1.-smoothstep(.084,.092,v+.012*mottling+.008*fleck);
      float run=potNoise(localLeaf.xz*44.+v*3.3);
      float pool=smoothstep(.281,.411,v+.025*run)*(.47+.59*run)*(1.-lip);
      vec3 slip=mix(vec3(1.),vec3(.28,.49,.42),pool);
      slip=mix(slip,vec3(.56,.35,.232),bare);
      slip=mix(slip,vec3(.94,.83,.63),lip*.43);
      diffuseColor.rgb*=mix(vec3(1.),slip,ware);
      diffuseColor.rgb*=1.+ware*(.015*flute+.038*wheel-.43*oxide+.123*(fleck-.5)
          +.18*(mottling-.5)+.24*lip);
      diffuseColor.rgb*=1.+earth*(.91*(fleck-.5)+.51*(mottling-.5))
          +wood*(.39*(fleck-.5)+.33*(mottling-.5));
      float radius=length(localLeaf.xz);
      float bed=smoothstep(.043,.13,radius)*(1.-smoothstep(.18,.213,radius));
      diffuseColor.rgb*=1.-earth*.58*(1.-bed);
      float moss=earth*smoothstep(.44,.76,mottling)*smoothstep(.24,.53,run)*bed;
      diffuseColor.rgb+=moss*vec3(.062,.097,.02)*(.18+fleck);
      // Short vertical fissures follow the grain of the young bark.
      float barkNoise=potNoise(vec2(localLeaf.x+localLeaf.z,v*.21)*425.+mottling);
      diffuseColor.rgb*=1.+wood*.56*(barkNoise-.5);
      diffuseColor.rgb*=1.-.38*wood*(1.-smoothstep(.396,.456,v));
    `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
      roughnessFactor=.79-ware*(.46-.31*bare)-blade*(.35-.16*underside)+.13*(mottling-.5);
    `).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      // Millimetre-scale folds bend the ceiling highlight around the midrib.
      float height=blade*(.00021*edge+.00012*rib+.000041*parallel*broad+.000027*stria)*(1.-1.65*underside)
            +ware*(.000065*flute+.00009*wheel-.00015*oxide)+earth*.0014*fleck+.0005*wood*barkNoise
            +flower*mix(.000026*filament,.00036*kernel,pollen);
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
      vec3 tx=cross(sy,normal),ty=cross(normal,sx);
      float det=dot(sx,tx);
      vec3 gradient=tx*dFdx(height)+ty*dFdy(height);
      normal=normalize(normal-sign(det)*gradient/max(1e-8,abs(det)));
    `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      float wrap=smoothstep(-.9,.9,N.y);
      float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
      float wax=blade*(.23+.77*wrap);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*
        (.092+ware*.04+flower*.37+blade*mix(vec3(.50,.49,.26),vec3(.22,.28,.29),wrap));
      // A thin waxy cuticle reflects more of the bright ceiling at
      // grazing angles. Preserve the room lights and shadow masks.
      reflectedLight.indirectSpecular+=wax*vec3(.54,.62,.63)*
        (.003+.058*grazing*grazing*grazing)*(.74+.21*bias+.38*fleck);
      // Contrast between matte undersides and the broad overhead
      // reflection on a curved leaf. Keep the sheen linked to the room
      // irradiance so it cannot glow in an unlit exhibition.
      vec3 bounce=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float crown=pow(max(0.,dot(bounce,normalize(vec3(.37,.91,.19)))),6.);
      float glimmer=pow(max(0.,dot(bounce,normalize(vec3(-.24,.68,.73)))),17.);
      float shine=(.014+.086*crown+.069*glimmer)*(.57+.43*wrap);
      float lightLevel=clamp((reflectedLight.directDiffuse.g+reflectedLight.indirectDiffuse.g)*7.,0.,1.);
      reflectedLight.indirectSpecular+=vec3(.81,.93,1.)*shine*lightLevel*
        (blade*(.83-.68*underside)+ware*(.81-.66*bare));
      reflectedLight.directSpecular*=.12+.16*blade+.21*ware;
      reflectedLight.indirectSpecular*=.80;
    `);
  };
  const mesh=new T.Mesh(geometry,mat);mesh.name="ceramic-and-foliage";
  group.add(mesh);
  const shade=new T.Mesh(new T.PlaneGeometry(1.25,1.25),new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader:`varying vec2 st;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`varying vec2 st;
      #include <logdepthbuf_pars_fragment>
      void main(){
      #include <logdepthbuf_fragment>
      float r=length(st);gl_FragColor=vec4(.012,.010,.008,.57*(1.-smoothstep(.085,.24,r))+.22*(1.-smoothstep(.08,.49,r)));}`
  }));
  shade.rotation.x=-Math.PI/2;shade.position.y=.003;shade.userData.decorative=true;group.add(shade);
  return {group,mesh,materials:[mat,shade.material]};
}

export const indoorPlan=[
  [-5.15,-3.41,1,true],[5.18,-2.66,.78,false],[-5.04,5.18,.91,true],
  [4.68,-16.66,.68,false],[.03,-23.16,.93,true],
  [-8.97,-35.19,.94,true],[7.61,-42.17,.69,false],[-3.98,-42.19,.78,true],[4.38,-35.16,.72,false]
];

// Reserve real corner space. Leave narrow walls, panoramic rolls and rooms
// with custom partitions entirely under the curator's control.
export function roomPlanting(T,scene,works,size,design,obstacles,passage){
  if(design || size.theme==="panorama")return [];
  const fixtures=[];
  for(const side of [-1,1]){
    const corner=side<0?[0,1]:[2,3];
    if(works.some(a=>corner.includes(a.wall) &&
      Math.abs(a.x)+a.width/2+Math.max(.23,a.mat||0)>(a.wall%2?size.depth:size.width)-1.28))continue;
    const x=side*(size.width-.7),z=side*(size.depth-.7);
    if(passage?.side===side && Math.abs(x-passage.x)<1.73)continue;
    const pot=planter(T,scene,x,0,z,side+18,side<0?.91:.78,side<0);
    obstacles.push(pot.mesh);
    fixtures.push({kind:"植栽",x,z,w:.43,d:.43,angle:0});
  }
  return fixtures;
}
