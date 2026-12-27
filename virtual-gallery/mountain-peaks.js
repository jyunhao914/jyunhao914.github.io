// The rocky divide above the tree line, on the far side of the northern
// watershed. Ribs run down from a winding crest and fork into smaller spurs.
export function mountainPeaks(T,root,{daylight,materials,stone}){
  const {abs,sin,cos,min,max}=Math;
  const points=[],faces=[];
  const columns=444,rows=36;
  for(let i=0;i<=columns;i++){
    const a=i/columns*2.42-1.41;
    const spine=1350+47*sin(13*a)+31*sin(26*a+.7);
    const shoulder=380+82*cos(a*8+.83)+46*sin(a*23)+15*sin(a*55)+6*sin(127*a)+4*sin(233*a);
    for(let j=0;j<=rows;j++){
      const drop=(j-26)/26,range=spine+drop*492;
      const side=a+.035*drop*cos(14*a)+.004*sin(13*drop+53*a);
      const rib=abs(sin(56*side+3*drop+sin(19*a)))+.43*abs(cos(119*side+6*drop));
      const crown=shoulder-abs(drop)*(drop>0?1120:412);
      const height=crown+(9+39*abs(drop))*(.76-rib)+3*sin(j*24+i*35);
      const k=points.length/3;
      points.push(range*sin(a),height*min(1,(1.21-abs(a+.2))*5),-range*cos(a)-18.55);
      if(i && j)faces.push(k-rows-2,k-1,k,k,k-rows-1,k-rows-2);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(points,3));geo.setIndex(faces);
  geo.computeVertexNormals();
  const material=new T.ShaderMaterial({
    uniforms:{...daylight.uniforms,rock:{value:stone}},side:T.DoubleSide,
    vertexShader:`
      varying vec3 place,face;
      void main(){
        face=normal;
        place=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
      }
    `,
    fragmentShader:`
      varying vec3 place,face;
      uniform vec3 gardenSun,gardenRay,gardenSky;
      uniform float gardenNight,gardenAmbient,gardenSunPower;
      uniform vec4 gardenWeather;
      uniform sampler2D rock;
      void main(){
        vec2 uv=vec2(place.x-.38*place.z,place.y+.23*place.x)*.006;
        float grain=texture2D(rock,uv).g-.56;
        vec3 n=normalize(face);
        float sunny=max(0.,dot(n,gardenRay)+.28*grain);
        float ledge=smoothstep(.59,.98,n.y+1.23*grain);
        float snow=ledge*smoothstep(335.,478.,place.y+88.*gardenWeather.z+93.*grain);
        vec3 albedo=mix(vec3(.151,.178,.195)*(.93+.59*grain),vec3(.81,.86,.97),snow);
        vec3 sky=mix(gardenSky,vec3(.58,.70,.86),.23*(1.-gardenNight));
        vec3 stone=albedo*(gardenAmbient*vec3(.48,.59,.75)*(1.-.78*gardenNight)+
                     gardenSun*gardenSunPower*sunny);
        float haze=1.-exp(-length(cameraPosition-place)*(.00053+.0011*gardenWeather.y+.002*gardenWeather.w));
        gl_FragColor=vec4(mix(stone,sky*vec3(.70,.81,.92),haze),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new T.Mesh(geo,material);
  mesh.name="mountain-divide";materials.push(material);root.add(mesh);
}
