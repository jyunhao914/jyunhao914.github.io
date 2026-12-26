import {seatCushion} from "./seat-cushion.js?v=lantern143";
import {galleryFinish} from "./lantern-finish.js?v=lantern143";
// The two free-standing walls flank the roof lantern. Both faces accept real
// catalogue works. Keep the return aisles and the axial stair route clear.
export const screens=[{x:-4.72,z:-38.55},{x:4.96,z:-38.55}];
export const upperDisplays=[
  ...screens.map(p=>({...p,width:.24,depth:4.30})),
  {x:.35,z:-39.24,width:1.07,depth:.94},
  {x:-2.42,z:-37.28,width:2.16,depth:.58},
  {x:-7.22,z:-38.20,width:.86,depth:.86}
];
export function installDisplays(T,root,{box,standard,stoneMap,stoneNormal,walnut,bronze,metal,warmCut,recess,texture,rise,period,textures}){
  const sculptures=[];
  const base=standard({map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.23,.23),color:0xbeb8ac,roughness:.57,
    emissive:0x473c30,emissiveIntensity:.06});
  const oak=standard({map:walnut,color:0x957254,roughness:.46});
  const silk=standard({color:0x72786b,roughness:.84,map:texture("mount/linen-color.webp"),
    normalMap:texture("mount/linen-normal.webp",false),normalScale:new T.Vector2(.37,.37)});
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
  for(const side of [-1,1]){
    const x=seat.x+side*.536;
    const cushion=new T.Mesh(seatCushion(T,x,seat.z,1.056,.076,.552),silk);
    cushion.name="upper-linen";cushion.position.set(x,rise+.472,seat.z);
    root.add(cushion);
  }

  const env=texture("pier-daylight.webp",true,false);
  env.mapping=T.EquirectangularReflectionMapping;
  const brass=standard({color:0xab784a,metalness:.88,roughness:.30,envMap:env,envMapIntensity:.27,
    normalMap:stoneNormal,normalScale:new T.Vector2(.035,.035)});
  const glaze=standard({color:0x627f71,metalness:.025,roughness:.26,envMap:env,envMapIntensity:.21});
  for(const [finish,kind] of [[brass,'bronze'],[glaze,'celadon'],[base,'limestone'],[oak,'walnut'],[silk,'linen']]){
    galleryFinish(finish,kind,period,stoneMap,stoneNormal);
  }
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
    // Freestanding study objects have no inventory number or attribution.
    // A small, low-contrast enamel caption stays inside the plinth footprint.
    const canvas=document.createElement("canvas");
    canvas.width=768;canvas.height=256;
    const c=canvas.getContext("2d");
    c.fillStyle="#292a26";c.fillRect(0,0,768,256);
    c.fillStyle="#d2b684";c.fillRect(38,40,6,176);
    c.font='500 91px "Songti TC",serif';c.fillStyle="#fff6e5";
    c.fillText(i===2?"迴  環":"青釉瓶",87,122);
    c.font='500 44px system-ui';c.fillStyle="#dfcdad";
    c.fillText(i===2?"鑄銅   /   BRONZE":"陶瓷   /   CELADON",91,207);
    const label=new T.CanvasTexture(canvas);label.colorSpace=T.SRGBColorSpace;label.anisotropy=4;textures.push(label);
    const plate=new T.Mesh(new T.BoxGeometry(.255,.085,.005),
      standard({map:label,roughness:.53,emissiveMap:label,emissive:0xffffff,emissiveIntensity:.26}));
    plate.position.set(x+w/2-.188,rise+h-.117,z+d/2+.002);
    plate.name="upper-label";root.add(plate);
    for(const object of [mesh,plate])object.userData.signAction="sculpture:"+sculptures.length;
    sculptures.push({mesh,plate,angle:mesh.rotation.y,
      centre:new T.Vector3(x,rise+(i===2?1.298:1.095),z),
      height:i===2?1.88:1.02,width:i===2?1.16:.89,depth:i===2?.36:.33});
    const radius=i===2?.228:.133;
    box(recess,radius*2,.028,radius*2,x,rise+h+.014,z);
  }
  return sculptures;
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
  // Weld the shading at both periodic seams without joining the UVs.
  const normals=g.attributes.normal;
  function smooth(a,b){
    const v=new T.Vector3().fromBufferAttribute(normals,a)
      .add(new T.Vector3().fromBufferAttribute(normals,b)).normalize();
    for(const i of [a,b])normals.setXYZ(i,v.x,v.y,v.z);
  }
  for(let i=0;i<=n;i++)smooth(i*(k+1),i*(k+1)+k);
  for(let j=0;j<=k;j++)smooth(j,n*(k+1)+j);
  return g;
}
function vase(T){
  const profile=[[.098,.023],[.098,.05],[.17,.088],[.235,.19],[.248,.267],[.228,.338],[.117,.415],[.065,.454],
    [.052,.557],[.063,.598],[.049,.599],[.038,.546],[.05,.453],[.149,.352],[.11,.205],[0,.158]];
  const geom=new T.LatheGeometry(new T.SplineCurve(profile.map(a=>new T.Vector2(...a))).getPoints(92),88);
  const p=geom.attributes.position;
  // A small, continuous variation at the lip and throwing rings around the shoulder.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,z);
    const throwLine=.00031*Math.sin(241*y+.5*Math.sin(a))+.00017*Math.sin(433*y);
    const weight=T.MathUtils.smoothstep(y,.06,.15)*(1-T.MathUtils.smoothstep(y,.405,.55));
    const profile=1+weight*(throwLine/.20+.0023*Math.sin(3*a+y*12));
    p.setXYZ(i,x*profile,y+.00072*Math.sin(a*3)*T.MathUtils.smoothstep(y,.52,.596),z*profile);
  }
  geom.computeVertexNormals();
  const n=geom.attributes.normal;
  for(let j=0;j<93;j++){
    const end=p.count-93+j;
    const v=new T.Vector3().fromBufferAttribute(n,j).add(new T.Vector3().fromBufferAttribute(n,end)).normalize();
    for(const i of [j,end])n.setXYZ(i,v.x,v.y,v.z);
  }
  return geom;
}
