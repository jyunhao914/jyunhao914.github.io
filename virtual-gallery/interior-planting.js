import {planterAtlas} from "./flora-atlas.js?v=alive137";
// Project the foliage into a coarse local light volume. Each blade contributes
// its area once regardless of tessellation. Propagate the ceiling aperture
// downwards, widening the penumbra with distance. Bake into vertex tint once,
// independent of the room shadow pass or the architectural AO atlas.
function canopy(p,c,blades){
  const n=24,layer=n*n,field=new Float32Array(layer*42);
  const cell=x=>Math.max(1,Math.min(n-2,Math.floor(12+x*17)));
  const level=y=>Math.max(0,Math.min(41,Math.floor(y*17)));
  for(const [first,last] of blades){
    for(let i=first+9;i<last;i+=9){
      // Each row stores edge, midrib and edge, three components each.
      const dx=p[i+3]-p[i-6],dy=p[i+4]-p[i-5],dz=p[i+5]-p[i-4];
      const area=Math.hypot(dx,dz,.48*dy)*Math.hypot(p[i+6]-p[i],p[i+8]-p[i+2]);
      const k=cell(p[i+3])+n*cell(p[i+5])+layer*level(p[i+4]);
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
    const a=.27+.77/(1+field[k]);
    c[i]*=a;c[i+1]*=.04+.96*a;c[i+2]*=.12+.88*a;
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
  // Ceramic foot, thrown body, turned lip, recessed soil.
  vessel([[.163,0,.3],[.164,.032,.43],[.187,.036,.5],[.195,.048,.74],[.233,.264,.89],
    [.238,.372,1],[.237,.432,1],[.235,.437,1.35],[.218,.437,1.12],[.215,.428,.68],[.214,.393,.27]],tall?0xa09687:0x796e60);
  vessel([[.215,.394,.6],[.16,.398,1],[.001,.40,.63]],0x46372a,-1);
  const up=v(0,1,0);
  function twig(a,b,r,tip){
    const along=b.clone().sub(a).normalize(),u=along.clone().cross(v(.92,0,.38)).normalize(),w=u.clone().cross(along);
    const start=p.length/3;
    const bark=new T.Color(tip<.003?0x746c3f:0x69503b);
    for(const [center,radius] of [[a,r],[b,tip]])for(let i=0;i<=6;i++){
      const angle=i*tau/6;
      vert(center.clone().addScaledVector(u,radius*Math.cos(angle)).addScaledVector(w,radius*Math.sin(angle)),
        bark.clone().multiplyScalar(.74+.47*random()),i/6,center.y);
    }
    stitch(start,6);
    // Close the last node of a shoot, behind the youngest leaf.
    if(tip<.001)for(let i=1;i<5;i++)idx.push(start+7,start+7+i,start+8+i);
  }
  const blades=[];
  function leaf(origin,a,length,width,lift,bend,ficus,age){
    const out=polar(a,length,0),axis=polar(a+Math.PI/2,1,0);
    const tilt=(random()-.5)*1.32,curl=(random()-.5)*width*1.6;
    const twist=(random()-.5)*1.36,phase=random()*tau,drop=.06+.22*random();
    const colour=new T.Color(ficus?0x2e552a:0x2b5337)
      .lerp(new T.Color(ficus?0xb7c968:0x91ad51),age*age*.64)
      .multiplyScalar(.76+.43*random());
    // Three vertices across free enough triangles to round out the ficus
    // silhouette. The frame follows the tangent even on near-vertical leaves.
    const segments=ficus?8:15,first=p.length;
    for(let j=0;j<=segments;j++){
      const t=j/segments,s=Math.sin(t*Math.PI);
      const span=width*Math.pow(Math.max(.004,s),ficus?.61:.72)*(1+(ficus?.26:.14)*(.5-t));
      const centre=origin.clone().addScaledVector(out,t).addScaledVector(axis,curl*t*t);
      centre.y+=length*t*(lift-t*(bend+t*drop));
      const roll=tilt+twist*t+.17*Math.sin(phase+t*7);
      const normal=out.clone().multiplyScalar((-lift+2*bend*t+3*drop*t*t)/length).add(up).normalize();
      const offset=p.length/3;
      for(const d of [-1,0,1]){
        const side=d*span*(1+.06*d*Math.sin(t*14+phase));
        const point=centre.clone().addScaledVector(axis,side*Math.cos(roll));
        point.addScaledVector(normal,side*Math.sin(roll)+Math.abs(side)*(.29*(1-2*t)+.14*Math.sin(phase+1.5*d+13*t)));
        vert(point,colour.clone().multiplyScalar((d===0?1.08:.96)*(.69+.36*t)),d,t,(ficus?2:3)+.82*age);
      }
      if(j)stitch(offset-3,2);
    }
    blades.push([first,p.length]);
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
        const angle=b+m*2.38+random()*.81,root=mid.clone().lerp(end,m*.49),tip=root.clone().add(polar(angle,.108,.045+random()*.103));
        twig(root,tip,.0027,.0009);
        for(let n=0;n<4;n++){
          const age=.43*n/3+.57*random();
          leaf(root.clone().lerp(tip,n*.33),angle+(.73+random()*.69)*(n%2===0?1:-1),
            .094+.064*random(),.025+random()*.013,.46+random()*.89+.23*age,.76+random()*.53,true,age);
        }
      }
    }
  }
  // A top dressing of tumbled grit over the recessed soil.
  for(let i=0;i<74;i++){
    const a=i*2.4,r=.19*Math.sqrt(random()),centre=polar(a,r,.400-.014*r);
    const size=.007+.013*random(),stone=new T.Color(0x73624b).multiplyScalar(.36+1.32*random());
    const start=p.length/3;
    vert(centre.clone().addScaledVector(up,size*.64),stone,0,0,-1);
    for(let j=0;j<5;j++){
      const edge=polar(a+j*tau/5,size*(.74+.5*random()),-.004).add(centre);
      vert(edge,stone.clone().multiplyScalar(.37),0,0,-1);
      idx.push(start,start+1+(j+1)%5,start+1+j);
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
      float blade=step(1.5,finishCoord.z);
      float broad=step(2.91,finishCoord.z);
      float ware=step(.5,finishCoord.z)-blade;
      float earth=1.-step(-.5,finishCoord.z);
      float wood=1.-earth-ware-blade;
      float age=max(0.,finishCoord.z-2.-broad);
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
      float edge=1.-smoothstep(.006,.021+fwidth(u),u);
      float phase=(v-(.107+.063*age)*u+.034*u*u+.006*mottling+step(0.,finishCoord.x)*.025)*(65.+age*22.);
      float bias=cos(phase);
      float stria=sin((u-.17*t)*40.+6.*mottling)*fine;
      float rib=pow(max(0.,bias),14.)*(1.-smoothstep(.35,3.,fwidth(phase)));
      float margin=smoothstep(.87,1.,u);
      vec3 leaf=mix(vec3(1.),frond.rgb*1.32,frond.a*.72);
      leaf*=.92+.11*edge+.24*rib+.14*mottling+.121*(fleck-.5)-.12*u+.026*stria;
      // Young growth has a paler rib, transparent margin and amber drip tip.
      leaf+=vec3(.48,.33,.18)*(edge*(1.-.64*t)+margin*.27+smoothstep(.91,1.,t));
      diffuseColor.rgb*=mix(vec3(1.),leaf,blade);
      diffuseColor.rgb+=blade*vec3(.041,.046,.018)*edge*(1.-t);
      float furrow=finishCoord.x*6.283185*53.;
      float flute=cos(furrow)*(1.-smoothstep(.55,3.14,fwidth(furrow)));
      float wheel=sin(v*1040.+mottling*.81)*(1.-smoothstep(.35,3.,fwidth(v)*1040.));
      float lip=smoothstep(.41,.435,v);
      float oxide=smoothstep(.80,.96,fleck);
      diffuseColor.rgb*=1.+ware*(.069*flute+.022*wheel-.29*oxide+.175*(fleck-.5)
          +.16*(mottling-.5)-.25*smoothstep(.29,.43,v)+.24*lip);
      diffuseColor.rgb*=1.+earth*(.91*(fleck-.5)+.51*(mottling-.5))
          +wood*(.39*(fleck-.5)+.33*(mottling-.5));
      float radius=length(localLeaf.xz);
      float bed=smoothstep(.043,.13,radius)*(1.-smoothstep(.18,.213,radius));
      diffuseColor.rgb*=1.-earth*.58*(1.-bed);
      diffuseColor.rgb+=earth*vec3(.047,.055,.011)*smoothstep(.55,.81,mottling)*bed*fleck;
      diffuseColor.rgb*=1.-.38*wood*(1.-smoothstep(.396,.456,v));
    `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
      roughnessFactor=.79-.22*ware-.28*blade+.13*(mottling-.5)-.09*lip*ware;
    `).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      // Millimetre-scale folds bend the ceiling highlight around the midrib.
      float height=blade*(.00044*edge+.00025*rib+.00007*stria)
            +ware*(.00034*flute+.00010*wheel-.00027*oxide)+earth*.0013*fleck;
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
        (.092+ware*.04+blade*mix(vec3(.50,.49,.26),vec3(.22,.28,.29),wrap));
      // A thin waxy cuticle reflects more of the bright ceiling at
      // grazing angles. Preserve the room lights and shadow masks.
      reflectedLight.indirectSpecular+=wax*vec3(.54,.62,.63)*
        (.003+.058*grazing*grazing*grazing)*(.74+.21*bias+.38*fleck);
      reflectedLight.directSpecular*=.26+.27*blade;
      reflectedLight.indirectSpecular*=.82;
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
