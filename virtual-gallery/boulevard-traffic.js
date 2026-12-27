// Metres above the asphalt. All vehicles face +X in model space. Batch by
// body style; each entire lane shares a travel phase so gaps stay positive.
const {sin,cos,PI}=Math,TAU=PI*2;
const PAINT=-1,GLASS=-2,METAL=-3,LAMP=-4,TAIL=-5,SIGN=-6,MARKER=-7,TAXI=-8,PLATE=-9;
const trim=0x181c1e,tyre=0x202124,seat=0x453f3b,silver=0x999fa1;

// Each shape contributes to a single opaque body or a single glass shell.
// Wheels store the local axle in the vertex buffer, not separate scene nodes.
function coachwork(T){
  const batch=()=>({xyz:[],col:[],mode:[],axle:[],uv:[],idx:[]});
  const shell=batch(),windows=batch(),tints=new Map();
  let pivot=[0,0,0];
  function quad(a,b,c,d,finish,uv){
    const g=finish===GLASS?windows:shell,i=g.xyz.length/3;
    if(!tints.has(finish))tints.set(finish,new T.Color(finish<0?0xffffff:finish));
    const color=tints.get(finish);
    for(const p of [a,b,c,d]){
      g.xyz.push(...p);g.col.push(color.r,color.g,color.b);
      g.mode.push(Math.max(0,-finish));g.axle.push(...pivot);
    }
    g.uv.push(...(uv||[0,0,1,0,1,1,0,1]));
    g.idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function stitch(a,b,c,closed=true){
    for(let i=0;i<a.length-(closed?0:1);i++){
      const j=(i+1)%a.length;
      quad(a[i],b[i],b[j],a[j],c);
    }
  }
  // Joined sections give the curved bodywork continuous normals without
  // softening the separate sharp trim, grille, wheel wells or window edges.
  function sweep(rows,closed,finish=PAINT){
    const tint=new T.Color(finish<0?0xffffff:finish);
    const n=rows[0].length;
    for(const [k,row] of rows.entries()){
      const base=shell.xyz.length/3;
      for(let i=0;i<n;i++){
        shell.xyz.push(...row[i]);shell.col.push(tint.r,tint.g,tint.b);
        shell.mode.push(Math.max(0,-finish));shell.axle.push(...pivot);shell.uv.push(0,0);
        if(!k||(!closed&&i===n-1))continue;
        const a=base+i,b=base+(i+1)%n;
        shell.idx.push(a-n,a,b,a-n,b,b-n);
      }
    }
  }
  const frame=(x,y,z,w,h)=>[[x,y-h/2,z-w/2],[x,y-h/2,z+w/2],[x,y+h/2,z+w/2],[x,y+h/2,z-w/2]];
  function box(x,y,z,l,h,w,c){
    const a=frame(x-l/2,y,z,w,h),b=frame(x+l/2,y,z,w,h);
    stitch(a,b,c);quad(...a,c);quad(...b,c);
  }
  function rod(a,b,r,c){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),axis=q.clone().sub(p).normalize();
    const u=new T.Vector3(0,Math.abs(axis.y)>.96?0:1,Math.abs(axis.y)>.96?1:0).cross(axis).normalize();
    const v=axis.clone().cross(u);
    const ring=x=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>x.clone().addScaledVector(u,s*r).addScaledVector(v,t*r).toArray());
    stitch(ring(p),ring(q),c);
  }
  function bulb(x,y,z,l,h,w,c){
    const small=Math.max(l,h,w)<.16,segments=small?7:9,bands=small?4:5;
    const ring=a=>Array.from({length:segments},(_,i)=>[x+l*cos(a)*cos(i*TAU/segments),y+h*sin(a),z+w*cos(a)*sin(i*TAU/segments)]);
    let prev=ring(-PI/2);
    for(let i=1;i<=bands;i++){
      const next=ring(PI*(i/bands-.5));stitch(prev,next,c);prev=next;
    }
  }
  function wheel(x,z,r,thick,side,bike=false){
    // Circular tread viewed from the side, squeezed into a 10–15 cm
    // contact patch under load. Spin the wheel centre independently so
    // the tyre cannot lift as its polygonal edge rolls over the road.
    const n=bike?16:20;
    const at=(radius,offset,a)=>[x+cos(a)*r*radius,Math.max(0,r+sin(a)*r*radius),z+side*thick*offset];
    // Centre the bottom segment on the point below the axle. Even on
    // the smaller scooter this leaves two vertices on each side grounded.
    const ring=(radius,offset,res=n)=>Array.from({length:res},(_,j)=>at(radius,offset,TAU*(j+.5)/res));
    const bead=ring(.695,.494);
    sweep([ring(.85,-.45),ring(1.022,-.35),ring(1.022,.324),ring(.952,.476),ring(.811,.524),bead],true,0x313030);
    stitch(bead,ring(.638,.475),METAL);
    sweep([ring(.638,.475),ring(.617,.304),ring(.212,.302)],true,0x474748);
    pivot=[x,r,r];
    const count=bike?7:5;
    // Forged Y spokes with a turned bevel, gently recessed around the hub.
    for(let j=0;j<count;j++){
      const a=j*TAU/count;
      const point=(d,b,h)=>at(d,h,a+b);
      for(const s of [-1,1]){
        const y=point(.175,s*.255,.454),v=point(.385,s*.145,.492);
        const p=point(.66,s*.381,.477),q=point(.66,s*.264,.468);
        quad(y,v,p,q,0x9b9fa2);
        quad(y,point(.175,0,.436),point(.385,0,.486),v,METAL);
        quad(v,p,point(.66,s*.408,.396),point(.385,s*.192,.404),0x434648);
      }
    }
    stitch(ring(.216,.435,10),ring(.162,.495,10),METAL);
    stitch(ring(.162,.495,10),ring(.107,.503,10),0x29292b);
    for(let j=0;j<count;j++){
      const a=j*TAU/count;
      quad(at(.134,.518,a-.128),at(.194,.51,a-.094),at(.194,.51,a+.094),at(.134,.518,a+.128),0x696969);
    }
    stitch(ring(.107,.503,10),ring(0,.516,10),silver);
    pivot=[0,0,0];
  }
  function finish(){
    return [shell,windows].map(g=>{
      if(!g.idx.length)return null;
      const geo=new T.BufferGeometry();
      for(const [key,list,n] of [["position",g.xyz,3],["pigment",g.col,3],["finish",g.mode,1],["axle",g.axle,3],["uv",g.uv,2]])
        geo.setAttribute(key,new T.Float32BufferAttribute(list,n));
      geo.setIndex(g.idx);geo.computeVertexNormals();
      return geo;
    });
  }
  return {box,quad,stitch,rod,bulb,wheel,finish,sweep};
}

function driver(g,x,y,z){
  g.box(x,y,z,.31,.4,.39,0x323d49);
  g.bulb(x+.025,y+.32,z,.1,.125,.095,0xb68a6c);
  g.bulb(x+.005,y+.38,z,.11,.093,.103,0x252021);
}

function passenger(T,suv,taxi){
  const g=coachwork(T),{quad,stitch,rod,box,wheel}=g;
  const r=suv ? .369:.322,w=suv ? .96:.91,belt=suv?1.04:.93,h=suv?1.72:1.46;
  // Cut the wheel arches into the side silhouette. The outer shoulder
  // wraps inward at the bumper corners and over the waist crease.
  const axles=[-1.39,1.35],xs=[-2.31,-2.293,-2.24,-2.16,-2.03,-1.92,0,1.87,2,2.16,2.24,2.293,2.31];
  for(const x of axles){
    xs.push(x-r-.078,x+r+.078);
    for(let i=0;i<=10;i++)xs.push(x-(r+.042)*cos(i*PI/10));
  }
  xs.sort((a,b)=>a-b);
  const rows=[];
  const waist=x=>w-.242*(1-Math.sqrt(Math.max(0,1-(Math.max(0,Math.abs(x)-1.91)/.4)**2)));
  for(const x of xs){
    const edge=(w-waist(x))/.242;
    const half=waist(x);
    let bottom=(suv ? .221:.159)+.075*edge;
    for(const cx of axles){
      const d=x-cx;
      if(Math.abs(d)<=r+.043)bottom=r+Math.sqrt(Math.max(0,(r+.042)**2-d*d));
    }
    const shoulder=belt-(x>0 ? .102:.085)*edge-.075*Math.max(0,x-1.15);
    const side=s=>[[x,bottom,s*(half-.068)],[x,bottom+.042,s*(half-.019)],
      [x,bottom+.069,s*half],[x,.6*bottom+.4*shoulder,s*(half-.018)],
      [x,shoulder-.116,s*half],[x,shoulder-.096,s*(half+.008)],
      [x,shoulder-.045,s*(half-.005)],[x,shoulder,s*(half-.054)],
      [x,shoulder+.027,s*(half-.158)],[x,shoulder+.041,s*(half-.29)],
      [x,shoulder+(x>1.25?.069:.046),s*(half-.41)]];
    const next=[...side(-1),...side(1).reverse()];
    if(Math.abs(x)===2.31)for(let j=0;j<10;j++)quad(next[j],next[j+1],next[20-j],next[21-j],PAINT);
    rows.push(next);
  }
  g.sweep(rows,true);
  box(0,.285,0,4.28,.2,w*1.45,trim);
  const roof=(x,y,z)=>[[x,y,-z],[x,y+.036,-z+.077],[x,y+.053,-z+.208],[x,y+.064,0],
    [x,y+.053,z-.208],[x,y+.036,z-.077],[x,y,z]];
  const rear=suv?-1.72:-.934,front=suv ? .456:.354,base=suv?-2.039:-1.824;
  const rw=w-.262,bw=w-.068;
  const a=roof(rear,h-.106,rw),b=roof(front,h-.086,rw);
  const crown=roof((rear+front)/2,h-.017,rw+.029);
  const ca=roof(rear+.24,h-.037,rw+.022),cb=roof(front-.27,h-.034,rw+.021);
  const roofSections=[a,ca,crown,cb,b];
  if(suv){
    roofSections.unshift(roof(rear-.172,h-.101,rw));
    box(rear-.168,h-.057,0,.018,.026,.362,TAIL);
  }
  g.sweep(roofSections,false);
  for(const [x,top] of [[base,a],[1.24,b]]){
    const start=roof(x,belt+.002,bw);
    for(let j=0;j<6;j++){
      const u=.5+start[j][2]/(2*bw),v=.5+start[j+1][2]/(2*bw);
      quad(start[j],top[j],top[j+1],start[j+1],GLASS,[u,0,u,1,v,1,v,0]);
    }
    for(const j of [0,6])rod(start[j],top[j],.039,PAINT);
    rod(start[0],start[6],.023,trim);
  }
  for(const s of [-1,1]){
    const edge=s>0?6:0;
    const lower=(x,y=belt)=>[x,y,bw*s],upper=x=>[x,h-.073,(rw+.012)*s];
    const seam=-.38;
    const corner=lower(base+.33,belt+.037);
    const frame=[a[edge],ca[edge],crown[edge],cb[edge],b[edge]];
    const glassBottom=[corner,lower(base+.64,belt+.023),lower(seam),lower(.777),lower(1.24)];
    for(let i=0;i<4;i++){
      const u=frame[i],v=frame[i+1],p=glassBottom[i],q=glassBottom[i+1];
      const t=(p[0]-corner[0])/(1.24-corner[0]),k=(q[0]-corner[0])/(1.24-corner[0]);
      quad(p,q,v,u,GLASS,[t,0,k,0,k,1,t,1]);
      quad(p,q,lower(q[0],belt-.031),lower(p[0],belt-.031),PAINT);
      rod(u,v,.033,PAINT);rod(p,q,.012,METAL);
    }
    quad(lower(base),lower(corner[0]),corner,a[edge],PAINT);
    rod(corner,a[edge],.017,trim);
    rod(lower(seam),upper(seam-.05),.053,trim);
    const tail=suv?-1.37:-1.18;
    if(suv)rod(lower(tail),upper(tail+.12),.038,trim);
    if(suv)rod([rear+.216,h+.059,s*.57],[front-.2,h+.059,s*.57],.022,silver);
    for(const x of [seam,.94,tail]){
      if(x!==.94)rod(lower(x),[x-.02,belt-.107,s*w],.007,trim);
      // The back door meets the wheel arch, not the tyre.
      const sill=x===tail?r+Math.sqrt((r+.083)**2-(tail-axles[0])**2):belt*.48;
      if(sill<belt*.92)box(x,(belt*.92+sill)/2,s*(w+.002),.008,belt*.92-sill,.005,0x454546);
      if(x!==tail)rod([x,belt*.48,s*w],[x-.061,.253,s*(w+.002)],.004,0x454546);
      if(x!==.94){
        box(x+.16,belt-.131,s*w,.128,.032,.01,0x292825);
        box(x+.16,belt-.111,s*(w+.014),.166,.027,.025,METAL);
      }
    }
    rod([.95,belt,s*bw],[.9,belt+.072,s*(w+.112)],.033,trim);
    g.bulb(.92,belt+.084,s*(w+.124),.088,.06,.115,PAINT);
    box(.85,belt+.084,s*(w+.124),.012,.062,.136,METAL);
    // Rear-panel split.
    const y=belt-.333;
    rod([-2.314,.37,s*.5],[-2.314,y,s*.583],.004,0x24262a);
    rod([-2.314,y,s*.583],[-2.314,belt-.142,s*.59],.004,0x24262a);
    rod([-2.314,.37,s*.5],[-2.314,.37,0],.004,0x24262a);
    box(0,suv ? .253:.208,s*(w-.014),1.97,.075,.07,suv?trim:PAINT);
    for(const x of axles){
      wheel(x,s*(w-.119),r,.229,s);
      const lip=(rad,z)=>Array.from({length:15},(_,i)=>[x+rad*cos(i*PI/14),r+rad*sin(i*PI/14),s*(w+z)]);
      const arc=lip(r+.043,.014);
      stitch(lip(r+.043,-.124),arc,trim,false);
      stitch(arc,lip(r+.083,.007),suv?trim:PAINT,false);
    }
    for(const x of [0,-.87]){
      const back=(height,depth,half)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>
        [x-.19*height+u*depth,belt+height,s*.381+v*half]);
      g.sweep([back(.025,.085,.204),back(.205,.091,.197),back(.23,.064,.126),
        back(.32,.064,.128),back(.357,.024,.1),back(.357,0,.095)],true,seat);
    }
    for(const end of [-1,1]){
      // Continuous lens from the bonnet edge around the fender.
      const head=end>0,cy=belt-(head ? .282:.174),c=head?LAMP:TAIL;
      const lens=[
        [2.32,.37,-.013,.66],[2.32,.565,0,1],[2.317,w-.239,.021,1],
        [2.293,waist(2.293)+.012,.04,.89],[2.24,waist(2.24)+.009,.064,.74],
        [2.149,waist(2.149)+.01,.077,.46],[2.012,waist(2.012)+.011,.086,.043]
      ];
      const strip=(dy,offset)=>lens.map(([x,z,y,t])=>[end*(x+offset),cy+y+t*dy,s*(z+offset)]);
      stitch(strip(-.085,0),strip(.052,0),head?trim:0x6a0c13,false);
      stitch(strip(.014,.004),strip(.037,.004),c,false);
      stitch(strip(-.054,.005).slice(1,5),strip(-.014,.005).slice(1,5),c,false);
      const lip=(h,o)=>[[end*2.319,h,s*.348],[end*2.319,h,s*(w-.247)],
        [end*2.281,h+.033,s*(waist(2.281)+o)],[end*2.19,h+.047,s*(waist(2.19)+o)]];
      stitch(lip(.31,.011),lip(.39,.012),trim,false);
      stitch(lip(.382,.015),lip(.398,.015),head?METAL:0x952d23,false);
    }
  }
  // Dark interior liner under the tinted glass. The outside bonnet and
  // the horizontal parcel shelf should not share the same glossy surface.
  box((base+1.23)*.5,belt+.06,0,1.17-base,.024,bw*1.92,trim);
  box(.862,belt+.102,0,.47,.08,bw*1.85,0x25282a);
  for(const s of [-1,1]){
    // Paired wipers sit below the sight line of the driver.
    const x=1.178,z=.35*s;
    rod([x,belt+.094,z-.272],[x,belt+.107,z+.28],.01,trim);
    rod([x+.029,belt+.076,z-.266],[x,belt+.1,z+.047],.009,trim);
  }
  driver(g,.16,belt+.026,-.362);
  const grille=(x,o,c)=>{
    const h=belt-.265;
    quad([x,h+o,-.412-o],[x,h+o,.412+o],[x,.296-o,.326+o],[x,.296-o,-.326-o],c);
  };
  grille(2.314,.017,METAL);grille(2.318,0,trim);
  for(let j=0;j<6;j++)box(2.322,belt-.316-(belt-.65)*j*.166,0,.013,.008,.748-j*.021,silver);
  g.bulb(2.336,belt-.331,0,.018,.042,.058,METAL);
  g.bulb(-2.323,belt-.236,0,.021,.037,.06,METAL);
  box(-2.315,belt-.158,0,.012,.015,.761,0x831113);
  box(-2.318,belt-.302,0,.016,.02,.592,METAL);
  box(-2.32,.334,0,.02,.087,1.106,trim);
  for(const s of [-1,1]){
    const y=s<0?belt-.406:.434;
    box(s*2.33,y,0,.032,.146,.376,trim);
    quad([s*2.35,y-.062,.175*s],[s*2.35,y-.062,-.175*s],
         [s*2.35,y+.062,-.175*s],[s*2.35,y+.062,.175*s],PLATE);
    // Lower air intake, rear diffuser and bumper break.
    box(s*2.25,.311,0,.132,.066,1.244,trim);
    box(s*2.318,.302,0,.016,.012,1.18,0x55585b);
  }
  if(suv){
    rod([-2.063,belt+.092,.39],[-2.021,belt+.172,-.27],.014,trim);
    rod([-2.028,belt+.17,-.42],[-2.031,belt+.155,.108],.011,trim);
  }
  if(taxi){
    box(0,h+.038,0,.332,.044,.524,trim);
    const corners=(x,y,z)=>[[x,y,z],[x,y,-z],[-x,y,-z],[-x,y,z]];
    const top=corners(.079,h+.191,.192);
    stitch(corners(.15,h+.056,.245),top,0xffc752);
    quad(...top,0xffc752);
    for(const s of [-1,1]){
      quad([s*.151,h+.06,s*.19],[s*.151,h+.06,-s*.19],
        [s*.086,h+.185,-s*.19],[s*.086,h+.185,s*.19],TAXI);
    }
    for(const s of [-1,1])for(let i=0;i<6;i++)box(.12*i-.29,belt-.205,s*(w+.009),.088,.08,.012,trim);
  }
  return g.finish();
}

function transit(T,bus){
  const g=coachwork(T),{box,rod,quad,wheel}=g;
  const end=bus?5.41:3.05,w=bus?1.233:1.019;
  const front=bus?3.17:2.06,rear=bus?-2.94:-1.84,r=bus ? .478:.375;
  box(0,.65,0,2*end-.37,.59,w*1.53,trim);
  if(bus){
    box(0,1.142,0,2*end-.06,.32,w*2,0xf2f1e6);
    box(0,2.97,0,2*end-.11,.265,w*2,0xf2f1e6);
    box(-1.1,3.178,0,3.97,.184,1.76,silver);
    for(let k=0;k<14;k++)box(-2.39+k*.2,3.275,0,.088,.014,1.42,trim);
    box(-end+.17,2.12,0,.28,1.59,w*2-.08,trim);
    box(end-.32,2.708,0,.5,.358,w*2-.08,trim);
    box(end-.27,1.227,0,.5,.178,w*2-.14,trim);
    quad([end+.01,2.562,.98],[end+.01,2.562,-.98],[end+.01,2.825,-.98],[end+.01,2.825,.98],SIGN);
    box(-end+.02,1.01,0,.04,.741,w*2-.04,PAINT);
    box(-end,2.11,0,.03,1.18,1.92,0x253033);
    for(let i=0;i<6;i++)box(-end-.009,.67+.084*i,0,.033,.041,1.61,trim);
    for(let i=0;i<5;i++)box(2.56+i*.606,2.82,0,.354,.043,.754,LAMP);
  }else{
    box(-.902,1.96,0,4.22,2.01,2*w,0xe6e5dc);
    for(const z of [-w,w])for(const y of [1.04,2.92])box(-.902,y,z,4.22,.06,.047,METAL);
    for(const z of [-w,w,0])box(-end,1.968,z,.075,1.968,.04,silver);
    for(const x of [-end+.01,1.207])for(const z of [-w,w])box(x,1.968,z,.082,1.968,.048,METAL);
    box(1.526,1.87,0,.493,1.14,w*1.96,PAINT);
    box(2.161,2.53,0,1.536,.201,w*2-.11,PAINT);
    box(2.11,1.249,0,1.847,.39,w*2,PAINT);
    box(end,.889,0,.07,.529,1.17,trim);
    for(let j=0;j<4;j++)box(end+.04,.68+.118*j,0,.07,.042,1.072,METAL);
    box(-end,.467,0,.152,.156,w*2+.026,silver);
  }
  if(!bus)for(const s of [-1,1]){
    // Pull-out side guard, fuel tank and steps under the cab.
    const z=w*s;
    for(const y of [.614,.83])box(-.06,y,z,2.73,.093,.04,0x777975);
    for(const x of [-1.25,1.1])box(x,.743,z*.97,.053,.51,.04,0x292c2d);
    box(.356,.645,z*.893,1.59,.32,.213,0x484844);
    for(const x of [-2.653,-1.098,1.063])box(x,.726,z,.123,.047,.023,MARKER);
    box(-2.811,.958,z,.361,.053,.041,TAIL);
  }
  const waist=bus?1.301:1.443,top=bus?2.849:2.454;
  const left=bus?-5.15:1.747,topX=end-(bus ? .127:.236);
  const windshield=(y,x)=>[x,y,-w+.092];
  const a=windshield(waist,end),b=windshield(top,topX);
  quad(a,b,[b[0],b[1],-b[2]],[a[0],a[1],-a[2]],GLASS);
  for(const s of [-1,1]){
    const z=w*s;
    for(const x of [rear,front]){
      wheel(x,z-s*.148,r,.284,s);
      box(x,.62,z-s*.341,.78,.28,.11,trim);
      box(x,r*1.6,z-s*.21,.88,.17,.054,trim);
    }
    for(const [lo,hi] of [[-end,rear-r-.05],[rear+r+.05,front-r-.05],[front+r+.05,end]]){
      const cx=(lo+hi)/2,l=hi-lo;
      box(cx,.716,z*.936,l,.615,.124,bus||cx>1.23?PAINT:silver);
      if(bus){
        box(cx,.619,z*.993,l,.048,.022,0xe6c575);
        for(let i=0;i<Math.floor(l);i++)box(lo+.464+i,.507,z,.144,.05,.016,MARKER);
      }
    }
    quad([left,waist,z],[end-.062,waist,z],[topX-.062,top,z],[left,top,z],GLASS);
    rod([end,waist,z*.922],[topX,top,z*.922],.076,trim);
    rod([topX,top-.045,z*.93],[end+.227,top-.19,z*1.13],.022,trim);
    box(end+.215,top-.36,z*1.13,.145,.364,.161,trim);
    box(end+.142,top-.36,z*1.13,.018,.312,.12,METAL);
    if(bus){
      for(let i=0;i<7;i++){
        const x=left+1.52*i;
        box(x,2.043,z,.095,1.56,.055,trim);
        for(const t of [0,.41]){
          box(x+.3,1.579,s*(.91-t),.17,.75,.38,0x494e53);
          if(i%2===1 && !t)driver(g,x+.502,1.556,s*.884);
        }
      }
      box(0,2.732,z,10.47,.038,.035,silver);
      box(0,1.31,z,10.57,.04,.053,trim);
      box(0,1.116,z,10.57,.092,.042,PAINT);

      if(s>0)for(const x of [4.51,-.66])for(const k of [-.244,.244]){
        box(x+k,1.582,z+.028,.488,2.204,.034,trim);
        box(x+k,1.692,z+.052,.391,1.773,.02,0x344a51);
      }
    }
    for(const t of [-1,1]){
      box(end*t,.596,z*.731,.069,.204,.392,trim);
      box((end+.038)*t,.597,z*.731,.036,.099,.313,t===1?LAMP:TAIL);
      box((end+.039)*t,.68,z*.731,.036,.028,.313,t===1?LAMP:TAIL);
    }
  }
  driver(g,front+(bus?1.26:.31),1.532,-.694);
  box(end-.04,.695,0,.083,.695,2*w-.098,PAINT);
  box(end,.357,0,.122,.117,2*w-.058,trim);
  for(const s of [-1,1]){
    rod([end+.012,waist,s*.28],[end+.017,waist+.2,s*.892],.013,trim);
    if(bus)box(end+.006,1.14,s*.702,.045,.184,.82,PAINT);
    else {
      box(1.97,1.295,s*(w+.014),.169,.048,.025,trim);
      for(let j=0;j<8;j++)box(-2.6+j*.498,2.00,s*(w+.005),.025,1.74,.021,0xc9c8c2);
    }
  }
  box(end+.07,.457,0,.036,.137,.395,0xf3f2e8);
  return g.finish();
}

function scooter(T){
  const g=coachwork(T),{box,rod,bulb,wheel}=g;
  for(const x of [-.635,.615])for(const side of [-1,1])wheel(x,0,.268,.139,side,true);
  box(-.1,.254,0,1.181,.09,.37,trim);box(-.546,.559,0,.705,.247,.4,PAINT);
  bulb(-.38,.723,0,.571,.15,.232,trim);
  bulb(-.52,.556,0,.486,.195,.235,PAINT);
  rod([.23,.27,0],[.523,.939,0],.155,PAINT);
  rod([.47,.94,0],[.33,1.074,0],.072,trim);
  box(.41,1.028,0,.125,.065,.728,trim);
  bulb(.576,.968,0,.167,.148,.198,PAINT);
  bulb(.693,.975,0,.071,.092,.151,LAMP);
  box(-.987,.593,0,.046,.097,.29,TAIL);
  box(-.918,.407,0,.027,.145,.26,0xe3e1de);
  bulb(-.167,1.048,0,.237,.353,.228,0x3f5261);
  bulb(-.137,1.255,0,.192,.171,.232,0x485a6c);
  bulb(-.116,1.559,0,.169,.195,.171,0xdedfd3);
  bulb(-.03,1.543,0,.135,.127,.159,0x222c31);
  for(const s of [-1,1]){
    rod([.622,.264,s*.091],[.47,.855,s*.091],.022,METAL);
    rod([.452,1.021,s*.241],[.49,1.264,s*.41],.013,trim);
    bulb(.49,1.26,s*.41,.04,.054,.071,trim);
    const hip=[-.225,.831,s*.139],knee=[.155,.719,s*.188],ankle=[.083,.34,s*.186];
    rod(hip,knee,.093,0x252e35);rod(knee,ankle,.077,0x303b46);
    bulb(.138,.343,s*.19,.149,.072,.071,0xddd7c9);
    const shoulder=[-.099,1.271,s*.184],elbow=[.06,1.011,s*.242],hand=[.376,1.046,s*.314];
    rod(shoulder,elbow,.075,0x485a6c);rod(elbow,hand,.061,0x485a6c);bulb(...hand,.065,.045,.043,trim);
  }
  return g.finish();
}

function finishes(T,{daylight,materials,textures,surroundings}){
  const route=document.createElement("canvas");
  route.width=512;route.height=256;
  const c=route.getContext("2d");
  c.fillStyle="#131612";c.fillRect(0,0,512,64);
  c.fillStyle="#ffd173";c.font='bold 49px "PingFang TC", sans-serif';c.textAlign="center";
  c.fillText("203　美 術 館",256,50,502);
  c.fillStyle="#ffca48";c.fillRect(0,64,512,64);
  c.fillStyle="#101511";c.font="bold 57px sans-serif";c.fillText("TAXI",256,116,180);
  // Small fictional registration plates use spare rows in the sign atlas.
  // Choose once per instance so letters never crawl as a vehicle moves.
  for(let row=0;row<4;row++)for(let k=0;k<4;k++){
    const x=k*128,y=128+row*32;
    c.fillStyle="#eae9df";c.fillRect(x,y,128,32);
    c.fillStyle="#292b2c";c.font="bold 23px monospace";
    c.fillText("VG-"+(3188+row*531+k*189),x+64,y+25,114);
  }
  const sign=new T.CanvasTexture(route);textures.push(sign);
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),...daylight.uniforms,skyline:{value:surroundings},route:{value:sign}};
  const vertexShader=`
    attribute vec3 pigment,axle;
    attribute float finish;
    varying vec3 base,norm,eye;
    varying vec2 tex;
    varying vec3 road;
    varying float kind,tunnel,level;
    #include <fog_pars_vertex>
    void main(){
      vec3 p=position,n=normal;
      if(axle.z>0.){
        float theta=-instanceMatrix[3].x*instanceMatrix[0].x/axle.z;
        mat2 rot=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
        p.xy=axle.xy+rot*(p.xy-axle.xy);
        n.xy=rot*n.xy;
      }
      mat4 world=modelMatrix*instanceMatrix;
      vec4 point=world*vec4(p,1.);
      vec4 mvPosition=viewMatrix*point;
      eye=cameraPosition-point.xyz;
      road=(instanceMatrix*vec4(p,1.)).xyz;
      // The front and back screens are shallow cylinders. Avoid a flat
      // reflection or a seam where the two strips meet in their centres.
      if(finish==2.&&abs(n.x)<=.36){
        vec3 bend=vec3(.19*uv.x-.095,0.,0.);
        n=normalize(n+bend*sign(dot(n,p-vec3(0.,1.4,0.))));
      }else if(finish==2.){
        // Align the normals along neighbouring facets of a windshield
        // rather than reflecting the sky independently on each strip.
        n=normalize(vec3(n.x,n.y,sign(n.x)*(.37*uv.x-.185)));
      }
      norm=normalize(mat3(world)*n);
      tunnel=abs(instanceMatrix[3].x);
      kind=finish;level=p.y;tex=uv;
      if(finish==9.){
        float id=mod(float(gl_InstanceID)+float(gl_InstanceID/4)*2.+floor(instanceColor.r*16.),16.);
        tex=vec2((mod(id,4.)+.03+.94*uv.x)*.25,(floor(id/4.)+.04+.92*uv.y)*.125);
      }
      base=finish==1.?instanceColor:pigment;
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }
  `;
  const fragmentShader=`
    varying vec3 base,norm,eye;
    varying vec2 tex;
    varying vec3 road;
    varying float kind,tunnel,level;
    uniform sampler2D skyline,route;
    uniform vec3 gardenRay,gardenSun,gardenSky;
    uniform float gardenNight,gardenAmbient,gardenSunPower;
    #include <fog_pars_fragment>
    void main(){
      if(tunnel>99.8)discard;
      vec3 n=normalize(norm),v=normalize(eye);
      if(dot(n,v)<0.)n=-n;
      float shade=1.-.96*smoothstep(81.,94.,tunnel);
      float night=gardenNight;
      float power=max(0.,dot(n,gardenRay))*gardenSunPower;
      vec3 light=mix(vec3(.73,.83,.94),gardenSky,.35)*(.50+.23*n.y)*gardenAmbient;
      light+=gardenSun*power*.83;
      light*=.65+.35*smoothstep(.01,.52,level);
      // Match the road lights, including the 30 m gap at the museum.
      // Sample their relative directions continuously as cars pass beneath.
      float poleX=sign(road.x)*(15.+27.*clamp(floor((abs(road.x)-1.5)/27.),0.,2.));
      vec3 pole=vec3(poleX,7.355,road.z<46.2?40.35:52.05)-road;
      float fall=night*52./(16.+dot(pole,pole));
      vec3 amber=vec3(1.,.72,.45);
      light+=amber*fall*(.09+.54*max(0.,dot(n,normalize(pole))));
      vec3 rgb=base*(light+night*vec3(.044,.043,.047));
      float opacity=1.;
      if(kind>.5&&kind<3.5){
        vec3 r=reflect(-v,n);
        vec2 uv=vec2(atan(r.z,r.x)*.159155+.5,asin(clamp(r.y,-1.,1.))*.31831+.5);
        vec3 env=texture2D(skyline,uv,kind<1.5?2.1:.8).rgb;
        env=mix(env*gardenAmbient,gardenSky*(1.46-.38*r.y),smoothstep(.075,.67,r.y));
        // Local parallax on the shop side. A window ribbon, the tree
        // line, and a low plinth are seen in the swept metal and glazing.
        vec3 shop=road+r*(58.-road.z)/max(.08,r.z);
        float ribbon=1.-smoothstep(1.31,1.54,abs(shop.y-2.12));
        float frame=smoothstep(.022,.066,abs(fract(shop.x*.72)-.5));
        float face=(1.-smoothstep(4.3,4.56,shop.y))*smoothstep(.14,.6,r.z)*
          (1.-smoothstep(26.,34.,abs(shop.x)));
        vec3 local=mix(vec3(.094,.075,.055)*gardenAmbient,
          env*.52+vec3(.46,.275,.115)*night,ribbon*frame);
        env=mix(env,local,.77*face);
        // Street-side canopy break and the illuminated brow of the gate.
        float wallY=road.y+r.y*(34.-road.z)/min(-.12,r.z);
        float lintel=smoothstep(4.05,4.42,wallY)*(1.-smoothstep(4.51,4.64,wallY));
        float gateX=road.x+r.x*(34.-road.z)/min(-.12,r.z);
        float inGate=1.-smoothstep(5.6,6.4,abs(gateX+2.37));
        env+=vec3(.78,.62,.401)*lintel*inGate*smoothstep(.3,.72,-r.z)*(.28+.53*night);
        env=mix(vec3(.065,.06,.052)*gardenAmbient,env,smoothstep(-.32,.02,r.y));
        float fresnel=pow(max(0.,1.-abs(dot(n,v))),4.);
        float shine=pow(max(0.,dot(r,gardenRay)),210.)*gardenSunPower;
        float beam=max(0.,dot(r,normalize(pole)));
        vec3 glow=amber*fall*(.29*pow(beam,14.)+2.9*pow(beam,195.));
        if(kind>2.5)rgb=.31*light+.79*env+glow;
        else if(kind>1.5){
          vec2 border=min(tex,1.-tex);
          float edge=smoothstep(.009,.023,min(border.x*2.1,border.y*.61));
          rgb=(vec3(.008,.012,.014)*gardenAmbient+env*(.173+.46*fresnel)+glow)*(.22+.78*edge);
          opacity=1.-edge*(.1-.072*fresnel);
        }else{
          // Clearcoat over the base colour, with muted road bounce
          // under the rocker and a tighter highlight across the shoulder.
          float lip=smoothstep(.12,.58,level);
          rgb=rgb*(.67+.266*lip-.27*fresnel)+env*(.113+.52*fresnel)*(.41+.59*lip)+glow;
        }
        rgb+=shine*gardenSun*(kind>1.5&&kind<2.5?.32:1.6);
      }
      rgb*=shade;
      float bulb=mix(.34,1.,night);
      if(kind>8.5)rgb=texture2D(route,tex).rgb*(light+amber*.32*night);
      else if(kind>7.5)rgb=texture2D(route,tex*vec2(.363,.25)+vec2(.318,.5)).rgb;
      else if(kind>6.5)rgb=bulb*vec3(1.,.42,.08);
      else if(kind>5.5)rgb=texture2D(route,tex*vec2(1.,.25)+vec2(0.,.75)).rgb;
      else if(kind>4.5)rgb=vec3(1.58,.011,.012)*bulb;
      else if(kind>3.5)rgb=vec3(2.,1.95,1.78)*bulb;
      rgb*=1.-smoothstep(91.,99.,tunnel);
      gl_FragColor=vec4(rgb,opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }
  `;
  const body=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,fog:true,side:T.DoubleSide});
  const glass=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,fog:true,side:T.DoubleSide,transparent:true,depthWrite:false});
  glass.forceSinglePass=true;
  // Pack the ambient contact, sun silhouette and beam spills into one road
  // layer. Extend each quad only in the direction of its projected shadow.
  const footprint=new T.ShaderMaterial({
    uniforms,fog:true,side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    vertexShader:`
      #include <fog_pars_vertex>
      attribute vec3 footprint;
      attribute vec3 contact;
      uniform vec3 gardenRay;
      varying vec2 sunShift;
      varying vec3 centres;
      varying vec4 dims;
      varying float fade;
      void main(){
        sunShift=-instanceMatrix[0].x*gardenRay.xz*footprint.z/max(.32,gardenRay.y);
        vec2 lo=min(vec2(-1.5,-1.85),sunShift-.4)-footprint.xy*.5;
        vec2 hi=max(vec2(9.5,1.85),sunShift+.4)+footprint.xy*.5;
        vec2 p=mix(lo,hi,uv);
        dims=vec4(p,footprint.xy*.5);
        centres=contact;
        fade=1.-smoothstep(89.,99.,abs(instanceMatrix[3].x));
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(p.x,.009,p.y,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader:`
      varying vec4 dims;
      varying vec2 sunShift;
      varying vec3 centres;
      varying float fade;
      #include <fog_pars_fragment>
      uniform float gardenNight,gardenSunPower;
      uniform vec4 gardenWeather;
      void main(){
        float x=dims.x,z=abs(dims.y),l=dims.z,w=dims.w;
        vec2 corner=max(abs(dims.xy)-dims.zw*.81,vec2(0.));
        // Local occlusion is strongest under each contact patch, not
        // along a broad dark rectangle fading across the whole road.
        float shade=.62*exp(-dot(corner,corner)*4.9);
        vec2 gap=vec2(x-(x>0.?centres.x:centres.y),z-centres.z);
        float distance2=dot(gap,gap);
        shade+=.21*exp(-distance2*7.6);
        shade=mix(shade,.985,exp(-distance2*46.));
        // Closest cross-section of the body along the sun ray. Passenger
        // cabins taper more than the box section of the van or bus.
        vec2 ray=sunShift/dims.zw;
        float t=clamp(dot(dims.xy/dims.zw,ray)/max(dot(ray,ray),.001),.08,1.);
        float taper=mix(.41,.04,smoothstep(2.46,3.,l))*smoothstep(.58,1.,t);
        vec2 hull=abs(dims.xy-t*sunShift)-dims.zw*vec2(.98-taper,.96-.25*taper);
        float sun=1.-smoothstep(-.08,.11+.17*t,max(hull.x,hull.y));
        shade=max(shade,sun*min(.42,.38*gardenSunPower)*(1.-gardenNight));
        float reach=max(x-l,0.);
        vec2 pair=vec2(z-.67*w,z+.67*w)/(.27+.216*reach);
        vec2 halo=exp(-pair*pair);
        float white=(halo.x+halo.y)*smoothstep(0.,1.,reach)*(1.-smoothstep(.8,9.,reach));
        float red=exp(-4.*(z-.7*w)*(z-.7*w))*smoothstep(l,l+.31,-x)*(1.-smoothstep(l+.32,l+1.47,-x));
        vec3 warm=vec3(.95,.88,.75);
        float wet=gardenWeather.y;
        float lamp=(.32*white+.184*red)*gardenNight*(1.+wet*.52);
        vec3 tint=mix(warm,vec3(.81,.034,.012),step(x,0.));
        float alpha=max(shade,lamp)*fade;
        if(alpha<.004)discard;
        gl_FragColor=vec4(tint*lamp/(lamp+shade+.0001),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  });
  materials.push(body,glass,footprint);
  return [body,glass,footprint];
}

const models={
  // length, width, front axle x, roof height
  saloon:[4.66,1.82,1.35,1.46],suv:[4.66,1.92,1.35,1.72],taxi:[4.66,1.82,1.35,1.46],
  bus:[10.82,2.46,3.17,3.1],truck:[6.1,2.04,2.06,2.96],scooter:[2,.67,.615,1.6]
};
const colours=[0xe7e6e2,0x343f54,0xafb4b8,0x922c27,0xeeeae3,0x245551,0x566373,0x232429,0xced2cb,0x8f9aa9,0x244277,0x9f5731];
export function boulevardTraffic(T,root,kit){
  const group=new T.Group();
  group.name="boulevard-traffic";root.add(group);
  const finishesByType=finishes(T,kit);
  const units=[],fleets=[];
  const lanes=[
    [40.8,-1,7.9,1,"scooter truck saloon bus scooter taxi suv scooter saloon truck saloon bus scooter"],
    [44.4,-1,10.8,7,"saloon taxi suv saloon suv truck saloon taxi saloon suv saloon"],
    [48,1,11.3,2,"suv saloon taxi saloon saloon suv saloon suv taxi suv saloon truck"],
    [51.6,1,8.1,5,"taxi bus saloon scooter suv saloon truck scooter suv scooter bus truck saloon"]
  ];
  for(const [lane,dir,speed,offset,queue] of lanes){
    const names=queue.split(" ");
    // Keep the same measured bumper gap through the tunnel wrap, even
    // when buses, short scooters and sedans share a lane.
    const space=200-names.reduce((sum,name)=>sum+models[name][0],0);
    const gaps=names.map((_,i)=>1+.38*sin(i*4.17+lane)+.12*cos(i*3.23+lane*.27));
    const total=gaps.reduce((a,b)=>a+b,0);
    let dist=offset;
    names.forEach((name,i)=>{
      const [length,width,axle,height]=models[name],j=units.length;
      const colour=name==="taxi"?0xf6ae21:name==="bus"?(dir>0?0x206f76:0x247998):colours[(i*7+Math.floor(lane))%colours.length];
      const z=lane+(name==="scooter" ? .6*dir:0);
      const unit={name,length,width,height,axle,speed,dir,dist:dist+length/2,z,colour,
        matrix:new T.Matrix4().makeScale(dir,1,dir),front:{x:0,y:.3,z},phase:j*4.81};
      units.push(unit);
      dist+=length+space*gaps[i]/total;
    });
  }
  function add(label,members,geometry,material){
    if(!geometry)return;
    const mesh=new T.InstancedMesh(geometry,material,members.length);
    mesh.name="traffic-"+label;mesh.raycast=()=>{};
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.46,46.2),111);
    if(material!==finishesByType[2])members.forEach(({colour},i)=>mesh.setColorAt(i,new T.Color(colour)));
    if(material===finishesByType[2])mesh.renderOrder=-1;
    group.add(mesh);fleets.push({mesh,members});
  }
  for(const name of Object.keys(models)){
    const members=units.filter(unit=>unit.name===name);
    const parts=name==="bus"||name==="truck"?transit(T,name==="bus"):
      name==="scooter"?scooter(T):passenger(T,name==="suv",name==="taxi");
    parts.forEach((geometry,i)=>add(name+(i?"-glass":""),members,geometry,finishesByType[i]));
  }
  const patch=new T.PlaneGeometry();
  patch.setAttribute("footprint",new T.InstancedBufferAttribute(new Float32Array(units.flatMap(u=>[u.length,u.width,u.height])),3));
  const rearAxle={saloon:-1.39,suv:-1.39,taxi:-1.39,bus:-2.94,truck:-1.84,scooter:-.635};
  patch.setAttribute("contact",new T.InstancedBufferAttribute(new Float32Array(units.flatMap(u=>
    [u.axle,rearAxle[u.name],u.name==="scooter"?0:u.width*.5-(u.length>6?.148:.119)])),3));
  add("road-light",units,patch,finishesByType[2]);
  let last,time=0;
  function update(){
    for(const unit of units){
      const {dir,speed,dist,phase,axle,z}=unit;
      const x=dir*((dist+speed*time+1.15*sin(time*.64+phase)+200)%200-100);
      unit.matrix.setPosition(x,-.15,z);
      unit.front.x=x+dir*axle;
    }
    for(const {mesh,members} of fleets){
      members.forEach((unit,i)=>mesh.setMatrixAt(i,unit.matrix));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  update();
  function tick(eye,now,reduced){
    const dt=last===undefined?0:Math.min(.1,Math.max(0,(now-last)*.001));
    last=now;
    if(reduced || !dt)return;
    time+=dt;update();
  }
  tick.closest=(x,z)=>{
    let best=Infinity,point=null;
    for(const {front} of units){
      const d=(x-front.x)**2+(z-front.z)**2;
      if(d<best){best=d;point=front;}
    }
    return point;
  };
  return tick;
}
