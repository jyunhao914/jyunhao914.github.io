import {lampGLSL} from "./roof-lantern.js?v=lantern143";
import {gardenUniformGLSL} from "./garden-lighting.js?v=garden84";

// Finite room reflections for two small exhibits. Project into the bays,
// clipping each reflected ray against the wood partitions and the walls.
// A wider highlight corresponds to a longer reflected path.
const room=`
  vec3 roomImage(vec3 p,vec3 d,float spread){
    vec3 lower=vec3(-9.72,3.6,-42.65),upper=vec3(8.11,7.24,-34.45);
    vec3 t=(mix(lower,upper,step(vec3(0.),d))-p)/((step(vec3(0.),d)*2.-1.)*max(abs(d),vec3(.0001)));
    float reach=min(min(t.x,t.y),t.z);
    vec3 hit=p+reach*d;
    float width=max(.012,reach*spread);
    vec2 q=hit.xz-vec2(.44,-38.55);
    vec2 a=abs(q)-vec2(3.37,2.07);
    vec2 b=abs(hit.xz-vec2(-7.22,-38.55))-vec2(1.11,2.07);
    vec2 c=abs(hit.xz-vec2(6.47,-38.55))-vec2(.51,2.07);
    float margin=min(max(a.x,a.y),min(max(b.x,b.y),max(c.x,c.y)));
    float window=1.-smoothstep(-width,width,margin);
    float ceiling=smoothstep(-width,.005,hit.y-7.24)*step(.01,d.y);
    float floorMask=1.-smoothstep(.0,width,hit.y-3.6);
    float height=clamp((hit.y-3.60)*.28,0.,1.);
    float offset=abs(t.x-reach)<.02?q.y:hit.x+.805;
    float pools=.24+.44*exp(-5.*pow(abs(height-.5),2.))*(.69+.31*cos(3.31*offset));
    vec3 back=lanternWash()*pools+lanternSky()*(.12+.19*height);
    back=mix(back,vec3(.061,.053,.046),floorMask*.96);
    // Project each glazing bar in the reflected bay, including its
    // spacing and interrupted highlight. Integrate across the gloss cone.
    vec2 cell=hit.x< -5.?vec2(1.11,1.035):hit.x>5.?vec2(1.02,1.035):vec2(1.12333,1.38);
    vec2 pane=vec2(hit.x< -5.?hit.x+8.33:hit.x>5.?hit.x-5.96:hit.x+2.93,q.y+2.07);
    vec2 line=.5*cell-lanternCell(pane,cell);
    float pen=.033+.69*width;
    float grid=.74*(1.-smoothstep(.0,pen,min(line.x,line.y)))*min(1.,.094/pen);
    back+=ceiling*window*lanternSky()*1.98*(1.-grid);
    float track=abs(abs(q.y)-3.16);
    float spot=length(vec2(track,abs(fract((hit.x+.805)/1.9+.5)-.5)*1.9));
    back+=ceiling*lanternWash()*2.8*exp(-spot*spot/(.009+.22*width*width));
    float strip=track;
    back*=1.-.55*ceiling*(1.-smoothstep(.024,width+.025,strip));
    for(int i=0;i<2;i++){
      float x=i==0?-4.72:4.96;
      float tWall=(x-p.x)/(abs(d.x)<.0001?.0001:d.x);
      if(tWall<=0.||tWall>=reach)continue;
      vec3 at=p+tWall*d;
      float gap=max(abs(at.z+38.55)-2.15,at.y-6.45);
      float wallPen=tWall*spread;
      vec3 silk=vec3(.16,.17,.127)*(.85+.48*sin(3.*at.z));
      silk+=lanternWash()*exp(-abs(6.38-at.y)*4.);
      back=mix(back,silk,1.-smoothstep(-wallPen,wallPen,gap));
    }
    return back;
  }
`;
export function galleryFinish(mat,kind,period,stone,normalMap){
  const polished=kind==="bronze"||kind==="celadon";
  mat.name="upper-"+kind;
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,period.uniforms);
    s.uniforms.minerals={value:stone};
    s.uniforms.tooling={value:normalMap};
    s.vertexShader="varying vec3 localP;\n"+s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nlocalP=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader=gardenUniformGLSL+lampGLSL+(polished?room:"")+`
      varying vec3 localP;
      uniform sampler2D minerals,tooling;
    `+s.fragmentShader.replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      vec3 fN=inverseTransformDirection(normal,viewMatrix);
      vec3 eye=normalize(cameraPosition-localP);
      float backlight=pow(1.-clamp(dot(eye,fN),0.,1.),4.);
      vec3 skylight=lanternSky();
      vec3 warm=lanternWash();
      vec3 tint=warm*.53+skylight*(.26+.53*max(0.,fN.y));
      float h=localP.y-3.6;
      reflectedLight.directDiffuse*=.06;
      reflectedLight.directSpecular*=.015;
      reflectedLight.indirectDiffuse*=.22;
      ${polished?`
        vec3 r=reflect(-eye,fN);
        vec2 uv=localP.xy*vec2(1.,1.3)+localP.zy*vec2(.68,.31);
        float stain=texture2D(minerals,uv*2.14).g;
        float grit=texture2D(minerals,uv*15.3).r;
        vec2 tooth=texture2D(tooling,uv*vec2(2.1,12.4)).rg-.5;
        float soil=(1.-smoothstep(.06,.57,stain))*(1.-smoothstep(.02,.71,grit));
        ${kind==="bronze"?`
          vec3 body=mix(vec3(.46,.235,.09),vec3(.12,.075,.041),soil*.87);
          vec3 patina=mix(body,vec3(.074,.099,.078),smoothstep(.55,.94,soil)*.51);
          vec3 scene=roomImage(localP,normalize(r+tooth.xyx*.13),.095+.16*soil);
          float contact=smoothstep(.71,1.03,h);
          reflectedLight.indirectSpecular+=scene*mix(patina,vec3(.76,.64,.52),backlight)
            *(.69+grit*.45)*(.24+.76*contact);
          reflectedLight.indirectDiffuse+=tint*patina*.13;
        `:`
          float height=h-.89;
          float glazePool=smoothstep(.0,.21,height)*(1.-smoothstep(.425,.533,height));
          float line=.5+.5*sin(390.*height+3.*stain);
          vec3 slip=mix(vec3(.113,.237,.213),vec3(.076,.181,.159),glazePool);
          vec2 speckleUV=uv*31.;
          float clay=texture2D(minerals,speckleUV).g;
          float pinhole=1.-smoothstep(.10,.42,clay);
          slip*=.78+.27*grit+.051*line+.12*stain-.24*pinhole;
          vec2 film=texture2D(tooling,uv*5.2).rg-.5;
          r=normalize(r+.042*film.yxy+.027*tooth.xyx);
          slip=mix(slip,vec3(.37,.258,.13),smoothstep(.586,.601,height)*.64);
          float hollow=smoothstep(.36,.55,height)*smoothstep(.002,.035,-dot(fN.xz,localP.xz-vec2(-7.22,-38.20)));
          float contact=(.22+.78*smoothstep(.014,.17,height))*(1.-.87*hollow);
          reflectedLight.indirectDiffuse+=slip*tint*contact;
          reflectedLight.indirectSpecular+=roomImage(localP,r,.064+.06*pinhole)*(.063+.41*backlight)*contact;
        `}
      `:`
        float ao=.44+.56*smoothstep(0.,.26,h);
        ${kind==="limestone"?`
          bool urn=localP.x< -4.;
          vec2 offset=localP.xz-(urn?vec2(-7.22,-38.2):vec2(.35,-39.24));
          vec2 dist=abs(offset)-(urn?vec2(.133):vec2(.228));
          float gap=length(max(dist,0.));
          float skirtShadow=exp(-4.6*length(offset+vec2(.07,.028)));
          ao*=1.-(.51*exp(-48.*gap)+.38*skirtShadow)*max(.0,fN.y);
          vec2 contour=(abs(fN.x)>.5?localP.zy:localP.xy)*vec2(.89,2.7);
          float fleck=texture2D(minerals,contour).r;
          ao*=.90+.18*fleck;
        `:kind==="linen"?`
          vec2 pad=abs(localP.xz-vec2(-2.42,-37.28));
          float inset=min(.528-abs(pad.x-.536),.276-pad.y);
          float hem=1.-smoothstep(.0005,.0025+fwidth(inset),abs(inset-.018));
          ao*=(1.-.21*hem)*(.61+.39*smoothstep(.434,.475,h));
        `:`
          ao*=.53+.47*smoothstep(.0,.12,abs(.354-h));
        `}
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*tint*ao;
      `}
    `);
  };
  mat.customProgramCacheKey=()=>"lantern-finish-"+kind;
}
