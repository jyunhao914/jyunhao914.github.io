import {creek,mountainFloor} from "./mountain-land.js?v=cliff185";

const {PI,sin,cos,abs,sqrt,hypot,min,max}=Math;
const tau=PI*2;
const mix=(a,b,t)=>a+t*(b-a);

// A small periodic height field. Keep its two slopes in GB so that both
// the stream and the pool can perturb reflections with one texture fetch.
function turbulence(T,rand){
  const n=128,field=new Float32Array(n*n),bytes=new Uint8Array(n*n*4);
  const ease=x=>x*x*(3-2*x);
  for(let cells=4,weight=.45;cells<=n;cells*=2,weight*=.58){
    const a=Float32Array.from({length:cells*cells},rand),mask=cells-1;
    for(let j=0;j<n;j++){
      const y=j*cells/n,row=(y|0)*cells,next=(((y|0)+1)&mask)*cells;
      for(let i=0;i<n;i++){
        const x=i*cells/n,l=x|0,r=(l+1)&mask,t=ease(x-l);
        field[j*n+i]+=weight*mix(mix(a[row+l],a[row+r],t),mix(a[next+l],a[next+r],t),ease(y-(y|0)));
      }
    }
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const p=j*n+i,b=4*p;
    const slope=d=>max(0,min(255,128+740*d));
    bytes[b]=255*field[p];
    bytes[b+1]=slope(field[j*n+(i+1)%n]-field[j*n+(i+n-1)%n]);
    bytes[b+2]=slope(field[((j+1)%n)*n+i]-field[((j+n-1)%n)*n+i]);
    bytes[b+3]=255*rand();
  }
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export function mountainFalls(T,root,{daylight,materials,textures,height}){
  let seed=17121;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const group=new T.Group(),noise=turbulence(T,rand),clock={value:0};
  group.name="mountain-cascade";root.add(group);textures.push(noise);
  const {gardenSky,gardenRay,gardenSun,gardenSunPower,gardenNight,gardenAmbient}=daylight.uniforms;
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),gardenSky,gardenRay,gardenSun,gardenSunPower,gardenNight,gardenAmbient,
    field:{value:noise},seconds:clock};
  const vertex=`
    vec3 p=position;
    vLocal=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  `;
  function mesh(name,positions,info,indices,fragment,{motion=vertex,alpha=false,extra}={}){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute("data",new T.Float32BufferAttribute(info,4));
    if(extra)geometry.setAttribute("flow",new T.Float32BufferAttribute(extra,2));
    if(indices)geometry.setIndex(indices);
    const shared=`
      varying vec3 vLocal,vEye;
      varying vec4 vData;
      uniform float seconds;
      uniform sampler2D field;
    `;
    const material=new T.ShaderMaterial({
      uniforms,fog:true,transparent:alpha,depthWrite:!alpha,side:T.DoubleSide,
      vertexShader:shared+`
        #include <fog_pars_vertex>
        attribute vec4 data;
        ${extra?"attribute vec2 flow;varying vec2 vFlow;":""}
        void main(){
          vData=data;
          ${extra?"vFlow=flow;":""}
          ${motion}
          #ifdef USE_FOG
            vFogDepth=gl_Position.w;
          #endif
          vEye=cameraPosition-(modelMatrix*vec4(vLocal,1.)).xyz;
        }
      `,
      fragmentShader:shared+`
        #include <fog_pars_fragment>
        ${extra?"varying vec2 vFlow;":""}
        uniform vec3 gardenSky,gardenRay,gardenSun;
        uniform float gardenSunPower,gardenNight,gardenAmbient;
        void main(){
          vec3 eye=normalize(vEye);
          vec3 diffuse=mix(vec3(.85,.94,1.),vec3(.28,.45,.78),gardenNight)*gardenAmbient;
          vec3 sun=gardenSun*gardenSunPower;
          float opacity=1.;
          vec3 rgb;
          ${fragment}
          gl_FragColor=vec4(rgb,opacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `
    });
    material.forceSinglePass=true;
    const obj=new T.Mesh(geometry,material);
    obj.name=name;
    group.add(obj);materials.push(material);
    return obj;
  }

  function channel(t,side){
    const [x,y,z]=creek(t);
    const a=creek(max(t-.001,0)),b=creek(min(t+.001,1));
    const dx=b[0]-a[0],dz=b[2]-a[2],width=(1.4+.038*sin(24*t))*side/hypot(dx,dz);
    return [x-width*dz,y,z+width*dx];
  }

  // Cut the ellipse at the two banks. The last chord of the fan is also
  // the first row of the stream; no intersecting transparent water layers.
  function outlet(side){
    let lo=0,hi=.45;
    for(let i=0;i<16;i++){
      const t=(lo+hi)*.5,[x,,z]=channel(t,side);
      if(hypot((x+62)/7.6,(z+67)/5.8)<1)lo=t;else hi=t;
    }
    const [x,,z]=channel(hi,side);
    return {x,z,t:hi,angle:Math.atan2((z+67)/5.8,(x+62)/7.6)};
  }
  const left=outlet(1),right=outlet(-1),mouth=(left.t+right.t)/2;
  function surface(){
    const p=[-62,10,-67],d=[0,0,0,0],idx=[];
    const sections=84,cols=8,rows=64;
    for(let i=0;i<=sections;i++){
      const angle=mix(left.angle,right.angle+tau,i/sections);
      p.push(-62+7.6*cos(angle),10,-67+5.8*sin(angle));d.push(0,0,0,0);
      if(i)idx.push(0,i+1,i);
    }
    for(let j=0;j<=rows;j++){
      const f=j/rows,blend=min(1,f*9);
      for(let i=0;i<=cols;i++){
        const u=i/cols,side=u*2-1;
        const t=mix(mix(right.t,left.t,u),1,f);
        const [x,y,z]=channel(t,side);
        const k=p.length/3;
        // The tail of the brook passes underneath the stair stringer.
        const floor=mountainFloor(x,z,-.18);
        const level=floor===null?y:min(y,floor-.28);
        p.push(mix(mix(right.x,left.x,u),x,blend),mix(10,level,blend),mix(mix(right.z,left.z,u),z,blend));
        d.push(blend,side,t*20,t);
        if(!j&&i)idx.push(0,k,k-1);
        if(i&&j)idx.push(k,k-1,k-cols-2,k,k-cols-2,k-cols-1);
      }
    }
    mesh("plunge-pool-and-brook",p,d,idx,`
      float stream=vData.x;
      vec2 at=vLocal.xz;
      vec2 delta=(at+vec2(67.,67.))*vec2(1.,.61);
      float radius=length(delta),wake=1.-smoothstep(.4,4.7,radius);
      vec2 ripple=normalize(delta+vec2(.001))*sin(radius*13.-seconds*6.7)*wake;
      vec2 run=vec2(vData.y*1.4,vData.z-seconds*1.38);
      vec4 current=texture2D(field,run*vec2(.58,.27));
      vec4 wave=texture2D(field,at*.37+seconds*vec2(-.072,.025));
      vec4 detail=texture2D(field,at.yx*1.23-seconds*.11);
      vec2 slope=mix((wave.gb-.5)*(.35+wake)+.09*ripple,(current.gb-.5)*.74,stream)
                 +(detail.bg-.5)*.21;
      vec3 up=normalize(vec3(slope.x,1.,slope.y)+stream*vData.w*vec3(.24,0.,.32));
      vec3 ray=reflect(-eye,up);
      float fresnel=.06+.83*pow(1.-max(0.,dot(up,eye)),4.);
      float bank=mix(length((at+vec2(62.,67.))/vec2(7.6,5.8)),abs(vData.y),stream);
      float shade=1.-smoothstep(.57,1.1,bank)*.65;
      // Reflect the opposite cliff, the bright plume and the strip of sky
      // above the rim. All three highlights track the visitor's direction.
      vec3 hit=vLocal+ray*max(0.,(vLocal.x+68.)/max(.001,-ray.x));
      float cliff=(1.-smoothstep(-.3,.01,ray.x))*(1.-smoothstep(38.,48.,hit.y));
      float veil=cliff*(1.-smoothstep(.3,3.2,abs(hit.z+67.)));
      vec3 reflection=mix(vec3(.033,.069,.056)*diffuse,gardenSky,
                       (1.-cliff)*smoothstep(.01,.68,ray.y));
      reflection+=diffuse*(.48*veil+.046*wave.r);
      vec3 bed=mix(vec3(.012,.099,.092),vec3(.092,.174,.123),.67*stream+.7*wave.r);
      bed+=sun*.08*pow(detail.r*1.27,4.);
      rgb=mix(bed*shade*diffuse,reflection,fresnel);
      rgb+=sun*2.8*pow(max(0.,dot(gardenRay,ray)),170.);
      float froth=1.-smoothstep(.7,2.5,radius+1.8*(.53-wave.r));
      float whitewater=smoothstep(.52,.77,current.r+.32*(detail.r-.5)+.09*abs(vData.y));
      float bubbles=mix(froth+.32*wake*(.5+.5*ripple.x),.84*whitewater,stream);
      rgb=mix(rgb,(diffuse+.33*sun)*(.52+.45*detail.r),clamp(bubbles,0.,1.));
    `);
  }
  surface();

  // The same irregular, split strata continue from the lip to the water
  // line. Bake the shapes into one mesh instead of drawing a mesh per rock.
  const ledges=[];
  function rocks(){
    const p=[],d=[],indices=[],stone=new T.IcosahedronGeometry(1,1);
    const vertices=[],triangles=[],unique=new Map();
    const source=stone.attributes.position.array;
    for(let i=0;i<source.length;i+=3){
      const key=source.slice(i,i+3).join();
      if(!unique.has(key)){
        unique.set(key,vertices.length/3);
        vertices.push(source[i],source[i+1],source[i+2]);
      }
      triangles.push(unique.get(key));
    }
    stone.dispose();
    function lump(x,y,z,rx,ry,rz,wet=10){
      const phi=rand()*tau,tilt=(rand()-.5)*.55,value=.64+rand()*.68;
      if(wet<10&&mountainFloor(x,z,-max(rx,rz)*1.45)!==null)return;
      const first=p.length/3;
      for(const k of triangles)indices.push(k+first);
      for(let i=0;i<vertices.length;i+=3){
        const a=vertices[i],b=vertices[i+1],c=vertices[i+2];
        const k=1+.13*sin(7*a+5*b+phi)*cos(c*6+phi)+.07*sin(9*c-4*b);
        const dx=(a*k+b*tilt)*rx,dz=c*k*rz;
        const h=(max(-.78,min(.81,b+.15*a-.12*c))*k+.06*sin(a*5+c*4+phi));
        p.push(x+dx,y+h*ry,z+dz+dx*.2*sin(phi));
        d.push(value,h,wet,phi);
      }
    }
    // Continuous relief following the actual escarpment. Vertical joints
    // in the basalt are offset by shallow, oblique sediment seams.
    const cols=80,rows=78;
    for(let i=0;i<=cols;i++){
      const z=-79+24*i/cols,dist=abs(z+67);
      const lip=height(-74.4,z),edge=min(1,max(0,(dist-8)/4));
      for(let j=0;j<=rows;j++){
        const t=j/rows;
        const y=mix(8,lip-.08,t);
        const u=z-.078*y+.19*sin(z+y*.45)+.06*cos(y*1.37);
        const v=y+.21*z+.47*sin(z*.67+y*.07);
        const facet=sin(u*1.73)+.41*sin(u*4.12+1.25)+.28*sin(u*8.3-v*.31);
        const fracture=sin(v*1.71+sin(u*.35))+.24*sin(v*4.7+u);
        const fissure=max(0,1-abs(fracture+.6)*3);
        const depth=2.16+facet*.58+.29*fracture-.22*fissure+.38*sin(z*.65+y*.54)+.21*rand();
        const clearance=min(1,max(0,(dist-2.9)/1.42));
        const x=-71-3.45*t+(mix(depth*.39,depth,clearance)-4.4*edge)*min(1,6*(1-t));
        p.push(x,y+.17*rand(),z+.14*(rand()-.5));
        d.push(.96-.42*fissure,.6*facet+.27*fracture,10,0);
        if(dist>3.2&&dist<10&&depth>1.92&&facet>0&&j>6&&fracture>.43)ledges.push([x,y,z]);
      }
    }
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const a=i*(rows+1)+j,b=a+rows+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
    for(let i=0;i<38;i++){
      const z=-67+(i%2?-1:1)*(2.6+rand()*6.2),x=-69.6+rand()*2.75;
      const s=.41+1.2*rand();
      lump(x,max(9.8,height(x,z)),z,s,1.12*s,s*.88);
    }
    for(let i=0;i<21;i++){
      const z=-67+(i%2?-1:1)*(2.25+rand()*1.74),x=-77.35+rand()*3.25;
      const s=.3+.79*rand();
      lump(x,height(x,z),z,s,s*.84,s*.69,43.5);
    }
    for(let i=0;i<63;i++){
      const a=mix(left.angle+.06,right.angle+tau-.06,(i+rand())/63);
      const r=.9+.11*rand(),x=-62+7.6*cos(a)*r,z=-67+5.8*sin(a)*r;
      const s=.16+rand()**2*.73;
      lump(x,max(9.95,min(height(x,z),10.18)),z,s,s*(.5+rand()*.49),s*.86);
    }
    for(let i=0;i<109;i++){
      const t=mix(mouth+.035,1,rand()),hand=i%2?-1:1;
      const [x,y,z]=channel(t,hand*(.55+.46*rand()));
      const s=.13+.44*rand()**2;
      lump(x,max(y-.11,min(height(x,z)-.08,y+.08)),z,s*1.16,s,s,y);
    }
    for(let i=0;i<22;i++){
      const [x,y,z]=channel(.95+.05*rand(),rand()*2-1);
      lump(x,y-.12,z,.34+rand()*.47,.38+rand()*.6,.33+rand()*.55,y);
    }
    mesh("wet-cliff-and-bank-stones",p,d,indices,`
      vec3 normal=normalize(cross(dFdx(vLocal),dFdy(vLocal)));
      vec2 st=vec2(vLocal.z+vLocal.x*.83,vLocal.y-.12*vLocal.z+.16*vLocal.x);
      vec4 crack=texture2D(field,st*.29);
      vec4 grain=texture2D(field,st*vec2(1.45,2.34)+crack.r*.3);
      vec4 layer=texture2D(field,st*vec2(.16,.94)+crack.r*.14);
      vec4 chips=texture2D(field,st*vec2(3.29,3.9)+layer.r*.52);
      normal=normalize(normal+vec3(grain.gb-.5,crack.g-.5)*.51+(chips.rgb-.5)*.47);
      float sky=max(0.,normal.y),top=smoothstep(-.8,.74,vData.y);
      float wet=max(1.-smoothstep(0.,.45,vLocal.y-vData.z),
                    1.-smoothstep(1.,5.,abs(vLocal.z+67.)+crack.r*2.));
      float moss=smoothstep(.48,.69,crack.r+.14*sky+.26*(grain.a-.5));
      float strata=.25+.65*layer.r+.46*grain.r+.32*grain.a;
      strata*=(1.-.7*smoothstep(.57,.72,layer.r))*(.67+.69*chips.r);
      vec3 base=mix(vec3(.167,.158,.14),vec3(.068,.105,.045),moss);
      base*=strata*vData.x*(1.-.42*wet)*(.47+.53*top);
      rgb=base*(diffuse*(.39+.35*sky)+sun*max(0.,dot(normal,gardenRay)));
      rgb+=gardenSky*.081*wet*pow(1.-max(0.,dot(eye,normal)),3.);
    `);
  }
  rocks();

  // Time of flight (not height) is the lengthwise texture coordinate.
  // Each rivulet speeds up under gravity and separates as drag disperses it.
  function waterfall(){
    const p=[],d=[],idx=[];
    const drop=sqrt(2*33.5/9.81);
    for(let i=0;i<12;i++){
      const side=(i-5.5)/5.5,offset=side*2.15,phase=rand()*tau;
      const run=5.75+rand()*2.15,spread=.8*side+rand()-.5;
      const width=.32+.28*rand(),speed=1.8+rand();
      for(let j=-13;j<=48;j++){
        const travel=j<0?j*2.2:j,t=max(0,travel/48),age=t*drop;
        for(let q=0;q<=4;q++){
          const u=q*.5-1,k=p.length/3;
          const z=-67+offset+spread*t+u*width*(1+1.35*t*t);
          p.push(-74.15+run*travel/48+.074*sin(8*z+phase)-.12*u*u,43.5-4.905*age*age,z);
          d.push(u,travel*drop/48,phase,speed);
          if(j>-13&&q)idx.push(k,k-5,k-1,k-1,k-5,k-6);
        }
      }
    }
    mesh("falling-rivulets",p,d,idx,`
      float u=vData.x,age=vData.y,phase=vData.z;
      vec2 advect=vec2(u*.28+phase,(age-seconds)*vData.w);
      vec4 froth=texture2D(field,advect);
      vec4 thread=texture2D(field,advect*vec2(5.3,1.53)+froth.r*.21);
      vec4 filaments=texture2D(field,advect*vec2(16.,2.7)+thread.r*.13);
      float broken=smoothstep(.16,2.35,age);
      float edge=abs(u)+(.5-froth.r)*(.52+broken);
      float density=thread.r*.44+filaments.r*.33+froth.r*.23;
      opacity=(1.-smoothstep(.29,1.,edge))*smoothstep(.12+.21*broken,.57,density);
      float bright=.39+.64*density+.14*cos(phase);
      rgb=mix(vec3(.11,.27,.28),vec3(.81,.93,.98),
              smoothstep(.15,.75,density+.08*age-.2*edge));
      rgb=mix(vec3(.045,.18,.16),rgb,smoothstep(-.24,.25,age));
      rgb*=bright*(diffuse+.29*sun);
    `,{alpha:true,motion:`
      vec3 p=position;
      float age=max(0.,data.y);
      vec2 drift=texture2D(field,vec2(data.z,(age-seconds)*.56)).gb-.5;
      p.xz+=drift*age*.36;
      p.z+=.055*age*age*sin(.95*seconds+data.z);
      vLocal=p;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    `});
  }
  waterfall();

  // Rebounding drops and slower advected spray share one instanced-looking
  // batch. Billboards have world-space diameters on every screen density.
  function spray(){
    const p=[],d=[],idx=[],corners=[];
    for(let i=0;i<405;i++){
      const mist=i<55,phase=rand(),heading=tau*rand();
      const life=mist?2.8+rand()*2.4:.21+rand()*.81;
      const radius=mist?.68+1.57*rand():.012+.059*rand();
      const x=-67+rand()*1.7-.76,z=-67+rand()*5.6-2.8;
      const k=p.length/3;
      for(const u of [-1,1])for(const v of [-1,1]){
        p.push(x,10,z);corners.push(u,v);
        d.push(phase,heading,life,radius);
      }
      idx.push(k,k+1,k+2,k+1,k+3,k+2);
    }
    const plume=mesh("plume-and-droplets",p,d,idx,`
      float radius=length(vFlow);
      float cloud=step(.5,vData.w);
      float vapor=texture2D(field,vFlow*.46+vData.y+seconds*vec2(.014,-.057)).r;
      float puff=1.-smoothstep(.06,1.,radius+(.51-vapor)*.65);
      opacity=mix(.76*(1.-smoothstep(.04,.88,radius)),puff*.31,cloud)*sin(3.14159*vData.x);
      rgb=(diffuse+.19*sun)*vec3(.83,.94,1.);
    `,{alpha:true,extra:corners,motion:`
      float age=fract(seconds/data.z+data.x),t=age*data.z;
      vData.x=age;
      vec3 p=position;
      vec2 dir=vec2(cos(data.y),sin(data.y));
      float size=data.w;
      if(size>.5){
        p.xz+=dir*t*.63+vec2(.63,.07)*t;
        p.y+=t*(.69+.29*dir.y);
        size*=.78+.89*age;
      }else{
        p.xz+=dir*t*2.7;
        p.y+=4.905*t*(data.z-t);
      }
      vLocal=p;
      vec4 view=modelViewMatrix*vec4(p,1.);
      view.xy+=flow*size;
      gl_Position=projectionMatrix*view;
    `});
    plume.geometry.computeBoundingSphere();
    plume.geometry.boundingSphere.radius+=11;
    return plume;
  }
  // Arching sedges around the banks and fern rosettes in damp fissures.
  // Anchor ledge plants to the displaced rock vertices, not to the slope
  // concealed behind them. The base of every leaf stays fixed in the wind.
  function undergrowth(){
    const p=[],d=[],indices=[];
    function clump(x,y,z,span,onWall){
      const phase=tau*rand(),fern=onWall||rand()<.53;
      if(!onWall&&mountainFloor(x,z,-span)!==null)return;
      for(let i=0;i<9;i++){
        const angle=onWall?(rand()-.5)*2.84:phase+i*2.4;
        const dx=cos(angle),dz=sin(angle),reach=span*(.42+rand()*.59);
        const lift=span*(.63+rand()*.6),fall=span*(.5+.68*rand()+(onWall?.48:0));
        const tone=.66+rand()*.65;
        for(let j=0;j<=4;j++){
          const t=j/4,r=t*reach;
          const w=(.09+.91*sin(PI*t)**.72)*span*(fern?.12:.045);
          const k=p.length/3;
          for(const u of [-1,1]){
            p.push(x+dx*r-dz*u*w,y+t*(lift-fall*t),z+dz*r+dx*u*w);
            d.push(u,t,tone,fern?1:0);
          }
          if(j)indices.push(k,k-2,k-1,k,k-1,k+1);
        }
      }
    }
    if(ledges.length)for(let i=0;i<109;i++){
      const [x,y,z]=ledges[Math.floor(rand()*ledges.length)];
      clump(x-.12,y,z,.52+.92*rand(),true);
    }
    for(let i=0;i<52;i++){
      const a=mix(left.angle+.12,right.angle+tau-.12,rand());
      const r=1+.12*rand(),x=-62+7.6*cos(a)*r,z=-67+5.8*sin(a)*r;
      clump(x,height(x,z)-.13,z,.39+rand()*.69,false);
    }
    for(let i=0;i<89;i++){
      const [x,,z]=channel(mix(mouth,1,rand()),(i%2?-1:1)*(.86+.43*rand()));
      clump(x,height(x,z)-.12,z,.26+rand()*.56,false);
    }
    return mesh("cliff-ferns-and-sedges",p,d,indices,`
      float u=abs(vData.x),v=vData.y;
      float lobe=fract(v*13.-u*.78);
      float split=smoothstep(.04,.14,lobe)*(1.-smoothstep(.57,.99,lobe));
      float detail=1.-smoothstep(12.,29.,length(vEye));
      if(vData.w>.5&&u>mix(.81,.13+.93*split,detail))discard;
      vec3 green=mix(vec3(.028,.059,.016),vec3(.136,.217,.056),v);
      green+=vec3(.04,.06,.018)*(1.-smoothstep(0.,.14,u));
      rgb=green*(.85*diffuse+.47*sun)*vData.z*(.59+.31*u+.16*split);
    `,{motion:`
      vec3 p=position;
      p.xz+=vec2(.028,-.024)*data.y*data.y*sin(p.x*.9+p.z+.3*p.y+seconds*2.);
      vLocal=p;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    `});
  }
  const plume=spray(),plants=undergrowth();
  let previous;
  return (eye,now,reduced)=>{
    const dx=eye.x-root.position.x+64,dz=eye.z-root.position.z+67;
    const distance=dx*dx+dz*dz+(eye.y-19)**2;
    group.visible=distance<170*170;
    plume.visible=plants.visible=distance<80*80;
    if(group.visible&&!reduced&&previous!==undefined)clock.value+=min(100,max(0,now-previous))*.001;
    previous=now;
  };
}
