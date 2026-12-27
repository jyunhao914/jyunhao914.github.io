// A mask cell has four corners and up to four interpolated edge crossings.
// Trace each occupied arc independently so a diagonal contact stays open.
// The topology is shared across all the letters on both sides of the foyer.
const outlines=Array.from({length:16},(_,mask)=>{
  const occupied=k=>mask&(1<<(k%4));
  const arcs=[];
  if(mask!==15)for(let k=0;k<4;k++){
    if(!occupied(k)||occupied(k+3))continue;
    const arc=[4+(k+3)%4];
    let j=k;
    while(occupied(j))arc.push(j++%4);
    arc.push(4+(j+3)%4);
    arcs.push(arc);
  }
  return arcs;
});

// Trace the visitor's own Chinese sans-serif glyphs. Solid interior spans form
// the front caps; antialiased boundary samples form the cut edges and returns.
function cutLetters(T,mask,width,height,depth) {
  const {width:w,height:h}=mask;
  const pixels=mask.getContext("2d").getImageData(0,0,w,h).data;
  // Count spans and boundary vertices in a single scan. Retain the cell
  // masks so the second pass can write straight into the GPU upload buffer.
  const cells=new Uint8Array(w*h);
  let caps=0,edges=0;
  for(let y=0;y<h-1;y++){
    let solid=false;
    for(let x=0;x<w-1;x++){
      const k=y*w+x,p=k*4+3,q=p+w*4;
      const code=(pixels[p]>>7)|((pixels[p+4]>>7)<<1)|((pixels[q+4]>>7)<<2)|((pixels[q]>>7)<<3);
      cells[k]=code;
      if(code===15){solid=true;continue;}
      if(solid){caps+=6;solid=false;}
      if(code)for(const arc of outlines[code]){
        caps+=3*(arc.length-2);
        edges+=6;
      }
    }
  }
  const positions=new Float32Array(3*(caps+edges)),uv=new Float32Array(2*(caps+edges));
  let front=0,side=caps*3;
  const a=new Uint8Array(4),X=new Float64Array(8),Y=new Float64Array(8);
  function triangle(i,j,k){
    positions[front++]=X[i];positions[front++]=Y[i];positions[front++]=depth;
    positions[front++]=X[j];positions[front++]=Y[j];positions[front++]=depth;
    positions[front++]=X[k];positions[front++]=Y[k];positions[front++]=depth;
  }
  function edge(i,z){
    positions[side++]=X[i];positions[side++]=Y[i];positions[side++]=z;
  }
  for(let y=0;y<h-1;y++){
    let run=-1;
    Y[0]=Y[1]=(.5-y/h)*height;
    Y[2]=Y[3]=(.5-(y+1)/h)*height;
    for(let x=0;x<w-1;x++){
      const k=y*w+x,code=cells[k];
      if(code===15){if(run<0)run=x;continue;}
      if(run>=0){
        X[0]=X[3]=(run/w-.5)*width;X[1]=X[2]=(x/w-.5)*width;
        triangle(0,2,1);triangle(0,3,2);run=-1;
      }
      if(!code)continue;
      const p=k*4+3,q=p+w*4;
      a[0]=pixels[p];a[1]=pixels[p+4];a[2]=pixels[q+4];a[3]=pixels[q];
      X[0]=X[3]=(x/w-.5)*width;X[1]=X[2]=((x+1)/w-.5)*width;
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        if((a[i]>>7)===(a[j]>>7))continue;
        const t=(127.5-a[i])/(a[j]-a[i]);
        X[i+4]=i===0?((x+t)/w-.5)*width:i===2?((x+1-t)/w-.5)*width:X[i];
        Y[i+4]=i===1?(.5-(y+t)/h)*height:i===3?(.5-(y+1-t)/h)*height:Y[i];
      }
      for(const arc of outlines[code]){
        const start=arc[0],end=arc[arc.length-1];
        for(let i=1;i<arc.length-1;i++)triangle(start,arc[i+1],arc[i]);
        edge(start,depth);edge(end,depth);edge(start,0);
        edge(end,depth);edge(end,0);edge(start,0);
      }
    }
  }
  for(let i=0;i<caps+edges;i++){
    uv[2*i]=positions[3*i]/width+.5;
    uv[2*i+1]=positions[3*i+1]/height+.5;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.BufferAttribute(positions,3));
  geo.setAttribute("uv",new T.BufferAttribute(uv,2));
  geo.addGroup(0,caps,0);geo.addGroup(caps,edges,1);
  // Every cap faces forward. Each pair of return triangles shares a normal
  // perpendicular to its traced edge. Calculate it just once per segment.
  const normals=new Float32Array(positions.length);
  for(let i=2;i<caps*3;i+=3)normals[i]=1;
  for(let i=caps*3;i<positions.length;i+=18){
    const nx=Math.fround((positions[i+1]-positions[i+4])*positions[i+2]);
    const ny=Math.fround((positions[i+3]-positions[i])*positions[i+2]);
    const gain=1/(Math.sqrt(nx*nx+ny*ny)||1);
    for(let j=i;j<i+18;j+=3){
      normals[j]=nx*gain;normals[j+1]=ny*gain;
    }
  }
  geo.setAttribute("normal",new T.BufferAttribute(normals,3));
  return geo;
}

export function mountPierLetters(T,root,{title,isHeader,arrow=isHeader,width,height,x,y,z,family,face,edge,materials,textures}){
  const mask=document.createElement("canvas");mask.width=750;mask.height=Math.round(mask.width*height/width);
  const ctx=mask.getContext("2d",{willReadFrequently:true});
  // Align visible strokes to the ends of the bronze rule, independent of
  // glyph side bearings and of the number of exhibitions on the pier.
  const h=mask.height,baseline=h/2,inset=10;
  const available=mask.width-2*inset-(arrow?h*.64:0);
  let size=Math.floor(h*(isHeader ? .435 : .60));
  ctx.fillStyle="white";
  const setFont=()=>{ctx.font="500 "+size+"px "+family;};
  setFont();
  const textWidth=ctx.measureText(title).width;
  let lines=[title];
  if(textWidth>available){
    const fit=Math.floor(size*available/textWidth);
    if(fit>=h*.42)size=fit;
    else {
      const glyphs=Array.from(title),mid=Math.ceil(glyphs.length/2);
      lines=[glyphs.slice(0,mid).join(""),glyphs.slice(mid).join("")];
      size=Math.floor(h*.38);
    }
    setFont();
  }
  lines.forEach((line,i)=>{
    const m=ctx.measureText(line);
    const center=lines.length===1?baseline:h*(.26+.48*i);
    ctx.fillText(line,inset+m.actualBoundingBoxLeft,center+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2,available);
  });
  if(arrow){
    const x=mask.width-inset-h*.02,arm=h*.119;
    ctx.lineWidth=h*.031;ctx.strokeStyle="white";ctx.lineJoin="round";
    ctx.beginPath();ctx.moveTo(x-arm*2.7,baseline);ctx.lineTo(x,baseline);
    ctx.moveTo(x-arm,baseline-arm);ctx.lineTo(x,baseline);ctx.lineTo(x-arm,baseline+arm);ctx.stroke();
  }
  const letters=new T.Mesh(cutLetters(T,mask,width,height,.006),[face,edge]);
  letters.userData.label=title;letters.name=isHeader?"pier-direction-letters":"pier-metal-letters";letters.position.set(x,y,z-.003);root.add(letters);

  // The wall receives the silhouette cast by the upper-left grazing light.
  const cast=document.createElement("canvas");cast.width=mask.width;cast.height=mask.height;
  const ink=cast.getContext("2d");
  ink.shadowColor="rgba(23,15,8,.85)";ink.shadowBlur=1.4;ink.shadowOffsetX=1.6;ink.shadowOffsetY=1.1;
  ink.drawImage(mask,0,0);
  ink.globalCompositeOperation="source-in";ink.fillStyle="#211910";ink.fillRect(0,0,cast.width,cast.height);
  const map=new T.CanvasTexture(cast);map.colorSpace=T.SRGBColorSpace;textures.push(map);
  const mat=new T.MeshBasicMaterial({map,transparent:true,opacity:.53,depthWrite:false});
  materials.push(mat);
  const shadow=new T.Mesh(new T.PlaneGeometry(width,height),mat);
  shadow.position.set(x,y,z+.001);root.add(shadow);
}

// Three individually spaced bronze glyphs and the studio's folded mark.
// Anchor each line between the limestone bed joints, without a backing sign.
export function mountMuseumName(T,root,materials,textures,daylight,x,z){
  const mask=document.createElement("canvas");
  mask.width=160;mask.height=640;
  const ctx=mask.getContext("2d",{willReadFrequently:true});
  ctx.fillStyle="white";
  for(let i=0;i<3;i++){
    const l=44+i*27,h=77-i*10,b=112;
    ctx.beginPath();ctx.moveTo(l,b);ctx.lineTo(l,b-h);
    ctx.lineTo(l+17,b-h+8);ctx.lineTo(l+17,b);ctx.fill();
  }
  ctx.font='600 116px "Songti TC","Noto Serif TC","PingFang TC",serif';
  [..."美術館"].forEach((glyph,i)=>{
    const m=ctx.measureText(glyph);
    const u=80+(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)*.5;
    const v=240+160*i+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
    ctx.fillText(glyph,u,v);
  });
  const image=new T.CanvasTexture(mask);
  image.anisotropy=4;
  textures.push(image);
  const face=new T.MeshStandardMaterial({color:0xa4845b,metalness:.59,roughness:.34,
    bumpMap:image,bumpScale:.0013});
  const edge=new T.MeshStandardMaterial({color:0x49321e,metalness:.41,roughness:.44,side:T.DoubleSide});
  const type=new T.Mesh(cutLetters(T,mask,.36,1.44,.015),[face,edge]);
  type.name="museum-entry-bronze";type.position.set(x,2.16,z+.002);
  type.receiveShadow=true;root.add(type);
  // Preserve contact in the shade. The second, directional lobe shortens
  // near head-on light and reverses when the ground washer takes over.
  const shade=new T.ShaderMaterial({
    uniforms:{silhouette:{value:image},ray:daylight.uniforms.gardenRay,
      sun:daylight.uniforms.gardenSunPower,night:daylight.uniforms.gardenNight},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`uniform sampler2D silhouette;
      uniform vec3 ray;
      uniform float sun,night;
      varying vec2 st;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        vec2 lamp=ray.xy/max(.38,ray.z);
        vec2 d=mix(lamp,vec2(-.51,-2.15),night)*.016/vec2(.36,1.44);
        float contact=texture2D(silhouette,st,1.68).a;
        float projected=texture2D(silhouette,st+d,1.24).a*.64+texture2D(silhouette,st+.47*d,1.12).a*.36;
        float key=min(sun,1.)*smoothstep(.06,.47,ray.z);
        gl_FragColor=vec4(.043,.021,.012,.52*contact+projected*(.06+.37*key+.27*night));
      }`
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(.36,1.44),shade);
  shadow.name="entry-letter-shadow";shadow.position.set(x,2.16,z+.001);root.add(shadow);
  materials.push(face,edge,shade);
}
