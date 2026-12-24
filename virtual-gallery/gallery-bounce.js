// Diffuse transfer in the unobstructed rectangular galleries. Solve only when
// the room is built. The two light bases (lamps, daylight) vary independently
// in the shader as the sky changes. Direct sun and track heads are separate.
export function roomBounce(T,{w,l,height:h,study,apertureX,apertureZ=0,skyOpening=true,gain=1,halfPaneX,halfPaneZ,bayPitch,openingWidth}){
  const nx=Math.min(14,Math.ceil(2*w/1.24)),nz=Math.min(18,Math.ceil(2*l/1.24)),ny=Math.min(7,Math.ceil(h/.85));
  const width=Math.max(nx,nz),height=2*nz+4*ny;
  const bytes=new Uint8Array(width*height*4);
  const cells=[];
  function patch(x,y,z,axis,sign,area,albedo,offset){
    return {x,y,z,axis,sign,area,albedo,offset};
  }
  // The first two rows of patches are the floor and ceiling, followed
  // by opposing pairs of walls. Sample the centres, including on long runs.
  const row=(i,n,span)=>span*((i+.5)/n-.5);
  for(const s of [1,-1]){
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      cells.push(patch(row(i,nx,2*w),s===1?0:h,row(j,nz,2*l),1,s,4*w*l/(nx*nz),
        s===1?.19:.58,((s===1?0:nz)+j)*width+i));
    }
    for(let j=0;j<ny;j++){
      const y=(j+.5)*h/ny,start=(2*nz+(s===1?0:ny)+j)*width;
      for(let i=0;i<nx;i++)cells.push(patch(row(i,nx,2*w),y,-s*l,2,s,2*w*h/(nx*ny),.28,start+i));
      for(let i=0;i<nz;i++)cells.push(patch(-s*w,y,row(i,nz,2*l),0,s,2*l*h/(nz*ny),.28,start+2*ny*width+i));
    }
  }

  const sources=[];
  function emitter(x,y,z,axis,area,sky){
    sources.push({x,y,z,axis,sign:sky && study?1:-1,area,sky});
  }
  if(study){
    const bays=Math.round(2*l/bayPitch);
    for(let i=0;i<bays;i++)for(const x of [-1,1])for(const y of [-1,1]){
      emitter(-w,2.09+y*.39,-l+(i+.5)*bayPitch+x*(openingWidth-.17)/4,0,(openingWidth-.17)*1.59/4,true);
    }
    // Indirect cove behind the valance on both long walls.
    for(const side of [-1,1])for(let j=0;j<nz;j++)
      emitter(side*(w-.21),h-.12,row(j,nz,2*l),1,.049*2*l/nz,false);
  } else {
    const cuts=Math.ceil(2*halfPaneZ/.92);
    if(skyOpening)for(let j=0;j<cuts;j++)
      emitter(apertureX,h,apertureZ+row(j,cuts,2*halfPaneZ),1,4*halfPaneZ*halfPaneX/cuts,true);
    for(const x of [-.55*w,0,.55*w])for(let j=0;j<nz;j++)
      emitter(x,h-.12,row(j,nz,2*l),1,.13*2*l/nz,false);
  }

  // Projected solid angle of a finite patch. A disc of equivalent area
  // bounds the near field. Normalise over the closed six-face shell.
  function factor(a,b){
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
    const ca=a.sign*(a.axis===0?x:a.axis===1?y:z);
    const cb=-b.sign*(b.axis===0?x:b.axis===1?y:z);
    if(ca<=0 || cb<=0)return 0;
    const rr=x*x+y*y+z*z;
    return ca*cb*b.area/(rr*(Math.PI*rr+b.area));
  }
  const n=cells.length,transfer=new Float32Array(n*n);
  const lamp=new Float32Array(n),sky=new Float32Array(n);
  for(let i=0;i<n;i++){
    const receiver=cells[i];
    let sum=0;
    for(let j=0;j<n;j++){
      const f=factor(receiver,cells[j]);
      sum+=f;
      transfer[i*n+j]=f*cells[j].albedo;
    }
    const norm=1/Math.max(.64,sum);
    for(let j=0;j<n;j++)transfer[i*n+j]*=norm;
    for(const light of sources){
      const f=factor(receiver,light);
      if(light.sky)sky[i]+=f;
      else lamp[i]+=f;
    }
  }
  for(const [channel,initial,gain] of [[0,lamp,16],[1,sky,5]]){
    let incoming=initial;
    for(let bounce=0;bounce<2;bounce++){
      const next=new Float32Array(n);
      for(let i=0;i<n;i++){
        let energy=0;
        for(let j=0;j<n;j++)energy+=transfer[i*n+j]*incoming[j];
        next[i]=energy;
      }
      if(!bounce)incoming=next;
      else for(let i=0;i<n;i++){
        const light=initial[i]*.34+incoming[i]+next[i];
        bytes[4*cells[i].offset+channel]=Math.min(255,Math.round(light*gain*255));
      }
    }
  }
  const map=new T.DataTexture(bytes,width,height);
  map.name="gallery-diffuse-transfer";
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  const f=x=>x.toFixed(4);
  return {map,install(shader){
    shader.uniforms.diffuseTransfer={value:map};
    shader.fragmentShader="uniform sampler2D diffuseTransfer;\n"+shader.fragmentShader;
  },glsl:`
    vec3 atlasSpan=vec3(${f(nx)},${f(ny)},${f(nz)});
    vec3 cellCoord=(roomPoint/vec3(${f(2*w)},${f(h)},${f(2*l)})+vec3(.5,0.,.5))*atlasSpan;
    cellCoord=clamp(cellCoord,vec3(.5),atlasSpan-.5);
    vec2 lookup=abs(worldNormal.y)>.5
      ? cellCoord.xz+vec2(0.,worldNormal.y<0.?atlasSpan.z:0.)
      : (abs(worldNormal.z)>.5
        ? cellCoord.xy+vec2(0.,2.*atlasSpan.z+(worldNormal.z<0.?atlasSpan.y:0.))
        : cellCoord.zy+vec2(0.,2.*atlasSpan.z+(worldNormal.x<0.?3.:2.)*atlasSpan.y));
    vec2 roomIrradiance=texture2D(diffuseTransfer,lookup/vec2(${f(width)},${f(height)})).rg;
    vec3 returnLight=roomIrradiance.x*vec3(.97,.88,.77)+roomIrradiance.y*skyLevel*mix(windowRGB,vec3(.82,.91,1.),.34);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*returnLight*${f(gain)};
  `};
}
