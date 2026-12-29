import {sikaTexels} from "./fauna-texels.js?v=pass190";
import {turfPressure} from "./living-lawn.js?v=nature200";
import {animalFinish} from "./fauna-finish.js?v=motion194";
// Sika deer. Metres, +X from tail to nose, +Y toward the withers.
const {sin,cos,PI,max,min,hypot,atan2,abs,sqrt}=Math,tau=2*PI;
function ramp(v){v=max(0,min(1,v));return v*v*(3-2*v);}

function coat(T,textures,plain=false,data){
  const {bytes,w,h}=data || sikaTexels(plain);
  const map=new T.DataTexture(bytes,w,h);textures.push(map);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;
  if(plain)map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return map;
}

// Each ring joins dorsal and ventral landmarks. The brisket, withers and
// throat all belong to the same skin, including in the feeding pose.
const saddle=[
  [-.626,.79,-.626,.79,.002],[-.601,.856,-.591,.638,.09],
  [-.549,.921,-.492,.572,.156],[-.445,.966,-.409,.551,.191],
  [-.342,.96,-.322,.553,.19],[-.256,.932,-.245,.564,.167],
  [-.16,.913,-.156,.551,.165],[-.034,.913,-.033,.514,.189],
  [.089,.925,.091,.493,.196],[.171,.947,.193,.488,.19],
  [.239,.976,.298,.489,.178],[.289,.992,.38,.504,.176]
];
const poll=[
  [.328,1.01,.464,.529,.165],[.377,1.057,.524,.604,.153],
  [.419,1.123,.561,.728,.137],[.468,1.211,.591,.849,.111],
  [.52,1.273,.635,.968,.093],[.58,1.301,.698,1.09,.085],
  [.635,1.31,.739,1.159,.076],[.68,1.263,.714,1.19,.043],
  [.695,1.233,.695,1.233,.001]
];
const lowered=[
  [.36,.984,.45,.497],[.446,.949,.503,.475],
  [.547,.874,.552,.442],[.65,.767,.597,.398],
  [.728,.65,.632,.357],[.793,.516,.664,.319],
  [.832,.407,.703,.277],[.834,.338,.75,.253],
  [.792,.29,.792,.29]
];
const reaching=[
  [.35,1.003,.464,.525],[.424,1.017,.523,.574],
  [.498,1.025,.578,.644],[.598,1.029,.64,.71],
  [.723,1.021,.718,.767],[.833,1.009,.812,.795],
  [.909,.988,.895,.81],[.949,.953,.938,.85],
  [.957,.917,.957,.917]
];

// Build three-dimensional key shapes on the final subdivided surface,
// including every strand. Interpolate the guides with the same UV used
// to plant the coat, so the hair roots never detach from the shoulder.
// The rump mirror wraps over the buttock on both the torso and moving
// thigh. Work in body coordinates so it never floats when the hips turn.
function mirror(x,y,z){
  return -x+.029*cos(17*z)-.47*abs(z)
    -3.4*(y-.746)**2+.006*cos(95*y+24*z);
}
// A sika's markings are not mirror images. Distort the shared atlas in
// skin coordinates, using the same continuous field over the moving hip.
function freckles(u,v,z,stag,young){
  if(v<=.17||v>=.972||u>=.62)return v;
  const offset=(stag?0:young?2.5:-2)+1.6*ramp((-z-.04)/.116);
  const drift=.022*sin(23*u+offset)+.011*cos(48*u-4*v+offset);
  return v+drift*ramp((.62-u)*9)*ramp((.972-v)*10)*ramp((v-.17)*8);
}
function coloration(g,stag,young){
  // If the optional guard-hair pack is unavailable the baked does
  // still share source arrays. Never tint a sibling's surface.
  g.setAttribute("color",g.attributes.color.clone());
  g.setAttribute("position",g.attributes.position.clone());
  g.setAttribute("normal",g.attributes.normal.clone());
  g.setAttribute("uv",g.attributes.uv.clone());
  const {position:p,color:c,uv}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=uv.getX(i),v=uv.getY(i);
    const edge=mirror(x,y,z);
    const white=ramp((edge-.424)/.049)*ramp((.882-y)/.052);
    const black=ramp((edge-.372)/.053)*ramp((.918-y)/.066);
    const neck=ramp((u-.47)/.23)*(1-.47*ramp((u-.796)/.122));
    const fringe=.004*sin(193*x+58*z)+.003*cos(95*x-81*z);
    const crest=ramp((v-.85)/.09)*ramp((.049+fringe-abs(z))/.038)*ramp((.83-u)/.16);
    const brisket=ramp((.23-v)*5.4)*ramp((u-.554)/.13);
    const shank=ramp((.613-y)*10)*ramp((.3-x)*6);
    const pale=.67*white+.122*brisket+.165*shank;
    const shoulder=(x-.16-.38*(y-.67))/.071;
    const flank=Math.exp(-((x+.195)**2/.015+(y-.734)**2/.012));
    const scapula=Math.exp(-(shoulder*shoulder+(y-.737)**2/.018));
    const haunch=Math.exp(-((x+.418)**2/.013+(y-.708)**2/.018));
    // Round the thigh and shoulder, gently tuck in the flank. Carry
    // both the guard hairs and the normal field with the skin.
    const tuck=young?.006:.015;
    const side=Math.sign(z)*ramp((abs(z)-.023)/.095);
    const lift=.017*haunch+.022*scapula-tuck*flank;
    const dx=-.034*haunch*(x+.418)/.013-.044*scapula*shoulder/.071+2*tuck*flank*(x+.195)/.015;
    const dy=-.034*haunch*(y-.708)/.018-.044*scapula*((y-.737)/.018-.38*shoulder/.071)+2*tuck*flank*(y-.734)/.012;
    // A fuller topline follows the longissimus behind the withers.
    // Deform both the coat and its normal field, fading to zero before
    // the neck morphs and leaving the underside and leg roots alone.
    const a=(x+.093)/.189,b=(y-.911)/.128;
    const loin=(young?.013:.023)*Math.exp(-a*a-b*b);
    p.setY(i,y+loin);
    const n=g.attributes.normal,nz=n.getZ(i);
    const ny=(n.getY(i)-side*dy*nz)/(1-2*loin*b/.128);
    const nx=n.getX(i)-side*dx*nz+ny*2*loin*a/.189;
    const scale=1/(hypot(nx,ny,nz)||1);
    n.setXYZ(i,nx*scale,ny*scale,nz*scale);
    p.setZ(i,z+side*lift);
    // A deeper saddle behind the shoulder and pale lower flanks.
    const saddleShade=ramp((v-.44)*3.1)*ramp((.65-u)*10);
    const muscle=1-.28*flank+.13*scapula+.11*haunch-.115*saddleShade;
    const shade=muscle*(1-.74*black)*(1-.59*crest)*(1-(stag?.35:.13)*neck);
    // Soften the baked shadow of the skull where it leaves the neck
    // as the deer turns its head, keeping the nape darker than the jaw.
    const pollShade=ramp((u-.65)*6.2)*ramp((v-.26)*3)*(stag?.088:.14);
    const jaw=ramp((u-.71)/.19)*ramp((.37-v)/.25);
    // Taper out the baked occlusion of the ears. It was painted into a
    // standing pose and otherwise travels down the cheek when feeding.
    const collar=ramp((u-.715)/.129);
    const silk=(stag?.67:young?1.06:.94)*(1-.196*ramp((v-.67)*3.3));
    const grain=.94+.135*min(1,c.getX(i));
    const arm=ramp((x-.061)/.126)*ramp((.47-x)/.138)*ramp((.721-y)/.159);
    const red=c.getX(i)*shade+pale*1.95+pollShade;
    const green=(c.getY(i)*shade+pale*4.78+pollShade)*(1-.43*jaw);
    const blue=(c.getZ(i)*shade+pale*9.04+pollShade)*(1-.69*jaw);
    // Guard hairs deepen to umber over the mature buck's mane. The
    // buff bib and the brighter belly come through the shorter coat.
    const ruff=ramp((u-.484)/.22)*(1-.6*ramp((u-.764)/.13));
    const throat=ramp((u-.672)/.125)*ramp((.4-v)/.295);
    const mane=ruff*(stag?.59:young?.14:.276)*(.69+.31*ramp(v*1.6));
    const belly=ramp((.25-x)*7)*ramp((x+.385)*9)*ramp((.635-.074*x+fringe-y)/.088);
    const sideLine=abs(y-.646+.063*x-.24*x*x-fringe);
    const band=ramp((.038-sideLine)/.03)*ramp((x+.42)*8)*ramp((.23-x)*7);
    const buff=(.42*belly+(young?.245:.135)*band+.256*throat)*(1-white);
    const umber=stag?.84:young?1.085:1.02;
    c.setXYZ(i,(red+collar*(grain*silk-red))*umber*(1-.92*mane)+buff,
      (green*(1-.32*arm)+collar*(grain*silk*(1+.32*jaw)-green))*(1-.66*mane)+buff*2.37,
      (blue*(1-.49*arm)+collar*(grain*silk*(1+.165*jaw)-blue))*(1-.39*mane)+buff*4.28);
    // Individual spot rows in the same atlas, echoed by the leg hairs.
    // Offset broken chains on the left flank, too. A bilateral copy
    // is particularly noticeable on a turn past the animal.
    const offset=(stag?0:young?.041:-.028)+.015*ramp((-z-.04)/.116);
    uv.setXY(i,u+offset*ramp((.72-u)*8)*ramp(u*8),freckles(u,v,z,stag,young));
  }
}
function bendNeck(T,g){
  const {position:p,uv,normal:n}=g.attributes;
  const offsets=[],normals=[];
  // The last triangles are freestanding baked locks. Turn their tips
  // around each hair root when the neck folds, not around the withers.
  const index=g.index.array;
  let start=index.length;
  while(start>=3&&index[start-1]===index[start-2]+1&&index[start-2]===index[start-3]+1)start-=3;
  const firstHair=start===index.length?p.count:index[start];
  for(const shape of [reaching,lowered,null,"lift"]){
    const xyz=new Float32Array(p.count*3),norm=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const t=uv.getX(i)*(saddle.length+poll.length-1)-saddle.length;
      if(t<=-1)continue;
      const f=max(0,min(t,poll.length-1)),a=Math.floor(f),b=min(poll.length-1,a+1);
      const v=uv.getY(i),weight=min(t+1,1),idx=i*3;
      if(!shape||shape==="lift"){
        if(shape)xyz[idx+1]=ramp((t+1)/7);
        else xyz[idx+2]=.132*ramp((t+1)/7);
        continue;
      }
      for(let axis=0;axis<2;axis++){
        const delta=j=>v*(shape[j][axis]-poll[j][axis])+(1-v)*(shape[j][axis+2]-poll[j][axis+2]);
        xyz[idx+axis]=weight*(delta(a)*(1-f+a)+delta(b)*(f-a));
      }
      const angle=(shape===lowered?-1.81:-.92)*ramp((t+.8)/5);
      if(i>=firstHair){
        const root=i-(i-firstHair)%3;
        const x=p.getX(i)-p.getX(root),y=p.getY(i)-p.getY(root);
        xyz[idx]+=(cos(angle)-1)*x-sin(angle)*y;
        xyz[idx+1]+=sin(angle)*x+(cos(angle)-1)*y;
      }
      norm[idx]=(cos(angle)-1)*n.getX(i)-sin(angle)*n.getY(i);
      norm[idx+1]=sin(angle)*n.getX(i)+(cos(angle)-1)*n.getY(i);
    }
    offsets.push(new T.BufferAttribute(xyz,3));normals.push(new T.BufferAttribute(norm,3));
  }
  // The shoulder blade and the thigh travel beneath the coat. Each pair
  // has its own stride key, with opposing displacements on the two sides.
  // Bend the normal with the differential of the displacement, including
  // the baked guard hairs. No extra position buffers are streamed per step.
  for(const fore of [true,false]){
    const xyz=new Float32Array(p.count*3),norm=new Float32Array(p.count*3);
    const length=fore?.119:.137,height=fore?.171:.116;
    const advance=fore?.046:.024,rise=fore?.026:-.012,flex=fore?.014:.011;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const side=Math.sign(z),l=(abs(z)-.033)/.111;
      if(l<=0)continue;
      const a=(x-(fore?.271-.44*(y-.756):-.406))/length,b=(y-(fore?.756:.748))/height;
      const envelope=Math.exp(-a*a-b*b),power=envelope*ramp(l);
      const v=advance*side*n.getX(i)+rise*side*n.getY(i)+flex*n.getZ(i);
      xyz[i*3]=advance*side*power;
      xyz[i*3+1]=rise*side*power;
      xyz[i*3+2]=flex*power;
      norm[i*3]=2*v*power*a/length;
      norm[i*3+1]=2*v*power*(b/height+(fore?.44*a/length:0));
      if(l<1)norm[i*3+2]=-v*side*envelope*6*l*(1-l)/.111;
    }
    offsets.push(new T.BufferAttribute(xyz,3));normals.push(new T.BufferAttribute(norm,3));
  }
  // Carry the last cervical rings around the head pivot. Its position
  // relative to the neck changes as the muzzle lowers. Separate sine
  // and cosine terms maintain the cross-section through a side glance.
  const yaw=new Float32Array(p.count*3),fold=new Float32Array(p.count*3);
  const yawN=new Float32Array(p.count*3),foldN=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),k=i*3;
    const w=ramp((u-.686)/.235);
    if(!w)continue;
    const z=p.getZ(i),x=p.getX(i)-.695;
    const lowX=x+offsets[1].array[k]-(.792-.695);
    // The linear term follows the upper spine. The extra side shift
    // only develops on lowering, when the poll curls under the jaw.
    offsets[2].array[k]-=.71*z*w;
    offsets[2].array[k+2]+=.71*x*w;
    normals[2].array[k]-=.71*n.getZ(i)*w;
    normals[2].array[k+2]+=.71*n.getX(i)*w;
    yaw[k+2]=.71*(lowX-x)*w;
    yawN[k+2]=.71*normals[1].array[k]*w;
    fold[k]=(x+.32*(lowX-x))*w*w;
    fold[k+2]=z*w*w;
    foldN[k]=n.getX(i)*w*w;
    foldN[k+2]=n.getZ(i)*w*w;
  }
  offsets.push(new T.BufferAttribute(yaw,3),new T.BufferAttribute(fold,3));
  normals.push(new T.BufferAttribute(yawN,3),new T.BufferAttribute(foldN,3));
  g.morphTargetsRelative=true;
  g.morphAttributes.position=offsets;g.morphAttributes.normal=normals;
}

// A soft junction from the last neck rings into the occiput. Evaluate
// the actual pose, including ground correction. Only the close-up skin
// and its guard hairs need this small residual beyond the eight keys.
function occiput(T,skin,head){
  const g=skin.geometry,{position:p,normal:n,uv}=g.attributes;
  const {position:dp,normal:dn}=g.morphAttributes;
  const ids=[];
  for(let i=0;i<p.count;i++)if(uv.getX(i)>.697)ids.push(i);
  const rest=new Float32Array(ids.length*6);
  for(let j=0;j<ids.length;j++){
    const k=3*ids[j];
    for(let d=0;d<3;d++){
      rest[6*j+d]=p.array[k+d];
      rest[6*j+d+3]=n.array[k+d];
    }
  }
  const q=new T.Vector3(),grad=q.clone(),axis=q.clone(),inverse=new T.Quaternion();
  let dirty=false;
  return range=>{
    if(range>=9&&!dirty)return;
    dirty=range<9;
    inverse.copy(head.quaternion).invert();
    const rx=.093*head.scale.x,ry=.105*head.scale.y,rz=.098*head.scale.z;
    for(let j=0;j<ids.length;j++){
      const i=ids[j],a=i*3,k=j*6;
      p.setXYZ(i,rest[k],rest[k+1],rest[k+2]);
      n.setXYZ(i,rest[k+3],rest[k+4],rest[k+5]);
      if(!dirty)continue;
      q.fromArray(rest,k);axis.fromArray(rest,k+3);
      for(let b=0;b<dp.length;b++){
        const w=skin.morphTargetInfluences[b];
        if(!w)continue;
        q.addScaledVector(grad.fromArray(dp[b].array,a),w);
        axis.addScaledVector(grad.fromArray(dn[b].array,a),w);
      }
      q.sub(head.position).applyQuaternion(inverse);
      const back=ramp((.045-q.x)/.064);
      if(!back)continue;
      q.set((q.x+.025*head.scale.x)/rx,(q.y-.004*head.scale.y)/ry,q.z/rz);
      const radius=q.length(),distance=(radius-1)*.098;
      if(abs(distance)>.046)continue;
      grad.set(q.x/rx,q.y/ry,q.z/rz).normalize().applyQuaternion(head.quaternion);
      // Ease the signed distance towards zero, then tuck the last
      // millimetres inside the cheek. At contact both normals agree.
      const fade=back*ramp((distance+.046)/.026)*ramp((.046-distance)/.037)*ramp((9-range)/2);
      const inset=(.005-.58*distance)*fade;
      p.setXYZ(i,rest[k]+grad.x*inset,rest[k+1]+grad.y*inset,rest[k+2]+grad.z*inset);
      n.setXYZ(i,rest[k+3]+fade*(grad.x-axis.x),rest[k+4]+fade*(grad.y-axis.y),
        rest[k+5]+fade*(grad.z-axis.z));
    }
    p.needsUpdate=n.needsUpdate=true;
  };
}

function sika(T,stag,fur,hide,ground,stocking,young,face,horn){
  const V=(...a)=>new T.Vector3(...a),c=new T.Color(),C=x=>new T.Color(x);
  const animal=new T.Group();
  animal.name=stag?"sika-stag":"sika-doe";
  let positions=[],colors=[],uv=[],index=[];
  const count=()=>positions.length/3;
  function loft(rows,paint,n=12,axis){
    const line=rows.map(a=>V(...a));
    for(let j=0;j<rows.length;j++){
      const [x,y,z,w,h]=rows[j];
      const dir=axis||line[min(j+1,line.length-1)].clone().sub(line[max(0,j-1)]).normalize();
      const cross=abs(dir.z)>.88?V(0,1,0):V(0,0,1);
      const a=cross.cross(dir).normalize(),b=dir.clone().cross(a);
      for(let k=0;k<n;k++){
        const t=k*tau/n,u=cos(t),v=sin(t),id=count();
        const p=V(x,y,z).addScaledVector(a,w*u).addScaledVector(b,(h??w)*v);
        const color=typeof paint==="function"?paint(u,v,j):paint;
        c.set(color).multiplyScalar(.895+.082*u+.032*sin(14.1*x+11*y));
        positions.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);
        uv.push(k/n*3,j/3);
        if(j){
          const m=k===n-1?id-n+1:id+1;
          index.push(id-n,m-n,id,m-n,m,id);
        }
      }
    }
  }
  function oval(x,y,z,w,h,d,tint){
    const rows=[];
    for(let j=0;j<6;j++){
      const a=j*PI/5;
      rows.push([x-w*cos(a),y,z,h*sin(a),d*sin(a)]);
    }
    loft(rows,tint,w<.006?6:8);
  }
  function finish(parent,name,mat=hide){
    const g=new T.BufferGeometry();
    for(const [k,a,n] of [["position",positions,3],["color",colors,3],["uv",uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    g.setIndex(index);g.computeVertexNormals();
    const mesh=new T.Mesh(g,mat);mesh.name="sika-"+name;parent.add(mesh);
    positions=[];colors=[];uv=[];index=[];
    return mesh;
  }
  const body=new T.Group();animal.add(body);
  const rows=[...saddle,...poll],stride=24;
  for(let j=0;j<rows.length;j++){
    const [dx,dy,vx,vy,width]=rows[j];
    for(let i=0;i<stride;i++){
      const a=i*tau/stride,u=cos(a),v=(1+u)/2,h=sin(a);
      const x=v*dx+(1-v)*vx,y=v*dy+(1-v)*vy;
      const haunch=Math.exp(-((x+.4)**2/.009+(y-.68)**2/.016));
      const blade=Math.exp(-((x-.323)**2/.005+(y-.666)**2/.026));
      const z=(width+(stag?.019:0)*ramp((j-10)/3)*ramp((20-j)/5))*(1-.042*u)+.015*haunch+.014*blade;
      positions.push(x,y,z*h);
      const nape=ramp((j-10)/4);
      const back=ramp((v-.87)*9),belly=ramp((.215-v)*6)*ramp((j-1)/3)*ramp((13-j)/4);
      const bib=ramp((.22-v)*5.1)*ramp((j-13)/3.6);
      const shade=(stag?.86:1.09)*(1-.28*back-(stag?.32:.19)*nape-.105*blade+.031*sin(j*4+h));
      colors.push(shade+.12*belly+.11*bib,
        shade*(1+.29*nape)+1.55*belly+1.21*bib,shade*(1+.55*nape)+3.43*belly+3.34*bib);
      uv.push(j/(rows.length-1),v);
      if(j){
        const k=j*stride+i,m=j*stride+(i+1)%stride;
        index.push(k-stride,m-stride,k,m-stride,m,k);
      }
    }
  }
  const skin=finish(body,"flank",fur);
  // Shadow proxies share the initial array, including after the detailed
  // skin and its shape keys arrive from Blender.
  bendNeck(T,skin.geometry);
  if(typeof document!=="undefined")coloration(skin.geometry,stag,young);
  skin.updateMorphTargets();
  const tailBase=new T.Group();
  tailBase.position.set(-.55,.886,0);body.add(tailBase);
  // A dark dorsal stripe, warm flanks and pale flag under the tail.
  // The lower third spreads into guard hairs that follow the same two
  // shape keys as the brush. No extra materials or draws.
  const brushRows=[
    [.019,-.004,0,.018],[-.016,.002,0,.027,.034],[-.039,-.004,0,.03,.043],
    [-.057,-.018,0,.031,.049],[-.076,-.037,0,.031,.051],[-.089,-.061,0,.029,.05],
    [-.098,-.086,0,.026,.046],[-.104,-.111,0,.022,.04],[-.108,-.137,0,.017,.031],
    [-.109,-.156,0,.011,.02],[-.106,-.172,0,.002,.003]
  ];
  const tufts=20,roots=[];
  loft(brushRows,(u,v,j)=>c.set(stag?0x332319:0x442419)
    .lerp(C(stag?0x70462c:0x955533),ramp((u+.89)*2.1))
    .lerp(C(0xe5d4b5),ramp((u+.16+.18*sin(14*v+j*.64)+.27*ramp((j-6)*.36))*1.86)),tufts);
  let tailSeed=stag?1973:young?23:117;
  const random=()=>(tailSeed=tailSeed*16807%2147483647)/2147483647;
  for(let j=2;j<10;j++)for(let k=0;k<tufts;k++)for(let strand=0;strand<3;strand++){
    const a=j*tufts+k,b=j*tufts+(k+1)%tufts,id=count();
    const u=(strand+random())/3,v=random()*.84;
    const length=.008+random()*.014+.0014*j;
    const gain=.64+random()*.78;
    for(let q=0;q<3;q++){
      const offset=q===2?0:(q?1:-1)*(.049+.09*random());
      for(let d=0;d<3;d++){
        const i=3*a+d,h=3*b+d;
        const step=positions[h]-positions[i];
        const down=positions[i+tufts*3]-positions[i];
        const fringe=d===0?-.006:d===1?-length:sin(tau*(k+u)/tufts)*(.009+.004*random());
        positions.push(positions[i]+(u+offset)*step+v*down+(q===2?fringe:0));
        colors.push(((1-u)*colors[i]+u*colors[h])*gain);
      }
      uv.push(uv[2*a],uv[2*a+1]+.17*(q===2));
      roots.push(a);
    }
    index.push(id,id+1,id+2);
  }
  const tail=finish(tailBase,"tail"),tailSkin=tail.geometry;
  const normal=tailSkin.attributes.normal;
  roots.forEach((root,i)=>normal.copyAt(brushRows.length*tufts+i,normal,root));
  const flag=[],swish=[];
  for(let i=0;i<normal.count;i++){
    const p=tailSkin.attributes.position,z=p.getZ(i),t=ramp((-p.getY(i)-.009)/.184);
    flag.push(-.052*t,.021*t,.19*t*z);
    swish.push(0,.018*t,.087*t);
  }
  tailSkin.morphTargetsRelative=true;
  tailSkin.morphAttributes.position=[new T.Float32BufferAttribute(flag,3),new T.Float32BufferAttribute(swish,3)];
  tail.updateMorphTargets();
  const segments=[];
  for(const fore of [true,false])for(const s of [-1,1]){
    const first=count(),rest=(fore?.366:-.445)+s*(fore?.047:-.049);
    const z=s*(fore?.102:.114);
    // Broad shoulders and overlapping thighs taper into the carpus,
    // hock, cannon, fetlock and paired, splayed toes.
    const leg=fore?[
      [.203,.917,.024,.017],[.247,.839,.114,.088],[.305,.745,.14,.119],
      [.327,.648,.129,.12],[.284,.565,.106,.093],[.289,.49,.065,.056],
      [.336,.42,.043,.035],[.352,.361,.029,.027],[.356,.32,.035,.031],
      [.355,.289,.029,.026],[.352,.252,.023,.022],[.35,.166,.019,.018],
      [.348,.122,.023,.021],[.347,.105,.029,.026],[.35,.086,.025,.022],
      [.359,.066,.024,.023],[.373,.044,.024,.023]
    ]:[
      [-.448,.937,.018,.021],[-.425,.888,.122,.081],[-.413,.803,.163,.105],
      [-.409,.694,.158,.105],[-.395,.59,.13,.092],[-.385,.513,.096,.07],
      [-.396,.472,.074,.059],[-.435,.416,.054,.043],[-.478,.364,.037,.031],
      [-.493,.331,.041,.032],[-.49,.300,.030,.026],[-.486,.266,.025,.022],
      [-.48,.214,.021,.019],[-.47,.144,.020,.019],[-.467,.112,.026,.023],
      [-.467,.101,.031,.027],[-.458,.078,.026,.022],[-.442,.046,.026,.024]
    ];
    const joint=leg[fore?8:9][1];
    const x=rest-(fore?.366:-.445);
    const legColor=(u,v,j)=>{
      const [,y]=leg[j];
      const dark=ramp((.32-y)/.25)*.45+.16*ramp((.44-y)*8)*ramp((u+.25)*1.36);
      c.set(stag?0x705037:0x996b48).lerp(C(0x472e24),dark)
        .lerp(C(0xe7bd8b),.34*ramp((.45-y)*7)*ramp((-s*v-.16)*2.1))
        .lerp(C(0x442817),.56*Math.exp(-(((y-joint)/.043)**2))*ramp((u+.9)*.83))
        .lerp(C(0x492a1c),.48*ramp((.123-y)*21));
      // Pale, shorter hairs turn inward at the hock. The extensor
      // tendons catch a narrow band of light above the dark fetlock.
      const tendon=ramp((.37-y)*9)*ramp((y-.107)*15);
      c.lerp(C(0xc39970),ramp((u-.43)/.49)*tendon*.37)
        .lerp(C(0x42352b),ramp((-u-.38)/.62)*tendon*.58);
      return c;
    };
    // Preserve the cannon length from carpus or hock to the fetlock.
    const ankle=leg[fore?13:15],knee=leg[fore?8:9];
    const axisX=row=>row[0]+x*ramp((.57-row[1])/.45);
    const boneX=axisX(knee)-axisX(ankle),boneY=joint-ankle[1];
    loft(leg.map(row=>{
      const [,y,w,d]=row;
      const X=y<joint&&y>ankle[1]?axisX(knee)-boneX*(joint-y)/boneY:axisX(row);
      // Carry the upper leg at the rim of the pelvis, withdrawing
      // gradually under the saddle instead of ending below the belly.
      const medial=fore?.057*ramp((y-.462)/.241):.064*ramp((y-.52)/.233);
      return [X,y,z-s*medial,w,d];
    }),legColor,14,V(0,-1,0));
    for(const k of [-1,1]){
      // Broad rounded heel, narrow split toe, raised coronary band.
      // Pigment and horn grain stay in the undeformed hoof coordinates.
      const base=count();
      loft([[rest-.003,.062,z+.009*k,.013,.012],[rest+.003,.049,z+.012*k,.028,.014],
        [rest+.013,.024,z+.015*k,.039,.017],[rest+.020,.012,z+.016*k,.042,.016],
        [rest+.021,.003,z+.016*k,.039,.015],[rest+.021,0,z+.016*k,0]],
        (u,v,j)=>j===0?0x45301f:j===1?0x4a4036:j===4?0x362e26:j===5?0x241c16:
          c.set(0x302922).lerp(C(0x49433a),.55+.36*v*k),10,V(0,-1,0));
      loft([[rest-.028,.101,z+.013*k,.006],[rest-.038,.088,z+.014*k,.008],
        [rest-.044,.077,z+.013*k,.0004]],0x3b2b20,7);
      for(let j=base;j<count();j++){
        const i=j*3,h=positions[i+1],u=positions[i]-rest-.021;
        if(j<base+50){
          const tip=ramp((u+.007)/.05);
          positions[i+2]=z+.016*k+(positions[i+2]-z-.016*k)*(1-.57*tip)+.0023*k*tip;
          positions[i+1]+=.0028*tip*ramp(h/.017);
        }
        uv[2*j]=u+.54*h+.29*k*(positions[i+2]-z);
        uv[2*j+1]=h;
      }
    }
    segments.push({first,end:count(),fore,offset:(s<0?.5:0)+(fore?.75:0),joint,rest,s,stance:z,
      ankleX:axisX(ankle)-rest-.021,ankleY:ankle[1],boneX,boneY,length2:boneX*boneX+boneY*boneY});
  }
  const legs=finish(animal,"legs",horn);
  const g=legs.geometry,attr=g.attributes.position,raw=attr.array.slice();
  attr.setUsage(T.DynamicDrawUsage);
  g.boundingSphere=new T.Sphere(V(0,.5,0),1.2);
  const brush=typeof document==="undefined"?null:legCoat(T,animal,legs,segments,stocking,stag,young);
  const jointWeights=new Float32Array(raw.length);
  for(const {first,end,joint,ankleY} of segments)for(let i=first;i<end;i++){
    const y=raw[i*3+1],k=i*3;
    jointWeights[k]=ramp((.54-y)/(.54-joint));
    // The cannon is one rigid shaft. A bell-shaped weight here would
    // introduce two extra bends between the hock and the fetlock.
    jointWeights[k+1]=max(0,min(1,(joint-y)/(joint-ankleY)));
    jointWeights[k+2]=ramp((.81-y)/.26);
  }
  // Low-cost bootstrap head, also the source cage in the Blender export.
  // Separate cheek, nasal bridge, brow line and soft jaw landmarks. The
  // orbit shadow is part of the hide, without a raised white eye disk.
  const skull=[
    [-.118,.003,0,0],[-.094,.018,.057,.062],[-.062,.019,.089,.09],
    [-.015,.009,.103,.098],[.036,-.002,.105,.092],[.073,-.002,.099,.081],
    [.107,-.016,.082,.067],[.137,-.03,.066,.058],[.168,-.042,.059,.048],
    [.188,-.054,.058,.046],[.217,-.065,.056,.051],[.242,-.069,.043,.046],[.267,-.064,0,0]
  ];
  loft(skull.map(([x,y,w,d])=>[x,y,0,w,d]),(u,v,j)=>{
    const [x,y,h]=skull[j],Y=y+h*u;
    const orbit=Math.exp(-(((x-.086)/.045)**2+((Y-.026)/.035)**2));
    const brow=Math.exp(-(((x-.063)/.046)**2+((Y-.056)/.016)**2));
    const cheek=ramp((-u-.16)*1.55);
    const blaze=ramp((x-.089)*19)*ramp((.258-x)*16)*ramp((u+.17)*1.62);
    const mask=ramp((x-.144)*14)*ramp((.27-x)*21)*ramp((.46-u)*3.8);
    return C(stag?0x965e39:0xb77649).lerp(C(0x492d22),.49*ramp(u*1.8)+.38*blaze)
      .lerp(C(0xdbb98c),mask*.71)
      .lerp(C(0xe1caa7),cheek*.76+.43*brow)
      .lerp(C(0x382418),min(1,.69*orbit))
      .lerp(C(0x65452d),ramp((x-.197)*19));
  },20,V(1,0,0));
  // Damp, two-lobed rhinarium. Upper lip curls over a pale lower jaw.
  loft([[.216,-.059,0,.014,.023],[.235,-.06,0,.029,.045],[.254,-.059,0,.031,.046],
    [.269,-.061,0,.027,.036],[.278,-.063,0,.017,.02],[.281,-.064,0,0,0]],
    (u,v)=>u>.64?0x433837:u<-.54?0x312321:0x1b1615,16,V(1,0,0));
  loft([[.08,-.068,0,.006,.028],[.113,-.077,0,.028,.045],[.156,-.086,0,.027,.043],
    [.209,-.098,0,.021,.04],[.229,-.103,0,.014,.032],[.247,-.098,0,0]],
    (u,v)=>u>.34?0x51392b:0xc8a984,12,V(1,0,0));
  for(const s of [-1,1]){
    oval(.266,-.054,s*.031,.011,.008,.008,0x090708);
    oval(.259,-.035,s*.017,.006,.002,.005,0x4f4b45);
    loft([[.133,-.077,s*.042,.0005],[.169,-.087,s*.039,.0024],
      [.199,-.094,s*.041,.0025],[.225,-.098,s*.038,.0027],
      [.247,-.095,s*.024,.0015],[.257,-.09,s*.006,.0004]],0x382822,6);
    // Recessed eyelids taper towards the tear duct, with a horizontal
    // pupil, hazel limbus, small skylight and pinpoint reflections.
    oval(.076,.025,s*.072,.029,.017,.013,0x241713);
    oval(.078,.024,s*.079,.021,.014,.011,0x492f1a);
    oval(.081,.025,s*.084,.017,.01,.01,0x100f0e);
    oval(.081,.03,s*.092,.011,.0045,.002,0x393839);
    oval(.091,.032,s*.092,.0035,.0032,.003,0xdcd9cc);
    oval(.085,.033,s*.093,.0017,.0016,.0016,0xb7bcc5);
    loft([[.05,.023,s*.08,.001],[.062,.038,s*.08,.0045],
      [.079,.043,s*.08,.005],[.094,.037,s*.075,.0036],
      [.108,.02,s*.066,.003],[.122,.009,s*.057,0]],0x281910,7);
    // Broader, cupped pinnae with a dusk border and pale inner lining.
    loft([[-.038,.053,s*.049,.021,.017],[-.071,.098,s*.095,.041,.026],
      [-.111,.13,s*.144,.049,.028],[-.144,.153,s*.182,.036,.019],
      [-.167,.166,s*.203,.019,.013],[-.184,.177,s*.216,.001]],
      (u,v)=>u<-.62?0x382820:0x704633,12);
    loft([[-.025,.077,s*.071,.009],[-.05,.1,s*.094,.026,.016],
      [-.083,.139,s*.148,.036,.019],[-.129,.158,s*.182,.024,.015],
      [-.149,.171,s*.201,.009,.007],[-.174,.175,s*.212,0]],
      (u,v,j)=>j>=4?0x714f34:u<-.48?0xc1a07c:v>.64?0xc0996c:0x7f553e,12);
    if(!stag)continue;
    const tine=rows=>loft(rows.map(([x,y,z,r])=>[x,y,s*z,r]),(u,v,j)=>C(0x60422d).lerp(C(0xd9c7a1),ramp(j/(rows.length-1))*.84+.1*u),8);
    tine([[0,.067,.04,.031],[.017,.179,.088,.025],[-.061,.285,.163,.019],[-.168,.383,.197,.018],[-.196,.54,.162,0]]);
    tine([[.014,.131,.072,.016],[.078,.18,.087,.012],[.119,.244,.078,0]]);
    tine([[-.071,.29,.166,.016],[-.02,.369,.191,.011],[-.01,.445,.181,0]]);
    tine([[-.15,.366,.19,.014],[-.111,.429,.212,.008],[-.087,.496,.215,0]]);
  }
  const head=finish(body,"head");
  head.position.set(.695,1.233,0);
  // The youngster is not an adult scaled uniformly. A broader forehead,
  // shorter snout and relatively taller ears distinguish the fawn.
  if(young)head.scale.set(.94,1.085,1.09);
  // Cast shadows use the same weight arrays before and after the bake.
  head.morphTargetInfluences=[0,0,0];
  animal.traverse(o=>{o.raycast=()=>{};o.userData.decorative=true;});

  // Hooves keep their position AND heading in garden space. A foot only
  // acquires a new anchor after completing a step, even when braking,
  // pivoting on the spot, or widening the stance to reach the grass.
  let joinNeck;
  const previous=V(),p=animal.position,tip=V();
  const muzzle=[[.243,-.113,0],[.253,-.108,0],[.264,-.1,0],[.268,-.092,-.016],[.268,-.092,.016],[.221,-.122,0]];
  let priorAngle=0,priorTime=-1,beat=0,effort=0,turning=0,progression=0;
  let foreSwing=0,hindSwing=0,pace=0,transfer=0,load=0;
  // A four-beat walk has separate toe-offs, including the first few
  // steps out of a grazing stance. Track their spacing in both time
  // and distance so a pause never leaves a leg waiting for a clock.
  let sinceLift=1,travelAfterLift=1;
  let frontLoad=0,hindLoad=0,shift=0,settle=0;
  const angle=x=>atan2(sin(x),cos(x));
  function plant(f,size){
    f.airborne=false;f.lift=f.roll=0;
    f.y=ground(f.x,f.z);f.down=0;
    // Sample the turf once at contact under both toes and the heel.
    // This plane stays fixed with the cloven hoof until the next step.
    const r=.036*size;
    f.gradeX=(ground(f.x+r,f.z)-ground(f.x-r,f.z))/(2*r);
    f.gradeZ=(ground(f.x,f.z+r)-ground(f.x,f.z-r))/(2*r);
  }
  function pose(t,grazing,look,range=0,attention=0){
    const size=animal.scale.x,yaw=animal.rotation.y,c=cos(yaw),d=sin(yaw);
    const dx=p.x-previous.x,dz=p.z-previous.z,turn=angle(yaw-priorAngle);
    const elapsed=t-priorTime;
    const distance=hypot(dx/size,dz/size,.47*turn);
    const reset=priorTime<0 || elapsed<0 || elapsed>.36 || distance>.48;
    const dt=reset?0:elapsed,speed=dt>0?distance/dt:0;
    const pivot=!reset && distance>1e-7?.47*abs(turn)/distance:0;
    // A pivot already advances the cycle by the arc under the feet.
    // Shortening the stride a second time made a turning fawn shuffle
    // faster than it ran, particularly on the outside of the bend.
    const stride=(.482+.244*ramp(speed/1.41))*(1-.16*pivot);
    const cycles=reset?0:distance/stride;
    // A reduced-motion visitor can cross the detail boundary mid-step.
    // Refresh the coat, but leave the foot solver frozen at zero dt.
    const steps=reset?1:dt>0?max(1,Math.ceil(cycles/.035),Math.ceil(dt/.021)):0;
    effort+=(ramp(speed/.26)-effort)*(reset?1:1-Math.exp(-14*dt));
    if(reset)sinceLift=travelAfterLift=1;
    for(let step=1;step<=steps;step++){
      const rem=1-step/steps,x=p.x-dx*rem,z=p.z-dz*rem,a=yaw-turn*rem;
      const C=cos(a),D=sin(a);
      // Smaller integration intervals keep contact timing at distance,
      // where the visible mesh updates less often.
      beat=(beat+cycles/steps)%1;
      sinceLift+=dt/steps;
      travelAfterLift+=cycles/steps;
      let settling=segments.some(f=>f.airborne);
      for(let i=0;i<segments.length;i++){
        const f=segments[i],pair=segments[i^1];
        const hx=f.rest+.021+(f.fore?f.s*.096:.02)*grazing,hz=f.stance+f.s*.022*pivot;
        const X=x+size*(C*hx+D*hz),Z=z+size*(C*hz-D*hx);
        if(reset){
          f.x=X;f.z=Z;f.yaw=a;f.stepped=false;plant(f,size);continue;
        }
        const u=(beat+f.offset)%1;
        const separation=hypot(X-f.x,Z-f.z)/size;
        const lateral=abs((X-f.x)*D+(Z-f.z)*C)/size;
        const drift=abs(angle(a-f.yaw));
        if(!f.airborne){
          const trailing=(X-f.x)*(dx+turn*(Z-z))+(Z-f.z)*(dz-turn*(X-x))>0;
          const starter=!f.stepped && f.s===(f.fore?1:-1);
          const late=trailing && (separation>(starter?.04:.164) || lateral>(starter?.025:.078) || drift>.21);
          const due=trailing && u>=.64 && u<.75 && separation>.063;
          const adjust=speed<.045 && !settling && (separation>.071 || drift>.17);
          f.down+=dt/steps;
          if(pair.airborne || (f.down<.093&&separation<.19) || !(late || due || adjust))continue;
          // Delay a coincident toe-off, especially when the two legs
          // on the same side would leave only a narrow line of support.
          // Yield to reach limits on the outside of a tight turn.
          const sideLeg=segments[i^2];
          const sameSide=sideLeg.airborne && sideLeg.progress<.76;
          const urgency=max(separation/.193,lateral/.116,drift/.316);
          const spacing=(sameSide?1.38:1)*(1-ramp((urgency-.79)/.21));
          if(sinceLift<.151*spacing && travelAfterLift<.206*spacing)continue;
          sinceLift=travelAfterLift=0;
          f.airborne=true;f.stepped=true;f.progress=0;f.settle=adjust;settling=true;
          f.startY=f.y;f.startYaw=f.yaw;
          // Lift just enough to clear the pasture during a slow
          // shuffle. A longer swing needs more clearance at the toe.
          f.height=adjust?.036:.042+.049*ramp(speed/1.23)-.009*pivot;
          // Keep the heel in place until even the smaller fawn has made
          // clearance. Freeze both translation and twist before contact.
          f.clear=Math.asin(sqrt(.0069/(size*f.height)))/PI;
          f.weight=0;
        }
        const waiting=hypot((pair.x-x)/size-C*pair.rest-D*pair.stance,
          (pair.z-z)/size+D*pair.rest-C*pair.stance);
        const rate=min(dt*5.55,max(dt/(f.settle?.255:.33),cycles/.36)
          *(1+.38*ramp((waiting-.144)/.105)));
        f.progress=min(1,f.progress+rate/steps);
        // Accelerate out of toe-off and brake for planting. Leave the
        // middle of a long stride at steady speed instead of rushing it.
        const r=f.progress,uSwing=max(0,min(1,(r-f.clear)/(1-2*f.clear)));
        const k=ramp(uSwing);
        const advance=distance>1e-7?ramp(speed/.21)*stride*.279/distance:0;
        const yawLead=T.MathUtils.clamp(turn*advance,-.14,.14);
        const cx=cos(a+yawLead),sx=sin(a+yawLead);
        // Smooth changes in predicted foot placement after a sudden
        // obstacle or change of direction, without moving a planted toe.
        const leadX=dx*advance+size*((cx-C)*hx+(sx-D)*hz);
        const leadZ=dz*advance+size*((cx-C)*hz-(sx-D)*hx);
        const blend=r<.19?1:1-Math.exp(-dt*16/steps);
        f.leadX=(f.leadX??0)*(1-blend)+blend*leadX;
        f.leadZ=(f.leadZ??0)*(1-blend)+blend*leadZ;
        // Keep the advancing hoof to the outside of the supporting one
        // on the inside of a tight turn. The anchored foot stays fixed.
        let tx=X+f.leadX,tz=Z+f.leadZ;
        const clear=.134-f.s*((tx-pair.x)*sx+(tz-pair.z)*cx)/size;
        if(clear>0){tx+=size*clear*f.s*sx;tz+=size*clear*f.s*cx;}
        // Resolve the landing before the hoof comes down. Chasing a
        // moving destination in the final few millimetres made the
        // toes skate horizontally even with zero vertical velocity.
        const predict=(1-r)*ramp((r-.24)/.39)/rate;
        const landing=1-ramp((r-.42)/.25);
        const targetX=tx+predict*(dx+turn*(tz-z));
        const targetZ=tz+predict*(dz-turn*(tx-x));
        const targetYaw=angle(a+yawLead+predict*turn-f.startYaw);
        if(landing===1){
          f.landX=targetX;f.landZ=targetZ;f.landYaw=targetYaw;
        }else{
          f.landX+=landing*(targetX-f.landX);f.landZ+=landing*(targetZ-f.landZ);
          f.landYaw+=landing*angle(targetYaw-f.landYaw);
        }
        // Approach the predicted touchdown by the remaining fraction of
        // the arc. Do not snap to a new target if the visitor changes
        // direction during the swing, or if the next step hits a barrier.
        const txLeft=f.landX-f.x,tzLeft=f.landZ-f.z;
        const brake=ramp(min(uSwing,1-uSwing)/.26);
        const stepLimit=dt*size*brake*(f.settle?1.25:2.78+1.79*ramp(speed/1.3))/steps;
        const move=min((k-f.weight)/max(.00001,1-f.weight),stepLimit/max(.00001,hypot(txLeft,tzLeft)));
        f.x+=txLeft*move;f.z+=tzLeft*move;
        f.weight=k;
        f.yaw=f.startYaw+k*f.landYaw;
        f.lift=f.height*sin(PI*r)**2;
        f.roll=sin(tau*r)*(f.fore?.36:.30)*ramp((f.lift*size-.004)/.032);
        f.y=max(ground(f.x,f.z),f.startY+(ground(f.landX,f.landZ)-f.startY)*k);
        if(r===1)plant(f,size);
      }
    }
    previous.copy(p);priorAngle=yaw;priorTime=t;
    // A pivot needs many short steps. Do not bob the head and torso
    // at the same amplitude as a full forward stride on every shuffle.
    const follow=reset?1:1-Math.exp(-10*dt);
    turning+=((dt?T.MathUtils.clamp(turn/dt/1.75,-1,1):0)-turning)*follow;
    progression+=((dt?ramp(hypot(dx,dz)/(size*dt*.68)):0)-progression)*follow;
    const walking=effort,phase=beat,drive=walking*(.16+.84*progression);
    // Use actual foot displacement, including the final half step at a
    // halt. The body should not keep marching if the path is obstructed.
    const strideOf=f=>c*(f.x-p.x)/size-d*(f.z-p.z)/size-f.rest-.021;
    const fore=(strideOf(segments[1])-strideOf(segments[0]))*.5-.096*grazing;
    const hind=(strideOf(segments[3])-strideOf(segments[2]))*.5;
    const muscle=reset?1:1-Math.exp(-20*dt);
    foreSwing+=(T.MathUtils.clamp(fore/.153,-1,1)-foreSwing)*muscle;
    hindSwing+=(T.MathUtils.clamp(hind/.153,-1,1)-hindSwing)*muscle;
    skin.morphTargetInfluences[4]=T.MathUtils.clamp(foreSwing-.18*frontLoad,-1,1);
    skin.morphTargetInfluences[5]=hindSwing;
    const velocity=dt?hypot(dx,dz)/(dt*size):0;
    transfer+=(T.MathUtils.clamp((velocity-pace)*2.7,-1,1)-transfer)*follow;
    pace+=(velocity-pace)*(reset?1:1-Math.exp(-4.2*dt));

    // Blend the actual planes under the planted toes. A rising hoof
    // transfers its load to the other feet. This avoids inferring a
    // cross-slope from fore/hind feet staggered along the travel axis.
    let total=0,gx=0,gz=0,rise=0,pressure=0,front=0,rear=0,impact=0;
    for(const f of segments){
      const w=1-ramp(f.lift/.045);
      gx+=w*f.gradeX;gz+=w*f.gradeZ;total+=w;
      rise+=w*(f.y-p.y-f.gradeX*(f.x-p.x)-f.gradeZ*(f.z-p.z));
      // Transfer the weight before the next hoof leaves the pasture.
      // The shoulder and croup settle separately after each touchdown.
      const liftOff=f.airborne?ramp(f.progress/.21)*(1-ramp((f.progress-.72)/.28)):0;
      const weight=1-liftOff;
      pressure+=weight*f.s*(f.fore?.63:.37);
      if(f.fore)front+=weight*f.s;else rear+=weight*f.s;
      const strike=f.airborne||!f.stepped?0:ramp(1-abs(f.down-.065)/.098);
      f.compression=(f.compression??0)+(strike-(f.compression??0))*follow;
      impact+=strike*(f.fore?.67:.33);
    }
    rise/=total*size;
    const pitch=T.MathUtils.clamp(atan2(c*gx-d*gz,total),-.19,.19);
    const bank=T.MathUtils.clamp(-atan2(d*gx+c*gz,total),-.12,.12);
    // Turn around the rib cage, not a point on the ground. Lower the
    // shoulders and shift the weight towards the supporting foreleg to feed.
    load+=(pressure-load)*follow;
    frontLoad+=(front-frontLoad)*follow;
    hindLoad+=(rear-hindLoad)*follow;
    settle+=(impact-settle)*follow;
    shift+=((.012*drive*sin(tau*phase)-.031*turning)-shift)*follow;
    // Rock onto the planted diagonal, then rebound after impact.
    // Derive the vertical motion from support and reach so a short
    // adjustment carries less momentum than a full walking stride.
    const spanning=foreSwing*foreSwing+hindSwing*hindSwing;
    const bob=.0033*sin(t*2.2)-.014*settle+
      drive*(.009*(abs(frontLoad)+abs(hindLoad))-.007*spanning);
    const bow=.032*grazing*grazing-.026*transfer+.011*(foreSwing**2-hindSwing**2)
      +.014*(abs(frontLoad)-abs(hindLoad));
    const roll=bank+.018*drive*cos(tau*phase)-.022*load+.022*turning;
    // Stance legs are phase-shifted by a quarter cycle. The rib cage
    // counter-rotates slightly as each shoulder passes over the carpus.
    body.rotation.set(roll,.022*drive*sin(tau*phase-.2)-.025*turning+.024*(frontLoad-hindLoad),pitch-bow);
    body.scale.z=1+.012*sin(t*2.19)+.008*drive*sin(tau*2*phase);
    const pivotY=.73;
    body.position.set(.046*grazing-.017*transfer+pivotY*sin(pitch-bow),
      bob-.021*grazing+rise+pivotY*(1-cos(pitch-bow)*cos(roll)),
      shift+.038*load-pivotY*sin(roll)*cos(pitch-bow));
    body.updateMatrix();
    const m=body.matrix.elements;
    // The tip lags the root on a fly flick; the flag rises when alerted.
    const flick=ramp(1-abs(t%5.8-.61)/.5);
    tailBase.rotation.z=-.065-.041*sin(2*t)-.18*flick-.23*attention;
    tailBase.rotation.x=.063*sin(4*t)+.087*walking*sin(phase*tau)+.29*flick*sin(14*t);
    tail.morphTargetInfluences[0]=.7*attention+.26*flick;
    tail.morphTargetInfluences[1]=.18*turning+.66*flick*sin(14*t-1.31)+.12*walking*sin(phase*tau-1.1);
    for(const f of segments){
      const {first,end,fore,rest,stance,lift,roll}=f;
      const ox=(f.x-p.x)/size,oz=(f.z-p.z)/size;
      const reach=c*ox-d*oz-rest-.021,side=d*ox+c*oz-stance;
      const support=(f.y-p.y)/size;
      const turnCos=cos(f.yaw-yaw)-1,turnSin=sin(f.yaw-yaw);
      const soleX=(f.gradeX*cos(f.yaw)-f.gradeZ*sin(f.yaw))*(1-ramp(lift/.03));
      const soleZ=(f.gradeX*sin(f.yaw)+f.gradeZ*cos(f.yaw))*(1-ramp(lift/.03));
      const tuck=lift*(fore?1.09:-.89)+(fore?.014:-.017)*f.compression;
      const swing=(fore?foreSwing:hindSwing)*f.s;
      const shoulder=.24*reach+(fore?.021:.012)*swing;
      const muscleLift=swing*(fore?.018:-.012)-.019*f.compression+.088*lift;
      // Let the triceps take the impact first. As the carpus bends
      // forward the elbow folds back, preserving the chest clearance.
      const carried=fore?f.s*frontLoad:0;
      const brace=fore?f.compression+.42*carried:0;
      const flexion=fore?.42*lift+.013*brace:0;
      // Bound the bend before solving height. A sharp reversal can
      // put a foot farther back than a normal stride for one frame.
      // Aim the sole through the swing arc and solve back up to the
      // fetlock. Rolling around a stationary ankle instead displaces the
      // sole up to 4 cm and reverses its travel near lift and touchdown.
      const flex=sin(roll),fold=cos(roll)-1;
      const ankleShift=f.ankleY*flex+f.ankleX*fold;
      const ankleRise=f.ankleY*fold-f.ankleX*flex;
      const carriedX=f.ankleX+ankleShift;
      const spanZ=-side*.43+turnSin*carriedX;
      const radius=sqrt(max(0,f.length2-spanZ*spanZ-.004));
      const neutral=reach+ankleShift+turnCos*carriedX-f.boneX;
      const joint=T.MathUtils.clamp(reach*.625+tuck,neutral-radius,neutral+radius);
      const ankleHeight=lift+support+ankleRise+f.ankleX*soleX;
      const spanX=joint-neutral;
      const jointHeight=ankleHeight+sqrt(max(.004,f.length2-spanX*spanX-spanZ*spanZ))-f.boneY;
      for(let i=first;i<end;i++){
        const k=3*i,x=raw[k],y=raw[k+1],z=raw[k+2];
        const elbow=jointWeights[k],foot=jointWeights[k+1],lower=jointWeights[k+2];
        const toeX=x-rest-.021,toeZ=z-stance;
        const triceps=fore?ramp((y-.36)/.173)*ramp((.688-y)/.137):0;
        const dx=shoulder*(1-elbow)+joint*(elbow-foot)+reach*foot-triceps*flexion;
        const dy=muscleLift*(1-elbow)+jointHeight*(elbow-foot)+(lift+support)*foot+
          triceps*(.29*lift+.012*brace);
        const hoof=y<f.ankleY-.0001;
        const curl=hoof?y*flex+toeX*fold:ankleShift;
        // The fetlock carries the twisting hoof, not the reverse. Interpolate
        // the two end points above it and roll the toes only underneath it.
        const offset=hoof?toeX+curl:carriedX,across=hoof?toeZ:0;
        const bx=(m[0]-1)*x+m[4]*y+m[8]*z+m[12];
        const by=m[1]*x+(m[5]-1)*y+m[9]*z+m[13];
        const bz=m[2]*x+m[6]*y+(m[10]-1)*z+m[14];
        attr.array[k]=x+dx+bx*(1-lower)+(curl+turnCos*offset+turnSin*across)*foot;
        attr.array[k+1]=y+dy+by*(1-lower)+foot*(hoof?toeX*soleX+toeZ*soleZ-toeX*flex+y*fold:f.ankleX*soleX+ankleRise);
        attr.array[k+2]=z+bz*(1-lower)+side*(.57*elbow+.43*foot)+
          (turnCos*across-turnSin*offset)*foot+f.s*(max(0,lift-.013)*.154+
            triceps*(.006*brace+.082*lift));
      }
    }
    attr.needsUpdate=true;g.computeVertexNormals();brush?.(m,range);
    const left=(t+.45*sin(t*.48))%5.49,right=(t+1.91+.56*sin(t*.91))%6.21;
    const blink=(t+.47+.34*sin(t*.8))%4.57;
    head.morphTargetInfluences[0]=ramp(1-abs(left-.6)/.3);
    head.morphTargetInfluences[1]=ramp(1-abs(right-.6)/.28);
    head.morphTargetInfluences[2]=ramp(1-abs(blink-.32)/.116);
    const biteAngle=(young?7.48:stag?5.96:6.62)*t+.65*sin(1.8*t)+.13*cos(3.7*t);
    const bite=.5+.5*sin(biteAngle);
    const chew=ramp(1-abs(t%9.31-3.3)/2.09)*(1-progression);
    // The fine muzzle, ear tufts and jaw rig resolve only close to the
    // herd. Keep the baked head at distance and retain the rig once made.
    if(head.userData.blenderSurface && (range<22 || head.morphTargetInfluences.length>3)){
      if(head.morphTargetInfluences.length===3){
        groom(T,head,stag,young);
        joinNeck=occiput(T,skin,head);
        head.material=face;
      }
      const listen=.23+.49*attention+.08*sin(2.37*t);
      head.morphTargetInfluences[4]=listen-.22*look+.076*cos(3.7*t);
      head.morphTargetInfluences[5]=listen+.22*look-.048*sin(3.2*t);
      head.morphTargetInfluences[3]=max(grazing,.78*chew)*bite;
    }
    // Latch onto a tuft for several jaw closures. The muzzle turns
    // to the next patch only after the head has lifted out of the grass.
    const mouthful=t*(young?.466:stag?.382:.412)+.072*sin(1.61*t);
    const patch=Math.floor(mouthful),q=mouthful-patch;
    const next=ramp((q-.61)/.34),seek=sin(patch*2.39)*(1-next)+sin((patch+1)*2.39)*next;
    const tug=ramp((q-.49)/.16)*(1-ramp((q-.77)/.23));
    // A tentative dip should not pull the entire neck down before
    // a walk. Ease into the full reach once the animal commits to feed.
    const reach=grazing*ramp(grazing/.32);
    const f=reach+(1-reach)*(.168*progression+.036*effort)*(1-.93*attention);
    const down=f*f,mid=2*f*(1-f),rest=(1-f)*(1-f);
    skin.morphTargetInfluences[0]=mid;skin.morphTargetInfluences[1]=down;
    // Sweep the muzzle between bites. While walking the neck leads a
    // bend, then recentres instead of sliding around a fixed eye line.
    look=T.MathUtils.clamp((1-.92*down)*look-.49*turning*(1-grazing)+f*(.52*seek+.019*cos(biteAngle)),-1,1);
    skin.morphTargetInfluences[2]=look;
    skin.morphTargetInfluences[6]=look*(down+.32*mid);
    skin.morphTargetInfluences[7]=cos(.83*look)-1;
    head.position.set(.695*rest+.957*mid+.792*down,1.233*rest+.917*mid+.29*down,.132*look);
    head.rotation.set(.031*sin(1.29*t)+.026*look-.63*roll,-look*.83,
      -.149-.631*f+.105*attention*(1-f)+.078*tug*grazing+.024*cos(biteAngle)*grazing+
      .016*cos(3.1*t)+.047*sin(.87*t)*(1-grazing)+.023*drive*cos(tau*2*phase)-.56*pitch-.44*(bow-.032*down),"YXZ");
    // On a convex bank the four hooves and the grass below the nose
    // lie on different planes. Probe both lips, then distribute the
    // correction down the neck, matching the latest mouthful of grass.
    let lift=0;
    if(f>.77){
      let gap=Infinity;
      for(const [x,y,z] of muzzle){
        tip.set(x,y,z).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position).applyMatrix4(body.matrix);
        const h=ground(p.x+size*(c*tip.x+d*tip.z),p.z+size*(c*tip.z-d*tip.x));
        gap=min(gap,tip.y+(p.y-h)/size);
      }
      const target=.011+.011*bite+.079*tug+.005*(1+sin(t*1.8))+.72*(1-f);
      lift=T.MathUtils.clamp((target-gap)/m[5],-.105,.15)*ramp((f-.77)/.20);
    }
    skin.morphTargetInfluences[3]=lift;
    head.position.y+=lift;
    joinNeck?.(range);
  }
  return {animal,pose,segments,head};
}

// Ground the herd in the same local space as the walking surface. The
// darkening below each hoof fades on lift, independently of sun angle.
// All eighteen soft contacts share one mesh, even in overcast weather.
function pasture(T,root,herd,ground,materials,lightField){
  const press=turfPressure(root);
  const count=herd.length*6,sides=14,rings=4,indices=[];
  const geo=new T.BufferGeometry(),tip=new T.Vector3();
  const pos=new T.BufferAttribute(new Float32Array(count*(1+rings*sides)*3),3);
  const rgba=new T.BufferAttribute(new Float32Array(pos.count*4),4);
  const radial=Array.from({length:sides},(_,j)=>[cos(j*tau/sides),sin(j*tau/sides)]);
  for(let n=0;n<count;n++){
    const i=n*(1+rings*sides);
    for(let j=0;j<sides;j++){
      let a=i+1+j,b=i+1+(j+1)%sides;
      indices.push(i,b,a);
      for(let k=1;k<rings;k++,a+=sides,b+=sides)
        indices.push(a,b,b+sides,a,b+sides,a+sides);
    }
  }
  geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
  geo.setAttribute('color',rgba.setUsage(T.DynamicDrawUsage));
  geo.setIndex(indices);
  const shade=new T.MeshBasicMaterial({transparent:true,vertexColors:true,
    color:0x14170c,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const shadow=new T.Mesh(geo,shade);
  shadow.name='sika-ground-contact';
  shadow.frustumCulled=false;
  root.add(shadow);
  materials.push(shade);
  let cursor;
  function pool(x,y,z,yaw,rx,rz,alpha,gx=0,gz=0){
    const c=cos(yaw),s=sin(yaw);
    pos.setXYZ(cursor,x,y+.001,z);rgba.setXYZW(cursor++,1,1,1,alpha);
    for(let k=1;k<=rings;k++){
      const r=k/rings,w=alpha*(1-r*r)**3;
      for(const [u,v] of radial){
        const dx=r*(rx*u*c+rz*v*s),dz=r*(rz*v*c-rx*u*s);
        pos.setXYZ(cursor,x+dx,y+.001+dx*gx+dz*gz,z+dz);
        rgba.setXYZW(cursor++,1,1,1,w);
      }
    }
  }
  // A single batch of bent blades. The root stays put as the upper
  // half folds away from a hoof or a grazing mouth. Interpolate at the
  // root of each blade, so its edges cannot separate on a sharp bend.
  const zones=Array.from({length:herd.length*4},()=>new T.Vector4());
  const lips=herd.map(()=>new T.Vector4());
  const blades=new T.BufferGeometry(),points=[],colors=[],stems=[],faces=[];
  let seed=92015;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  // Smaller, staggered tufts leave fewer bare patches beneath the mouth.
  // Keep the whole pasture in one 16-bit mesh, including the bank edges.
  for(let k=0;k<86*50;k++){
    const cx=33.3+10.9*(k%86+random())/86,cz=-17.65+6.34*(Math.floor(k/86)+random())/50;
    const patch=.73+.31*random()+.16*sin(3*cx+cz)*cos(cz*4);
    const tone=.62+random()*.52;
    for(let j=0;j<3;j++){
      const a=tau*random(),c=cos(a),s=sin(a);
      const x=cx+.143*(random()-.5),z=cz+.143*(random()-.5),y=ground(x,z);
      const h=(.036+.048*random())*patch,l=h*(.32+random()*.65),w=.00145+.00235*random();
      const i=points.length/3,red=.186+.109*random(),green=.259+.101*random();
      function edge(dx,height,dz,t){
        points.push(x+dx,y+height,z+dz);
        colors.push(red*t*tone,green*t*tone,.066*t*tone);
        stems.push(x,height,z,h);
      }
      edge(-s*w,-.004,c*w,.17);edge(s*w,-.004,-c*w,.17);
      edge(.3*c*l-.64*s*w,.62*h,.3*s*l+.64*c*w,.49);
      edge(.3*c*l+.64*s*w,.62*h,.3*s*l-.64*c*w,.49);
      edge(l*c,h,l*s,.97);
      faces.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
    }
  }
  blades.setAttribute('position',new T.Float32BufferAttribute(points,3));
  blades.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  blades.setAttribute('stem',new T.Float32BufferAttribute(stems,4));
  blades.setIndex(faces);blades.computeVertexNormals();
  const grass=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.95});
  grass.onBeforeCompile=s=>{
    s.uniforms.contacts={value:zones};
    s.uniforms.grazingLips={value:lips};
    // Backlit blades transmit some of the overhead light. Blend the
    // two faces towards the turf normal to avoid black edge-on flicker.
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(normal*.31+mat3(viewMatrix)[1]);
    `);
    s.vertexShader=`attribute vec4 stem;
      uniform vec4 contacts[${zones.length}],grazingLips[${lips.length}];
      `+
      s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float bend=0.0;
        for(int j=0;j<${zones.length};j++){
          vec4 foot=contacts[j];
          vec2 delta=stem.xz-foot.xy;
          bend=max(bend,foot.w*(1.-smoothstep(.49,1.,dot(delta,delta)*foot.z)));
        }
        // The jaw parts the outer leaves. Only stems long enough to
        // reach the lower lip fold inward. Ease the grip as it lifts
        // and let each blade spring back at its own length.
        for(int j=0;j<${lips.length};j++){
          vec4 lip=grazingLips[j];
          vec2 delta=stem.xz-lip.xz;
          float d2=dot(delta,delta);
          if(lip.w>0. && d2<.0144 && stem.y>0.){
            float height=lip.y-(position.y-stem.y);
            float t=stem.y/stem.w;
            float reach=length(vec2(max(0.,sqrt(d2)-.036),height));
            float grip=lip.w*(1.-smoothstep(.0016,.0081,d2))
              *(1.-smoothstep(.94,1.32,reach/stem.w));
            float part=lip.w*(1.-smoothstep(.0025,.0144,d2))*(1.-grip);
            transformed.xz+=((lip.xz-position.xz)*.66*grip+delta*.18*part)*t*t;
            transformed.y+=min(.004,height-stem.w)*grip*t*t;
            bend=max(bend,.29*part);
          }
        }
        transformed.y-=max(0.,stem.y)*bend;
        if(stem.y>0.)transformed.xz+=(position.xz-stem.xz)*(.31*bend);
      `);
  };
  lightField?.receive(grass,false);
  materials.push(grass);
  const lawn=new T.Mesh(blades,grass);
  lawn.name='sika-pasture';
  root.add(lawn);
  return (range)=>{
    shadow.visible=range<22;
    lawn.visible=range<25;
    if(!lawn.visible)return;
    cursor=0;
    let zone=0,mouth=0;
    for(const {animal,segments,head} of herd){
      const p=animal.position,s=animal.scale.x,a=animal.rotation.y;
      pool(p.x,p.y,p.z,a,.99*s,.48*s,.32);
      for(const f of segments){
        const height=f.lift*s;
        pool(f.x,f.y,f.z,f.yaw,.131*s+height,.085*s+height,.79-.7*ramp(height/.074),f.gradeX,f.gradeZ);
        const weight=1-ramp((height-.006)/(.093*s));
        press(f.x,f.z,f.yaw,.178*s,.142*s,weight);
        zones[zone++].set(f.x,f.z,1/(.173*s)**2,weight);
      }
      // Follow the moving lip seam just below the nose pad, including
      // the lateral excursion of the jaw during a bite.
      const chew=head.morphTargetInfluences[3]??0;
      tip.set(.263-.003*chew,-.091-.005*chew,.004*chew).multiply(head.scale).applyQuaternion(head.quaternion)
        .add(head.position).applyMatrix4(head.parent.matrix)
        .multiplyScalar(s).applyQuaternion(animal.quaternion).add(p);
      const y=ground(tip.x,tip.z),gap=tip.y-y;
      pool(tip.x,y,tip.z,a,.265*s,.19*s,.48*(1-ramp(gap/.315)));
      const touch=1-ramp((gap-.025)/.079);
      press(tip.x,tip.z,a,.105*s,.082*s,.31*touch);
      lips[mouth++].set(tip.x,tip.y,tip.z,touch*(.96-.19*chew));
    }
    pos.needsUpdate=rgba.needsUpdate=true;
  };
}

export function gardenDeer(T,root,{materials,textures,ground,barriers=[],lightField,invalidate,coats}){
  const group=new T.Group();group.name="garden-deer";root.add(group);
  const fur=new T.MeshStandardMaterial({vertexColors:true,map:coat(T,textures,false,coats?.flank),roughness:.96});
  const hide=new T.MeshStandardMaterial({vertexColors:true,map:coat(T,textures,true,coats?.hide),roughness:.91});
  // Soft hair scattering rises on the silhouettes of neck and haunch.
  fur.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      float velvet=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      reflectedLight.indirectDiffuse+=(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)
        *velvet*vec3(.32,.41,.46);
    `);
  };
  materials.push(fur,hide);lightField?.receive(fur,false);lightField?.receive(hide,false);
  const finish=animalFinish(T,textures,invalidate);
  finish?.surface(fur,"flank",.042);
  finish?.surface(hide,"fur",.013);
  // The upper leg shares the saddle pattern. Shorter hairs turn
  // towards the ankle, using separate material coordinates so they
  // do not stretch with the hide over a flexed knee.
  const stocking=hide.clone();
  materials.push(stocking);
  stocking.onBeforeCompile=s=>{
    s.uniforms.sikaMantle={value:fur.map};
    s.vertexShader="attribute vec3 saddleUV;varying vec3 mantle;\n"+s.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nmantle=saddleUV;");
    s.fragmentShader="uniform sampler2D sikaMantle;varying vec3 mantle;\n"+
      s.fragmentShader.replace("#include <map_fragment>",`
        vec3 coat=texture2D(sikaMantle,mantle.xy).rgb;
        vec3 leg=texture2D(map,vMapUv).rgb*vec3(.275,.113,.042);
        diffuseColor.rgb*=mix(leg,coat,mantle.z);
      `);
  };
  lightField?.receive(stocking,false);
  // Keep the eye and nose in the same draw as the surrounding coat.
  // Only the moist regions pick up the moving catchlight and sky.
  const face=hide.clone();
  materials.push(face);
  face.onBeforeCompile=shader=>{
    shader.vertexShader="attribute float moisture; varying float sheen;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\n sheen=moisture;");
    shader.fragmentShader="varying float sheen;\n"+shader.fragmentShader
      .replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        // Reuse the filtered hide sample for the pebbled muzzle. The
        // smooth cornea has a higher moisture value and stays clear.
        float cornea=smoothstep(.67,.97,sheen);
        float pore=clamp((sampledDiffuseColor.r-.78)*3.,-1.,1.)*(1.-cornea);
        roughnessFactor=mix(roughnessFactor,.11+.21*pore,sheen);
      `).replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 R=reflect(-inverseTransformDirection(normalize(vViewPosition),viewMatrix),N);
        float sky=smoothstep(-.06,.26,R.y)*(.48+.52*smoothstep(.15,.48,R.y));
        float pin=pow(max(0.,dot(reflect(-normalize(vViewPosition),normal),normalize(vec3(.35,.64,.69)))),104.);
        float light=length(ambientLightColor)+.9*length(irradiance);
        vec3 horizon=mix(vec3(.19,.22,.13),vec3(.72,.85,1.),sky);
        vec3 highlight=horizon*sky*(.039+.044*cornea)+vec3(.89,.92,1.)*pin*(.53+.31*pore);
        reflectedLight.indirectSpecular+=highlight*sheen*sheen*min(1.,light);
      `);
  };
  lightField?.receive(face,false);
  // Fine horn fibres run lengthwise, with shallow growth bands and
  // burnished outer walls. Filter out grooves smaller than one pixel.
  const horn=new T.MeshStandardMaterial({vertexColors:true,roughness:.6});
  horn.onBeforeCompile=s=>{
    s.vertexShader="varying vec2 hornUV;\n"+s.vertexShader.replace("#include <uv_vertex>",
      "#include <uv_vertex>\n hornUV=uv;");
    s.fragmentShader="varying vec2 hornUV;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float grain=hornUV.x*1970.+1.4*sin(151.*hornUV.x+54.*hornUV.y);
      float wear=(1.-smoothstep(.001,.006,length(fwidth(hornUV))));
      float fluting=sin(grain)+.63*sin(1.73*grain+29.*hornUV.y);
      float band=sin(hornUV.y*763.+.85*cos(hornUV.x*73.));
      diffuseColor.rgb*=vec3(1.04,1.10,1.14)*(1.+wear*(.055*fluting+.044*band));
    `);
  };
  materials.push(horn);lightField?.receive(horn,false);
  const herd=[];
  const {clamp,smoothstep}=T.MathUtils;
  function add(x,z,size,angle,stag=false){
    const young=size<.8;
    const {animal,pose,segments,head}=sika(T,stag,fur,hide,ground,stocking,young,face,horn);
    group.add(animal);
    // A static pose still needs its new baked keys and close-range coat
    // if reduced motion is enabled or the visitor approaches a resting deer.
    let refresh=false,near=false;
    finish?.sculpt(animal,g=>{bendNeck(T,g);coloration(g,stag,young);refresh=true;});
    // Simulate continuously even while distant. Commit root and leg
    // geometry together so a throttled stride cannot drag planted feet.
    const p=new T.Vector3(x,ground(x,z),z);
    animal.position.copy(p);
    animal.scale.setScalar(size);
    const index=herd.length,delay=index*3.12;
    // The herd browses across the pasture together, sampling different
    // tufts. Hold a destination through the approach and change patches
    // between walks. A continuously orbiting target makes an animal pivot
    // around the same bare patch instead of stopping to graze there.
    const rate=young?.472:stag?.46:.441,phase=young?1.6:stag?1.82:2.87;
    const width=young?1.02:stag?1.56:1.26;
    const target=new T.Vector2();
    function patch(u){
      const cycle=u/tau,stop=Math.floor(cycle),blend=ramp((cycle-stop-.52)/.33);
      const from=stop*2.4+phase,to=from+2.4;
      const sway=width*((1-blend)*cos(from)+blend*cos(to));
      const across=(1-blend)*sin(from)+blend*sin(to);
      const drift=(stop+blend)*tau/rate-delay;
      const east=1.52*sin(.058*drift),north=.48*sin(.084*drift);
      return target.set(x+east+sway,z+north-.44*sway+.63*across);
    }
    const clearance=other=>1.04*(size+other.animal.scale.x);
    let heading=angle,speed=0,feed=index===1?1:0,look=0,lastPose=-1;
    let turnRate=0,attention=0,lastRange=-1,retreat=0;
    const signal={alarm:0,prior:0,heading};
    let ears=0,watch=0,glimpse=0,returning=false;
    animal.rotation.y=-heading;
    const tick=(eye,t,dt)=>{
      const a=t+delay,dx=eye.x-p.x,dz=eye.z-root.position.z-p.z;
      const range=hypot(dx,dz,eye.y-1);
      // Raise the ears first. A passing visitor gets a glance. A fast
      // approach brings the head up earlier and prompts a longer retreat.
      const closing=lastRange>0&&dt>0?clamp((lastRange-range)/dt,0,2):0;
      lastRange=range;
      const alarm=1-smoothstep(range-.43*closing,1.36,3.32);
      const startled=max(alarm,(1-smoothstep(range,2.9,5.8))*(.38+.31*closing));
      // Respond to a nearby animal's direct alarm, never to a relayed
      // signal. Read the previous tick for all three to avoid feedback.
      // The ears swivel before the neck rises, then the animal looks
      // toward its companion. The fawn watches its mother most closely.
      signal.alarm=alarm;
      let warning=0,bearing=0;
      for(const other of herd){
        if(other.p===p||!other.signal.prior)continue;
        const ox=other.p.x-p.x,oz=other.p.z-p.z;
        const strength=sqrt(other.signal.prior)*(1-smoothstep(hypot(ox,oz),3.1,8.8))*
          (young&&other===herd[1]?1:.84);
        if(strength>warning){
          warning=strength;bearing=sin(atan2(oz,ox)-heading);
        }
      }
      ears+=(warning-ears)*(1-Math.exp(-(warning>ears?10:2.4)*dt));
      watch+=(ears-watch)*(1-Math.exp(-(ears>watch?4.6:1.26)*dt));
      glimpse+=(bearing*ears-glimpse)*(1-Math.exp(-4.1*dt));
      const alert=max(startled,watch);
      attention+=(alert-attention)*(1-Math.exp(-(alert>attention?9:1.55)*dt));
      retreat+=(alarm-retreat)*(1-Math.exp(-(alarm>retreat?6:1.95)*dt));
      const beat=rate*a+.17*sin(a*.28+angle);
      let {x:X,y:Z}=patch(beat);
      const arrive=smoothstep(hypot(X-p.x,Z-p.z),.19,.94);
      const walk=smoothstep(sin(beat)+.26*cos(.93*a),.31,.82)*arrive;
      let follow=0;
      if(young){
        // Rejoin the doe at her flank rather than walking to her centre.
        // Use the simulated pose even when the distant mesh updates
        // less often, so her route does not depend on camera distance.
        const mother=herd[1];
        const alpha=mother.signal.heading,side=.56*sin(.31*t);
        // Stay with the doe after a scare. Distinct thresholds keep
        // the fawn from starting and stopping at the edge of her range.
        const distance=hypot(mother.p.x-p.x,mother.p.z-p.z);
        if(distance>3.58-.91*watch)returning=true;
        if(distance<2.24)returning=false;
        follow=returning?smoothstep(distance,2.24,3.8):smoothstep(distance,2.6,4.8);
        X+=(mother.p.x-1.22*cos(alpha)+side*sin(alpha)-X)*follow;
        Z+=(mother.p.z-1.22*sin(alpha)-side*cos(alpha)-Z)*follow;
      }
      const away=smoothstep(retreat,.09,.38);
      let vx=(X-p.x)*(1-away)-dx*away,vz=(Z-p.z)*(1-away)-dz*away;
      // Steer before the shoulders meet. Keep extra room in front of
      // a grazing head while still allowing the fawn to approach a flank.
      let separate=0,space=1;
      for(const other of herd){
        if(other.p===p)continue;
        const ex=p.x-other.p.x,ez=p.z-other.p.z,len=hypot(ex,ez);
        if(len>3.1)continue;
        const y=other.signal.heading;
        const facing=max(0,-(ex*cos(heading)+ez*sin(heading))/len);
        const toward=max(0,(ex*cos(y)+ez*sin(y))/len);
        // Ease off before reaching the other animal. On a head-on
        // approach, both take their own right to pass. A feeding
        // companion can keep grazing while the walker gives way.
        const radius=clearance(other);
        const limit=radius+.18*(facing**3+toward**3);
        const pressure=1-smoothstep(len,limit-.04,limit+.61);
        const giveWay=pressure*facing*toward*.83;
        space=min(space,1-facing*(1-smoothstep(len,radius,radius+.55)));
        separate=max(separate,1-smoothstep(len,radius,radius+.24));
        vx+=pressure*ex*1.53+giveWay*ez;
        vz+=pressure*ez*1.53-giveWay*ex;
      }
      const calm=1-smoothstep(max(walk,follow,separate),.03,.32);
      const graze=calm*(1-smoothstep(attention,.18,.62))*smoothstep(cos(.51*a+(stag?1.86:1)),-.69,-.06);
      feed+=(graze-feed)*(1-Math.exp(-(2.62+2.4*attention)*dt));
      vx+=max(0,34.3-p.x)*2.9-max(0,p.x-43.64)*2.9;
      vz+=max(0,-16.86-p.z)*2.9-max(0,p.z+12.02)*2.9;
      const desired=atan2(vz,vx);
      const error=atan2(sin(desired-heading),cos(desired-heading));
      const moving=max(retreat,walk,follow,separate);
      const turnLimit=1.19+.5*retreat;
      const turn=clamp(error*2.44,-turnLimit,turnLimit)*moving*(1-feed);
      turnRate+=(turn-turnRate)*(1-Math.exp(-7.1*dt));
      heading+=turnRate*dt;
      signal.heading=heading;
      const pace=max(walk*.51,retreat*1.22,follow*.81,separate*.34);
      // An outside hoof travels farther in a turn, especially on the
      // shorter fawn. Budget translation and rotation together so a
      // planted hoof never has to skate to keep up with the torso.
      const drive=pace*(1-(.89-.07*retreat)*smoothstep(abs(error),.92,2.59))*(1-feed);
      const intended=min(drive*space,size*(1.15-.39*abs(turnRate)));
      speed+=(intended-speed)*(1-Math.exp(-(intended>speed?3.7:5.86)*dt));
      const move=dt*speed;
      const u=p.x+move*cos(heading),v=p.z+move*sin(heading);
      const safe=u>32.8&&u<45.14&&v< -10.82&&v> -18.21 &&
        !barriers.some(b=>abs(u-b.x)<.37+b.width/2&&abs(v-b.z)<.37+b.depth/2) &&
        !herd.some(other=>other.p!==p&&hypot(other.p.x-u,other.p.z-v)<clearance(other));
      if(safe)p.set(u,ground(u,v),v);
      const aim=atan2(dz,dx)-heading;
      const glance=(1-smoothstep(range,3,7))*(1-feed)*(1-.56*moving);
      const focus=glance*sin(aim)+.19*sin(.85*a)-.12*sin(.28*a)+.28*sin(error)*moving+
        .82*glimpse*(1-alarm)*(1-feed);
      look+=(clamp(focus,-1,1)-look)*(1-Math.exp(-3.9*dt));
      if(refresh || near!==(range<9) || lastPose<0 || (dt>0 && t-lastPose>=(range>17?.10:range>11?.05:0))){
        refresh=false;near=range<9;
        animal.rotation.y=-heading;
        animal.position.copy(p);
        pose(a,feed,look,range,max(attention,.84*ears));
        lastPose=t;
      }
    };
    herd.push({p,tick,animal,signal,segments,head});
  }
  add(36.14,-15.74,1.09,.34,true);
  add(40.04,-12.58,.93,3.49);
  add(38.42,-14.14,.72,.12);
  let field;
  lightField?.castMoving(group);
  let previous,time=0;
  return function frame(position,now,reduced){
    const dt=reduced?0:clamp((now-(previous??now))*.001,0,.095);
    previous=now;
    const range=hypot(position.x-38,position.z-root.position.z+14);
    group.visible=range<49;
    if(!group.visible){field?.(range);return false;}
    time+=dt;
    for(const deer of herd)deer.signal.prior=deer.signal.alarm;
    for(const deer of herd)deer.tick(position,time,dt);
    // Defer the near-field patch until the visitor reaches the herd.
    if(!field&&range<25)field=pasture(T,root,herd,ground,materials,lightField);
    field?.(range);
    return !reduced;
  };
}

// Interpolate the moving leg rings in pose space so the hock keeps its
// bend even in a long stride. The original rings carry the baked shade
// and the IK controls. Hooves and dewclaws remain on the original mesh.
function legCoat(T,animal,legs,segments,stocking,stag,young){
  const src=legs.geometry,p=src.attributes.position.array;
  const sourceColor=src.attributes.color;
  const indices=[],hooves=[],rows=[],strands=[];
  let seed=17545;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  let length=0;
  const div=3,n=14;
  for(const f of segments){
    const count=f.fore?17:18;
    for(let j=0;j<=(count-1)*div;j++){
      const h=min(count-2,Math.floor(j/div)),a=h*n+f.first;
      const u=j/div-h,v=1-u;
      const row={
        a:max(f.first,a-n),b:a,c:a+n,d:min(f.first+(count-1)*n,a+2*n),
        w:-.5*u*v*v,x:1-2.5*u*u+1.5*u*u*u,y:.5*u+2*u*u-1.5*u*u*u,z:-.5*u*u*v,
        u,fore:f.fore,t:j/div
      };
      rows.push(row);
      const start=length;
      for(let k=0;k<n;k++,length++){
        if(j===0)continue;
        const next=start+(k+1)%n;
        indices.push(length-n,next-n,length,next-n,next,length);
        if(h<1 || h>count-3)continue;
        for(let q=0;q<(h<7?3:1);q++){
          const a=random(),b=random();
          const from=a+b<1;
          const len=(.009+.018*random())*(h<7?1:h>count-6?.39:.68);
          strands.push([from?length-n:next,next-n,length,from?1-a-b:a+b-1,
            from?a:1-b,from?b:1-a,len,(random()-.5)*len*.47,
            len*(.13+.16*random()),(.0005+.0014*random()),.71+.59*random()]);
        }
      }
    }
    const lo=f.first+count*n;
    for(let j=0;j<src.index.count;j+=3){
      const i=src.index.array[j];
      if(i>=lo&&i<f.end)hooves.push(i,src.index.array[j+1],src.index.array[j+2]);
    }
  }
  src.setIndex(hooves);
  const g=new T.BufferGeometry(),np=length+strands.length*3;
  const attr=size=>new T.BufferAttribute(new Float32Array(np*size),size).setUsage(T.DynamicDrawUsage);
  const xyz=attr(3),nn=attr(3),colour=attr(3),uv=attr(2),mantle=attr(3);
  g.setAttribute("saddleUV",mantle);
  g.setAttribute("position",xyz);g.setAttribute("normal",nn);
  g.setAttribute("color",colour);g.setAttribute("uv",uv);
  const base=indices.length;
  for(let i=length;i<np;i++)indices.push(i);
  g.setIndex(indices);
  const mesh=new T.Mesh(g,stocking);
  mesh.userData.overcoat=true;mesh.name="sika-leg-coat";animal.add(mesh);
  g.boundingSphere=src.boundingSphere;
  const blend=new Float32Array(length*4);
  const P=xyz.array;
  const a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3(),temp=new T.Vector3();
  let version=-1,painted=false;
  return function update(m,range){
    const tint=version!==sourceColor.version;
    let i=0;
    for(const row of rows){
      // A ring stays perpendicular to the long bone. Horizontal rings
      // would pinch the tendon when the animal lifts a bent leg.
      const ca=row.a*3,cc=row.c*3;
      const vx=(p[cc]+p[cc+21]-p[ca]-p[ca+21])*.5;
      const vy=(p[ca+1]+p[ca+22]-p[cc+1]-p[cc+22])*.5;
      const slope=.79*atan2(vx,max(.013,vy))*ramp((row.t-4)/3)*ramp((15-row.t)/3);
      const cy=sin(slope),cx=cos(slope)-1;
      const centre=(p[row.b*3]+p[row.b*3+21])*.5*(1-row.u)+(p[cc]+p[cc+21])*.5*row.u;
      for(let k=0;k<n;k++,i++){
        for(let j=0;j<3;j++){
          P[3*i+j]=p[3*(row.a+k)+j]*row.w+p[3*(row.b+k)+j]*row.x+
            p[3*(row.c+k)+j]*row.y+p[3*(row.d+k)+j]*row.z;
        }
        const radial=P[3*i]-centre;
        P[3*i]+=radial*cx;P[3*i+1]+=radial*cy;
        const j=i*4;
        blend[j+3]=0;
        if(row.t<7){
          // Evaluate the local tangent plane of the rib cage or pelvis.
          // Ease the outer skin away from their intersection, fading back
          // below the torso where the proximal rings are buried.
          const x=P[3*i]-m[12],y=P[3*i+1]-m[13],z=P[3*i+2]-m[14];
          const X=x*m[0]+y*m[1]+z*m[2],Y=x*m[4]+y*m[5]+z*m[6],Z=x*m[8]+y*m[9]+z*m[10];
          const h=row.fore?X-.254:X+.392;
          const u=h/(row.fore?(h>0?.28:.57):(h>0?.42:.222));
          const dy=(Y-(row.fore?.728:.757))/(row.fore?.238:.201);
          const dz=Z/(row.fore?.183:.195);
          const radius=hypot(u,dy,dz);
          const dist=.202*(radius-1);
          if(dist<.067){
            const tx=u*(row.fore?.61:.83),ty=dy,tz=dz;
            const scale=1/(hypot(tx,ty,tz)||1);
            const nx=(tx*m[0]+ty*m[4]+tz*m[8])*scale;
            const ny=(tx*m[1]+ty*m[5]+tz*m[9])*scale;
            const nz=(tx*m[2]+ty*m[6]+tz*m[10])*scale;
            const amount=row.fore?ramp((.067-dist)/.066)*ramp((Y-.427)/.108):
              ramp((.067-dist)/.103)*ramp((Y-.414)/.105);
            const extend=amount*(row.fore?.007-.24*dist:.012-.43*dist)*ramp((.792-Y)/.172);
            P[3*i]+=nx*extend;P[3*i+1]+=ny*extend;P[3*i+2]+=nz*extend;
            blend[j]=nx;blend[j+1]=ny;blend[j+2]=nz;blend[j+3]=amount;
          }
        }
        if(tint || row.t<7){
          const u=row.u;
          const bright=.89+.13*ramp((7-row.t)/4);
          const C=sourceColor.array;
          // Continue the saddle atlas down onto the thighs. Interpolate
          // between the lower landmarks moving towards the withers. The
          // unworn portion below the first row of spots carries leg pigment.
          const X=P[3*i]-m[12],Y=P[3*i+1]-m[13],Z=P[3*i+2]-m[14];
          const h=X*m[0]+Y*m[1]+Z*m[2],v=X*m[4]+Y*m[5]+Z*m[6];
          const level=row.fore?(v-.496)/.483:(v-.55)/.399;
          const lateral=row.fore?h-.274+.058*level:h+.42+.043*level;
          const U=row.fore?.49+.56*lateral:.15+.51*lateral;
          const t=k*tau/n;
          const offset=(stag?0:young?.041:-.028)+.015*ramp((-Z-.04)/.116);
          mantle.setXYZ(i,U+offset*ramp((.72-U)*8)*ramp(U*8),freckles(U,level,Z,stag,young),ramp((level+.055)/.235));
          uv.setXY(i,.29*row.t+.076*sin(t),.55*cos(t)+.17*sin(t));
          const match=ramp((v-(row.fore?.399:.455))/.16);
          const pigmentBase=stag?.792:young?1.18:1.035;
          // Light hair belongs to the inner thigh, not a band at the
          // hip seam. Keep the outer thigh close to the saddle colour.
          const pale=row.fore?
            ramp((.255-level)*4)*ramp((v-.345)*5.3)*(.16+.57*ramp((.165-abs(Z))/.107)):
            ramp((.21-level)*5.55)*ramp((v-.419)*6.2)*ramp((.15-abs(Z))/.084);
          const edge=mirror(h,v,Z);
          const white=.67*ramp((edge-.424)/.049)*ramp((.882-v)/.052);
          const black=ramp((edge-.372)/.053)*ramp((.918-v)/.066);
          const thigh=ramp((row.t-1)/2)*ramp((7-row.t)/2.8);
          const warm=pigmentBase*(1-(row.fore?.058:.21)*thigh)+(row.fore?.21:.078)*pale;
          const mane=row.fore?ramp((U-.484)/.22)*(stag?.44:young?.1:.2):0;
          for(let j=0;j<3;j++){
            const pigment=((1-u)*C[(row.b+k)*3+j]+u*C[(row.c+k)*3+j])*bright;
            const base=pigment/(j===0?.287:j===1?.115:.043);
            const tint=warm*(j===0?(stag?.84:young?1.085:1.02)*(1-.92*mane):j===1?1-.66*mane:1-.39*mane)
              +(j===0?0:j===1?1.14:2.61)*pale;
            colour.array[3*i+j]=(base+(tint-base)*match)*(1-.74*black)+white*(j===0?1.95:j===1?4.78:9.04);
          }
        }
      }
    }
    // Smooth along the contour across the knee, retaining the tendon
    // profile without the circular ridge of an isolated joint ring.
    for(let j=0;j<rows.length;j++){
      const row=rows[j];
      const w=.244*ramp(1-abs(row.t-(row.fore?8:9))*.23);
      if(!w)continue;
      const span=3*n*div;
      for(let k=j*3*n;k<(j+1)*3*n;k++)P[k]+=w*(P[k-span]+P[k+span]-2*P[k]);
    }
    nn.array.fill(0,0,length*3);
    for(let k=0;k<base;k+=3){
      const ia=indices[k],ib=indices[k+1],ic=indices[k+2];
      temp.fromBufferAttribute(xyz,ia);
      a.fromBufferAttribute(xyz,ib).sub(temp);
      b.fromBufferAttribute(xyz,ic).sub(temp);
      v.crossVectors(a,b);
      for(let j=k;j<k+3;j++){
        const h=3*indices[j];
        nn.array[h]+=v.x;nn.array[h+1]+=v.y;nn.array[h+2]+=v.z;
      }
    }
    for(let k=0;k<length;k++){
      v.fromBufferAttribute(nn,k).normalize();
      if(blend[k*4+3])v.lerp(temp.fromArray(blend,k*4),.88*blend[k*4+3]).normalize();
      nn.setXYZ(k,v.x,v.y,v.z);
    }
    const close=range<9;
    g.setDrawRange(0,close?indices.length:base);
    i=length;
    if(close)for(const strand of strands){
      const j=strand[0],k=strand[1],l=strand[2],w=strand[3],x=strand[4],y=strand[5];
      const len=strand[6],bias=strand[7],up=strand[8],width=strand[9],gain=strand[10];
      a.fromBufferAttribute(xyz,j).multiplyScalar(w).addScaledVector(temp.fromBufferAttribute(xyz,k),x).addScaledVector(temp.fromBufferAttribute(xyz,l),y);
      b.fromBufferAttribute(nn,j).multiplyScalar(w).addScaledVector(temp.fromBufferAttribute(nn,k),x).addScaledVector(temp.fromBufferAttribute(nn,l),y).normalize();
      v.set(-.27,-1,.04*b.z).addScaledVector(b,.27*b.x+b.y).normalize();
      temp.crossVectors(v,b);
      a.addScaledVector(b,-.00025).addScaledVector(temp,-width);
      xyz.setXYZ(i,a.x,a.y,a.z);
      a.addScaledVector(temp,2*width);xyz.setXYZ(i+1,a.x,a.y,a.z);
      a.addScaledVector(temp,bias-width).addScaledVector(v,len).addScaledVector(b,up);
      xyz.setXYZ(i+2,a.x,a.y,a.z);
      for(let q=0;q<3;q++)nn.setXYZ(i+q,b.x,b.y,b.z);
      temp.fromBufferAttribute(colour,j).multiplyScalar(w)
        .addScaledVector(v.fromBufferAttribute(colour,k),x)
        .addScaledVector(v.fromBufferAttribute(colour,l),y);
      for(let q=0;q<3;q++){
        const value=gain*(q===2?1.42:.81);
        colour.setXYZ(i+q,temp.x*value,temp.y*value,temp.z*value);
        if(!painted)uv.copyAt(i+q,uv,j);
        mantle.copyAt(i+q,mantle,j);
      }
      i+=3;
    }
    version=sourceColor.version;
    for(const field of [xyz,nn,colour,mantle,uv]){
      if(field===uv&&!tint&&(!close||painted))continue;
      field.clearUpdateRanges();
      field.addUpdateRange(0,i*field.itemSize);
      field.needsUpdate=true;
    }
    painted||=close;
  };
}

// Detail the head in millimetres. A continuous cheek, jaw and nose surface
// keeps the lip line attached through chewing. The orbital contours and
// the eyelids use the same surface function, even during a blink.
function groom(T,head,stag,young){
  const g=head.geometry,pos=[],shade=[],uv=[],index=[],finish=[],growth=[];
  const motions=Array.from({length:6},()=>[]);
  const V=(...a)=>new T.Vector3(...a),C=x=>new T.Color(x);
  let seed=stag?432:young?976:815;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const dark=C(0x31231d),buff=C(0xe9caa2),cream=C(0xffeed0),black=C(0x1a1310);
  const umber=C(stag?0x5d4734:young?0x97623e:0x875737);
  const tawny=C(stag?0x8f653e:0xb47d54),ash=C(0x665247);
  const patch=(a,b)=>Math.exp(-(a*a+b*b));
  function point(x,y,z,color,u,v,hair=0,wet=0){
    const i=pos.length/3;
    pos.push(x*.001,y*.001,z*.001);
    shade.push(color.r,color.g,color.b);
    uv.push(u*.006,v*.006);growth.push(hair);finish.push(wet);
    for(const m of motions)m.push(0,0,0);
    return i;
  }
  function delta(i,k,x,y,z){
    const m=motions[k];
    m[i*3]=x*.001;m[i*3+1]=y*.001;m[i*3+2]=z*.001;
  }
  function band(n,reverse=false){
    const b=pos.length/3-n;
    for(let i=0;i<n;i++){
      const k=b+i,j=b+(i+1)%n;
      if(reverse)index.push(k-n,k,j-n,j-n,k,j);
      else index.push(k-n,j-n,k,j-n,j,k);
    }
  }
  // Catmull-Rom interpolation between profile stations.
  function sample(knots,t){
    const end=knots.length-1,i=min(end-1,Math.floor(t)),a=t-i,b=1-a;
    const h=knots[max(0,i-1)],j=knots[i],k=knots[i+1],l=knots[min(end,i+2)];
    return j.map((v,q)=>v+(k[q]-v)*a*a*(3-2*a)+.5*a*b*((k[q]-h[q])*b-(l[q]-v)*a));
  }
  // Centreline X, forehead, jaw, half-breadth. In front of the cheekbone
  // the tear duct sits in a depression on either side of the nasal ridge.
  const cranium=[
    [-115,10,10,0],[-98,61,-45,65],[-63,95,-82,92],[-26,107,-98,98],
    [14,109,-103,97],[42,100,-106,90],[65,91,-106,83],[81,83,-103,78],
    [98,72,-100,70],[112,58,-97,62],[129,40,-98,55],[152,23,-104,47],
    [174,12,-112,42],[192,4,-119,42],[211,-3,-118,46],[228,-10,-116,48],
    [242,-18,-111,45],[252,-23,-109,41],[261,-27,-100,38],[268,-32,-89,34],
    [274,-38,-79,28],[278,-45,-72,19],[280,-52,-64,10],[280.5,-56,-56,0]
  ];
  function depth(x,y,base){
    const cheek=patch((x-25)/47,(y+32)/38);
    const orbit=patch((x-81)/25,(y-22)/16);
    const brow=patch((x-78)/27,(y-44)/13);
    const socket=patch((x-117)/15,(y+2)/13);
    const bridge=patch((x-142)/43,(y-15)/15);
    return base*(1+.074*cheek-.083*orbit+.112*brow-.12*socket-.10*bridge);
  }
  function portraitDepth(x,y){
    let i=0;
    while(cranium[i+1][0]<x)i++;
    const [,hi,lo,w]=sample(cranium,i+(x-cranium[i][0])/(cranium[i+1][0]-cranium[i][0]));
    return depth(x,y,w*sqrt(max(0,1-((y-lo)/(hi-lo)*2-1)**2)));
  }
  const lipHeight=x=>-72-18*ramp((x-152)/70)+3*ramp((x-223)/32)+8*ramp((x-254)/28);
  const rows=cranium.length-1;
  for(let j=0;j<=rows*4;j++){
    const [X,hi,lo,w]=sample(cranium,j/4);
    for(let k=0;k<64;k++){
      const a=k*tau/64,v=sin(a),u=cos(a),s=Math.sign(v);
      let x=X,y=(hi+lo+(hi-lo)*u)*.5,z=depth(x,y,w*v);
      const brow=patch((x-79)/39,(y-50+.22*(x-82))/12);
      const socket=patch((x-81)/34,(y-22)/21);
      const cheek=patch((x-86)/38,(y+5)/15);
      const tear=patch((x-111)/21,(y-8+.71*(x-111))/5.5);
      const bridge=patch((x-181)/64,(y-18+.39*(x-181))/28);
      const lipY=lipHeight(x);
      const lip=ramp((x-132)/44)*ramp((276-x)/17);
      const line=Math.exp(-(((y-lipY)/3.4)**2))*lip;
      const chin=ramp((lipY+23-y)/21)*ramp((x-81)/70);
      const mask=ramp((x-157)/54)*ramp((18-y)/52);
      const pad=ramp((x-223-12*abs(v)-.31*abs(y+58))/11)*ramp((y+86)/13);
      const nostril=patch((x-266)/13,(y+53+.43*(x-266))/6.8)*ramp((abs(v)-.23)/.33);
      const flare=patch((x-265)/15,(y+53+.36*(x-267))/9)*ramp((abs(v)-.25)/.34);
      z+=s*(4.6*flare-12*nostril-4.1*line);
      x+=-3.9*nostril-1.3*pad*patch(z/4,(y+71)/19);
      if(young)z*=1-.16*ramp((x-147)/86);
      const hairline=ramp((y-32)/55)*ramp((100-x)/93);
      const browLine=patch((x-78)/42,(y-49+.22*(x-82))/7);
      const maskEdge=patch((x-94)/42,(y-.32*(x-94)+2)/12);
      const nostrilEdge=patch((x-263)/13,(y+44+.19*(x-259))/6);
      const collar=ramp((32-x)/82);
      const colour=umber.clone().lerp(tawny,.5*ramp((-y+19)/40))
        .lerp(ash,.55*hairline).lerp(dark,.47*patch((x-137)/79,(y-26)/41))
        .lerp(buff,min(1,.5*brow+.65*cheek+.42*ramp((-y-39)/62)))
        .lerp(cream,.27*mask+.64*chin).lerp(dark,min(1,.99*socket+.27*bridge))
        .lerp(ash,.76*ramp((44-x)/86))
        .lerp(cream,.22*browLine+.26*maskEdge)
        .lerp(black,.89*tear).lerp(black,.99*line).lerp(C(0x322e2c),pad)
        .lerp(C(0x080607),min(1,nostril*2.4));
      colour.lerp(umber,.78*collar).multiplyScalar((1-.35*nostril+.34*nostrilEdge)*
        (.865+.22*rand())*(1-.37*patch(x/47,(y-88)/20))*(1+(young?.31:.12)*collar));
      const i=point(x,y,z,colour,x-.24*y,y+.18*x-.35*abs(z),pad>.3||line>.6?0:1,pad*(.53+.118*sin(y*12+x*7+abs(z))));
      const chew=lip*ramp((lipY+8-y)/17);
      delta(i,3,-4.1*chew,-7.2*chew,5.6*chew);
    }
    if(j)band(64);
  }
  for(const s of [-1,1]){
    // Short tactile hairs follow the upper lip and the moving jaw.
    // They taper from a buried root into a curved, three-sided filament.
    for(let j=0;j<26;j++){
      const chin=j>=16,k=j%8;
      const x=(chin?182:203)+5.4*k+2.6*sin(5*j+s);
      const lipY=lipHeight(x);
      const y=lipY+(chin?-10:j<8?9:15)+1.7*sin(3*j+s);
      const z=portraitDepth(x,y)*(young?1-.16*ramp((x-147)/86):1)-1.8;
      const len=(young?.71:1)*(16+8*cos(4*j+s)+4*sin(7*j));
      const colour=chin||k%3===1?buff:ash;
      const chew=ramp((lipY+8-y)/17)*ramp((x-132)/44);
      for(let h=0;h<=2;h++){
        const t=h*.5,w=.26*(1-.97*t);
        for(let l=0;l<3;l++){
          const a=l*tau/3;
          const i=point(x+.53*len*t+w*cos(a),y-len*t*(chin?.81:.32*t)+w*sin(a),
            s*(z+len*t*(chin?.59:1)),colour,x,y);
          delta(i,3,-4.1*chew,-7.2*chew,5.6*chew);
        }
        if(h)band(3,s<0);
      }
    }
    // Tapered lids enclosing a curved cornea. The lower lid follows a
    // little way on a blink. Both corners remain anchored to the skull.
    const eyeWidth=young?26:24;
    for(let j=0;j<=16;j++){
      const r=.002+j*.082;
      for(let k=0;k<48;k++){
        const a=k*tau/48,u=cos(a),v=sin(a);
        const x=81+eyeWidth*r*u;
        const dy=r*v*(1-.39*u*u)*(v<0?13.8:16.4);
        const y=23-.079*(x-81)+dy;
        const lid=ramp((r-.89)/.13);
        const iris=ramp((.845-r)/.1);
        const z=portraitDepth(x,y)+9.2*(1-r*r)+3.8*ramp(1-abs(r-1)/.25);
        const pupil=patch((x-81)/19,dy/6);
        const colour=C(0x744225).lerp(black,.53+.41*v+.052*cos(19*a))
          .lerp(C(0x08070a),ramp((pupil-.26)/.28))
          .lerp(C(0x100b0a),ramp((r-.64)/.18))
          .lerp(ash,.42*lid).lerp(dark,.24*lid);
        // Two tiny facets of sky on the upper cornea keep the gaze
        // readable when the strong reflection passes outside the eye.
        const glint=patch((x-87)/2.52,(dy-6)/1.86)+.51*patch((x-92)/1.53,(dy-3)/1.29);
        colour.lerp(cream,min(.76,.67*glint));
        const i=point(x,y,s*z,colour,x,y,0,iris);
        delta(i,2,-.7*dy*.17,-.986*dy,-s*6*(1-min(1,r*r)));
      }
      if(j)band(48,s>0);
    }
    // Short upper lashes follow the edge of the moving lid.
    for(let j=0;j<19;j++){
      const a=.42+j*.13,u=cos(a),v=sin(a),x=81+eyeWidth*u;
      const dy=v*(1-.39*u*u)*16.4,y=23-.079*(x-81)+dy;
      const z=portraitDepth(x,y)+3.8;
      const w=.46+.25*rand(),len=(7+9*rand())*(.5+.5*v);
      const h=point(x-w,y,s*z,black,x,y);
      point(x+w,y,s*z,black,x,y);
      point(x+.5*len*u-1,y+.29*len,s*(z+len),black,x,y);
      index.push(h,h+1,h+2,h+2,h+1,h);
      for(let i=0;i<3;i++)delta(h+i,2,-.119*dy,-.986*dy-(i===2?len*.69:0),0);
    }
    // A curled, concave pinna with a rolled outer edge. The whole
    // ear pivots about its own socket.
    const ear=[[-29,57,54,14],[-42,79,82,30],[-53,101,109,44],
      [-66,124,143,49],[-84,144,173,42],[-103,161,196,29],[-122,174,211,11],[-133,177,217,0]];
    for(let j=0;j<=28;j++){
      const [X,Y,Z,r]=sample(ear,j/4);
      const t=j/28;
      for(let k=0;k<36;k++){
        const a=k*tau/36,u=cos(a),v=sin(a);
        const facing=v>0;
        const curl=r*(.91*u*u+(facing?.11:-.15)*abs(v));
        const y=Y+r*u*.8+curl*.19;
        const x=X+curl-.19*r*u;
        const z=Z-r*u*.56+curl*.34;
        const rim=ramp((abs(u)-.66)/.29);
        const hair=patch((t-.58)/.35,(u-.24)/.53);
        const colour=facing?C(0x52342b).lerp(cream,min(1,hair*.61+.18*rim+.11*rand())):
          umber.clone().lerp(ash,.35+.22*u);
        colour.lerp(dark,min(1,.82*ramp((t-.76)/.23)+.68*rim)).multiplyScalar(.69+.31*ramp(t*5));
        const i=point(x,y,s*z,colour,t*223,r*u,facing?3:2);
        const q=ramp((t+.07)/.97);
        delta(i,s<0?0:1,-44*q,-53*q,s*13*q);
        const rot=.52*ramp(t/.44),dx=x+29,dz=z-54;
        delta(i,s<0?4:5,(cos(rot)-1)*dx+sin(rot)*dz,31*q,s*((cos(rot)-1)*dz-sin(rot)*dx));
      }
      if(j)band(36,s>0);
    }
    if(!stag)continue;
    // The tines grow from inside the main beam, sharing its grooves.
    const antler=(curves,burr=false)=>{
      const n=(curves.length-1)*4;
      // Grow the two sides differently. Warp all tines in the same
      // coordinates as the beam, so their branch points stay attached.
      const path=curves.map(([x,y,z,r])=>{
        const high=ramp((y-76)/432);
        return [x+high*(13*s+8*sin(.026*y+s)),y*(1+.023*s*high),
          s*(z+high*(9*s+13*cos(.021*y+.012*x+s))),r*(1+.054*s*high)];
      });
      for(let j=0;j<=n;j++){
        const [x,y,z,r]=sample(path,j/4);
        const centre=V(x,y,z);
        const d=V(...sample(path,min(n,j+1)/4)).sub(V(...sample(path,max(0,j-1)/4))).normalize();
        const e=V(0,0,1).cross(d).normalize(),f=d.clone().cross(e);
        for(let k=0;k<20;k++){
          const a=k*tau/20;
          const tip=burr?0:ramp((j/n-.65)*3);
          const flute=.51*sin(8*a+.021*y+s)+.22*cos(5*a-.011*y)+.21*cos(9*a+.025*y);
          const pearl=ramp((rand()-.45)/.5)*(1-ramp((y-112)/136));
          const grain=(flute+(burr?.96:.55)*pearl)*(1-tip);
          const p=centre.clone().addScaledVector(e,cos(a)*r).addScaledVector(f,sin(a)*r)
            .lerp(centre,-.11*grain*(burr?1.7:1));
          const colour=C(0x513a2d).lerp(ash,.62)
            .lerp(buff,.79*tip+.08*ramp((y-114)/273)+.135*pearl)
            .multiplyScalar((.74+.50*grain+.29*rand())*(.66+.34*ramp((y-80)/84)));
          point(p.x,p.y,p.z,colour,y*1.2,k*15);
        }
        if(j)band(20);
      }
    };
    antler([[-3,63,49,32],[4,112,68,28],[8,160,86,24],[-19,216,117,21],
      [-64,283,157,19],[-118,332,180,16],[-165,388,192,14],[-190,463,182,9],[-202,516,165,4],[-203,535,158,.4]]);
    antler([[2,95,59,28],[3,105,66,36],[5,113,70,34],[6,118,72,26]],true);
    antler([[5,138,79,19],[42,159,82,16],[87,201,81,11],[115,234,77,4],[119,245,77,.2]]);
    antler([[-74,290,160,21],[-54,318,173,15],[-33,365,189,11],[-18,409,185,6],[-9,445,177,.3]]);
    antler([[-156,372,186,16],[-126,401,200,11],[-102,452,216,7],[-96,490,218,.3]]);
  }
  // Sample in the surface itself. Interpolate every shape key at the
  // root so hairs track the cheek, ear and chin through a head turn.
  g.dispose();g.setIndex(index);
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.deleteAttribute("normal");g.computeVertexNormals();
  // The two-sided lash triangles have opposing normals.
  for(let i=0;i<finish.length;i++){
    const normal=g.attributes.normal;
    if(!normal.getX(i)&&!normal.getY(i)&&!normal.getZ(i))normal.setXYZ(i,0,0,pos[3*i+2]<0?-1:1);
  }
  const normals=Array.from(g.attributes.normal.array),at=V(),normal=V(),dir=V(),across=V(),tmp=V(),dirTemp=V();
  const n=index.length;
  for(let j=0;j<n;j+=3){
    const i=index[j],hair=growth[i];
    if(!hair)continue;
    const k=index[j+1],l=index[j+2],ear=hair>1;
    const count=ear?1:rand()<.54?1:0;
    if(!count)continue;
    const a=sqrt(rand()),b=a*rand(),weights=[1-a,a-b,b];
    const sample=(v,out)=>out.fromArray(v,3*i).multiplyScalar(weights[0])
      .addScaledVector(tmp.fromArray(v,3*k),weights[1])
      .addScaledVector(tmp.fromArray(v,3*l),weights[2]);
    sample(pos,at);sample(normals,normal).normalize();
    const {x,y,z}=at;
    if(!ear&&(x>.24||hypot(x-.082,y-.024)<.029))continue;
    const s=Math.sign(z),ruff=ramp((.064-x)/.12);
    const strand=(.43+.57*rand())*(ear?.0132:.007+.031*ruff);
    if(ear)dir.set(-.58,.77,s*.93);
    else dir.set(-1,-.21-.58*ramp((.027-y)/.09)+.48*rand(),s*.13);
    dir.projectOnPlane(normal).normalize();
    across.crossVectors(dir,normal).multiplyScalar(strand*(.03+rand()*.043));
    dir.addScaledVector(normal,.13+.24*rand()).multiplyScalar(strand);
    at.addScaledVector(normal,-.00025);
    const paint=sample(shade,V());
    if(hair===3)paint.lerp(V(cream.r,cream.g,cream.b),.39*rand()+.054);
    paint.multiplyScalar(.62+.71*rand());
    for(let q=0;q<3;q++){
      const t=q===2?1:0,w=t?0:q*2-1;
      tmp.copy(at).addScaledVector(across,w).addScaledVector(dir,t);
      index.push(pos.length/3);tmp.toArray(pos,pos.length);normal.toArray(normals,normals.length);
      const gain=.74+.61*t;
      shade.push(paint.x*gain,paint.y*gain,paint.z*gain);
      uv.push(uv[i*2],uv[i*2+1]);finish.push(0);
      for(const m of motions)sample(m,dirTemp).toArray(m,m.length);
    }
  }
  g.setIndex(index);
  for(const [name,data] of Object.entries({position:pos,normal:normals,color:shade,uv}))
    g.setAttribute(name,new T.Float32BufferAttribute(data,name==="uv"?2:3));
  g.setAttribute("moisture",new T.Float32BufferAttribute(finish,1));
  g.morphAttributes.position=motions.map(a=>new T.Float32BufferAttribute(a,3));
  head.morphTargetInfluences.push(0,0,0);
  g.computeBoundingSphere();
}
