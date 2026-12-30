import {computeNormals} from "./geometry-normals.js?v=light191";
import {treeSway} from "./garden-occlusion.js?v=nature200";

// The beds are deliberately asymmetric. A loose drift of sedge and small
// anemones threads through each one, growing on soil rather than gravel.
export function vergeFlowers(T,root,materials,daylight,sample,stoneGap,pathCenter,pathWidth,phone,lightField){
  const pos=[],rgb=[],indices=[],bend=[],V=T.Vector3;
  let seed=835173;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const up=new V(0,1,0),sun=new T.Color(0xe9ad39),pollen=new T.Color(0xf5cc62);
  const radial=a=>new V(Math.cos(a),0,Math.sin(a));
  const add=(p,c,b,w)=>{
    pos.push(p.x,p.y,p.z);rgb.push(c.r*b,c.g*b,c.b*b);bend.push(w);
    return bend.length-1;
  };
  // A folded longitudinal leaf with a drooping end, gradually turning
  // around its axis. The youngest leaves near the centre still stand up.
  function ribbon(a,b,bulge,side,w,c,light,flex,anchor=0){
    const n=phone?4:6,turn=Math.sin(89*a.x+120*b.z+77*b.y);
    const start=add(a,c,light*.34,anchor);
    for(let j=1;j<n;j++){
      const t=j/n,tip=t*t;
      const middle=a.clone().lerp(b,t).addScaledVector(up,bulge*4*t*(1-t));
      middle.addScaledVector(side,turn*w*(2*t-1)*t*2);
      const width=w*(1.24-.63*t)*Math.sin(Math.PI*t)**.47;
      const f=anchor+tip*(flex-anchor),shade=light*(.46+.71*t);
      add(middle.clone().addScaledVector(side,width).addScaledVector(up,turn*t*width*.93),c,shade*.83,f);
      add(middle.clone().addScaledVector(up,width*.32),c,shade*1.12,f);
      add(middle.clone().addScaledVector(side,-width).addScaledVector(up,-turn*t*width*.93),c,shade*.94,f);
      const k=bend.length-3;
      if(j===1)indices.push(start,k,k+1,start,k+1,k+2);
      else indices.push(k-3,k,k-2,k,k+1,k-2,k-2,k+1,k-1,k+1,k+2,k-1);
    }
    const k=add(b,c,light*1.17,flex);
    indices.push(k-3,k,k-2,k-2,k,k-1);
  }
  const stalk=new T.Color(0x74804c),bract=new T.Color(0x508046);
  function flower(p,h,a,petal){
    const along=radial(a),side=radial(a+1.57);
    const mid=p.clone().addScaledVector(up,h*.55).addScaledVector(along,.036);
    const head=p.clone().addScaledVector(up,h).addScaledVector(along,.097);
    const flex=h*.44,r=.021+.021*rnd();
    for(const d of [along,side]){
      const j=bend.length;
      for(const [point,f] of [[p,0],[mid,flex*.36],[head,flex]]){
        for(const offset of [-.0018,.0018])add(point.clone().addScaledVector(d,offset),stalk,.77+f,f);
      }
      indices.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4,j+3,j+5,j+4);
    }
    // Three folded bracts sit at the stem joint below each flower.
    // Keep their bases attached at exactly the same wind displacement.
    for(let i=0;i<3;i++){
      const f=a+i*2.094+.22*Math.sin(a+h*35);
      const length=Math.min(.087,.042+.087*h)*(.92+.16*Math.sin(f*4));
      const tip=mid.clone().addScaledVector(radial(f),length);
      tip.y+=length*(.12+.37*Math.sin(f*5));
      ribbon(mid,tip,length*.23,radial(f+1.57),length*.235,bract,.89+.23*Math.sin(f),flex*.49,flex*.36);
    }
    const n=up.clone().addScaledVector(along,.29+.51*rnd()).normalize();
    along.crossVectors(side,n);
    // Rounded pollen pad above the throat, with an outer ring of stamens.
    const center=add(head.clone().addScaledVector(n,r*.217),sun,1.07,flex);
    for(let i=0;i<12;i++){
      const f=6.283*i/12,dir=along.clone().multiplyScalar(Math.cos(f)).addScaledVector(side,Math.sin(f));
      const at=head.clone().addScaledVector(dir,r*.225);
      const k=add(at.clone().addScaledVector(n,r*.106),sun,.97,flex);
      add(at.clone().addScaledVector(n,r*(.17+.07*Math.sin(f*5))),pollen,1.16,flex);
      add(at.clone().addScaledVector(n,r*.13).addScaledVector(dir,.058*r),sun,.93,flex);
      indices.push(center,k,center+1+(i+1)%12*3,k,k+1,k+2);
    }
    const petals=5+Math.floor(rnd()*3);
    for(let i=0;i<petals;i++){
      const f=6.283*i/petals,dir=along.clone().multiplyScalar(Math.cos(f)).addScaledVector(side,Math.sin(f));
      const tangent=dir.clone().cross(n);
      const reach=r*(.77+.29*rnd()),curve=.15+.37*rnd();
      const base=add(head.clone(),petal,.61,flex);
      for(let j=1;j<6;j++){
        const u=[0,.22,.53,.79,.941,.991][j];
        const width=reach*[0,.137,.292,.314,.216,.099][j];
        const shade=.67+.48*u;
        const row=head.clone().addScaledVector(dir,reach*u).addScaledVector(n,reach*(curve*u*u+.036*Math.sin(4*u+i)));
        for(const k of [-1,0,1]){
          const point=row.clone().addScaledVector(tangent,width*k);
          point.addScaledVector(n,width*(k*k*.23+.19*k*Math.sin(f*3)));
          add(point,petal,shade*(k===0?1:.94),flex);
        }
        const k=bend.length-3;
        if(j===1)indices.push(base,k,k+1,base,k+1,k+2);
        else indices.push(k-3,k,k-2,k,k+1,k-2,k-2,k+1,k-1,k+1,k+2,k-1);
      }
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
      const count=phone?8:13,h=base*(1.14-r*.59)*(.71+.61*rnd());
      const c=new T.Color(0x2e5238).lerp(new T.Color(0x98a44c),rnd()**2*.85);
      for(let j=0;j<count;j++){
        const angle=a+2.399*j+.49*rnd(),s=j/count;
        const tip=p.clone().addScaledVector(radial(angle),h*(.19+s*.69));
        tip.y+=h*(1.2-.96*s)*(.54+.31*rnd());
        ribbon(p,tip,h*(.13+.26*s),radial(angle+1.57),h*(.012+.017*rnd()),c,.56+.71*rnd(),h*.24);
      }
      if(rnd()<.61)flower(p,h*(1.12+.48*rnd()),a,petal);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute("bend",new T.Float32BufferAttribute(bend,1));
  geo.setIndex(indices);computeNormals(geo);
  const mat=new T.MeshStandardMaterial({roughness:.72,vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    const {parkWind,gardenRay,gardenSunPower,gardenSun,gardenAmbient}=daylight.uniforms;
    Object.assign(s.uniforms,{parkWind,gardenRay,gardenSunPower,gardenSun,gardenAmbient});
    // Thin leaves and petals transmit broad diffuse light, including
    // on the backs of those facing away from the open sky.
    s.fragmentShader="uniform vec3 gardenRay,gardenSun;uniform float gardenSunPower,gardenAmbient;\n"+s.fragmentShader.replace(
      "#include <lights_fragment_end>",`#include <lights_fragment_end>
        vec3 bladeN=inverseTransformDirection(normal,viewMatrix);
        float petal=smoothstep(.29,.68,vColor.r);
        float back=max(.0,-dot(bladeN,gardenRay));
        vec3 trans=diffuseColor.rgb*mix(vec3(.83,1.,.57),vec3(1.,.93,.86),petal);
        reflectedLight.directDiffuse+=trans*gardenSun*gardenSunPower*(.14+.57*back);
        reflectedLight.indirectDiffuse+=trans*gardenAmbient*(.25+.12*bladeN.y);
        reflectedLight.directSpecular*=.31;
      `);
    s.vertexShader="attribute float bend;uniform vec4 parkWind;\n"+s.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\n"+treeSway);
  };
  lightField?.receive(mat);
  materials.push(mat);
  const flowers=new T.Mesh(geo,mat);
  flowers.name="forecourt-anemones";flowers.raycast=()=>{};root.add(flowers);
}
