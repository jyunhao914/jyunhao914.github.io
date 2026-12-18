import {wing} from "./sections.js?v=studio85";
import { mountSpec } from "./mount-spec.js?v=touch100";

export function roomSize(works) {
  const room=wing(works[0]?.room);
  const theme=({"書法展廳":"calligraphy","水墨畫展廳":"ink","映像廳":"projection","主展廳":"main"})[room] || "";
  let [width,depth,height]=({calligraphy:[3.1,9,3.9],projection:[5.2,4.4,3.35],main:[8,5.5,5.8]})[theme] || [6,7,5.26];
  const adaptive=["main","calligraphy","projection"].includes(theme);
  // Lengthen occupied runs in pairs. A sparse room must also continue
  // enclosing the remaining works when a curator removes their neighbours.
  const growth=Math.min(3,Math.ceil(Math.max(0,works.length-4)/2))*.62;
  const fixedW=width,fixedD=depth;
  if(adaptive){
    depth+=growth;
    if(theme!=="calligraphy")width+=growth;
  }
  let panorama=false;
  for(const a of works) {
    const s=mountSpec(a),boundMount=s.isHandscroll || s.isAlbum || s.isMirror;
    const displayWidth=boundMount ? s.width : a.width;
    const long=displayWidth>=10 || displayWidth>=4*(boundMount ? s.height : a.height);
    const side=a.wall%2,halfWall=side?depth:width;
    const angle=(a.rotate||0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
    const minWidth=(s.width*Math.abs(cos)+s.height*Math.abs(sin))/2+.53;
    const minHeight=s.width*Math.abs(sin)+s.height*Math.abs(cos)+.64;
    if(adaptive) {
      const original=side?fixedD:fixedW;
      const retained=Math.min(original+(side||theme!=="calligraphy"?1.86:0),Math.abs(a.x||0)+minWidth-.17);
      if(side)depth=Math.max(depth,retained);else width=Math.max(width,retained);
    }
    if(minWidth>halfWall || minHeight>(adaptive?height:3.99)){
      if(!adaptive)panorama=true;
      if(side)depth=Math.max(depth,minWidth);else width=Math.max(width,minWidth);
      height=Math.max(height,minHeight);
    }
    if(!long && !boundMount)continue;
    let extent=0,highest=0;
    for(const r of s.rects) {
      const x=(a.x||0)+r.x*cos-r.y*sin,y=(a.y||0)+r.x*sin+r.y*cos;
      extent=Math.max(extent,Math.abs(x)+(Math.abs(cos)*r.w+Math.abs(sin)*r.h)/2);
      highest=Math.max(highest,y+(Math.abs(sin)*r.w+Math.abs(cos)*r.h)/2);
    }
    const span=extent+1;
    if(!long && extent<halfWall-.06 && highest<=height)continue;
    // Small open albums retain their room. Expand a low ceiling for an upper facing leaf.
    panorama ||= long || !adaptive;
    const retreat=long ? (displayWidth+2)*1.85+(a.z||0) : 0;
    if(a.wall%2) {depth=Math.max(depth,span);width=Math.max(width,retreat);}
    else {width=Math.max(width,span);depth=Math.max(depth,retreat);}
    if(boundMount && highest>height)height=highest+.18;
  }
  if(panorama)height=Math.max(5.8,height);
  const design=works[0]?.space;
  if(design){
    // A curator may reduce an empty run but never trim a mounted work.
    let w=2,d=2,h=2.8;
    for(const a of works){
      const spec=mountSpec(a),theta=(a.rotate||0)*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
      for(const r of spec.rects){
        const reach=Math.abs(a.x+r.x*c-r.y*s)+(Math.abs(c)*r.w+Math.abs(s)*r.h)/2+.36;
        if(a.wall%2)d=Math.max(d,reach);else w=Math.max(w,reach);
        h=Math.max(h,a.y+r.x*s+r.y*c+(Math.abs(s)*r.w+Math.abs(c)*r.h)/2+.32);
      }
    }
    return {theme:panorama?"panorama":"main",width:Math.max(w,design.width/2,panorama?width:0),
      depth:Math.max(d,design.depth/2,panorama?depth:0),height:Math.max(h,design.height)};
  }
  return {theme:panorama ? "panorama" : theme,width,depth,height};
}
