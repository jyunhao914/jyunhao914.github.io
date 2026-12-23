// The two free-standing walls flank the roof lantern. Both faces accept real
// catalogue works. Keep the return aisles and the axial stair route clear.
export const screens=[{x:-4.72,z:-38.55},{x:4.96,z:-38.55}];
export const upperDisplays=[
  ...screens.map(p=>({...p,width:.24,depth:4.30})),
  {x:.35,z:-39.24,width:1.07,depth:.94},
  {x:-2.42,z:-37.28,width:2.16,depth:.58},
  {x:-7.22,z:-38.20,width:.86,depth:.86}
];
export function installDisplays(T,root,{box,standard,stoneMap,stoneNormal,walnut,bronze,metal,warmCut,recess,texture,rise}){
  const base=standard({map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.23,.23),color:0xbcb6a5,roughness:.57,
    emissive:0x473c30,emissiveIntensity:.48});
  const oak=standard({map:walnut,color:0x957254,roughness:.46});
  const silk=standard({color:0x777264,roughness:.84,map:texture("mount/linen-color.webp")});
  const backing=standard({color:0x7d8378,roughness:.82,map:texture("plaster-color.webp"),emissive:0x575344,emissiveIntensity:.65});
  backing.onBeforeCompile=s=>{
    s.vertexShader="varying vec3 at;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nat=position;");
    s.fragmentShader="varying vec3 at;\n"+s.fragmentShader.replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      float edge=abs(at.z+38.55);
      float y=at.y-3.60;
      float spill=exp(-2.7*abs(2.79-y))*(1.-smoothstep(1.63,2.21,edge));
      float glow=exp(-pow(abs(edge-1.09)/.85,2.)-pow(abs(y-1.72)/1.14,2.));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.86,.67)*(2.76*spill+1.5*glow);
      reflectedLight.directDiffuse*=.37;
      reflectedLight.indirectDiffuse*=.46+.54*smoothstep(.0,.51,y);
    `);
  };
  for(const {x,z} of screens){
    box(recess,.20,.10,4.21,x,rise+.05,z);
    box(backing,.24,2.69,4.28,x,rise+1.445,z);
    box(oak,.48,.055,4.38,x,rise+2.823,z);
    for(const sign of [-1,1]){
      box(oak,.247,2.72,.044,x,rise+1.43,z+sign*2.132);
      box(bronze,.006,2.69,.018,x+sign*.121,rise+1.445,z+2.082);
      box(warmCut,.031,.011,4.14,x+sign*.195,rise+2.79,z);
      box(metal,.012,.062,4.36,x+sign*.24,rise+2.808,z);
    }
  }
  const seat=upperDisplays[3];
  for(const sign of [-1,1])box(oak,.18,.34,.46,seat.x+sign*.79,rise+.17,seat.z);
  box(oak,seat.width,.085,seat.depth,seat.x,rise+.378,seat.z);
  box(bronze,seat.width-.07,.018,seat.depth-.06,seat.x,rise+.425,seat.z);
  box(silk,seat.width-.024,.064,seat.depth-.012,seat.x,rise+.465,seat.z);

  const env=texture("pier-daylight.webp",true,false);
  env.mapping=T.EquirectangularReflectionMapping;
  const brass=standard({color:0xbd8550,metalness:.77,roughness:.32,envMap:env,envMapIntensity:1.38,
    normalMap:stoneNormal,normalScale:new T.Vector2(.035,.035)});
  const glaze=standard({color:0x527674,metalness:.16,roughness:.24,envMap:env,envMapIntensity:1.37});
  for(const [i,h] of [[2,.69],[4,.89]]){
    const {x,z,width:w,depth:d}=upperDisplays[i];
    box(recess,w-.12,.067,d-.12,x,rise+.034,z);
    box(base,w,h-.085,d,x,rise+(h+.049)/2,z);
    box(bronze,w+.002,.007,d+.002,x,rise+h-.014,z);
    box(base,w,.013,d,x,rise+h-.0065,z);
    const mesh=new T.Mesh(i===2?bronzeFold(T):vase(T),i===2?brass:glaze);
    mesh.position.set(x,rise+h,z);mesh.rotation.y=i===2?.36:0;
    mesh.name=i===2?"upper-bronze-fold":"upper-celadon";
    root.add(mesh);
    const radius=i===2?.228:.133;
    box(recess,radius*2,.028,radius*2,x,rise+h+.014,z);
  }
}
// A cast ribbon turns around an open centre. Its oval section narrows on the
// return and broadens into a weighted foot on the stone plinth.
function bronzeFold(T){
  const pos=[],uv=[],idx=[],n=112,k=24;
  const spine=t=>new T.Vector3(.41*Math.sin(t)+.095*Math.sin(2*t),.766-.625*Math.cos(t),.16*Math.sin(2*t));
  for(let i=0;i<=n;i++){
    const t=2*Math.PI*i/n,axis=spine(t+.001).sub(spine(t-.001)).normalize();
    const u=new T.Vector3(0,0,1).cross(axis).normalize().applyAxisAngle(axis,t+.32*Math.sin(t));
    const v=axis.clone().cross(u);
    for(let j=0;j<=k;j++){
      const a=2*Math.PI*j/k;
      const point=spine(t).addScaledVector(u,(.135+.064*Math.sin(t))*Math.cos(a)).addScaledVector(v,.058*Math.sin(a));
      pos.push(...point.toArray());uv.push(i/n,j/k);
      const q=i*(k+1)+j;
      if(i<n&&j<k)idx.push(q,q+1,q+k+1,q+1,q+k+2,q+k+1);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  return g;
}
function vase(T){
  const profile=[[.098,.023],[.098,.05],[.17,.088],[.235,.19],[.248,.267],[.228,.338],[.117,.415],[.065,.454],
    [.052,.557],[.063,.598],[.049,.599],[.038,.546],[.05,.453],[.149,.352],[.11,.205],[0,.158]];
  return new T.LatheGeometry(new T.SplineCurve(profile.map(a=>new T.Vector2(...a))).getPoints(68),56);
}
