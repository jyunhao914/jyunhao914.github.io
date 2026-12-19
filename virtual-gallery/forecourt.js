import {stream} from "./perimeter-garden.js?v=orbit116";
// Ground-cover ribbons follow the actual banks and stone pool. One opaque
// double-sided mesh uses the same light, season and weather as the lawn.
export function plantGarden(T,root,materials,daylight,rand) {
  const vertices=[],tints=[],indices=[],bends=[];
  const base=new T.Color(0x34412a),tip=new T.Color(0xa4a45f),bract=new T.Color(0xc3ab72);
  const hue=new T.Color();
  const ground=(x,z)=>-.09+T.MathUtils.smoothstep(Math.max(x-3.86,-9.42-x),0,4.2)
    *T.MathUtils.smoothstep(z,.8,4.8)*(.31+.17*Math.cos(z*.33+x*.22)+.14*Math.sin(x*.50-z*.19));
  function tuft(x,z,scale,y=ground(x,z),stems=15){
    const start=rand()*6.28,vigor=.53+.68*rand();
    for(let i=0;i<stems;i++){
      const a=start+i*2.4+rand()*.37,c=Math.cos(a),s=Math.sin(a);
      const arch=rand(),lean=scale*(.17+.72*arch),h=scale*(.55+rand()*.69)*(1.-arch*.37);
      const thick=scale*(.022+.036*rand()),tone=(.57+.65*rand())*vigor;
      const X=x+.15*scale*c,Z=z+.15*scale*s;
      const first=vertices.length/3;
      for(let k=0;k<=3;k++){
        const t=k/3,w=thick*(1.-t*t*.987),r=lean*t*(.27+.73*t);
        const xx=X+c*r,yy=y-.045+h*t*(1.41-(arch*.80+.16)*t),zz=Z+s*r;
        bends.push(t*t,t*t);
        vertices.push(xx+s*w,yy,zz-c*w,xx-s*w,yy,zz+c*w);
        hue.copy(base).lerp(i%17===0?bract:tip,t*t*.78).multiplyScalar(tone*(.23+.77*t));
        tints.push(hue.r,hue.g,hue.b,hue.r*1.17,hue.g*1.13,hue.b);
        const j=first+k*2;
        if(k<3)indices.push(j,j+1,j+2,j+1,j+3,j+2);
      }
    }
  }
  for(let i=0;i<116;i++)tuft(-14.3+rand()*8.1,2.08+rand()*.79,.69+rand()*.72);
  for(let i=0;i<122;i++)tuft(-9.31-rand()*1.94,3.42+rand()*10.75,.46+rand()*.62);
  for(let i=0;i<65;i++)tuft(7.48+rand()*3.09,-.52+.55*rand(),.33+rand()*.35,.31);
  for(let i=0;i<112;i++){
    const z=4.48+rand()*11.8;
    tuft(4.83+z*.435+.94*rand()+.35*Math.sin(z*1.16),z,.26+.43*rand());
  }
  for(let side of [-1,1]){
    for(let i=0;i<64;i++)tuft(side*(3.19+rand()*2.02),3.92+rand()*.95,.34+rand()*.37);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.setAttribute("color",new T.Float32BufferAttribute(tints,3));
  g.setAttribute("pliancy",new T.Float32BufferAttribute(bends,1));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,daylight.uniforms);
    shader.vertexShader="attribute float pliancy; uniform vec4 parkWind;\n"+shader.vertexShader
      .replace("#include <begin_vertex>",`#include <begin_vertex>
        float u=dot(parkWind.xy,position.xz), t=parkWind.w;
        float gust=.045+.056*sin(1.3*u-2.18*t)+.018*cos(4.39*t-2.3*u);
        transformed.xz+=parkWind.xy*(pliancy*gust*parkWind.z);
        transformed.y-=pliancy*gust*gust*.82;
      `);
    shader.fragmentShader="uniform vec3 gardenLeaf;uniform vec4 gardenWeather;uniform float gardenNight;\n"+shader.fragmentShader
      .replace("#include <color_fragment>",`#include <color_fragment>
        vec3 leaf=gardenLeaf/max(.08,dot(gardenLeaf,vec3(.21,.72,.07)));
        diffuseColor.rgb*=mix(vec3(1.),leaf,.39);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.65,.60),gardenWeather.z*.37);
      `)
      .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.48,.46,.30)*(.80-.57*gardenNight);
      `);
  };
  materials.push(m);
  const grasses=new T.Mesh(g,m);
  grasses.name="garden-sedges";
  grasses.raycast=()=>{};
  root.add(grasses);
}

// Low plantings grow in drifts around path bends, among tree roots and at the
// waterline. One folded blade mesh per habit, instanced with individual heights
// and tones. Root occlusion is combined into the garden's baked light field.

export function plantBanks(T,root,materials,daylight,ground,trees,parkShadows) {
  const roots=[],rushes=[],ferns=[],petals=[];
  let seed=3928;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function sprig(x,z,size,rush=false,bloom=false){
    const radial=Math.hypot(Math.max(0,Math.abs(x)-15),Math.max(0,z-14.5,-52-z));
    if(Math.abs(radial-3)<1.34+size*.35 || (z>16 && Math.abs(x+2.37)<1.48+size*.41))return;
    const y=ground(x,z);
    const stem=[x,y-.04,z,size,rand()*6.283];
    if(y<-.49)return;
    (rush?rushes:ferns).push(stem);
    if(bloom)petals.push(stem);
    roots.push([x,z,size*(rush?.57:.95)]);
  }
  function drift(x,z,rx,rz,size,num,flowers=false){
    for(let i=0;i<num;i++){
      const a=i*2.4,r=Math.sqrt(rand());
      const u=x+Math.cos(a)*r*rx,v=z+Math.sin(a)*r*rz;
      sprig(u,v,size*(1.23-.55*r+.41*rand()),false,flowers && rand()<.25);
    }
  }
  for(const side of [-1,1]){
    // Irregular masses of flags, unplanted breaks for open views over the fish.
    for(let i=0;i<152;i++){
      const x=9.94+16.1*rand();
      if(Math.abs(x-18)<1.42)continue;
      const [mid,r]=stream(x);
      const z=mid+side*(r+.14+.65*rand());
      const vigor=.45+.22*Math.sin(x*2.45*side)+.16*Math.sin(5*x+.9*side);
      if(rand()<.65)sprig(x,z,vigor+.17,true,rand()<.22);
      else sprig(x,z+.2*side,.26+vigor*.53);
    }
    for(const x of [10.16,25.9])drift(x,-27.04,.82,1.55,.57,20,true);
    // Plant just behind the stone seats and around the outer curve of the walk.
    for(const z of [-46,-16,8])drift(side*21.51,z,.84,2.65,.67,22,true);
    for(const [x,z] of [[18.5,-55.7],[18.5,18.36]])drift(side*x,z,1.85,1.64,.69,24);
  }
  // Narrow borders set the buildings into their terraces. Leave the first
  // 58 cm at the base of each facade clear as a mineral splash strip.
  for(const [x,z,rx,rz,h,n] of [
    [-13.99,-9.42,.53,3.59,.5,24],[-14.02,-19.54,.47,2.81,.48,21],
    [11.92,-12.55,.83,4.73,.61,38],[8.01,-22.94,.58,4.56,.45,27],
    [-3.52,-26.6,.52,4.19,.6,27],[-4.8,-36.36,3.89,.7,.56,21],
    [-12.75,-40.83,.74,3.12,.54,22],[10.95,-45.48,.82,4.25,.46,23],
    [-8.27,-50.9,3.19,.69,.5,22],[6.02,-50.8,3.46,.61,.51,28]
  ])drift(x,z,rx,rz,h,n,true);
  for(const {x,z} of trees) {
    if(Math.abs(x)<21 && z> -58 && z<21 || Math.abs(x)>32 || z< -69 || z>32)continue;
    drift(x,z,1.35+rand(),1.55+rand(),.6+rand()*.63,6+Math.floor(rand()*5));
  }
  // Vertices along the midrib form actual planes facing different
  // directions, so the understory keeps its volume in a bird's-eye view.
  function bed(items,style){
    const vertices=[],colors=[],hinge=[],faces=[];
    function leaf(x,y,z,light,flex){
      vertices.push(x,y,z);colors.push(light,light,light);hinge.push(flex);
    }
    const flowers=style==="blossom",rush=style==="iris";
    const count=flowers?5:rush?14:9;
    if(flowers){
      for(let i=0;i<3;i++){
        const a=i*2.0944,x=.009*Math.cos(a),z=.009*Math.sin(a);
        leaf(x,0,z,.09,0);leaf(x,.821,z,.22,.61);
        colors.splice(-6,6,.05,.16,.04,.22,.41,.14);
        const k=2*i,l=(k+2)%6;
        faces.push(k,k+1,l,l,k+1,l+1);
      }
    }
    for(let n=0;n<count;n++){
      const a=n*2.4,c=Math.cos(a),s=Math.sin(a),first=hinge.length;
      const reach=flowers?.087:rush?.14+rand()*.34:.29+rand()*.31;
      const high=flowers?.82:rush?.73+rand()*.45:.47+rand()*.39;
      const bend=rush?.36:.61+.19*rand();
      const width=flowers?.03:rush?.025:.078;
      const light=flowers?1.3:1.1+.56*rand();
      for(let j=0;j<=3;j++){
        const t=j/3,r=reach*t+.09*(flowers?0:1);
        const w=width*(.06+Math.sin(t*3.07));
        const y=high*(flowers?1+.08*t:t*(1.3-bend*t));
        const flex=flowers?.61:t*t*.48;
        const col=flowers?light*(.49+.54*t):light*(.23+1.17*t);
        leaf(r*c-w*s,y,r*s+w*c,col,flex);
        leaf(r*c+w*s,y+.54*w,r*s-w*c,col*.72,flex);
        if(j) {
          const u=first+j*2;
          faces.push(u-2,u-1,u,u-1,u+1,u);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.setAttribute("flex",new T.Float32BufferAttribute(hinge,1));
    g.setIndex(faces);g.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,daylight.uniforms);
      shader.uniforms.borderShadows=parkShadows;
      shader.vertexShader="uniform sampler2D borderShadows;uniform float gardenNight;attribute float flex;uniform vec4 parkWind; uniform vec3 gardenLeaf;\n"+shader.vertexShader
        .replace("#include <begin_vertex>",`#include <begin_vertex>
          float u=dot(instanceMatrix[3].xz,parkWind.xy),t=parkWind.w;
          float gust=.047+.044*sin(1.3*u-2.18*t)+.019*cos(4.39*t-2.3*u);
          transformed.xz+=parkWind.xy*(flex*gust*parkWind.z);`)
        .replace("#include <color_vertex>",`#include <color_vertex>
          vec3 season=gardenLeaf/max(.06,dot(gardenLeaf,vec3(.21,.72,.07)));
          vColor.rgb=mix(vColor.rgb,season*dot(vColor.rgb,vec3(.21,.72,.07)),${flowers?"0.0":".38"});
          float lamp=texture2D(borderShadows,(instanceMatrix[3].xz+vec2(64.,83.))/128.).b;
          vColor.rgb*=1.+gardenNight*(.69+lamp*vec3(6.4,4.3,1.8));`);
    };
    mat.customProgramCacheKey=()=>"border-"+style;
    const mesh=new T.InstancedMesh(g,mat,items.length),pose=new T.Object3D();
    const tone=new T.Color();
    for(const [i,[x,y,z,s,a]] of items.entries()){
      pose.position.set(x,y,z);pose.rotation.y=a;pose.scale.set(s,s,s);
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
      tone.setHex(flowers?(i%3?0xefeadf:0x8572ae):rush?0x919e45:0x748c49);
      if(!flowers)tone.lerp(new T.Color(0x2b4029),rand()*.78);
      mesh.setColorAt(i,tone);
    }
    mesh.name="bank-"+style;mesh.raycast=()=>{};
    root.add(mesh);materials.push(mat);
  }
  bed(ferns,"broadleaf");bed(rushes,"iris");bed(petals,"blossom");
  return roots;
}
