import {lights,lampGLSL} from "./roof-lantern.js?v=lantern143";
import {gardenUniformGLSL} from "./garden-lighting.js?v=retry185";
// Lobby and gallery use one continuous plan. Negative Z leads upstairs.
export const stairs=Object.freeze({
  centre:2.84,left:1.64,right:4.04,foyerLeft:-.60,foyerRight:5.70,lowerWall:-25.74,
  start:-26.05,top:-34.45,rise:3.6,count:11,tread:.31,landing:1.58,
  upperLeft:-9.72,upperRight:8.11,upperBack:-42.65,upperHead:3.64
});

const run=stairs.count*stairs.tread;
// Keep the eye on a continuous incline through each flight, level at the landings.
export function floorAt(z){
  const distance=stairs.start-z;
  const flight=d=>Math.max(0,Math.min(1,d/run));
  return (flight(distance)+flight(distance-run-stairs.landing))*stairs.rise/2;
}

// Reuse each scan's albedo and tangent-space relief together. Standard UVs
// arrive from lobby-interior at 1.96 m for plaster or .86 × .64 m for stone.
export function mineralFinish(shader,finish,position){
  const plaster=finish==="plaster",treads=finish==="treads";
  shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",plaster?`
    // Remove the scan's broad value drift while retaining the finer trowel
    // marks. The second pass is fine aggregate revealed in grazing light.
    vec2 stuccoUv=vMapUv*1.25;
    vec2 gritUv=stuccoUv*3.86+vec2(.37,.12);
    float resolution=max(length(dFdx(stuccoUv)),length(dFdy(stuccoUv)));
    float stucco=texture2D(map,stuccoUv).g;
    float pores=(texture2D(map,gritUv).g-textureLod(map,gritUv,4.).g)*(1.-smoothstep(.001,.004,resolution));
    float relief=(stucco-textureLod(map,stuccoUv,4.).g)*(1.-smoothstep(.002,.015,resolution));
    float pigment=.702+.255*(stucco-.702)+1.12*relief+.92*pores;
    diffuseColor.rgb*=clamp(pigment,.38,.92);
  `:`
    vec2 metres=vMapUv*vec2(.86,.64);
    vec2 block=vec2(1.46,.90);
    vec2 cut=metres/block;
    // Back and side walls use different origins. Treads are monolithic and
    // the joints in the stairwell stop where the risers begin.
    float wallAxis=step(.7,abs(inverseTransformDirection(normalize(vNormal),viewMatrix).x));
    float flight=step(${stairs.top},${position}.z)*step(${position}.z,${stairs.start+.01});
    float hasJoint=${treads?"0.":"1.-flight*(1.-wallAxis)"};
    vec2 panel=mix(vec2(floor(${position}.y*${2*stairs.count/stairs.rise}+.0001),0.),floor(cut),hasJoint);
    vec2 key=fract(mat2(.371,.79,.68,.421)*panel+.23*wallAxis);
    vec2 uv=metres/vec2(.70,.52);
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    // Derivatives from before the saw cuts prevent visible mip seams.
    vec2 quarryUv=uv+key;
    vec3 slab=textureGrad(map,quarryUv,dx,dy).rgb;
    vec2 fineUv=uv*2.32+.41;
    float fleck=texture2D(map,fineUv).g-.54;
    vec2 face=(fract(cut+.5)-.5)*block;
    vec2 footprint=max(fwidth(metres),vec2(.0002));
    vec2 gap=abs(face);
    vec2 seam=(1.-smoothstep(vec2(.00035),.0024+footprint,gap))*min(vec2(1.),.003/footprint);
    vec2 bevel=(1.-smoothstep(vec2(.001),.0055+footprint,gap))*min(vec2(1.),.005/footprint);
    float pigment=.957+.095*key.x+.55*fleck;
    float grout=hasJoint*max(seam.x,seam.y);
    diffuseColor.rgb*=mix(vec3(.56,.534,.484),slab,.68)*pigment*(1.-.48*grout);
  `).replace("#include <normal_fragment_maps>",plaster?`
    vec2 reliefSlope=texture2D(normalMap,stuccoUv).rg*2.-vec2(1.015,1.017);
    reliefSlope+=.53*(texture2D(normalMap,gritUv).rg*2.-vec2(1.015,1.017));
    normal=normalize(tbn*vec3(reliefSlope*normalScale,1.));
    roughnessFactor=clamp(roughnessFactor-.58*pores,.55,.96);
  `:`
    vec2 reliefSlope=textureGrad(normalMap,quarryUv,dx,dy).rg*2.-vec2(.993,.983);
    reliefSlope+=.32*(texture2D(normalMap,fineUv).rg*2.-vec2(.993,.983));
    vec2 fillet=hasJoint*(bevel-seam)*sign(face);
    normal=normalize(tbn*vec3(reliefSlope*normalScale-.33*fillet,1.));
    roughnessFactor=clamp(roughnessFactor-.36*fleck+.14*grout-.07*key.y,.32,.92);
  `);
}

// Project a softly feathered beam onto a vertical surface. Offset, falloff
// and incidence use the same metre coordinates as the track heads.
export const washGLSL=`
  float wallWash(float u,float drop,float setback,float offset,float aim,float beam,vec3 facing){
    vec3 d=vec3(u,drop,setback);
    float falloff=dot(d,d);
    vec3 l=d*inversesqrt(falloff);
    float cosine=dot(normalize(vec3(u*.72,drop,setback)),normalize(vec3(offset*.72,aim,setback)));
    float aperture=smoothstep(beam,1.,cosine);
    return smoothstep(.16,.94,drop)*aperture*max(0.,dot(l,facing))/(1.+.32*falloff);
  }
`;

// The new volumes abut the existing corridor. All dimensions and rail
// attachment heights use the same model as the collision and hanging plans.
export function buildStairGallery(T,root,corridor,{
  box,standard,stone,floorName,plasterMap,plasterNormal,stoneMap,stoneNormal,
  jambFinish,lightLens,darkVeneer,bronze,material,textures,period
}){
  const {centre,left,right,start,top,lowerWall,foyerLeft,foyerRight,
    rise,upperLeft,upperRight,upperBack,upperHead,count,tread,landing}=stairs;
  const {farHead,vestibuleBack,farLeft,farRight}=corridor;
  const width=right-left,roof=rise+upperHead,step=rise/(2*count),mid=start-run;
  const midX=(upperLeft+upperRight)/2,upperX=.44,upperZ=(top+upperBack)/2;
  const plaster=standard({map:plasterMap,normalMap:plasterNormal,normalScale:new T.Vector2(0.64,0.64),color:0xc1baac,roughness:.86});
  const limestone=standard({map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.29,.29),color:0xafa695,roughness:.76});
  const treadStone=standard({map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.22,.22),color:0xa29986,roughness:.79});
  // Reuse the continuous walnut scan. The oak flooring has transverse
  // joints which would interrupt the turned surface of a handrail.
  const grip=standard({color:0xcbaa91,map:darkVeneer.map,normalMap:darkVeneer.normalMap,
    normalScale:new T.Vector2(.24,.24),roughnessMap:darkVeneer.roughnessMap,roughness:.61});
  const trim=standard({color:0x936e4d,metalness:.68,roughness:.28});
  const led=standard({color:0xffdeae,emissive:0xffd299,emissiveIntensity:1.19});
  const diffuser=standard({color:0xd4c7b7,emissive:0xffecd0,emissiveIntensity:1.38,roughness:.84});
  // Keep the pools of light registered with actual lighting and steps. Local
  // occlusion and diffuse bounce stay on the surfaces enclosing each space.
  for(const finish of [plaster,limestone,treadStone,trim,diffuser,grip]){
    finish.customProgramCacheKey=()=>"stair-bay-"+finish.uuid;
    finish.onBeforeCompile=shader=>{
      if(finish.map && finish!==grip)mineralFinish(shader,finish===plaster?"plaster":finish===treadStone?"treads":"limestone","bayPos");
      shader.vertexShader="varying vec3 bayPos;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nbayPos=(modelMatrix*vec4(position,1.)).xyz;");
      Object.assign(shader.uniforms,period.uniforms);
      shader.fragmentShader=gardenUniformGLSL+lampGLSL+washGLSL+"varying vec3 bayPos;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 bp=bayPos;
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 ray=reflect(normalize(bp-cameraPosition),N);
        ${finish===grip ? `
          // A narrow varnish reflection follows the overhead strips around
          // the cylinder. The underside only receives bounced light.
          float wall=sign(bp.x-${centre})*N.x;
          float sky=smoothstep(${-mid},${-top},-bp.z);
          float wrap=(.63+.48*N.y)*(1.-.58*smoothstep(.14,.96,wall));
          vec3 light=vec3(1.,.83,.65)*1.32+lanternSky()*(.06+.47*sky);
          float stripe=1.-smoothstep(.01,.29,abs(ray.x+.09*sign(bp.x-${centre})));
          float gloss=(.036+.13*stripe)*smoothstep(-.19,.91,ray.y);
          reflectedLight.directDiffuse*=.06;
          reflectedLight.indirectDiffuse=light*diffuseColor.rgb*wrap;
          reflectedLight.indirectSpecular+=light*gloss*(1.-.64*max(.0,wall));
        ` : finish===trim ? `
          // Brass takes narrow ceiling highlights and a dark underside.
          float f=.28+.72*pow(1.-abs(dot(N,normalize(cameraPosition-bp))),3.);
          float wall=smoothstep(-.08,.36,ray.x*sign(bp.x-${centre}));
          float cove=1.-smoothstep(.6,1.6,abs(bp.z - (${mid-landing/2})));
          float sheen=.08+.24*smoothstep(-.5,.95,ray.y);
          sheen+=1.41*exp(-42.*pow(abs(ray.y-.78),2.))*(1.-.57*wall-.30*cove);
          sheen+=.69*exp(-17.*abs(ray.z+.43))*smoothstep(.05,.72,ray.y);
          reflectedLight.indirectSpecular+=vec3(1.,.72,.45)*(f*sheen+.095*exp(-25.*abs(ray.y-.23)));
        ` : finish===diffuser ? `
          totalEmissiveRadiance=silkLight(bp,normalize(bp-cameraPosition));
          reflectedLight.directDiffuse*=.0;
          reflectedLight.indirectDiffuse*=.08;
        ` : `
        float lit=.32,ao=1.;
        vec3 warmth=vec3(1.,.896,.766);
        if(bp.z<=${top+.001}){
          vec2 q=abs(bp.xz-vec2(${upperX},${upperZ}));
          vec2 edge=vec2(min(bp.x-(${upperLeft}),${upperRight}-bp.x),${((top-upperBack)/2).toFixed(3)}-q.y);
          float h=bp.y-${rise};
          bool sideWall=edge.x<edge.y;
          float u=sideWall ? bp.z - (${upperZ}):bp.x-(${midX});
          float span=sideWall?1.8:1.9;
          float drop=3.46-h;
          vec3 facing=vec3(sideWall?N.z:N.x,N.y,sideWall?abs(N.x):abs(N.z));
          // Wide overlapping washes. End fixtures turn toward the corners,
          // while the middle pair cross-light the two longer hangs.
          float hand=sign(sideWall?N.x:N.z);
          float wash=0.;
          for(int i=-4;i<=4;i++){
            if(sideWall&&abs(i)>2)continue;
            float idx=float(i);
            float aim=.10*idx+.17*hand*cos(idx);
            float spread=i==0 ? .71 : (abs(i)==1 ? .88 : .785);
            float intensity=(i==0 ? 1.6 : 2.86)+.13*idx*hand;
            wash+=intensity*wallWash(idx*span-u,drop,.94,aim,1.94+.12*idx,spread,facing);
          }
          // Soft falloff from the luminous ceiling, its perimeter reveal
          // and a cool return at the two ends of each exhibition wall.
          float end=max(edge.x,edge.y);
          float raft=(.57+.43*smoothstep(.08,2.42,end))*smoothstep(.03,2.22,h);
          float returnLight=.23*exp(-6.0*abs(3.29-h));
          lit=.16+wash+.29*raft+returnLight;
          ao=(.43+.57*smoothstep(.064,.52,h))*(.52+.48*smoothstep(.0,.78,end));
          ao*=.50+.50*smoothstep(.08,.34,3.64-h);
          if(bp.z>${top-.04}){
            float jamb=abs(abs(bp.x-${centre})-${width/2+.145});
            ao*=1.-.48*exp(-16.*jamb);
            float plaque=length(max(vec2(0.),abs(vec2(bp.x-${(upperRight+right)/2},h-1.58))-vec2(.256,.114)));
            ao*=1.-.46*exp(-42.*plaque);
          }
          if(N.y<-.8){
            float gap=max(q.x-3.43,q.y-2.13);
            float head=min(abs(edge.x-.94),abs(q.y-3.16));
            lit=.25+.72*exp(-abs(gap)*4.1);
            ao=(.48+.52*smoothstep(.0,.61,min(edge.x,edge.y)))*(.54+.46*smoothstep(.0,.16,head));
          }
          // The screen on either side shields the outer aisle from
          // the central lantern. Preserve the track lighting at dusk.
          vec3 ceilingFill=lanternSky();
          float slot=abs(bp.x - (bp.x< -4.72?-7.22:bp.x>4.96?6.47:.44));
          float reach=(bp.x< -4.72||bp.x>4.96)?.48:1.;
          float cone=reach/(1.+.12*slot*slot+.19*max(.0,q.y-2.07));
          reflectedLight.directDiffuse*=.036;
          reflectedLight.indirectDiffuse*=.24;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*ceilingFill*(.15+.64*cone)*raft;
          warmth=mix(ceilingFill*.72+.13,lanternWash()*1.3,clamp(.14+.73*wash+.28*gardenNight,0.,1.));
        }else if(bp.z<=${lowerWall-.001}){
          float run1=clamp((${start}-bp.z)/${run},0.,1.);
          float run2=clamp((${mid-landing}-bp.z)/${run},0.,1.);
          float h=bp.y-(run1+run2)*${rise/2};
          float edge=${width/2}-abs(bp.x-${centre});
          float side=1.-smoothstep(.02,.68,edge);
          // Resolve the nearest low-level fitting and its actual drop above
          // each tread, including the extra depth on the middle landing.
          bool high=bp.z<${mid-landing/2};
          float along=(high?${mid-landing}:${start})-bp.z;
          float fixture=clamp(floor(along/${3*tread}),0.,3.);
          float dz=abs(along-fixture*${3*tread}-${1.5*tread});
          float drop=(high?${rise/2}:0.)+(fixture*3.+2.)*${step}+.21-bp.y;
          float spread=.058+.71*max(0.,drop)+.30*max(0.,edge);
          float cone=max(0.,dz-.066)/spread;
          float light=exp(-1.68*cone*cone-2.55*abs(drop)-2.8*abs(edge))*smoothstep(-.02,.09,drop);
          // The enclosed stair receives daylight through the upper opening.
          // Let the roof lantern fade into the constant linear ceiling wash.
          float sky=smoothstep(${-mid},${-top},-bp.z);
          float lightwell=exp(-.92*abs(${roof}-bp.y));
          float landing=exp(-.76*abs(bp.z - (${mid-landing/2})));
          float up=max(0.,N.y);
          reflectedLight.directDiffuse*=.055;
          reflectedLight.directSpecular*=.15;
          reflectedLight.indirectDiffuse*=.27;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*lanternSky()*sky*(.36+.32*up+.23*N.x);
          warmth=vec3(1.,.87,.72);
          lit=.60+.39*smoothstep(.28,2.7,h)+1.6*lightwell+.35*up+.12*landing+5.3*light;
          if(abs(N.x)>.8){
            // Shadow only the wall behind the rail. Follow the two level
            // returns, bracket centres and the flat section over the landing.
            float post=min(abs(along),min(abs(along-1.7),abs(along-(high?${run-.08}:${run}))));
            float fixing=length(max(vec2(.0),abs(vec2(post,h-.87))-vec2(.027,.042)));
            float rail=.36*exp(-11.*abs(h-.857))+.18*exp(-25.*abs(h-.94));
            float bracket=.67*exp(-37.*fixing);
            // Blend contact around the next projecting edge so the shadow
            // never jumps by a whole riser on a continuous wall.
            float level=clamp(ceil(along/${tread}),.0,${count}.);
            float lift=bp.y-(high?${rise/2}:0.)-level*${step};
            float next=length(vec2(level*${tread}-along,max(.0,lift-${step})));
            float clearance=level<${count}.?min(lift,next):lift;
            ao*=.36+.64*smoothstep(.0,.25,clearance);
            ao*=(1.-max(rail,bracket))*(.53+.47*smoothstep(.0,.30,${roof}-bp.y));
            lit*=1.+.84*clamp(N.y,-.26,.26);
          }else if(N.z>.8){
            // Recessed risers sit in shadow under the projecting nose. The
            // exposed edge of the 36 mm tread is a separate stone surface.
            ${finish===treadStone?"lit+=.34;":`
            float riseY=fract((bp.y+.003)/${step})*${step}-.003;
            float gap=${step-.036}-riseY;
            ao*=.51+.49*smoothstep(.0,.058,riseY);
            ao*=.47+.53*smoothstep(.0,.058,gap);
            `}
            ao*=1.-.42*side;
          }else if(N.y>.8){
            // Measure both edges of the actual slab. The last tread extends
            // unbroken over the landing, right up to the next recessed toe.
            float slab=clamp(floor(bp.y/${step}+.5),1.,${2*count}.);
            float front=${start}-(slab-1.)*${tread}-step(${count+.5},slab)*${landing};
            float depth=front-bp.z;
            float back=${tread+.0255}+(slab==${count}.?${landing}:0.)-depth;
            if(slab<${2*count}.)ao*=.32+.68*smoothstep(.002,.105,back);
            ao*=.52+.48*smoothstep(.0,.25,edge);
            lit+=.22*exp(-depth*90.);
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
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmth*lit;
        reflectedLight.directDiffuse*=ao;
        reflectedLight.indirectDiffuse*=ao;
        float glance=1.-abs(dot(N,normalize(cameraPosition-bp)));
        reflectedLight.indirectSpecular+=warmth*lit*ao*(.004+.042*glance*glance);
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
  for(const x of [left+.20,right-.20]){
    box(bronze,.072,.020,lowerWall-top-.37,x,roof-.01,(lowerWall+top)/2);
    box(lightLens,.045,.006,lowerWall-top-.42,x,roof-.022,(lowerWall+top)/2);
  }
  for(let f=0;f<2;f++){
    const front=f===0?start:mid-landing;
    for(let n=0;n<count;n++){
      const y=(f*count+n+1)*step,z=front-n*tread;
      const depth=n===count-1 && !f ? tread+landing : tread;
      // Extend the tread under the recessed toe of the next riser.
      slab(treadStone,left,right,z,z-depth-(n===count-1 && f ? 0 : .036),y,.036,"stair-tread");
      box(limestone,width,step-.036,.045,centre,y-(step+.036)/2,z-.048,"stair-riser");
      // A dark fluted nosing provides contrast at each pale stone tread.
      box(jambFinish,width-.06,.003,.027,centre,y+.001,z-.035,"stair-inlay");
      box(jambFinish,width-.06,.003,.006,centre,y+.001,z-.059,"stair-inlay");
      box(trim,width-.14,.006,.007,centre,y-.036,z-.020,"stair-edge");
      if(n%3===1)for(const x of [left+.005,right-.005]){
        box(jambFinish,.012,.091,.20,x,y+.22,z-tread/2);
        box(bronze,.015,.011,.19,x,y+.252,z-tread/2);
        box(led,.014,.013,.132,x,y+.21,z-tread/2);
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
    const railGeometry=new T.TubeGeometry(path,180,.025,12,false);
    const uv=railGeometry.attributes.uv,length=path.getLength();
    // Map the grain along the entire sweep, including both wall returns.
    for(let i=0;i<uv.count;i++)uv.setXY(i,.46+side*.25+uv.getY(i)*.127,uv.getX(i)*length/2.38);
    const tube=new T.Mesh(railGeometry,grip);
    tube.name="gallery-handrail";root.add(tube);
    for(const z of [start, start-1.7, mid,mid-landing,mid-landing-1.7,top+.08]){
      const y=floorAt(z)+.97;
      box(trim,.022,.092,.022,x,y-.054,z);
      box(trim,.092,.024,.024,x+side*.044,y-.10,z);
      box(trim,.016,.085,.054,x+side*.08,y-.10,z);
    }
  }
  slab(stone,upperLeft,upperRight,top,upperBack,rise,.20,floorName);
  sides(plaster,upperLeft,upperRight,top,upperBack,rise,upperHead);
  cross(plaster,upperLeft,upperRight,upperBack,rise,upperHead,-1);
  cross(plaster,upperLeft,left-.16,top,rise,upperHead,1);
  cross(plaster,right+.16,upperRight,top,rise,upperHead,1);
  slab(plaster,upperLeft,upperRight,top,upperBack,roof+.16,.16);
  // Protect the exposed stone returns at the stair opening. Keep these
  // narrow enough to sit entirely on the existing jambs.
  for(const side of [-1,1]){
    const x=centre+side*(width/2+.08);
    box(bronze,.16,upperHead-.106,.019,x,rise+(upperHead-.106)/2,top-.0095);
    box(trim,.008,upperHead-.106,.006,x+side*.07,rise+(upperHead-.106)/2,top-.019);
  }
  // A dark reveal between the plaster and a thin projecting perimeter lip.
  for(const side of [-1,1]){
    const x=midX+side*((upperRight-upperLeft)/2-.045);
    const z=upperZ+side*((top-upperBack)/2-.045);
    box(bronze,.09,.03,top-upperBack,x,roof-.016,upperZ);
    box(plaster,.076,.06,top-upperBack,x,roof-.069,upperZ);
    box(bronze,upperRight-upperLeft-.18,.03,.09,midX,roof-.016,z);
    box(plaster,upperRight-upperLeft-.18,.06,.076,midX,roof-.069,z);
  }
  // A low cypress reveal around the upper gallery, below hanging height.
  for(const x of [upperLeft+.008,upperRight-.008])
    box(darkVeneer,.021,.045,top-upperBack,x,rise+.097,upperZ,"upper-cypress-trim");
  for(const [a,b,z] of [[upperLeft,upperRight,upperBack+.008],[upperLeft,left-.16,top-.008],[right+.16,upperRight,top-.008]])
    box(darkVeneer,b-a,.045,.021,(a+b)/2,rise+.097,z,"upper-cypress-trim");
  // Recessed luminous raft, timber edge and perimeter picture lights.
  box(darkVeneer,6.86,.124,4.26,upperX,roof-.113,upperZ);
  box(diffuser,6.74,.018,4.14,upperX,roof-.178,upperZ);
  for(let j=-2;j<=2;j++){
    const x=upperX+1.124*j;
    box(darkVeneer,.038,.038,4.14,x,roof-.202,upperZ,"upper-cypress-trim");
    for(const side of [-1,1])box(bronze,.009,.022,4.14,x+.045*side,roof-.192,upperZ);
  }
  for(const side of [-1,1]){
    box(bronze,6.74,.012,.018,upperX,roof-.188,upperZ+side*.69);
    box(trim,6.86,.012,.014,upperX,roof-.174,upperZ+side*2.13);
    box(trim,.014,.012,4.26,upperX+side*3.43,roof-.174,upperZ);
  }
  // Smaller diffuse rooflights beneath the outer two glazed bays.
  for(const {x,width,cols} of lights){
    if(cols===6)continue;
    if(cols===2)box(trim,.015,.021,4.14,x,roof-.14,upperZ);
    box(bronze,width+.13,.096,4.27,x,roof-.065,upperZ);
    box(diffuser,width,.021,4.14,x,roof-.123,upperZ);
    for(let j=-1;j<=1;j++)box(trim,width,.015,.026,x,roof-.14,upperZ+j*1.035);
  }
  // Aim each barrel at its own patch of wall. The end tracks continue
  // past the corners, so none of the swivel mounts float off the rail.
  function headBank(radius,length,finish,taper=0){
    const geometry=new T.CylinderGeometry(radius,radius+taper,length,16);
    const bank=new T.InstancedMesh(geometry,finish,28);
    // Lobby disposal owns the geometry. Release the instance buffer too.
    geometry.addEventListener("dispose",()=>bank.dispose());
    root.add(bank);
    return bank;
  }
  const bodies=headBank(.042,.143,jambFinish,.005),lenses=headBank(.032,.005,lightLens);
  const socket=new T.Object3D(),down=new T.Vector3(0,-1,0);
  let headIndex=0;
  for(const side of [-1,1]){
    const x=midX+side*((upperRight-upperLeft)/2-.94),z=upperZ+side*3.16;
    box(jambFinish,.052,.04,7.44,x,roof-.02,upperZ);
    box(jambFinish,upperRight-upperLeft-1.83,.04,.052,midX,roof-.02,z);
    for(let j=-4;j<=4;j++){
      const offset=.10*j-.17*side*Math.cos(j),drop=1.94+.12*j;
      for(const [u,v,dx,dz] of [[x,upperZ+j*1.8,side*.94,-offset],[midX+j*1.9,z,-offset,side*.94]]){
        if(u===x && Math.abs(j)>2)continue;
        box(jambFinish,.034,.094,.038,u,roof-.079,v);
        const direction=new T.Vector3(dx,-drop,dz).normalize();
        socket.quaternion.setFromUnitVectors(down,direction);
        socket.position.set(u,roof-.117,v).addScaledVector(direction,.034);
        socket.updateMatrix();
        bodies.setMatrixAt(headIndex,socket.matrix);
        socket.position.addScaledVector(direction,.073);
        socket.updateMatrix();
        lenses.setMatrixAt(headIndex++,socket.matrix);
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
  return plaster;
}
