import {treeBuilder} from "./grove.js?v=meadow177";

// The two old orchard walks continue into the west side of the estate.
// The pergola has an unobstructed 3 m centre line, also used by the route planner.
export function manorPark(T,root,{barrier,materials,stone,daylight,parkShadows}){
  const group=new T.Group();
  group.name="rose-walk";root.add(group);
  let seed=451;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const tau=2*Math.PI,vec=(...p)=>new T.Vector3(...p);
  const decking=[],frame=[],glass=[],marker=new T.Object3D();
  function block(list,x,y,z,w,h,d,colour,tilt=0){
    marker.position.set(x,y,z);marker.scale.set(w,h,d);
    marker.rotation.x=tilt;marker.updateMatrix();
    list.push([marker.matrix.clone(),new T.Color(colour)]);
  }
  // Baked falloff from the six pendant lights, evaluated in garden
  // coordinates for both instanced slabs and individual rose leaves.
  function lanterns(mat){
    mat.onBeforeCompile=s=>{
      s.uniforms.gardenNight=daylight.uniforms.gardenNight;
      s.vertexShader="varying vec3 walkPoint;\n"+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          walkPoint=(instanceMatrix*vec4(transformed,1.)).xyz;
        #else
          walkPoint=transformed;
        #endif
      `);
      s.fragmentShader="varying vec3 walkPoint;uniform float gardenNight;\n"+s.fragmentShader.replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        vec3 lampDelta=walkPoint-vec3(clamp(floor((walkPoint.x-83.)/3.),0.,5.)*3.+84.5,2.99,6.);
        float lampDistance=dot(lampDelta.xz,lampDelta.xz)+lampDelta.y*lampDelta.y*.17;
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.68,.41,.19)*exp(-lampDistance*.52)*gardenNight;
      `);
    };
  }
  function assemble(list,options){
    const mat=new T.MeshStandardMaterial(options);materials.push(mat);
    if(list!==glass)lanterns(mat);
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,list.length);
    list.forEach(([transform,color],i)=>{mesh.setMatrixAt(i,transform);mesh.setColorAt(i,color);});
    group.add(mesh);
  }
  function path(x1,x2,z1,z2){
    const nx=Math.ceil((x2-x1)/1.58),nz=Math.ceil((z2-z1)/1.58),dx=(x2-x1)/nx,dz=(z2-z1)/nz;
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)
      block(decking,x1+(i+.5)*dx,-.055,z1+(j+.5)*dz,dx-.009,.11,dz-.009,
        [0xe7daca,0xe5d7c5,0xded3c0,0xf2e5d7][Math.floor(random()*4)]);
  }
  path(70.22,105,4.5,7.5);path(105,131,6.01,7.5);
  path(70.22,95.5,-47.5,-44.5);path(78.5,81.5,-44.5,4.5);
  path(92.5,95.5,-44.5,-18);path(81.5,105,-18,-15);
  path(95.5,105,-29,-26);path(131,133,-29,7.5);
  const ribs=[83,86,89,92,95,98,101];
  function vault(a){return [2.54+.96*Math.cos(a),6+1.68*Math.sin(a)];}
  for(const x of ribs){
    for(const sign of [-1,1]){
      const z=6+sign*1.68;
      barrier(x,z,.39,.39,2.55);
      block(decking,x,.22,z,.37,.47,.37,0xb09977);
      block(frame,x,1.3,z,.16,2.6,.16,0x473126);
      for(const y of [.44,2.34,2.53])block(frame,x,y,z,.229,.062,.229,0xb48c4d);
    }
    for(let j=0;j<18;j++){
      const [h,z]=vault((j-9)*tau/36),[hh,zz]=vault((j-8)*tau/36);
      block(frame,x,(h+hh)/2,(z+zz)/2,.17,.103,Math.hypot(hh-h,zz-z)+.016,0x593b26,Math.atan2(h-hh,zz-z));
    }
  }
  for(let j=-5;j<=5;j++){
    const [y,z]=vault(j*tau/20);
    block(frame,92,y+.067,z,18.9,.1,.083,j%2?0x714727:0x463020);
  }
  for(let i=0;i<6;i++){
    const x=84.5+i*3;
    block(frame,x,3.31,6,.025,.4,.025,0x2c241d);
    for(const y of [3.15,2.82])block(frame,x,y,6,.24,.044,.24,0x59402a);
    block(glass,x,2.98,6,.177,.312,.177,0xffdfa1);
  }
  const points=[],colours=[],indices=[],c=new T.Color();
  function vertex(p,tint){
    points.push(p.x,p.y,p.z);colours.push(c.r*tint,c.g*tint,c.b*tint);
  }
  // Fold the leaves along the midrib. Cup and overlap the petals in three
  // whorls around the node, shading the heart more deeply than the edge.
  function foliage(x,y,z,sign,rose){
    const p=vec(x,y,z),a=random()*tau;
    const n=vec(Math.cos(a)*.78,random()-.14,sign*(random()+.27)).normalize();
    const u=vec(n.z,0,-n.x).normalize(),v=vec().crossVectors(n,u);
    if(!rose){
      const length=.09+.15*random(),k=points.length/3;
      c.setHex([0x31502a,0x627b2e,0x24432b,0x59823e,0x7e903d][Math.floor(random()*5)]);
      const mid=p.clone().addScaledVector(n,length*.47);
      vertex(p,.45);vertex(mid.clone().addScaledVector(u,length*.36),.86);
      vertex(mid.clone().addScaledVector(v,length*.16),1.23);
      vertex(mid.clone().addScaledVector(u,-length*.36),.92);
      vertex(p.addScaledVector(n,length).addScaledVector(v,-length*.23),1.13);
      indices.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
      return;
    }
    const r=.044+.051*random();
    c.setHex([0xe76878,0xe1a196,0xc33656,0xf8ccb5,0xf38993,0xbc2142][Math.floor(random()*6)]);
    for(let j=0;j<13;j++){
      const k=points.length/3,t=j/13,h=a+j*2.4,b=r*(1-.69*t);
      const offset=(angle,reach,rise)=>p.clone().addScaledVector(u,Math.sin(angle)*reach)
        .addScaledVector(v,Math.cos(angle)*reach).addScaledVector(n,r*rise);
      vertex(offset(h,b*.08,t*.42),.31);vertex(offset(h-.92,b*.88,.24+t*.62),.86);
      vertex(offset(h,b,.56+t*.38),1.31);vertex(offset(h+.94,b*.87,.45+t*.5),1);
      indices.push(k,k+1,k+2,k,k+2,k+3);
    }
  }
  for(const side of [-1,1]){
    const z=6+side*1.86;
    for(const y of [.63,1.25,1.92])block(frame,92,y,z,18,.025,.025,0x574933);
    block(frame,92,.1,z,18.7,.24,.72,0x544436);barrier(92,z,18.7,.72,.28);
    for(let j=0;j<340;j++){
      const x=82.76+random()*18.48,t=(x-83)*tau/3;
      const crown=j%4===0,high=j%3===0;
      let y=.34+random()*(.57+.25*Math.sin(.9*t)),depth=z;
      if(crown){
        const [h,d]=vault(side*(.26+random()*1.33));y=h;depth=d;
      }else if(high){
        y=.68+random()*1.99;depth+=Math.sin(t)*.11;
      }
      for(let i=0;i<23;i++)foliage(x+random()*.48-.24,y+random()*.47-.23,depth+.46*random()-.23,i%2?side:-side,false);
      if(!high || random()>.44)foliage(x,y+.07,depth-side*.27,-side,true);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colours,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const petals=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.76});
  lanterns(petals);materials.push(petals);group.add(new T.Mesh(geo,petals));
  assemble(decking,{map:stone,roughness:.79});
  assemble(frame,{roughness:.48,metalness:.18});
  assemble(glass,{emissive:0xffbe70,emissiveIntensity:.8});
  // Share the gallery's tree atlases. Keep the canopy out of the green
  // and leave the central axis open to the pavilion from the fountain.
  const trees=parkShadows && treeBuilder(T,root,materials,daylight,parkShadows,false,{materialRoot:root.parent});
  function tree(x,z,h,r,kind="oak",deep=false){
    trees?.plant(x,-.14,z,h,r,kind,deep?27:15);
    barrier(x,z,r*.16,r*.16,h);
  }
  function grove(x,z,dx,dz,n){
    for(let i=0;i<n;i++){
      const h=7.5+random()*7;
      tree(x+dx*i+random()*2,z+dz*i+random()*2,h,2.8+random()*2.15,i%3?"oak":"cedar",true);
    }
  }
  grove(76,-53.1,4.13,0,21);grove(156,-48,0,3.94,16);grove(80,10.3,4.25,0,19);
  for(const [x,z] of [[144,-44],[151,-38],[146,-32],[150,-46],[141,-36],[85,-40],[89,-34],[100,-22],[86,-25],[88,-21]])
    tree(x,z,7.4+random()*4,3.6,"oak",true);
  for(const [x,z] of [[87,-31],[90,-40],[91,-22],[141,-30],[151,-30],[102,-24]])tree(x,z,6,2.56,"maple");
  trees?.finish();
}
