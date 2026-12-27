import {studySection,wellSection} from "./west-aperture.js?v=court154";
import {passageWidth,passageHeight} from "./gallery-passage.js?v=walk120";

// Diffuse transfer in the unobstructed rectangular galleries. Solve lamp and
// sky transfer at construction. Only the first diffuse return from direct
// sunlight depends on the solar direction. The track heads are separate.
export function roomBounce(T,{w,l,height:h,study,fitted,passage,apertureX,apertureZ=0,skyOpening=true,gain=1,halfPaneX,halfPaneZ,bayPitch,openingWidth}){
  const nx=Math.min(14,Math.ceil(2*w/1.24)),nz=Math.min(18,Math.ceil(2*l/1.24)),ny=Math.min(7,Math.ceil(h/.85));
  const width=Math.max(nx,nz),height=2*nz+4*ny;
  const bytes=new Uint8Array(width*height*8);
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
  // The lower half stores RGB light returned by the pools on the four
  // walls. Update on layout or lamp edits only. A finite illuminated disc
  // gives a smooth footprint even when a lamp moves across patch boundaries.
  const map=new T.DataTexture(bytes,width,height*2);
  const energy=new Float32Array(width*height*3);
  const target=new T.Vector3(),origin=new T.Vector3();
  function relight(entries){
    energy.fill(0);
    for(const {a,lamps} of entries){
      const wall=a.wall||0,axis=wall%2?0:2,sign=wall<2?1:-1;
      for(const light of lamps){
        if(!light.intensity)continue;
        light.target.getWorldPosition(target);
        light.getWorldPosition(origin);
        const d=Math.max(.15,origin.distanceTo(target));
        const cosine=Math.max(.1,Math.abs(origin.getComponent(axis)-target.getComponent(axis))/d);
        // Effective spot radius inside the feathered cone. Normal incidence
        // is brightest, grazing incidence trades brightness for a wider area.
        const radius=d*Math.tan(Math.min(1.24,light.angle*(1-.5*light.penumbra)));
        const area=Math.min(4*h*(axis? w:l),Math.PI*radius*radius/cosine);
        const pool={x:target.x,y:target.y,z:target.z,axis,sign,area};
        const exitance=.39*light.intensity*cosine/(d*d+.08);
        const {r,g,b}=light.color;
        for(let i=0;i<n;i++){
          const cell=cells[i];
          if(cell.axis===axis&&cell.sign===sign)continue;
          const amount=exitance*factor(cell,pool),j=cell.offset*3;
          energy[j]+=r*amount;energy[j+1]+=g*amount;energy[j+2]+=b*amount;
        }
      }
    }
    // Quantise sqrt of radiance for extra precision in dim areas.
    for(let j=0,k=width*height*4;j<energy.length;j+=3,k+=4){
      for(let c=0;c<3;c++)bytes[k+c]=Math.min(255,Math.round(255*Math.sqrt(energy[j+c])));
    }
    map.needsUpdate=true;
  }
  // Send equal-area samples through the clear opening and stop at the
  // first interior plane. Store reflected irradiance, not a second image
  // of the sun patch. The direct beam and local PCF shadows are separate.
  const returned=new Float32Array(n*2);
  const lastSun=new T.Vector3();
  function daylight(dir){
    if(!fitted || (!study && !skyOpening) || lastSun.distanceToSquared(dir)<1e-7)return;
    lastSun.copy(dir);
    returned.fill(0);
    const {x:dx,y:dy,z:dz}=dir;
    function project(x,y,z,flux){
      const tx=dx?(x+Math.sign(dx)*w)/dx:Infinity,ty=y/dy,tz=dz?(z+Math.sign(dz)*l)/dz:Infinity;
      const t=Math.min(tx,ty,tz);
      if(t<=0)return;
      const axis=t===ty?1:t===tx?0:2;
      const sign=Math.sign(axis===1?dy:axis===0?dx:dz);
      const hit=patch(x-t*dx,y-t*dy,z-t*dz,axis,sign,1);
      if(axis===2 && passage?.side===-sign && hit.y<passageHeight && Math.abs(hit.x-passage.x)<passageWidth/2)return;
      const ground=axis===1;
      const incidence=Math.abs(axis===1?dy:axis===0?dx:dz);
      const area=flux/Math.max(.04,incidence);
      // Integrate over an equivalent finite disc for each patch. Broad
      // receivers should not flare when a beam crosses a patch centre.
      const albedo=ground?(study?.24:.10):.42;
      for(let i=0;i<n;i++){
        const cell=cells[i];
        if(cell.axis===axis && cell.sign===sign)continue;
        hit.area=area+.32*cell.area;
        returned[2*i+(ground?0:1)]+=albedo*factor(cell,hit)*flux/hit.area;
      }
    }
    if(study && dx<-.075 && dy>.035){
      const {sill,head,frame,glass,bead,apron,lintel,liner}=studySection;
      const span=openingWidth-2*(frame+bead);
      const low=sill+apron+.042+bead,high=head-lintel-.042-bead;
      const through=(glass+.06)/-dx;
      const bays=Math.round(2*l/bayPitch);
      const sampleArea=span*(high-low)/24;
      for(let k=0;k<bays;k++)for(let j=0;j<4;j++)for(let i=0;i<6;i++){
        const u=span*((i+.5)/6-.5),y=low+(j+.5)*(high-low)/4;
        const z=-l+(k+.5)*bayPitch+u;
        if(y-dy*through<sill+apron || Math.abs(u-dz*through)>openingWidth/2-liner)continue;
        if(passage?.court){
          const t=(wellSection.top-y)/dy;
          if(glass-t*dx>wellSection.far || Math.abs(z+dz*t)>l-wellSection.end)continue;
        }
        project(-w,y-dy*through,z-dz*through,-dx*sampleArea*.84);
      }
    }else if(!study && dy>.055){
      const rows=Math.max(4,Math.ceil(2*halfPaneZ/.38));
      for(let j=0;j<rows;j++)for(let i=0;i<4;i++){
        const x=apertureX+halfPaneX*((i+.5)*.5-1);
        const z=apertureZ+halfPaneZ*(2*(j+.5)/rows-1);
        const run=.30/dy;
        if(Math.abs(x-dx*run-apertureX)>halfPaneX || Math.abs(z-dz*run-apertureZ)>halfPaneZ)continue;
        project(x-dx*run,h-.20,z-dz*run,dy*halfPaneX*halfPaneZ/rows);
      }
    }
    // The other two channels already store the lamp and sky solution.
    for(let i=0;i<n;i++){
      const k=4*cells[i].offset;
      bytes[k+2]=Math.round(255*Math.min(1,Math.sqrt(returned[2*i])));
      bytes[k+3]=Math.round(255*Math.min(1,Math.sqrt(returned[2*i+1])));
    }
    map.needsUpdate=true;
  }
  map.name="gallery-diffuse-transfer";
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  const f=x=>x.toFixed(4);
  return {map,relight,daylight,install(shader){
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
    vec2 tileUV=lookup/vec2(${f(width)},${f(height*2)});
    vec4 roomIrradiance=texture2D(diffuseTransfer,tileUV);
    vec3 pools=texture2D(diffuseTransfer,tileUV+vec2(0.,.5)).rgb;
    vec3 returnLight=roomIrradiance.x*vec3(.97,.88,.77)+roomIrradiance.y*skyLevel*mix(windowRGB,vec3(.82,.91,1.),.34);
    ${fitted?`
    vec2 scatter=roomIrradiance.ba*roomIrradiance.ba;
    vec3 floorReflectance=${study?"vec3(1.44,.88,.51)":"vec3(.89,1.,1.12)"};
    returnLight+=(scatter.x*floorReflectance+scatter.y*vec3(1.06,1.,.92))*sunLevel*sunRGB*${study?"4.25":"2.61"};
    `:""}
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*(returnLight+pools*pools)*${f(gain)};
  `};
}
