import {planterAtlas} from "./flora-atlas.js?v=light191";
// Project the foliage into a coarse local light volume. Each blade contributes
// its area once regardless of tessellation. Propagate the ceiling aperture
// downwards, widening the penumbra with distance. Bake into vertex tint once,
// independent of the room shadow pass or the architectural AO atlas.
function canopy(p,c,blades,opening){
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
  // Two apertures. Keep broad skylight and the more directional fill from
  // the open side of the room separate. Move the light one voxel layer at
  // a time, with bilinear filtering to widen the penumbra below the crown.
  const side=field.slice();
  const dx=opening.x*.79,dz=opening.z*.79,ax=Math.abs(dx),az=Math.abs(dz);
  const x=Math.sign(dx),z=n*Math.sign(dz);
  for(let i=field.length-layer-1;i>=0;i--){
    if(i%layer<n || i%layer>=layer-n || i%n===0 || i%n===n-1)continue;
    const j=i+layer;
    field[i]+=.46*field[j]+.12*(field[j-1]+field[j+1]+field[j-n]+field[j+n]);
    side[i]+=.945*((1-az)*((1-ax)*side[j]+ax*side[j+x])+az*((1-ax)*side[j+z]+ax*side[j+x+z]));
  }
  const clearance=new Uint8Array(p.length/3);
  for(let i=0;i<p.length;i+=3){
    const k=cell(p[i])+n*cell(p[i+2])+layer*Math.min(41,level(p[i+1])+1);
    const dose=.57*field[k]+.1075*(field[k+1]+field[k-1]+field[k+n]+field[k-n]);
    const a=.24+.82/(1+1.1*dose);
    const lateral=.65*side[k]+.0875*(side[k+1]+side[k-1]+side[k+n]+side[k-n]);
    clearance[i/3]=Math.round(255/(1+2.7*lateral));
    c[i]*=a;c[i+1]*=.04+.96*a;c[i+2]*=.12+.88*a;
  }
  return clearance;
}

// Look for a clear direction for each ficus leaf before baking its shade.
// Rotate the whole petiole and lamina about the stem node together, without
// detaching the joint. Stations along the midrib approximate the
// taper. No per-frame collision tests or new drawing passes are necessary.
function train(p,blades,limbs){
  const near=[],widths=[];
  const candidates=[0,.46,-.46,.96,-.96,1.57,-1.57,2.16,-2.16,2.78,-2.78]
    .map(angle=>({angle,cos:Math.cos(angle),sin:Math.sin(angle),penalty:angle*angle*.083}));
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
    // Blade width is invariant under rotation. Candidates are ordered by
    // increasing penalty, so a clear orientation rules out larger turns.
    for(let j=1;j<steps;j++){
      const i=first+j*stride;
      widths[j]=.75*Math.hypot(p[i]-p[i+3],p[i+1]-p[i+4],p[i+2]-p[i+5]);
    }
    for(const {angle,cos,sin,penalty} of candidates){
      if(penalty>=best)break;
      let cost=penalty;
      for(let j=1;j<steps;j++){
        const i=first+j*stride,dx=p[i+3]-x,dz=p[i+5]-z;
        const cx=x+dx*cos-dz*sin,cy=p[i+4],cz=z+dx*sin+dz*cos;
        const w=widths[j];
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
  // Vertices are copied immediately. Reuse scratch vectors and apply
  // exposure while writing instead of allocating copies for every sample.
  const sample=v();
  function vert(point,col,u=0,t=0,kind=0,gain=1){
    p.push(point.x,point.y,point.z);
    c.push(col.r*gain,col.g*gain,col.b*gain);
    surface.push(u,t,kind);
  }
  function stitch(first,sides){
    for(let j=0;j<sides;j++){
      const a=first+j,b=a+sides+1;
      idx.push(a,b,a+1,b,b+1,a+1);
    }
  }
  // Keep the planting seed independent of the number of wheel stations.
  // A continuous slip and a softly rolled lip share normals across the seam.
  const wheel=seed*.137,glaze=tall?0xc4bfae:0x83a497;
  function vessel(profile,base,kind=1){
    const color=new T.Color(base);
    for(let i=0;i<profile.length;i++){
      const [r,h,k]=profile[i],start=p.length/3;
      for(let j=0;j<=52;j++){
        const a=tau*j/52;
        const drift=Math.sin(wheel+a*3+h*6)+.4*Math.sin(a*7-h*4+wheel);
        const rolled=kind===1?.00066*drift:0;
        vert(polar(a,r+rolled,h+.00054*drift*T.MathUtils.smoothstep(h,.41,.436)),
          color,j/52,h,kind,k*(1+.015*drift));
      }
      if(i)stitch(start-53,52);
    }
  }
  vessel([[.153,0,.30],[.158,.003,.48],[.159,.019,.69],[.161,.023,.58],
    [.169,.026,.49],[.182,.034,.72],[.198,.056,.86],
    ...(tall?[[.211,.098,.94],[.224,.167,1],[.232,.246,1],[.233,.312,1.03],[.229,.368,1.03]]:
      [[.217,.091,.94],[.231,.16,1],[.236,.226,1],[.231,.301,1.03],[.22,.364,1.03]]),
    [tall?.227:.219,.396,.93],[.228,.408,.79],[.236,.414,1.04],
    [.238,.423,1.19],[.236,.431,1.28],[.229,.437,1.11],[.22,.436,.96],[.214,.43,.70],
    [.212,.411,.49],[.213,.391,.28]],glaze);
  vessel([[.215,.394,.78],[.16,.399,1],[.001,.40,.81]],0x564739,-1);
  const glazedEnd=p.length/3;
  // Keep the established growth pattern. The earlier vessel advanced
  // the generator once for every vertex on its 14 original stations.
  for(let j=0;j<14*53;j++)random();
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
        const point=sample.copy(q).addScaledVector(u,size*Math.cos(f)).addScaledVector(w,size*Math.sin(f));
        vert(point,ink,i/n,q.y,kind,(q===a?.73:1.12)*(.91+.1*Math.cos(f)));
      }
    }
    stitch(first,n);
  }
  const limbs=[];
  // Wood hardens gradually from young tips to older limbs. Use the
  // radius at the junction so two adjoining segments match in colour.
  const green=new T.Color(0x718439),wood=new T.Color(0x897460);
  const bark=radius=>green.clone().lerp(wood,tall?T.MathUtils.smoothstep(radius,.001,.006):0);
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
    const collar=bark(r);
    for(const [center,radius,ink] of [[a,r,collar],[b,tip,bark(tip)]]){
      for(let i=0;i<=6;i++){
        const angle=i*tau/6;
        vert(sample.copy(center).addScaledVector(u,radius*Math.cos(angle)).addScaledVector(w,radius*Math.sin(angle)),
          ink,i/6,center.y,0,.74+.47*random());
      }
    }
    stitch(start,6);
    if(tip<=.002)for(let i=1;i<5;i++)idx.push(start+7,start+7+i,start+8+i);
    if(r>.004){
      stalk(a.clone().addScaledVector(along,-r*.74),a.clone().addScaledVector(along,r*1.68),r*1.24,r*1.01,collar,0,6);
    }
  }
  const blades=[],centre=v(),normal=v(),across=v();
  function leaf(origin,a,length,width,lift,bend,ficus,age){
    const tilt=(random()-.5)*(ficus?1.52:.93),curl=(random()-.5)*width*(ficus?2.24:1.14);
    const twist=(random()-.5)*(ficus?1.62:.737),phase=random()*tau;
    const drop=ficus?.06+.22*random():.104+.081*random();
    const colour=new T.Color(ficus?0x365935:0x284d2e)
      .lerp(new T.Color(ficus?0x92af61:0x78a34c),age*age*.64)
      .multiplyScalar(.73+.51*random());
    const base=p.length,node=ficus?origin:null;
    if(ficus){
      // Separate a short round petiole from the lamina. Its junction is
      // inside the midrib, not simply touching the leaf edge.
      const stem=length*(.12+.058*Math.sin(phase));
      const start=origin.clone().add(polar(a,stem,stem*lift));
      stalk(origin,start,.00148,.00093,new T.Color(0x73883c));
      origin=start;length-=stem;
      width*=.965+.16*Math.sin(phase+.84*age);
    }
    const out=polar(a,length,0),axis=polar(a+Math.PI/2,1,0);
    // Use a curved cross-section for the long arching leaves. Their rolled
    // margins return under the blade and catch narrow grazing highlights.
    const segments=ficus?(coarse?7:9):(coarse?10:tall?13:17);
    const broad=!ficus&&!coarse;
    const cross=broad?[-.964,-1,-.54,0,.54,1,.964]:ficus?[-1,0,1]:[-1,-.46,0,.46,1];
    const first=p.length;
    const shoot=age>.68?T.MathUtils.smoothstep(age,.68,1):0;
    for(let j=0;j<=segments;j++){
      const t=j/segments,s=Math.sin(Math.PI*Math.pow(t,ficus?.90+.13*Math.sin(phase):1.12));
      // A pinched drip tip and an unsymmetrical shoulder distinguish
      // the young folded leaves from the older drooping ones.
      const tip=T.MathUtils.smoothstep(t,ficus?.69:.79,.99);
      const span=width*Math.pow(Math.max(.003,s),ficus?.56:.68)*(1+.14*(.5-t))*(1-.34*shoot)
        *(1-tip*(ficus?.68:.41))*(1+.045*Math.sin(phase+7*t));
      centre.copy(origin).addScaledVector(out,t).addScaledVector(axis,curl*t*t);
      centre.y+=length*t*(lift-t*(bend+t*drop));
      const roll=tilt+twist*t+.125*Math.sin(phase+t*6)+.19*tip*Math.sin(phase);
      normal.copy(out).multiplyScalar((-lift+2*bend*t+3*drop*t*t)/length).add(up).normalize();
      const cos=Math.cos(roll),sin=Math.sin(roll);
      across.copy(axis).multiplyScalar(cos).addScaledVector(normal,sin);
      normal.multiplyScalar(cos).addScaledVector(axis,-sin);
      const offset=p.length/3;
      for(let k=0;k<cross.length;k++){
        const d=cross[k],margin=Math.abs(d),lip=broad&&(k===0||k===6);
        const ripple=Math.sin(phase+1.3*d+13*t);
        const side=d*span*(1+.075*d*ripple+(ficus?.095*d*Math.sin(phase+4*t):0));
        const point=sample.copy(centre).addScaledVector(across,side);
        // The blade rounds out as it unfolds. Keep the rolled edges
        // close to the midrib near the tip, even on a downward arc.
        // The channel around the midrib opens into a convex shoulder.
        // Only the edges ripple, with less tension in mature leaves.
        const fold=.25*(1-1.37*t)+.042*ripple+.61*shoot;
        const wave=margin*margin*span*((ficus?.079:.102)*Math.sin(phase+17*t+2*d)-.08*t
          -.22+.077*Math.sin(phase+5*d))+.13*span*tip*margin*shoot;
        point.addScaledVector(normal,Math.abs(side)*fold+wave-(lip?.00137:0));
        const exposure=(lip?.68:1.092-.14*margin)*(.64+.44*t);
        vert(point,colour,d,t,(ficus?2:3)+.82*age,exposure);
      }
      if(j)stitch(offset-cross.length,cross.length-1);
    }
    blades.push([first,p.length,cross.length,base,node]);
  }
  // Older blades hang below the new whorl. Advance by the golden
  // angle from the outside in, allowing each new stem to occupy a
  // gap instead of driving its blade through a similar-height sibling.
  const count=tall?28:56;
  const flowers=!tall && (z> -5||z< -38),side=z>0?-2.36:2.39;
  // Index the opening between leaf ranks toward the flower spray.
  const firstAzimuth=wheel+(flowers?.74:0);
  for(let i=0;i<count;i++){
    const a=firstAzimuth+i*2.39996323+(random()-.5)*.079,k=(i+.74*random())/count;
    // Let a whole sector bow under the flower stems. Lowering only
    // the nearest blade made it cut across all the ranks below it.
    const shelter=flowers?T.MathUtils.smoothstep(Math.cos(a-side),-.14,.95):0;
    const h=.094+k*(.219-.045*shelter);
    const begin=polar(a,.032+.082*(1-k)+.019*random(),.39);
    const end=polar(a,.036+.102*(1-k)+.017*random(),.39+h);
    twig(begin,end,.004,.002);
    const mature=1-.46*k*k;
    leaf(end,a,.158+.224*(1-k),(.037+random()*.021)*mature,
      .794+(1.85-.59*shelter)*k+.068*random(),1.0-.29*k,false,.51*k+.49*random());
  }
  if(tall)for(let i=0;i<4;i++){
    // Stagger the leaders around the pot. Recessive stems vary
    // in height and sweep, keeping a lower tier above the pot rim.
    const a=i*2.4+wheel*.37,dominance=.5+.5*Math.cos(a+wheel*.19);
    const base=polar(a,.071,.39),trunk=polar(a+.28*Math.sin(a+wheel),.096+.048*(1-dominance),
      1.031+.211*dominance+.079*random());
    const crook=base.clone().lerp(trunk,.47+.09*Math.sin(wheel+i)).add(polar(a+1.4,.045,0));
    twig(base,crook,.018,.014);twig(crook,trunk,.014,.009);
    for(let j=0;j<6;j++){
      const b=a+j*2.4+.67*random();
      // Older, low branches carry the weight of their leaves farther
      // out from the trunk. Young tips grow back toward the ceiling.
      const low=(1-j/5)**2,load=low*(.146+.064*Math.sin(b*3+wheel));
      const start=crook.clone().lerp(trunk,.11+.17*j);
      const spread=(.145+random()*.148)*(1.05-.33*dominance*(j/5)**2);
      const end=trunk.clone().add(polar(b,spread,(.096+.028*dominance)*j+.138*random()-load));
      const mid=start.clone().lerp(end,.56).add(polar(b+1.5,.047+.026*Math.cos(b+wheel),.036+.18*load));
      twig(start,mid,.008,.005);twig(mid,end,.005,.002);
      for(let m=0;m<3;m++){
        const angle=b+(m-1)*1.12+(random()-.5)*1.12,root=mid.clone().lerp(end,m*.49);
        const tip=root.clone().add(polar(angle,.093+.021*Math.sin(b*2+m),.045+random()*.103-.34*load*m));
        twig(root,tip,.0027,.0009);
        for(let n=0;n<4;n++){
          const age=.48*n/3+.39*random()+.13*j/5;
          leaf(root.clone().lerp(tip,n*.33),angle+(.68+random()*.55)*(n%2===0?1:-1),
            .087+.068*random(),.025+random()*.014,.12+random()*.79+.46*age,.44+random()*.54+.14*low,true,age);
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
    vert(sample.copy(centre).addScaledVector(up,sizeY),stone,0,0,-1);
    for(let j=0;j<5;j++){
      const edge=polar(a+j*tau/5,size*(.67+.43*random()),0);
      edge.z*=.68;
      vert(sample.copy(edge).add(centre).addScaledVector(up,sizeY*(.32+.39*random())),stone,0,0,-1,.78);
      vert(edge.multiplyScalar(1.1).add(centre).addScaledVector(up,-.007),stone,0,0,-1,.34);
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
          vert(q,ink,d,t,2+.12*j,(.54+.64*t)*(d?.88:1.22));
        }
        if(k)stitch(start+3*(k-1),2);
      }
    }
  }
  // The low pots by the entrance and the end window carry peace lilies.
  // Keep the other arrangements green. A spathe cups behind the spadix,
  // stalk and bract meeting at the same node, with a rolled younger bud.
  if(flowers){
    for(let i=0;i<3;i++){
      const young=i===2,angle=side+[-.38,1.0,.64][i]+.28*Math.sin(x*2+i);
      const front=polar(angle,1,0),across=polar(angle+Math.PI/2,1,0);
      const stemColour=new T.Color(0x74903d);
      const bract=new T.Color(young?0xc8d98a:0xfffde5);
      const size=[.179,.155,.135][i];
      const offset=polar(side+[-.64,.67,.18][i]+.095*Math.sin(7*z+i),[.243,.23,.224][i],0);
      const root=offset.clone().multiplyScalar(.27);root.y=.39;
      const base=offset.clone();base.y=[.904,.865,.821][i]+.017*Math.sin(x*11+i);
      const mid=root.clone().lerp(base,.55).addScaledVector(front,-.023);
      stalk(root,mid,.005,.0037,stemColour,0,5);
      stalk(mid,base,.0037,.0032,stemColour,0,5);
      const n=coarse?9:14,sides=coarse?4:8;
      for(let j=0;j<=n;j++){
        const t=j/n,s=Math.sin(Math.PI*t),spread=size*(.003+.251*Math.pow(s,.77)*(1.28-.74*t));
        const centre=base.clone().addScaledVector(front,size*(.235*t-.136*s+(young?.042:.21-.09*i)*t*t*t));
        centre.addScaledVector(across,size*(.097*t*t+.029*s));
        centre.y+=size*((young?1.21:1.39)*t-(young?.18:.40)*t*t*t);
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
        // Neck the spadix in to meet the stem inside the cupped base.
        // Its lower florets must clear the reverse face of the spathe.
        const profile=[[0,.005],[.056,.018],[.14,.038],[.26],[.4],[.54],[.71],[.85],[.96,.029],[1,.003]];
        for(const [t,radius=.053-.014*t] of profile){
          const r=size*radius;
          const centre=base.clone().addScaledVector(front,size*(.13*t+.037*t*t+.043*Math.min(1,t/.13)));
          centre.y+=size*.5*t;
          const index=p.length/3;
          for(let k=0;k<=8;k++){
            const a=tau*k/8;
            const q=centre.clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(front,r*Math.sin(a));
            q.y-=r*Math.sin(a)*.42;
            vert(q,stalkTip,k/8,t,5,.46+.56*t);
          }
          if(t>0)stitch(index-9,8);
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
      if(surface[i+2]>=3 && p[i+2]<.10){
        const seat=T.MathUtils.smoothstep(p[i],.12,.26)*T.MathUtils.smoothstep(-p[i+2],-.1,.09);
        p[i+1]+=seat*Math.max(0,.54-p[i+1]);
      }
    }
  }
  // Aim the diffuse side aperture inwards in each room. The upper
  // landing and the connecting passage have their own local centres.
  const centreZ=parent.name==="lobby-interior"?(z< -29?-38:z< -12?-18:0):0;
  const opening=v(-x,0,centreZ-z).normalize();
  const clearance=canopy(p,c,blades,opening);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(p,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(c,3));
  geometry.setAttribute("surface",new T.Float32BufferAttribute(surface,3));
  geometry.setAttribute("aperture",new T.Uint8BufferAttribute(clearance,1,true));
  geometry.setIndex(idx);geometry.computeVertexNormals();
  const normals=geometry.attributes.normal;
  for(let i=0;i<glazedEnd;i+=53){
    const seam=v().fromBufferAttribute(normals,i).add(v().fromBufferAttribute(normals,i+52)).normalize();
    for(const j of [i,i+52])normals.setXYZ(j,seam.x,seam.y,seam.z);
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64});
  const detail=planterAtlas(T,parent,mat);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pottedFronds={value:detail};
    shader.uniforms.openSide={value:opening};
    shader.vertexShader="attribute vec3 surface;attribute float aperture;varying float clearLight;varying vec3 finishCoord;varying vec3 localLeaf;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nfinishCoord=surface;localLeaf=position;clearLight=aperture;");
    shader.fragmentShader=`
    uniform sampler2D pottedFronds;
    uniform vec3 openSide;
    varying float clearLight;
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
      // Follow the tapered lamina, not its rectangular parameterisation.
      // Arched secondary veins reach toward the tip and turn along the
      // margin. The left and right ranks branch at slightly different nodes.
      float edge=(1.-smoothstep(.007,.029+fwidth(u),u))*(1.-smoothstep(.052,.32,fwidth(u)));
      float reach=u*(.57+.43*width)*(1.-.31*t);
      float phase=(v-(.115+.047*age+.07*broad)*reach-.069*reach*reach
        +.021*smoothstep(-.16,.16,finishCoord.x))*(50.+age*18.+broad*33.);
      phase+=.91*sin(phase*.31+age*4.)+.32*sin(phase*.173+age*12.);
      float bias=cos(phase);
      float stria=sin((u-.063*t)*47.+3.*mottling)*fine;
      float branches=pow(.5+.5*cos(phase*3.27+1.7*sin(phase*.43)+6.*mottling),5.)*fine;
      float parallel=pow(.5+.5*sin(56.*u+1.9*t+.47*sin(v*7.)),6.)*fine;
      float rib=pow(max(0.,bias),21.)*(1.-smoothstep(.35,3.,fwidth(phase)))
        *smoothstep(.011,.098,u)*(1.-smoothstep(.75,.99,u));
      float margin=smoothstep(.87,1.,u);
      vec3 leaf=mix(vec3(1.),frond.rgb*1.32,frond.a*(.34-.125*broad));
      leaf*=.94+.11*edge+.094*rib+.33*(mottling-.4)+.133*(fleck-.5)-.11*u+.021*stria;
      leaf+=mix(.061*branches,.053*parallel,broad)+vec3(.23,.19,.058)*rib*(1.-.7*t);
      // Pale vascular tissue and a thinner, amber edge. A fresh shoot
      // retains a little bronze before the mature blade darkens.
      leaf+=vec3(.58,.47,.21)*(edge*(1.-.69*t)+margin*.25+smoothstep(.91,1.,t));
      leaf*=mix(vec3(1.),vec3(1.36,1.18,1.07),underside);
      float young=smoothstep(.56,.82,age);
      leaf*=mix(vec3(1.),vec3(1.25,.99,.79),young*t);
      diffuseColor.rgb*=mix(vec3(1.),leaf,blade);
      diffuseColor.rgb+=blade*vec3(.055,.059,.012)*edge*(1.-t);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.096,1.01,.86),blade);
      float furrow=finishCoord.x*6.283185*47.;
      float flute=cos(furrow)*(1.-smoothstep(.55,3.14,fwidth(furrow)));
      float wheel=sin(v*1040.+mottling*.81)*(1.-smoothstep(.35,3.,fwidth(v)*1040.));
      float lip=smoothstep(.41,.435,v);
      float shoulder=1.-smoothstep(.001,.009,abs(v-.412));
      float bevel=1.-smoothstep(.001,.006+fwidth(v),abs(v-.432-.00091*fleck));
      // Iron inclusions in the fired body break the glaze irregularly.
      // Sample in physical dimensions. Filter dots before they become a
      // fraction of a pixel, especially on the far side of the lip.
      vec2 clay=vec2(finishCoord.x*278.,v*201.);
      vec2 cell=floor(clay),q=fract(clay)-.5;
      float scatter=potGrain(cell);
      q+=.55*vec2(potGrain(cell+97.)-.5,potGrain(cell+28.)-.5);
      float speck=length(q)/(.055+.12*scatter);
      float oxide=(1.-smoothstep(.27,1.1,speck))*smoothstep(.69,.94,scatter)
        *(1.-smoothstep(.14,.75,length(fwidth(clay))));
      float vein=(finishCoord.x-.16*t)*27.+.31*sin(11.*t+finishCoord.x);
      float filament=sin(vein)*(1.-smoothstep(.6,3.1,fwidth(vein)));
      vec2 grain=vec2(16.*finishCoord.x+4.*t,t*21.);
      float grainFade=1.-smoothstep(.29,1.18,length(fwidth(grain)));
      float kernel=sin(6.283185*grain.x)*sin(6.283185*grain.y)*grainFade;
      float lobe=kernel*kernel;
      diffuseColor.rgb*=1.+pollen*(.31*lobe-.15*grainFade);
      diffuseColor.rgb*=1.+flower*mix(.055*filament+.15*edge+.075*(mottling-.5),.155*kernel,pollen);
      // Unglazed foot with an uneven slip boundary. Pool the oxides
      // under the rolled rim, and break the glaze at its rounded crest.
      float bare=1.-smoothstep(.068,.074,v+.012*mottling+.007*fleck);
      float run=potNoise(localLeaf.xz*36.+v*2.4);
      float streak=potNoise(localLeaf.xz*98.+v*4.+run*.5);
      // Wide overlapping washes. Glaze runs farther down at the
      // heavier deposits; the body between them stays satin.
      float wash=potNoise(localLeaf.xz*9.+v*.92+run*.12);
      float pool=smoothstep(.226,.452,v+.105*wash+.023*run+.012*streak)
        *(.22+.44*wash+.21*run+.19*streak)*(1.-lip);
      vec3 slip=mix(vec3(1.),vec3(.21,.51,.43),pool);
      slip*=.92+.14*wash+.08*run;
      slip=mix(slip,vec3(.61,.37,.212),bare);
      slip*=mix(vec3(1.),vec3(.34,.49,.51),.61*shoulder);
      slip=mix(slip,vec3(.97,.86,.69),lip*.54+.36*bevel);
      diffuseColor.rgb*=mix(vec3(1.),slip,ware);
      diffuseColor.rgb*=1.+ware*(.021*flute+.021*wheel-.63*oxide+.126*(fleck-.5)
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
      roughnessFactor=.79-ware*(.45+.131*pool-.38*bare-.13*oxide)
        -blade*(.383-.17*underside-.049*margin)+.12*(mottling-.5);
    `).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      // Millimetre-scale folds bend the ceiling highlight around the midrib.
      float pleat=(.000091*broad+.000089)*(1.-smoothstep(.14,1.8,fwidth(phase)))
           *smoothstep(.01,.14,u)*(1.-.66*margin)*(1.-1.65*underside);
      float height=blade*(.00021*edge+.000043*rib+.000032*parallel*broad+.000018*stria+.00014*mottling)*(1.-1.65*underside)
            +ware*(.000029*flute+.000019*wheel-.000084*oxide+.000059*streak)+earth*.0014*fleck+.0005*wood*barkNoise
            +flower*mix(.000067*filament+.00031*edge,.00059*kernel+.00051*lobe,pollen);
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
      vec3 tx=cross(sy,normal),ty=cross(normal,sx);
      float det=dot(sx,tx);
      // Differentiate the broad folds analytically so a narrow highlight
      // sweeps continuously across a vein even at oblique angles.
      float slope=blade*pleat*sin(phase);
      vec3 gradient=tx*(dFdx(height)-slope*dFdx(phase))+ty*(dFdy(height)-slope*dFdy(phase));
      normal=normalize(normal-sign(det)*gradient/max(1e-8,abs(det)));
    `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      float wrap=smoothstep(-.9,.9,N.y);
      float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
      // Soft room light arriving from the open side is filtered through
      // the overhanging leaves. Their waxy cuticles reflect the luminous
      // opening and its divider, while thin tissue transmits some light.
      vec3 lightDir=normalize(openSide+vec3(0.,1.23,0.));
      float sideLight=dot(lightDir,N);
      float incoming=.42+.58*clearLight;
      vec3 lit=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
      float level=clamp(dot(lit,vec3(.4,.58,.02))/max(.002,dot(diffuseColor.rgb,vec3(.4,.58,.02))),0.,1.3);
      vec3 back=vec3(1.38,1.28,.44)*max(0.,-sideLight)*clearLight*(1.-.71*edge-.54*rib);
      float transmission=.23+.81*underside+.23*margin;
      reflectedLight.directDiffuse*=incoming;
      reflectedLight.indirectDiffuse*=.79+.21*clearLight;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(
        min(1.,2.1*level)*(vec3(.092)+ware*.04+flower*(.12+clearLight*.19)
        +blade*mix(vec3(.23,.29,.16),vec3(.16,.21,.23),wrap))
        +level*(blade*(transmission*back+.16*clearLight)+flower*.37*back+ware*.17*clearLight*max(sideLight,0.)));
      vec3 bounce=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float crown=pow(max(0.,dot(bounce,lightDir)),7.);
      vec2 reflection=vec2(dot(bounce,vec3(openSide.z,0.,-openSide.x)),bounce.y);
      float pane=(1.-smoothstep(.22,.54,abs(reflection.x)))*smoothstep(-.02,.25,reflection.y)
           *(1.-smoothstep(.69,.91,reflection.y))*smoothstep(.15,.51,dot(bounce,openSide));
      pane*=.68+.32*smoothstep(.0,.08,abs(reflection.x-.084));
      float strip=pow(max(0.,bounce.y),25.);
      float vertical=1.-smoothstep(.13,.39,abs(reflection.x-.14));
      vertical*=.87-.49*(1.-smoothstep(.009,.064,abs(reflection.x-.07)));
      vertical*=smoothstep(.31,.8,dot(bounce,openSide))*smoothstep(-.74,-.1,reflection.y);
      float fresnel=pow(grazing,4.);
      float dew=blade*(1.-.75*underside)*(.53+.47*wrap)*(.59+.33*mottling+.08*bias);
      float sheen=ware*(1.-.88*bare)*(1.-.56*oxide)*(.75+.72*pool);
      // Keep the reflected jambs of the glazed opening linked to view
      // direction on the pot. Filter their edges as they recede.
      float jamb=abs(fract((reflection.x+.08)*5.)-.5);
      float jambWidth=min(.49,.046+fwidth(reflection.x)*4.);
      float windows=smoothstep(.012,jambWidth,jamb)*smoothstep(.77,.92,dot(bounce,openSide))
        *smoothstep(-.22,-.084,reflection.y)*(1.-smoothstep(.036,.13,reflection.y));
      reflectedLight.indirectSpecular+=vec3(.86,.94,1.)*level*incoming*(
        dew*(.009+.055*crown+.104*pane+.071*strip+fresnel*.087)
        +sheen*(.008+.081*crown+.181*pane+.197*strip+.135*vertical+fresnel*.067+.082*bevel+.178*windows)
        +flower*.025*crown);
      reflectedLight.directSpecular*=(.12+.21*blade+.32*ware)*incoming;
      reflectedLight.indirectSpecular*=.83;
    `);
  };
  const mesh=new T.Mesh(geometry,mat);mesh.name="ceramic-and-foliage";
  group.add(mesh);
  const shade=new T.Mesh(new T.PlaneGeometry(1.25,1.25),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{openSide:{value:opening}},vertexShader:`varying vec2 st;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`uniform vec3 openSide;varying vec2 st;
      #include <logdepthbuf_pars_fragment>
      void main(){
      #include <logdepthbuf_fragment>
      vec2 floorPoint=vec2(st.x,-st.y)*1.25;
      float radius=length(floorPoint);
      float contact=1.-smoothstep(.149,.174,radius);
      float body=1.-smoothstep(.137,.315,length(floorPoint+openSide.xz*.033));
      float foliage=1.-smoothstep(.128,.54,length(floorPoint+openSide.xz*.081));
      gl_FragColor=vec4(.012,.010,.008,.46*contact+.26*body+.17*foliage);}`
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
