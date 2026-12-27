import {arcadeArt} from "./arcade-art.js?v=pass190";
import {passageHeight,passageWidth,passageLength} from "./gallery-passage.js?v=walk120";
import {arcadeIrradiance,arcadeLightingGLSL} from "./arcade-light.js?v=owl127";
// The B1 spine grows with the public catalogue. Door centres, aisle and
// stair opening are the very same plan the visitor walks on.
export function buildArcade(T,root,plan,invalidate,omitDoor=null,sharedTexture){
  const {left,right,front,back,y,doors}=plan;
  const w=right-left,len=front-back,cx=(left+right)/2,cz=(front+back)/2,head=3.48;
  const group=new T.Group(),hits=[],resources=new Set();
  group.name="exhibition-arcade";
  group.position.y=y;
  root.add(group);
  let disposed=false;
  function own(item){resources.add(item);return item;}
  function mesh(shape,mat,name,x=0,h=0,z=0){
    const m=new T.Mesh(own(shape),own(mat));
    m.name=name;m.position.set(x,h,z);group.add(m);return m;
  }
  const loader=new T.TextureLoader();
  function map(file,colour=true){
    // A standalone gallery owns these maps. In the lobby they must survive
    // replacement of the arcade when a new exhibition list arrives.
    if(sharedTexture)return sharedTexture(file+".webp",colour);
    const texture=own(loader.load(new URL("./materials/"+file+".webp",import.meta.url).href,()=>{
      if(!disposed)invalidate?.();
    }));
    if(colour)texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.anisotropy=4;
    return texture;
  }
  // The same slab can be used by the lobby's planar reflection pass.
  const slab=new T.MeshStandardMaterial({map:map("reception-granite-color"),
    normalMap:map("reception-granite-normal",false),normalScale:new T.Vector2(.16,.16),roughness:.34});
  const bounds={value:new T.Vector4(cx,w/2,front,back)};
  const fixtures=[];
  const light={arcadeBounces:{value:null}};
  slab.customProgramCacheKey=()=>"arcade-stone";
  slab.onBeforeCompile=shader=>{
    shader.uniforms.hall=bounds;
    Object.assign(shader.uniforms,light);
    shader.fragmentShader="uniform vec4 hall;\n"+arcadeLightingGLSL+shader.fragmentShader
      .replace("#include <map_fragment>",`
        vec2 p=vec2(vMapUv.x-0.5,vMapUv.y)*vec2(2.*hall.y,hall.z-hall.w);
        vec2 grid=p/vec2(.9,1.35);
        vec2 edge=(.5-abs(fract(grid)-.5))*vec2(.9,1.35);
        float seam=min(edge.x,edge.y),aa=max(.0004,.55*fwidth(seam));
        float saw=(1.-smoothstep(.0005-aa,.0017+aa,seam))*min(1.,.002/aa);
        float polish=fract(dot(floor(grid),vec2(.413,.717)));
        float room=hall.y-abs(p.x);
        if(p.x>0. && abs(hall.z-p.y+13.50)<1.4)room+=1.4-abs(hall.z-p.y+13.50);
        float side=min(room,min(p.y,hall.z-hall.w-p.y));
        float occlusion=(.36+.64*smoothstep(.0,.14,side))*(.63+.37*smoothstep(.0,.94,side));
        // Sample one consistent strip from the same six-cut granite as the foyer.
        vec2 section=floor(grid);
        vec2 cut=vec2(.016+.65*polish,(.5+mod(dot(section,vec2(5.,7.)),6.))/6.-.074)
          +fract(grid)*vec2(.29,.148);
        vec2 dx=dFdx(grid)*vec2(.29,.148),dy=dFdy(grid)*vec2(.29,.148);
        vec3 granite=textureGrad(map,cut,dx,dy).rgb*vec3(.84,.79,.71)+vec3(.198,.181,.154);
        float beam=length(vec2(room-.85,mod(p.y+.675,1.35)-.675));
        diffuseColor.rgb=(granite+.003)*(.88+.21*polish)*(1.-.45*saw);
        vec3 receiver=vec3(hall.x+p.x,.0,hall.z-p.y);
        vec4 indirect=indirectAt(2.,.5+p.x/(2.*hall.y),receiver.z);
        // Recessed bases stop at the jamb. The baked approach light also
        // lifts the false skirting shadow across the open floor.
        occlusion=mix(occlusion,1.,smoothstep(.12,.24,indirect.r)*(1.-smoothstep(.0,.5,room)));
        occlusion*=indirect.a;
        diffuseColor.rgb*=vec3(.52,.55,.59)+indirect.rgb*1.36+vec3(.57,.47,.37)/(1.+1.9*beam*beam);

      `)
      .replace("#include <normal_fragment_maps>",`
        vec2 slope=textureGrad(normalMap,cut,dx,dy).rg*2.-1.;
        normal=normalize(tbn*vec3(slope*normalScale,1.));
        roughnessFactor+=saw*.17+.08*polish;
      `)
      .replace("#include <opaque_fragment>","outgoingLight=diffuseColor.rgb;\n#include <opaque_fragment>")
      .replace("#include <tonemapping_fragment>","gl_FragColor.rgb*=occlusion;\n#include <tonemapping_fragment>");
  };
  const floor=mesh(new T.PlaneGeometry(w,len),slab,"arcade-floor",cx,0,cz);
  floor.rotation.x=-Math.PI/2;

  // Furniture-free passage. The lighting model is in plan metres, with
  // recessed lamps at the same pitch as the geometry. No lights or shadow
  // maps are allocated for individual halls.
  const finish=new T.ShaderMaterial({
    uniforms:{...light,hall:bounds,stone:{value:map("vein-cut-color")},relief:{value:map("vein-cut-surface",false)},
      wood:{value:map("boards-color")}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 surface,trim;
      varying vec3 point,face; varying vec2 layer,panel;
      void main(){
        point=position;face=normal;layer=surface;panel=trim;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      varying vec3 point,face; varying vec2 layer,panel;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform mat4 modelMatrix;
      uniform vec4 hall;
      uniform sampler2D stone,relief,wood;
      ${arcadeLightingGLSL}
      void main(){
        #include <logdepthbuf_fragment>
        vec3 p=point;
        vec3 n=normalize(face);
        vec3 eye=normalize((cameraPosition-(modelMatrix*vec4(point,1.)).xyz)*mat3(modelMatrix));
        float z=p.z;
        float x=p.x-hall.x, a=hall.y-abs(x);
        bool high=p.y>3.25&&abs(n.y)>.5;
        vec4 indirect=high?indirectAt(3.,.5+x/(2.*hall.y),z)
                          :indirectAt(x<.0?.0:1.,p.y/3.48,z);
        if(a<.0&&p.y<2.55&&abs(n.x)>.5)indirect.a=1.;
        float t=hall.z-z, b=min(t,z-hall.w);
        float wall=abs(n.x)>.5?p.z:p.x;
        float skin=layer.x;
        float edge=max(a,b);
        float foot=smoothstep(.01,.48,p.y);
        float drop=3.44-p.y;
        float ao=indirect.a*(.32+.68*foot)*(.48+.52*smoothstep(.03,.43,edge));
        float lamp=abs(mod(t+.675,1.35)-.675);
        float u=abs(n.z)>.5?abs(mod(x+.675,1.35)-.675):lamp;
        // Soft overlapping pools and the upper cove's grazing wash.
        float s=.16+drop*.40;
        float d=u/max(.14,s),v=(drop-1.12)*.88;
        float beam=smoothstep(.14,.92,drop)*exp(-d*d-v*v);
        float light=.055+.055*foot+1.02*beam+.09*exp(-8.*abs(a-1.68));
        vec3 energy=vec3(.068,.081,.094)+indirect.rgb*1.18+vec3(.82,.685,.59)*light;
        vec3 base;
        if(skin<.5){
          vec2 uv=vec2(wall,p.y);
          vec2 grid=uv/vec2(1.35,1.12);grid.y-=.09;
          vec2 key=fract(mat2(.53,.735,.391,.436)*floor(grid)+.38);
          vec2 cut=uv*vec2(.48,.85),dx=dFdx(cut),dy=dFdy(cut);
          vec3 pigment=textureGrad(stone,cut+key,dx,dy).rgb;
          vec2 veins=textureGrad(relief,cut+key,dx,dy).rg;
          vec2 line=(.5-abs(fract(grid)-.5))*vec2(1.35,1.12);
          float join=min(line.x,line.y),aa=max(.00052,.6*fwidth(join));
          float shadow=(1.-smoothstep(.0008-aa,.002+aa,join))*min(1.,.002/aa);
          // A honed dado and an uninterrupted lime finish above the ash cap.
          bool dado=p.y<.72;
          base=dado ? (vec3(.18,.175,.16)+.41*pigment)*(.95+.08*key.x)*(1.-.47*shadow)
            : vec3(.483,.461,.425)+.095*pigment;
          ao*=1.-.32*exp(-27.*abs(p.y-.72));
          if(veins.y>.02)base*=.91+.18*veins.y;
          ao*=.65+.35*smoothstep(.0,.54,drop);
          // The edges of the stone abut a 12 cm casing. The projecting
          // blade also cuts a soft shadow below its mounting bracket.
          if(abs(n.x)>.5){
            float jamb=max(0.,min(panel.x,panel.y)-.12);
            ao*=.85+.15*smoothstep(.0,.19,jamb);
            vec2 bladeShade=vec2(max(.0,abs(panel.y-.19)-.056),max(.0,abs(p.y-2.36)-.18));
            ao*=1.-.27*exp(-8.*length(bladeShade));
          }
          if(b<.01||abs(n.x)>.5){
            vec2 q=b<.01?vec2(abs(x)-.818,abs(p.y-1.672)-.192):
              vec2(abs(t-4.604)-.58,abs(p.y-1.58)-.138);
            float plaque=length(max(q,vec2(.0)));
            if((b<.01&&t<1.)||(${doors.length>1?"true":"false"}&&x<0.&&b>.01))
              ao*=1.-.52*exp(-21.*plaque);
          }
          energy+=vec3(.99,.75,.47)*exp(-7.2*abs(drop));
          energy+=vec3(.28,.171,.083)*exp(-10.*abs(p.y-.122));
        }else if(skin<1.5){
          vec2 uv=abs(n.y)>.5?p.xz:vec2(wall,p.y);
          // Timber is cut lengthways on caps and rails, upright at the jambs.
          if(abs(n.y)>.5 ? skin>1.3 : skin>1.1)uv=uv.yx;
          float board=floor(uv.x/.215);
          float shift=fract(board*.38196);
          vec2 cut=uv*vec2(.94,.29);
          vec3 grain=textureGrad(wood,cut+vec2(shift*.78,shift),dFdx(cut),dFdy(cut)).rgb;
          base=(vec3(.177,.123,.073)+.70*grain)*(.89+.18*shift);
          energy+=vec3(.21,.19,.164);
          energy+=vec3(.46,.328,.176)*exp(-6.*abs(p.y-2.49));
          if(a<0.&&abs(n.x)>.5){
            float frame=min(min(panel.x,panel.y),2.504-p.y);
            ao*=.49+.51*smoothstep(.0,.078,frame);
            energy+=vec3(.15,.08,.035)*exp(-7.*abs(2.4-p.y));
          }
          if(p.y>3.28){
            energy=vec3(.72,.625,.512)+indirect.rgb*.78;
            ao=abs(n.y)>.5?.94:.62;
          }
          if(abs(n.z)>.5&&a>.08)ao*=.69;
        }else if(skin<2.5){
          vec3 ray=reflect(-eye,n);
          float sheen=.14+.7*smoothstep(-.18,.92,ray.y)+.42*pow(1.-abs(dot(n,eye)),3.);
          sheen+=1.2*exp(-15.*abs(ray.y-.43))+.57*exp(-43.*abs(ray.z+.12));
          base=vec3(.46,.297,.168)*sheen;
        }else if(skin<3.5){
          base=vec3(.024,.021,.017);
        }else if(skin<4.5){
          base=vec3(1.52,1.051,.645);energy=vec3(1.);ao=1.;
        }else if(skin>8.5){
          // Recessed paper diffusers. Crossrails cast a narrow penumbra on the paper.
          vec2 spacing=vec2(.32,.675);
          vec2 dist=abs(fract(vec2(x,t)/spacing+.5)-.5)*spacing;
          float shade=.76+.24*smoothstep(.0,.078,min(dist.x,dist.y));
          base=vec3(1.24,1.059,.787)*shade;
          energy=vec3(1.);ao=1.;
        }else if(skin>5.5){
          // Inside the opening, flanking linear lights wash the stone
          // returns. Local coordinates remain valid in the reverse view.
          float run=max(0.,-a);
          if(skin>7.5){
            vec2 grain=vec2(run*.38,p.z*1.8);
            float oak=texture2D(wood,grain).r;
            base=vec3(.218,.169,.119)*(.82+oak);
            float joint=abs(fract(p.z*3.8)-.5);
            base*=1.-.27*(1.-smoothstep(.001,.015+fwidth(joint),joint));
            energy=vec3(.72,.69,.65)+vec3(.44,.39,.30)*smoothstep(2.,10.,run);
            ao=1.;
          }else if(skin<6.5){
            vec2 uv=vec2(run,p.z)/1.2;
            vec2 joint=.5-abs(fract(uv)-.5);
            base=texture2D(stone,uv).rgb*.41+vec3(.051,.045,.042);
            base*=.79+.21*smoothstep(.0,.003,min(joint.x,joint.y));
            ao=1.;
            energy=vec3(.64,.56,.48)+vec3(.79,.66,.54)*exp(-.67*run);
          }else{
            vec2 uv=vec2(wall,p.y)*vec2(.53,.81);
            base=.81*vec3(.54,.49,.415)+.19*texture2D(stone,uv).rgb;
            float pool=abs(mod(wall+1.3,2.6)-1.3);
            float poolLight=exp(-pow(pool/(.27+.31*drop),2.)-1.05*(p.y-1.84)*(p.y-1.84));
            energy=vec3(.47,.46,.43)+vec3(1.,.86,.71)*(.83*poolLight+.71*exp(-5.*abs(p.y-2.45)));
            ao=.58+.42*foot;
          }
        }else{
          base=vec3(.49,.48,.425);
          float rim=min(a,1.67-a);
          ao=.5+.5*smoothstep(.0,.56,b);
          energy=vec3(.205,.208,.211)+indirect.rgb*1.32+vec3(.91,.697,.47)*exp(-5.7*abs(rim));
        }
        if(n.y<-.5&&skin<3.5)ao*=.68;
        gl_FragColor=vec4(base*energy*ao*layer.y,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });

  // Consolidate the stone, surrounds, acoustic baffles and fittings into
  // opaque batches. Keep text and hit volumes separate for picking.
  const positions=[],normal=[],surface=[],trim=[],indices=[];
  const unit=new T.BoxGeometry(1,1,1),v=unit.attributes.position;
  const stone=0,cypress=1,bronze=2,black=3,lamp=4,plaster=5;
  function flush(name){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geo.setAttribute("normal",new T.Float32BufferAttribute(normal,3));
    geo.setAttribute("surface",new T.Float32BufferAttribute(surface,2));
    geo.setAttribute("trim",new T.Float32BufferAttribute(trim,2));
    geo.setIndex(indices.slice());
    positions.length=normal.length=surface.length=trim.length=indices.length=0;
    return mesh(geo,finish,name);
  }
  function box(mat,x,h,z,sx,sy,sz,gain=1){
    const offset=positions.length/3;
    // Encode the timber's longest axis in the existing material channel.
    // Grain remains continuous across rails crossing a vertical stanchion.
    const skin=mat===cypress && sy<Math.max(sx,sz) ? (sx>sz ? 1.4 : 1.2) : mat;
    for(let i=0;i<v.count;i++){
      positions.push(x+sx*v.getX(i),h+sy*v.getY(i),z+sz*v.getZ(i));
      surface.push(skin,gain);
      trim.push(sz*(.5+v.getZ(i)),sz*(.5-v.getZ(i)));
    }
    normal.push(...unit.attributes.normal.array);
    for(const k of unit.index.array)indices.push(offset+k);
  }
  box(black,cx,head+.1,cz,w,.2,len);
  for(const side of [-1,1]){
    const edge=cx+side*w/2;
    const lengthwise=(mat,offset,h,width,height,gain)=>box(mat,edge-side*offset,h,cz,width,height,len,gain);
    lengthwise(plaster,.82,head-.04,1.53,.10);
    lengthwise(black,.85,head-.097,.094,.018);
    for(let z=front-1.35;z>back+.1;z-=1.35){
      box(bronze,edge-.85*side,head-.108,z,.069,.012,.175,.62);
      box(lamp,edge-.85*side,head-.116,z,.032,.006,.142,2.1);
    }
    lengthwise(bronze,1.584,head-.069,.026,.09,.72);
    lengthwise(lamp,1.623,head-.038,.044,.017);
    lengthwise(lamp,.031,head-.014,.015,.022,1.35);
  }
  // A continuous run of backlit kumiko, stopping at each end of the spine.
  const paper=9;
  box(paper,cx,head-.016,cz,1.92,.018,len);
  for(let i=-3;i<=3;i++){
    const outer=Math.abs(i)===3;
    box(cypress,cx+i*.32,head-.065,cz,outer ? .106 : .027,outer ? .124 : .083,len);
  }
  for(let k=0;k*.675<len;k++){
    const deep=k%4===0;
    box(cypress,cx,head-(deep ? .114 : .079),front-k*.675,1.92,deep ? .065 : .041,deep ? .076 : .022);
  }
  for(const z of [front,back]){
    const side=z===front?1:-1;
    box(stone,cx,head/2,z+side*.11,w,head,.22);
    box(black,cx,.047,z-side*.006,w,.094,.012);
    box(cypress,cx,.72,z-side*.018,w,.055,.036);
    // Travertine surrounded by fluted cypress at the ends of the gallery.
    for(const hand of [-1,1])for(let i=0;i<8;i++){
      const x=cx+hand*(w/2-.05-.093*i);
      box(cypress,x,1.728,z-side*.039,.069,3.24,.078,1.34+.17*Math.sin(i*5.52));
    }
  }
  const sensor=own(new T.MeshBasicMaterial({visible:false}));
  function hit(index,x,h,z,sx,sy,sz){
    const part=mesh(new T.BoxGeometry(sx,sy,sz),sensor,"arcade-threshold",x,h,z);
    part.userData.signAction=typeof index==="number"?"arcade:"+index:index||"lower-up";
    hits.push(part);
  }
  const family=getComputedStyle(document.documentElement).getPropertyValue("--gallery-font-family").trim()||"sans-serif";
  const signs=new Map();
  function plaque(title,secondary){
    const key=JSON.stringify([title,secondary]);
    if(signs.has(key))return signs.get(key);
    // Side views of distant doors do not need the cost of full-size type.
    const scale=omitDoor || doors.length>20 ? .5 : 1;
    const canvas=document.createElement("canvas");canvas.width=1024*scale;canvas.height=224*scale;
    const g=canvas.getContext("2d");g.scale(scale,scale);
    const patina=g.createLinearGradient(0,0,926,224);
    patina.addColorStop(0,"#dccdb7");patina.addColorStop(.4,"#f2e8d7");patina.addColorStop(1,"#d8cab5");
    g.fillStyle=patina;g.fillRect(0,0,1024,224);
    g.fillStyle="#963d2e";g.fillRect(29,41,8,142);
    g.textAlign="center";g.textBaseline="middle";
    function line(text,height,center,colour){
      const chars=Array.from(text);
      g.font='600 '+height+'px "Songti TC","Noto Serif TC",'+family;
      if("letterSpacing" in g)g.letterSpacing=(chars.length>9?0:height*.075)+"px";
      const label=chars.length<=18?text:chars.slice(0,17).join("")+"…";
      g.fillStyle=colour;g.fillText(label,512,center,942);
    }
    line(title,secondary?97:125,secondary?72:116,"#261e1a");
    if(secondary)line(secondary,66,164,"#664936");
    const map=own(new T.CanvasTexture(canvas));
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const ink=own(new T.MeshBasicMaterial({map,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    signs.set(key,ink);return ink;
  }
  function letters(mat,x,h,z,yaw,width){
    const m=mesh(new T.PlaneGeometry(width,width*224/1024),mat,"arcade-lettering",x,h,z);
    m.rotation.y=yaw;
    return m;
  }
  const roomCount=new Map();
  for(const {showId} of doors)roomCount.set(showId,(roomCount.get(showId)||0)+1);
  function revealBay(fit,door,width,h){
    // Same length, clear width and floor level as the real gallery passage.
    // Join its far end to a wider room within the assigned, off-centre bay.
    const half=width/2,d=passageLength,paving=6,plasterWall=7,boards=8;
    const {north,south,left,right}=door.bounds;
    const a=Math.max(half+.12,door.z-north),b=Math.max(half+.12,south-door.z);
    const span=a+b,mid=(b-a)/2,end=Math.max(d+1,right-left),depth=end-d;
    const centre=-(d+depth/2);
    const tone=door.room==="書法展廳"?.54:door.room==="映像廳"?.71:1;
    fit(paving,-d/2,-.042,0,d,.084,width);
    // Stop the tunnel lining against the return wall. Running both skins
    // through the last 110 mm makes plaster and timber fight for depth.
    const reveal=d-.11;
    fit(cypress,-(reveal+.01)/2,h+.045,0,reveal-.01,.09,width+.10);
    for(const sign of [-1,1]){
      fit(plasterWall,-reveal/2,h/2,sign*(half+.05),reveal,h,.10,.84);
      fit(bronze,-d/2,.044,sign*(half-.009),d,.088,.018,.74);
      // Butt the rail against the back of the bronze jamb.
      fit(cypress,-(d+.073)/2,.72,sign*(half-.012),d-.073,.055,.024);
      fit(lamp,-d/2,h-.012,sign*(half-.093),d-.17,.016,.028,1.44);
    }
    fit(boards,centre,-.05,mid,depth,.10,span,door.room==="主展廳"?.45:.72);
    fit(plaster,centre,head+.06,mid,depth,.12,span);
    fit(plasterWall,-end-.055,head/2,mid,.11,head,span,tone);
    fit(black,-end+.01,.053,mid,.022,.106,span);
    fit(plasterWall,-d+.055,h+(head-h)/2,0,.11,head-h,width,tone);
    for(const sign of [-1,1]){
      const edge=sign<0?a:b;
      fit(plasterWall,-d+.055,head/2,sign*(edge+half)/2,.11,head,edge-half,tone);
      fit(plasterWall,centre,head/2,sign*(edge+.055),depth,head,.11,tone);
      fit(black,centre,.05,sign*(edge-.01),depth,.10,.02);
      fit(black,centre,head-.036,sign*(edge-.92),depth,.072,.069);
      fit(lamp,centre,head-.077,sign*(edge-.92),depth-.23,.012,.021);
    }
    fit(black,-end+.95,head-.041,mid,.086,.082,span-.1);
    for(let z0=-a+.7;z0<b-.35;z0+=2.6)
      fit(lamp,-end+.95,head-.104,z0,.105,.058,.144,1.49);
    // Low timber seating provides a depth cue well beyond the threshold.
    if(door.room==="主展廳" && depth>5 && span>4.4){
      const x=-d-.61*depth;
      fit(cypress,x,.40,mid,.56,.092,2.56,1.54);
      for(const s of [-1,1])fit(black,x,.18,mid+s*.94,.46,.36,.075);
    }
  }
  function entrance(x,z,side,width,height,index){
    const stair=index===null,margin=width/2,door=doors[index];
    fixtures.push({side,z,radius:margin,door:true,stair});
    const fitting=(material,out,h,offset,depth,high,wide,gain)=>
      box(material,x-side*out,h,z+offset,depth,high,wide,gain);
    // Terminate the jambs and fascia at the joint plane. The real stair
    // and gallery skins begin there even when this side is a reverse view.
    for(const hand of [-1,1]){
      fitting(black,.022,height/2,hand*(margin+.06),.044,height,.12);
      fitting(cypress,.057,height/2,hand*(margin+.064),.041,height,.097);
      fitting(bronze,.072,height/2,hand*(margin+.018),.016,height,.008,.80);
      fitting(lamp,.042,height/2,hand*(margin+.007),.013,height-.06,.009,.86);
    }
    if(!stair && door!==omitDoor){
      // The cinema has a live interior. For a deferred exhibition show
      // its architectural shell without requesting any artwork from the hall.
      if(!door.cinema)revealBay(fitting,door,width,height);
      for(const hand of [-1,1])fitting(bronze,-.018,height/2,hand*(margin-.012),.11,height,.024,.49);
      fitting(black,-.022,height-.016,0,.094,.032,width);
      fitting(black,.024,height-.019,0,.045,.044,.193);
      fitting(lamp,.049,height-.019,0,.007,.006,.011,.36);
      // The carpet starts 10 cm inside the cinema. In the other rooms
      // the passage paving already reaches the edge of the arcade.
      if(door.cinema)fitting(black,-.05,-.034,0,.1,.068,width);
      hit(index,x-side*.056,1.299,z,.018,2.598,width+.20);
    }

    const title=stair?"大廳":door.title||door.room;
    const detail=stair?"":door.room&&door.room!==title?door.room:"";
    const sign=plaque(title,detail);
    const size=stair?1.53:2.28,mid=height+(head-.09-height)/2;
    fitting(cypress,.028,mid,0,.056,head-.09-height,width+.24,.74);
    fitting(cypress,.072,height+.013,0,.086,.044,width+.311);
    fitting(cypress,.072,head-.118,0,.086,.055,width+.311);
    fitting(bronze,.058,mid,0,.009,size*224/1024+.027,size+.025,.82);
    letters(sign,x-side*.064,mid,z,-side*Math.PI/2,size);
    const bladeH=stair?2.66:2.47,bladeZ=z-(margin+.19),bladeW=1.14;
    // When a show has several rooms, the flag facing down the aisle
    // identifies the individual room. Its header still bears the full title.
    const blade=detail&&roomCount.get(door.showId)>1?plaque(detail,""):sign;
    const bladeX=x-side*(bladeW/2+.039);
    box(bronze,bladeX,bladeH,bladeZ,bladeW+.078,.286,.059,.88);
    for(const hand of [-1,1]){
      letters(blade,bladeX,bladeH,bladeZ+hand*.031,hand<0?Math.PI:0,bladeW);
    }
    hit(index,x-side*.068,mid,z,.018,head-.09-height,width+.25);
    hit(index,bladeX,bladeH,bladeZ,bladeW+.091,.31,.076);
  }
  for(const side of [-1,1]){
    const x=side<0?left:right;
    const slots=[];
    doors.forEach((door,index)=>{
      if(door.side===side)slots.push({index,z:door.z,width:passageWidth,height:passageHeight});
    });
    if(side===1)slots.push({index:null,z:-13.5,width:2.8,height:2.98});
    slots.sort((a,b)=>b.z-a.z);
    let end=front;
    for(const slot of [...slots,{z:back,width:0}]){
      // The stone opening needs clearance around the finished reveal.
      // Without the rebate, all 205 mm of masonry shares the exact depth
      // of the jambs and soffit, including in the reverse gallery view.
      const rebate=slot.width && !doors[slot.index]?.cinema ? .008 : 0;
      const roughWidth=slot.width+2*rebate;
      const start=slot.z+roughWidth/2;
      const length=end-start,z=(end+start)/2;
      if(length>0){
        box(stone,x+side*.1025,head/2,z,.205,head,length);
        box(black,x-side*.007,.048,z,.014,.096,length);
        box(bronze,x-side*.009,.104,z,.017,.016,length,.74);
        box(cypress,x-side*.017,.72,z,.034,.055,length);
        box(cypress,x-side*.038,3.318,z,.076,.092,length);
        // Thin flush banks of fluted timber divide long blank runs of
        // masonry, never across a jamb or within the pedestrian clearance.
        const count=Math.floor(length/5.6);
        for(let i=1;i<=count;i++){
          const axis=end-length*i/(count+1);
          fixtures.push({side,z:axis,radius:.255});
          box(black,x-side*.016,1.74,axis,.032,3.25,.51,.73);
          for(let k=-3;k<=3;k++)
            box(cypress,x-side*.047,1.74,axis+k*.07,.064,3.242,.048,1.05+.17*Math.cos(k*3.14));
          box(bronze,x-side*.032,1.74,axis-.252,.054,3.24,.014,.87);
          box(lamp,x-side*.024,1.74,axis+.243,.027,3.15,.01,.92);
        }
      }
      if(!slot.width)break;
      const lintel=slot.height+rebate;
      box(stone,x+side*.1025,(head+lintel)/2,slot.z,.205,head-lintel,roughWidth);
      entrance(x,slot.z,side,slot.width,slot.height,slot.index);
      end=slot.z-roughWidth/2;
    }
  }
  // Arriving at B1 one faces the first exhibition. The end wall turns
  // returning visitors back towards the open stair rather than a dead end.
  box(bronze,cx,1.72,front-.017,1.635,.38,.034,.82);
  letters(plaque("←  大廳",""),cx,1.72,front-.036,Math.PI,1.61);
  hit(null,cx,1.72,front-.043,1.65,.39,.012);
  if(doors.length>1){
    // From the stairs, visitors face west. North is to their right.
    const z=doors[0].z-1.904;
    box(bronze,left+.017,1.63,z,.034,.273,1.16,.82);
    letters(plaque("其他展廳  →",""),left+.036,1.63,z,Math.PI/2,1.135);
    hit("arcade-next",left+.045,1.63,z,.014,.30,1.17);
  }
  flush("arcade-masonry");
  light.arcadeBounces.value=own(arcadeIrradiance(T,plan,head,fixtures));
  unit.dispose();
  const art=arcadeArt(T,group,doors,invalidate,omitDoor);
  return {group,floors:[floor],hits,art,dispose(){
    art.dispose();
    disposed=true;
    group.removeFromParent();
    resources.forEach(item=>item.dispose());
    resources.clear();
  }};
}
