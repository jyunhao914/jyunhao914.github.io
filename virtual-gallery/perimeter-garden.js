import {computeNormals} from "./geometry-normals.js?v=light191";
import {district,lakeRadius} from "./garden-districts.js?v=ground183";
import {waterExposure,waterResponse,waterView,waterOptics,waterCurrent,waterBed} from "./water-response.js?v=nature200";
// All dimensions in garden metres. The porch sill is local z=0.
// The same cross sections cut the ground, position the stones and reeds,
// and keep walkers out of the water on either side of the footbridge.
import {gardenShader} from "./garden-lighting.js?v=retry185";
import {plunge} from "./water-features.js?v=nature200";

const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
export function stream(x) {
  const neck=Math.exp(-.16*(x-18)**2);
  const axis=-27+.88*Math.sin((x-18)*.52)+.39*Math.sin((x-18)*1.1);
  const span=(3.43+.42*Math.cos(x*2.13)-1.9*neck)*Math.sqrt(Math.max(0,1-((x-18)/8.2)**2));
  return [axis,span];
}
function bankDistance(x,z) {
  const [axis,r]=stream(x);
  return Math.max(Math.abs(x-18)-8.2,Math.abs(z-axis)-r);
}
export function inStream(x,z,r) {
  return Math.abs(x-18)>1.21-r && bankDistance(x,z)<.27+r;
}
import {slope} from "./ridge-habitat.js?v=light138";
export function ground(x,z){
  const edge=Math.max(x-3.86,-9.42-x);
  const rise=smooth(edge/4.2)*smooth((z-.8)/4)*smooth((16-z)/2)*smooth((16.4-Math.abs(x))/1.8);
  const swell=.31+.17*Math.cos(z*.33+x*.22)+.14*Math.sin(x*.50-z*.19);
  const margin=Math.max(Math.abs(x)-20,-z-57,z-21-Math.max(0,12-Math.abs(x)));
  const knoll=smooth(margin/18)*(.65+.53*Math.cos(z*.37+x*.18)+.51*Math.cos(x*.45-z*.16));
  const hills=smooth((margin-9)/35)*(4.4+2.3*Math.cos(z*.14+x*.04)+1.7*Math.cos(x*.16-z*.06));
  const channel=x>8 && x<28 && z> -34 && z< -20 ? .75*smooth((.62-bankDistance(x,z))/.89) : 0;
  // Level the gravel court. Blend its outer lip back into the east bank.
  const terrace=smooth((Math.hypot((x-5.32)/2.72,(z-9.54)/3.83)-1.12)*2.68);
  // Lower the bed after grading. Interpolating the already-cut terrain
  // with the eastern lawn filled the entire downstream reach with grass.
  const height=-.09+rise*swell*terrace+knoll+hills;
  const w=district(x,z);
  const pond=x>29 && x<51 && z> -10 && z<5 ?
    .48*smooth((1.15-lakeRadius(x,z))/.33):0;
  const natural=slope(x,z,height+(-.06-height)*w-pond-channel);
  // Cut a shallow, level corridor through the southern forest. Keep the
  // road below the pavement and feather the cut beyond the shop gardens.
  if(z<20 || z>90 || Math.abs(x)>122)return natural;
  const street=smooth((z-20)/8)*smooth((90-z)/15)*smooth((122-Math.abs(x))/14);
  const level=-.12-.3*smooth((z-34)/4)*smooth((59-z)/4);
  return natural+street*(level-natural);
}

// The near lawn is regular enough for walking, with tighter spacing at
// the water's edge. Beyond the tree belt, use only a few rings to the horizon.
export function lawnGeometry(T) {
  const axis=(lo,hi,a,b)=>{
    const result=[lo-550,lo-165,lo-68,lo-38,lo-24,lo-14,lo-8,lo-4];
    for(let v=lo;v<=hi;v+=v>=a&&v<b?.25:1)result.push(v);
    result.push(hi+4,hi+8,hi+14,hi+24,hi+38,hi+68,hi+165,hi+550);
    return result;
  };
  const xs=axis(-57,86,9,27),zs=axis(-115,40,-33,-21);
  zs.splice(zs.indexOf(48),5,48,54,57,60,66,72,76,82,90,108);
  const g=new T.PlaneGeometry(1,1,xs.length-1,zs.length-1);
  const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){
    const x=xs[i%xs.length],z=zs[Math.floor(i/xs.length)];
    p.setXYZ(i,x,ground(x,z),z);
    uv.setXY(i,x/1.67,z/1.67);
  }
  g.setAttribute("color",new T.BufferAttribute(new Float32Array(p.count*3).fill(1),3));
  computeNormals(g);
  return g;
}

// Bake three smooth fields in one garden-space map. Rebuild only as the sun
// moves. This keeps the full park shaded without another pass over the scene.
export function gardenShade(T,barriers,trees,lamps,beds) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext("2d",{alpha:false});
  const tex=new T.CanvasTexture(canvas);
  tex.flipY=false;
  // A small penumbra around several overlapping boughs gives the projected
  // crown a broken edge. Rotate the stamp independently on every specimen.
  const crown=document.createElement("canvas");
  crown.width=crown.height=144;
  const leaf=crown.getContext("2d");
  leaf.globalCompositeOperation="lighter";
  for(let i=0;i<47;i++){
    const t=i*2.39996,r=48*Math.sqrt(i/47)*(1+.13*Math.cos(t*5));
    const u=72+r*Math.cos(t),v=72+r*Math.sin(t),s=13+7*Math.cos(t*3.7);
    const g=leaf.createRadialGradient(u,v,0,u,v,s);
    g.addColorStop(0,"#00a700");g.addColorStop(.64,"#007700");g.addColorStop(1,"#000000");
    leaf.fillStyle=g;leaf.fillRect(u-s,v-s,s*2,s*2);
  }
  const cache={};
  function update([x,y,z]){
    const dx=-x/Math.max(.21,y),dz=-z/Math.max(.21,y);
    if(Math.abs(cache.dx-dx)<.006 && Math.abs(cache.dz-dz)<.006)return;
    cache.dx=dx;cache.dz=dz;
    ctx.setTransform(8,0,0,8,512,664);
    ctx.globalCompositeOperation="source-over";
    ctx.fillStyle="black";
    ctx.fillRect(-64,-83,128,128);
    ctx.globalCompositeOperation="lighter";
    function glow(x,z,w,h,color){
      ctx.save();ctx.translate(x,z);ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(1,"transparent");
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    for(const {x,z,width:w,depth:d,height:h} of barriers){
      if(!h)continue;
      // A wall shadow is the swept silhouette of its plan up to roof height.
      const a=x-w*.5,b=x+w*.5,c=z-d*.5,e=z+d*.5;
      const u=h*dx,v=h*dz;
      const left=u>0?a:b,right=u>0?b:a,back=v>0?c:e,front=v>0?e:c;
      for(let k=0;k<4;k++){
        const r=k*.18;
        ctx.fillStyle="rgb(39,0,0)";
        ctx.fillRect(a-r,c-r,w+2*r,d+2*r);
      }
      ctx.fillStyle="rgb(0,255,0)";
      ctx.beginPath();ctx.moveTo(left,back);ctx.lineTo(right,back);
      ctx.lineTo(right+u,back+v);ctx.lineTo(right+u,front+v);
      ctx.lineTo(left+u,front+v);ctx.lineTo(left,front);ctx.closePath();ctx.fill();
      if(h>2){
        ctx.strokeStyle="rgb(0,58,0)";
        for(const width of [.19,.46,.8]){ctx.lineWidth=width;ctx.stroke();}
      }
    }
    for(const [x,z,r,h] of beds){
      glow(x,z,r,r,h?"#ac0000":"#820000");
      if(h>.23)glow(x+dx*h*.68,z+dz*h*.68,r*1.1,r*1.1,"#00bf00");
    }
    // The cedar shelter casts its upper footprint separately so its open
    // sides stay walkable. Project to both the promenade and the fern bank.
    ctx.fillStyle="rgb(0,150,0)";
    ctx.fillRect(19.66+2.71*dx,-22.77+2.71*dz,5.46,4.12);
    glow(22.39,-20.71,3.97,2.96,"#500000");
    for(const [x,z] of lamps){
      glow(x,z,1.26,1.26,"#0000c5");
      glow(x,z,3.8,3.8,"#000046");
    }
    // Warm low-level accents on the three specimens and pool banks.
    // The light field is also sampled by the trunks and shrub canopies.
    for(const [x,z] of [[10.48,9.31],[-10.66,8.92],[-10.13,14.89],[4.52,4.42],[-4.21,4.46],
      [9.96,-26.66],[12.8,14.63],[7.49,10.52],[-8.85,1.87],[10.24,-24.51]]){
      glow(x,z,2.32,2.06,"#000092");
      glow(x,z,4.73,4.44,"#000041");
    }
    // Warm spill from the glazed galleries, including an amber seam beside
    // the illuminated screens. The beds and water receive the same light.
    for(const [x,z,w,h] of [[7,-26,6,13],[-3,-24,5,10],[-5,-38,7,7],[-11,-45,6,8],
      [10,-44,6,9],[-3,-50,14,4],[9,-16,6,7],[-13,-13,5,10]]){
      glow(x,z,w,h,"#00005a");
    }
    for(const side of [-1,1]){
      glow(18+side*4.48,-27,5.8,5.3,"#000075");
      glow(side*18,-18.75,5,69,"#000026");
      glow(0,side===1?17.5:-55,28,4,"#000022");
    }
    const slope=Math.hypot(dx,dz),direction=Math.atan2(dz,dx);
    for(const {x,z,radius:r,height:h} of trees){
      if(Math.abs(x)>69 || Math.abs(z+19)>69)continue;
      glow(x,z,h*.125,h*.125,"red");
      glow(x,z,r*1.14,r*1.14,"#a90000");
      const u=x+dx*h*.69,v=z+dz*h*.69;
      ctx.lineWidth=h*.029;ctx.strokeStyle="#00ae00";
      ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(u,v);ctx.stroke();
      glow(u,v,r*1.17,r*1.17,"#00b300");
      ctx.save();ctx.translate(u,v);ctx.rotate(direction);
      ctx.scale(Math.hypot(1,slope*.57),1);ctx.rotate((x+z)*2.4);
      ctx.drawImage(crown,-r*1.3,-r*1.3,r*2.6,r*2.6);ctx.restore();
    }
    tex.needsUpdate=true;
  }
  return {tex,update};
}

export function gardenWalk(T,root,{block,joint,barrier,materials,daylight,textures,surroundings,rand,
  timber,pale,bronze,ashlar,dark,lampLens,d,batch,lamps}) {
  // Swept paving: two courses of radial cuts and a bronze edge around
  // each bend. The main arrival path continues through the south junction.
  const half=1.24;
  function courses(length,section,n=Math.round(length/1.36)){
    for(let i=0;i<n;i++){
      const start=i/n,end=(i+1)/n;
      const split=i%2===0?.27:-.27;
      for(const [a,b,m] of [[-half,split,pale],[split,half,pale],[-half-.041,-half-.004,bronze],[half+.004,half+.041,bronze]]){
        const data=batch(m),first=data.p.length/3,tone=.91+rand()*.11;
        const u=rand(),v=rand();
        for(const [t,f] of [[start,a],[end,a],[end,b],[start,b]]){
          const [x,z]=section(t,f);
          data.p.push(x,-.001,z);data.n.push(0,1,0);data.uv.push(x/1.8+u,z/1.8+v);
          if(m===pale)joint(data,f-a,(t-start)*length,b-f,(end-t)*length,.004,.0054);
          data.color.push(tone,tone,tone);
        }
        const s=first*3,p=data.p;
        const forward=(p[s+5]-p[s+2])*(p[s+6]-p[s])>(p[s+3]-p[s])*(p[s+8]-p[s+2]);
        for(const j of forward?[0,1,2,0,2,3]:[0,2,1,0,3,2])data.idx.push(first+j);
        if(m!==bronze)continue;
        const edge=first+(b<0?0:2);
        const startEdge=data.p.length/3;
        for(const [k,y] of [[0,-.001],[1,-.001],[1,-.16],[0,-.16]]){
          data.p.push(p[(edge+k)*3],y,p[(edge+k)*3+2]);
          data.n.push(0,1,0);data.uv.push(k,y);data.color.push(.5,.5,.5);
        }
        for(const j of forward?[0,2,1,0,3,2]:[0,1,2,0,2,3])data.idx.push(startEdge+j);
      }
    }
  }
  for(const side of [-1,1]){
    for(const [a,b] of side>0?[[-52,-30.6],[-23.4,14.5]]:[[-52,14.5]])
      courses(b-a,(t,f)=>[side*18+f,a+(b-a)*t]);
    for(const [z,s] of [[14.5,1],[-52,-1]])
      courses(4.71,(t,f)=>[side*(15+(3+f)*Math.cos(t*Math.PI*.5)),z+s*(3+f)*Math.sin(t*Math.PI*.5)],8);
  }
  for(const [z,a,b] of [[-55,-15,15],[17.5,-15,-3.688],[17.5,-1.052,15]])
    courses(b-a,(t,f)=>[a+(b-a)*t,z+f]);
  // Low shielded path lighting keeps the upper floor and sky dark.
  function lamp(x,z,nx,nz){
    block(bronze,x,.18,z,.124,.51,.124);
    block(dark,x,.33,z,.137,.088,.137);
    block(lampLens,x+.069*nx,.33,z+.069*nz,nx?.008:.095,.055,nz?.008:.095);
    lamps.push([x+.5*nx,z+.5*nz]);
    barrier(x,z,.14,.14,.42);
  }
  for(const side of [-1,1]){
    for(const z of [-50,-42,-34,side===1?-22.85:-20,-12,-4,4,12])lamp(side*19.55,z,-side,0);
    for(const x of [5.3,12.7])lamp(side*x,-56.56,0,1);
    for(const x of [5.8,13.4])lamp(side*x,19.06,0,-1);
  }
  function seat(x,z){
    block(ashlar,x,.18,z,.55,.47,2.72);
    block(dark,x,.413,z,.51,.047,2.69);
    for(let i=0;i<6;i++)block(timber,x+(i-2.5)*.093,.454,z,.085,.06,2.75,.85+rand()*.15);
    barrier(x,z,.56,2.75,.48);
  }
  for(const side of [-1,1]){
    for(const z of [-46,-16,8]){
      block(pale,side*20,-.075,z,1.32,.141,3.52);
      seat(side*20.32,z);
    }
  }

  // Bow the paired cedar rails over a level, step-free bridge. Lift both
  // ends into the capped stone newels; the stainless guard stays open.
  for(const side of [-1,1]){
    const x=18+side*1.21;
    block(dark,18+side*1.09,-.14,-27,.17,.232,7.22);
    block(lampLens,18+side*1.178,-.179,-27,.011,.034,4.26);
    const rail=z=>.881+.16*Math.cos(.72*(z+27))+.14*((z+27)/3.6)**8;
    for(const [y,w,h] of [[0,.118,.079],[-.147,.072,.05]]){
      // Sweep a rectangular rail with shared end sections at every joint.
      const b=batch(timber);
      for(let j=0;j<=32;j++){
        const z=-30.60+j*.225,mid=rail(z)+y;
        const slope=(rail(z+.01)-rail(z-.01))*50;
        for(const [sx,sy,nx,ny] of [[-1,-1,-1,0],[-1,1,-1,0],[-1,1,0,1],[1,1,0,1],[1,1,1,0],[1,-1,1,0],[1,-1,0,-1],[-1,-1,0,-1]]){
          const n=b.p.length/3;
          b.p.push(x+sx*w/2,mid+sy*h/2,z);
          b.n.push(nx,ny,-ny*slope);b.uv.push((nx?sy*h:sx*w)/1.72,z/2.42);
          const l=ny<0?.35:y<0?.56:.95;
          b.color.push(l,l*.88,l*.83);
          if(j && n%2===1)b.idx.push(n-9,n-1,n,n-9,n,n-8);
        }
      }
    }
    for(let i=0;i<=6;i++){
      const z=-30.6+1.2*i,h=rail(z),end=i===0||i===6;
      block(end?ashlar:timber,x,h*.46,z,end?.17:.073,h+.091,end?.17:.073,.89,true);
      block(bronze,x,.033,z,end?.19:.117,.10,end?.19:.117);
      // Flashed post shoes and compression collars where the bowed rail
      // crosses each upright. The fittings stay within the existing kerb.
      block(bronze,x,.09,z,end?.195:.124,.017,end?.195:.124,1.62);
      if(!end){
        block(bronze,x,h-.156,z,.093,.087,.098,1.14);
        block(bronze,x,h-.027,z,.134,.052,.114,1.44);
        block(bronze,x,.31,z,.093,.03,.093,1.35);
      }
      if(end){
        block(bronze,x,h+.032,z,.204,.062,.204);
        block(lampLens,x,h+.114,z,.112,.099,.112);
        block(bronze,x,h+.177,z,.183,.034,.183);
        block(bronze,x,h+.199,z,.151,.014,.151,1.49);
        for(const a of [-1,1])for(const b of [-1,1])
          block(bronze,x+a*.056,h+.113,z+b*.056,.012,.109,.012);
      }else block(lampLens,18+side*1.171,h-.061,z,.018,.025,.057);
      lamps.push([18+side*1.04,z]);
    }
    for(let i=1;i<=5;i++)block(bronze,x,.109*i,-27,.009,.009,7.2);
    // Continuous capping over the exposed end grain, with a darker reveal
    // just above the water. Keep the walking surface level at both ends.
    block(timber,x+side*.058,-.073,-27,.034,.132,7.19,.56);
    block(bronze,x+side*.051,.001,-27,.048,.014,7.19,1.62);
    block(timber,x-side*.109,.015,-27,.082,.033,7.18,.81);
    block(bronze,x-side*.155,.011,-27,.012,.024,7.18,1.32);
    barrier(x,-27,.162,7.38,.94);
  }
  for(let i=0;i<48;i++)block(timber,18,-.046,-30.525+.15*i,2.57,.09,.145,.8+rand()*.19);

  streamGarden(T,root,{materials,daylight,textures,surroundings,rand,d});
}

function streamGarden(T,root,{materials,textures,daylight,surroundings,rand,d}) {
  // Sample the mineral grain in garden metres. A separate seed leaves the
  // woodland and plant layout independent of the texture resolution.
  const grit=new Uint8Array(128*128);
  let seed=375;
  for(let i=0;i<grit.length;i++)grit[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24;
  const mineral=new T.DataTexture(grit,128,128,T.RedFormat);
  mineral.wrapS=mineral.wrapT=T.RepeatWrapping;
  mineral.magFilter=T.LinearFilter;mineral.minFilter=T.LinearMipmapLinearFilter;
  mineral.generateMipmaps=true;mineral.needsUpdate=true;textures.push(mineral);
  const bed=new T.MeshStandardMaterial({roughness:.81});
  bed.onBeforeCompile=s=>{
    s.uniforms.mineral={value:mineral};
    s.uniforms.gardenWeather=daylight.uniforms.gardenWeather;
    s.uniforms.gardenNight=daylight.uniforms.gardenNight;
    s.vertexShader="varying vec4 pebble;\n"+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      pebble=vec4((instanceMatrix*vec4(position,1.)).xyz,position.y);`);
    s.fragmentShader="varying vec4 pebble;uniform sampler2D mineral;uniform vec4 gardenWeather;uniform float gardenNight;\n"+s.fragmentShader
      .replace("#include <color_fragment>",`#include <color_fragment>
        vec2 uvRock=pebble.xz+vec2(.46,-.81)*pebble.y;
        float layer=texture2D(mineral,uvRock*.086).r;
        vec2 chipUV=pebble.xz+vec2(-.87,.42)*pebble.y;
        float chip=texture2D(mineral,chipUV*.41).r;
        float grit=texture2D(mineral,uvRock*1.49).r;
        float wet=max(.8*gardenWeather.y,1.-smoothstep(-.278,-.172,pebble.y+.049*(chip-.5)));
        float lichen=smoothstep(.55,.86,layer*.71+chip*.22+grit*.17)*(1.-wet);
        float heightShade=.40+.60*smoothstep(-.43,.77,pebble.w);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.73,.25),lichen)*heightShade
          *(.24+.49*layer+.43*chip+.56*grit)*(1.-.34*wet);`)
      .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        roughnessFactor=mix(.72+.25*chip,.22+.26*grit,wet);`)
      .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.13,.085,.05)*gardenNight;`);
  };
  materials.push(bed);
  // Flatten, skew and soften the exposed stone shoulders. The smaller
  // submerged gravel uses one quarter of the bank cobble triangles.
  function rockBatch(detail,name){
    const geometry=new T.IcosahedronGeometry(1,detail);
    const {position,normal}=geometry.attributes;
    const round=v=>Math.sign(v)*Math.abs(v)**.82;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const offset=1+.10*x*z+.055*Math.sin(5*x+2*z)*Math.cos(3*y);
      position.setXYZ(i,round(x)*offset+.18*y,round(y)*offset*(1-.2*x),round(z)*(1+.18*x));
      normal.setXYZ(i,x*Math.abs(x)**.18+.09*y*y,y*Math.abs(y)**.18-.18*x,z*Math.abs(z)**.18);
    }
    geometry.normalizeNormals();
    const result=new T.InstancedMesh(geometry,bed,1050);
    result.count=0;result.name=name;root.add(result);
    return result;
  }
  const gravel=rockBatch(0,"river-pebbles"),bank=rockBatch(1,"river-cobbles");
  const transform=new T.Object3D(),tint=new T.Color();
  const shale=[0x94908a,0x716a5d,0x9c9a8f,0x6f7881,0x868276,0x555658,0xa3937c];
  // Match the two triangles of each 25 cm shoreline cell. The analytic
  // bowl can sit above the actual ground at a tight bend.
  function bedHeight(x,z){
    const a=Math.floor(x*4)/4,b=Math.floor(z*4)/4,s=(x-a)*4,t=(z-b)*4;
    const u=ground(a+.25,b),v=ground(a,b+.25);
    return s+t<1?ground(a,b)*(1-s-t)+u*s+v*t:ground(a+.25,b+.25)*(s+t-1)+u*(1-t)+v*(1-s);
  }
  for(let i=0;i<1050;i++){
    const x=9.8+16.4*rand(),[axis,r]=stream(x);
    const margin=rand()>.41;
    const z=axis+(margin?(rand()<.5?-1:1)*(r+.63-.87*rand()):(rand()*2-1)*r);
    const size=margin?.046+.27*rand()**2:.028+.12*rand();
    if(Math.abs(x-18)<1.34+size*1.44)continue;
    const y=bedHeight(x,z),stones=margin && size>.117 && y>-.52?bank:gravel;
    transform.position.set(x,y-size*(margin?.37:.08),z);
    transform.rotation.set((rand()-.5)*.64,rand()*Math.PI*2,(rand()-.5)*.41);
    transform.scale.set(size*1.23,size*(margin?.62+.19*Math.sin(i):.50),size*(.6+rand()*.41));
    transform.updateMatrix();
    stones.setMatrixAt(stones.count,transform.matrix);
    tint.setHex(shale[i%shale.length]).multiplyScalar((.7+rand()*.43)*(y<-.46?.74:1));
    stones.setColorAt(stones.count,tint);
    stones.count++;
  }
  const waterDepth=waterBed(T,ground,18,-27,18.6,11,-.278,.25);
  textures.push(waterDepth);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{...daylight.uniforms,...waterView(T),panorama:{value:surroundings},front:{value:d},
      channel:{value:waterDepth},waterfall:{value:new T.Vector2(plunge[0]-18,plunge[1]+27)}},
    vertexShader:`varying vec3 positionWorld; void main(){
      positionWorld=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(positionWorld,1.);
    }`,
    fragmentShader:gardenShader+waterExposure+waterResponse+waterOptics+waterCurrent+`
    varying vec3 positionWorld; uniform sampler2D panorama; uniform float front;
    uniform vec2 waterfall; uniform sampler2D channel;
    void main(){
      vec2 p=positionWorld.xz-vec2(18.,front-27.);
      float t=parkWind.w,flow=.78+parkWind.z*.21+gardenWeather.y*.31;
      float bend=.88*sin(p.x*.52)+.39*sin(p.x*1.1);
      float y=p.y-bend;
      float ripples=.83*sin(4.7*p.x+2.8*y-2.3*t)+.45*sin(8.3*y-1.7*p.x+2.8*t);
      vec2 slope=vec2(.021*sin(14.*p.x-2.7*t+ripples)+.014*sin(29.*p.x+7.*y-4.2*t),
        .018*cos(17.*y+4.*p.x+2.1*t+ripples)+.016*cos(35.*y-7.*p.x+3.*t));
      // The bridge deck shelters the water directly below it.
      vec3 drops=rainWave(positionWorld.xz,length(fwidth(p)))*smoothstep(1.19,1.34,abs(p.x));
      vec2 exposure=waterExposure(positionWorld);
      slope+=drops.xy*.08;
      vec2 discharge=p-waterfall;
      // Advect eddies along the actual meander. Quiet shallows and
      // accelerating water through the narrow bridge use the bank cut.
      float neck=exp(-.16*p.x*p.x);
      vec2 bedUv=.5+p/vec2(18.6,-11.);
      float depth=max(0.,(texture2D(channel,bedUv).r*255.-40.)*.003);
      float deep=smoothstep(.001,.52,depth);
      float shoreContact=smoothstep(.0,.063,depth);
      float fine=1.-smoothstep(.003,.042,length(fwidth(p)));
      // A parcel spends less time in the throat. Integrating reciprocal
      // velocity keeps advected patterns from slipping backwards at the banks.
      float path=p.x-.98*p.x/sqrt(4.1+p.x*p.x);
      vec3 eddy=current(vec2(path*3.2-t*1.31,y*3.43+.46*sin(t*.85+p.x)));
      vec3 spray=current(vec2(discharge.x*30.-t*11.,discharge.y*34.)+3.2*eddy.xy);
      vec3 beads=current(mat2(103.,56.,-56.,103.)*discharge+3.8*spray.xy+vec2(-6.3,2.)*t);
      vec2 chop=(eddy.xy-.5)+fine*(spray.xy-.5)*.53;
      vec2 delta=vec2(discharge.x,sign(discharge.y)*max(0.,abs(discharge.y)-.48));
      float radius=length(discharge*vec2(1.,.66));
      float churn=exp(-length(delta*vec2(3.3,3.2)));
      float run=max(0.,discharge.x);
      float crossFlow=discharge.y-(.15+.041*run)*sin(1.07*run)+.25*(eddy.x-.5);
      float plume=exp(-1.38*run)*smoothstep(-.13,.19,discharge.x)*
        (1.-smoothstep(.22,.84+.16*run,abs(crossFlow)));
      vec3 lace=current(vec2(6.*run-t*3.73,9.6*crossFlow)+eddy.xy*1.7);
      // The hydraulic jump is wide at the sill. Aerated streaks merge
      // into smaller patches downstream instead of forming a fixed disk.
      float streak=smoothstep(.43,.82,.63*lace.x+.34*spray.z+.23*eddy.y);
      float bubblesOut=plume*(.06+.46*streak)*(.62+.42*lace.y);
      slope=slope*mix(.33,.81,deep)+chop*(.037+.022*neck+.26*churn);
      float pulse=sin(23.*radius-14.85*t+ripples);
      slope+=discharge/max(.041,radius)*pulse*.056*exp(-radius*.59);
      slope+=plume*(lace.xy-.5)*.089;
      slope*=.22+.78*shoreContact;
      vec3 normal=normalize(vec3(slope.x*flow,1.,slope.y*flow));
      vec3 eye=normalize(cameraPosition-positionWorld);
      vec3 r=reflect(-eye,normal);
      vec2 q=mat2(-.407,-.913,.913,-.407)*r.xz;
      vec2 uv=crownRay(vec2(fract(atan(q.y,-q.x)/6.283185),asin(clamp(r.y,-1.,1.))/3.141593+.5));
      vec3 reflected=gardenRadiance(texture2D(panorama,uv,.42).rgb,r,uv);
      if(r.y>.001){
        vec2 bridge=p+.252*r.xz/r.y;
        if(abs(bridge.x)<1.29 && abs(bridge.y)<3.62)reflected=vec3(.055,.03,.017);
        if(r.x<-.001){
          vec3 facade=vec3(p.x,-.278,p.y)+r*((-11.0-p.x)/r.x);
          if(abs(facade.z)<9. && facade.y<7.8)reflected*=vec3(.41,.33,.25);
        }
      }
      vec4 shore=shoreView(positionWorld,r);
      reflected=mix(reflected,shore.rgb,shore.a);
      float catchlight=waterFresnel(dot(eye,normal));
      float opticalDepth=depth/max(.17,-refract(-eye,normal,.751).y);
      // Scattering increases gently with path length. Keep the real bed
      // and swimming fish visible through the shallows at steep angles.
      float column=1.-exp(-2.27*opticalDepth);
      catchlight+=(1.-catchlight)*column*(.089+.062*eddy.z);
      // Diffuse light in the water column dims toward the bank. Leave
      // some of the actual stones and koi visible on steep sight lines.
      float ray1=sin(14.*p.x+7.*y-1.7*t+2.7*ripples+2.*eddy.y);
      float ray2=cos(16.*y-6.*p.x+1.21*t-2.3*ripples+2.*eddy.z);
      float caustic=pow(max(0.,1.-abs(ray1+ray2)*.56),12.);
      float sun=pow(max(0.,dot(r,gardenRay)),260.)*gardenSunPower;
      float shadow=smoothstep(.8,1.54,abs(p.x+.28*gardenRay.x/max(.17,gardenRay.y)));
      vec3 water=mix(vec3(.011,.057,.053),vec3(.031,.11,.094),.54+.2*ripples);
      water+=vec3(.052,.081,.061)*caustic*gardenSunPower*exposure.x*fine;
      water=mix(vec3(.054,.064,.039),water,column);
      water*=.47+.53*shoreContact;
      water*=exposure.y*mix(.68,1.,exposure.x)*(.51+.49*deep);
      sun*=exposure.x;
      vec3 color=mix(water*gardenAmbient,reflected*vec3(.85,.91,.93),catchlight)+sun*gardenSun;
      // Shielded linear lights under both bridge beams graze the water.
      // Break the reflected slots of the west screen into vertical ripples.
      float edge=abs(p.x);
      float lamp=exp(-.72*max(0.,edge-1.18)-.21*y*y);
      float beam=exp(-6.*abs(edge-1.19))*(1.-smoothstep(1.8,2.5,abs(p.y)));
      float shimmer=ripples*.097+slope.y*(1.+max(0.,6.-edge));
      float slots=.18+.82*pow(.5+.5*cos((p.y+shimmer)*4.4),5.);
      float projection=slots*(.13+.87*pow(.5+.5*cos(12.*p.x+2.4*ripples),1.6))
        *(1.-smoothstep(0.,7.,p.x+8.))*(1.-smoothstep(1.1,3.,abs(y)));
      vec3 poolLight=vec3(.033,.085,.09)*(.48+.41*shadow+.27*caustic)+
        vec3(1.,.60,.23)*(.21*lamp*(.73+.23*ripples)+.50*beam+.42*projection);
      float foam=churn*(.19+.12*pulse+.49*eddy.g+.27*caustic+
          fine*(.52*smoothstep(.66,.93,spray.g+.29*eddy.x+.73*(beads.x-.5))+.42*beads.z-.43));
      foam+=.115*exp(-radius*1.71)*smoothstep(.69,.94,eddy.z+.37*spray.z+.85*(beads.g-.5))*fine;
      foam=clamp(foam*1.19+bubblesOut+churn*.07,0.,1.);
      vec3 bubbles=vec3(.79,.92,1.)*gardenAmbient+vec3(1.,.72,.48)*gardenNight;
      // Preserve the under-bridge lights. Across the unlit pool the dark
      // bed absorbs most skylight, leaving the broken blue surface reflection.
      float moon=gardenNight*smoothstep(1.35,4.6,p.x);
      vec3 pool=(color+(foam+.17*drops.z)*bubbles)*(.37+.63*shadow)+poolLight*gardenNight;
      pool=mix(pool,pool*vec3(.031,.046,.085)+reflected*vec3(.04,.115,.245),moon);
      gl_FragColor=vec4(pool,mix(min(.97,.28+.30*column+catchlight*.63+foam),.90,moon));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const water=new T.Mesh(new T.PlaneGeometry(18.6,11),mat);
  water.rotation.x=-Math.PI/2;water.position.set(18,-.278,-27);water.name="garden-rill";
  water.renderOrder=1;
  root.add(water);materials.push(mat);
}
