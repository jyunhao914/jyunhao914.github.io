import {computeNormals} from "./geometry-normals.js?v=light191";
// A drift starts where leaf mould accumulates below a real crown. Ferns
// emerge in its damper centre, arching sedges along the brighter margins.
// Keep the small scale tied to the same triangulated surface as the lawn.
export function forestEdge(T,root,{materials,daylight,lightField,trees,beds,barriers,sample,pathCenter,pathWidth,phone}){
  const {sin,cos,PI}=Math,turn=2*PI;
  const plots=new Map(),group=new T.Group();
  group.name="forest-edge";
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.vertexShader=`
      uniform vec3 gardenLeaf,gardenRay,gardenWindow,gardenSun;
      uniform vec4 gardenWeather,parkWind;
      uniform float gardenSunPower,gardenNight,gardenAmbient;
      attribute vec4 blade;
      varying vec3 leaf;
    `+s.vertexShader.replace("#include <begin_vertex>",`
      vec3 transformed=position;
      float gust=sin(1.26*dot(parkWind.xy,position.xz)-2.02*parkWind.w);
      transformed.xz+=parkWind.xy*parkWind.z*blade.z*(.043+.095*gust);
      float range=length(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);
      transformed.y-=1.75*smoothstep(34.,48.,range);
      float spent=smoothstep(-.08,.21,gardenLeaf.r-gardenLeaf.g);
      float litter=1.-step(-.5,blade.w);
      float live=step(.5,blade.w);
      vec3 coat=gardenLeaf/max(.025,dot(gardenLeaf,vec3(.21,.72,.07)));
      vec3 tint=mix(vec3(1.),coat,.25*live);
      tint*=mix(vec3(.73,.69,.68),vec3(1.5,1.08,.56),spent*litter);
      vec3 pigment=mix(vColor.rgb*tint,vec3(.44,.51,.51),.83*gardenWeather.z);
      pigment*=1.-gardenWeather.y*(.17+.22*litter);
      // Basal leaves receive cool skylight. Thin new leaflet tips
      // transmit warmer light, with a waxy reflection after rain.
      float ndl=dot(normal,gardenRay);
      float exposed=smoothstep(.04,.93,blade.y);
      vec3 tips=mix(vec3(.77,.87,1.04),vec3(1.23,1.12,.86),exposed);
      pigment*=mix(vec3(1.),tips,live);
      float sheen=.36+.64*abs(ndl);
      vec3 sun=gardenSun*gardenSunPower*sheen;
      vec3 sky=gardenWindow*gardenAmbient*vec3(.73,.81,.87);
      vColor.rgb=pigment*(sun+sky+vec3(.082,.109,.153)*gardenNight);
      vec3 halfRay=normalize(cameraPosition-position+gardenRay*range+vec3(.0001));
      float shine=pow(min(1.,abs(dot(normal,halfRay))),18.);
      vColor.rgb+=sun*live*exposed*shine*(.018+.083*gardenWeather.y);
      leaf=vec3(blade.xy,live+litter);
    `);
    s.fragmentShader="varying vec3 leaf;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float x=abs(leaf.x),footprint=fwidth(leaf.x);
      float rib=1.-smoothstep(.018,.077,x);
      float edge=smoothstep(.84,.995,x);
      float vein=abs(fract(leaf.y*(7.6-.62*leaf.y)-x*(.91+.49*x)+.14*leaf.x)-.5);
      float relief=rib*.51+edge*.16+.17*(1.-smoothstep(.02,.12,vein))-.075;
      // Distinguish the lit and sheltered sides of each folded blade.
      relief+=.093*smoothstep(-.09,.09,leaf.x)-.046;
      diffuseColor.rgb*=1.+leaf.z*relief*(1.-smoothstep(.09,.45,footprint));
    `);
  };
  lightField?.receive(mat,true);
  materials.push(mat);
  function plot(x,z){
    const id=Math.floor(x/13)+Math.floor((z+2)/10)*16;
    if(!plots.has(id))plots.set(id,{xyz:[],rgb:[],blade:[],index:[]});
    return plots.get(id);
  }
  let seed=5179;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function point(g,x,y,z,c,light,u=0,v=0,bend=0,kind=0){
    g.xyz.push(x,y,z);
    g.rgb.push(c.r*light,c.g*light,c.b*light);
    g.blade.push(u,v,bend,kind);
    return g.xyz.length/3-1;
  }
  function ribbon(g,i){
    g.index.push(i-2,i-1,i,i,i-1,i+1);
  }
  // A rachis with individual paired pinnae. Each leaflet grows from
  // a cross section of its stem and rolls along a raised median vein.
  function fern(g,x,z,size,green,fine){
    const y=sample(x,z)-.014,n=(fine?7:4)+Math.floor(3*random());
    const turn0=turn*random(),close=fine&&z<23.2;
    for(let j=0;j<n;j++){
      const a=turn0+2.39996*j+.39*random(),dx=cos(a),dz=sin(a);
      const s=size*(.67+random()*.54),young=j/n;
      const height=s*(.75+young*.32),reach=s*(1.-young*.65);
      const curl=.81-.48*young+.17*random(),roll=.46*random()-.23;
      const count=(fine?8:5)+Math.floor(2*random());
      const shade=.81+random()*.53;
      let last;
      for(let k=0;k<=count;k++){
        const t=k/count,u=reach*(.59*t+.41*t*t),r=s*.008*(1.-.89*t);
        const bow=s*t*t*(.13*sin(3*a)+roll*.43);
        const xx=x+dx*u-dz*bow,zz=z+dz*u+dx*bow;
        const h=y+height*t*(1.-curl*t*t);
        const flex=s*t*t*.51,tone=shade*(.31+.99*t);
        const half=s*.226*Math.pow(sin(t*PI),.76)*(1.24-.57*t);
        const start=point(g,xx-dz*r,h,zz+dx*r,green,tone*1.39,0,t,flex,1);
        point(g,xx+dz*r,h,zz-dx*r,green,tone*.85,0,t,flex,1);
        if(k)g.index.push(last,last+1,start,start,last+1,start+1);
        last=start;
        if(k===0||k===count)continue;
        for(const dir of [-1,1]){
          const root=start+(dir===1?0:1),w=half*(.81+.31*random());
          const v=w*(.24+.38*t+.17*dir),lift=w*(.28+roll*dir-.46*t);
          const width=s/count*(.248+.134*random());
          const lamina=(u,edge)=>{
            const along=v*u+edge*width+.127*w*sin(u*PI),b=w*u*dir;
            return point(g,xx+dx*along-dz*b,h+lift*u+w*(edge?.031:.082)*sin(PI*u),
              zz+dz*along+dx*b,green,tone*(1.+.15*edge+.28*u),edge,u,flex+.17*w*u,1);
          };
          const l=lamina(.39,-1),r=lamina(.35,1),tip=lamina(1,0);
          if(fine){
            const mid=lamina(.39,0);
            g.index.push(root,l,mid,root,mid,r);
            if(close){
              const left=lamina(.71,-.74),center=lamina(.74,0),right=lamina(.72,.53);
              g.index.push(l,left,mid,left,center,mid,mid,center,right,mid,right,r,left,tip,center,center,tip,right);
            }else g.index.push(l,tip,mid,mid,tip,r);
          }else g.index.push(root,l,r,l,tip,r);
        }
      }
    }
  }
  function grass(g,x,z,size,green){
    const y=sample(x,z)-.008;
    const n=phone?6:8;
    for(let i=0;i<n;i++){
      const a=turn*random(),dx=cos(a),dz=sin(a);
      const h=size*(.49+.57*random()),r=size*(.30+.58*random());
      const w=.004+.018*random(),sag=.18+.693*r/size;
      for(const t of [0,.47,.76,1]){
        const span=r*(.55*t+.45*t*t);
        const width=w*(1.-t*t)*(.74+.56*sin(t*PI));
        for(const side of (t===1?[0]:[-1,1])){
          const xx=x+dx*span-dz*side*width,zz=z+dz*span+dx*side*width;
          const top=t===0?sample(xx,zz)-.008:y+h*t*(1.-sag*t**1.36)+side*width*.29;
          const i=point(g,xx,top,zz,green,(.31+.82*t)*(1+.15*side),side,t,h*t*t*.67,1);
          if(!side)g.index.push(i-2,i-1,i);
          else if(t>0&&side<0)ribbon(g,i);
        }
      }
    }
  }
  // Shade-tolerant broadleaf rosettes. Older outer blades unfurl to the
  // sides. Fresh blades reach through the centre on short petioles.
  function rosette(g,x,z,s,ink){
    const y=sample(x,z)-.009,n=phone?5:7;
    const rot=turn*random(),tilt=sin(x*2.3+z*1.36)*.11;
    const count=phone||s<.39?5:7;
    beds.push([x,z,s*1.06,s*.52]);
    for(let i=0;i<n;i++){
      const t=i/n,a=rot+2.39996*i,dx=cos(a),dz=sin(a);
      const r=s*(.82+.23*cos(a*4.7))*(1.-.62*t),h=s*(.34+.5*t+.12*sin(a*2.6));
      const roll=(random()-.5)*.87,gloss=.74+.53*random();
      const wide=s*(.122+.096*random())*(.84+.24*t);
      const arch=.21*s*(1.-.36*t);
      // The leaf curls along its long axis and widens past its petiole.
      const start=point(g,x,y,z,ink,.29,0,0,0,1);
      for(let k=1;k<=count;k++){
        const u=k/count,taper=sin(PI*u);
        const width=wide*taper**.72*(.27+1.48*u);
        const along=r*u+tilt*s*sin(u*PI);
        const rise=y+h*u+arch*taper+.32*arch*sin(PI*u*u);
        for(const edge of (k===count?[0]:[-1,1])){
          const across=edge*width+wide*sin(2.1*u)*u*sin(a*1.37)*.52;
          const b=point(g,x+dx*along-dz*across,rise+(roll+.33*u*cos(a*3.2))*across,z+dz*along+dx*across,
            ink,(.29+.82*u+.087*edge)*gloss,edge,u,.44*s*u*u,1);
          if(k===1&&edge===1)g.index.push(start,b-1,b);
          else if(k===count)g.index.push(b-2,b-1,b);
          else if(k>1&&edge===-1)ribbon(g,b);
        }
      }
    }
  }
  const bronze=[0x96552c,0xb6924a,0x91704b,0x695236,0xae7733,0x755334,0x696129].map(c=>new T.Color(c));
  // The two ends and edges of a fallen leaf curl up from the loam.
  // Project every vertex onto its own lawn triangle, including on banks.
  function litter(g,x,z,a){
    const c=bronze[Math.floor(random()*bronze.length)],s=.066+.108*random();
    const dx=cos(a),dz=sin(a),curl=.04+random()*.17,tilt=random()-.5;
    const light=.51+random()*.65;
    let prev;
    for(const t of [0,.32,.61,.83,1]){
      const row=g.xyz.length/3;
      for(const e of (t===0||t===1?[0]:[-1,0,1])){
        const along=t*s,w=e*s*.241*sin(PI*t)**.81;
        const xx=x+dx*along-dz*w,zz=z+dz*along+dx*w;
        const h=.0007+curl*s*(t-.61)**2*3+Math.abs(w)*(.64+e*tilt);
        point(g,xx,sample(xx,zz)+h,zz,c,light*(.87+.42*t+e*.19),e,t,0,-1);
      }
      if(t===.32)g.index.push(prev,row,row+1,prev,row+1,row+2);
      else if(t===1)g.index.push(prev,prev+1,row,prev+1,prev+2,row);
      else if(t>0)for(let j=0;j<2;j++)g.index.push(prev+j,prev+j+1,row+j,prev+j+1,row+j+1,row+j);
      prev=row;
    }
  }
  const bark=new T.Color(0x6a4c33);
  function twig(g,x,z,a,length,radius,fork){
    const dx=cos(a),dz=sin(a),kink=random()-.5;
    let first;
    for(const t of [0,.38,.7,1]){
      const x1=x+dx*t*length-dz*kink*t*t*length,z1=z+dz*t*length+dx*kink*t*t*length;
      const r=radius*(1.-t*.77),y=sample(x1,z1)+r*.64;
      const start=g.xyz.length/3;
      for(let i=0;i<5;i++){
        const u=turn*i/5,v=r*cos(u);
        point(g,x1-dz*v,y+sin(u)*r,z1+dx*v,bark,.83+.54*sin(u));
        const j=(i+1)%5;
        if(t)g.index.push(first+i,start+i,start+j,first+i,start+j,first+j);
        else if(i>0&&i<4)g.index.push(start,start+i,start+j);
      }
      if(t===1)g.index.push(start,start+2,start+1,start,start+3,start+2,start,start+4,start+3);
      first=start;
      if(fork&&t===.38)twig(g,x1,z1,a+(kink>0?-.71:.71),length*.42,r*.67,false);
    }
  }
  const greens=[0x66813f,0x5e7747,0x43653f,0x567440,0x788d4b,0x738346].map(c=>new T.Color(c));
  // The open woodland lies beyond the loop walk, on the north and south
  // banks. Leave the low animal runs and the museum's main approach open.
  function clear(x,z,r){
    if(Math.abs(x)+r>23 || z+r>33.88)return false;
    if(z+r>26.95 && Math.abs(x+2.37)<6.1+r)return false;
    if(z-r<19.12 && (z+r> -56.63 || z-r< -64.82))return false;
    if(z>0 && Math.abs(x-pathCenter(z))<pathWidth(z)*.5+r+.28)return false;
    if(barriers.some(b=>Math.abs(x-b.x)<b.width*.5+r && Math.abs(z-b.z)<b.depth*.5+r))return false;
    return true;
  }
  function drift(x,z,size,rich){
    const fine=!phone&&z<30&&z>0;
    const g=plot(x,z),green=greens[Math.floor(random()*greens.length)];
    if(!clear(x,z,size*1.32))return;
    const n=phone?3:5;
    if(rich){
      fern(g,x,z,size,green,fine);
      beds.push([x,z,size*1.15,size*.57]);
    }else rosette(g,x,z,size*.87,green);
    for(let j=0;j<n;j++){
      const a=turn*random(),r=size*(.42+random()*.89);
      const u=x+r*cos(a),v=z+r*sin(a);
      if(clear(u,v,size*.74)){
        const child=rich&&j%2?rosette:grass;
        child(g,u,v,size*(.38+.27*random()),green);
      }
    }
  }
  for(const {x,z,radius} of trees){
    if(Math.abs(x)>23 || (z<20||z>40)&&(z> -57||z< -65))continue;
    const centre=turn*random();
    for(let i=0;i<8;i++){
      const a=centre+2.39996*i,r=radius*(.15+random()*.86);
      const u=x+cos(a)*r,v=z+sin(a)*r;
      drift(u,v,.41+.53*random(),i%2===0);
      if(z>32)continue;
      const g=plot(u,v);
      const n=phone?5:11;
      for(let j=0;j<n;j++){
        const t=turn*random(),b=random()*.81;
        const X=u+b*cos(t),Z=v+b*sin(t);
        if(clear(X,Z,.19))litter(g,X,Z,random()*turn);
      }
      if(i%2 && clear(u,v,.73))twig(g,u,v,turn*random(),.35+.31*random(),.012+.014*random(),true);
    }
  }
  // The sheltered collar of the mature oak holds a bank of low ferns,
  // with a clearer patch directly below the owl's perch.
  seed=63091;
  for(const [x,z,size] of [[8.52,20.28,.39],[8.04,20.58,.58],[8.29,21.37,.416],
      [9.78,21.51,.29],[10.49,20.55,.26],[10.85,21.05,.52],[11.23,21.34,.59]]){
    drift(x,z,size,true);
  }
  const patch=plot(9,21);
  for(let i=0;i<(phone?54:95);i++){
    const a=turn*random(),r=.34+random()**1.7*1.41;
    const x=9.15+cos(a)*r,z=21.06+sin(a)*r;
    if(clear(x,z,.18))litter(patch,x,z,a*.82+random());
  }
  twig(patch,9.39,20.51,-2.64,.68,.019,true);
  // The foot of the slope traps run-off. Ferns grow from lateral
  // rhizomes along this contour rather than on a regular planting grid.
  seed=8593;
  for(const [x,z] of [[-17,26],[-9,24],[5.8,23.7],[8,24.7],[10.7,25.1],[14.1,26.3],[18.6,29],[-3,-61],[6,-59]]){
    for(let j=0;j<(phone?3:5);j++){
      const u=(j-1.4)*.57;
      drift(x+u,z+.49*cos(u*2.39)+.45*random(),(.63+.57*random())*(1.-.25*Math.abs(u)),j%3!==0);
    }
  }
  // Without a canopy overhead, the woodrush follows bands of moisture,
  // leaving the glades open where the bank falls into a hollow.
  seed=2248;
  for(const [lo,hi,n] of [[20,40,178],[-64,-57,68]]){
    for(let i=0;i<n;i++){
      const x=46*random()-23,z=lo+(hi-lo)*random();
      const shade=.5+.32*cos(x*1.32+z*.66)+.18*sin(z*1.65-x*.74);
      if(shade<.32)continue;
      const g=plot(x,z),green=greens[Math.floor(random()*greens.length)];
      const count=(phone?3:5)+Math.floor(3*random());
      const height=.28+.31*random()+.22*shade;
      for(let j=0;j<count;j++){
        const a=turn*random(),r=random()**.68*.94;
        const u=x+cos(a)*r,v=z+sin(a)*r;
        const h=height*(1.-.54*r);
        if(clear(u,v,h*1.27))(j%3===0?rosette:grass)(g,u,v,h,green);
      }
      if(clear(x,z,1.2))beds.push([x,z,.83]);
    }
  }
  // Store colour, bend and normals at leaf scale. Only positions need
  // full precision, including blades that are a few millimetres off soil.
  for(const g of plots.values()){
    if(!g.index.length)continue;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(g.xyz,3));
    geometry.setAttribute("color",new T.Uint8BufferAttribute(g.rgb.map(v=>Math.round(v*255)),3,true));
    geometry.setAttribute("blade",new T.Int8BufferAttribute(g.blade.map(v=>Math.round(v*127)),4,true));
    geometry.setIndex(g.index);computeNormals(geometry);geometry.computeBoundingSphere();
    const normals=geometry.attributes.normal.array;
    geometry.setAttribute("normal",new T.Int8BufferAttribute(normals.map(v=>Math.round(v*127)),3,true));
    geometry.boundingSphere.radius+=.25;
    const mesh=new T.Mesh(geometry,mat);
    mesh.name="woodland-undergrowth";
    mesh.userData.decorative=true;mesh.raycast=()=>{};
    group.add(mesh);
  }
  root.add(group);
  // Fine detail recedes into the woodland soil before a plot
  // is out of range. There is no CPU geometry update while moving.
  return (x,y,z)=>{
    for(const mesh of group.children){
      const {center,radius}=mesh.geometry.boundingSphere;
      mesh.visible=(x-center.x)**2+(y-center.y)**2+(z-center.z)**2<(radius+48)**2;
    }
  };
}
