// The sealed, shallow display volume over the portico follows the oblique
// curtain wall. All fittings are built in local metres, including the gap
// behind the pressure caps. The walkable upper level is separate.
export function lightGallery(T,group,{pavilion,daylight,stone,finish,block,strip,metal,black}){
  const {left:L,right:R,face,top}=pavilion;
  const pitch=(R-L)/13,start=L+4*pitch,end=L+10*pitch;
  const width=end-start;
  const lining=finish({color:0xb5a288,roughness:.84,map:stone});
  lining.name="clerestory-lime";
  // Unwrap the dressed wall and its two returns continuously. A sloping
  // light slot follows the underside of the roof. Six overlapping washes
  // widen as they descend down the rear wall.
  const wall=new T.BufferGeometry(),points=[],uv=[],indices=[];
  function panel(x1,d1,x2,d2){
    const i=points.length/3;
    for(const [x,d,y] of [[x1,d1,5.02],[x2,d2,5.02],[x2,d2,top(x2)-d2*.018],[x1,d1,top(x1)-d1*.018]]){
      points.push(x,y,face(x)+d);
      uv.push((x+d)/2.02,y/1.42);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  panel(start,-.084,start,-2.62);
  panel(start,-2.62,end,-2.62);
  panel(end,-2.62,end,-.084);
  wall.setAttribute("position",new T.Float32BufferAttribute(points,3));
  wall.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  wall.setIndex(indices);wall.computeVertexNormals();
  group.add(new T.Mesh(wall,lining));
  const section=`
    varying vec3 localPoint;
    uniform float gardenAmbient,gardenNight;
    uniform vec3 gardenSky;
  `;
  function local(shader){
    Object.assign(shader.uniforms,daylight.uniforms);
    shader.vertexShader="varying vec3 localPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nlocalPoint=position;");
    shader.fragmentShader=section+shader.fragmentShader;
  }
  lining.onBeforeCompile=shader=>{
    local(shader);
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      float x=localPoint.x;
      float dx=min(x-(${start.toFixed(5)}),${end.toFixed(5)}-x);
      float z=localPoint.z-(.34*x+.64);
      float level=(x-(${start.toFixed(5)}))/${pitch.toFixed(6)};
      float head=max(0.,${top(start).toFixed(4)}+.10461538*level-.018*z-localPoint.y);
      float base=max(0.,localPoint.y-5.04);
      float seam=abs(fract(level+.5)-.5)*${pitch.toFixed(6)};
      float aa=max(.0005,fwidth(seam));
      float joint=1.-.66*(1.-smoothstep(.0,.0045+aa,seam))*min(1.,.007/aa);
      float corner=max(0.,dx+z+2.62);
      float contact=(1.-.53*exp(-corner*5.))*(1.-.58*exp(-base*9.))*(1.-.42*exp(-head*16.));
      float mineral=.5;
      #ifdef USE_MAP
        mineral=dot(sampledDiffuseColor.rgb,vec3(.21,.72,.07));
      #endif
      diffuseColor.rgb=vec3(.545,.425,.286)*joint*contact*(.72+.53*mineral);
    `).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      float offset=abs(fract(level)-.5);
      float spread=.085+.245*head;
      vec2 r=vec2(offset,1.-offset)/spread;
      vec2 beams=exp(-r*r*1.85);
      float wash=(beams.x+beams.y)*smoothstep(.12,.74,head)/(1.+.86*head*head);
      float edge=exp(-head*5.7)*smoothstep(.004,.093,head);
      float back=1.-smoothstep(-2.62,-2.47,z);
      vec3 light=vec3(1.,.705,.426)*(.065+.53*wash+.85*edge)*(.47+.53*back);
      light+=vec3(.66,.78,.94)*gardenAmbient*(.19+.085*smoothstep(-2.4,0.,z));
      // The back is indoors. Keep the texture relief and remove any
      // direct sunlight leaking through the opaque roof.
      reflectedLight.indirectDiffuse=diffuseColor.rgb*light;
      reflectedLight.directDiffuse=vec3(0.);
      reflectedLight.directSpecular=vec3(0.);
    `);
  };
  const slot=finish({color:0xf8e4c1,emissive:0xffd7a2,emissiveIntensity:2.32});
  slot.name="clerestory-slot";
  for(const [d,h,size,mat] of [[-2.40,.096,.081,metal],[-2.425,.105,.018,slot],
    [-1.14,.085,.057,black],[-1.137,.089,.008,metal]]){
    strip(mat,start,end,x=>[x,top(x)-h,face(x)+d],x=>[x,top(x)-h+size,face(x)+d]);
  }
  // A continuous sill shadow and a slightly recessed jamb on either side.
  strip(black,start,end,x=>[x,5.04,face(x)-2.598],x=>[x,5.135,face(x)-2.598]);
  for(let i=0;i<6;i++){
    const x=start+pitch*(i+.5);
    block(black,x,top(x)-.101,face(x)-2.395,.136,.034,.15);
    block(slot,x,top(x)-.12,face(x)-2.395,.086,.008,.098);
  }

  // Suspended folded brass, one folded strip per section. Each strip has
  // real front, return and hems, and hangs from the rail directly above it.
  // The two outlines travel at different wavelengths, like distant ridges.
  const p=[],col=[],tri=[];
  function quad(a,b,c,d,tone){
    const k=p.length/3;
    for(const v of [a,b,c,d]){p.push(...v);col.push(...tone);}
    tri.push(k,k+1,k+2,k,k+2,k+3);
  }
  const strips=79,step=(width-.93)/strips;
  for(let i=0;i<strips;i++){
    const u=(i+.5)/strips,x=start+.465+u*(width-.93);
    const phase=2*Math.PI*u;
    const fall=Math.sin(Math.PI*u)**.76;
    const tilt=.34*Math.sin(phase*2.7-.32)+.54*Math.sin(phase*1.38);
    const hi=6.31+.49*u+.28*Math.sin(phase*1.65-.25)+fall*(.39+.27*Math.sin(phase*2.6-1.21));
    const lo=hi-.058-fall*(.94+.57*Math.sin(phase*2.25-1.29)+.23*Math.cos(phase*3.2-.2));
    const hue=.46+.46*Math.cos(phase*1.58+.47);
    const colour=[.96,.47+.22*hue,.16+.20*hue];
    const z=face(x)-1.14;
    const profile=(t,y)=>{
      const v=(y-lo)/(hi-lo);
      const angle=tilt+.71*(v-.5)+.4*t;
      return [x+step*.43*t*Math.cos(angle),y,z+step*.43*t*Math.sin(angle)+.046*(1-v)*Math.cos(phase*2.6)];
    };
    for(let j=0;j<6;j++){
      const a=lo+(hi-lo)*j/6,b=lo+(hi-lo)*(j+1)/6;
      for(const k of [-1,0])quad(profile(k,a),profile(k+1,a),profile(k+1,b),profile(k,b),colour);
      for(const k of [-1,1]){
        const v=profile(k,a),w=profile(k,b);
        quad(v,w,[w[0],w[1],w[2]-.016],[v[0],v[1],v[2]-.016],colour);
      }
    }
    block(metal,x,(hi+top(x)-.062)*.5,z,.0028,top(x)-.062-hi,.0028);
    block(metal,x,hi+.005,z,.014,.033,.014);
  }
  const brass=finish({vertexColors:true,color:0xffffff,metalness:.67,roughness:.33,side:T.DoubleSide});
  brass.name="clerestory-folded-brass";
  brass.onBeforeCompile=shader=>{
    local(shader);
    shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float softBox=exp(-abs(r.y-.39)*9.);
      float strip=exp(-abs(r.x-.38)*15.);
      float low=exp(-abs(r.y+.38)*5.2);
      float daylight=.28+.63*gardenAmbient;
      vec3 light=vec3(.22,.173,.14)+vec3(1.,.89,.75)*(1.07*softBox+.54*strip+.24*low);
      reflectedLight.indirectSpecular=diffuseColor.rgb*(light*(.76+.43*daylight)+.36*gardenSky*daylight);
      reflectedLight.directSpecular*=.21;
      reflectedLight.directDiffuse*=.18;
    `);
  };
  const folded=new T.BufferGeometry();
  folded.setAttribute("position",new T.Float32BufferAttribute(p,3));
  folded.setAttribute("color",new T.Float32BufferAttribute(col,3));
  folded.setIndex(tri);folded.computeVertexNormals();
  const work=new T.Mesh(folded,brass);
  work.name="clerestory-folded-brass";group.add(work);
}
