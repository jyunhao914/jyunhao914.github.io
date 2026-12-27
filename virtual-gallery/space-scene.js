import * as T from "./vendor/three.module.js";
import {segments} from "./space-model.js?v=museum98";

// Sweep each vertical section around a rounded rectangle. A section
// gives height, inset, finish and normal elevation in degrees. The rolled
// edges, welt and recessed feet stay in the same draw as the main face.
function benchProfile(w,d,r,sections,cloth=false){
  const p=[],n=[],tint=[],uv=[],index=[],stride=16;
  for(const [y,inset,colour,tilt=0] of sections){
    const t=tilt*Math.PI/180,shade=new T.Color(colour);
    const radius=Math.max(.002,r-inset);
    for(let j=0;j<stride;j++){
      const corner=Math.floor(j/4),a=(corner+(j%4)/3)*Math.PI/2;
      const x=Math.cos(a),z=Math.sin(a),i=p.length/3;
      p.push((corner===0||corner===3?1:-1)*(w/2-inset-radius)+radius*x,y,
        (corner<2?1:-1)*(d/2-inset-radius)+radius*z);
      // Oblique projection runs continuously across the rounded returns.
      const u=p[3*i]+.38*y,v=p[3*i+2]+y;
      uv.push(u/(cloth?.195:.72),v/(cloth?.195:.146));
      n.push(Math.cos(t)*x,Math.sin(t),Math.cos(t)*z);
      tint.push(shade.r,shade.g,shade.b);
      if(i>=stride){
        const next=j===stride-1?i+1-stride:i+1;
        index.push(i-stride,i,next-stride,next-stride,i,next);
      }
    }
  }
  const end=p.length/3-stride;
  for(let i=1;i<stride-1;i++)index.push(0,i,i+1,end,end+i+1,end+i);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(n,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("color",new T.Float32BufferAttribute(tint,3));
  g.setIndex(index);
  return g;
}

// A recessed glide protects the floor. The bronze edge and mounting
// plate turn back into the original support footprint.
export function benchSupport(w,d,h,wood=false){
  const face=wood?0x5e4939:0x807d77,edge=wood?0x483627:0x585450;
  return benchProfile(w,d,.012,[
    [0,.006,0x181612],[.014,.006,0x272622],[.014,.002,0x61543e,-65],
    [.016,0,0xa28c68],[.022,0,0xae9670],[.024,.002,0x8b7556,60],
    [.026,.002,0x302c28],[.029,0,edge,-28],[.066,0,face],
    [h*.61,0,face],[h-.026,0,edge],[h-.022,.003,edge,62],
    [h-.022,.009,0x282520],[h-.009,.009,0x272523],
    [h-.008,.001,edge,-60],[h,0,edge]
  ]);
}

export function furnishing(scene,box,design,height,width,depth){
  if(!design)return;
  const bronze={roughness:.38,metalness:.77},frame=0x6a5740;
  const surface=document.createElement("canvas");surface.width=surface.height=128;
  const pen=surface.getContext("2d");
  pen.filter="blur(10px)";pen.fillRect(18,18,92,92);
  const shade=new T.CanvasTexture(surface);
  let fibres,benchShade;
  function benchContact(){
    // Canvas blur is unavailable on some phones. Feather the contact
    // across the seat and the open space below its overhang on both axes.
    const pixels=new Uint8Array(128*128*4);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const dx=Math.max(0,Math.abs(x-63.5)-35),dz=Math.max(0,Math.abs(y-63.5)-20);
      pixels[4*(128*y+x)+3]=255*(1-T.MathUtils.smoothstep(Math.hypot(dx,dz),0,28));
    }
    const tex=new T.DataTexture(pixels,128,128);
    tex.magFilter=tex.minFilter=T.LinearFilter;
    tex.needsUpdate=true;
    return tex;
  }
  // Use the same noise at square scale for fabric and stretched along the rail.
  function finish(){
    const pixels=new Uint8Array(128*128*4);
    let seed=71;
    for(let i=0;i<128*128;i++){
      seed=Math.imul(seed,1664525)+1013904223|0;
      const yarn=(i+(i>>7))%2;
      const value=137+(seed>>>26)+yarn*51;
      pixels.fill(value,4*i,4*i+3);pixels[i*4+3]=255;
    }
    const tex=new T.DataTexture(pixels,128,128);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;
    return tex;
  }
  if(design.ceiling==="格柵"){
    for(let i=-width+.5;i<width;i+=.72)box(scene,.056,.103,2*depth-.2,0x514338,i,height-.128,0);
    for(let i=-depth+.5;i<depth;i+=1.44)box(scene,2*width-.2,.075,.05,0x43392e,0,height-.122,i);
  }
  for(const item of design.items)for(const {kind,x,z,w,d,h,r,text} of segments(item)){
    const parent=new T.Group();parent.position.set(x,0,z);parent.rotation.y=r;parent.name="fixture-"+kind;scene.add(parent);
    function block(W,H,D,c,X,Y,Z,mat={}){return box(parent,W,H,D,c,X,Y,Z,mat);}
    const contact=new T.Mesh(new T.PlaneGeometry(w+.50,d+.40),new T.MeshBasicMaterial({
      map:shade,color:0x100b07,transparent:true,depthWrite:false,opacity:.54}));
    contact.rotation.x=-Math.PI/2;contact.position.y=.004;parent.add(contact);
    if(kind.includes("牆")){
      block(w,h-.06,d,design.tint,0,h/2+.03,0,{roughness:design.rough/100});
      block(w,.06,d-.02,0x393535,0,.03,0);
      block(w,.022,d+.002,frame,0,h-.045,0,bronze);
    }else if(kind==="長椅"){
      benchShade??=benchContact();
      contact.material.map=benchShade;
      fibres??=finish();
      function piece(geometry,x,y,roughness){
        const material=new T.MeshStandardMaterial({map:fibres,vertexColors:true,roughness});
        material.color.setScalar(1.30);
        const m=new T.Mesh(geometry,material);
        m.position.set(x,y,0);
        m.castShadow=m.receiveShadow=true;
        parent.add(m);
      }
      const foot=benchSupport(.095,d*.8,h-.111,true).translate(0,-(h-.111)/2,0);
      for(const side of [-1,1])piece(foot,w*.36*side,(h-.111)/2,.48);
      piece(benchProfile(w,d,.027,[
        [0,.006,0x37271a,-90],[.004,0,0x594333,-20],
        [.011,0,0x392b21],[.013,.003,0x302820],
        [.016,0,0x795740],[.060,0,0x815c42],[.066,.002,0x694d38,38],
        [.069,.006,0x332822,90]
      ]),0,h-.111,.48);
      const count=Math.ceil(w/.8);
      // A narrow welt follows the rolled edge below each pad's crown.
      const pad=benchProfile(w/count-.009,d-.019,.029,[
        [0,.012,0x28251f,-90],[.005,.005,0x403c35,-38],
        [.014,.002,0x5a544a],[.017,.002,0x403b34],
        [.018,0,0x736b5a,-35],[.021,0,0x70695b,35],[.022,.002,0x403b34],
        [.026,.002,0x5a554b],[.034,.006,0x60594e,42],
        [.039,.014,0x625c51,74],[.042,.027,0x645e53,90]
      ],true);
      for(let j=0;j<count;j++)piece(pad,w*((j+.5)/count-.5),h-.042,.82);
    }else if(kind==="玻璃展櫃"){
      block(w-.07,.07,d-.06,0x312d26,0,.035,0);
      block(w,h*.61-.07,d,0x595149,0,h*.305+.035,0);
      block(w-.03,.015,d-.03,0xe1d7bd,0,h*.61+.008,0);
      for(const side of [-1,1])for(const end of [-1,1])block(.014,h*.39,.014,frame,side*(w/2-.01),h*.805,end*(d/2-.01),bronze);
      const cover=block(w,h*.39,d,0xabc5ca,0,h*.805,0,{transparent:true,opacity:.16,depthWrite:false,roughness:.09,metalness:.32});
      cover.castShadow=false;
    }else if(kind==="圍欄"){
      for(const side of [-1,1]){
        block(.18,.018,d,frame,side*(w/2-.09),.009,0,bronze);
        block(.031,h,.031,frame,side*(w/2-.09),h/2,0,bronze);
      }
      block(w-.18,.011,.011,0x51463b,0,h-.05,0);
    }else{
      block(w,.022,d,frame,0,.011,0,bronze);
      block(.045,h,.035,frame,0,h/2,0,bronze);
      block(w,h*.36,.049,0x302e29,0,h*.82,0);
      const canvas=document.createElement("canvas");canvas.width=768;canvas.height=512;
      const ctx=canvas.getContext("2d");ctx.fillStyle="#23241e";ctx.fillRect(0,0,768,512);ctx.fillStyle="#e1ce98";ctx.font="54px serif";ctx.textAlign="center";
      ctx.strokeStyle="#b9a16a";ctx.lineWidth=5;ctx.strokeRect(11,11,746,490);
      const label=text||"展廳導覽  →";
      for(let i=0;i<label.length;i+=10)ctx.fillText(label.slice(i,i+10),384,270+(i/10-Math.floor((label.length-1)/10)/2)*76,688);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
      block(w-.012,h*.36-.012,.002,0xffffff,0,h*.82,.026,{map,roughness:.6});
    }
  }
}
