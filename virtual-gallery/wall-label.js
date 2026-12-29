import * as T from "./vendor/three.module.js";

// Satin bronze carrier, replaceable warm white stock. The index follows the tour order.
const width=.366, height=.183;
const cm=value=>+(value*100).toFixed(2);
// The paper is opaque. Make the stock once instead of issuing tens of
// thousands of canvas commands for each card, including every re-numbering.
let sheet;
function cottonStock(){
  if(sheet)return sheet;
  const tile=document.createElement("canvas");
  tile.width=tile.height=256;
  const ctx=tile.getContext("2d"),pixels=ctx.createImageData(256,256);
  let seed=751;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<pixels.data.length;i+=4){
    const n=10*(random()+random()-1);
    pixels.data[i]=249+n;pixels.data[i+1]=247+n;
    pixels.data[i+2]=237+n;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  // Short, uneven fibres in a slightly warm, pressed rag paper.
  for(const colour of ["#775d4024","#ffffff9a"]){
    ctx.strokeStyle=colour;
    ctx.beginPath();
    for(let i=0;i<840;i++){
      const x=256*random(),y=256*random(),dx=random()*7-3,dy=random()*4-2;
      ctx.moveTo(x,y);ctx.quadraticCurveTo(x+dx*.4,y+dy*.7-.6,x+dx,y+dy);
    }
    ctx.stroke();
  }
  return sheet=tile;
}

const heading=size=>'600 '+size+'px "Songti TC", "Noto Serif TC", "PMingLiU", Georgia, serif';
function titleRows(ctx,title,available){
  ctx.font=heading(100);
  if(!title.includes("\n") && ctx.measureText(title).width<=available/.68)return [title];
  if(title.includes("\n")){
    const [first,...rest]=title.split("\n");
    return [first,rest.join(" ")];
  }
  // Aim for two balanced lines, keeping words, values with units and
  // bracketed punctuation together. Long filenames often have no spaces.
  const chars=Array.from(title);
  let best=Infinity,at=0;
  ctx.font=heading(54);
  for(let i=1;i<chars.length;i++){
    const left=chars.slice(0,i).join("").trimEnd(),w=ctx.measureText(left).width;
    if(w>available && at)break;
    const right=chars.slice(i).join("").trimStart(),r=ctx.measureText(right).width;
    const word=/[A-Za-z0-9]/.test(chars[i-1]) && /[A-Za-z0-9]/.test(chars[i]);
    const bad=/[《「（〈【『]/.test(chars[i-1]) || /[》」）〉】』、，。！？：；]/.test(chars[i]);
    const cost=Math.max(w,r)+(word?130:0)+(bad?200:0)+Math.max(0,r-available)*5;
    if(cost<best){best=cost;at=i;}
  }
  return [chars.slice(0,at).join("").trimEnd(),chars.slice(at).join("").trimStart()];
}

function paint(stock,art,number,font,lines) {
  const ctx=stock.getContext("2d");
  ctx.fillStyle=ctx.createPattern(cottonStock(),"repeat");
  ctx.fillRect(0,0,stock.width,stock.height);
  const title=(String(art.title||"").trim() || art.category || art.type || "").replace(/\s*[\r\n]+\s*/g,"\n");
  const author=String(art.artist || art.type || "").trim();
  const medium=art.category || art.mount || art.type || "";
  // The tour index stays in its own column irrespective of title length.
  ctx.textAlign="right";
  ctx.fillStyle="#694a28";
  ctx.font="500 "+(number>99?56:70)+"px Georgia, serif";
  ctx.fillText(String(number).padStart(2,"0"),904,115,126);
  ctx.fillStyle="#97764b";
  ctx.fillRect(841,145,61,5);
  ctx.textAlign="left";
  const max=693,rows=titleRows(ctx,title,max),wrap=rows.length>1;
  ctx.font=heading(100);
  const width=Math.max(...rows.map(row=>ctx.measureText(row).width));
  const size=T.MathUtils.clamp(Math.floor(max*100/width),wrap?54:68,wrap?73:108);
  ctx.font=heading(size);
  ctx.fillStyle="#101f1e";
  for(let i=0;i<rows.length;i++)lines(ctx,rows[i],54,wrap?104+i*87:145,max,86,1);
  ctx.fillStyle="#253532";
  const tall=!wrap && author.length>13;
  ctx.font=font(tall?51:60,550);
  if(art.artist || author!==title)lines(ctx,author,56,wrap?285:tall?225:253,847,60,tall?2:1);
  ctx.fillStyle="#b6a583";
  ctx.fillRect(56,334,848,3);
  ctx.fillStyle="#fffdf5";
  ctx.fillRect(56,337,848,2);
  ctx.fillStyle="#23312d";
  const dims=art.width>0&&art.height>0?cm(art.width)+" × "+cm(art.height)+" cm":"";
  ctx.font=font(49,550);
  ctx.textAlign="right";
  ctx.fillText(dims,904,420,524);
  const left=dims?810-Math.min(524,ctx.measureText(dims).width):848;
  ctx.textAlign="left";
  ctx.font=font(51,550);
  if(medium!==author&&medium!==title)lines(ctx,medium,56,420,left,54,1);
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
  // Filter printed ink coverage before converting the stock to linear
  // light. On a small or slanting card the usual linear mip averages can
  // wash a black hairline almost completely into the white paper.
  map.colorSpace=T.NoColorSpace;
  map.anisotropy=8;
  textures.push(map);
  const face=new T.Mesh(new T.PlaneGeometry(width,height),
    new T.MeshStandardMaterial({map,roughness:.92,emissive:0xffffff,emissiveIntensity:.065}));
  face.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      diffuseColor*=sRGBTransferEOTF(texture2D(map,vMapUv));
      totalEmissiveRadiance*=diffuseColor.rgb;
    `);
  };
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
