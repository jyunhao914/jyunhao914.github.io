// Ground-cover ribbons follow the actual banks and stone pool. One opaque
// double-sided mesh uses the same light, season and weather as the lawn.
export function plantGarden(T,root,materials,daylight,rand) {
  const vertices=[],tints=[],indices=[],bends=[];
  const base=new T.Color(0x34412a),tip=new T.Color(0xa4a45f),bract=new T.Color(0xc3ab72);
  const hue=new T.Color();
  const ground=(x,z)=>-.09+T.MathUtils.smoothstep(Math.max(x-3.86,-9.42-x),0,4.2)
    *T.MathUtils.smoothstep(z,.8,4.8)*(.31+.17*Math.cos(z*.33+x*.22)+.14*Math.sin(x*.50-z*.19));
  function tuft(x,z,scale,y=ground(x,z),stems=15){
    const start=rand()*6.28,vigor=.53+.68*rand();
    for(let i=0;i<stems;i++){
      const a=start+i*2.4+rand()*.37,c=Math.cos(a),s=Math.sin(a);
      const arch=rand(),lean=scale*(.17+.72*arch),h=scale*(.55+rand()*.69)*(1.-arch*.37);
      const thick=scale*(.022+.036*rand()),tone=(.57+.65*rand())*vigor;
      const X=x+.15*scale*c,Z=z+.15*scale*s;
      const first=vertices.length/3;
      for(let k=0;k<=3;k++){
        const t=k/3,w=thick*(1.-t*t*.987),r=lean*t*(.27+.73*t);
        const xx=X+c*r,yy=y-.045+h*t*(1.41-(arch*.80+.16)*t),zz=Z+s*r;
        bends.push(t*t,t*t);
        vertices.push(xx+s*w,yy,zz-c*w,xx-s*w,yy,zz+c*w);
        hue.copy(base).lerp(i%17===0?bract:tip,t*t*.78).multiplyScalar(tone*(.23+.77*t));
        tints.push(hue.r,hue.g,hue.b,hue.r*1.17,hue.g*1.13,hue.b);
        const j=first+k*2;
        if(k<3)indices.push(j,j+1,j+2,j+1,j+3,j+2);
      }
    }
  }
  for(let i=0;i<116;i++)tuft(-14.3+rand()*8.1,2.08+rand()*.79,.69+rand()*.72);
  for(let i=0;i<122;i++)tuft(-9.31-rand()*1.94,3.42+rand()*10.75,.46+rand()*.62);
  for(let i=0;i<65;i++)tuft(7.48+rand()*3.09,-.52+.55*rand(),.33+rand()*.35,.31);
  for(let i=0;i<112;i++){
    const z=4.48+rand()*11.8;
    tuft(4.83+z*.435+.94*rand()+.35*Math.sin(z*1.16),z,.26+.43*rand());
  }
  for(let side of [-1,1]){
    for(let i=0;i<64;i++)tuft(side*(3.19+rand()*2.02),3.92+rand()*.95,.34+rand()*.37);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.setAttribute("color",new T.Float32BufferAttribute(tints,3));
  g.setAttribute("pliancy",new T.Float32BufferAttribute(bends,1));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,daylight.uniforms);
    shader.vertexShader="attribute float pliancy; uniform vec4 parkWind;\n"+shader.vertexShader
      .replace("#include <begin_vertex>",`#include <begin_vertex>
        float u=dot(parkWind.xy,position.xz), t=parkWind.w;
        float gust=.045+.056*sin(1.3*u-2.18*t)+.018*cos(4.39*t-2.3*u);
        transformed.xz+=parkWind.xy*(pliancy*gust*parkWind.z);
        transformed.y-=pliancy*gust*gust*.82;
      `);
    shader.fragmentShader="uniform vec3 gardenLeaf;uniform vec4 gardenWeather;uniform float gardenNight;\n"+shader.fragmentShader
      .replace("#include <color_fragment>",`#include <color_fragment>
        vec3 leaf=gardenLeaf/max(.08,dot(gardenLeaf,vec3(.21,.72,.07)));
        diffuseColor.rgb*=mix(vec3(1.),leaf,.39);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.65,.60),gardenWeather.z*.37);
      `)
      .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.48,.46,.30)*(.80-.57*gardenNight);
      `);
  };
  materials.push(m);
  const grasses=new T.Mesh(g,m);
  grasses.name="garden-sedges";
  grasses.raycast=()=>{};
  root.add(grasses);
}
