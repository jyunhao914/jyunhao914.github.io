import * as T from "./vendor/three.module.js";

// Satin bronze carrier, replaceable warm white stock. The index follows the tour order.
const width=.366, height=.183;
const cm=value=>+(value*100).toFixed(2);
function paint(stock,art,number,font,lines) {
  const ctx=stock.getContext("2d");
  ctx.fillStyle="#faf8ef";
  ctx.fillRect(0,0,960,480);
  let seed=751;
  for(let i=0;i<34000;i++){
    seed=(seed*16807)%2147483647;
    ctx.fillStyle=seed%2?"#59493210":"#ffffff55";
    ctx.fillRect(seed%960,(seed>>10)%480,2,1);
  }
  ctx.fillStyle="#705638";
  ctx.textAlign="right";
  ctx.font="500 "+(number>99?55:68)+"px Georgia, serif";
  ctx.fillText(String(number).padStart(2,"0"),892,117,120);
  ctx.textAlign="left";
  const title=String(art.title || art.category || art.type || "").trim();
  const author=art.artist || art.type;
  const heading=size=>"600 "+size+'px "Songti TC", "Noto Serif TC", "PMingLiU", serif';
  ctx.fillStyle="#172322";
  let size=97;
  ctx.font=heading(size);
  while(size>57 && ctx.measureText(title).width>678)ctx.font=heading(--size);
  const wrapped=ctx.measureText(title).width>678 || /[\r\n]/.test(title);
  size=wrapped?57:size;
  ctx.font=heading(size);
  lines(ctx,title,62,wrapped?96:132,678,size+12,2);
  ctx.fillStyle="#303c39";
  ctx.font=font(54,450);
  lines(ctx,author,65,wrapped?256:227,832,60,wrapped?1:2);
  ctx.fillStyle="#b5a486";
  ctx.fillRect(65,318,830,2);
  ctx.fillStyle="#6e5433";
  ctx.fillRect(65,316,62,6);
  ctx.fillStyle="#35403c";
  const dims=cm(art.width)+" × "+cm(art.height)+" cm";
  ctx.font=font(43,500);
  ctx.textAlign="right";
  ctx.fillText(dims,895,414,529);
  const left=790-Math.min(529,ctx.measureText(dims).width);
  ctx.textAlign="left";
  const medium=art.category || art.mount || art.type || "";
  ctx.font=font(44,500);
  if(medium!==author)lines(ctx,medium,65,414,left,46,1);
}

// Fold a single chamfered carrier around the paper. The opening avoids
// depth conflicts with the stock when seen across the room.
function bronzeCarrier(){
  const coordinates=[];
  const rim=(r,z)=>[[-width/2-r,-height/2-r,z],[width/2+r,-height/2-r,z],
    [width/2+r,height/2+r,z],[-width/2-r,height/2+r,z]];
  const profile=[rim(.002,-.009),rim(.002,-.0011),rim(.001,.0001),rim(0,0)];
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i];
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      coordinates.push(...a[j],...a[k],...b[k],...a[j],...b[k],...b[j]);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(coordinates,3));
  g.computeVertexNormals();
  return g;
}

export function makeLabel(art,number,font,lines,textures) {
  const stock=document.createElement("canvas");
  stock.width=960; stock.height=480;
  paint(stock,art,number,font,lines);
  const map=new T.CanvasTexture(stock);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  textures.push(map);
  const face=new T.Mesh(new T.PlaneGeometry(width,height),
    new T.MeshStandardMaterial({map,roughness:.86,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.065}));
  face.name="museum-label";
  face.userData.a=art;
  face.userData.number=number;
  const edge=new T.Mesh(bronzeCarrier(),
    new T.MeshStandardMaterial({color:0xb39a70,metalness:.68,roughness:.32}));
  const contact=new T.Mesh(new T.PlaneGeometry(width+.078,height+.078),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec2 xy;void main(){
      xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
    #include <logdepthbuf_pars_fragment>
    varying vec2 xy;void main(){
      #include <logdepthbuf_fragment>
      vec2 p=abs(xy)-vec2(.183,.0915);
      float d=length(max(p,0.))+min(max(p.x,p.y),0.);
      gl_FragColor=vec4(.009,.006,.003,.53*(1.-smoothstep(-.009,.026,d)));
      #include <colorspace_fragment>
    }`
  }));
  contact.position.set(.003,-.008,-.0105);
  edge.raycast=contact.raycast=()=>{};
  face.add(edge,contact);
  return face;
}

export function refreshLabel(face,art,number,font,lines) {
  const map=face.material.map;
  paint(map.image,art,number,font,lines);
  face.userData.number=number;
  map.needsUpdate=true;
}

// Cards stay level on the wall even when a curator rotates or floats the work.
// Prefer a shared reading height, then try the other side and below in a close hanging.
export function placeLabels(entries,halfWidth,halfDepth,ceiling) {
  const occupied=[];
  for(const {a,mount} of entries){
    const {left,right,bottom,top}=mount.userData.spec;
    const theta=(a.rotate||0)*Math.PI/180, c=Math.cos(theta),s=Math.sin(theta);
    const x=a.x+(left+right)*c/2-(bottom+top)*s/2,y=a.y+(left+right)*s/2+(bottom+top)*c/2;
    const w=(Math.abs((right-left)*c)+Math.abs((top-bottom)*s))/2;
    const h=(Math.abs((right-left)*s)+Math.abs((top-bottom)*c))/2;
    occupied.push({wall:a.wall||0,x,y,w,h,c,s});
  }
  entries.forEach(({a,plaque},i)=>{
    const {wall,x,y,w,h,c,s}=occupied[i],limit=(wall%2?halfDepth:halfWidth)-.11;
    const side=w+width/2, level=T.MathUtils.clamp(1.23,y-h+height/2,y+h+height/2);
    // Clear the shadow of a deep frame, retaining a tighter fallback on
    // crowded walls before moving the label below the work.
    const gap=T.MathUtils.clamp(.111+Math.max(0,a.depth||0)*.57,.115,.155);
    const proposals=[[x+side+gap,level],[x+side+.075,level],[x-side-gap,level],[x-side-.075,level],
      [x+w-width/2,y-h-.164],[x,y-h-.164],[x-w+width/2,y-h-.164],[x,y+h+.164]];
    const place=proposals.find(([u,v])=>Math.abs(u)+width/2<limit && v>.21 && v<ceiling-.18 &&
      occupied.every(o=>o.wall!==wall || Math.abs(o.x-u)>o.w+width/2+.024 || Math.abs(o.y-v)>o.h+height/2+.024));
    plaque.visible=!!place;
    if(!place) return;
    const [u,v]=place;
    occupied.push({wall,x:u,y:v,w:width/2,h:height/2});
    plaque.rotation.z=-Math.atan2(s,c);
    plaque.position.set((u-a.x)*c+(v-a.y)*s,(v-a.y)*c-(u-a.x)*s,-.057-(a.z||0));
  });
}
