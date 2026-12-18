// End of the reading bench, just west of the directory pier. The cabinet and
// the walking plan share one footprint, including the overhang of the top.
export const stereoFootprint=Object.freeze({x:-1.515,z:-3.226,yaw:0,width:.96,depth:.50,radius:.035});

// A single 19.6 cm grille stamp is shared by both drivers. The charcoal
// cone is visible only through the staggered perforations in the mesh.
function grilleMap(T){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=384;
  const g=canvas.getContext("2d"),face=g.createRadialGradient(177,152,0,192,192,192);
  for(const [r,c] of [[0,"#625b51"],[.71,"#524c44"],[.91,"#38342f"],[1,"#181715"]])face.addColorStop(r,c);
  g.fillStyle=face;g.fillRect(0,0,384,384);
  const cone=g.createRadialGradient(192,192,0,192,192,192);
  for(const [r,c] of [[0,"#5c564d"],[.27,"#141411"],[.33,"#080807"],[.68,"#292723"],[.78,"#0c0c0b"],[.85,"#272521"],[.93,"#090909"]])cone.addColorStop(r,c);
  g.beginPath();
  for(let j=0;j<65;j++)for(let x=(j%2)*3.5;x<388;x+=7){
    g.moveTo(x+2.65,j*6);
    g.arc(x,j*6,2.65,0,Math.PI*2);
  }
  g.fillStyle=cone;g.fill();
  g.strokeStyle="rgba(213,194,165,.24)";g.lineWidth=.65;g.stroke();
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function buildStereo(T,{group,add,block,slab,finish,floorContact,batchJoinery,stone,walnutMap,brass,deep}){
  const base=group("lobby-stereo",stereoFootprint);
  const timber=finish({map:walnutMap,color:0xb48762,roughness:.42,emissive:0x765340,emissiveMap:walnutMap,emissiveIntensity:.6});
  const trim=finish({color:0xe3c591,emissive:0x4d391f,metalness:.42,roughness:.33});
  const charcoal=finish({color:0x282928,roughness:.53,metalness:.2});
  const glow=finish({color:0xffe6bc,emissive:0xffcd85,emissiveIntensity:.83,roughness:.36});
  floorContact(base,.80,.38,.46);
  // Recessed kick, limestone column and shielded strip beneath the stone cap.
  slab(base,deep,0,.006,0,.79,.054,.38,.028);
  slab(base,brass,0,.06,0,.809,.008,.39,.03,.001);
  const column=finish({map:stone.map,normalMap:stone.normalMap,normalScale:stone.normalScale,color:0xb0a392,roughness:.72});
  column.onBeforeCompile=shader=>{
    shader.vertexShader="varying float height;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nheight=position.y;");
    shader.fragmentShader="varying float height;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      float wash=exp(-max(0.,.82-height)*10.);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.72,.43)*(.15+wash*2.1);
    `);
  };
  slab(base,column,0,.068,0,.82,.752,.398,.031);
  slab(base,glow,0,.820,0,.816,.009,.389,.028,.002);
  slab(base,deep,0,.829,0,.83,.009,.406,.03,.002);
  slab(base,stone,0,.838,0,.95,.057,.49,.035,.005);
  for(const x of [-.335,.335])slab(base,charcoal,x,.895,0,.062,.022,.254,.016,.003);

  // All cabinet dimensions are in metres. Layers are extruded toward +Z.
  const mid=1.069;
  function panel(m,w,h,depth,z,r,bevel=.002,y=mid){
    const part=slab(base,m,0,0,0,w,depth,h,r,bevel);
    part.position.set(0,y,z+bevel);part.rotation.x=Math.PI/2;
  }
  function disc(m,x,y,r,z,d){
    const part=add(base,new T.CylinderGeometry(r,r,d,r>.06?48:28),m,x,y,z+d/2);
    part.rotation.x=Math.PI/2;
  }
  panel(timber,.872,.29,.33,-.165,.041,.007);
  panel(charcoal,.84,.263,.006,.165,.036);
  panel(trim,.828,.252,.006,.171,.032);
  panel(charcoal,.812,.236,.004,.177,.028,.001);
  const grille=grilleMap(T);
  const speakers=finish({map:grille,roughness:.70,emissiveMap:grille,emissive:0xf2e0c6,emissiveIntensity:.88});
  speakers.addEventListener("dispose",()=>grille.dispose());
  for(const x of [-.278,.278]){
    disc(trim,x,mid,.110,.181,.006);
    disc(charcoal,x,mid,.104,.187,.004);
    disc(speakers,x,mid,.098,.191,.003);
  }
  for(let i=-19;i<=19;i++){
    block(base,charcoal,i*.017,mid+.1523,-.073,.005,.0007,.066);
  }
  // Reuse a single texture for the glass display and the five inset keycaps.
  const commands=["softer","previous","play","next","louder"];
  const keyY=mid-.070,pitch=.062;
  const canvas=document.createElement("canvas");
  canvas.width=768;canvas.height=448;
  const ctx=canvas.getContext("2d");
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const glass=finish({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.90,roughness:.25});
  glass.addEventListener("dispose",()=>map.dispose());
  function decals(g,x,y,z,left,top,width,height){
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(left+width*uv.getX(i))/canvas.width,1-(top+height*(1-uv.getY(i)))/canvas.height);
    add(base,g,glass,x,y,z);
  }
  panel(brass,.315,.121,.005,.181,.008,.001,mid+.036);
  decals(new T.PlaneGeometry(.306,.112),0,mid+.036,.1865,0,0,768,280);
  for(let i=0;i<commands.length;i++){
    const x=(i-2)*pitch, radius=i===2?.026:.022;
    disc(trim,x,keyY,radius+.003,.181,.008);
    disc(charcoal,x,keyY,radius,.189,.003);
    decals(new T.CircleGeometry(radius-.001,32),x,keyY,.1924,i*150,290,150,150);
  }
  batchJoinery(base);

  let state={playing:false,index:0,volume:.5,title:""},hover=null;
  function draw(){
    const {playing,title,index,volume}=state;
    const ink=playing?"#b4efd6":"#ffdf9f";
    ctx.fillStyle="#101716";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle=ink;ctx.textAlign="left";ctx.textBaseline="middle";
    ctx.font="bold 56px system-ui";
    ctx.fillText(playing?"播放中":"音樂",30,62);
    ctx.font="500 41px system-ui";
    ctx.textAlign="right";ctx.fillText(String(index+1).padStart(2,"0")+"   /   "+Math.round(volume*100)+"%",736,64);
    ctx.fillStyle="#ffffff";ctx.textAlign="left";ctx.font="500 48px system-ui";
    const chars=Array.from(title||"選擇曲目").slice(0,48);
    let line=chars.join("");
    while(chars.length && ctx.measureText(line).width>704){chars.pop();line=chars.join("")+"…";}
    ctx.fillText(line,30,162);
    for(let i=0;i<36;i++){
      ctx.fillStyle=i<Math.round(volume*36)?ink:"#444d4a";
      ctx.fillRect(31+i*19.7,230,14,11);
    }
    for(const [i,key] of commands.entries()){
      const lit=hover===key || key==="play";
      ctx.save();ctx.translate(75+i*150,365);
      ctx.fillStyle=lit?ink:"#262925";ctx.fillRect(-75,-75,150,150);
      ctx.fillStyle=ctx.strokeStyle=lit?"#12251f":"#f5e2bf";
      if(i===0 || i===4){
        ctx.fillRect(-33,-6,66,12);
        if(i===4)ctx.fillRect(-6,-33,12,66);
      }else if(i===2 && playing){
        ctx.fillRect(-28,-31,19,62);ctx.fillRect(9,-31,19,62);
      }else{
        if(i===1)ctx.scale(-1,1);
        if(i!==2){ctx.fillRect(25,-29,11,58);ctx.translate(-10,0);}
        ctx.beginPath();ctx.moveTo(-20,-34);ctx.lineTo(34,0);ctx.lineTo(-20,34);ctx.closePath();ctx.fill();
      }
      ctx.restore();
    }
    map.needsUpdate=true;
  }
  draw();
  // Aim slightly below the display so both the wood top and the shelf stay
  // visible. Frame the cabinet in its own coordinates, including its depth.
  const tilt=.366,range=1.30,aim=mid-.03;
  const eye=new T.Vector3(0,aim+range*Math.sin(tilt),.19+range*Math.cos(tilt));
  base.localToWorld(eye);
  const orientation=base.getWorldQuaternion(new T.Quaternion());
  const sensor=finish({visible:false});
  const body=add(base,new T.BoxGeometry(.89,.35,.40),sensor,0,mid-.016,0);
  const ledge=add(base,new T.BoxGeometry(.96,.077,.50),sensor,0,.868,0);
  // The plinth and the patch just in front share the cabinet's local axes.
  // No floor graphic, and no extra target outside the listening position.
  const stand=add(base,new T.BoxGeometry(.83,.84,.41),sensor,0,.42,0);
  const floor=add(base,new T.PlaneGeometry(1.50,1.56),sensor,0,.004,1.03);
  floor.rotation.x=-Math.PI/2;
  const local=new T.Vector3(),centre=new T.Vector3(0,keyY,.194);
  base.localToWorld(centre);
  return {
    hits:[body,ledge,stand,floor],
    view:{position:eye,quaternion:new T.Quaternion(),resize(aspect,height){
      const fill=T.MathUtils.lerp(.97,.855,T.MathUtils.smoothstep(aspect,.75,1.45));
      const rise=mid+.153-aim,depth=.36;
      const horizontal=.445/(range-rise*Math.sin(tilt));
      const vertical=(rise*Math.cos(tilt)+depth*Math.sin(tilt))/(range+depth*Math.cos(tilt)-rise*Math.sin(tilt));
      const half=Math.max(horizontal/(fill*aspect),vertical/.85);
      this.fov=T.MathUtils.radToDeg(2*Math.atan(half));
      // Reserve headroom for the toolbar on a landscape phone.
      const limit=Math.max(.62,1-2*72/height);
      const lift=Math.max(0,Math.atan(vertical)-Math.atan(half*limit));
      this.quaternion.setFromEuler(new T.Euler(lift-tilt,0,0)).premultiply(orientation);
    }},
    pick(hit,position,focalPixels,focused){
      const distance=centre.distanceTo(position);
      const bodyTap=focused?null:"focus";
      if(hit.object!==body || hit.face.normal.z<.9)return bodyTap;
      if(!focused && (distance>1.55 || pitch*focalPixels/distance<24))return "focus";
      base.worldToLocal(local.copy(hit.point));
      const i=Math.round(local.x/pitch)+2;
      if(commands[i] && local.y>=keyY-.064 && local.y<keyY+.044)return commands[i];
      if(Math.abs(local.x)<.16 && Math.abs(local.y-mid-.036)<.062)return "open";
      return bodyTap;
    },
    update(next){
      if(state.index===next.index && state.playing===next.playing && state.title===next.title &&
          Math.round(100*state.volume)===Math.round(100*next.volume))return;
      state={...next};
      draw();
    },
    highlight(action){
      if(hover===action)return;
      hover=action;
      trim.emissive.setHex(action?0xb48c4b:0x4d391f);
      draw();
    }
  };
}
