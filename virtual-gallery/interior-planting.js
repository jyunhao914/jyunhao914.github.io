import {planterAtlas} from "./flora-atlas.js?v=blend135";
// A fine-branched ficus and an understorey of cast-iron plants. Every blade
// curves away from a real petiole. The ribs and veins share a single draw.
export function planter(T,parent,x,y,z,seed=33,scale=1,tall=true){
  const group=new T.Group();group.position.set(x,y,z);group.scale.setScalar(scale);
  group.name="indoor-garden";parent.add(group);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const v=(...args)=>new T.Vector3(...args),tau=2*Math.PI;
  const polar=(a,r,h)=>v(Math.cos(a)*r,h,Math.sin(a)*r);
  const p=[],c=[],idx=[],surface=[];
  function vert(point,col,u=0,t=0,kind=0){
    p.push(...point.toArray());c.push(...col.toArray());surface.push(u,t,kind);
  }
  function stitch(first,sides){
    for(let j=0;j<sides;j++){
      const a=first+j,b=a+sides+1;
      idx.push(a,b,a+1,b,b+1,a+1);
    }
  }
  function vessel(profile,base){
    for(let i=0;i<profile.length;i++){
      const [r,h,k]=profile[i],start=p.length/3;
      for(let j=0;j<=52;j++){
        const a=tau*j/52;
        vert(polar(a,r,h),new T.Color(base).multiplyScalar(k*(.975+.045*random())),j/52,h,1);
      }
      if(i)stitch(start-53,52);
    }
  }
  // Ceramic foot, thrown body, turned lip, recessed soil.
  vessel([[.163,0,.3],[.164,.032,.43],[.187,.036,.5],[.195,.048,.74],[.233,.264,.89],
    [.238,.372,1],[.237,.432,1],[.235,.437,1.35],[.218,.437,1.12],[.215,.428,.68],[.214,.393,.27]],tall?0x928577:0x63594b);
  vessel([[.215,.394,.6],[.16,.398,1],[.001,.40,.63]],0x372d20);
  const up=v(0,1,0);
  function twig(a,b,r,tip){
    const along=b.clone().sub(a).normalize(),u=along.clone().cross(v(.92,0,.38)).normalize(),w=u.clone().cross(along);
    const start=p.length/3;
    for(const [center,radius] of [[a,r],[b,tip]])for(let i=0;i<=6;i++){
      const angle=i*tau/6;
      vert(center.clone().addScaledVector(u,radius*Math.cos(angle)).addScaledVector(w,radius*Math.sin(angle)),
        new T.Color(0x584731).multiplyScalar((.76+.33*random())*(tip<.003?.75:1)));
    }
    stitch(start,6);
  }
  function leaf(origin,a,length,width,lift,bend,colour,segments){
    const out=polar(a,length,0),axis=polar(a+Math.PI/2,1,0);
    const tilt=random()-.5,curl=(random()-.5)*width;
    const twist=.38*Math.sin(11*a+origin.y*4.3);
    for(let j=0;j<=segments;j++){
      const t=j/segments,s=Math.sin(t*Math.PI),span=width*Math.pow(Math.max(.003,s),.72);
      const centre=origin.clone().addScaledVector(out,t).addScaledVector(axis,curl*t*t);
      centre.y+=length*(lift*t-bend*t*t);
      const offset=p.length/3;
      for(const d of [-1,-.055,0,.055,1]){
        const point=centre.clone().addScaledVector(axis,d*span*(1+.071*d*Math.sin(12*t+a)));
        point.y+=span*((tilt+twist*t)*d-.27*Math.abs(d)+.115*d*Math.cos(t*12+2*a));
        // The longer cast-iron blades turn and droop at the unsupported tip.
        point.y-=length*t*t*t*(.13+.10*Math.sin(a*3));
        vert(point,colour.clone().multiplyScalar((d===0?1.29:d<0?.87:1)*(.44+.60*t)),d,t,2);
      }
      if(j)stitch(offset-5,4);
    }
  }
  const colour=()=>{
    const shade=new T.Color(0x153c28).lerp(new T.Color(0x8ea64c),random()**2*.61);
    return shade.multiplyScalar(.7+.5*random());
  };
  for(let i=0;i<(tall?28:56);i++){
    const a=i*2.4,k=random(),h=.10+k*.26;
    const begin=polar(a,.09*random(),.39),end=polar(a,.03+.10*random(),.39+h);
    twig(begin,end,.004,.003);
    leaf(end,a,.16+.25*(1-k),.041+random()*.038,.7+1.82*k,1.08-.38*k,colour(),11);
  }
  if(tall)for(let i=0;i<4;i++){
    const a=i*2.4,base=polar(a,.071,.39),trunk=polar(a+.2,.125,1.12+.12*random());
    twig(base,trunk,.018,.011);
    for(let j=0;j<6;j++){
      const b=a+j*2.4;
      const start=base.clone().lerp(trunk,.61+.06*j),end=trunk.clone().add(polar(b,.16+random()*.17,.12*j+.12*random()));
      const mid=start.clone().lerp(end,.56).addScaledVector(up,.073);
      twig(start,mid,.008,.005);twig(mid,end,.005,.002);
      for(let m=0;m<3;m++){
        const angle=b+m*2.38,root=mid.clone().lerp(end,m*.49),tip=root.clone().add(polar(angle,.106,.065+random()*.09));
        twig(root,tip,.0027,.0009);
        for(let n=0;n<4;n++){
          leaf(root.clone().lerp(tip,n*.33),angle+1.14*(n%2===0?1:-1),.087+.05*random(),.022+random()*.013,.74+random(),1.01,colour(),4);
        }
      }
    }
  }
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
    shader.fragmentShader="uniform sampler2D pottedFronds;varying vec3 finishCoord;varying vec3 localLeaf;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float blade=step(1.5,finishCoord.z);
      float ware=step(.5,finishCoord.z)-blade;
      float u=abs(finishCoord.x),v=finishCoord.y;
      // Filter the fine veins in screen space so they disappear cleanly at a distance.
      float phase=(v-.15*u+.043*u*u)*64.;
      float rib=pow(max(0.,cos(phase)),8.)*(1.-smoothstep(.35,3.,fwidth(phase)));
      float centre=1.-smoothstep(.006,.033+fwidth(u),u);
      float furrow=finishCoord.x*6.283185*53.;
      float flute=cos(furrow)*(1.-smoothstep(.55,3.14,fwidth(furrow)));
      float spread=smoothstep(.06,.44,length(localLeaf.xz));
      float sunward=smoothstep(.62,1.85,localLeaf.y);
      float overlap=mix(.53,1.,max(spread,sunward));
      // Follow a real lamina's taper so its veins run all the way to
      // the existing geometry's edges. No cutout holes on the ceramic.
      float t=clamp(v,0.,1.);
      float width=pow(max(.001,sin(t*3.14159)),.74);
      vec2 st=vec2(.875+.085*width*finishCoord.x,.017+.938*t);
      vec4 frond=texture2D(pottedFronds,st);
      vec3 detail=mix(vec3(1.),frond.rgb*1.39,frond.a*blade);
      diffuseColor.rgb*=detail*(1.+blade*(overlap*(1.+.12*rib+.22*centre-.15*u*u)-1.));
      diffuseColor.rgb*=1.+ware*(.032*flute-.36*smoothstep(.29,.43,v));
    `).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.07+.25*blade);
      reflectedLight.directSpecular*=.23+.31*blade;
      reflectedLight.indirectSpecular*=.62;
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
  [-5.09,-3.43,1,true],[5.18,-2.71,.78,false],[-5.04,5.18,.91,true],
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
