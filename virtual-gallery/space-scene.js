import * as T from "./vendor/three.module.js";
import {segments} from "./space-model.js?v=museum98";

export function furnishing(scene,box,design,height,width,depth){
  if(!design)return;
  const bronze={roughness:.38,metalness:.77},frame=0x6a5740;
  const surface=document.createElement("canvas");surface.width=surface.height=128;
  const pen=surface.getContext("2d");
  pen.filter="blur(10px)";pen.fillRect(18,18,92,92);
  const shade=new T.CanvasTexture(surface);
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
      for(const side of [-1,1])block(.095,h-.105,d*.8,0x45352a,w*.36*side,(h-.105)/2,0);
      block(w,.071,d,0x745138,0,h-.075,0);
      const count=Math.ceil(w/.8);
      for(let j=0;j<count;j++)block(w/count-.007,.042,d-.012,0x544e45,w*((j+.5)/count-.5),h-.021,0,{roughness:.82});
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
