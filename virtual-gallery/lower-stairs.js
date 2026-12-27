// All levels are relative to the finished lobby floor. The corridor runs
// north/south, the three flights descend towards the west under the garden.
export const lowerStairs=Object.freeze({
  front:-12.1,back:-14.9,z:-13.5,right:.9,start:-.7,end:-14.6,left:-16.5,
  floor:-6.48,head:2.98,count:12,tread:.30,landing:1.55,flights:3
});
const {front,back,z,right,start,end,left,floor,head,count,tread,landing,flights}=lowerStairs;
const run=count*tread,stride=run+landing,rise=-floor/flights,step=rise/count;
const width=front-back;
export function lowerFloor(x){
  let drops=0;
  for(let f=0;f<flights;f++)drops+=Math.min(1,Math.max(0,(start-f*stride-x)/run));
  return -drops*rise;
}

// The light and shadow on each step and its facing wall are evaluated from
// the positions of the recessed strip and step fittings, not the exterior sun.
function wash(mat,role){
  mat.customProgramCacheKey=()=>"west-stair-"+role;
  mat.onBeforeCompile=s=>{
    s.vertexShader="varying vec3 lowerP;\n"+s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nlowerP=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader="varying vec3 lowerP;\n"+s.fragmentShader.replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      vec3 p=lowerP;
      vec3 axis=inverseTransformDirection(normal,viewMatrix);
      float travel=${start}-p.x;
      float flight=clamp(floor((travel+${landing/2})/${stride}),0.,${flights-1}.);
      float u=travel-flight*${stride};
      float drop=clamp(u/${run},0.,1.);
      float h=p.y+${rise}*(flight+drop);
      float edge=.5*${width}-abs(p.z-(${z}));
      float lightNo=clamp(floor(u/${3*tread}),0.,${count/3-1}.);
      float dx=u-(3.*lightNo+1.5)*${tread};
      float dy=.235-${rise}*flight-(3.*lightNo+2.)*${step}-p.y;
      float cone=max(0.,abs(dx)-.072)/(.03+.81*max(0.,dy)+edge*.54);
      float pool=exp(-1.72*cone*cone-1.81*abs(dy)-2.68*abs(edge))*smoothstep(-.025,.084,dy);
      float nose=fract(u/${tread});
      float rake=exp(-1.40*abs(h-${head})-1.7*abs(edge-.16));
      float cove=exp(-4.5*abs(h-${head})-12.*abs(edge-.16));
      float window=exp(-1.3*abs(p.x-${right}));
      float light=.51+.20*smoothstep(.35,2.8,h)+.52*window+.27*exp(-abs(p.x-(${left})));
      light+=rake*1.61+cove*2.42+3.85*pool;
      float ao=.50+.5*smoothstep(.01,.46,max(0.,edge)+abs(axis.z));
      ${role==="ashlar"?`
        float height=p.y+${rise}*flight+ceil(drop*${count}.-.0001)*${step};
        ao*=.43+.57*smoothstep(.004,.16,height);
        ao*=.52+.48*smoothstep(.01,.32,${head}-h);
        float post=abs(u-clamp(floor(u/${run/2}+.5),0.,2.)*${run/2});
        float rail=.52*exp(-13.*abs(h-.819));
        float fixing=.62*exp(-24.*length(vec2(post,h-.806)));
        ao*=1.-max(rail,fixing);
        vec2 panel=abs(fract(vec2(p.x/1.29+(floor(p.y/.645)*.5),p.y/.645))-.5);
        float seam=max(panel.x,panel.y);
        ao*=1.-.44*smoothstep(.496-fwidth(seam),.50,seam);
      `:role==="steps"?`
        if(axis.y>.7){
          if(drop>0. && drop<1.){
            ao*=.48+.52*smoothstep(.0,.29,nose);
            light+=.29*exp(-16.*(1.-nose));
          }else{
            vec2 panel=abs(fract(vec2(p.x/.78,(p.z-(${z}))/.70))-.5);
            float seam=max(panel.x,panel.y);
            ao*=1.-.42*smoothstep(.496-fwidth(seam),.50,seam);
          }
          light+=.23;
        }else{
          ao*=.54+.46*smoothstep(.008,.129,abs(h));
        }
      `:role==="ceiling"?`
        float slats=abs(fract((p.z-(${z}))/.155)-.5);
        ao*=1.-.82*smoothstep(.472-fwidth(slats),.5,slats);
        light*=.57;
      `:`
        vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float sheen=.023+1.16*exp(-26.*abs(ray.y-.66))+.45*exp(-18.*abs(ray.y+.84));
        light*=.32+.50*max(.0,axis.y);
        reflectedLight.indirectSpecular+=vec3(1.,.79,.55)*sheen*.42;
      `}
      vec3 warmth=mix(vec3(1.,.827,.631),vec3(1.,.934,.833),window);
      reflectedLight.directDiffuse*=.047*ao;
      reflectedLight.indirectDiffuse*=.16*ao;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmth*light*ao;
      reflectedLight.directSpecular*=.14;
      float glance=1.-abs(dot(axis,normalize(cameraPosition-p)));
      reflectedLight.indirectSpecular+=warmth*light*ao*(.003+.034*glance*glance);
    `);
  };
}

export function buildLowerStairs(T,root,{box,standard,material,textures,vein,surface,stoneMap,stoneNormal,
  walnut,walnutNormal,jambFinish,lightLens}){
  const ashlar=standard({map:vein,normalMap:surface,normalScale:new T.Vector2(.55,.55),color:0xaaa294,roughness:.76});
  const steps=standard({map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.21,.21),color:0xa29a8b,roughness:.81});
  const timber=standard({map:walnut,normalMap:walnutNormal,normalScale:new T.Vector2(.12,.12),color:0xe4d4bb,roughness:.6});
  const rail=standard({color:0x73634d,metalness:.27,roughness:.55});
  wash(ashlar,"ashlar");wash(steps,"steps");wash(timber,"ceiling");wash(rail,"bronze");

  // Mill the string walls and the soffit to the same section. A vertical
  // shear keeps the cut ends flush across both ends of every landing.
  const path=[right-.08,start];
  for(let f=0;f<flights;f++){
    const foot=start-f*stride-run;
    path.push(foot,f===flights-1?left:foot-landing);
  }
  const strips=new Map();
  function board(mat,a,b,y,h,v,d){
    let data=strips.get(mat);
    if(!data){data={p:[],n:[],t:[],i:[]};strips.set(mat,data);}
    const geo=new T.BoxGeometry(a-b,h,d);
    const {position,normal}=geo.attributes,index=data.p.length/3,slope=(lowerFloor(a)-lowerFloor(b))/(a-b);
    for(let i=0;i<position.count;i++){
      const x=(a+b)/2+position.getX(i),level=position.getY(i)+y+lowerFloor(b)+slope*(x-b);
      const w=v+position.getZ(i),nx=normal.getX(i)-normal.getY(i)*slope,ny=normal.getY(i),nz=normal.getZ(i);
      const r=Math.hypot(nx,ny,nz);
      data.p.push(x,level,w);data.n.push(nx/r,ny/r,nz/r);
      if(mat===timber)data.t.push(w*1.11,x*.37);
      else data.t.push(x*.54,level*.63);
    }
    for(const i of geo.index.array)data.i.push(index+i);
    geo.dispose();
  }
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    board(timber,a,b,head+.067,.134,z,width+.03);
    for(const side of [-1,1]){
      const v=z+side*width/2;
      board(ashlar,a,b,(head-.27)/2,head+.27,v+side*.08,.16);
      board(jambFinish,a,b,head-.017,.034,v-side*.144,.076);
      board(lightLens,a,b,head-.036,.005,v-side*.144,.031);
    }
  }
  for(const [mat,data] of strips){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(data.p,3));
    geo.setAttribute("normal",new T.Float32BufferAttribute(data.n,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(data.t,2));
    geo.setIndex(data.i);
    const panel=new T.Mesh(geo,mat);
    panel.name="lower-stair-lining";
    root.add(panel);
  }
  for(const v of [front+.021,back-.021]){
    box(jambFinish,.21,head-.041,.062,right-.079,head/2-.019,v);
    box(rail,.017,head,.035,right+.034,head/2,v);
  }
  box(jambFinish,.21,.038,width,right-.079,head-.019,z);

  // Exposed nosing and recessed riser with a continuous, slip-resistant
  // bronze inlay. Keep each surface in the floor picking set.
  function treadSlab(a,b,y,nose){
    box(steps,a-b,.04,width,(a+b)/2,y-.02,z,"lower-tread");
    if(nose){
      box(rail,.028,.004,width-.08,b+.046,y+.0015,z,"lower-edge");
      box(rail,.006,.004,width-.08,b+.071,y+.0015,z,"lower-edge");
    }
  }
  treadSlab(right-.08,start,0,true);
  for(let f=0;f<flights;f++){
    const a=start-f*stride;
    for(let j=0;j<count;j++){
      const x=a-j*tread,y=-(f*count+j+1)*step;
      const last=j===count-1,final=last && f===flights-1;
      const far=final?left:x-tread-(last?landing:0);
      treadSlab(x+.031,far,y,!final);
      box(steps,.049,step-.04,width,x+.051,y+(step-.04)/2,z,"lower-riser");
      if(j%3===1)for(const side of [-1,1]){
        const v=z+side*width/2,u=x-tread/2;
        box(jambFinish,.207,.079,.016,u,y+.246,v-side*.006);
        box(rail,.207,.008,.02,u,y+.278,v-side*.006);
        box(lightLens,.142,.011,.017,u,y+.237,v-side*.007);
      }
    }
  }
  for(const side of [-1,1]){
    const v=z+side*(width/2-.098);
    const points=[start+.31,...path.slice(1,-1),end-.31].map(x=>new T.Vector3(x,lowerFloor(x)+.93,v));
    points.unshift(new T.Vector3(start+.31,.93,v+side*.10));
    points.push(new T.Vector3(end-.31,floor+.93,v+side*.10));
    const line=new T.CurvePath();
    for(let i=1;i<points.length;i++)line.add(new T.LineCurve3(points[i-1],points[i]));
    const tube=new T.Mesh(new T.TubeGeometry(line,280,.024,16,false),rail);
    tube.name="lower-handrail";root.add(tube);
    for(let f=0;f<flights;f++)for(const t of [0,.5,1]){
      const x=start-f*stride-t*run,y=lowerFloor(x)+.81;
      box(rail,.018,.117,.017,x,y+.058,v);
      box(rail,.018,.014,.105,x,y,v+side*.048);
      box(rail,.072,.078,.014,x,y,v+side*.091);
    }
  }

  const family=getComputedStyle(document.documentElement).getPropertyValue("--gallery-font-family").trim()||"sans-serif";
  function face(x,y,v,yaw,label,direction,action,name=action,scale=1){
    const canvas=document.createElement("canvas");
    canvas.width=768;canvas.height=240;
    const g=canvas.getContext("2d"),fill=g.createLinearGradient(0,0,0,240);
    fill.addColorStop(0,"#2c302b");fill.addColorStop(1,"#181d1c");
    g.fillStyle=fill;g.fillRect(0,0,768,240);
    g.fillStyle="#e7ce9b";g.fillRect(0,5,768,3);g.fillRect(0,231,768,3);
    const arrow=direction==="left"?89:682;
    g.save();g.translate(arrow,120);g.rotate(({left:Math.PI,right:0,up:-Math.PI/2})[direction]);
    g.strokeStyle="#f2d9a4";g.lineWidth=12;g.lineCap="round";g.lineJoin="round";
    g.beginPath();g.moveTo(-43,0);g.lineTo(43,0);g.lineTo(5,38);g.moveTo(43,0);g.lineTo(5,-38);g.stroke();g.restore();
    g.textAlign="center";g.textBaseline="middle";
    g.fillStyle="#fff3db";g.font="600 121px "+family;
    g.fillText(label,direction==="left"?455:320,125,552);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;textures.push(map);
    const sign=new T.Mesh(new T.PlaneGeometry(1.247*scale,.39*scale),material(T.MeshBasicMaterial,{map,toneMapped:false}));
    sign.position.set(x,y,v);sign.rotation.y=yaw;
    sign.name=name;sign.userData.signAction=action;root.add(sign);
  }
  // A branching sign is visible through the glass before the choice of
  // floor. Its return face points back to the door from the upper gallery.
  const y=2.56,x=2.94,v=front-.12;
  box(jambFinish,2.54,.414,.063,x,y,v);
  for(const side of [-1,1])box(rail,.021,.24,.021,x+side*.91,2.87,v);
  face(x-.626,y,v+.033,0,"展廊 B1","left","lower-down");
  face(x+.626,y,v+.033,0,"二樓","up","stairs-up","lower-upper");
  face(x-.626,y,v-.033,Math.PI,"展廊 B1","right","lower-down","lower-return");
  face(x+.626,y,v-.033,Math.PI,"大廳","up","corridor","lower-foyer");
  // A flush reassurance sign on the lower landing leaves the concourse
  // lintel and the upward sightline entirely clear.
  const u=end+run+landing/2,h=floor+rise+1.56;
  box(rail,.634,.207,.02,u,h,back+.009);
  face(u,h,back+.021,0,"大廳 1F","right","lower-up","lower-up",.5);
}
