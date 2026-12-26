import {treeSway} from "./garden-occlusion.js?v=alive137";

// The beds are deliberately asymmetric. A loose drift of sedge and small
// anemones threads through each one, growing on soil rather than gravel.
export function vergeFlowers(T,root,materials,daylight,sample,stoneGap,pathCenter,pathWidth,phone){
  const pos=[],rgb=[],indices=[],bend=[],V=T.Vector3;
  let seed=835173;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const up=new V(0,1,0),sun=new T.Color(0xf4b641);
  const radial=a=>new V(Math.cos(a),0,Math.sin(a));
  const add=(p,c,b,w)=>{
    pos.push(p.x,p.y,p.z);rgb.push(c.r*b,c.g*b,c.b*b);bend.push(w);
    return bend.length-1;
  };
  function ribbon(a,b,bulge,side,w,c,light,flex){
    const start=add(a,c,light*.56,flex*.08);
    const mid=a.clone().lerp(b,.51).addScaledVector(up,bulge);
    const left=add(mid.clone().addScaledVector(side,w),c,light*.85,flex*.42);
    const rib=add(mid.clone().addScaledVector(up,w*.37),c,light*1.19,flex*.42);
    const right=add(mid.clone().addScaledVector(side,-w),c,light,flex*.42);
    const tip=add(b,c,light*1.14,flex);
    indices.push(start,left,rib,start,rib,right,left,tip,rib,rib,tip,right);
  }
  const stalk=new T.Color(0x798345);
  function flower(p,h,a,petal){
    const along=radial(a),side=radial(a+1.57);
    const mid=p.clone().addScaledVector(up,h*.55).addScaledVector(along,.036);
    const head=p.clone().addScaledVector(up,h).addScaledVector(along,.097);
    const flex=h*.38,r=.021+.019*rnd();
    for(const d of [along,side]){
      const j=bend.length;
      for(const [point,f] of [[p,0],[mid,flex*.36],[head,flex]]){
        for(const offset of [-.0018,.0018])add(point.clone().addScaledVector(d,offset),stalk,.77+f,f);
      }
      indices.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4,j+3,j+5,j+4);
    }
    const n=up.clone().addScaledVector(along,.29+.51*rnd()).normalize();
    along.crossVectors(side,n);
    const center=add(head.clone().addScaledVector(n,r*.27),sun,.96,flex);
    const petals=5+Math.floor(rnd()*3);
    for(let i=0;i<petals;i++){
      const f=6.283*i/petals,dir=along.clone().multiplyScalar(Math.cos(f)).addScaledVector(side,Math.sin(f));
      const tangent=dir.clone().cross(n);
      const reach=r*(.77+.29*rnd());
      const lip=head.clone().addScaledVector(dir,reach*.77).addScaledVector(n,reach*(.04+.4*rnd()));
      const l=add(lip.clone().addScaledVector(tangent,-reach*.34),petal,.84,flex);
      const m=add(lip.clone().addScaledVector(dir,reach*.31).addScaledVector(n,.003),petal,1.22,flex);
      const u=add(lip.clone().addScaledVector(tangent,reach*.34),petal,1,flex);
      const inner=add(head.clone().addScaledVector(dir,r*.19),petal,.64,flex);
      indices.push(inner,l,m,inner,m,u);
      for(const sign of [-1,1])add(head.clone().addScaledVector(dir,.27*r).addScaledVector(tangent,sign*r*.135),sun,1,flex);
      indices.push(center,inner+1,inner+2);
    }
  }
  const beds=[
    [3.25,5.43,.71,.31,0xfff0db],[4.71,5.41,.57,.24,0xefbaa7],
    [2.16,10.09,.31,1.15,0xf4ecdb],[3.21,12.32,.56,.62,0xc8b5ef],
    [6.22,13.7,.83,.31,0xf4eddd],[7.82,11.41,.46,1.04,0xf1c8d7],
    [-3.62,5.07,.54,.42,0xe9e0f5],[-4.18,7.34,.36,.9,0xded2f4],
    [8.31,4.72,.98,.38,0xf3e1cc],[-8.25,14.54,1.76,.6,0xfad5cb]
  ];
  for(const [ox,oz,rx,rz,tint] of beds){
    const petal=new T.Color(tint),base=.18+.19*rnd();
    for(let k=0;k<24;k++){
      const a=k*2.39,r=Math.sqrt(rnd());
      const x=ox+Math.cos(a)*rx*r,z=oz+Math.sin(a)*rz*r;
      if(Math.abs(x-pathCenter(z))<pathWidth(z)*.5+.24||stoneGap(x,z)<.14)continue;
      if(Math.hypot((x-5.32)/2.72,(z-9.54)/3.83)+.069*Math.sin((z-9.54)*1.17+(x-5.32)*1.3)<1.04)continue;
      const p=new V(x,sample(x,z)-.012,z);
      if(p.y<-.18)continue;
      const count=phone?10:17,h=base*(1.14-r*.59)*(.71+.61*rnd());
      const c=new T.Color(0x2e5238).lerp(new T.Color(0x98a44c),rnd()**2*.85);
      for(let j=0;j<count;j++){
        const angle=a+2.399*j+.49*rnd(),s=j/count;
        const tip=p.clone().addScaledVector(radial(angle),h*(.24+s*.74));
        tip.y+=h*(1.2-.96*s)*(.54+.31*rnd());
        ribbon(p,tip,h*(.19+.28*s),radial(angle+1.57),h*(.02+.041*rnd()),c,.56+.71*rnd(),h*.24);
      }
      if(rnd()<.61)flower(p,h*(1.12+.48*rnd()),a,petal);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute("bend",new T.Float32BufferAttribute(bend,1));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({roughness:.72,vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.parkWind=daylight.uniforms.parkWind;
    s.vertexShader="attribute float bend;uniform vec4 parkWind;\n"+s.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\n"+treeSway);
  };
  materials.push(mat);
  const flowers=new T.Mesh(geo,mat);
  flowers.name="forecourt-anemones";flowers.raycast=()=>{};root.add(flowers);
}
