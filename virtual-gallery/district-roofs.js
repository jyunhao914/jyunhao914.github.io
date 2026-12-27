import {gardenShader} from "./garden-lighting.js?v=touch157";

// New metalwork stays apart from the surveyed masonry and bronze. Group by
// building so that the hall, ridge and caps share their shadows and culling.
function metalwork(T,root,kit,name){
  const pos=[],index=[],colours=[];
  const cube=new T.BoxGeometry();
  const vertex=new T.Vector3(),transform=new T.Matrix4(),pivot=new T.Vector3();
  const orientation=new T.Quaternion(),dimensions=new T.Vector3(),rotation=new T.Euler();
  function rail(x,y,z,w,h,d,tone,roll=0,slope=0){
    const first=pos.length/3;
    transform.compose(pivot.set(x,y,z),orientation.setFromEuler(rotation.set(roll,0,slope)),dimensions.set(w,h,d));
    const p=cube.attributes.position;
    for(let j=0;j<p.count;j++){
      vertex.fromBufferAttribute(p,j).applyMatrix4(transform);
      pos.push(vertex.x,vertex.y,vertex.z);
      colours.push(tone,tone,tone);
    }
    for(const i of cube.index.array)index.push(first+i);
  }
  function sheet(a,b,c,d,tone){
    const i=pos.length/3;
    for(const pt of [a,b,c,d]){
      pos.push(...pt);colours.push(tone,tone,tone);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  function finish(material){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colours,3));
    g.setIndex(index);g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);
    mesh.name=name;root.add(mesh);
    kit.materials.push(material);cube.dispose();
  }
  return {rail,finish,sheet};
}

export function sportsRoof(T,root,kit,court){
  const {rail,finish,sheet}=metalwork(T,root,kit,"sports-zinc-roof");
  const x0=-39.3,run=11.79;
  // 625 mm folded zinc pans run from the shallow ridge to the two box
  // gutters. Interrupt the seams outside the five existing rooflights.
  const fall=.009,peak=8.475,angle=Math.atan(fall);
  for(const side of [-1,1]){
    const centre=x0+side*run*.5;
    const at=u=>peak-fall*u;
    rail(centre,at(run*.5)-.013,court,run*Math.hypot(1,fall),.026,28.75,.96,0,-side*angle);
    for(let j=-23;j<=23;j++){
      const z=court+.625*j;
      const start=Math.abs(j)<=17 && Math.abs(j-8*Math.round(j/8))<=1 ? 7.72:0;
      const len=run-start,u=start+len*.5;
      const x=x0+side*u;
      rail(x,at(u)+.014,z,len,.034,.023,.59,0,-side*angle);
      rail(x,at(u)+.036,z,len,.012,.042,1.24,0,-side*angle);
    }
    // Open gutter with folded nosing, leaf guards and paired outlets.
    rail(x0+side*run,at(run)-.011,court,.042,.047,28.73,.69);
    rail(-39.18+side*12.20,8.497,court,.14,.026,29.02,.87);
    rail(-39.18,8.497,court+side*14.47,24.54,.026,.137,.88);
    for(const end of [-1,1]){
      const x=x0+side*(run+.12),z=court+end*12.92;
      rail(x,8.348,z,.2,.012,.47,.18);
      for(let j=-4;j<=4;j++)rail(x,8.36,z+.048*j,.21,.016,.015,.87);
    }
  }
  rail(x0,peak+.045,court,.16,.029,28.81,1.12);
  for(let i=-2;i<=2;i++){
    const z=court+i*5;
    for(const s of [-1,1]){
      // Counterflashing covers the cut end of each rib and folds above the
      // drain channel. The dark rebate reads even at a low grazing angle.
      rail(x0,8.495,z+1.155*s,15.52,.052,.168,.61);
      rail(x0,8.622,z+1.112*s,15.25,.032,.124,1.12);
      rail(x0+s*7.66,8.419,z,.19,.143,2.41,.74);
      rail(x0+s*7.66,8.495,z,.206,.035,2.425,1.05);
      rail(x0+s*7.57,8.551,z,.08,.146,2.32,.66);
      rail(x0+s*7.546,8.623,z,.137,.033,2.337,1.14);
    }
    for(let j=0;j<10;j++)rail(-46.5+j*1.6,8.637,z,.039,.011,2.24,1.13);
  }

  // Wrap the four overhangs in one continuous, mitred apron. Its upper
  // return clears the box gutters. A narrow hem throws rain clear of
  // the exposed timber below, even at the projecting entrance corners.
  function fold(x0,x1,d,y){
    return [[x0,y,court-d],[x0,y,court+d],[x1,y,court+d],[x1,y,court-d]];
  }
  const cap=fold(-51.321,-27.039,14.416,8.525);
  const shoulder=fold(-51.467,-26.893,14.562,8.525);
  const edge=fold(-51.905,-26.106,15.337,8.295);
  const lip=fold(-51.905,-26.106,15.337,8.174);
  const drip=fold(-51.877,-26.134,15.309,8.156);
  const under=fold(-51.51,-26.239,15.219,8.156);
  const foot=fold(-51.51,-26.239,15.219,8.271);
  function band(a,b,tone){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      sheet(a[i],b[i],b[j],a[j],tone);
    }
  }
  band(cap,shoulder,1.12);
  band(shoulder,edge,.79);
  band(edge,lip,.39);
  band(lip,drip,1.25);
  band(drip,under,.36);
  band(under,foot,.23);
  // Close the back of the deeper west cantilever over its wood soffit.
  kit.block(kit.timber,-51.42,8.064,court,.79,.14,29.62,1.45);
  // A smaller seam pitch matches the cantilever over the court doors.
  // Leave the perimeter fascia in place and drain toward both short sides.
  for(const side of [-1,1]){
    const end=court+side*4.8;
    rail(-25.96,4.572,court+side*2.4,4.28,.034,4.80,.84,.012*side);
    rail(-25.96,4.592,end,4.42,.042,.076,.63);
    rail(-25.96+side*2.165,4.603,court,.071,.063,9.59,.78);
    for(let j=-4;j<5;j++){
      rail(-25.96+j*.47,4.607,court+side*2.4,.029,.047,4.8,.61,.012*side);
    }
  }
  rail(-25.96,4.65,court,4.37,.044,.095,.9);
  const metal=new T.MeshStandardMaterial({color:0x454b4a,roughness:.70,metalness:.25,vertexColors:true});
  metal.name="folded-titanium-zinc";
  metal.onBeforeCompile=s=>{
    Object.assign(s.uniforms,kit.daylight.uniforms);
    s.vertexShader="varying vec3 roofMetal;\n"+s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nroofMetal=position;");
    s.fragmentShader=`varying vec3 roofMetal;
      uniform vec4 gardenWeather;
      uniform vec3 gardenSky;
      float zincGrain(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float patina(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(zincGrain(i),zincGrain(i+vec2(1.,0.)),f.x),
          mix(zincGrain(i+vec2(0.,1.)),zincGrain(i+1.),f.x),f.y);
      }
    `+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 p=roofMetal.xz+vec2(39.3,${(-court).toFixed(2)});
      bool entrance=roofMetal.y<5.;
      if(entrance)p=vec2(p.y,p.x-13.34);
      float join=p.y/(entrance?.47:.625);
      float tray=floor(join),across=fract(join);
      float footprint=max(fwidth(p.y),.002);
      float textureWeight=1.-smoothstep(.06,.48,footprint);
      vec2 pane=vec2(sign(p.x),tray);
      float wash=patina(p*vec2(.81,3.4)+pane);
      float stain=patina(p*vec2(2.21,14.7))-.5;
      float streak=patina(p*vec2(4.2,57.));
      float grain=(streak-.5)*(1.-smoothstep(.004,.023,footprint));
      float metalBatch=zincGrain(pane);
      // A subtle trough and light falloff beside each standing seam.
      float joint=min(across,1.-across)*.625;
      float shade=1.-.36*exp(-joint*22.)*(1.-smoothstep(.06,.49,footprint));
      float sill=max(abs(p.x)-7.69,abs(mod(p.y+2.5,5.)-2.5)-1.19);
      float rebate=entrance?1.:1.-.35*exp(-max(0.,sill)*8.)*(1.-smoothstep(11.4,11.8,abs(p.y)));
      float wet=gardenWeather.y;
      float deposit=smoothstep(.2,.9,wash+.39*stain);
      float variation=(metalBatch-.5)*.14+.15*(wash-.5)+.14*stain+.22*grain;
      diffuseColor.rgb*=(1.+variation*textureWeight)*shade*mix(rebate,1.,smoothstep(8.46,8.6,roofMetal.y));
      diffuseColor.rgb*=mix(vec3(.88,.97,1.03),vec3(1.09,1.,.91),deposit);
      diffuseColor.rgb*=1.-.20*wet;
    `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.13*(wash-.5)+.21*grain-.28*wet,.20,.84);
    `).replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      vec3 worldZinc=inverseTransformDirection(normal,viewMatrix);
      float crown=sin(6.283185*across)*(.022+.013*metalBatch);
      normal=normalize(normal+mat3(viewMatrix)*vec3(0.,0.,crown+.025*grain)*textureWeight*max(worldZinc.y,0.));
    `).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      reflectedLight.indirectSpecular+=gardenSky*(.018+.083*grazing+.068*wet)*shade*max(0.,worldZinc.y);
    `);
  };
  finish(metal);
}

// A single convex envelope lets the renderer draw the rear sheets before
// the front ones, including when the camera steps through the open portal.
export function conservatory(T,root,kit,hall){
  const {rail,finish}=metalwork(T,root,kit,"glasshouse-ridge");
  const points=[],normals=[],local=[],seeds=[],faces=[];
  // Each real pane has its own slight bow, and one outward normal. Keep
  // the glass exactly on the wall bearing, with no repeated translucent
  // face on the back of the sheet.
  function pane(a,b,c,d,direction){
    const n=new T.Vector3(...direction).normalize(),first=points.length/3;
    const tangent=new T.Vector3(...b).sub(new T.Vector3(...a));
    const vertical=new T.Vector3(...d).sub(new T.Vector3(...a));
    const id=first*.741;
    for(const [point,u,v] of [[a,0,0],[b,1,0],[c,1,1],[d,0,1]]){
      points.push(...point);normals.push(n.x,n.y,n.z);
      local.push(u,v);seeds.push(id);
    }
    const order=tangent.cross(vertical).dot(n)>0?[0,1,3,3,1,2]:[0,3,1,3,2,1];
    const triangular=b[1]===c[1]&&b[0]===c[0]&&b[2]===c[2];
    for(let j=0;j<(triangular?3:6);j++)faces.push(first+order[j]);
  }
  const pitch=Math.atan2(3,8),eave=4.60;
  for(const side of [-1,1]){
    const z=hall+side*8;
    for(let i=0;i<10;i++){
      const x=-26-i*2.1,end=x-2.1;
      for(const [lo,hi] of [[.51,2.64],[2.64,eave]]){
        pane([x,lo,z],[end,lo,z],[end,hi,z],[x,hi,z],[0,0,side]);
      }
      for(let j=0;j<4;j++){
        const a=hall+2*j*side,b=a+2*side,ya=7.6-.75*j,yb=ya-.75;
        pane([x,ya,a],[end,ya,a],[end,yb,b],[x,yb,b],[0,8,side*3]);
      }
    }
    // Deep rafters, standing glazing bars and narrow pressure plates
    // clamp the roof panels. All metal goes into one indexed batch.
    for(let i=0;i<=10;i++){
      const x=-26-i*2.1;
      rail(x,6.064,hall+side*4,.131,.17,8.72,.69,side*pitch);
      rail(x,6.158,hall+side*4,.083,.046,8.77,1.91,side*pitch);
      rail(x,4.42,z-side*.07,.185,.35,.17,.78);
      rail(x,4.64,z+side*.087,.14,.053,.24,1.26);
    }
    for(let j=1;j<=3;j++)rail(-36.5,7.657-.75*j,hall+2*side*j,21.12,.044,.076,1.36,side*pitch);
    // Trough slopes past the drip line, outside the continuous plinth.
    rail(-36.5,4.464,z+.149*side,21.36,.053,.213,.89);
    rail(-36.5,4.502,z+.236*side,21.36,.125,.037,1.35);
    rail(-36.5,2.64,z,21,.052,.063,.78);
    rail(-36.5,.548,z,21,.065,.171,1.11);
    for(const x of [-26.15,-46.85]){
      rail(x,2.235,z+.173*side,.103,4.47,.096,1.02);
      for(const y of [.51,2.64,4.31])rail(x,y,z+.142*side,.133,.068,.2,.68);
    }
    for(let j=1;j<5;j++){
      const a=hall+1.6*j*side,b=a+1.6*side;
      for(const [lo,hi] of [[.05,2.64],[2.64,eave]])
        pane([-26,lo,a],[-26,lo,b],[-26,hi,b],[-26,hi,a],[1,0,0]);
    }
    rail(-26,2.64,hall+4.8*side,.073,.059,6.4,1.08);
    rail(-26,.068,hall+4.8*side,.099,.136,6.4,1.16);
  }
  // Slim charcoal verge over each gable and a sloping lower eave.
  // The glass remains entirely clear between the inner glazing bars.
  const {block,timber}=kit;
  for(const side of [-1,1]){
    const at=u=>7.66-.375*u;
    const rafter=(x,from,to,width,height,rise,shade)=>{
      const u=(from+to)*.5;
      rail(x,at(u)+rise,hall+side*u,width,height,(to-from)/Math.cos(pitch),shade,side*pitch);
    };
    for(const x of [-25.627,-47.373]){
      const end=x>-36?1:-1;
      rafter(x,0,8.13,.645,.105,.012,.94);
      rafter(x+.314*end,0,8.93,.071,.174,-.032,.54);
      rafter(x+.35*end,0,8.93,.019,.031,-.098,1.52);
      rafter(x-.12*end,0,8.64,.073,.15,-.104,.60);
    }
    rafter(-36.5,8.02,8.93,22.755,.084,.013,.89);
    rail(-36.5,4.25,hall+side*8.93,22.78,.151,.082,.54);
    rail(-36.5,4.187,hall+side*8.97,22.793,.02,.035,1.29);
    block(timber,-36.5,4.205,hall+side*8.48,22.61,.091,.815,1.55);
    for(let j=0;j<=20;j++){
      const x=-26-j*1.05;
      block(timber,x,4.107,hall+side*8.366,.076,.105,.948,1.68);
      rafter(x,8.08,8.90,.025,.029,.065,1.23);
    }
  }
  rail(-36.5,7.691,hall,22.815,.108,.222,1.37);
  rail(-36.5,7.758,hall,22.92,.039,.117,1.74);
  rail(-47,.121,hall,.129,.242,16,.95);
  rail(-47,2.64,hall,.079,.069,16,.81);
  for(let j=0;j<=8;j++){
    const z=hall-8+2*j,y=7.6-.375*Math.abs(z-hall);
    // Existing rear posts fall in the middle of each 2 m bay.
    if(j>0&&j<8)rail(-26,(y+4.6)*.5,z,.088,y-4.6,.074,.71);
    if(j===8)break;
    for(const [lo,hi] of [[.23,2.64],[2.64,eave]])
      pane([-47,lo,z],[-47,lo,z+2],[-47,hi,z+2],[-47,hi,z],[-1,0,0]);
    const y1=7.6-.375*Math.abs(z+2-hall);
    for(const x of [-26,-47]){
      // Where one end tapers to zero, start at the tall edge to retain
      // well-defined winding at the two triangular lights.
      const [a,b,h0,h1]=y>y1?[z,z+2,y,y1]:[z+2,z,y1,y];
      pane([x,eave,a],[x,eave,b],[x,h1,b],[x,h0,a],[x===-26?1:-1,0,0]);
    }
  }
  pane([-26,3.5,hall-1.6],[-26,3.5,hall+1.6],[-26,eave,hall+1.6],[-26,eave,hall-1.6],[1,0,0]);
  finish(new T.MeshStandardMaterial({name:"glasshouse-bronze",color:0x434b49,
    metalness:.29,roughness:.66,vertexColors:true}));

  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(points,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(local,2));
  g.setAttribute("sheet",new T.Float32BufferAttribute(seeds,1));g.setIndex(faces);
  const mat=new T.ShaderMaterial({
    name:"horticultural-glass",transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:false,
    uniforms:{...kit.daylight.uniforms,trees:{value:kit.surroundings}},
    vertexShader:`
      attribute float sheet;
      varying vec3 outsideN,site;
      varying vec2 glassUV;
      varying float key;
      void main(){
        outsideN=mat3(modelMatrix)*normal;
        site=(modelMatrix*vec4(position,1.)).xyz;
        glassUV=uv;key=sheet;
        gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
      }`,
    fragmentShader:gardenShader+`
      uniform sampler2D trees;
      varying vec3 outsideN,site;
      varying vec2 glassUV;
      varying float key;
      void main(){
        vec3 eye=normalize(cameraPosition-site),n=normalize(outsideN);
        vec3 u=abs(n.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);
        vec3 v=cross(n,u);
        vec2 bow=(glassUV-.5);
        vec2 edge=min(glassUV,1.-glassUV);
        float rim=min(edge.x,edge.y);
        float px=max(.00025,fwidth(rim));
        float seed=sin(key*3.97);
        float rain=gardenWeather.y,snow=gardenWeather.z;
        vec2 tilt=bow*(.011+.005*seed)+vec2(sin(key*2.9),cos(key))*.004;
        // Water beads run downhill along the pane rather than floating
        // across the view. Subpixel beads fade to a thin wet film.
        float fine=1.-smoothstep(.003,.026,length(fwidth(glassUV)));
        if(rain>.001 && fine>.001){
          float down=n.y>.5?-glassUV.y:glassUV.y;
          vec2 grid=vec2(glassUV.x*43.,down*14.);
          float phase=sin(floor(grid.x)*34.193+key);
          grid.y+=parkWind.w*(.66+.48*phase)+13.*phase;
          vec2 drop=fract(grid)-.5;
          tilt+=rain*fine*.23*drop*(1.-smoothstep(.006,.104,dot(drop,drop)));
        }
        n=normalize(n+tilt.x*u+tilt.y*v);
        float cosine=abs(dot(eye,n));
        float fresnel=pow(1.-min(1.,cosine),4.8);
        vec3 ray=reflect(-eye,n);
        vec2 l=mat2(-.407,-.913,.913,-.407)*ray.xz;
        vec2 coord=crownRay(vec2(fract(atan(l.y,-l.x)/6.283185),asin(clamp(ray.y,-1.,1.))/3.141593+.5));
        vec3 reflected=gardenRadiance(texture2D(trees,coord,.45).rgb,ray,coord);
        float roof=smoothstep(.48,.87,n.y);
        if(roof>.5)reflected=mix(reflected,museumSky(ray),smoothstep(.04,.46,ray.y));
        reflected*=vec3(.83,.96,1.);
        // Only the outward face gets a strong reflection. The two
        // components at normal incidence are the surface reflections and
        // the muted absorption of the laminated, green-edged panel.
        float alpha=.21+.165*roof+.68*fresnel+.029*seed+.09*rain;
        reflected+=gardenSky*vec3(.015,.039,.044);
        if(dot(eye,outsideN)<0.){
          // The reverse face sees the shaded planting, not a second sky.
          reflected=mix(vec3(.039,.081,.051),vec3(.177,.153,.11),max(0.,-ray.y))*gardenAmbient;
          alpha=.105+.14*fresnel+.037*rain+.021*seed;
          reflected+=vec3(.025,.064,.077)*gardenAmbient;
        }
        float border=1.-smoothstep(.009-.54*px,.011+.54*px,rim);
        float salt=(1.-smoothstep(.0,.067,rim))*(.10+.069*seed);
        reflected=mix(reflected,vec3(.25,.33,.33)*gardenAmbient,salt);
        // Moist air collects at the cooler bottom of the glazing.
        float condensation=exp(-8.*(roof>.5 ? 1.-glassUV.y:glassUV.y))*(.11+.08*seed);
        reflected=mix(reflected,vec3(.44,.53,.56)*gardenAmbient,condensation);
        float frost=snow*roof*(.48+.22*seed+.32*salt);
        reflected=mix(reflected,vec3(.81,.88,.91)*gardenAmbient,frost);
        reflected=mix(reflected,vec3(.018,.024,.021)*gardenAmbient,border);
        gl_FragColor=vec4(reflected,clamp(alpha+border*.61+frost,.03,.985));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.name="glasshouse-glazing";kit.materials.push(mat);root.add(mesh);
}
