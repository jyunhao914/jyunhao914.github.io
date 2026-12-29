// One instanced ribbon per exposure. Wrap the two rain volumes in world
// space beyond their fade radii. Turning or walking never drags the rain
// along with the viewer. Coordinates here are relative to the museum door.
const rainVertex=`
  attribute vec4 drop;
  uniform float clock,amount,night,densityGain;
  uniform vec4 parkWind;
  varying vec2 strip;
  varying vec3 glint;
  varying float opacity;

  // Conservative roof outlines also keep the view out through glass dry.
  float roof(vec2 p){
    if(p.x>-14.1 && p.x<7.83 && p.y<.68+.34*p.x && p.y>-4.65+.34*p.x)return 8.94;
    if(p.x>-15.7 && p.x<11.6 && p.y<0. && p.y>-50.)return 7.5;
    if(abs(p.x)<5.64 && p.y<3.654 && p.y>-.3)return 3.96;
    if(abs(p.x+36.5)<10.84 && abs(p.y+36.)<8.3)return 8.12;
    if(abs(p.x+39.2)<12.53 && abs(p.y+7.)<14.83)return 8.66;
    if(abs(p.x+2.37)<7. && abs(p.y-30.5)<1.8)return 4.6;
    return 0.;
  }
  void main(){
    vec3 eye=cameraPosition-modelMatrix[3].xyz;
    bool drain=drop.w<0.;
    bool closeDrop=drop.w<1.;
    float radius=closeDrop?7.8:21.;
    float height=closeDrop?12.:22.;
    float size=fract(abs(drop.w));
    float speed=5.1+3.6*size;
    float travel=clock*speed;
    float origin=max(0.,eye.y-height*.48);
    // Use a ground intercept to keep each trajectory straight even during
    // gusts. Peripheral drops wrap while fully transparent.
    float y=origin+mod(drop.z*height-travel-origin,height);
    vec2 strike=eye.xz+mod((drop.xy+.5)*2.*radius-eye.xz,2.*radius)-radius;
    float gust=.88+.12*sin(dot(strike,vec2(.49,.27))-clock*1.7);
    vec2 slope=parkWind.xy*(.90*parkWind.z*gust/speed);
    // Above the treetops, wrap around the nearest vertical slab.
    vec2 at=strike-slope*(y-origin);
    float spray=0.;
    float fall=.0127*speed*(.67+.86*size);
    float dist=length(strike-eye.xz);
    float fade=1.-smoothstep(radius*.73,radius,dist);
    fade*=closeDrop?1.:smoothstep(3.,6.,dist);
    // Reuse the ribbon while it is hidden at the top wrap to render
    // its own impact at the *same* xz. Only flat, surveyed hard surfaces
    // throw a bead back up. Grass absorbs the droplet.
    float after=(height-y)/speed;
    bool pond=abs(strike.x+7.27)<1.65 && abs(strike.y-8.62)<5.16;
    float path=.28-2.65*smoothstep(1.,14.,strike.y);
    bool stone=abs(strike.x-path)<2.32-1.115*smoothstep(1.,8.,strike.y)
      && strike.y>3.76 && strike.y<26.;
    bool splash=!drain && closeDrop && origin==0. && after<.16 && (pond||stone);
    float clipY=min(y-origin,height+origin-y);
    fade*=splash?1.:smoothstep(.0,1.3,height+origin-y);
    fade*=mix(1.,smoothstep(.0,1.,clipY),smoothstep(0.,1.,origin));
    if(drain){
      // A few irregular beads leave the actual bronze nose, accelerating
      // under gravity. The pause between drops varies along the flashing.
      float age=mod(clock+drop.z*4.,.94+1.62*drop.y);
      y=3.66-4.905*age*age;
      at=vec2((drop.x-.5)*10.93,3.66)+vec2(parkWind.x,.44)*age*age*.125;
      slope=vec2(parkWind.x,.44)*.0255;
      fall=.021+.113*age;
      fade=(1.-smoothstep(9.,17.,distance(eye.xz,at)))*smoothstep(0.,.07,age)*step(0.,y);
    }else{
      if(splash){
        float launch=.35+.43*size;
        float hop=after*(launch-4.905*after);
        vec2 drift=vec2(cos(72.*drop.z),sin(72.*drop.z))*(.14+.19*drop.y);
        at=strike+after*drift;
        y=(pond?.047:-.001)+max(0.,hop);
        slope=-drift;
        fall=.004+.008*size;
        fade*=smoothstep(0.,.004,hop);
        spray=1.;
      }
      float cover=roof(at);
      if(cover>y || (y<3.96 && roof(at-slope*(3.96-y))>0.))fade=0.;
      if(!splash)fade*=smoothstep(0.,.043,y-cover);
    }
    if(fade<.003){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 head=vec3(at.x,y,at.y);
    vec3 axis=vec3(-slope.x,1.,-slope.y);
    vec3 view=(modelViewMatrix*vec4(head,1.)).xyz;
    vec3 along=mat3(modelViewMatrix)*axis;
    vec2 crossAxis=vec2(-along.y,along.x)*view.z+along.z*vec2(view.y,-view.x);
    float depth=max(.02,-view.z);
    float width=(drain?.0038:.00065+.0009*size)+min(.016,.00094*depth)+.00145*spray;
    view+=along*(position.y*fall);
    view.xy+=crossAxis*inversesqrt(max(.00001,dot(crossAxis,crossAxis)))*width*position.x;
    strip=position.xy;
    float lit=1.-smoothstep(1.,4.,length(head-vec3(0.,3.,3.7)));
    // The five low path lights face the walking surface. Dim away
    // from the louvers so the same drops recede into a dark lawn.
    float lamp=clamp(floor((at.y-1.8)/4.8+.5),0.,4.);
    float lampZ=1.8+4.8*lamp-(lamp==3.?.36:0.);
    float lampX=.16-2.65*smoothstep(1.,14.,lampZ)-2.43+1.115*smoothstep(1.,8.,lampZ);
    vec3 offset=head-vec3(lampX,.24,lampZ);
    float spill=(1.-smoothstep(.14,1.68,length(offset)))*smoothstep(-.1,.31,offset.x);
    lit=max(lit,spill);
    glint=mix(vec3(.80,.88,.98),vec3(1.,.84,.62),lit*(.18+.59*night));
    opacity=fade*amount*(drain?.83:.33+.28*size+.47*spray)*smoothstep(.35,1.45,depth)
      *mix(1.,.62,smoothstep(3.,13.,depth))*mix(1.,.60+.49*lit,night)*densityGain;
    gl_Position=projectionMatrix*vec4(view,1.);
  }`;
const rainFragment=`
  varying float opacity;
  varying vec2 strip;
  varying vec3 glint;
  void main(){
    float feather=1.-smoothstep(.0,1.,abs(strip.x));
    float taper=smoothstep(.0,.105,strip.y)*(1.-smoothstep(.18,1.,strip.y));
    gl_FragColor=vec4(glint,opacity*feather*taper);
    #include <colorspace_fragment>
  }`;

function rainField(T,rand,compact){
  const near=compact?3190:5940,far=compact?6700:12850;
  const count=near+far+102;
  const drops=new Float32Array(count*4);
  for(let i=0;i<count;i++){
    drops[4*i]=rand();drops[4*i+1]=rand();drops[4*i+2]=rand();
    drops[4*i+3]=i<near?rand():i<near+far?1+rand():-1-rand();
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));
  g.setIndex([0,1,2,0,2,3]);
  g.setAttribute("drop",new T.InstancedBufferAttribute(drops,4));
  g.instanceCount=count;
  return g;
}

// Snow keeps the slower, wider drift of the original garden flakes.
function snowfall(T,rand){
  const positions=[],speeds=[];
  for(let i=0;i<1910;i++){
    const x=-28+56*rand(),z=-67+rand()*96;
    if(z<4.9 && z> -50 && x> -15.8 && x<11.6){i--;continue;}
    positions.push(x,rand()*10,z);speeds.push(.8+.38*rand());
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("fallSpeed",new T.Float32BufferAttribute(speeds,1));
  return g;
}
const snowVertex=`
  attribute float fallSpeed;uniform float clock;uniform vec4 parkWind;varying float alpha;
  void main(){vec3 p=position;
    p.y=mod(position.y-clock*fallSpeed*.82,10.);
    p.x+=.36*sin(clock*.51+position.z+p.y*.7);p.z+=.22*cos(clock*.65+position.x);
    p.xz-=parkWind.xy*min(.136,parkWind.z*.108)*p.y;
    float shelter=max(max(abs(p.x)-5.45,p.z-3.65),-p.z-49.);
    vec4 view=modelViewMatrix*vec4(p,1.);
    alpha=smoothstep(.0,.38,shelter)*smoothstep(.03,.28,p.y)*(1.-smoothstep(24.,45.,-view.z));
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(22./max(.5,-view.z),1.3,4.0);
  }`;
const snowFragment=`
  uniform float amount;uniform vec3 color;varying float alpha;
  void main(){
    float opacity=alpha*amount*.85*(1.-smoothstep(.18,.5,length(gl_PointCoord-.5)));
    gl_FragColor=vec4(color,opacity);
    #include <colorspace_fragment>
  }`;

export function gardenWeather(T,root,wind={value:new T.Vector4(1,0,.68,0)}) {
  const time={value:0},types=[];
  function field(snow){
    let seed=4805;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    const compact=globalThis.matchMedia?.("(pointer:coarse)").matches;
    const g=snow?snowfall(T,rand):rainField(T,rand,compact);
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{parkWind:wind,clock:time,amount:{value:0},densityGain:{value:compact?1.4:1},color:{value:new T.Color()},night:{value:0}},
      vertexShader:snow?snowVertex:rainVertex,fragmentShader:snow?snowFragment:rainFragment});
    if(!snow){mat.side=T.DoubleSide;mat.forceSinglePass=true;}
    const obj=snow?new T.Points(g,mat):new T.Mesh(g,mat);
    obj.name=snow?"garden-snowfall":"garden-rainfall";
    obj.visible=false;obj.frustumCulled=false;obj.renderOrder=4;obj.raycast=()=>{};root.add(obj);
    types.push({snow,obj,mat});
  }
  return {
    update(sample){
      // Dry visits do not allocate or upload precipitation geometry.
      for(const snow of [false,true]){
        const level=(snow?sample.snow:sample.rain)||0;
        if(level>.03&&!types.some(type=>type.snow===snow))field(snow);
      }
      for(const {snow,obj,mat} of types){
        const level=(snow?sample.snow:sample.rain)||0;
        obj.visible=level>.03;
        mat.uniforms.amount.value=level;
        mat.uniforms.night.value=sample.night||0;
        if(snow)mat.uniforms.color.value.setHex(0xe6edec).lerp(new T.Color(sample.sky),.24);
      }
    },
    frame(now){const next=(now/1000)%3600,moving=next!==time.value;time.value=next;return moving&&types.some(type=>type.obj.visible);},
    dispose(){for(const {obj,mat} of types){obj.removeFromParent();obj.geometry.dispose();mat.dispose();}}
  };
}
