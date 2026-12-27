import {bankFlora,bankSoil} from "./bank-flora.js?v=estate174";
import {stream} from "./perimeter-garden.js?v=estate174";

// Shoreline sedges. Each bank is a cullable batch of tufts; the leaf
// ribbons and the sprays of seed are actual geometry from every angle.
export function streamGrasses(T,root,{materials,daylight,ground,trees}){
  bankFlora(T,root,{materials,daylight,ground,trees});
  let seed=59147;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const {sin,cos,PI}=Math;
  const vertices=[],vein=[],index=[];
  function point(x,y,z,side,tone,seedHead=0){
    vertices.push(x,y,z);
    vein.push(side,tone,seedHead);
  }
  // Leaves emerge upright and their tips bend out under their own weight.
  // A small twist exposes alternating bright and shaded faces in the wind.
  for(let i=0;i<17;i++){
    const angle=i*2.4+.37*rand(),spread=rand(),turn=rand()-.5;
    const height=.83+.27*rand()-.30*spread,reach=.14+.46*spread;
    const width=.006+.007*rand(),tone=rand();
    const segments=spread>.54?4:3;
    for(let j=0;j<=segments;j++){
      const t=j/segments,r=(.018+.63*t*t+.352*t)*reach+.036*t;
      const x=r*cos(angle),z=r*sin(angle),y=t*height*(1.36-.36*t)-.26*spread*t*t*t;
      const w=width*(1-.71*t*t),bearing=angle+turn*t*2.2;
      const k=vertices.length/3;
      if(j===segments){
        point(x,y,z,0,tone);
        index.push(k-2,k-1,k);
      }else{
        for(const side of [-1,1])point(x+side*w*sin(bearing),y+side*w*turn*t,z-side*w*cos(bearing),side,tone);
        if(j>0)index.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
  }
  // A fine, nodding panicle. The branchlets share the bend of the culm.
  function axis(y){
    const i=Math.floor(y/.312),a=.312*i,b=a+.312;
    return .14*(a*a+(a+b)*(y-a));
  }
  for(let i=0;i<5;i++){
    const y=i*.312,k=vertices.length/3;
    for(const side of [-1,1])point(axis(y),y,side*.004,side,.65,1);
    if(i)index.push(k-2,k-1,k,k,k-1,k+1);
  }
  for(let i=0;i<22;i++){
    const y=.998+i*.011,x=axis(y),a=i*2.4,r=(.03+rand()*.045)*(1-i/23);
    const k=vertices.length/3;
    point(x,y,0,0,.5,1);
    const l=rand(),rise=.066+rand()*.023;
    for(const d of [-1,1]){
      point(x+.016+r*.44*cos(a)-d*.0029*sin(a),y+rise*.57,r*.47*sin(a)+d*.0029*cos(a),d,l,2);
    }
    point(x+.037+r*cos(a),y+rise,r*sin(a),0,rand(),2);
    index.push(k,k+1,k+2,k+2,k+1,k+3);
  }

  const m=new T.ShaderMaterial({
    uniforms:daylight.uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 vein;
      attribute vec4 tuft,habit;
      attribute float rank;
      uniform vec4 parkWind,gardenWeather;
      uniform vec3 gardenRay,gardenSun,gardenLeaf;
      uniform float gardenSunPower,gardenAmbient,gardenNight;
      varying vec3 pigment;
      void main(){
        vec3 v=position;
        float blade=v.y;
        if(vein.z>.5) v*=habit.w;
        vec2 radial=mat2(habit.x,habit.y,-habit.y,habit.x)*v.xz;
        vec2 p=tuft.xz+radial;
        float phase=dot(parkWind.xy,p)*1.51-parkWind.w*2.03;
        float strand=mix(vein.y,.65,step(.5,vein.z));
        float gust=.37+.54*sin(phase)+.28*sin(1.76*phase+.77*p.y+strand);
        vec2 lean=.09*habit.xy+vec2(.062*sin(p.y*.94),.051*sin(p.x*1.5));
        v.xz=radial+(lean+parkWind.xy*(parkWind.z*gust*.145))*v.y*v.y;
        // Dense foreground, sparse undergrowth at the tree line.
        float range=length((modelViewMatrix*vec4(tuft.xyz,1.)).xyz);
        float cover=1.-.89*smoothstep(7.,23.,range);
        vec3 tip=tuft.xyz+tuft.w*v*smoothstep(rank-.09,rank,cover);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(tip,1.);

        float sky=smoothstep(.02,1.12,blade);
        vec2 tangent=radial/max(.01,length(radial));
        float broad=abs(dot(tangent,gardenRay.xz));
        float glint=.22+.42*broad+.18*sin(vein.y*19.+habit.y*3.+vein.x*1.45+.26*gust);
        float seed=smoothstep(.81,1.24,blade)*step(.5,vein.z);
        vec3 reed=mix(vec3(.037,.074,.027),vec3(.137,.144,.050),habit.z);
        reed*=mix(vec3(1.),gardenLeaf/max(.035,dot(gardenLeaf,vec3(.21,.72,.07))),.27);
        reed=mix(reed,vec3(.252,.162,.048),smoothstep(.71,1.,vein.y*habit.z)*sky);
        reed=mix(reed,vec3(.50,.387,.19),seed);
        reed=mix(reed,vec3(.52,.57,.60),gardenWeather.z*sky*.72);
        float through=dot(gardenRay.xz,radial);
        vec3 sun=gardenSun*gardenSunPower*(.25+.33*glint+.32*through);
        float shade=.28+.72*sky;
        vec3 day=reed*(.75*gardenAmbient+sun)*shade;
        vec3 moon=mix(vec3(.009,.022,.016),vec3(.023,.043,.061),sky*glint);
        moon+=vec3(.032,.044,.057)*seed+vec3(.004,.004,.002)*habit.z;
        pigment=mix(day,moon*shade,gardenNight)*(.55+.64*vein.y+.21*glint);
      }`,
    fragmentShader:`
      varying vec3 pigment;
      void main(){
        gl_FragColor=vec4(pigment,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  materials.push(m);
  for(const east of [true,false]){
    const tufts=[],habits=[],bounds=new T.Box3();
    const step=east?.252:.315;
    const trunks=trees.filter(o=>o.x>9 && o.x<29 && o.z< -21 && o.z> -34);
    for(let u=east?19.65:11.54;u<(east?28.91:16.38);u+=step){
      for(let v=-31.77;v< -22.51;v+=step){
        const x=u+rand()*step,z=v+rand()*step;
        const [centre,radius]=stream(x);
        const edge=Math.max(Math.abs(x-18)-8.2,Math.abs(z-centre)-radius);
        const drift=.5+.28*sin(2.8*x+1.4*z)+.22*sin(3.74*z-1.72*x);
        // A continuous apron of grass fans out uphill on the outer bank.
        const field=east && x>24.34 && z> -29.47 && z< -22.42 &&
          z< -23.56+.72*(x-24.34)+.4*drift && x<28.16+drift;
        if(edge<.015 || (!field && edge>.56+1.32*drift))continue;
        if(rand()>(field?.79:.41)+drift)continue;
        if(trunks.some(o=>(o.x-x)**2+(o.z-z)**2<.18))continue;
        if((x-21.51)**2+(z+29.72)**2<.5 || (x-14.37)**2+(z+29.68)**2<.39 ||
          (x-12.95)**2+(z+24.29)**2<.51)continue;
        const y=bankSoil(ground,x,z)-.039;
        // Leave a low lip where the stream meets the timber pavilion.
        const near=Math.hypot(x-23.25,z+22.4);
        const high=east?T.MathUtils.smoothstep(x,19.7,24.94)*T.MathUtils.smoothstep(near,.97,3.75):.16;
        const h=(.48+high*.48+.36*drift)*(.69+.39*rand())*(.78+.22*T.MathUtils.smoothstep(edge,.04,.64));
        tufts.push(x,y,z,h);
        const a=2*PI*rand(),flower=rand()<.31*drift+.09 ? .84+.21*rand() : 0;
        habits.push(cos(a),sin(a),.47*rand()+.53*drift,flower);
        bounds.expandByPoint(new T.Vector3(x,y,z));
      }
    }
    // Interleave locations so that distant views may drop the same
    // scattered fraction of both banks as the vertex shader fades.
    const count=tufts.length/4,ranks=new Float32Array(count);
    for(let i=count-1;i>=0;i--){
      const j=Math.floor(rand()*(i+1));
      ranks[i]=(i+1)/count;
      for(const data of [tufts,habits])for(let k=0;k<4;k++){
        const a=4*i+k,b=4*j+k,temp=data[a];
        data[a]=data[b];data[b]=temp;
      }
    }
    const geo=new T.InstancedBufferGeometry();
    geo.setAttribute("rank",new T.InstancedBufferAttribute(ranks,1));
    geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute("vein",new T.Float32BufferAttribute(vein,3));
    geo.setAttribute("tuft",new T.InstancedBufferAttribute(new Float32Array(tufts),4));
    geo.setAttribute("habit",new T.InstancedBufferAttribute(new Float32Array(habits),4));
    geo.setIndex(index);geo.instanceCount=count;
    // Include wind travel and seed heads when culling an entire bank.
    bounds.max.y+=1.85;
    geo.boundingSphere=bounds.expandByScalar(.85).getBoundingSphere(new T.Sphere());
    const plants=new T.Mesh(geo,m);
    plants.name=east?"rill-sedge-east":"rill-sedge-west";
    plants.userData.decorative=true;
    plants.raycast=()=>{};
    const eye=new T.Vector3(),centre=new T.Vector3();
    plants.onBeforeRender=(renderer,scene,camera)=>{
      eye.setFromMatrixPosition(camera.matrixWorld);
      centre.copy(geo.boundingSphere.center).applyMatrix4(plants.matrixWorld);
      const distance=eye.distanceTo(centre)-geo.boundingSphere.radius;
      const cover=1-.89*T.MathUtils.smoothstep(distance,7,23);
      geo.instanceCount=Math.min(count,Math.ceil(count*(cover+.09)));
    };
    root.add(plants);
  }
}
