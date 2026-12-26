// First diffuse return of direct sun through the glazed atrium. Group rays
// by the illuminated surface, not the emitting pane: a patch crossing from
// the wall to the floor must not become a luminous point in midair.
export function atriumReturn(T,rim){
  const bins=Array.from({length:8},()=>({
    center:new T.Vector4(),normal:new T.Vector4(),colour:new T.Vector3()
  }));
  const ray=new T.Ray(),size=new T.Vector3(),n=new T.Vector3(),p=new T.Vector3(),sample=new T.Vector3();
  const obstacle=[],edge=new T.Vector3(),projected=[];
  const last=new T.Vector3();
  function reset(){
    obstacle.length=projected.length=0;
    last.set(0,0,0);
  }
  function add(shape,bb,material){
    bb.getSize(size);
    if(size.x*size.y+size.y*size.z+size.x*size.z<.06)return;
    // Samples smaller than a glazing bar are resolved by the sun pass.
    // The return is low frequency. Large fixtures still intercept sunlight.
    const colour=material.color||{r:.3,g:.3,b:.3};
    const reflectance=new T.Vector3(colour.r,colour.g,colour.b)
      .multiplyScalar((1-.84*(material.metalness||0))*(material.map?.isTexture ? .77 : 1))
      .clampScalar(.025,.76);
    // Do not re-test the thousands of fine bevels, lettering and bolts in
    // the full shadow scene every time the sun advances. Build the coarser
    // receiver list only when the installed geometry changes.
    const {attributes:{position},index}=shape.geometry;
    const vertices=index ? index.count : position.count;
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    function read(v,i){
      v.fromBufferAttribute(position,index ? index.getX(i) : i).applyMatrix4(shape.matrix);
    }
    for(let i=0;i<vertices;i+=3){
      read(a,i);read(b,i+1);read(c,i+2);
      if(Math.max(a.y,b.y,c.y)<-.05||Math.min(a.y,b.y,c.y)>rim.y+.35)continue;
      n.subVectors(b,a).cross(edge.subVectors(c,a));
      if(n.lengthSq()<.000144)continue;
      obstacle.push({a:a.clone(),b:b.clone(),c:c.clone(),normal:n.clone().normalize(),reflectance});
    }
  }
  function project(dir){
    if(last.distanceToSquared(dir)<.000006)return;
    last.copy(dir);
    for(const b of bins){
      b.center.set(0,0,0,0);b.normal.set(0,0,0,0);b.colour.set(0,0,0);
    }
    // Stratified quadrature over the 3 x 2 lights. Start just above the
    // pressure caps. The depth proxies carry updated world transforms.
    const cols=12,rows=8,dx=2*rim.x/cols,dz=(rim.south-rim.north)/rows;
    const flux=dx*dz*Math.max(0,dir.y)*.88*.91;
    ray.direction.copy(dir).negate().normalize();
    // Project the candidate triangles into roof space once, so a ray
    // only tests faces overlapping the aperture and its own sample.
    const sx=dir.x/dir.y,sz=dir.z/dir.y;
    projected.length=0;
    for(const face of obstacle){
      const {a,b,c}=face,ya=rim.y-a.y,yb=rim.y-b.y,yc=rim.y-c.y;
      const ax=a.x+ya*sx,bx=b.x+yb*sx,cx=c.x+yc*sx;
      const az=a.z+ya*sz,bz=b.z+yb*sz,cz=c.z+yc*sz;
      face.left=Math.min(ax,bx,cx);face.right=Math.max(ax,bx,cx);
      face.front=Math.max(az,bz,cz);face.back=Math.min(az,bz,cz);
      if(face.right>=-rim.x&&face.left<=rim.x&&face.front>=rim.north&&face.back<=rim.south)projected.push(face);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x=(i+.5+.32*((j*7+i*3)%11/5-1))*dx-rim.x;
      const z=(j+.5+.32*((i*5+j*7)%13/6-1))*dz+rim.north;
      ray.origin.set(x,rim.y,z).addScaledVector(dir,.38/Math.max(.15,dir.y));
      let nearest=13*13,hit=null;
      for(const face of projected){
        if(x<face.left||x>face.right||z<face.back||z>face.front)continue;
        if(!ray.intersectTriangle(face.a,face.b,face.c,false,sample))continue;
        const d=sample.distanceToSquared(ray.origin);
        if(d<nearest){nearest=d;hit=face;p.copy(sample);}
      }
      if(!hit||p.y>rim.y||p.y<-.05||p.z< -5.95)continue;
      n.copy(hit.normal);
      if(n.dot(dir)<0)n.negate();
      if(n.y<-.6)continue;
      const slot=n.y>.72 ? (p.x>0?1:0)+(p.y>.14?2:0)
        :Math.abs(n.x)>Math.abs(n.z) ? (n.x>0?4:5) : (n.z>0?6:7);
      const b=bins[slot],c=b.center,axis=b.normal;
      c.x+=p.x*flux;c.y+=p.y*flux;c.z+=p.z*flux;c.w+=flux;
      axis.x+=n.x*flux;axis.y+=n.y*flux;axis.z+=n.z*flux;
      axis.w+=flux/Math.max(.18,n.dot(dir));
      // Honed dark granite returns much less light than plaster or oak.
      if(p.y<.035)b.colour.addScaledVector(granite,flux);
      else b.colour.addScaledVector(hit.reflectance,flux);
    }
    for(const {center:c,normal:a,colour} of bins)if(c.w>0){
      c.x/=c.w;c.y/=c.w;c.z/=c.w;
      const len=Math.max(.00001,Math.hypot(a.x,a.y,a.z));
      a.x/=len;a.y/=len;a.z/=len;
      colour.multiplyScalar(1/c.w);
    }
  }
  const granite=new T.Vector3(.093,.084,.077);
  const cells={
    patchOrigin:{value:bins.map(b=>b.center)},patchAxis:{value:bins.map(b=>b.normal)},
    patchAlbedo:{value:bins.map(b=>b.colour)}
  };
  function bind(shader){
    Object.assign(shader.uniforms,cells);
    shader.fragmentShader=`
      uniform vec4 patchOrigin[8],patchAxis[8];
      uniform vec3 patchAlbedo[8];
      vec3 atriumBounce(vec3 p,vec3 n){
        if(solarWeight<.001||p.z< -9.9||p.y>5.22)return vec3(0.);
        vec3 spill=vec3(0.);
        for(int i=0;i<8;i++){
          vec4 source=patchOrigin[i];
          if(source.w<.0001)continue;
          vec4 axis=patchAxis[i];
          vec3 v=source.xyz-p;
          float r2=max(dot(v,v),.016);
          // Solid angle of a finite diffuse patch times both cosine terms.
          float lobes=max(0.,dot(n,v))*max(0.,-dot(axis.xyz,v))/r2;
          spill+=patchAlbedo[i]*(lobes*source.w/(3.141593*r2+axis.w));
        }
        return spill*solarWeight*(1.-smoothstep(5.6,9.90,-p.z));
      }
    `+shader.fragmentShader;
  }
  return {reset,add,project,bind};
}
