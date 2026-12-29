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
    // A lightly dithered spare channel for shoreline contact. This is
    // sampled in pool coordinates, independent of the travelling ripples.
    bytes[b+3]=8*rand();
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
    field:{value:noise},seconds:clock,nearDetail:{value:1}};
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
      uniform float seconds,nearDetail;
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
    // Subdivide just the sector under the impact. The two end triangles
    // remain fans so that neither bank has a T junction or an alpha seam.
    let prev;
    for(let i=0;i<=sections;i++){
      const angle=mix(left.angle,right.angle+tau,i/sections);
      const rings=cos(angle)<-.56?10:0;
      const spoke=[0];
      for(let j=0;j<=rings;j++){
        const r=rings?.35+.65*j/rings:1;
        const x=7.6*r*cos(angle),z=5.8*r*sin(angle);
        const fall=hypot(x+5-.32*sin(z*2.2),max(0,abs(z)-1.76));
        const lift=j!==rings?max(0,1-fall/2.55)**2:0;
        spoke.push(p.length/3);
        p.push(-62+x,10,-67+z);d.push(0,0,-lift,0);
      }
      if(i){
        const n=spoke.length-1,m=prev.length-1;
        if(n===m)for(let j=1;j<=n;j++){
          idx.push(prev[j-1],spoke[j],prev[j]);
          if(j>1)idx.push(prev[j-1],spoke[j-1],spoke[j]);
        }
        else if(n===1)for(let j=1;j<=m;j++)idx.push(prev[j-1],spoke[1],prev[j]);
        else for(let j=1;j<=n;j++)idx.push(spoke[j-1],spoke[j],prev[1]);
      }
      prev=spoke;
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
      // Distance to the impact line, which spans the pool rather than
      // a point splash at the centre. Sweep the foam away from the cliff.
      vec2 impact=at+vec2(67.,67.);
      vec2 delta=impact-vec2(.32*sin(impact.y*2.2),clamp(impact.y,-1.79,1.89)*.85);
      float radius=length(delta),wake=1.-smoothstep(.4,4.7,radius);
      vec2 outward=delta/max(.18,radius);

      vec4 roll=texture2D(field,vec2(impact.y*.41,radius*.4-seconds*.35)+.12*sin(impact.xy));
      float crest=radius*13.-seconds*6.7+5.*roll.r;
      vec2 ripple=outward*(sin(crest)+.42*sin(1.73*crest+impact.y*.9))*wake;
      vec2 run=vec2(vData.y*1.4,vData.z-seconds*1.38);
      vec4 current=texture2D(field,run*vec2(.58,.27));
      vec4 wave=texture2D(field,at*.37+seconds*vec2(-.072,.025));
      vec4 detail=texture2D(field,at.yx*1.23-seconds*.11);
      vec2 slope=mix((wave.gb-.5)*(.30+wake)+.115*ripple,(current.gb-.5)*.74,stream)
                 +(detail.bg-.5)*(.19+.13*wake);
      vec3 up=normalize(vec3(slope.x,1.,slope.y)+stream*vData.w*vec3(.24,0.,.32));
      vec3 ray=reflect(-eye,up);
      float fresnel=.024+.945*pow(1.-max(0.,dot(up,eye)),4.2);
      float bank=mix(length((at+vec2(62.,67.))/vec2(7.6,5.8)),abs(vData.y),stream);
      float shade=1.-smoothstep(.57,1.1,bank)*.65;
      // Reflect the opposite cliff, the bright plume and the strip of sky
      // above the rim. All three highlights track the visitor's direction.
      vec3 hit=vLocal+ray*max(0.,(vLocal.x+68.)/max(.001,-ray.x));
      float cliff=(1.-smoothstep(-.3,.01,ray.x))*(1.-smoothstep(38.,48.,hit.y));
      float veil=cliff*(1.-smoothstep(.3,3.2,abs(hit.z+67.)));
      vec3 reflection=mix(vec3(.033,.069,.056)*diffuse,gardenSky,
                       (1.-cliff)*smoothstep(.01,.68,ray.y));
      // Reflect the bright falling channels with dark gaps in between.
      // Their footprint in the reflection widens towards the observer.
      float channels=texture2D(field,vec2(hit.z*.59,(hit.y+seconds*7.)*.046)).r;
      reflection+=diffuse*((.14+.66*smoothstep(.29,.63,channels))*veil+.043*wave.r);
      vec3 bed=mix(vec3(.011,.052,.048),vec3(.071,.162,.126),.62*stream+.62*wave.r);
      bed+=sun*.08*pow(detail.r*1.27,4.);
      rgb=mix(bed*shade*diffuse,reflection,fresnel);
      rgb+=sun*2.8*pow(max(0.,dot(gardenRay,ray)),170.);
      float rim=radius+.76*(.54-wave.r)+1.25*(.5-roll.r)+.38*(.51-detail.r);
      float froth=1.-smoothstep(.1,1.72,rim);
      float lace=roll.r+.60*(detail.r-.49)+.24*(wave.g-.5)+.065*sin(crest);
      float filigree=(1.-smoothstep(.35,4.26,rim))*smoothstep(.51,.72,lace);
      float flecks=smoothstep(.33,.71,detail.b*.38+detail.r*.67);
      float wash=mix(.13,flecks,.75)*wake;
      float whitewater=smoothstep(.52,.77,current.r+.32*(detail.r-.5)+.09*abs(vData.y));
      float bubbles=mix(froth*(.44+.36*flecks)+filigree*.73+wash*.2,.84*whitewater,stream);
      float contact=texture2D(field,(at+vec2(72.,82.))/32.).a;
      float fringe=smoothstep(.27,.76,contact)*(1.-smoothstep(.79,1.,contact));
      bubbles+=fringe*smoothstep(.49,.75,detail.r+.12*sin(crest))*(.22+.44*stream);
      rgb=mix(rgb,(diffuse+.28*sun)*(.17+.48*detail.r+.45*roll.r+.18*detail.g),clamp(bubbles,0.,1.));
      rgb*=1.-.73*smoothstep(.04,1.,contact);
    `,{motion:`
      vec3 p=position;
      if(data.z<0.){
        vec2 at=p.xz+vec2(67.);
        float distanceOut=length(vec2(at.x,max(0.,abs(at.y)-1.76)));
        vec4 surge=texture2D(field,vec2(at.y*.35,distanceOut*.41-seconds*.35));
        p.y-=data.z*(.22+.61*(surge.r-.38)+.17*surge.g);
      }
      vLocal=p;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    `});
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
    // Project the wet footprint of each stone into a 32 m square. The
    // filtered edge supplies contact shadow, meniscus and flecks of foam.
    function footprint(x,z,rx,rz){
      const pixels=noise.image.data,cx=(x+72)*4-.5,cz=(z+82)*4-.5;
      const dx=rx*4+.73,dz=rz*4+.73;
      for(let j=max(0,Math.ceil(cz-dz*1.5));j<=min(127,cz+dz*1.5);j++){
        for(let i=max(0,Math.ceil(cx-dx*1.5));i<=min(127,cx+dx*1.5);i++){
          const radius=hypot((i-cx)/dx,(j-cz)/dz);
          const index=(j*128+i)*4+3;
          pixels[index]=max(pixels[index],min(255,(1.42-radius)*283));
        }
      }
    }
    function lump(x,y,z,rx,ry,rz,wet=10){
      const phi=rand()*tau,tilt=(rand()-.5)*.55,value=.64+rand()*.68;
      if(wet<10&&mountainFloor(x,z,-max(rx,rz)*1.45)!==null)return;
      if(abs(y-wet)<ry)footprint(x,z,rx,rz);
      const first=p.length/3;
      for(const k of triangles)indices.push(k+first);
      for(let i=0;i<vertices.length;i+=3){
        const a=vertices[i],b=vertices[i+1],c=vertices[i+2];
        const k=1+.13*sin(7*a+5*b+phi)*cos(c*6+phi)+.07*sin(9*c-4*b);
        const dx=(a*k+b*tilt)*rx,dz=c*k*rz;
        const h=(max(-.78,min(.81,b+.15*a-.12*c))*k+.06*sin(a*5+c*4+phi));
        p.push(x+dx,y+h*ry,z+dz+dx*.2*sin(phi));
        // Store the worn stone normal, weighted by albedo, in the spare
        // components. The +2 distinguishes stones from the sheer cliff.
        const nx=a/rx,ny=(b-.11*a+.1*c)/ry,nz=c/rz;
        const scale=value/hypot(nx,ny,nz);
        d.push(nx*scale,ny*scale,wet,2+nz*scale);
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
    // Exposed teeth of the spillway keep the head of each chute distinct.
    const nextSeed=seed;
    for(const [z,w,h] of [[-69.24,.35,.79],[-68.11,.21,.34],[-67.45,.34,.67],
      [-66.38,.24,.44],[-65.7,.28,.53],[-64.76,.46,.74]]){
      lump(-74.17,43.13,z,.65,h,w,43.5);
    }
    seed=nextSeed;
    mesh("wet-cliff-and-bank-stones",p,d,indices,`
      vec3 normal=normalize(cross(dFdx(vLocal),dFdy(vLocal)));
      float value=vData.x;
      if(vData.w>.5){
        vec3 worn=vec3(vData.xy,vData.w-2.);
        value=length(worn);
        normal=normalize(mix(normal,worn/max(.01,value),.68));
      }
      // Cross-cut the strata. Sampling only the bedding plane smears
      // every grain into stripes on faces nearly parallel to its axis.
      vec2 st=vec2(vLocal.z+vLocal.x*.83,vLocal.y-.12*vLocal.z+.16*vLocal.x);
      vec2 cut=vec2(vLocal.x-.82*vLocal.z,vLocal.z+.32*vLocal.y);
      vec4 crack=texture2D(field,st*.29);
      vec4 grain=texture2D(field,cut*vec2(1.63,2.22)+crack.r*.3);
      vec4 layer=texture2D(field,st*vec2(.16,.94)+crack.r*.14);
      vec4 chips=texture2D(field,st*vec2(3.29,3.9)+layer.r*.52+grain.r*.15);
      normal=normalize(normal+vec3(grain.gb-.5,crack.g-.5)*.51+(chips.rgb-.5)*.47);
      float sky=max(0.,normal.y),top=smoothstep(-.8,.74,vData.y);
      float wet=max(1.-smoothstep(0.,.45,vLocal.y-vData.z),
                    1.-smoothstep(1.,5.,abs(vLocal.z+67.)+crack.r*2.));
      float moss=smoothstep(.48,.69,crack.r+.13*sky+.20*(grain.g-.5)+.15*(chips.g-.5));
      float strata=.25+.65*layer.r+.46*grain.r+.32*grain.b;
      float fault=abs(.8*layer.r+.22*crack.r+.27*grain.r-.63);
      strata*=.67+.4*smoothstep(.001,.044,fault);
      strata*=.72+.49*crack.r+.27*chips.g;
      strata*=(1.-.59*smoothstep(.57,.72,layer.r+.26*(grain.r-.49)))*(.55+.93*chips.r);
      vec3 base=mix(vec3(.167,.158,.14),vec3(.068,.105,.045),moss);
      base*=strata*value*(1.-.51*wet)*(.47+.53*top);
      rgb=base*(diffuse*(.39+.35*sky)+sun*max(0.,dot(normal,gardenRay)));
      vec3 ray=reflect(-eye,normal);
      float open=smoothstep(.04,.7,ray.y);
      float film=wet*(1.-moss*.5)*smoothstep(.31,.55,grain.r+.19*(chips.r-.5));
      rgb+=gardenSky*film*(.045+.23*pow(1.-max(0.,dot(eye,normal)),3.))*open;
      rgb+=sun*.52*film*pow(max(0.,dot(gardenRay,ray)),53.);
    `);
  }
  rocks();

  // Each channel has a fixed launch point. Carry the time of release
  // rather than a vertical UV so the texture accelerates with the water.
  const jets=[];
  function waterfall(){
    const p=[],d=[],idx=[];
    for(let i=0;i<12;i++){
      const side=(i-5.5)/5.5,phase=rand()*tau;
      const x=-74.08+.18*sin(i*2.8),z=-67+side*2.15+.065*cos(phase*3);
      const y=43.46+.12*sin(i*.84)+.047*cos(i*1.76);
      const drop=sqrt((y-10)/4.905);
      const spread=.42*side+rand()-.5;
      const run=-67-x+.36*sin((z+spread+67)*2.2)+.94*(rand()-.5);
      // Fuller channels alternate with thin trails below protruding ribs.
      const size=[.43,.85,1,.84,.32,.71,1,.95,.8,.4,.74,.39][i];
      const width=.15+size*.22+.042*rand(),scale=1.1+rand()*.32;
      jets.push({x,y,z,run,spread,width,life:drop});
      for(let j=-13;j<=48;j++){
        const t=(j<0?j*2.2:j)/48,age=max(0,t)*drop;
        const reach=max(0,t),flaring=reach*reach;
        for(let q=0;q<=4;q++){
          const u=q*.5-1,k=p.length/3;
          const edge=u*width*(1+.9*flaring);
          p.push(x+run*t-.17*u*u+.045*sin(u*3.+phase),
                 y-4.905*age*age+.05*min(0,t)*sin(phase),
                 z+spread*reach+edge);
          d.push(u,t*drop,phase,scale);
          if(j>-13&&q)idx.push(k,k-5,k-1,k-1,k-5,k-6);
        }
      }
    }
    mesh("falling-rivulets",p,d,idx,`
      float u=vData.x,age=vData.y,phase=vData.z;
      float travel=age-seconds;
      float broken=smoothstep(.25,2.5,age);
      // Short coherent packets leave the edge together. As drag breaks
      // them apart, coarse curls and then fine bubbles overtake the strands.
      vec2 uv=vec2(u*.31+phase,travel*vData.w);
      vec4 fold=texture2D(field,uv*vec2(.71,.32)+phase);
      uv.x+=(fold.r-.5)*(.13+.21*broken);
      uv.y+=fold.g*.029+.13*broken*(fold.r-.5);
      vec4 froth=texture2D(field,uv*vec2(.74,2.16));
      float packet=smoothstep(.24,.70,froth.r+.27*(froth.g-.5));
      float loosen=broken*(.54+.42*packet);
      vec2 churn=loosen*vec2(.9,1.24)*(froth.rg-.5);
      vec4 thread=texture2D(field,uv*vec2(4.37,3.64)+froth.r*.11+churn);
      vec4 fines=texture2D(field,uv*vec2(12.21,7.82)+thread.r*.41+churn);
      float edge=abs(u)+(.5-fold.r)*.67+(.52-froth.r)*(.52+.87*broken);
      edge+=.39*(.5-thread.r)+.31*(.53-fines.r)+.49*broken*(.56-packet);
      float aerated=smoothstep(-.09,.72,age+.38*(froth.r-.48));
      float density=.32*thread.r+.21*fines.r+.31*froth.r+.16*fold.r;
      density+=.19*broken*(packet-.54)+.06*(phase*.159-.5);
      float strand=smoothstep(.24+.11*broken,.59,density+.07*(fines.g-.5));
      float rim=1.-smoothstep(.22,1.,edge);
      opacity=rim*mix(.96,.07+.93*strand,aerated)*(1.-.19*broken);
      opacity*=mix(1.,smoothstep(.23,.51,density+.17*(fines.b-.42)),broken);
      opacity*=1.-smoothstep(.88,1.,abs(u));
      // Join the rising spray gradually; a hard cut at water height
      // leaves an implausibly straight line when seen from near the bank.
      opacity*=.55+.45*smoothstep(9.8,10.65,vLocal.y+.94*(froth.r-.52));
      float under=smoothstep(.21,.52,density-.071*edge);
      float bend=smoothstep(.22,.78,density+froth.g*.14-.09);
      float foam=smoothstep(.28,.69,density+.081*(thread.g-.54)+.065*age);
      vec3 body=mix(vec3(.045,.142,.14),vec3(.48,.68,.68),under*.68+bend*.17);
      rgb=mix(body,vec3(.78,.88,.91),foam*(.42+.58*aerated));
      float facing=clamp(.59+.31*u*gardenRay.z+.49*(froth.g-.5)+.16*sin(phase),0.,1.);
      float shadow=.53+.41*smoothstep(.16,.78,fold.r)+.18*under;
      rgb*=mix(.62,1.09,bend)*shadow*(diffuse*.91+sun*(.08+facing*.42));
      rgb+=sun*.36*pow(max(0.,fines.b),6.)*strand;
    `,{alpha:true,motion:`
      vec3 p=position;
      float t=max(0.,data.y);
      float travel=data.y-seconds;
      vec2 bend=texture2D(field,vec2(data.z,travel*.34)).rg-.5;
      vec2 flutter=texture2D(field,vec2(data.z+data.x*.14,travel*.81)).rb-.5;
      // The launch velocity fixes the mean footprint. Shear and the
      // outward drift of the entrained air broaden it towards the pool.
      p.xz+=(bend*.58+flutter*.28)*t+vec2(.04*data.x,.025*data.x)*t*t;
      vLocal=p;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    `});
  }
  waterfall();

  // Airborne spray and rebounding drops share the same release points as
  // the water channels. A negative radius denotes detached falling drops.
  function spray(){
    const p=[],d=[],idx=[],corners=[];
    const oldSeed=seed;
    function quad(x,y,z,a,b,c,r){
      const k=p.length/3;
      for(const u of [-1,1])for(const v of [-1,1]){
        p.push(x,y,z);corners.push(u,v);
        d.push(a,b,c,r);
      }
      idx.push(k,k+1,k+2,k+1,k+3,k+2);
    }
    for(let i=0;i<405;i++){
      const mist=i<55,phase=rand(),heading=tau*rand();
      const life=mist?2.8+rand()*2.4:.21+rand()*.81;
      const radius=mist?.76+1.36*rand():.01+.041*rand();
      const jet=jets[i%jets.length];
      const x=jet.x+jet.run+(rand()-.5)*.56,z=jet.z+jet.spread+(rand()-.5)*jet.width*2;
      quad(x,10,z,phase,heading,life,radius);
    }
    const plantSeed=seed;
    seed=oldSeed;
    for(let i=0;i<809;i++){
      const jet=jets[i%jets.length];
      const x=jet.x,z=jet.z+jet.width*(rand()-.5)*1.8;
      const drift=.55+2.45*rand();
      const angle=rand()*tau;
      quad(x,jet.y,z,rand(),(jet.run+drift*cos(angle))/jet.life,
        (jet.spread+drift*sin(angle))/jet.life,-(.013+.035*rand()));
    }
    seed=plantSeed;
    const plume=mesh("plume-and-droplets",p,d,idx,`
      float radius=length(vFlow);
      if(vData.w>.5){
        vec4 vapor=texture2D(field,vFlow*.37+vData.y+seconds*vec2(.014,-.057));
        float puff=1.-smoothstep(.12,1.,radius+(.51-vapor.r)*.76);
        float erode=1.-smoothstep(.69,.98,radius);
        opacity=puff*erode*.16*sin(3.14159*vData.x)*(.50+vapor.r);
      }else{
        float glint=smoothstep(.55,.97,sin(vData.y*82.+vData.x*21.));
        opacity=(.41+.36*glint)*(1.-smoothstep(.04,.96,radius))*sin(3.14159*vData.x);
      }
      opacity*=nearDetail;
      rgb=(diffuse+.19*sun)*vec3(.83,.94,1.);
    `,{alpha:true,extra:corners,motion:`
      vec3 p=position;
      float size=data.w;
      vec2 extent;
      if(size<0.){
        float life=sqrt((p.y-10.)/4.905);
        float age=fract(seconds/life+data.x),t=age*life;
        vData.x=age;
        p.xz+=data.yz*t;
        p.y-=4.905*t*t;
        extent=-size*vec2(1.+age*.25,1.+age*2.2);
      }else{
        float age=fract(seconds/data.z+data.x),t=age*data.z;
        vData.x=age;
        vec2 dir=vec2(cos(data.y),sin(data.y));
        if(size>.5){
          p.xz+=dir*t*.57+vec2(.47,.071)*t;
          p.y+=t*(1.27+.62*dir.y);
          size*=.62+1.29*age;
          extent=vec2(size);
        }else{
          p.xz+=(dir*1.88+vec2(1.15,0.))*t;
          p.y+=4.905*t*(data.z-t);
          extent=size*vec2(1.,1.+abs(age-.5)*2.3);
        }
      }
      vLocal=p;
      vec4 view=modelViewMatrix*vec4(p,1.);
      view.xy+=flow*extent;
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
      if(u>nearDetail*(vData.w>.5?mix(.81,.13+.93*split,detail):1.))discard;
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
    // Fade sub-pixel spray and leaf edges before culling their draws.
    uniforms.nearDetail.value=min(1,max(0,(80*80-distance)/(80*80-64*64)));
    plume.visible=plants.visible=uniforms.nearDetail.value>0;
    if(group.visible&&!reduced&&previous!==undefined)clock.value+=min(100,max(0,now-previous))*.001;
    previous=now;
  };
}
