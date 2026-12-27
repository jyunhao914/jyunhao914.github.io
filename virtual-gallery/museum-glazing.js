import {lightGallery} from "./light-gallery.js?v=fold150";
import {parkFar} from "./highlands.js?v=sky161";
import {gardenShader} from "./garden-lighting.js?v=touch157";
// Pavilion coordinates are measured from the garden elevation. The front
// follows an oblique line while the upper roof rises gently towards the lawn.
export function pavilionProfile(width) {
  const left=-width-8.25,right=width+2.05;
  return {left,right,depth:5.20,face:x=>.34*x+.64,
    base:()=>4.72,top:x=>7.46+1.36*(x-left)/(right-left)};
}
// The parent group is centred on the south wall: local +z faces the garden.
// The grounds own the shared panorama, the materials array and all child geometries.
export function buildFacade(T,root,{width,depth=5.9,panorama,timberTexture,stone,materials,daylight}){
  const w=width, group=new T.Group();
  group.name="museum-facade";
  root.add(group);
  function finish(opts){
    const m=new T.MeshStandardMaterial(opts);
    materials.push(m);return m;
  }
  const metal=finish({color:0x3b3931,metalness:.29,roughness:.47});
  const flashing=finish({color:0x545950,metalness:.36,roughness:.45});
  const roof=finish({color:0x454b4a,roughness:.70,metalness:.21});
  const lead=finish({color:0x61706b,roughness:.63,metalness:.28});

  // Distance in metres to each cut edge of the original panel. Interpolating
  // four distances preserves the oblique joints without changing the mesh.
  const profiles=`
    varying vec4 trim;
    float rimLine(float d,float width){
      float aa=max(fwidth(d),.00035);
      return (1.-smoothstep(width-.5*aa,width+.5*aa,d))*min(1.,2.*width/aa);
    }
    vec4 sealProfile(vec3 colour,float alpha,float incidence,vec3 skylight){
      float dx=min(trim.x,trim.z),dy=min(trim.y,trim.w);
      float bevel=min(dx,dy);
      float gasket=rimLine(bevel,.017);
      float rebate=rimLine(bevel,.039);
      float spacer=rimLine(abs(bevel-.027),.0025);
      float seam=exp(-bevel*14.);
      vec3 anodised=vec3(.029,.032,.035)+skylight*vec3(.105,.10,.09)*(1.25-incidence);
      colour*=1.-.19*seam-.35*exp(-dx*9.);
      colour=mix(colour,anodised,rebate*.86);
      colour=mix(colour,vec3(.009,.011,.012),gasket);
      colour+=spacer*vec3(.15,.146,.131)*(.17+.83*incidence);
      return vec4(colour,mix(alpha,.985,rebate));
    }`;
  // Folded sheet metal. A narrow radius catches the sky on the upper
  // return and a warm glancing highlight on the side facing the sun.
  function folded(mat){
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,daylight.uniforms);
      s.vertexShader="attribute vec4 lip; varying vec4 trim; varying vec3 flashingPoint;\n"+s.vertexShader.replace(
        "#include <begin_vertex>","#include <begin_vertex>\ntrim=lip;flashingPoint=position;");
      s.fragmentShader=profiles+`
        varying vec3 flashingPoint;
        uniform vec3 gardenRay,gardenSun,gardenSky;
        uniform float gardenAmbient,gardenSunPower;
      `+s.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec3 sheet=flashingPoint;
        float dx=min(trim.x,trim.z),dy=min(trim.y,trim.w);
        float edge=min(dx,dy);
        float roll=rimLine(edge,.0038);
        float returnLine=rimLine(abs(edge-.009),.002);
        float tall=step(trim.x+trim.z,trim.y+trim.w);
        float along=mix(trim.x,trim.w,tall);
        float across=mix(trim.w,trim.x,tall);
        float tooth=.5+.5*sin(1130.*across+4.*sin(3.4*along));
        float brushing=(tooth-.5)*(1.-smoothstep(.0006,.003,fwidth(across)));
        float variation=.043*sin(sheet.x*.94+sheet.z*3.7)+.028*sin(sheet.y*2.8+sheet.x*1.7);
        float foldedSeam=rimLine(abs(fract((sheet.x+.26)*.54+.5)-.5)/.54,.0038);
        foldedSeam*=smoothstep(2.36,3.1,trim.x+trim.z);
        diffuseColor.rgb*=1.+variation+.22*brushing-.47*returnLine-.52*foldedSeam;
      `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        // Bend the specular normal through the rolled lip in view space.
        // The original vertices and atlas association remain unchanged.
        vec3 slopeX=dFdx(-vViewPosition),slopeY=dFdy(-vViewPosition);
        vec3 liftX=cross(slopeY,normal),liftY=cross(normal,slopeX);
        vec3 slope=liftX*dFdx(edge)+liftY*dFdy(edge);
        float slopeLength=max(length(slope),1.e-9);
        normal=normalize(normal-.61*roll*sign(dot(liftX,slopeX))*slope/slopeLength);
      `).replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 worldN=inverseTransformDirection(normal,viewMatrix);
        vec3 view=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
        vec3 ray=reflect(-view,worldN);
        float sky=smoothstep(-.38,.76,ray.y);
        float graze=pow(max(0.,1.-abs(dot(view,worldN))),3.);
        float bevelSun=max(0.,dot(worldN,gardenRay)*.49+.51*gardenRay.y);
        vec3 skyWash=mix(vec3(.041,.039,.031),gardenSky,sky);
        reflectedLight.indirectSpecular+=skyWash*(.044+.11*graze+.15*roll)*gardenAmbient;
        reflectedLight.directSpecular+=roll*(1.+.18*brushing)*
          (.093*gardenAmbient+gardenSun*gardenSunPower*.19*bevelSun);
      `);
    };
  }
  for(const mat of [metal,flashing,roof,lead])folded(mat);

  // The return at each standing seam shades the adjacent zinc sheet. Work in
  // local metres, both on the skewed upper storey and on the porch roof.
  const cap=pavilionProfile(w);
  const overhang=1.26,folds=40;
  const upperLeft=cap.left-overhang+.02,upperPitch=(cap.right-cap.left+2*overhang-.04)/folds;
  const porchHalf=5.595,porchPitch=porchHalf/10;
  const foldedFinish=roof.onBeforeCompile;
  roof.name="pavilion-standing-seam";
  roof.customProgramCacheKey=()=>"pavilion-standing-seam";
  roof.onBeforeCompile=s=>{
    foldedFinish(s);
    s.uniforms.rollLayout={value:new T.Vector4(upperLeft,upperPitch,-porchHalf,porchPitch)};
    s.fragmentShader=`
      uniform vec4 rollLayout,gardenWeather;
      float zincHash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float patina(vec2 p){
        vec2 i=floor(p),uv=fract(p);uv=uv*uv*(3.-2.*uv);
        return mix(mix(zincHash(i),zincHash(i+vec2(1,0)),uv.x),
                   mix(zincHash(i+vec2(0,1)),zincHash(i+1.),uv.x),uv.y);
      }
    `+s.fragmentShader.replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      bool upper=sheet.y>6.,porch=sheet.y>3.94&&sheet.y<4.1;
      vec2 rollBasis=upper?rollLayout.xy:rollLayout.zw;
      float alongFold=upper?sheet.z-.34*sheet.x:sheet.z;
      float panel=(sheet.x-rollBasis.x)/rollBasis.y;
      float seed=zincHash(vec2(floor(panel),3.));
      vec2 run=vec2(sheet.x,alongFold+3.7*seed);
      float age=.48*patina(run*vec2(2.,1.8))+.32*patina(run*vec2(18.,4.))+.20*patina(run*vec2(111.,21.));
      float dFold=fract(panel)*rollBasis.y;
      float joint=min(dFold,rollBasis.y-dFold);
      float filterWidth=max(.0001,fwidth(sheet.x));
      float soft=1.-smoothstep(.08,.29,filterWidth);
      float contact=(1.-smoothstep(.008,.062+.35*filterWidth,joint))*soft;
      float runOff=patina(run*vec2(56.,.86));
      float wet=gardenWeather.y*(.53+.30*runOff+.17*age);
      float depthFold=upper?.043:.028;
      float nearLine=gardenRay.x<0.?dFold:rollBasis.y-dFold;
      float projected=min(.43,depthFold*abs(gardenRay.x)/max(.08,gardenRay.y));
      float blocked=(1.-smoothstep(projected-filterWidth,projected+filterWidth,nearLine))*soft;
      if(!upper&&!porch){contact=0.;blocked=0.;}
      diffuseColor.rgb*=vec3(.89,.96,1.06)*(.76+.13*seed+.31*age+.075*runOff)*(1.-.31*contact-.22*wet);
      roughnessFactor=mix(.55+.23*age+.067*seed,.235,wet);
    `).replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      // The slight bow in each pan redirects a strip of reflected sky as
      // the camera travels across the roof. Filter out the subpixel folds.
      float bow=(.061+.033*seed)*sin(6.283185*panel+.78*age);
      vec3 tilt=vec3(bow+.051*(runOff-.5),0.,.065*(age-.5))*soft;
      normal=normalize(normal+(viewMatrix*vec4(tilt,0.)).xyz);
    `).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      reflectedLight.directDiffuse*=1.-.57*blocked;
      reflectedLight.directSpecular*=1.-.8*blocked;
      vec3 R=reflect(-normalize(vViewPosition),normal);
      vec3 reflected=inverseTransformDirection(R,viewMatrix);
      float glint=pow(max(0.,dot(reflected,gardenRay)),mix(18.,70.,wet));
      float skyWeight=smoothstep(-.1,.61,reflected.y);
      float open=porch?smoothstep(-.18,.85,reflected.z):1.;
      reflectedLight.indirectSpecular+=(1.-.74*contact)*open*skyWeight*
        (gardenSky*gardenAmbient*(.046+.11*wet)+gardenSun*gardenSunPower*glint*(.17+.49*wet)*(1.-blocked));
    `);
  };

  // One reflection sample per window fragment. Schlick reflectance changes with the viewing
  // angle. The close soffit and paving intercept reflected rays before the distant tree line.
  const windowMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...daylight.uniforms,environs:{value:panorama},halfWidth:{value:w},
      porticoView:{value:null},porticoDepth:{value:null},porticoWeight:{value:0},foyerWeight:{value:0},
      porticoDepthScale:{value:1},porticoEye:{value:new T.Vector3()},
      porticoSize:{value:new T.Vector4(w+.18,4,depth+.20,.16)}},
    vertexShader:`attribute vec4 lip; varying vec4 trim; varying vec3 localPoint;varying vec3 worldPoint;varying vec3 paneNormal;
      void main(){trim=lip;paneNormal=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);worldPoint=p.xyz;
      localPoint=worldPoint-vec3(0.,0.,${depth.toFixed(4)});
      gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:gardenShader+profiles+`uniform sampler2D environs;uniform float halfWidth;
      varying vec3 localPoint;varying vec3 worldPoint;varying vec3 paneNormal;
      uniform sampler2D porticoView,porticoDepth;
      uniform vec3 porticoEye;
      uniform float porticoWeight,foyerWeight,porticoDepthScale;
      uniform vec4 porticoSize;
      // Reproject a point on a reflected ray into the most recent capture.
      // The foyer and forecourt share a single target with opposite bases.
      vec2 porticoUV(vec3 hit,float orientation){
        vec3 delta=hit-porticoEye;
        vec2 clip=porticoEye.xy+delta.xy*abs(porticoSize.z-porticoEye.z)/max(.01,orientation*delta.z);
        return vec2(.5-.5*orientation*clip.x/porticoSize.x,(clip.y+porticoSize.w)/porticoSize.y);
      }
      vec4 entranceReflection(vec3 ray,vec3 eye,float incidence,float orientation){
        // The sliding doors are offset from the fixed panels. Use the
        // captured depth for their parallax as well as motion between frames.
        float range=orientation>0.?13.:7.;
        if(ray.y<-.02)range=min(range,worldPoint.y/-ray.y);
        if(ray.y>.02)range=min(range,max(.01,(3.62-worldPoint.y)/ray.y));
        vec2 st=porticoUV(worldPoint+ray*range,orientation);
        float nearZ=abs(porticoSize.z-porticoEye.z);
        float depth=texture2D(porticoDepth,st).r;
        float distanceZ=nearZ/max(.001,1.-depth*porticoDepthScale);
        float hitT=(distanceZ-orientation*(worldPoint.z-porticoEye.z))/max(.03,orientation*ray.z);
        vec2 uvR=porticoUV(worldPoint+ray*clamp(hitT,.01,160.),orientation);
        vec2 fade=smoothstep(vec2(.0),vec2(.028),min(uvR,1.-uvR));
        vec2 bend=trim.xy/max(vec2(.01),trim.xy+trim.zw)-.5;
        uvR+=bend*(1.-4.*bend.yx*bend.yx)*vec2(.0014,.004);
        // Ghost image from a second interface, separated by 10 mm of
        // laminate. Snell refraction limits the displacement at oblique angles.
        float travel=.020*inversesqrt(1.52*1.52-1.+incidence*incidence);
        vec2 shift=vec2(-orientation*eye.x,eye.y)*travel/vec2(2.*porticoSize.x,porticoSize.y);
        vec3 image=mix(texture2D(porticoView,uvR).rgb,texture2D(porticoView,uvR+shift).rgb,.21*incidence);
        return vec4(image,fade.x*fade.y);
      }
      void main(){
        vec3 sight=normalize(cameraPosition-worldPoint);
        float incidence=clamp(abs(dot(sight,normalize(paneNormal))),0.,1.);
        float fresnel=.045+.955*pow(1.-incidence,5.);
        // Small deviations in large laminated panes disturb reflections while keeping the interior legible.
        vec3 n=normalize(paneNormal+vec3(.0021*sin(localPoint.x*3.4+localPoint.y),.0017*cos(localPoint.y*3.2),0.));
        vec3 r=reflect(-sight,n);
        vec3 panoramaRay=vec3(-.407*r.x+.913*r.z,r.y,-.913*r.x-.407*r.z);
        vec2 uv=vec2(fract(atan(panoramaRay.z,-panoramaRay.x)/6.283185+.99999),asin(clamp(panoramaRay.y,-1.,1.))/3.141593+.5);uv=crownRay(uv);
        vec3 garden=gardenRadiance(texture2D(environs,uv).rgb,r,uv);
        vec3 reflected=garden*vec3(.88,.99,1.05)+vec3(.009,.017,.023);
        float left=-halfWidth-8.25,right=halfWidth+2.05,slope=0.;
        if(r.y-slope*r.x>.001){
          float t=(4.72+slope*(localPoint.x-left)-localPoint.y)/(r.y-slope*r.x);
          vec3 p=localPoint+r*t;float depth=p.z-.34*p.x-.64;
          if(t>0. && ((p.x>left-.32 && p.x<right+.32 && depth> -5.52 && depth<.32) || (abs(p.x)<5.46 && p.z>0. && p.z<3.62)))
            reflected=vec3(.13,.114,.081)*(.8+.20*smoothstep(.002,.008,abs(fract(depth/.205+.5)-.5)*.205));
        }
        if(r.y<-.008){
          vec3 p=localPoint-r*localPoint.y/r.y;
          float middle=.28-2.65*smoothstep(1.,14.,p.z);
          float spread=4.86-2.23*smoothstep(1.,8.,p.z);
          if(p.z>.03 && p.z<32. && abs(p.x-middle)<spread*.5)
            reflected=mix(reflected,vec3(.20,.185,.151),.60);
        }
        float shade=smoothstep(0.,.39,trim.w);
        float alpha=clamp(.14+.87*fresnel+(1.-incidence)*.18,.10,.93);
        reflected*=.62+.38*shade;
        reflected+=vec3(.006,.013,.011)*(1.-incidence);
        bool entrance=abs(worldPoint.z-porticoSize.z)<.13;
        bool movingLeaf=entrance && localPoint.z<.18;
        vec3 dusk=mix(vec3(1.),vec3(.47,.47,.48),gardenNight);
        vec3 finish=reflected*dusk;
        if(entrance && sight.z>0.){
          if(porticoWeight>0.){
            vec4 live=entranceReflection(r,sight,incidence,1.);
            finish=mix(finish,live.rgb*vec3(.93,1.,1.03),live.a*porticoWeight);
          }
          alpha=clamp(.143+fresnel*.86+.096*(1.-incidence),.12,.91);
          alpha*=1.-gardenNight*.31;
        }else if(dot(sight,paneNormal)<0.){
          finish=mix(vec3(.16,.125,.089),vec3(.67,.72,.71),smoothstep(-.1,.70,r.y))*dusk;
          alpha=.036+.67*fresnel;
          if(entrance && foyerWeight>0.){
            vec4 room=entranceReflection(r,sight,incidence,-1.);
            float amount=room.a*foyerWeight;
            finish=mix(finish,room.rgb*vec3(.93,1.,.986),amount);
            // An illuminated room is easier to see in the dark garden.
            // The transmitted view must remain readable during daylight.
            float twoFaces=2.*fresnel/(1.+fresnel);
            alpha=mix(alpha,min(.79,.061+twoFaces+.16*gardenNight),amount);
          }
        }
        if(movingLeaf && abs(worldPoint.x)>2.4)alpha*=.44;
        if(movingLeaf){
          // Etch the safety bands into the glass. Narrow beads and seals
          // travel with the leaf, without extra transparent box faces.
          float d=min(min(trim.x,trim.z),min(trim.y,trim.w));
          float edge=rimLine(d,.008);
          float rail=rimLine(abs(d-.011),.0016);
          float etch=rimLine(abs(abs(worldPoint.y-1.145)-.025),.0055);
          // Screen-printed dots between the etched lines. Fade the
          // subpixel pattern before it can shimmer in a distant view.
          vec2 mark=vec2(trim.x,worldPoint.y-1.145);
          vec2 aaMark=fwidth(mark);
          float fadeMark=1.-smoothstep(.003,.013,max(aaMark.x,aaMark.y));
          float radiusMark=.0036+.003*(1.-smoothstep(.0,.34,min(trim.x,trim.z)));
          mark.x=mod(mark.x,.028)-.014;
          etch=max(etch,fadeMark*rimLine(length(mark),radiusMark));
          finish=mix(finish,vec3(.014,.016,.014),edge)+rail*vec3(.16,.152,.137);
          finish=mix(finish,vec3(.51,.49,.41)*(.95-.60*gardenNight),.78*etch);
          gl_FragColor=vec4(finish,mix(alpha,.97,max(edge,.59*etch)));
        }else gl_FragColor=sealProfile(finish,alpha,incidence,gardenSky);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  materials.push(windowMaterial);

  // The opaque pieces are merged per finish. Keep glazing in its own transparent draw so
  // the light court beyond the glass remains visible from the garden.
  const opaque=new Map();
  function geometryData(){return {p:[],n:[],lip:[],index:[]};}
  function polygon(data,points){
    const a=new T.Vector3(...points[0]),b=new T.Vector3(...points[1]),c=new T.Vector3(...points[2]);
    const normal=b.sub(a).cross(c.sub(a)).normalize(),start=data.p.length/3;
    const v=points.map(p=>new T.Vector3(...p));
    for(const p of v){
      data.p.push(p.x,p.y,p.z);data.n.push(normal.x,normal.y,normal.z);
      for(const i of [3,0,1,2]){
        const axis=v[(i+1)%4].clone().sub(v[i]).normalize();
        data.lip.push(p.clone().sub(v[i]).cross(axis).length());
      }
    }
    for(let i=1;i<points.length-1;i++)data.index.push(start,start+i,start+i+1);
  }
  function piece(mat){if(!opaque.has(mat))opaque.set(mat,geometryData());return opaque.get(mat);}
  function block(mat,x,y,z,width,height,thickness){
    const geo=new T.BoxGeometry(width,height,thickness);
    const list=piece(mat),base=list.p.length/3;
    const {position,normal}=geo.attributes;
    for(let i=0;i<position.count;i++){
      const side=normal.getX(i)!==0,flat=normal.getY(i)!==0;
      const u=side?position.getZ(i):position.getX(i),v=flat?position.getZ(i):position.getY(i);
      const halfU=.5*(side?thickness:width),halfV=.5*(flat?thickness:height);
      list.lip.push(halfU+u,halfV+v,halfU-u,halfV-v);
    }
    geo.translate(x,y,z);
    list.p.push(...geo.attributes.position.array);list.n.push(...geo.attributes.normal.array);
    for(const index of geo.index.array)list.index.push(base+index);
    geo.dispose();
  }
  function mesh(name,data,mat){
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(data.p,3));
    g.setAttribute("lip",new T.Float32BufferAttribute(data.lip,4));
    g.setAttribute("normal",new T.Float32BufferAttribute(data.n,3));g.setIndex(data.index);g.computeBoundingSphere();
    const object=new T.Mesh(g,mat);object.name=name;group.add(object);return object;
  }
  const glass=geometryData();
  const pane=(left,right,bottom,topL,topR,z)=>polygon(glass,
    [[left,bottom,z],[right,bottom,z],[right,topR,z],[left,topL,z]]);
  // Gallery glazing stops at either side of the open 4.8 m garden passage.
  const sideStart=2.40,sideEnd=w-.36,sill=.10,head=3.64;
  for(const side of [-1,1]){
    const low=side<0?-sideEnd:sideStart,high=side<0?-sideStart:sideEnd;
    const bays=Math.max(1,Math.round((high-low)/1.65));
    for(let i=0;i<bays;i++){
      const l=low+(high-low)*i/bays,r=low+(high-low)*(i+1)/bays;
      pane(l+.022,r-.022,sill+.042,head-.041,head-.041,.199);
    }
    // The narrow exterior pressure cap, bead and sill shed read against the reflected garden.
    for(let i=0;i<=bays;i++){
      const x=low+(high-low)*i/bays;
      block(metal,x,(sill+head)/2,.259,.034,head-sill-.023,.021);
    }
    block(flashing,(low+high)/2,sill+.035,.273,high-low,.014,.054);
  }

  // Flat roof over the perimeter gallery; the central light court is open to the sky.
  // The larger cut-out meets the splayed stone lining below its top lip.
  const zFront=.14,zEnd=-2*depth-.05,roofHeight=4.34;
  const frontOfCourt=-.10-depth,backOfCourt=-5.39-depth,clearance=2.84;
  const parapet=finish({color:0x5a5d55,roughness:.86});
  block(parapet,0,4.124,zFront-.07,2*w+.08,.65,.20);
  block(flashing,0,4.46,zFront-.085,2*w+.13,.023,.26);
  block(lead,0,3.80,zFront+.028,2*w+.05,.012,.041);
  function roofDeck(left,right,back,front){
    if(front<=back || right<=left)return;
    polygon(piece(roof),[[left,roofHeight,front],[right,roofHeight,front],
      [right,roofHeight,back],[left,roofHeight,back]]);
  }
  roofDeck(-w,w,frontOfCourt,zFront);
  roofDeck(-w,-clearance,backOfCourt,frontOfCourt);
  roofDeck(clearance,w,backOfCourt,frontOfCourt);
  // Standing seams around the light well terminate against its continuous upstand.
  for(let i=-9;i<=9;i++){
    const x=i*.59,stop=Math.abs(x)<clearance?frontOfCourt:backOfCourt;
    block(flashing,x,roofHeight+.017,(stop+zFront)*.5,.022,.039,zFront-stop-.04);
  }
  for(const side of [-1,1]){
    block(lead,side*clearance,4.36,(frontOfCourt+backOfCourt)/2,.052,.064,frontOfCourt-backOfCourt);
  }
  block(lead,0,4.36,frontOfCourt,2*clearance,.064,.06);
  // The upper gallery is lifted clear of the recessed ground-floor glazing.
  // Its black folded fascia and pale concrete blades stay distinct in silhouette.
  const pavilion=pavilionProfile(w), back=pavilion.depth;
  const {left:L,right:R,base:low,top,face}=pavilion;
  const black=finish({color:0x262a29,metalness:.36,roughness:.48});
  const edge=finish({color:0x363c3c,metalness:.40,roughness:.44});
  folded(black);folded(edge);
  const soffit=finish({color:0x767566,roughness:.86});
  if(timberTexture)soffit.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:timberTexture};
    shader.vertexShader="varying vec3 soffitPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nsoffitPoint=position;");
    shader.fragmentShader="varying vec3 soffitPoint;uniform sampler2D grain;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec3 axis=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
      vec2 deck=vec2(soffitPoint.x,soffitPoint.z-.34*soffitPoint.x);
      if(axis.y<.5)deck=vec2(axis.x>.62?soffitPoint.z:soffitPoint.x,soffitPoint.y);
      float board=floor(deck.y/.205+.5);
      float shift=fract(sin(mod(board,23.)*8.81)*475.137);
      vec2 cut=deck.yx*vec2(1.14,.35);
      vec2 wood=cut+vec2(shift*2.1,shift);
      vec3 grainValue=textureGrad(grain,wood,dFdx(cut),dFdy(cut)).rgb;
      float end=abs(fract(deck.x/3.1+shift+.5)-.5)*3.1;
      float joint=abs(fract(deck.y/.205+.5)-.5)*.205;
      float edge=min(joint,end),aa=max(.001,fwidth(deck.y));
      float relief=smoothstep(max(.0,.003-aa),.003+aa,edge);
      diffuseColor.rgb=(vec3(.158,.118,.076)+grainValue*.65)*(.85+.28*shift)
        *(1.-.67*(1.-relief)*min(1.,.006/aa));`);
  };
  const inside=finish({color:0x685849,roughness:.78});

  function strip(mat,a,b,ruleA,ruleB) {
    mat.side=T.DoubleSide;
    polygon(piece(mat),[ruleA(a),ruleA(b),ruleB(b),ruleB(a)]);
  }
  // Solid rails follow the oblique glass line. The narrow reveals and
  // end grain remain visible on a descending or side-on approach.
  function rail(mat,left,right,front,rear,lower,upper) {
    const point=(x,d,h)=>[x,h(x),face(x)+d];
    for(const d of [front,rear])strip(mat,left,right,x=>point(x,d,lower),x=>point(x,d,upper));
    for(const h of [lower,upper])strip(mat,left,right,x=>point(x,front,h),x=>point(x,rear,h));
    for(const x of [left,right])strip(mat,front,rear,d=>point(x,d,lower),d=>point(x,d,upper));
  }
  // Porch deck above the original 3.938 m fascia. Its 1:72 fall terminates
  // in a recessed slot rather than at the leading edge over the visitor.
  const porchZ=z=>3.999-z/72;
  const pan=(x,z,h=0)=>[x,porchZ(z)+h,z];
  strip(roof,-porchHalf,porchHalf,x=>pan(x,3.49),x=>pan(x,.026));
  for(let i=1;i<20;i++){
    const x=-porchHalf+i*porchPitch;
    strip(edge,.046,3.48,z=>pan(x-.011,z),z=>pan(x-.004,z,.028));
    strip(flashing,.046,3.48,z=>pan(x-.004,z,.028),z=>pan(x+.004,z,.028));
    strip(edge,.046,3.48,z=>pan(x+.004,z,.028),z=>pan(x+.011,z));
  }
  for(const x of [-porchHalf,porchHalf]){
    strip(edge,.026,3.49,z=>[x,3.926,z],z=>pan(x,z,.032));
    strip(flashing,.026,3.49,z=>pan(x-.021,z,.032),z=>pan(x+.021,z,.032));
  }
  for(const z of [.026,3.49])strip(edge,-porchHalf,porchHalf,x=>[x,3.928,z],x=>pan(x,z));
  block(black,0,3.943,3.544,11.18,.007,.097);
  block(edge,0,3.944,3.603,11.208,.035,.022);
  for(let i=-9;i<=9;i++)block(flashing,i*porchPitch,3.954,3.544,.014,.005,.105);
  // A recessed hinoki frieze and extended storm cap return over the
  // projecting stone blades. Leave the original entrance and lamps clear.
  block(soffit,0,3.817,3.623,11.254,.129,.019);
  block(black,0,3.935,3.687,11.54,.071,.20);
  block(flashing,0,3.970,3.776,11.57,.018,.036);
  for(const side of [-1,1]){
    block(black,side*5.70,3.935,1.841,.14,.071,3.48);
    block(soffit,side*5.637,3.821,1.876,.035,.137,3.47);
  }
  const roofAt=(x,z)=>top(x)-.018*z;
  // Two thin roof folds overhang the curtain wall on three sides.
  for(const [baseFn,thickness,projection,skin] of [[low,.32,.68,soffit],[roofAt,.16,overhang,soffit]]){
    const left=L-projection,right=R+projection,rear=-back-projection,front=projection;
    const point=(x,z,dy=0)=>[x,baseFn(x,z)+dy,face(x)+z];
    strip(skin,left,right,x=>point(x,front),x=>point(x,rear));
    const high=baseFn===roofAt;
    strip(high?roof:black,left,right,x=>point(x,front,thickness),x=>point(x,rear,thickness));
    if(high){
      // A continuous fall and folded seams follow the skewed plan of the lifted bar.
      // Short projected rafter ends and a double reveal under the edge.
      // Cut every face in local roof coordinates so the skew is preserved.
      for(const sign of [-1,1]){
        const lip=sign>0?front:rear,heel=lip-sign*.26;
        strip(black,left,right,x=>point(x,lip,-.043),x=>point(x,lip,0));
        strip(black,left,right,x=>point(x,lip,-.043),x=>point(x,heel,-.043));
        strip(soffit,left,right,x=>point(x,heel,-.141),x=>point(x,heel,-.043));
        strip(soffit,left,right,x=>point(x,heel,-.141),x=>point(x,heel-sign*.134,-.141));
        strip(soffit,left,right,x=>point(x,heel-sign*.134,-.141),x=>point(x,heel-sign*.134,0));
        const end=heel-sign*.14,start=lip-sign*(projection-.075);
        for(let i=1;i<folds;i++){
          const x=upperLeft+i*upperPitch;
          strip(soffit,x-.043,x+.043,u=>point(u,end,-.104),u=>point(u,start,-.104));
          for(const dx of [-.043,.043])
            strip(soffit,start,end,z=>point(x+dx,z,-.104),z=>point(x+dx,z,0));
          strip(soffit,x-.043,x+.043,u=>point(u,start,-.104),u=>point(u,start,0));
        }
      }
      for(let i=0;i<=folds;i++){
        const x=left+.02+(right-left-.04)*i/folds;
        const lip=(u,v)=>[x+u,roofAt(x+u,v)+thickness+.043,face(x+u)+v];
        strip(edge,rear,front,v=>point(x-.014,v,thickness),v=>lip(0,v));
        strip(edge,rear,front,v=>lip(0,v),v=>point(x+.014,v,thickness));
      }
      for(const end of [front,rear])strip(flashing,left,right,x=>point(x,end,thickness),x=>point(x,end,thickness+.053));
    }
    strip(edge,left,right,x=>point(x,front),x=>point(x,front,thickness));
    strip(black,left,right,x=>point(x,rear),x=>point(x,rear,thickness));
    for(const x of [left,right])polygon(piece(black),[point(x,rear),point(x,front),point(x,front,thickness),point(x,rear,thickness)]);
  }
  // The deep timber edge and thin zinc drip turn the full gallery.
  // A shaded break separates the projecting sill from the upper glass.
  for(const side of [-1,1]){
    const lip=side>0?.68:-back-.68;
    rail(soffit,L-.68,R+.68,lip+side*.012,lip-side*.017,()=>4.764,()=>4.929);
    strip(flashing,L-.69,R+.69,x=>[x,5.019,face(x)+lip+side*.028],x=>[x,5.063,face(x)+lip+side*.028]);
    strip(flashing,L-.69,R+.69,x=>[x,5.063,face(x)+lip+side*.028],x=>[x,5.063,face(x)+lip-side*.083]);
  }
  for(const x of [L,R]){
    const side=x===L?-1:1;
    block(soffit,x+side*.69,4.847,face(x+side*.69)-back/2,.022,.165,back+1.378);
    block(soffit,x+side*(overhang-.26),top(x+side*(overhang-.26))-.078,face(x+side*(overhang-.26))-back/2,.11,.15,back+2*overhang-.54);
  }
  // The eastern return contains a structural core from grade to the roof.
  // It overlaps the occupied ground-floor wing and supports the rear of the gallery.
  const core=finish({color:0x46504d,roughness:.80});
  core.side=T.DoubleSide;
  // Keep the core outside the finished east wall and the entrance pier.
  const cL=w+.07,cR=R-.08,coreFace=-3.18,coreRear=-back+.05;
  for(const offset of [coreFace,coreRear]){
    strip(core,cL,cR,x=>[x,.0,face(x)+offset],x=>[x,roofAt(x,offset),face(x)+offset]);
    strip(black,cL,cR,x=>[x,low(x)-.012,face(x)+offset+.008],x=>[x,low(x)+.012,face(x)+offset+.008]);
  }
  for(const x of [cL,cR]){
    polygon(piece(core),[[x,0,face(x)+coreRear],[x,0,face(x)+coreFace],
      [x,roofAt(x,coreFace),face(x)+coreFace],[x,roofAt(x,coreRear),face(x)+coreRear]]);
  }
  // The lower eastern wing turns the corner in glass and merges into the end core.
  const ex=w+.07,er=w+4.87,ez=-.71,eb=-4.50,eh=3.64;
  block(inside,(ex+er)/2,eh/2,eb,er-ex,eh,.18);
  block(black,(ex+er)/2,eh+.09,(ez+eb)/2,er-ex+.20,.18,ez-eb+.22);
  block(roof,(ex+er)/2,eh+.193,(ez+eb)/2,er-ex+.14,.028,ez-eb+.15);
  for(let i=0;i<=8;i++)block(flashing,ex+.6*i,eh+.224,(ez+eb)/2,.02,.042,ez-eb+.14);
  block(soffit,(ex+er)/2,.065,(ez+eb)/2,er-ex,.13,ez-eb);
  block(metal,er-.024,eh/2,eb,.07,eh,.071);
  for(let i=0;i<3;i++){
    const xa=ex+(er-ex)*i/3,xb=ex+(er-ex)*(i+1)/3;
    pane(xa+.017,xb-.017,.13,eh-.04,eh-.04,ez);
    block(metal,xa,eh/2,ez+.014,.034,eh,.055);
  }
  for(let i=0;i<2;i++){
    const za=eb+(ez-eb)*i/2,zb=eb+(ez-eb)*(i+1)/2;
    polygon(glass,[[er,.13,zb-.02],[er,.13,za+.02],[er,eh-.04,za+.02],[er,eh-.04,zb-.02]]);
    block(metal,er,eh/2,zb,.06,eh,.035);
  }
  // Two continuous downstand beams run directly over the concrete blades,
  // tying the floor deck to the rear occupied wing instead of a floating gap.
  for(const z of [-.96,-3.72]){
    const facePoint=(x,offset,dy)=>[x,low(x)+dy,face(x)+z+offset];
    strip(edge,L+.20,R-.20,x=>facePoint(x,.14,-.23),x=>facePoint(x,.14,.018));
    strip(black,L+.20,R-.20,x=>facePoint(x,-.14,-.23),x=>facePoint(x,.14,-.23));
    strip(inside,L+.20,R-.20,x=>facePoint(x,-.14,.018),x=>facePoint(x,-.14,-.23));
    for(const x of [L+.20,R-.20])polygon(piece(black),[facePoint(x,-.14,-.23),facePoint(x,.14,-.23),facePoint(x,.14,.018),facePoint(x,-.14,.018)]);
  }
  strip(inside,-w,w,x=>[x,3.96,face(x)-back+.18],x=>[x,low(x)+.08,face(x)-back+.18]);
  // The ground-floor gallery sits deeper under the left cantilever; its end
  // wall, rear wall and dark window band are visible through the colonnade.
  const gx=L+1.30,gr=-w+.08,gz=face(gx)-1.20,gh=3.62;
  block(inside,(gx+gr)/2,gh/2,gz-1.46,gr-gx,gh,.18);
  block(inside,gx+.06,gh/2,gz-.72,.12,gh,1.55);
  block(inside,gr-.06,gh/2,gz-.72,.12,gh,1.55);
  block(black,(gx+gr)/2,gh+.06,gz-.68,gr-gx+.24,.14,1.84);
  for(let i=0;i<4;i++){
    const a=gx+(gr-gx)*i/4,b=gx+(gr-gx)*(i+1)/4;
    pane(a+.02,b-.02,.14,gh-.06,gh-.06,gz);
    block(metal,a,gh/2,gz+.025,.045,gh,.065);
  }
  // Reveal the back of the gallery through the protective coating.
  strip(inside,L,R,x=>[x,low(x)+.32,face(x)-back+.09],x=>[x,top(x)-.06,face(x)-back+.09]);
  const lantern=finish({color:0xbead91,roughness:.89});
  lantern.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,daylight.uniforms);
    shader.vertexShader="varying vec3 pane;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\npane=position;");
    shader.fragmentShader="varying vec3 pane;uniform float gardenNight;\n"+shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        float fade=clamp((pane.y-5.03)/(2.43+(pane.x+${(-L).toFixed(4)})*${(1.36/(R-L)).toFixed(6)}),0.,1.);
        float bay=.58+.42*cos((pane.x+${(-L).toFixed(4)})*${(Math.PI*26/(R-L)).toFixed(5)});
        float throwLight=exp(-6.*(1.-fade));
        float cove=exp(-95.*abs(fade-.96));
        float hem=exp(-48.*abs(fade-.029));
        float wash=.17*fade+bay*bay*throwLight+.96*cove+.28*hem;
        // Translucent paper behind the timber fins. Keep vertical ribs
        // reading as silhouettes near the sill, even in heavy cloud.
        float edgeFall=smoothstep(.0,.14,fade)*(1.-smoothstep(.88,1.,fade));
        diffuseColor.rgb*=.54+.40*fade;
        totalEmissiveRadiance+=vec3(.22,.179,.114)*edgeFall*(1.+gardenNight);
        totalEmissiveRadiance+=vec3(1.,.64,.32)*(.024+.64*gardenNight)*wash;

      `);
  };
  const bayWidth=(R-L)/13,from=L+bayWidth*4,to=L+bayWidth*10;
  for(const [a,b] of [[L,from],[to,R]])
    strip(lantern,a,b,x=>[x,low(x)+.31,face(x)-2.62],x=>[x,top(x),face(x)-2.62]);
  for(const [a,b] of [[L,from],[to,R]]){
    for(const [level,h] of [[5.19,.063],[5.83,.042],[5.95,.022]])
      rail(soffit,a,b,.327,.274,()=>level,()=>level+h);
    rail(black,a,b,.324,.267,x=>top(x)-.17,x=>top(x)-.094);
  }
  lightGallery(T,group,{pavilion,daylight,stone,finish,block,strip,metal,black});
  for(let i=0;i<=13;i++){
    const x=L+(R-L)*i/13;
    // Set the two end fins behind the return panes rather than across their faces.
    if(i>3 && i<11)continue;
    const setback=i===0?.118:i===13?-.118:0;
    block(black,x+setback,(top(x)+low(x)+.30)/2,face(x)-1.33,.061,top(x)-low(x)-.30,2.59);
  }
  const upperGlass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{...daylight.uniforms,sky:{value:panorama},frontView:{value:null},frontWeight:{value:0},
      frontDepth:{value:null},frontClip:{value:new T.Matrix4()},frontRange:{value:new T.Vector2()}},
    vertexShader:`attribute vec4 lip; varying vec4 trim; varying vec3 world;varying vec3 faceNormal;
    void main(){trim=lip;world=(modelMatrix*vec4(position,1.)).xyz;faceNormal=normalize(mat3(modelMatrix)*normal);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:gardenShader+profiles+`uniform sampler2D sky,frontView,frontDepth;uniform float frontWeight;
    uniform mat4 frontClip;uniform vec2 frontRange;
    varying vec3 world;varying vec3 faceNormal;
    vec3 glazeSeed(vec2 p){
      vec3 r=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      r+=dot(r,r.yzx+33.33);
      return fract((r.xxy+r.yzz)*r.zyx);
    }
    // Movement follows gravity on each upright unit. Short beads collect
    // in place, larger drops run down their own paths leaving a fine trail.
    vec3 rivulet(vec2 point,vec2 cell,float aa,bool run){
      vec2 xy=point/cell;
      vec3 rand=glazeSeed(floor(xy));
      float f=fract(parkWind.w*(run?.27:.15)*(.58+.88*rand.z)+rand.x);
      float t=smoothstep(.13,.92,f);
      vec2 center=.18+.64*rand.xy;
      if(run){
        center.y=.88-.76*t;
        center.x+=.037*sin(t*9.+rand.z*14.);
      }
      float size=(run?.0059:.0031)*(.63+rand.y*.61);
      vec2 delta=(fract(xy)-center)*cell/vec2(size,run?1.64*size:size);
      float blur=clamp(aa/size,.04,1.3);
      float fade=smoothstep(.0,.18,f)*(1.-smoothstep(.74,.98,f));
      float bead=(1.-smoothstep(max(0.,1.-blur),1.+blur,length(delta)))*min(1.,size/aa);
      float tail=run && delta.y>0.?exp(-abs(delta.x)*1.95-delta.y*.18)*smoothstep(0.,.33,t):0.;
      return vec3(delta*bead+vec2(delta.x*.47*tail,0.),bead+.50*tail)*fade;
    }
    void main(){
      vec3 eye=normalize(cameraPosition-world);vec3 n=normalize(faceNormal);
      float pane=floor((world.x+${(-L).toFixed(4)})/${((R-L)/13).toFixed(5)});
      vec2 paneUV=vec2(trim.x,trim.y)/max(vec2(.001),trim.xy+trim.zw);
      vec2 localBend=2.*paneUV-1.;
      vec2 bow=.0039*localBend*(1.-localBend.yx*localBend.yx);
      float ripple=sin(world.x*3.71+world.y*1.12+pane*9.17);
      float rim=min(min(trim.x,trim.z),min(trim.y,trim.w));
      float wet=gardenWeather.y*smoothstep(.025,.097,rim)*smoothstep(.12,1.19,trim.w);
      vec3 film=vec3(0.);
      if(gardenWeather.y>.001){
        float aa=max(.0003,.39*length(fwidth(trim.xy)));
        vec2 p=vec2(trim.x+2.31*pane,world.y);
        p.x+=.018*parkWind.x*world.y;
        film=wet*(rivulet(p,vec2(.038,.054),aa,false)+rivulet(p,vec2(.072,.265),aa,true));
      }
      vec3 tangent=vec3(n.z,0.,-n.x);
      vec2 slopes=bow+.00155*ripple+vec2(.003*sin(pane*11.86+world.y*.65),.003*cos(pane*3.12));
      slopes+=.14*film.xy;
      n=normalize(n+slopes.x*tangent+vec3(0.,slopes.y,0.));
      vec3 r=reflect(-eye,n);vec2 local=mat2(-.407,-.913,.913,-.407)*r.xz;
      vec2 uv=vec2(fract(atan(local.y,-local.x)/6.283185),asin(clamp(r.y,-1.,1.))/3.141593+.5);uv=crownRay(uv);
      vec3 exterior=gardenRadiance(texture2D(sky,uv,.48).rgb,r,uv);
      float grazing=pow(max(0.,1.-abs(dot(n,eye))),3.);
      if(frontWeight>0. && abs(world.z-.34*world.x-${(depth+.64).toFixed(3)})<.025){
        // Keep the captured clip transform and depth in lockstep when
        // motion is faster than the mirror refresh. A near tree and the
        // far sky then move by different amounts as the viewer walks.
        vec4 origin=frontClip*vec4(world,1.),dir=frontClip*vec4(r,0.);
        // Sample depth on the pane first. A nearby jamb must stay
        // attached to its mullion even if the reflected sky is far away.
        vec2 approx=.5+.5*origin.xy/max(.01,origin.w);
        float dist=frontRange.x/max(.001,1.-texture2D(frontDepth,approx).r*frontRange.y);
        vec4 q=origin+dir*clamp((dist-origin.w)/max(.025,dir.w),.01,185.);
        vec2 st=.5+.5*q.xy/max(.01,q.w);
        // Fade to the planar ray at discontinuities where a long ray
        // would fetch the edge of a near jamb from the depth image.
        float zNext=frontRange.x/max(.001,1.-texture2D(frontDepth,st).r*frontRange.y);
        st=mix(approx,st,smoothstep(.22,1.3,zNext-frontRange.x));
        vec2 clear=smoothstep(vec2(.0),vec2(.011),min(st,1.-st));
        vec2 ghost=vec2(dot(eye,tangent),-eye.y)*vec2(.001,.006);
        vec3 image=mix(texture2D(frontView,st).rgb,texture2D(frontView,st+ghost).rgb,.13);
        exterior=mix(exterior,image,frontWeight*clear.x*clear.y);
      }
      float incidence=clamp(abs(dot(n,eye)),0.,1.);
      float value=dot(exterior,vec3(.21,.72,.07));
      float headShade=exp(-trim.w*2.30);
      float footShade=exp(-trim.y*12.);
      float cloud=mix(.82,1.,gardenAmbient);
      vec3 coated=vec3(.006,.012,.014)+min(value,.82)*vec3(.026,.046,.050)
        +exterior*mix(vec3(.23,.276,.302),vec3(.54,.60,.63),grazing);
      coated*=.91+.06*sin(88.*pane)+.08*smoothstep(5.,7.6,world.y);
      coated*=1.-.44*headShade-.31*footShade;
      float windowBay=step(3.5,pane)*step(pane,9.5)*step(.82,faceNormal.z);
      float alpha=mix(.59,.34,gardenNight)+.21*grazing-windowBay*(.255-.073*gardenNight)*(1.-grazing);
      coated*=1.+windowBay*.14;
      float sunDisc=pow(clamp(dot(gardenRay,r),0.,1.),540.);
      coated+=gardenSun*gardenSunPower*sunDisc*(.29+.79*grazing)*(1.-.92*headShade);
      float trail=clamp(film.z,0.,1.);
      coated=mix(coated,exterior*vec3(.53,.69,.78),.13*wet);
      coated+=gardenSky*gardenAmbient*(.06+.37*max(0.,film.y))*trail;
      alpha=clamp(alpha+.041*wet+.092*trail,0.,.965);
      gl_FragColor=sealProfile(coated*cloud,alpha,incidence,gardenSky);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  materials.push(upperGlass);
  const upperPanes=geometryData(), bays=13, rows=1;
  for(let i=0;i<bays;i++){
    const a=L+(R-L)*i/bays,b=L+(R-L)*(i+1)/bays;
    const h=(x,t)=>low(x)+.30+(top(x)-low(x)-.30)*t;
    for(let j=0;j<rows;j++){
      const z=i%4===1?.010:0;
      // Trim in the plane of the glazing. Narrowing x alone steepens
      // the specular normal of every pane, displacing reflected mullions.
      const u=a+.017,v=b-.017;
      polygon(upperPanes,[[u,h(u,j/rows)+.013,face(u)+z],[v,h(v,j/rows)+.013,face(v)+z],
        [v,h(v,(j+1)/rows)-.013,face(v)+z],[u,h(u,(j+1)/rows)-.013,face(u)+z]]);
      if(j>0)strip(black,a,b,x=>[x,h(x,j/rows)-.013,face(x)+.019],x=>[x,h(x,j/rows)+.013,face(x)+.019]);
    }
    block(black,a,(top(a)+low(a)+.30)/2,face(a)+.037,.046,top(a)-low(a)-.30,.135);
    // The garden path also sees the north face of the glazed pavilion.
    // Seal its sloping head and return the mullions around the corner.
    const rear=(x,high)=>[x,high?roofAt(x,-back):low(x)+.32,face(x)-back];
    polygon(upperPanes,[rear(b,false),rear(a,false),rear(a,true),rear(b,true)]);
    const rearH=roofAt(a,-back)-low(a)-.32;
    block(edge,a,low(a)+.32+rearH/2,face(a)-back-.023,.054,rearH,.136);
  }
  for(const x of [L,R]){
    for(let j=0;j<rows;j++){
      const bottom=low(x)+.30+(top(x)-low(x)-.30)*j/rows;
      const high=low(x)+.30+(top(x)-low(x)-.30)*(j+1)/rows;
      polygon(upperPanes,[[x,bottom+.011,face(x)],[x,bottom+.011,face(x)-back],
        [x,roofAt(x,-back),face(x)-back],[x,high,face(x)]]);
      block(black,x,bottom,face(x)-back/2,.04,.025,back);
    }
    for(let j=0;j<=3;j++){
      const z=-j*back/3,height=roofAt(x,z)-low(x)-.30;
      block(black,x,low(x)+.30+height/2,face(x)+z,.064,height,.047);
    }
  }
  const glazingBand=mesh("museum-lifted-glass-gallery",upperPanes,upperGlass);
  glazingBand.renderOrder=2;
  const glazing=mesh("museum-reflective-glazing",glass,windowMaterial);
  glazing.renderOrder=3;glazing.raycast=()=>{};
  for(const [mat,data] of opaque){
    mesh(mat===roof?"museum-roof-deck":mat===flashing?"museum-roof-flashing":mat===lead?"museum-roof-folds":"museum-window-caps",data,mat);
  }
  return group;
}

// One off-axis view covers the two tracks and both fixed lights. The eye is
// reflected behind the threshold, with its near clip just beyond the glass.
function porticoMirror(T,renderer,scene,facade,compact){
  const windows=facade.getObjectByName("museum-reflective-glazing");
  const doors=facade.parent.getObjectByName("portico-sliding-doors");
  const u=windows.material.uniforms,span=u.porticoSize.value;
  const bounds=new T.Box3(new T.Vector3(-span.x,0,span.z-.14),new T.Vector3(span.x,3.66,span.z+.01));
  const cam=new T.PerspectiveCamera();
  cam.name="entrance-glass-camera";cam.rotation.y=Math.PI;
  const lastEye=new T.Vector3();
  const width=compact?448:896;
  let target,last=-Infinity;
  function reset(){
    u.foyerWeight.value=u.porticoWeight.value=0;
    last=-Infinity;
  }
  renderer.domElement.addEventListener("webglcontextrestored",reset);
  function render(eye,frustum,now,defer){
    // The lobby culls the garden using the actual south/west apertures.
    // Its garden tour frustum is disabled while walking inside.
    const gap=eye.z-span.z,inside=gap<0,d=Math.abs(gap),dir=inside?-1:1;
    const foyer=inside && frustum===false && facade.parent.visible && Math.abs(eye.x)<5.85 && eye.y<4.65;
    const smooth=T.MathUtils.smoothstep;
    u.foyerWeight.value=foyer&&doors ? smooth(d,.2,.64)*(1-smooth(d,9,14)) : 0;
    u.porticoWeight.value=frustum && frustum.intersectsBox(bounds) && doors
      ? smooth(gap,.14,.64)*(1-smooth(gap,19,31))*(1-smooth(eye.y,6.8,11)) : 0;
    if(!u.porticoWeight.value && !u.foyerWeight.value)return false;
    const travel=lastEye.distanceToSquared(eye);
    if((lastEye.z-span.z)*gap>0 && travel<.0625 && Number.isFinite(last)){
      if(defer || now-last<(travel>.000256?(compact?75:34):265))return false;
    }
    if(!target){
      target=new T.WebGLRenderTarget(width,Math.round(width*span.y/(2*span.x)),{stencilBuffer:false});
      target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
      target.depthTexture.name="portico-depth";
      target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
      target.texture.name="portico-courtyard-view";
      target.texture.colorSpace=T.SRGBColorSpace;
    }
    cam.name=inside?"foyer-glass-camera":"entrance-glass-camera";
    cam.rotation.y=inside?0:Math.PI;
    cam.position.set(eye.x,eye.y,span.z-gap);
    cam.updateMatrixWorld();
    cam.near=d;cam.far=parkFar;
    cam.projectionMatrix.makePerspective(dir*eye.x-span.x,dir*eye.x+span.x,span.y-span.w-eye.y,-span.w-eye.y,d,parkFar);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const prior=renderer.getRenderTarget(),a=windows.visible,b=doors.visible;
    doors.visible=windows.visible=false;
    // The interior mirror projects *into* the foyer. The park beyond
    // its opaque back wall cannot contribute to that reflection.
    const exterior=facade.parent,visible=exterior.visible;
    if(foyer)exterior.visible=false;
    try{
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,cam);
      u.porticoDepth.value=target.depthTexture;
      u.porticoDepthScale.value=1-d/parkFar;
      u.porticoView.value=target.texture;
      u.porticoEye.value.copy(cam.position);
      lastEye.copy(eye);last=now;
    }finally{
      renderer.setRenderTarget(prior);windows.visible=a;doors.visible=b;exterior.visible=visible;
    }
    return true;
  }
  return {render,dispose(){
    renderer.domElement.removeEventListener("webglcontextrestored",reset);
    reset();target?.dispose();u.porticoView.value=u.porticoDepth.value=null;
  }};
}

// A cropped, off-axis view of the actual sky, moving crowns and garden.
// The camera looks out from behind the glass, clipped at the front skin.
// Only eye translation or changes in the garden require another capture.
export function canopyReflection(T,renderer,scene,facade,compact){
  const lower=porticoMirror(T,renderer,scene,facade,compact);
  const band=facade.getObjectByName("museum-lifted-glass-gallery");
  const u=band.material.uniforms;
  const centre=facade.getWorldPosition(new T.Vector3());
  centre.z+=.64;
  const normal=new T.Vector3(-.34,0,1).normalize(),along=new T.Vector3(normal.z,0,-normal.x);
  const scale=Math.hypot(1,.34);
  const camera=new T.PerspectiveCamera();
  camera.name="south-glass-camera";
  camera.rotation.y=Math.atan2(-normal.x,-normal.z);
  const width=compact?512:1024;
  const offset=new T.Vector3(),lastEye=new T.Vector3();
  const limits=new T.Box3().setFromObject(band);
  // The sloped roof and available façade width can vary with the venue.
  // Use the actual built extent for the off-axis capture. Looking down from
  // the gardens should reflect the forecourt and roof rather than sky foliage.
  const left=limits.min.x-centre.x,right=limits.max.x-centre.x;
  let target,last=-Infinity,oweUpper=false;
  function reset(){last=-Infinity;u.frontWeight.value=0;oweUpper=false;}
  renderer.domElement.addEventListener("webglcontextrestored",reset);
  function render(eye,view,now){
    offset.subVectors(eye,centre);
    const gap=offset.dot(normal);
    u.frontWeight.value=view && view.intersectsBox(limits)
      ? T.MathUtils.smoothstep(gap,.65,1.6)*(1-T.MathUtils.smoothstep(eye.y,22.,32.)) : 0;
    // Stagger the two captures while approaching the building. Each panel
    // keeps its last valid view, including during a slow mobile frame.
    const priority=oweUpper && u.frontWeight.value;
    const refreshed=lower.render(eye,view,now,priority);
    oweUpper=false;
    if(!u.frontWeight.value)return;
    const travel=lastEye.distanceToSquared(eye);
    if(Number.isFinite(last) && travel<.18){
      if(now-last<(travel>.0004?(compact?90:48):440))return;
      if(refreshed){oweUpper=true;return;}
    }
    if(!target){
      target=new T.WebGLRenderTarget(width,Math.round(width*3.94/((right-left)*scale)),{stencilBuffer:false});
      target.texture.name="south-glass-view";
      target.texture.colorSpace=T.SRGBColorSpace;
      target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
      target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
      target.depthTexture.name="south-glass-depth";
    }
    camera.position.copy(eye).addScaledVector(normal,-2*gap);
    camera.updateMatrixWorld();
    const x=offset.dot(along);
    camera.near=gap;camera.far=parkFar;
    camera.projectionMatrix.makePerspective(x-right*scale,x-left*scale,8.90-eye.y,4.96-eye.y,gap,parkFar);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const prior=renderer.getRenderTarget(),visible=band.visible;
    band.visible=false;
    try{
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
      u.frontView.value=target.texture;
      u.frontDepth.value=target.depthTexture;
      u.frontClip.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      u.frontRange.value.set(gap,1-gap/parkFar);
      lastEye.copy(eye);last=now;
    }finally{renderer.setRenderTarget(prior);band.visible=visible;}
  }
  return {render,dispose(){
    renderer.domElement.removeEventListener("webglcontextrestored",reset);
    reset();u.frontView.value=u.frontDepth.value=null;
    target?.dispose();lower.dispose();
  }};
}
