// The rain field starts beyond the sloping edge of the portico; the covered
// approach and the entire lobby stay dry. Both particle types take one draw each.
export function gardenWeather(T,root) {
  const time={value:0},types=[];
  let seed=4805;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(const snow of [false,true]){
    const count=snow?470:610,positions=[],speeds=[],tip=[];
    for(let i=0;i<count;i++){
      const x=-17+34*rand(),z=Math.max(1.1,.34*x+1.40)+rand()*35;
      const y=rand()*10,speed=.8+.38*rand();
      for(let j=0;j<(snow?1:2);j++){
        positions.push(x,y,z);speeds.push(speed);tip.push(j);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("fallSpeed",new T.Float32BufferAttribute(speeds,1));
    g.setAttribute("tail",new T.Float32BufferAttribute(tip,1));
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{clock:time,amount:{value:0},color:{value:new T.Color()}},
      vertexShader:`attribute float fallSpeed,tail;uniform float clock;varying float alpha;
        void main(){vec3 p=position;
          p.y=mod(position.y-clock*fallSpeed*${snow?".82":"7.8"},10.);
          ${snow?"p.x+=.36*sin(clock*.51+position.z+p.y*.7);p.z+=.22*cos(clock*.65+position.x);":"p.x+=.115*p.y-tail*.021;p.y+=tail*.16;"}
          vec4 view=modelViewMatrix*vec4(p,1.);
          alpha=smoothstep(.03,.28,p.y)*(1.-smoothstep(24.,45.,-view.z));
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp(22./max(.5,-view.z),1.3,4.0);
        }`,
      fragmentShader:`uniform float amount;uniform vec3 color;varying float alpha;
        void main(){float opacity=alpha*amount*${snow?".85":".39"};
          ${snow?"opacity*=1.-smoothstep(.18,.5,length(gl_PointCoord-.5));":""}
          gl_FragColor=vec4(color,opacity);
          #include <colorspace_fragment>
        }`});
    const obj=snow?new T.Points(g,mat):new T.LineSegments(g,mat);
    obj.name=snow?"garden-snowfall":"garden-rainfall";
    obj.visible=false;obj.frustumCulled=false;obj.renderOrder=4;root.add(obj);
    types.push({snow,obj,mat});
  }
  return {
    update(sample){
      for(const {snow,obj,mat} of types){
        const level=(snow?sample.snow:sample.rain)||0;
        obj.visible=level>.03;
        mat.uniforms.amount.value=level;
        mat.uniforms.color.value.setHex(snow?0xe6edec:0xacbbcd).lerp(new T.Color(sample.sky),.24);
      }
    },
    frame(now){time.value=(now/1000)%3600;return types.some(type=>type.obj.visible);},
    dispose(){for(const {obj,mat} of types){obj.removeFromParent();obj.geometry.dispose();mat.dispose();}}
  };
}
