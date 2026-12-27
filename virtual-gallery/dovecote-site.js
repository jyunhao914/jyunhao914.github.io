// East lawn between the tea pavilion and the cherry walk. Coordinates are
// relative to the museum sill, as are the observation and landing points.
export const roost={x:24.7,z:-9.55};
// Foraging patches, relative to the post. The grain scatter and beaks
// follow the same layout.
export const pigeonPatches=[[-1.83,2.32],[-.96,3.74],[-.42,1.57],[.67,2.07],[1.17,3.68],[2.32,.44]];
export const sparrowPatches=[[-2.37,3.36],[-2.41,1.33],[-3.24,2.17],[-3.67,.72],[-3.95,1.66]];
const centreX=roost.x-.7,centreZ=roost.z+1.52;
const width=4.38,depth=3.35;
export function feedingGround(x,z,limit=1.003){
  const dx=(x-centreX)/width,dz=(z-centreZ)/depth;
  return dx*dx+dz*dz<limit*limit;
}

// A level bed of fine aggregate for the flock's feet, with a flush stone
// border. Reuse the walk's geometry batch, material and floor picking.
export function layFeedingGround({p,n,uv,color,idx},material,moisture){
  const sections=68,step=2*Math.PI/sections;
  let seed=6595;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function point(a,r,h,tone,stone=false){
    const x=centreX+width*r*Math.sin(a),z=centreZ+depth*r*Math.cos(a);
    p.push(x,h,z);n.push(0,1,0);
    uv.push(x*1.86,z*1.86);
    if(stone)color.push(tone*.91,tone*1.04,tone*1.27);
    else color.push(tone,tone,1.05*tone);
    return p.length/3-1;
  }
  // Use Cartesian distances, even at the centre of the triangular fan.
  // Angle-dependent colours create visible spokes in the overhead view.
  const feeding=[...pigeonPatches,...sparrowPatches];
  function grit(angle,j){
    const r=.958*j/9;
    const x=centreX-roost.x+width*r*Math.sin(angle);
    const z=centreZ-roost.z+depth*r*Math.cos(angle);
    let wear=0;
    for(const [a,b] of feeding){
      const u=x-a,v=z-b;
      wear+=Math.exp(-3.1*(u*u+v*v+.48*u*v));
    }
    // A warmer, compacted patch where feeding birds scour the surface,
    // with loose pale aggregate between patches and damp soil at the rim.
    const shade=1.04-.18*Math.min(1,wear)+.056*Math.sin(x*2.1+z)*Math.cos(z*3.2-x);
    return point(angle,r,-.001,shade*(1-.49*r**7));
  }
  const hub=grit(0,0);
  const seams=Array.from({length:sections},(_,i)=>step*(i+.38*(rand()-.5)));
  seams.push(seams[0]+Math.PI*2);
  for(let i=0;i<sections;i++){
    const a=seams[i],b=seams[i+1];
    let inner=hub;
    for(let j=1;j<=9;j++){
      const outer=grit(a,j);
      grit(b,j);
      idx.push(inner,outer,outer+1);
      if(j>1)idx.push(inner,outer+1,inner+1);
      inner=outer;
    }
    const stone=.44+.4*rand(),rise=.004+.008*rand();
    for(const [t,shade,cap] of [[a,.21,0],[a+.003,stone,rise],[b-.003,stone,rise],[b,.21,0]]){
      point(t,.958,-.001,shade*.62,true);
      point(t,.962,cap,shade*1.15,true);
      point(t,.995,cap,shade,true);
      point(t,1,-.009,shade*.64,true);
      point(t,1.003,-.105,shade*.36,true);
    }
    for(let j=0;j<3;j++)for(let r=0;r<4;r++){
      const l=inner+2+j*5+r;
      idx.push(l,l+1,l+6,l,l+6,l+5);
    }
  }
  // A few real flecks catch side light below the observer. Bury their
  // perimeter in the bed; only loose chippings at the kerb rise above seed height.
  function chip(x,z,r,h,tint,aspect){
    const bearing=rand()*6.283,c=Math.cos(bearing),s=Math.sin(bearing);
    function tip(u,v,y,light){
      const dx=u*c-v*s,dz=v*c+u*s;
      p.push(x+r*dx,y-.001,z+r*dz);
      n.push(.48*dx,1,.48*dz);uv.push(x*1.86+r*u,z*1.86+r*v);
      color.push(light*tint[0],light*tint[1],light*tint[2]);
    }
    const k=p.length/3;
    tip(.14,0,h,1.14);
    for(let i=0;i<5;i++){
      const theta=i*1.256637;
      tip(Math.cos(theta),aspect*Math.sin(theta),-.0004,.39+rand()*.32);
      idx.push(k,k+1+(i+1)%5,k+1+i);
    }
  }
  for(let i=0;i<375;i++){
    const a=rand()*6.283,r=.954-.123*rand()**3,t=.30+1.11*rand(),size=.006+.018*rand()**3;
    chip(centreX+r*width*Math.sin(a),centreZ+r*depth*Math.cos(a),size,size*.43,[t,t,t*1.04],.5+rand()*.42);
  }
  const millet=[[2.1,1.48,.54],[1.36,.81,.26],[.28,.22,.19],[1.67,1.49,1.05]];
  for(const [x,z] of feeding){
    for(let i=0;i<32;i++){
      const a=rand()*6.283,r=.07+.46*rand()**1.7;
      const X=roost.x+x+Math.sin(a)*r,Z=roost.z+z+Math.cos(a)*r;
      if(feedingGround(X,Z,.935))chip(X,Z,.004+.004*rand(),.003,millet[Math.floor(4*rand())],.48+rand()*.39);
    }
  }
  // Use the existing limestone and normal scans at two scales. Integrate
  // the fine grit over the pixel so it disappears smoothly in the aerial view.
  material.onBeforeCompile=s=>{
    s.uniforms.dampGrit=moisture;
    s.vertexShader="varying vec3 bedPoint;\n"+s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nbedPoint=position;");
    s.fragmentShader="varying vec3 bedPoint; uniform float dampGrit;\n"+s.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec2 toPost=abs(bedPoint.xz-vec2(${roost.x},${roost.z}));
      float imprint=max(toPost.y,dot(toPost,vec2(.8660254,.5)))-.319;
      float grit=0.,wetSoil=0.;
      if(bedPoint.x>18. && bedPoint.z<0.){
        vec2 xy=bedPoint.xz;
        vec2 rel=(xy-vec2(${centreX},${centreZ}))/vec2(${width},${depth});
        float radius=length(rel);
        float speck=texture2D(map,mat2(.8,.6,-.6,.8)*xy*6.8).r;
        float wear=texture2D(map,xy*.31+vec2(.14,.59)).g;
        float detail=clamp((speck-.52)*4.8,-.51,.54);
        float scuff=clamp((wear-.52)*2.4,-.37,.2);
        float edge=smoothstep(.63,.96,radius+scuff*.18);
        grit=detail*(1.-smoothstep(.948,.959,radius));
        wetSoil=dampGrit*(.52+.45*edge-.61*scuff);
        float foot=1.-smoothstep(.0,.13,imprint);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.69,.48),edge*(.65-scuff));
        diffuseColor.rgb*=clamp(1.+grit+scuff,.31,1.47)*(1.-.63*foot)*(1.-.39*wetSoil);
      }
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.19*grit-.41*wetSoil,.41,1.);
    `);
  };
  material.customProgramCacheKey=()=>"bird-court-ground";
}

// Six cedar bays face the path and the clearing. The entrances are arched
// openings with recessed reveals and dark backing, not painted circles.
export function dovecote(T,materials,textures,invalidate,sharedTexture){
  const {cos,sin,tan,PI}=Math,step=PI/3;
  const {x:cx,z:cz}=roost;
  const pos=[],uv=[],paint=[],index=[],finish=[];
  let angle=0;
  const V=(x,y,z)=>[x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle)];
  const color=new T.Color(),wood=0xa87851,edge=0x774931,slate=0x455e59,brass=0xc69253;
  function quad(a,b,c,d,tint,grain=false){
    const start=pos.length/3;
    color.set(tint);
    const upright=grain && Math.abs(c[1]-a[1])>.046;
    for(const v of [a,b,c,d]){
      pos.push(...v);paint.push(color.r,color.g,color.b);
      finish.push(grain?1:tint===brass?2:v[1]>2.4?3:0);
      // Run the grain along the upright boards and across each shelf.
      const x=v[0]*cos(angle)-v[2]*sin(angle),z=v[0]*sin(angle)+v[2]*cos(angle);
      const offset=Math.sin(angle*4.31)*.45;
      uv.push((upright?v[1]:x)*.83+offset,(upright?x+.45*z:z+v[1])*3.12);
    }
    index.push(start,start+1,start+2,start,start+2,start+3);
  }
  function bar(x,y,z,w,h,d,tint,tilt=0,grain=true){
    const p=(a,b,c)=>V(x+a*w*.5,y+b*h*.5+c*tilt*.5,z+c*d*.5);
    for(const s of [-1,1]){
      quad(p(-s,-1,s),p(s,-1,s),p(s,1,s),p(-s,1,s),tint,grain);
      quad(p(s,-1,s),p(s,-1,-s),p(s,1,-s),p(s,1,s),tint,grain);
      quad(p(-1,s,s),p(1,s,s),p(1,s,-s),p(-1,s,-s),tint,grain);
    }
  }
  function rim(y,h,base,top,tint,grain=false){
    const a=base*tan(step/2),b=top*tan(step/2);
    quad(V(-a,y,base),V(a,y,base),V(b,y+h,top),V(-b,y+h,top),tint,grain);
  }
  function band(y,h,base,top,tint,grain=false){
    rim(y,h,base,top,tint,grain);
    rim(y,0,0,base,tint,grain);
    rim(y+h,0,top,0,tint,grain);
  }
  // Split the overhanging shelf into three mitred boards with a
  // chamfer on the nose. The top stays at the birds' contact plane.
  function ledge(y){
    rim(y,0,0,.657,edge,true);
    rim(y,.004,.657,.661,edge,true);
    rim(y+.004,.025,.661,.661,wood,true);
    rim(y+.029,.005,.661,.656,0xc79870,true);
    for(const [lo,hi] of [[.566,.656],[.478,.564],[0,.476]]){
      rim(y+.034,0,hi,lo,lo===.478?0xac7c56:wood,true);
      if(lo)rim(y+.034,0,lo,lo-.002,0x493526);
    }
  }
  // The slates step inwards on each hip. Slightly different cut widths
  // offset the vertical seams. A dark backing closes the gaps between them.
  function roofCourse(row,side){
    const y=2.462+.063*row,r=.739-.092*row,slope=tan(step/2);
    const count=8-row,stones=[0x435b56,0x4d635c,0x435753,0x48615c,0x526961];
    rim(y,.063,r,r-.092,0x20342e);
    const cut=k=>k===0?-1:k===count?1:(2*k+(row%2?.38:-.33))/count-1;
    for(let k=0;k<count;k++){
      const a=cut(k)+.0028/r,b=cut(k+1)-.0028/r;
      const z=r+.003,back=r-.093;
      const vertex=(u,v,h)=>V(u*v*slope,y+h,v);
      const thickness=.005+.0012*sin(17.12*k+row+side*4);
      const A=vertex(a,z,0),B=vertex(b,z,0),C=vertex(b,z,thickness),D=vertex(a,z,thickness);
      const E=vertex(a,back,.065),F=vertex(b,back,.065);
      quad(A,B,C,D,0x273e38);
      quad(D,C,F,E,stones[(k*7+row*3+side)%stones.length]);
    }
  }
  for(let i=0;i<6;i++){
    angle=step*i;
    band(-.17,.217,.319,.314,0x595750);
    band(.047,.03,.314,.302,0x827c6c);
    band(.077,.009,.299,.299,0x534f49);
    band(.086,.029,.319,.319,0xa59783);
    band(.115,.01,.319,.307,0xbbb09a);
    band(.125,.041,.20,.169,0x424140);
    bar(0,.13,.163,.022,.011,.021,brass,0,false);
    band(.166,1.28,.109,.105,edge,true);
    bar(0,.77,.11,.081,1.12,.007,wood);
    for(const y of [.19,1.04,1.11])band(y,.026,.123,.123,brass);
    bar(0,1.19,.306,.077,.093,.416,edge,.419);
    band(1.378,.062,.563,.571,edge,true);
    band(1.44,.018,.602,.602,brass);
    for(const y of [1.458,1.911]){
      const front=.395,r=.094,mid=y+.198;
      ledge(y);
      band(y+.034,.408,.274,.274,0x291e14,true);
      for(const s of [-1,1]){
        bar(.16*s,y+.238,.366,.132,.408,.058,wood);
        bar(.101*s,y+.118,.306,.014,.168,.067,edge);
        bar(.212*s,y+.239,.398,.023,.414,.028,edge);
        bar(.103*s,y+.117,.402,.018,.167,.022,edge);
        bar(.126*s,y-.057,.487,.025,.038,.224,edge,.097);
        for(const h of [.076,.368])bar(.212*s,y+h,.413,.008,.008,.004,brass,0,false);
      }
      for(let k=0;k<14;k++){
        const x=(j,radius)=>-cos(j*PI/14)*radius;
        const arc=(j,z,rad=r)=>V(x(j,rad),mid+sin(j*PI/14)*rad,z);
        const a=k,b=k+1;
        quad(arc(a,front),arc(b,front),V(x(b,r),y+.447,front),V(x(a,r),y+.447,front),wood,true);
        quad(arc(b,front),arc(a,front),arc(a,.27),arc(b,.27),edge,true);
        quad(arc(a,.413),arc(b,.413),arc(b,.413,r+.018),arc(a,.413,r+.018),edge,true);
        quad(arc(b,.413),arc(a,.413),arc(a,front),arc(b,front),edge);
        quad(arc(a,.413,r+.018),arc(b,.413,r+.018),arc(b,front,r+.018),arc(a,front,r+.018),wood);
      }
      band(y+.428,.025,.439,.449,edge);
    }
    band(2.364,.054,.498,.525,edge,true);
    band(2.418,.032,.733,.741,0x253732);
    band(2.45,.012,.742,.732,brass);
    for(let row=0;row<7;row++)roofCourse(row,i);
    // Folded copper capping along the six ridges.
    for(const side of [-1,1]){
      const cap=(r,y,offset)=>V(side*(r*tan(step/2)-offset),y,r);
      quad(cap(.742,2.462,.021),cap(.742,2.479,0),cap(.099,2.921,0),cap(.099,2.903,.021),0x63756b);
    }
    band(2.903,.042,.12,.098,brass);
    band(2.945,.105,.079,.023,slate);
    band(3.05,.042,.03,.001,brass);
  }
  const grain=sharedTexture?sharedTexture("mount/ash-color.webp",true):typeof document!=="undefined" ? new T.TextureLoader().load(
    new URL("./materials/mount/ash-color.webp",import.meta.url).href,()=>invalidate?.()
  ) : new T.Texture();
  grain.colorSpace=T.SRGBColorSpace;grain.anisotropy=4;
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  if(!sharedTexture)textures.push(grain);
  const g=new T.BufferGeometry();
  g.setAttribute("finish",new T.Float32BufferAttribute(finish,1));
  for(const [key,values,size] of [["position",pos,3],["color",paint,3],["uv",uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(values,size));
  g.setIndex(index);g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({map:grain,vertexColors:true,roughness:.78,side:T.DoubleSide});
  m.userData.softSun=true;
  m.onBeforeCompile=s=>{
    s.vertexShader="attribute float finish; varying float medium; varying vec3 plank;\n"+s.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nmedium=finish;plank=position;");
    s.fragmentShader="varying float medium; varying vec3 plank;\n"+s.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      float pores=sampledDiffuseColor.r;
      float timber=step(.5,medium)*(1.-step(1.5,medium));
      float trim=step(1.5,medium)*(1.-step(2.5,medium));
      float stone=step(2.5,medium);
      float ash=clamp(.41+.86*pores,.32,1.21);
      float stain=texture2D(map,plank.xz*3.35+plank.y*1.42).r;
      float mineral=clamp(.69+.51*stain+.24*(pores-.44),.54,1.23);
      float reach=max(abs(plank.z),dot(abs(plank.xz),vec2(.8660254,.5)));
      float shelf=1.-smoothstep(.386,.571,reach);
      float reveal=1.-smoothstep(.0,.064,abs(mod(plank.y-1.492+.2265,.453)-.2265));
      float corner=step(1.44,plank.y)*(1.-step(2.418,plank.y))*shelf;
      diffuseColor.rgb=mix(vec3(mineral),vec3(ash,ash*.97,ash*.91),timber)*
        (1.-corner*(.09+.34*reveal))*(.61+.39*smoothstep(.0,.132,plank.y));
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.82-.14*timber-.49*trim-.08*stone+.19*(.52-pores),.27,.91);
    `).replace("#include <metalnessmap_fragment>",`
      #include <metalnessmap_fragment>
      metalnessFactor=.58*trim;
    `);
  };
  const house=new T.Mesh(g,m);materials.push(m);
  house.name="garden-dovecote";house.position.set(cx,0,cz);
  return house;
}
