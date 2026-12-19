// Lobby and gallery use one continuous plan. Negative Z leads upstairs.
export const stairs=Object.freeze({
  centre:2.84,left:1.64,right:4.04,foyerLeft:-.60,foyerRight:5.70,lowerWall:-25.74,
  start:-26.05,top:-34.45,rise:3.6,count:11,tread:.31,landing:1.58,
  upperLeft:-4.82,upperRight:5.70,upperBack:-42.65,upperHead:3.64
});

const run=stairs.count*stairs.tread;
// Keep the eye on a continuous incline through each flight, level at the landings.
export function floorAt(z){
  const distance=stairs.start-z;
  const flight=d=>Math.max(0,Math.min(1,d/run));
  return (flight(distance)+flight(distance-run-stairs.landing))*stairs.rise/2;
}

// The new volumes abut the existing corridor. All dimensions and rail
// attachment heights use the same model as the collision and hanging plans.
export function buildStairGallery(T,root,corridor,{
  box,standard,stone,floorName,plasterMap,plasterNormal,stoneMap,stoneNormal,
  jambFinish,lightLens,darkVeneer,bronze,material,textures
}){
  const {centre,left,right,start,top,lowerWall,foyerLeft,foyerRight,
    rise,upperLeft,upperRight,upperBack,upperHead,count,tread,landing}=stairs;
  const {farHead,vestibuleBack,farLeft,farRight}=corridor;
  const width=right-left,roof=rise+upperHead,step=rise/(2*count),mid=start-run;
  const upperX=(upperLeft+upperRight)/2,upperZ=(top+upperBack)/2;
  const plaster=standard({map:plasterMap,normalMap:plasterNormal,normalScale:new T.Vector2(.12,.12),color:0xbab5a9,roughness:.86});
  const limestone=standard({map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.16,.16),color:0x988b7b,roughness:.72});
  const treadStone=standard({map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.15,.15),color:0x756d63,roughness:.52});
  const trim=standard({color:0x936e4d,metalness:.68,roughness:.28});
  const led=standard({color:0xffdeae,emissive:0xffc180,emissiveIntensity:1.45});
  const diffuser=standard({color:0xd4c7b7,emissive:0xffecd0,emissiveIntensity:1.38,roughness:.84});
  // Keep the pools of light registered with actual lighting and steps. Local
  // occlusion and diffuse bounce stay on the surfaces enclosing each space.
  for(const finish of [plaster,limestone,treadStone,trim,diffuser]){
    finish.customProgramCacheKey=()=>"stair-bay-"+finish.uuid;
    finish.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec3 bayPos;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nbayPos=(modelMatrix*vec4(position,1.)).xyz;");
      shader.fragmentShader="varying vec3 bayPos;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 bp=bayPos;
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 ray=reflect(normalize(bp-cameraPosition),N);
        ${finish===trim ? `
          // Brass takes narrow ceiling highlights and a dark underside.
          float f=.28+.72*pow(1.-abs(dot(N,normalize(cameraPosition-bp))),3.);
          float sheen=.12+.26*smoothstep(-.5,.95,ray.y)+1.55*exp(-42.*pow(abs(ray.y-.78),2.));
          reflectedLight.indirectSpecular+=vec3(1.,.72,.45)*(f*sheen+.095*exp(-25.*abs(ray.y-.23)));
        ` : finish===diffuser ? `
          vec2 q=abs(bp.xz-vec2(${upperX},${upperZ}));
          float width=.562-abs(mod(q.x,1.124)-.562);
          float mask=smoothstep(.0,.17,min(width,2.07-q.y));
          totalEmissiveRadiance*=.53+.52*mask+.12*cos(q.y*3.8);
        ` : `
        float lit=.32,ao=1.;
        vec3 warmth=vec3(1.,.896,.766);
        if(bp.z<=${top+.001}){
          vec2 q=abs(bp.xz-vec2(${upperX},${upperZ}));
          vec2 edge=vec2(${(upperRight-upperLeft)/2},${((top-upperBack)/2).toFixed(3)})-q;
          float h=bp.y-${rise};
          float track=edge.x<edge.y ? q.y/1.8 : q.x/1.9;
          float d=1.86*abs(track-min(2.,floor(track+.5)));
          float cone=.28+.34*clamp(2.78-h,0.,2.4);
          float wash=exp(-1.65*d*d/(cone*cone))*smoothstep(.04,1.90,h)*(1.-smoothstep(1.84,3.16,h+1.15*d*d));
          float bounce=exp(-max(0.,3.56-h)*6.);
          lit=.32+1.23*wash+.43*bounce+.12*smoothstep(.3,1.7,h);
          ao=(.47+.53*smoothstep(.045,.47,h))*(.55+.45*smoothstep(0.,.60,max(edge.x,edge.y)));
          if(N.y<-.8){
            float gap=max(q.x-3.43,q.y-2.13);
            lit=.36+.87*exp(-abs(gap)*4.6);
            ao=.52+.48*smoothstep(.0,.46,min(edge.x,edge.y));
          }
          warmth=vec3(1.,.938,.86);
        }else if(bp.z<=${lowerWall-.001}){
          float run1=clamp((${start}-bp.z)/${run},0.,1.);
          float run2=clamp((${mid-landing}-bp.z)/${run},0.,1.);
          float h=bp.y-(run1+run2)*${rise/2};
          float edge=${width/2}-abs(bp.x-${centre});
          float side=1.-smoothstep(.02,.68,edge);
          float lampZ=clamp(floor((${start}-bp.z)/${3*tread}),0.,3.)*${3*tread}+${1.5*tread};
          float lampZ2=clamp(floor((${mid-landing}-bp.z)/${3*tread}),0.,3.)*${3*tread}+${1.5*tread};
          float dz=min(abs(${start}-bp.z-lampZ),abs(${mid-landing}-bp.z-lampZ2));
          float light=exp(-10.*dz*dz-21.*(h-.17)*(h-.17))*(1.-smoothstep(.22,.40,h));
          float underRail=exp(-15.*abs(h-.837));
          float bounce=.89*exp(-1.25*abs(${roof}-bp.y));
          lit=.36+.27*smoothstep(.28,2.7,h)+bounce+side*(1.64*light);
          lit+=.27*exp(-.76*abs(bp.z - (${mid-landing/2})));
          lit+=.28*smoothstep(.65,.99,run2);
          ao=(.58+.42*smoothstep(.02,.31,h+edge))*(1.-.53*underRail*side);
          if(abs(N.x)>.8){
            float distanceToStep=bp.y-ceil((run1+run2)*${count}.0-.001)*${step};
            ao*=.61+.39*smoothstep(.0,.135,distanceToStep);
          }else if(N.z>.8){
            float riser=fract(bp.y/${step});
            ao*=.51+.49*smoothstep(.0,.26,riser);
            lit+=1.04*exp(-8.*abs(riser-.745));
          }else if(N.y>.8){
            float treadZ=bp.z<${mid-landing+.001}?${mid-landing}:${start};
            float depth=fract((treadZ-bp.z)/${tread});
            if(bp.z>${mid}||bp.z<${mid-landing}){
              ao*=1.-.52*smoothstep(.72,1.,depth);
              lit+=.18*exp(-depth*13.);
            }
            lit+=.27;
          }
        }else{
          float h=bp.y;
          float lamp=min(abs(bp.x-${centre}),min(abs(bp.x-.52),abs(bp.x-4.87)));
          float end=min(bp.z - (${lowerWall}),${vestibuleBack}-bp.z);
          float side=min(bp.x - (${foyerLeft}),${foyerRight}-bp.x);
          float opening=abs(abs(bp.x-${centre})-1.24);
          lit=.33+.91*exp(-lamp*lamp*1.5-abs(h-2.01)*1.34)+1.12*exp(-opening*6.);
          ao=(.50+.50*smoothstep(.035,.53,h))*(.63+.37*smoothstep(.0,.58,max(end,side)));
          if(N.y<-.8)ao*=.48+.52*smoothstep(.0,.38,min(end,side));
        }
        ${finish===limestone?`
          // Narrow dry joints follow the cut stone courses, including returns.
          if(abs(N.x)>.7||bp.z>${lowerWall}){
            vec2 coords=vec2(abs(N.x)>.7 ? bp.z : bp.x,bp.y);
            vec2 joints=vec2(1.42,.90);
            vec2 d=abs(mod(coords+.5*joints,joints)-.5*joints);
            vec2 footprint=max(vec2(.0001),fwidth(coords));
            vec2 line=(1.-smoothstep(vec2(.0),vec2(.002)+footprint,d))*min(vec2(1.),.004/footprint);
            ao*=1.-.43*max(line.x,line.y);
          }`:""}
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmth*lit;
        reflectedLight.directDiffuse*=ao;
        reflectedLight.indirectDiffuse*=ao;
        reflectedLight.indirectSpecular+=vec3(.018,.016,.013)*lit*ao;
        `}
      `);
    };
  }
  function slab(mat,x1,x2,z1,z2,y,thick,name){
    box(mat,x2-x1,thick,z1-z2,(x1+x2)/2,y-thick/2,(z1+z2)/2,name);
  }
  function cross(mat,a,b,z,y,h,side){
    box(mat,b-a,h,.16,(a+b)/2,y+h/2,z+side*.08);
    box(jambFinish,b-a,.074,.014,(a+b)/2,y+.037,z-side*.007);
  }
  function sides(mat,a,b,front,rear,y,h){
    for(const x of [a,b]){
      const sign=x===a?-1:1;
      box(mat,.16,h,front-rear,x+sign*.08,y+h/2,(front+rear)/2);
      box(jambFinish,.014,.074,front-rear,x-sign*.007,y+.037,(front+rear)/2);
    }
  }
  slab(stone,foyerLeft,foyerRight,vestibuleBack,lowerWall,0,.16,floorName);
  slab(stone,left,right,lowerWall,start-.036,0,.16,floorName);
  slab(plaster,foyerLeft,foyerRight,vestibuleBack,lowerWall,farHead+.16,.16);
  sides(limestone,foyerLeft,foyerRight,vestibuleBack,lowerWall,0,farHead);
  cross(limestone,foyerLeft,farLeft,vestibuleBack,0,farHead,1);
  cross(limestone,farRight,foyerRight,vestibuleBack,0,farHead,1);
  cross(plaster,foyerLeft,left-.16,lowerWall,0,farHead,-1);
  cross(plaster,right+.16,foyerRight,lowerWall,0,farHead,-1);
  for(const x of [left-.038,right+.038]){
    box(bronze,.074,farHead,.028,x,farHead/2,lowerWall+.014);
    box(led,.012,farHead-.15,.014,x,farHead/2,lowerWall+.034);
  }
  for(const z of [vestibuleBack-.64,lowerWall+.76]){
    box(jambFinish,5.36,.024,.068,centre-.28,farHead-.012,z);
    for(const x of [.52,centre,4.87])box(lightLens,.15,.012,.042,x,farHead-.03,z);
  }
  // Enclosed full-height stair void and a flush threshold at each end.
  box(plaster,width,roof-farHead,.15,centre,(roof+farHead)/2,lowerWall+.075);
  for(const x of [left-.08,right+.08])box(limestone,.16,roof,lowerWall-top,x,roof/2,(lowerWall+top)/2);
  slab(plaster,left,right,lowerWall,top,roof+.16,.16);
  for(const x of [left+.20,right-.20])box(lightLens,.045,.024,lowerWall-top-.42,x,roof-.012,(lowerWall+top)/2);
  for(let f=0;f<2;f++){
    const front=f===0?start:mid-landing;
    for(let n=0;n<count;n++){
      const y=(f*count+n+1)*step,z=front-n*tread;
      const depth=n===count-1 && !f ? tread+landing : tread;
      // Extend the tread under the recessed toe of the next riser.
      slab(treadStone,left,right,z,z-depth-(n===count-1 && f ? 0 : .036),y,.036,"stair-tread");
      box(limestone,width,step-.036,.045,centre,y-(step+.036)/2,z-.048,"stair-riser");
      box(jambFinish,width-.06,.003,.017,centre,y+.001,z-.035,"stair-inlay");
      box(trim,width-.14,.006,.007,centre,y-.036,z-.020,"stair-edge");
      if(n%3===1)for(const x of [left+.005,right-.005]){
        box(jambFinish,.012,.091,.20,x,y+.22,z-tread/2);
        box(led,.014,.026,.144,x,y+.21,z-tread/2);
      }
    }
  }
  // Sweep one round handrail per side, including horizontal extensions and
  // short returns into the walls. The level section runs across the landing.
  for(const side of [-1,1]){
    const x=centre+side*(width/2-.087);
    const path=new T.CurvePath();
    const rail=[[start+.26,.97],[start,.97],[mid,.97+rise/2],[mid-landing,.97+rise/2],[top,.97+rise]];
    const pts=rail.map(([z,y])=>new T.Vector3(x,y,z));
    pts.unshift(new T.Vector3(x+side*.087,.97,start+.26));
    pts.push(new T.Vector3(x+side*.087,.97+rise,top));
    for(let i=1;i<pts.length;i++)path.add(new T.LineCurve3(pts[i-1],pts[i]));
    const tube=new T.Mesh(new T.TubeGeometry(path,180,.025,12,false),trim);
    tube.name="gallery-handrail";root.add(tube);
    for(const z of [start, start-1.7, mid,mid-landing,mid-landing-1.7,top+.08]){
      const y=floorAt(z)+.97;
      box(bronze,.022,.092,.022,x,y-.054,z);
      box(bronze,.092,.024,.024,x+side*.044,y-.10,z);
      box(bronze,.016,.085,.054,x+side*.08,y-.10,z);
    }
  }
  slab(stone,upperLeft,upperRight,top,upperBack,rise,.20,floorName);
  sides(plaster,upperLeft,upperRight,top,upperBack,rise,upperHead);
  cross(plaster,upperLeft,upperRight,upperBack,rise,upperHead,-1);
  cross(plaster,upperLeft,left-.16,top,rise,upperHead,1);
  cross(plaster,right+.16,upperRight,top,rise,upperHead,1);
  slab(plaster,upperLeft,upperRight,top,upperBack,roof+.16,.16);
  // A dark reveal between the plaster and a thin projecting perimeter lip.
  for(const side of [-1,1]){
    const x=upperX+side*((upperRight-upperLeft)/2-.045);
    const z=upperZ+side*((top-upperBack)/2-.045);
    box(bronze,.09,.03,top-upperBack,x,roof-.016,upperZ);
    box(plaster,.076,.06,top-upperBack,x,roof-.069,upperZ);
    box(bronze,upperRight-upperLeft-.18,.03,.09,upperX,roof-.016,z);
    box(plaster,upperRight-upperLeft-.18,.06,.076,upperX,roof-.069,z);
  }
  // Recessed luminous raft, timber edge and perimeter picture lights.
  box(darkVeneer,6.86,.124,4.26,upperX,roof-.113,upperZ);
  box(diffuser,6.74,.018,4.14,upperX,roof-.178,upperZ);
  for(let j=-2;j<=2;j++)box(bronze,.018,.022,4.14,upperX+1.124*j,roof-.192,upperZ);
  for(const side of [-1,1]){
    box(bronze,6.74,.012,.018,upperX,roof-.188,upperZ+side*.69);
    box(trim,6.86,.012,.014,upperX,roof-.174,upperZ+side*2.13);
    box(trim,.014,.012,4.26,upperX+side*3.43,roof-.174,upperZ);
  }
  for(const side of [-1,1]){
    const x=upperX+side*4.32,z=upperZ+side*3.16;
    box(jambFinish,.052,.04,6.32,x,roof-.02,upperZ);
    box(jambFinish,8.69,.04,.052,upperX,roof-.02,z);
    for(let j=-2;j<=2;j++){
      for(const [u,v] of [[x,upperZ+j*1.8],[upperX+j*1.9,z]]){
        box(jambFinish,.074,.122,.074,u,roof-.085,v);
        box(lightLens,.055,.012,.055,u,roof-.151,v);
      }
    }
  }
  // Flush wayfinding set into unallocated surfaces, clear of both hanging rails.
  function plate(x,y,z,yaw,label,action){
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=224;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#212421";ctx.fillRect(0,0,512,224);
    ctx.fillStyle="#f1d19b";ctx.textAlign="center";ctx.font="500 112px system-ui";
    ctx.fillText(label,256,152);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;textures.push(map);
    const face=new T.Mesh(new T.PlaneGeometry(.518,.226),material(T.MeshBasicMaterial,{map}));
    face.name=action;face.userData.signAction=action;
    face.position.set(x,y,z+.028*Math.cos(yaw));face.rotation.y=yaw;root.add(face);
    box(trim,.53,.24,.026,x,y,z+.013*Math.cos(yaw));
  }
  plate(centre,2.91,lowerWall,0,"↑ 上樓","stairs-up");
  box(darkVeneer,width,.44,.16,centre,farHead-.22,lowerWall-.08);
  plate((upperRight+right)/2,rise+1.60,top,Math.PI,"↓ 下樓","stairs-down");
}
