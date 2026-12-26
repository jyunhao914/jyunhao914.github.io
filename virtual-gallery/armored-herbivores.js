// Three quadrupeds sharing a section loft and an articulated stance.
// Axes in metres: +X points towards the beak, +Y up, +Z animal's right.
export function armoredHerbivore(T,materials,kind){
  const tri=kind==="triceratops",steg=kind==="stegosaurus",club=kind==="ankylosaurus";
  if(!tri&&!steg&&!club)throw new Error("Unknown herbivore "+kind);
  const {sin,cos,PI,min,max,abs,hypot}=Math,tau=PI*2;
  const clamp=t=>max(0,min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t));
  const C=n=>new T.Color(n),V=(...v)=>new T.Vector3(...v);
  const phone=globalThis.matchMedia?.("(pointer:coarse)").matches;
  const root=new T.Group(),head=new T.Group(),jaw=new T.Group();
  root.name=kind;root.userData.decorative=true;
  root.add(head);head.add(jaw);
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
  materials.push(skin);

  let seed=743722645;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const hide=C(tri?0x646358:steg?0x60614a:0x594d40);
  const shade=C(tri?0x303d3a:steg?0x313b37:0x353632),sand=C(tri?0xa68e71:steg?0xb49c79:0xa08a70);
  function pigment(x,y,z,u,v,t){
    const cloud=sin(4.1*x+3*y+sin(y*6))+cos(6*y+2.2*z+.6*sin(14*x))+sin(6*z-4*x);
    const rib=cos(8*x-1.5*y+1.33*sin(3.6*y+2.3*z)+.38*cloud);
    const freckle=cos(14*y+5*x)*sin(14*z-11*x);
    const bars=ease((rib+.15*cloud)*1.5)*ease(.8+u);
    return hide.clone().lerp(shade,clamp(.73*bars+.46*ease(.65+.32*cloud)+.32*ease(u*4-2.7)))
      .lerp(sand,.64*ease(-u*1.5-.22)+.41*ease(1.8*(cloud-1.36)))
      .multiplyScalar((.69+.36*ease(u+.95))*(1+.11*freckle+.05*cos(29*t+y*1.5)));
  }

  // A broken dorsal stripe fades below the ribs. Keep the belly's
  // countershade off the legs, horns and the backs of the plates.
  function flank(x,y,z,u,v,t){
    const wash=sin(x*3.33+y*2.1+v)+.53*cos(13*u+x*3.9)+.29*sin(18*x+17*z);
    const washLine=u+.17*wash;
    const drop=ease((.25-washLine)*2.56);
    const border=ease(1.15-abs(washLine-.28)*6.7);
    const rosette=hypot(sin(x*5.71+.79*cos(8*z)),cos(11*u+2.27*x));
    const scales=ease(1-abs(rosette-.62)*3.67)*drop;
    const base=pigment(x,y,z,u,v,t);
    return base.lerp(shade,.39*ease(.56+washLine))
      .lerp(sand,(steg?.36:.17)*border+.14*scales+.23*ease(-1.9*u-.64))
      .multiplyScalar(.96+.1*wash);
  }
  function muzzleSkin(x,y,z,u,v,t){
    const socket=tri?.781:steg?.353:.562,eye=tri?.123:steg?.054:.096;
    const orbit=ease(1.14-((x-socket)/(tri?.32:.19))**2-((y-eye)/(tri?.198:.123))**2);
    const scales=sin(15*x+11*z+1.22*sin(21*y))+cos(13*y+z*7.2);
    const temple=ease(1.31-abs(y-eye+.25*(x-socket)+.023*scales)*(tri?6:10));
    const nostril=tri?1.574:steg?.791:.974;
    const snout=1-ease(abs(x-nostril)*(tri?4:7));
    return pigment(x,y,z,u,v,t).lerp(shade,.48*orbit+.24*temple+.16*snout)
      .lerp(sand,.27*ease(u*3.7-1.4)*(.5+.24*scales))
      .multiplyScalar(1-.33*orbit-.15*temple+.075*scales);
  }
  function keratin(x,y,z,u,v,t){
    const striae=sin(11*v+19*u+.82*sin(6*t+13*x));
    return C(0x362f27).lerp(C(0x67523e),ease(.2+.76*u+.32*t))
      .multiplyScalar(.78+.13*striae+.13*sin(15*t+5.31*v));
  }

  // The axis may point in any direction. Normals stay consistent with
  // the chosen cross-section, even on recurved horns and swept plates.
  function batch(){
    const positions=[],colors=[],uv=[],index=[],seams=[];
    function vertex(x,y,z,c,u,v){
      const n=positions.length/3;
      positions.push(x,y,z);colors.push(c.r,c.g,c.b);uv.push(u,v);
      return n;
    }
    function loft(rows,paint,segments=20,sides=14,wrap=2,axis="free",texture=2.4,tilt=0){
      const n=rows.length-1;
      if(phone){segments=max(n,Math.round(segments*.75));sides=max(6,Math.round(sides*.75));}
      function profile(t){
        const i=min(n-1,Math.floor(t)),s=t-i;
        return rows[i].map((b,k)=>{
          const a=rows[max(0,i-1)][k],c=rows[i+1][k],d=rows[min(i+2,n)][k];
          return b+s*.5*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
        });
      }
      let arc=0,prev;
      const ref=axis==="lateral"?V(0,1,0):V(0,0,1);
      for(let j=0;j<=segments;j++){
        const t=j/segments,q=profile(t*n),o=V(...q);
        if(prev)arc+=o.distanceTo(prev);
        prev=o;
        const dir=axis==="x"||axis==="keel"?V(1,0,0):axis==="down"?V(0,-1,0):
          V(...profile(min(n,t*n+.01))).sub(V(...profile(max(0,t*n-.01)))).normalize();
        const first=ref.clone().cross(dir).normalize(),second=dir.clone().cross(first);
        // Keep the broad foot of each osteoderm flush to the curved
        // ribs. The centre is a low, swept keel, not a round bead.
        if(axis==="keel"){first.set(0,cos(tilt),sin(tilt));second.set(0,-sin(tilt),cos(tilt));}
        for(let i=0;i<=sides;i++){
          const a=i*tau/sides,u=cos(a),v=sin(a);
          // Flatter overlap below a central bony keel. The raised
          // laminae on the stegosaur instead run from root to apex.
          const keel=axis==="keel",plate=axis==="plate";
          const ridge=keel?(u>0?.43*Math.sqrt(u)+.57*u**10:.61*u):u;
          const rib=plate?sin(u*17+.6*sin(5*t)+o.x*.62):0;
          const p=o.clone().addScaledVector(first,ridge*q[3]).addScaledVector(second,v*q[4]*(1+.21*rib));
          if(keel){
            // Asymmetric, weathered rim. The concave lower edge
            // disappears under the neighbouring scales on the shoulder.
            const crease=sin(t*18+o.x*13+o.z*2.63+v*6);
            p.x+=q[4]*(.43*v*v+.095*crease-.058*sin(v*7+t*18));
            p.addScaledVector(first,-q[4]*v*v*.123+q[3]*.11*crease);
          }
          if(plate){
            p.y+=.023*q[3]*(sin(17*t+4*v)+sin(23*u+o.x*7));
            p.x+=.093*q[3]*sin(12*t+o.x*2.16);
          }
          const c=typeof paint==="function"?paint(p.x,p.y,p.z,u,v,t):C(paint);
          const k=vertex(p.x,p.y,p.z,c,wrap*i/sides,arc*texture);
          if(i===0)seams.push([k,k+sides]);
          if(i>0&&j>0)index.push(k-sides-2,k-sides-1,k-1,k-sides-1,k,k-1);
        }
      }
    }
    function oval(x,y,z,w,h,d,c,sides=10){
      const rows=[];
      for(let k=0;k<=6;k++)rows.push([x-w*cos(k*PI/6),y,z,h*sin(k*PI/6),d*sin(k*PI/6)]);
      loft(rows,c,7,sides,1,"x");
    }
    function mesh(label,parent){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      g.setIndex(index);g.computeVertexNormals();
      const normal=g.attributes.normal,a=V(),b=V();
      for(const [i,j] of seams){
        a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,j)).normalize();
        normal.setXYZ(i,a.x,a.y,a.z);normal.setXYZ(j,a.x,a.y,a.z);
      }
      const m=new T.Mesh(g,skin);
      m.name=kind+"-"+label;m.userData.decorative=true;m.raycast=()=>{};
      parent.add(m);return m;
    }
    return {loft,mesh,oval,get count(){return positions.length/3;}};
  }

  const body=batch(),limbs=batch(),face=batch(),chin=batch();
  // [station, elevation, half height, half breadth]. The spined back is
  // highest over the pelvis, the plated ankylosaur broad and low.
  const trunk=tri?[
    [-4.2,1.49,0,0],[-3.76,1.47,.085,.066],[-3.13,1.47,.187,.18],
    [-2.33,1.59,.34,.289],[-1.84,1.68,.547,.546],[-1.31,1.77,.843,.736],
    [-.77,1.79,.963,.863],[.12,1.738,1.022,1.006],[.83,1.763,.941,.882],
    [1.43,1.742,.8,.694],[1.93,1.731,.613,.551],[2.21,1.687,.421,.409],[2.52,1.661,0,0]
  ]:steg?[
    [-5,1.41,0,0],[-4.79,1.39,.093,.105],[-4.3,1.42,.153,.174],[-3.66,1.5,.209,.24],
    [-2.88,1.73,.362,.348],[-2.15,1.934,.558,.521],[-1.43,2.021,.79,.689],
    [-.84,1.974,.952,.83],[-.12,1.753,.973,.849],[.634,1.54,.889,.811],
    [1.29,1.386,.707,.619],[1.73,1.313,.454,.428],[2.28,1.248,.302,.305],
    [2.68,1.14,.267,.229],[2.953,1.10,0,0]
  ]:[
    [-4.38,1.02,.075,.07],[-3.71,1.01,.117,.139],[-2.86,1.004,.166,.167],
    [-2.25,1.062,.252,.35],[-1.72,1.168,.43,.686],[-1.32,1.215,.614,.918],
    [-.68,1.266,.747,1.114],[.027,1.21,.774,1.19],[.706,1.21,.707,1.093],
    [1.32,1.216,.578,.817],[1.731,1.166,.443,.573],[2.121,1.114,.31,.438],[2.451,1.05,0,0]
  ];
  body.loft(trunk.map(([x,y,h,w])=>[x,y,0,h,w]),flank,72,28,8,"x");
  function section(x){
    const i=trunk.findIndex(r=>r[0]>=x),a=trunk[i-1],b=trunk[i];
    return a.map((v,j)=>v+(b[j]-v)*(x-a[0])/(b[0]-a[0]));
  }

  const feet=[];
  for(const fore of [true,false])for(const side of [-1,1]){
    const first=limbs.count;
    const x=fore?1.12:steg?-.97:-1.12;
    const scale=fore&&steg?.8:club?.97:1;
    const elevation=section(x)[1]*(fore?1.16:1.24),reach=(fore?-.12:.16)*side;
    const z=side*(club?.674:steg?.51:.544);
    const muscle=fore?.37:.478;
    const limb=fore?[[0,1,0],[.06,.89,.82],[.117,.717,1],[-.047,.53,.77],[-.087,.39,.66],
      [.026,.2,.538],[.058,.119,.61],[.101,.04,.74],[.13,-.01,.69],[.13,-.017,0]]:
      [[-.056,1,0],[-.048,.861,.91],[.034,.712,1.1],[.133,.52,.96],[-.012,.38,.74],
       [-.142,.243,.56],[-.113,.121,.538],[-.014,.054,.686],[.026,-.004,.69],[.026,-.013,0]];
    limbs.loft(limb.map(([dx,h,w])=>[x+dx+reach*ease(1-h),h*elevation,
      z*(1+(.094*sin(h*PI)-.05)*ease((h-.117)*6)),w*scale*muscle,w*scale*.307]),
      (x,y,z,u,v,t)=>pigment(x,y,z,u*.28,v,t).multiplyScalar((1-.29*ease((.51-y)*1.61))*(.92+.071*cos(28*t+v))),
      24,16,3,"down");
    for(let k=-1;k<=1;k++){
      limbs.oval(x+reach+(fore?.1:0)+.584*scale*muscle-.029*abs(k),.056,z+k*.118,.091,.059,.064,0x4f4738,8);
    }

    // Shoulder / elbow / wrist and hip / knee / ankle in bind pose.
    // The two girdles articulate in opposite directions at the hinge.
    const footX=x+reach+(fore?.12:.02);
    const ax=x+(fore?.104:-.007),ay=elevation*.79;
    const bx=x+(fore?-.058:.119)+reach*.5,by=elevation*.499;
    const cx=footX-(fore?.076:.117),cy=.158;
    const upper=(bx-ax)**2+(by-ay)**2,lower=(cx-bx)**2+(cy-by)**2;
    feet.push({first,end:limbs.count,footX,z,ax,ay,bx,by,cx,cy,upper,lower,
      sign:fore?-1:1,offset:fore?(side>0?.75:.25):(side>0?0:.5)});
  }
  function horn(x,y,z,u,v,t){
    const band=cos(42*t+2*u+.5*sin(8*v));
    return C(0x322e26).lerp(C(0xba9f79),ease(t*1.61))
      .lerp(C(0x5f4c36),ease((t-.74)*4.1))
      .multiplyScalar(.84+.086*v+.18*band*(1-t)+.098*sin(v*21+t*3));
  }
  function spike(batch,x,y,z,dx,dy,dz,r,paint=horn){
    batch.loft([[x-.26*dx,y-.26*dy,z-.26*dz,0,0],[x,y,z,r,r],[x+.37*dx,y+.342*dy,z+.36*dz,.747*r,.78*r],
      [x+.8*dx,y+.71*dy,z+.81*dz,.285*r,.326*r],[x+dx,y+dy,z+dz,0,0] ],
      paint,9,10,1,abs(dz)>abs(dy)?"lateral":"free");
  }
  const lids=[];
  function eyes(x,y,z,r){
    for(const s of [-1,1]){
      face.oval(x,y,z*s,r*1.57,r*1.31,r*.633,0x362925,12);
      face.loft([[-2.06,.77,-.54,0,0],[-1,1,.25,.35,.47],[.13,1.08,.38,.383,.433],
        [1.14,.736,.25,.28,.37],[1.77,.039,-.517,0,0]].map(([a,b,c,h,w])=>
          [x+r*a,y+r*b,(z+r*c)*s,h*r,w*r]),(x,y,z,u)=>hide.clone().lerp(shade,.56-.37*u),10,8,1);
      const first=face.count;
      face.oval(x+.08*r,y,(z+.32*r)*s,r*.947,r*.674,r*.493,0x794826,12);
      face.oval(x+.162*r,y,(z+.603*r)*s,.66*r,.597*r,.394*r,0x130e0b,12);
      face.oval(x+.34*r,y+.257*r,(z+.966*r)*s,.115*r,.095*r,.092*r,0xe5e9da,8);
      lids.push({first,end:face.count,y,r,s});
      face.oval(x+.11*r,y-.82*r,(z+.31*r)*s,1.26*r,.26*r,.42*r,()=>shade,8);
    }
  }
  let bakeBody,bakeHead;
  if(tri){
    head.position.set(1.927,1.694,0);
    // The shield is an inclined bony disc. A warm flushing area follows
    // the radial grooves and a dark band runs inside the scalloped rim.
    const frill=[
      [.217,-.437,.139,.01],[.207,-.287,.162,.674],[.127,-.043,.187,.943],
      [.015,.241,.179,1.026],[-.127,.556,.186,1.103],[-.31,.967,.164,1.021],
      [-.464,1.225,.113,.851],[-.532,1.366,.088,.58],[-.579,1.447,.048,.24],
      [-.612,1.47,0,0]
    ];
    face.loft(frill.map(([x,y,d,w])=>[x,y,0,d,w]),(x,y,z,u,v,t)=>{
      const a=Math.atan2(z,y+.36),rib=cos(22*a+.43*sin(4*y));
      const edge=max(abs(v),1.32*t-.21)+.035*cos(18*a+.4*sin(9*y));
      const ring=hypot((abs(z)-.51)*3.4,(y-.964)*3.13);
      return C(0x504b38).lerp(C(0x8d4931),ease((y-.08)*1.31)*(.92+.08*rib))
        .lerp(C(0xc19b66),.78*ease((1.08-ring)*4.24))
        .lerp(C(0x412e23),.77*ease((.71-ring)*5))
        .lerp(shade,ease((edge-.71)*6.45)).lerp(sand,ease((edge-.952)*26))
        .multiplyScalar(.93+.19*rib-.082*u+.071*sin(38*y+3*v));
    },36,44,7);
    for(const s of [-1,1]){
      for(let j=2;j<=8;j++){
        const [x,y,,w]=frill[j],a=(j-2)*.342-.44;
        spike(face,x+.033,y-.057*sin(a),s*(w-.067*cos(a)),-.096,.154*sin(a),s*.148*cos(a),.113+.016*sin(j*4.2));
      }
      // One brow horn per orbit, with a swollen base and tapering tip.
      face.loft([[.33,.122,.27*s,0,0],[.488,.26,s*.336,.211,.185],[.619,.484,s*.421,.187,.17],
        [.963,.624,s*.509,.157,.146],[1.318,.724,s*.556,.117,.09],
        [1.743,.873,s*.606,.067,.052],[2.098,1.099,s*.661,0,0]],horn,21,14);
    }
    face.loft([[.52,.013,0,.096,.38],[.527,.348,0,.19,.418],[.72,.389,0,.122,.246],
      [.915,.216,0,.065,.14],[.989,.026,0,0,0]],pigment,16,18,3);
    face.loft([[-.118,.145,0,0,0],[.189,.042,0,.521,.59],[.572,.031,0,.511,.61],
      [.826,-.053,0,.424,.548],[1.094,-.135,0,.364,.395],[1.474,-.205,0,.269,.304],
      [1.804,-.3,0,.219,.285],[1.952,-.367,0,.14,.225],[2.028,-.438,0,0,0]],muzzleSkin,35,24,5,"x");
    spike(face,1.541,-.061,0,.22,.586,0,.174);
    eyes(.781,.123,.517,.084);
    for(const s of [-1,1]){
      face.oval(1.574,-.235,.28*s,.094,.044,.045,0x302823);
      spike(face,.494,-.247,s*.489,.239,-.173,s*.406,.133,(x,y,z,u,v,t)=>shade.clone().lerp(sand,t));
    }
    face.loft([[1.726,-.283,0,.084,.094],[1.887,-.311,0,.183,.261],
      [2.046,-.427,0,.144,.229],[2.134,-.558,0,.07,.157],[2.129,-.69,0,0,0]],keratin,16,16,2);
    jaw.position.set(.453,-.289,0);
    chin.oval(.72,-.134,0,.601,.066,.174,0x794337,12);
    chin.loft([[-.233,-.09,0,0,0],[.034,-.136,0,.218,.501],[.276,-.225,0,.203,.491],
      [.862,-.268,0,.131,.32],[1.238,-.274,0,.115,.278],[1.508,-.243,0,.076,.213],[1.632,-.206,0,0,0]],
      (x,y,z,u)=>C(0x8b7957).lerp(C(0x4e2d27),ease((u-.23)*1.93)).multiplyScalar(.91+.07*sin(x*27)),20,16,3,"x");

  }else if(steg){
    // Paired rows alternate across the spine. As the animal's back falls
    // towards its skull and tail the plates shrink and sweep outwards.
    const stations=[-4.03,-3.74,-3.437,-3.115,-2.763,-2.374,-1.937,-1.454,-.943,-.413,
      .109,.614,1.068,1.487,1.866,2.192,2.481];
    const heights=[.16,.224,.308,.401,.572,.831,1.082,1.269,1.337,1.375,1.263,1.084,.807,.604,.442,.324,.236];
    for(const [j,x] of stations.entries()){
      const [,y,h,w]=section(x),s=j%2?1:-1,H=heights[j];
      const lean=x*.21-.186+.131*sin(j*2.34);
      const base=y+h-.104,z=s*min(w*.34,.186);
      const flare=.79+.19*sin(j*4.6)+.097*cos(j*2.08);
      const plate=[[-.114,0],[0,.149],[.13,.244],[.42,.362],[.61,.348],[.81,.241],[.948,.123],[1,0]];
      body.loft(plate.map(([t,width])=>[
        x+H*(t*lean-.067*sin(PI*t)),base+H*t*(1+.057*sin(3.4*j)),z+s*H*t*(.162+.057*cos(j*4)),width*H*(flare+.055*sin(j*3+t*7)),
        H*(1-t)*(.092+.06*cos(t*PI))*ease((t+.114)*9)]),(X,Y,Z,u,v,t)=>{
          const vein=u*(18+8*t)+.55*sin(12*t)+.87*sin(6*u)+j;
          const scar=.49*cos(vein)+.67*sin(1.32*vein+.38*j);
          const edge=max(abs(u),t)+.033*scar;
          const tip=ease((edge-.78)*4.73),base=ease((.37-t)*3.6);
          return shade.clone().lerp(C(0x80442f),ease((t-.09)*2.22))
            .lerp(C(0xb28d5c),.64*tip+.19*ease((t-.61)*4))
            .lerp(C(0x342d23),.79*ease((edge-.91)*11)+.21*base)
            .multiplyScalar(.87+.24*scar+.11*cos(u*11+t*1.2)+.14*cos(j*1.84));
        },23,26,1,"plate");
    }
    for(const s of [-1,1]){
      spike(body,-4.48,1.463,.053*s,-.431,.641,.842*s,.138);
      spike(body,-3.965,1.538,.059*s,-.28,.721,.81*s,.157);
    }
    head.position.set(2.659,1.138,0);
    face.loft([[-.389,.024,0,0,0],[-.035,.008,0,.239,.245],[.3,.004,0,.232,.258],
      [.548,-.056,0,.184,.209],[.853,-.112,0,.11,.165],[.963,-.154,0,.076,.142],[1.041,-.177,0,0,0]],
      muzzleSkin,23,16,2,"x");
    eyes(.353,.054,.223,.042);
    for(const s of [-1,1])face.oval(.791,-.109,.165*s,.044,.026,.015,0x372a20,8);
    face.oval(.951,-.156,0,.123,.087,.156,keratin);
    jaw.position.set(.234,-.139,0);
    chin.oval(.415,-.062,0,.28,.038,.117,0x6c3e30,12);
    chin.loft([[-.187,0,0,0,0],[.115,-.077,0,.115,.238],[.414,-.126,0,.074,.191],
      [.695,-.122,0,.065,.154],[.785,-.121,0,0,0]],(x,y,z,u)=>C(0x897859).lerp(shade,ease(1.28*u)),14,14,2,"x");

  }else{
    function ridgeTint(x,y,z,u,v,t){
      const grain=.094*sin(v*14+u*7+4*t)+.059*sin(32*t);
      return C(0x31291e).lerp(C(0x926c44),ease((t-.19)*1.7))
        .lerp(C(0xdabb81),ease((t-.61)*2.13)).multiplyScalar(.86+grain+.23*u);
    }
    // Tile the curved back with staggered osteoderms. Each bony scute
    // has a darker base and a raised longitudinal keel.
    for(let j=0;j<12;j++){
      const x=-1.99+j*.336;
      for(let k=-4;k<=4;k++){
        const X=x+(abs(k)%2)*.146+.035*sin(3*j+1.6*k),[,y,h,w]=section(X),a=k*.327+.04*sin(j*2.6+k);
        const span=hypot(h*sin(a),w*cos(a))*(.182+.018*rand());
        const tilt=Math.atan2(h*sin(a),w*cos(a));
        const profile=[[-.279,0],[-.145,.75],[-.061,1],[.09,.916],[.151,0]];
        // A low pavement of interlocking plates on top and longer,
        // backward-facing keels down the flanks and over the shoulders.
        const side=abs(k)/4;
        const crest=(.074+.021*cos(j*1.31+k*2.41))*(.97+.62*side+.55*ease((X-.53)*1.3));
        const tone=.82+.099*cos(j*3+k)+.11*sin(X*4.3+2*k);
        body.loft(profile.map(([dx,amp])=>{
          const [,spine,height,width]=section(X+dx);
          const peak=crest*amp*(dx<-.09?1.36:dx<0?1:.52);
          const swell=.003*amp-.015*(1-amp);
          return [X+dx,spine+height*cos(a)+swell*cos(tilt),sin(a)*width+swell*sin(tilt),peak,span*amp];
        }),(x,y,z,u,v,t)=>{
          const rim=ease((abs(v)-.66)*3.8)+.67*ease((t-.67)*3.1);
          const polish=ease((u-.67)*3.14)*ease((.94-t)*1.7);
          const stripe=.5+.5*sin(X*6+.86*sin(2.94*a));
          const vein=sin(18*v+1.6*cos(14*t+k*.15)+x);
          return C(0x413b32).lerp(C(0x87643c),.22+.57*stripe)
            .lerp(C(0xd4ab75),.61*polish+.151*side)
            .lerp(C(0x231d1a),min(1,.85*rim+.41*ease(-u)))
            .multiplyScalar(tone+.107*vein+.145*cos(v*12+j));
        },6,10,1,"keel",2.4,tilt);
      }
    }
    for(const s of [-1,1]){
      for(let j=0;j<9;j++){
        const x=-2.12+.48*j,[,y,h,w]=section(x),length=.257+.245*ease((x-.47)*1.52)+.057*cos(j*2.2);
        spike(body,x,y+.078,s*w*.893,-.214-.046*cos(j),.059+.084*sin(j*.86),
          s*length*.92,.123+.027*cos(j*3.72),ridgeTint);
      }
      body.oval(-4.214,1.025,s*.204,.505,.241,.278,
        (x,y,z,u,v,t)=>C(0x6b5944).lerp(sand,.57*ease(u*.9)).multiplyScalar(.88+.08*sin(38*t+4*v)),14);
    }
    head.position.set(1.993,1.14,0);
    face.loft([[-.36,0,0,0,0],[.027,.021,0,.359,.57],[.322,.03,0,.349,.572],
      [.533,.009,0,.325,.449],[.836,-.052,0,.258,.381],[1.084,-.106,0,.187,.326],
      [1.246,-.17,0,0,0]],muzzleSkin,24,18,4,"x");
    for(const s of [-1,1]){
      spike(face,.251,.12,.354*s,-.472,.239,.403*s,.204);
      spike(face,.322,-.085,.431*s,-.129,-.177,.168*s,.116);
      face.oval(.992,-.077,s*.331,.068,.04,.031,0x251f1a,8);
    }
    eyes(.562,.096,.414,.062);
    face.loft([[.986,-.161,0,0,0],[1.102,-.153,0,.109,.288],
      [1.205,-.195,0,.087,.322],[1.255,-.254,0,.045,.262],[1.275,-.269,0,0,0]],keratin,7,10,1,"x");
    // A continuous mosaic of smaller scales bridges the nuchal armour,
    // forehead and nasal ridge. Preserve the baked indices of the skull.
    bakeHead=face.count;bakeBody=body.count;
    const tile=(batch,x,y,z,a,h,w,l,paint)=>{
      batch.loft([[-1.1,-.026,0],[-.53,0,.91],[.07,0,1],[.73,-.004,.82],[.99,-.027,0]]
        .map(([d,b,r])=>[x+l*d,y+b*cos(a),z+b*sin(a),h*r,w*r]),paint,5,8,1,"keel",3,a);
    };
    function browTint(x,y,z,u,v,t){
      const crown=ease((u-.22)*1.31)*ease((.9-t)*2.35);
      return C(0x392f26).lerp(C(0x96774f),crown*.71+.12*ease(.67-u))
        .multiplyScalar(.85+.14*sin(x*14+z*12)+.091*sin(v*19));
    }
    for(let n=0;n<6;n++){
      const x=-.018+.166*n;
      const width=[.52,.573,.564,.473,.414,.377][n];
      const height=[.364,.371,.371,.331,.247,.193][n];
      for(let k=-2;k<=2;k++){
        const a=k*.31,tilt=Math.atan2(height*sin(a),width*cos(a));
        tile(face,x+.024*cos(5*k+n*3),height*cos(a),width*sin(a),tilt,
             .032+.012*cos(.78*n),width*.196,.107,browTint);
      }
    }
    for(const d of [-1,1]){
      // Rim of the nostril and recessed opening, supraorbital boss,
      // cheek scales and a few pebbles following the lower jaw line.
      face.loft([[.85,-.066,.314,0,0],[.911,-.037,.34,.046,.02],
        [1,-.042,.337,.028,.026],[1.064,-.06,.32,.022,.028],[1.082,-.102,.30,0,0]]
        .map(([x,y,z,h,r])=>[x,y,z*d,h,r]),browTint,9,8,1,"x");
      face.oval(.993,-.076,.352*d,.067,.036,.013,0x1c1712,10);
      face.loft([[.234,.161,.442,0,0],[.375,.19,.487,.071,.072],[.486,.207,.424,.077,.081],
        [.602,.198,.396,.057,.045],[.712,.11,.352,0,0]]
        .map(([x,y,z,h,r])=>[x,y,z*d,h,r]),browTint,11,10,1,"x");
      for(let k=0;k<6;k++){
        const x=.024+.066*k;
        face.oval(x,-.013-.019*cos(k*3.2),d*(.565-.104*(k/6)**3),
          .054,.071,.026,browTint,6);
      }
      for(let j=0;j<8;j++){
        const x=-3.78+j*.195,[,y,h,w]=section(x);
        tile(body,x,y+h*.69,d*w*.627,d*.71,.042+.012*sin(j*2),w*.59,.144,ridgeTint);
      }
      for(let j=0;j<14;j++){
        const x=-1.81+j*.255,[,y,h,w]=section(x);
        tile(body,x,y+.262*h,d*w*.959,d*1.28,.08+.02*cos(j),h*.129,.135,browTint);
      }
    }
    jaw.position.set(.261,-.198,0);
    chin.oval(.529,-.035,0,.368,.052,.202,0x6c3e30,12);
    chin.loft([[-.196,0,0,0,0],[.137,-.072,0,.151,.425],[.547,-.114,0,.094,.299],
      [.89,-.132,0,.07,.253],[.972,-.138,0,0,0]],(x,y,z,u)=>C(0x806b4f).lerp(shade,ease(1.3*u)),12,14,2,"x");
  }

  const legs=limbs.mesh("legs",root);
  const sides=phone?12:16;
  legs.userData.skinJoints=feet.map(({first,z},i)=>({base:first,sides,pitch:sides+1,
    cut:phone?7:9,side:Math.sign(z),x:i<2?1.12:steg?-.97:-1.12,radius:i<2?.591:.707}));
  const mask=face.mesh("head",head);
  const muzzle=chin.mesh("jaw",jaw);
  rig(mask,1,(points,[close])=>{
    for(const {first,end,y,r,s} of lids)for(let i=first;i<end;i++){
      close[3*i+1]=.96*(y-.066*r-points.getY(i));
      close[3*i+2]=-.36*s*r;
    }
  });
  const trunkMesh=body.mesh("hide",root);
  if(club){
    trunkMesh.geometry.userData.bakedVertices=bakeBody;
    mask.geometry.userData.bakedVertices=bakeHead;
  }
  trunkMesh.userData.spineGrid={rows:phone?54:72,sides:phone?21:28,pitch:phone?22:29};
  const pivot=head.position.clone();
  // Bake local joint weights into morph targets once. Each clone has
  // its own coefficients, including in the separate moving shadow pass.
  function rig(mesh,count,fill){
    const g=mesh.geometry,v=g.attributes.position;
    const channels=Array.from({length:count},()=>new Float32Array(v.count*3));
    fill(v,channels);
    g.morphTargetsRelative=true;
    g.morphAttributes.position=channels.map(a=>new T.BufferAttribute(a,3));
    mesh.updateMorphTargets();
  }
  // Each leg uses five channels: three for the foot and two for its
  // intermediate hinge. Preserve the entire sole below the ankle and
  // blend a small rotation into the skin either side of the joint.
  rig(legs,feet.length*5,(points,channels)=>{
    feet.forEach(({ax,ay,bx,by,cx,cy,first,end},index)=>{
      const [dx,dy,dz,jx,jy]=channels.slice(index*5,index*5+5);
      for(let i=first;i<end;i++){
        const k=3*i,x=points.getX(i),y=points.getY(i);
        // Keep the foot pads level on the floor, including the toes.
        if(y<=cy){
          dx[k]=dy[k+1]=dz[k+2]=1;
          if(y<0)points.setY(i,0);
          continue;
        }
        const forearm=clamp((by-y)/(by-cy)),arm=clamp((ay-y)/(ay-by));
        const hinge=arm-forearm;
        dx[k]=forearm;dy[k+1]=forearm;dz[k+2]=clamp((ay-y)/(ay-cy));
        jx[k]=hinge;jy[k+1]=hinge;
        const lever=x-((1-arm)*ax+hinge*bx+forearm*cx);
        const bend=ease(.5+(by-y)*4);
        const soft=ease((y-cy)*7)*ease((ay-y)*4.5);
        dx[k+1]=soft*lever*bend/(by-cy);
        jx[k+1]=soft*lever*(1-bend)/(ay-by)-dx[k+1];
      }
    });
  });
  const drop=tri?.081:steg?.254:.109;
  const turn=tri?.121:steg?.296:.158;
  rig(trunkMesh,club?11:8,(points,channels)=>{
    const [swing,flick,breath,graze,gaze,shoulder,tip,raise]=channels;
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i),k=3*i;
      const tail=ease((-x-1.73)/(club?2.39:steg?3.27:2.43));
      const ribs=ease((1.59-abs(x))*.87);
      const neck=ease((x-.93)/(pivot.x-.93));
      const hind=ease((abs(z)-.25)*1.9)*ease((2.3-abs(x))*.85);
      shoulder[k]=.088*z*hind;
      shoulder[k+1]=.08*z*hind*(x-.1);
      shoulder[k+2]=.036*hind*sin(2.41*x+.7*y);
      tip[k+2]=tail*tail*(club?.16:.29);
      tip[k+1]=tail*tail*.077;
      swing[k]=.202*z*tail;swing[k+2]=tail*(club?.807:steg?.525:.62);
      flick[k+1]=tail*(club?.061:.156);
      breath[k+1]=ribs*.017*(y-(club?1.22:1.652));breath[k+2]=ribs*.024*z;
      if(club){
        // Let the two girdles roll independently. Skin cuffs inherit the
        // same jacket motion at their rims through connectSkin.
        const collar=ease((x+.97)*.65);
        const counter=(2*collar-1);
        const back=ease((x+3.66)*.73);
        channels[8][k+1]=-.057*counter*back;
        channels[8][k]=.049*(y-1.21)*back;
        channels[9][k+1]=-.061*z*counter*back;
        channels[9][k+2]=.061*(y-1.21)*counter*back;
        // The end of the tail is a single massive club. Retract the tip
        // slightly at the sides of the arc, retaining shaft length.
        channels[10][k]=tail**2*.174;
      }
      raise[k+1]=neck;
      graze[k+1]=-neck*drop;
      graze[k]=neck*((y-pivot.y)*.177-.037);
      gaze[k+2]=neck*turn;
      gaze[k]=-.219*z*neck;
    }
  });

  // A long snout reaches a different terrain triangle from the feet.
  // Keep a small lower envelope of the actual beak and moving mandible.
  // The same bind-space samples work on every juvenile and adult.
  function envelope(mesh){
    const p=mesh.geometry.attributes.position,cells=new Map();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(x<0||y>.1)continue;
      const key=Math.round(8*x)*32+Math.round(8*z);
      if(!cells.has(key)||y<cells.get(key).y)cells.set(key,V(x,y,z));
    }
    return [...cells.values()];
  }
  const teeth=envelope(muzzle),beak=envelope(mask),sample=V();
  function followTerrain(neck,lower,weight,motion,grass){
    weight[7]=0;
    if(!motion.clearance)return;
    function separation(){
      let gap=Infinity;
      for(const rim of [teeth,beak])for(const v of rim){
        sample.copy(v);
        if(rim===teeth)sample.applyQuaternion(lower.quaternion).add(lower.position);
        sample.applyQuaternion(neck.quaternion).add(neck.position);
        gap=min(gap,motion.clearance(sample));
      }
      return gap;
    }
    // Lower into the crop, then release it between bites. On an uphill
    // turn, turn the muzzle first, extending the neck only as needed.
    const gap=separation(),limit=.085+.072*(1-grass);
    const change=max(limit-gap,(.132-gap)*ease((grass-.58)/.36));
    if(!change)return;
    neck.rotation.z+=max(-.28,min(.51,change/(tri?1.42:steg?.91:1.12)));
    const residual=separation();
    const reach=max(limit-residual,min(0,.111-residual)*ease((grass-.65)/.31));
    weight[7]=max(-.17,reach*1.12);
    neck.position.y+=weight[7];
    // Lifting along a tilted spine shifts the beak horizontally too.
    // Recheck on the new terrain triangle when crossing a steep bank.
    for(let i=0;i<3&&weight[7]>.04;i++){
      const rise=limit-separation();
      if(rise<.009)break;
      weight[7]+=rise;neck.position.y+=rise;
    }
  }

  // Solve a two-link chain in the local sagittal plane. Smooth the
  // transition through full extension so knees don't snap at toe-off.
  function plant(weights,motion,x,y,z){
    let k=0;
    for(const f of feet){
      const step=motion.step?.(f.footX,f.z,f.offset);
      const dx=(step?.dx??0)-x,dy=(step?.dy??0)-y,dz=(step?.dz??0)-z;
      const vx=f.cx+dx-f.ax,vy=f.cy+dy-f.ay;
      const span=max(.001,vx*vx+vy*vy+dz*dz);
      const along=.5+.5*(f.upper-f.lower)/span;
      const h=f.upper-span*along*along;
      const cross=f.sign*Math.sqrt(.5*(h+Math.sqrt(h*h+.000081))/span);
      weights[k++]=dx;weights[k++]=dy;weights[k++]=dz;
      const elbowX=f.ax+vx*along-vy*cross-f.bx;
      const elbowY=f.ay+vy*along+vx*cross-f.by;
      // A soft-tissue envelope rounds the extension of a loaded joint.
      // Its very short lag never affects the locked wrist or sole.
      const response=club?1-Math.exp(-16*(motion.dt??1)):1;
      weights[k]+=(elbowX-weights[k])*response;k++;
      weights[k]+=(elbowY-weights[k])*response;k++;
    }
  }
  function pose(seconds,reaction=0,motion={},instance=root){
    const [neck,limbs,torso]=instance.children,lower=neck.children[0];
    const weight=torso.morphTargetInfluences;
    const t=seconds+(tri?1.32:steg?6.83:3.61),attention=ease(reaction);
    const walk=clamp(motion.walk??0),stride=tau*(motion.phase??0);
    const grass=clamp(motion.feed??0);
    const glance=max(-1,min(1,motion.look??0));
    const curve=motion.curve??0;
    const turnTo=max(-1,min(1,glance+.28*curve));
    // The lower jaw shears to the side on closing. The skull tracks
    // a different patch of leaves between bites and the shield lags a
    // glance, especially while carrying the weight of the brow horns.
    const dt=motion.dt??1;
    const goal=turnTo*(1-attention)*(1-.67*grass)+attention
      +grass*.17*sin(t*1.33+.34*cos(2*t));
    motion.turnHead??=goal;
    motion.turnHead+=(goal-motion.turnHead)*(1-Math.exp(-dt*(tri?5:7)));
    const gaze=motion.turnHead;
    const nibble=motion.chew??(.5+.5*cos(4.43*t+.217*sin(1.46*t)));
    const alarm=(motion.alarm??0)*(1-grass)*(1-attention);
    const forage=ease(.49+.57*sin(.467*t+sin(t*.18)));
    // Two weight transfers per stride. Lean slightly into bends and
    // shift forward as the neck lowers, without translating a planted foot.
    const impact=motion.impact??0;
    motion.load??=impact;
    motion.load+=(impact-motion.load)*(1-Math.exp(-dt*(club?8:10)));
    const x=(tri?.083:.057)*grass+.019*walk*cos(2*stride+.52)-.022*motion.load;
    const y=-.046*grass+walk*(1-.87*grass)*(.032*sin(2*stride-.28)-.036)-.041*motion.load;
    const z=.092*(motion.weight??walk*sin(stride+.52))+.072*walk*curve;
    neck.children[1].morphTargetInfluences[0]=motion.blink??0;
    torso.position.set(x,y,z);limbs.position.set(x,y,z);
    plant(limbs.morphTargetInfluences,motion,x,y,z);
    // A tail counterbalances the turn. The heavy club turns last
    // and sweeps toward a disturbance independently of the shoulders.
    const tail=.42*sin(t*(club?.549:.795)+.31*sin(1.37*t))+.14*sin(1.71*t)
      -alarm*gaze*(club?.84:.41)+attention*(club?.79:.31)*sin(2.48*t)
      +walk*(.22*cos(stride-.65)-.43*curve)-.27*(motion.weight??0);
    motion.tail??=tail;
    if(club){
      // Integrate an underdamped return. The club still moves through
      // a small arc after the hips stop or the head looks the other way.
      const h=min(.1,dt);
      const rate=motion.clubRate??0;
      motion.clubRate=(rate+25*h*(tail-motion.tail))/(1+h*(6.8+25*h));
      motion.tail+=h*motion.clubRate;
      weight[8]=motion.rock??0;
      weight[9]=motion.weight??0;
      weight[10]=motion.tail*motion.tail;
    }else motion.tail+=(tail-motion.tail)*(1-Math.exp(-dt*4.2));
    weight[0]=motion.tail;
    weight[1]=.71*cos(.991*t)+.198*sin(t*1.376)+attention*.41;
    weight[2]=motion.breath??sin(t*1.2);
    weight[5]=motion.weight??0;
    weight[6]=.37*sin(.813*t-1.13)+.42*walk*sin(stride-1.47)-.38*curve+.52*(motion.tail-tail);
    weight[3]=grass;weight[4]=gaze;
    neck.position.set(pivot.x+x-.037*grass,pivot.y+y-grass*drop,z+turn*gaze);
    if(club){
      neck.position.y-=.057*weight[8];
      neck.position.z-=.004*weight[9];
    }
    const yaw=.11*sin(t*.609)+.056*cos(t*1.15)+.12*(motion.survey??0);
    const pitch=.017+alarm*(tri?-.16:.23)-.18*forage+.042*sin(t*.956)+walk*.029*sin(stride*2+.94);
    const bite=(tri?-.422:steg?-.512:-.482)+.029*nibble+.018*sin(.82*t);
    neck.rotation.set((.042*sin(t*1.27)+.067*attention-.054*walk*sin(stride))*(1-.8*grass),
      yaw*(1-attention)*(1-.8*abs(glance))*(1-.6*grass)-gaze*(tri?.461:.618),
      pitch*(1-attention-grass)+grass*bite+attention*((tri?.061:.19)+.063*cos(t*4.18)),"YXZ");
    if(club){
      neck.rotation.z-=.026*weight[8];
      neck.rotation.x+=.023*weight[9];
    }
    lower.rotation.y=grass*.044*sin(t*3.23)*(.5+nibble);
    lower.rotation.z=-.003-(.009+.01*forage+.092*grass)*ease(nibble)
      -attention*(.151+.041*sin(6.62*t));
    followTerrain(neck,lower,weight,motion,grass);
  }
  pose(0);
  return {root,pose};
}
