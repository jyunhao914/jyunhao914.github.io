import {feedingGround} from "./dovecote-site.js?v=path178";
import {forestEdge} from "./forest-edge.js?v=plant201";
import {vergeFlowers} from "./flora-understory.js?v=plant201";
import {paintFlora} from "./flora-atlas.js?v=light191";
import {districtPath,lakeRadius} from "./garden-districts.js?v=ground183";
// The underlayer is resolved at a fixed scale irrespective of how many
// foreground blades a device draws. Each seed lays down a few tapering
// ribbons with their own curved midrib, folded edges and overlapping tips.
// R stores light through the thatch, GB its local slope, A the mineral grit.
// Wrap the strokes in pixel space so filtering never exposes tile seams.
const swards=new WeakMap();
function growthMap(T){
  const size=512,pixels=new Uint8Array(size*size*4),mask=size-1;
  let seed=35947;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<pixels.length;i+=4){
    pixels[i]=31+41*rand();pixels[i+1]=pixels[i+2]=128;
    pixels[i+3]=255*rand();
  }
  for(let i=0;i<1150;i++){
    const x=size*rand(),z=size*rand(),bearing=6.283*rand();
    for(let j=0;j<6;j++){
      const a=bearing+2.4*j+.67*rand(),dx=Math.cos(a),dz=Math.sin(a);
      const length=10+27*rand(),curve=(rand()-.5)*.83;
      const taper=1.23+1.25*rand(),tint=77+98*rand();
      for(let k=0;k<length;k++){
        const t=k/length,offset=curve*t*k,width=taper*(1.-.82*t*t);
        const u=x+dx*k-dz*offset,v=z+dz*k+dx*offset;
        const brightness=tint*(.45+.83*t);
        for(let q=-width;q<=width;q+=.8){
          const ix=Math.floor(u-dz*q),iz=Math.floor(v+dx*q),r=q/width;
          const index=(((iz&mask)*size)+(ix&mask))*4;
          pixels[index]=Math.min(255,brightness*(1.-.21*r));
          pixels[index+1]=128+67*dx-87*dz*r;
          pixels[index+2]=128+67*dz+87*dx*r;
        }
      }
    }
  }
  const tex=new T.DataTexture(pixels,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.anisotropy=4;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.name="Fescue and mineral grit";tex.needsUpdate=true;
  return tex;
}

// Dirt along the east paths, between the parterres and around tree trunks.
// Bake from the same footprints used to exclude grass. One sample per
// 12.5 cm is enough for wear; the finer ragged edges come from the thatch.
function vergeMap(T,barriers){
  const density=8,w=64*density,h=64*density,left=16,top=-50;
  const pixels=new Uint8Array(w*h);
  for(let j=0;j<h;j++){
    const z=top+(j+.5)/density;
    for(let i=0;i<w;i++){
      const x=left+(i+.5)/density;
      if(districtPath(x,z)||feedingGround(x,z))pixels[j*w+i]=255;
    }
  }
  for(const {x,z,width,depth} of barriers){
    const u=(x-left)*density-.5,v=(z-top)*density-.5;
    const halfX=width*density*.5,halfZ=depth*density*.5;
    const r=Math.max(halfX,halfZ);
    // Broad root flare under trees, tighter contact under stone borders.
    const stem=r<2.4 && Math.min(halfX,halfZ)>1;
    const span=stem?density*.76:1;
    const minX=Math.max(1,Math.floor(u-halfX-span)),maxX=Math.min(w-2,u+halfX+span);
    const minZ=Math.max(1,Math.floor(v-halfZ-span)),maxZ=Math.min(h-2,v+halfZ+span);
    for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
      const d=stem?Math.hypot(i-u,j-v)-r:Math.max(Math.abs(i-u)-halfX,Math.abs(j-v)-halfZ);
      const k=j*w+i;
      pixels[k]=Math.max(pixels[k],255*(1-T.MathUtils.smoothstep(d,0,span)));
    }
  }
  // Fade to untouched grass at the four edges. A clamped sampler must
  // never extend a stone or trunk beyond the edge of the survey.
  const temp=new Uint8Array(pixels.length);
  for(let j=0;j<h;j++)for(let i=j*w+2;i<(j+1)*w-2;i++)
    temp[i]=(pixels[i-2]+4*pixels[i-1]+6*pixels[i]+4*pixels[i+1]+pixels[i+2])>>4;
  pixels.fill(0);
  for(let i=2*w;i<pixels.length-2*w;i++)
    pixels[i]=(temp[i-2*w]+4*temp[i-w]+6*temp[i]+4*temp[i+w]+temp[i+2*w])>>4;
  const tex=new T.DataTexture(pixels,w,h,T.RedFormat);
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.name="Garden verges";tex.needsUpdate=true;
  function wear(x,z){
    const u=Math.floor((x-left)*density),v=Math.floor((z-top)*density);
    return u>=0&&u<w&&v>=0&&v<h?pixels[v*w+u]/255:0;
  }
  return {verge:tex,wear};
}

// Broad stands of grass dry from the tips down. Sample the same slowly
// turning, non-aligned swaths for the soil, cutouts and individual blades.
// Soil pigment is interpolated over the existing terrain vertices, so a
// change of camera height or mip level can't reseed a patch.
function strawAge(x,z){
  const bend=.91*Math.sin(.57*x-.34*z)+.72*Math.cos(.39*z+.22*x);
  return .48+.21*Math.sin(.84*x+.48*z+bend)+.16*Math.cos(.92*z-.3*x-.73*bend)
    +.105*Math.sin(1.47*z+.96*x+.9*bend);
}
// The grit channel already provides independent, stable noise. Interpolate
// it on a rotated, roughly half-metre grid when planting. This gives
// neighbouring crowns related heights, pigment and lay across plot seams.
function patchField({image:{data,width}}){
  const mask=width-1;
  const at=(i,j)=>data[4*((j&mask)*width+(i&mask))+3];
  return (x,z)=>{
    const a=1.53*x+.87*z,b=1.91*z-.96*x;
    const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
    const p=u*u*(3-2*u),q=v*v*(3-2*v);
    const lo=at(i,j)*(1-p)+at(i+1,j)*p;
    const hi=at(i,j+1)*(1-p)+at(i+1,j+1)*p;
    return (lo*(1-q)+hi*q)/127.5-1;
  };
}
function tintSward(turf){
  const {position,color}=turf.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    const mix=Math.max(0,Math.min(1,(position.getY(i)+.2)*10));
    const age=(strawAge(x,z)-.48)*mix;
    color.setXYZ(i,1+.85*age,1+.42*age,1-.21*age);
  }
  color.needsUpdate=true;
}

// The cut lawn, wooded banks and stream bed share one surface. Vary the
// undergrowth at plot, patch and blade scales to avoid repeating sod squares.
export function groundCover(shader,woodland,depth,footing){
  shader.uniforms.footing={value:footing};
  shader.uniforms.woodland={value:woodland};
  const {sward,verge}=swards.get(shader.uniforms.parkShadows)??{};
  shader.uniforms.sward={value:sward};
  shader.uniforms.verge={value:verge};
  shader.fragmentShader="uniform sampler2D woodland,footing,sward,verge;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
    vec2 bed=groundPoint.xz-vec2(0.,${depth.toFixed(3)});
    // Compute the texture footprint before neighbouring pixels can take
    // different branches at the forest and gravel boundaries.
    vec2 bedDx=dFdx(bed),bedDy=dFdy(bed);
    vec3 weights=vec3(.2126,.7152,.0722);
    mat2 turn=mat2(.819,.574,-.574,.819);
    // Keep the large irregular patches when looking along the grass.
    // Their slow warp breaks up the smaller repeated fibres below.
    float slope=dot(texture2D(map,turn*bed*.039,3.).rgb,weights);
    float patchiness=dot(texture2D(map,bed*.091+vec2(.07,.34),2.).rgb,weights);
    vec2 variation=clamp((vec2(slope,patchiness)-.112)*vec2(29.,26.),-.8,.9);
    vec2 patchUV=bed*.46+variation*.015;
    vec3 leaves=texture2D(woodland,turn*patchUV).rgb;
    vec3 cut=texture2D(map,patchUV*.96).rgb;
    float grain=clamp(1.+5.8*(dot(cut,weights)-.106)+1.8*(dot(leaves,weights)-.204),.41,1.87);
    // Keep broad patches of fresh and drying turf legible after fine
    // blades have disappeared into the mip levels at glancing angles.
    float fertility=clamp(.55+.16*variation.x+.11*variation.y+.075*(grain-1.),0.,1.);
    vec3 turf=mix(vec3(.113,.141,.056),vec3(.037,.104,.047),fertility);
    vec3 leafTint=gardenLeaf/max(.02,dot(gardenLeaf,weights));
    turf=mix(turf,dot(turf,weights)*leafTint,.21);
    float along=max(abs(bed.x)-20.,max(-bed.y-57.,bed.y-22.));
    float wild=smoothstep(-2.,9.,along+variation.x*6.+variation.y*3.);
    vec2 samplePos=bed+vec2(0.,19.);
    float mulch=texture2D(parkShadows,.5+samplePos/128.).r*(1.-smoothstep(55.,64.,max(abs(samplePos.x),abs(samplePos.y))));
    float floorMix=clamp(wild*.24+mulch*.78+.21*variation.y-.24*variation.x,0.,1.);
    // Follow the same irregular crown neighbourhoods used by the blades
    // below. Tap the grit channel at texel centres, at the planting scale,
    // so the lawns keep their patchy growth from the elevated approach.
    vec2 cells=vec2(1.53*bed.x+.87*bed.y,1.91*bed.y-.96*bed.x);
    vec2 eased=floor(cells)+smoothstep(vec2(0.),vec2(1.),fract(cells));
    float straw=textureLod(sward,(eased+.5)/vec2(textureSize(sward,0)),0.).a-.5;
    float oldGrass=clamp(1.11*straw+.12*(grain-1.)+.10*variation.y,-.52,.54);
    turf*=1.+vec3(.85,.34,-.13)*oldGrass*(1.-wild);
    turf*=mix(1.,.86+.13*variation.x,wild);
    vec3 floorColor=leaves*mix(vec3(.47,.5,.33),vec3(.26,.56,.51),fertility)*mix(1.,.84,wild);
    turf=mix(turf*mix(1.,grain,.77),floorColor,floorMix);
    // Widen the hummocks under crown cover on both forest banks.
    // Keep the soil variable at distance as the individual leaves resolve
    // into a single texel, and cool the foot of a slope in the shade.
    float edgeRange=max(bed.y-19.,-bed.y-56.5);
    float copse=smoothstep(.05,3.1,edgeRange)*(1.-smoothstep(20.,26.,abs(bed.x)))
      *(1.-smoothstep(9.,15.,edgeRange)*step(bed.y,0.));
    if(copse>0.){
      vec3 humus=textureGrad(woodland,vec2(.19,.44)+turn*turn*bed*.078,
        turn*turn*bedDx*.078,turn*turn*bedDy*.078).rgb;
      float dapple=clamp((dot(humus,weights)-.131)*4.6,-.3,.94);
      float damp=clamp(.33+mulch*.76+.37*dapple-.28*variation.x+.22*variation.y,0.,1.);
      float auburn=smoothstep(.0,.21,gardenLeaf.r-gardenLeaf.g);
      vec3 stain=mix(vec3(.27,.43,.24),vec3(.54,.37,.16),auburn);
      vec3 duff=mix(leaves,humus,.32)*stain*(.74+.51*dapple);
      vec3 moss=turf*vec3(.85,1.09,.96)*(.72+.78*dapple);
      turf=mix(turf,mix(moss,duff,damp),copse);
    }
    // Fine thatch is most distinct in shallow light. Track the turf
    // direction and wear at the soil edge of the arrival walk.
    vec2 fibreUV=turn*bed*vec2(1.73,.95);
    float fibre=dot(texture2D(map,fibreUV).rgb,weights)-.105;
    float foot=abs(bed.x-.28+2.65*smoothstep(1.,14.,bed.y))-(2.43-1.115*smoothstep(1.,8.,bed.y));
    float curve=length(max(vec2(abs(bed.x)-15.,abs(bed.y+18.75)-33.25),0.));
    // Cap the entrance walk where the last flagstone meets the gate.
    float vergeGap=min(abs(curve-3.)-1.28,max(foot,abs(bed.y-13.5)-13.5));
    float rim=1.-smoothstep(.04,.34,vergeGap+.16*(grain-1.));
    float walking=texture2D(verge,(bed-vec2(16.,-50.))/64.).r;
    float worn=max(rim,smoothstep(.01,.61,walking*(1.4-.39*grain)));
    float macro=texture2D(woodland,bed*.81+turn*variation*.016).g;
    // Fescue swirls at the border of each mowing pass. The tightest fibres
    // fade into a bed of cool green as their footprint falls below a pixel.
    float pixel=length(abs(bedDx)+abs(bedDy));
    float close=1.-smoothstep(.004,.056,pixel);
    vec2 shear=bed+variation*.009;
    vec4 tuft=texture2D(sward,turn*shear*1.38);
    vec4 curl=texture2D(sward,vec2(-shear.y,shear.x)*.827);
    float mixBlade=clamp(.54+.49*variation.y,.18,.86);
    float film=mix(curl.r,tuft.r,mixBlade);
    vec2 relief=mix(vec2(curl.b,1.-curl.g)-.5,(tuft.gb-.5)*turn,mixBlade);
    // Keep the highlight on the pale edge of a blade, not the whole patch.
    turf+=vec3(.033,.029,.008)*smoothstep(.54,.8,film)*close;
    turf*=mix(1.,clamp(1.+2.45*(film-.383),.42,1.75),close);
    // Low tufts keep catching the sun after individual geometry folds
    // away. Their mipped blades are the height and slope of whole clumps
    // here, rather than individual leaves. Two different grain directions
    // keep the newly cut and mature tufts from marching in rows.
    vec4 bent=texture2D(sward,turn*bed*.173+variation*.006);
    vec4 tufted=texture2D(sward,bed*.281+variation*.008);
    float tuftLight=mix(bent.r,tufted.r,mixBlade);
    float tips=smoothstep(.49,.74,tuftLight);
    float meadow=(1.-.64*close)*(1.-.62*mulch);
    turf*=mix(1.,clamp(1.+1.74*(tuftLight-.383),.52,1.61),meadow);
    turf+=vec3(.023,.031,.012)*tips*meadow;
    vec2 lean=mix((bent.gb-.5)*turn,tufted.gb-.5,mixBlade);
    vec2 turfSlope=relief*(1.17*close)+lean*(.88*meadow);
    // The mat under the upstanding blades is optically deeper
    // than the mown verge. Match the far field as leaf detail fades.
    float cover=close*(1.-worn)*(1.-mulch);
    turf*=clamp(.69+1.06*macro+1.72*fibre+.13*variation.y,.50,1.44)*(1.-.31*cover);
    vec3 gravelly=vec3(.103,.073,.035)*(.72+.21*grain+.61*(film-.38));
    turf=mix(turf,gravelly,.65*worn)*(1.-.39*worn);
    turfSlope*=1.-.73*worn;
    float bank=1.-smoothstep(-.36,-.096,groundPoint.y);
    turf=mix(turf,vec3(.114,.083,.049)*grain,bank);
    // A shallow gravel bed raked around the two stone groups. Follow the
    // edge of the dry stream, resolving to its mean tone at long range.
    vec2 court=bed-vec2(5.32,9.54);
    float lip=length(court/vec2(2.72,3.83))+.069*sin(court.y*1.17+1.3*court.x)+.03*(grain-1.);
    if(lip<1.08){
      float island=length((bed-vec2(5.58,8.02))*vec2(.91,1.13));
      float reef=length((bed-vec2(6.04,11.56))*vec2(.94,1.18));
      float field=min(island,reef);
      // The comb marks are geometry. Sample smaller chips independently
      // of the direction of the strokes so light travels over their crests.
      vec4 chip=textureGrad(sward,turn*bed*.41,turn*bedDx*.41,turn*bedDy*.41);
      vec4 chipB=textureGrad(sward,bed*.65+vec2(.04,.2),bedDx*.65,bedDy*.65);
      vec2 grit=vec2(tuft.a,curl.a)-.5;
      float granular=textureGrad(woodland,bed*2.47,bedDx*2.47,bedDy*2.47).g;
      float sand=smoothstep(.54,.99,field)*(1.-smoothstep(.978,1.011,lip));
      vec2 gritSlope=vec2(chip.a,chipB.a)-.5;
      float grains=clamp(.99+dot(grit,vec2(.58,.33))+dot(gritSlope,vec2(.44,.25)),.44,1.62);
      turfSlope=mix(turfSlope,gritSlope*.46+grit*.38,sand);
      vec3 gravel=vec3(.48,.465,.418)*(.69+.117*grain+1.01*granular)*grains;
      gravel*=mix(vec3(.80,.85,.90),vec3(1.14,1.09,1.015),chip.a);
      gravel*=1.-.39*gardenWeather.y;
      // Moss collects against the cool faces of the rocks, following
      // microvariations in the matrix, leaving the raked sand clear.
      float mossEdge=field+.23*(grain-1.)+.154*variation.y+.088*gritSlope.x;
      float moss=1.-smoothstep(.71,.84,mossEdge);
      vec2 lamp=abs(bed-vec2(5.69,12.96))-vec2(.218);
      float feet=length(max(abs(lamp)-.073,0.));
      gravel*=1.-.52*exp(-feet*16.);
      gravel=mix(gravel,vec3(.076,.124,.024)*grain*clamp(1.+fibre*6.+.64*gritSlope.y,.5,1.48),moss);
      gravel*=1.-.31*smoothstep(.90,1.04,lip);

      gravel=mix(gravel,turf*.8,.8*(1.-smoothstep(.44,.89,field+.37*(grain-1.))));
      if(vMapUv.y<0.){
        // Multi-scale moss nap and yellow-green tips on the convex pads.
        float stem=smoothstep(.0,.044,vMapUv.x);
        float tips=clamp(.25*variation.y+.23*grain+.28*stem+3.1*fibre+.62*gritSlope.x+1.3*granular,.0,1.);
        float dry=smoothstep(.2,.72,film-.22*variation.y+.1*(1.-stem));
        vec3 nap=mix(vec3(.016,.038,.008),mix(vec3(.114,.201,.051),vec3(.219,.248,.055),dry),tips);
        nap*=clamp(.67+.82*film+.95*gritSlope.y,.45,1.67);
        float border=smoothstep(.0,.026,vMapUv.x+.013*grit.x+.009*gritSlope.y);
        gravel=mix(gravel,nap,border);
        turfSlope=mix(turfSlope,gritSlope*.91+relief*1.26,border);
      }
      float edge=lip+.027*(film-.38)+.021*grit.x+.016*variation.y;
      float seam=exp(-124.*abs(edge-.997));
      turf=mix(gravel,turf,smoothstep(.988,1.006,edge))*(1.-.38*seam);
    }
    turf*=1.-.74*texture2D(footing,(bed-vec2(0.,2.))/vec2(10.,16.)).r;
    diffuseColor.rgb=mix(turf,vec3(.67,.72,.71),gardenWeather.z*smoothstep(.47,1.48,grain));
  `).replace("#include <normal_fragment_maps>",`
    #include <normal_fragment_maps>
    normal=normalize(normal+mat3(viewMatrix)*vec3(turfSlope.x,0.,turfSlope.y));
  `);
}

// These cutouts are narrow groups of blades, not view-aligned billboards.
// The root clumps have different lean, density, age and seed formation.
function bladeMap(T) {
  const canvas=document.createElement("canvas"),side=128;
  canvas.width=canvas.height=4*side;
  const ctx=canvas.getContext("2d");
  let seed=29837;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<16;i++){
    ctx.save();
    ctx.translate(side*(i%4+.5),side*(1+Math.floor(i/4))-3);
    const lean=10*(random()-.5);
    for(let j=0;j<43;j++){
      const x=(random()-.5)*96,dx=lean+x*.25+(random()-.5)*27;
      const length=(.43+.57*random())*(1-.31*Math.abs(x)/42)*(i%4===1?95:117);
      const point=Math.min(60,Math.max(-60,x+dx)),c=x+(point-x)*.33;
      const l=Math.round(142+random()*110),w=.66+random()*1.46;
      ctx.fillStyle='rgb('+l+','+l+','+l+')';
      ctx.beginPath();ctx.moveTo(x-w,0);
      ctx.quadraticCurveTo(c-w,-length*.68,point,-length);
      ctx.quadraticCurveTo(c+w,-length*.60,x+w,0);
      ctx.fill();
      if(i%4===1 && j<5){
        ctx.strokeStyle="#d6c195";ctx.lineWidth=1.1;
        ctx.beginPath();ctx.moveTo(x,0);ctx.quadraticCurveTo(c,-76,point,-108);ctx.stroke();
        ctx.fillStyle="#ffe3a0";ctx.beginPath();ctx.ellipse(point,-111,1.5,7,(point-x)/72,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.restore();
  }
  const tex=new T.CanvasTexture(canvas);
  tex.anisotropy=2;return tex;
}

// A visitor-sized strip of pasture, addressed in garden coordinates.
// Hooves and paws bend both grass layers. The imprint relaxes more slowly
// than the contact shade, so lifting a foot doesn't lift the turf with it.
// The strip wraps; a texel only belongs to a single physical patch of soil.
const pressureFields=new WeakMap();
const turfSpan=16;
const outsideMeadow=()=>{};
export function turfPressure(root){
  return pressureFields.get(root)?.press??outsideMeadow;
}
export function pressureField(T,root,textures){
  const n=512,pitch=n/turfSpan,half=turfSpan/2;
  const pixels=new Uint8Array(2*n*n),touched=new Set();
  const texture=new T.DataTexture(pixels,n,n,T.RGFormat);
  texture.name="turf-pressure";
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.needsUpdate=true;
  textures.push(texture);
  const origin=new T.Vector2();
  let last,enabled=false,dirty=false;
  function mark(){
    if(!dirty)texture.needsUpdate=true;
    dirty=true;
  }
  function frame(x,z,now,reduced,visible){
    dirty=false;
    enabled=visible;
    const delta=Math.max(0,(now-(last??now))*.001);
    last=now;
    const jump=!visible || Math.abs(x-origin.x)>1 || Math.abs(z-origin.y)>1;
    const release=reduced||jump?0:Math.exp(-delta*4.7);
    for(const i of touched){
      // Discard old contacts before their wrapped copies enter view.
      const u=(i/2%n+.5)/pitch,v=(Math.floor(i/2/n)+.5)/pitch;
      const dx=u+Math.round((origin.x-u)/turfSpan)*turfSpan-x;
      const dz=v+Math.round((origin.y-v)/turfSpan)*turfSpan-z;
      const edge=Math.max(Math.abs(dx),Math.abs(dz));
      pixels[i]=edge>half-.08?0:pixels[i]*release;
      pixels[i+1]=0;
      if(!pixels[i])touched.delete(i);
      mark();
    }
    origin.set(x,z);
  }
  function press(x,z,yaw,rx,rz,weight){
    if(!enabled||weight<=0)return;
    const dist=Math.max(Math.abs(origin.x-x),Math.abs(origin.y-z));
    if(dist>half-.56)return;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const strength=weight*Math.min(1,half-.56-dist);
    const r=Math.max(rx,rz),ax=Math.floor((x-r)*pitch),az=Math.floor((z-r)*pitch);
    const bx=Math.ceil((x+r)*pitch),bz=Math.ceil((z+r)*pitch);
    for(let j=az;j<bz;j++)for(let k=ax;k<bx;k++){
      const dx=(k+.5)/pitch-x,dz=(j+.5)/pitch-z;
      const d=((dx*c-dz*s)/rx)**2+((dx*s+dz*c)/rz)**2;
      if(d>=1)continue;
      const i=2*((j&(n-1))*n+(k&(n-1)));
      const w=strength*(1-T.MathUtils.smoothstep(d,.18,1));
      pixels[i]=Math.max(pixels[i],255*w);
      pixels[i+1]=Math.max(pixels[i+1],255*w*(1-d));
      touched.add(i);
    }
    mark();
  }
  function bind(shader){
    shader.uniforms.turfMarks={value:texture};
    shader.uniforms.turfOrigin={value:origin};
    shader.vertexShader=`
      uniform sampler2D turfMarks;
      uniform vec2 turfOrigin;
      vec2 turfLoad(vec2 p){
        vec2 delta=abs(p-turfOrigin);
        if(max(delta.x,delta.y)>7.91)return vec2(0.);
        return texture2D(turfMarks,p/${turfSpan.toFixed(1)}).rg;
      }
    `+shader.vertexShader;
  }
  pressureFields.set(root,{press});
  return {bind,frame};
}

// A clump spreads across several centimetres of hillside. Read the
// actual triangle under each ribbon rather than lifting the whole fan to
// the height of its centre. One nearest texel holds the two planes of a
// cell. Fold the finer stream grid into the regular metre-spaced survey.
export function rootSurface(T,turf,textures){
  const {widthSegments:w,heightSegments:h}=turf.parameters;
  const p=turf.attributes.position,values=new Float32Array(4*w*h);
  function axis(count,at,coord){
    const runs=[];
    for(let i=0;i<count;i++){
      const step=at(i+1)-at(i);
      if(step>1)continue; // Distant landscape outside the planted grounds.
      if(runs.at(-1)?.step!==step)runs.push({step,start:at(i),index:i});
      runs.at(-1).end=at(i+1);
    }
    const start=runs[0],end=runs.at(-1);
    const linear="("+coord+" - "+start.start.toFixed(1)+") + "+start.index.toFixed(1);
    const extra=runs.filter(r=>r.step<1).map(r=>
      " + "+(1/r.step-1).toFixed(1)+"*clamp("+coord+" - "+r.start.toFixed(1)+",0.,"+(r.end-r.start).toFixed(1)+")");
    return {map:linear+extra.join(""),limit:coord+" < "+start.start.toFixed(1)+" || "+coord+" >= "+end.end.toFixed(1)};
  }
  const u=axis(w,i=>p.getX(i),"point.x"),v=axis(h,i=>p.getZ(i*(w+1)),"point.y");
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*(w+1)+i,t=4*(j*w+i);
    const a=p.getY(k),b=p.getY(k+1),c=p.getY(k+w+1),d=p.getY(k+w+2);
    values[t]=a;values[t+1]=b-a;values[t+2]=c-a;values[t+3]=a-b-c+d;
  }
  const cells=new T.DataTexture(values,w,h,T.RGBAFormat,T.FloatType);
  cells.name="Lawn triangles";cells.needsUpdate=true;textures.push(cells);
  return shader=>{
    shader.uniforms.lawnCells={value:cells};
    shader.vertexShader=`
      uniform highp sampler2D lawnCells;
      float soilHeight(vec2 point,float fallback){
        if(${u.limit} || ${v.limit})return fallback;
        vec2 cell=vec2(${u.map},${v.map});
        vec4 plane=texelFetch(lawnCells,ivec2(cell),0);
        vec2 f=fract(cell);
        return plane.x+dot(plane.yz,f)+plane.w*max(0.,f.x+f.y-1.);
      }
    `+shader.vertexShader;
  };
}

function grassMaterial(T,atlas,daylight,parkShadows,canopy,reach,field){
  const m=new T.MeshStandardMaterial({map:atlas,roughness:1,side:T.DoubleSide,alphaTest:.216});
  m.onBeforeCompile=s=>{
    field.bind(s);field.roots(s);
    Object.assign(s.uniforms,daylight.uniforms,{parkShadows,leafLight:{value:canopy}});
    s.vertexShader=`
      attribute vec4 clump,straw;
      uniform vec4 parkWind;
      uniform sampler2D parkShadows,leafLight;
      uniform vec3 gardenRay,gardenLeaf;
      uniform float gardenSunPower;
      varying vec3 bladeTint,plotShade;varying vec2 bladeTilt;
      `+s.vertexShader
      .replace("#include <uv_vertex>",`#include <uv_vertex>
        vMapUv=(uv+vec2(mod(straw.y,4.),floor(straw.y*.25)))*.25;
      `)
      .replace("#include <begin_vertex>",`
        vec3 base=clump.xyz;
        vec3 centre=(modelMatrix*vec4(base,1.)).xyz;
        float radius=${reach.toFixed(2)}*(.82+.18*fract(straw.x*1.2));
        float factor=1.-smoothstep(radius*.50,radius*1.15,distance(cameraPosition,centre));
        vec2 axis=vec2(cos(straw.x),sin(straw.x));
        float sway=sin(dot(parkWind.xy,base.xz)*1.65-parkWind.w*2.63);
        vec2 breeze=(.056+.112*sway)*parkWind.xy*parkWind.z;
        float blade=position.y;
        // Avoid giving every clump the same silhouette. The end tufts
        // lean out in different directions and have uneven cut heights.
        float scale=clump.w*factor*mix(.83,.75,smoothstep(1.5,6.2,distance(cameraPosition,centre)));
        float rake=sin(5.13*straw.x+position.x*3.74);
        float crown=.987+blade*(.23*rake-.16*position.x*position.x);
        bladeTilt=(axis*(.29*position.x+.21*straw.z)+vec2(-axis.y,axis.x)*(.24*rake+.21*blade)
          +breeze*blade)*(.49+.51*blade);
        vec2 tip=scale*(blade*breeze+vec2(-axis.y,axis.x)*
          (straw.z*position.z+blade*(straw.z*.71+position.x*.76+.35*rake)));
        vec3 transformed=base;
        transformed.xz+=axis*(position.x*scale*2.23)+tip;
        vec2 load=max(turfLoad(transformed.xz),turfLoad(base.xz));
        transformed.y=soilHeight(transformed.xz,base.y)+blade*scale*crown*(1.-.97*load.x)-.006;
        vec3 field=texture2D(parkShadows,.5+(base.xz+vec2(0.,19.))/128.).rgb;
        vec2 sun=base.xz+gardenRay.xz/max(.15,gardenRay.y)*6.8;
        float through=texture2D(leafLight,vec2(.067*sun.x+.031*sun.y+.39,.082*sun.y-.021*sun.x+.17)).r;
        plotShade=vec3(field.r,field.g*(1.-.30*through)*gardenSunPower,field.b);
        vec3 green=mix(vec3(.028,.095,.047),vec3(.154,.173,.057),straw.w);
        // Keep root thatch dark and let sun pick up thin blade tips.
        float sheen=.26*max(.0,dot(gardenRay.xz,axis))*gardenSunPower;
        green+=vec3(.073,.051,.015)*smoothstep(.83,.99,fract(straw.x*9.2))*blade;
        bladeTint=mix(green,green*gardenLeaf/max(.025,dot(gardenLeaf,vec3(.21,.72,.07))),.26)
          *mix(.56,1.61+sheen,blade)*(1.-.54*load.y)*(.88+.28*fract(straw.x*4.2));
      `);
    s.fragmentShader="varying vec3 bladeTint,plotShade;varying vec2 bladeTilt;uniform vec4 gardenWeather;uniform float gardenNight;\n"+s.fragmentShader
      .replace("#include <map_fragment>",`#include <map_fragment>
        // Thin blades cover only part of a texel. Recover the blade
        // colour before applying the varied turf pigment, keeping the
        // distant mip levels from collapsing into dark root clusters.
        float vein=clamp(sampledDiffuseColor.g/max(.22,sampledDiffuseColor.a),0.,1.);
        diffuseColor.rgb=(.76+.44*vein)*mix(bladeTint,vec3(.6,.62,.55),gardenWeather.z*.8);
      `)
      .replace("#include <normal_fragment_maps>",`
        normal=normalize(mat3(viewMatrix)*vec3(bladeTilt.x,1.,bladeTilt.y));
      `)
      .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        reflectedLight.directSpecular=reflectedLight.indirectSpecular=vec3(0.);
        reflectedLight.directDiffuse*=(1.-plotShade.y)*(1.-plotShade.x*.58);
        reflectedLight.indirectDiffuse*=(1.-.72*plotShade.x)*(1.-.33*plotShade.y);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*gardenNight*
          (vec3(.073,.115,.17)+vec3(1.,.61,.31)*plotShade.b*1.31)*(1.-.34*plotShade.x);
      `);
  };
  return m;
}

// Interpolate the actual two triangles of each lawn cell. The procedural
// soil height between vertices can differ by several centimetres on slopes.
export function lawnSurface(turf){
  const {widthSegments:n,heightSegments:m}=turf.parameters;
  const point=turf.attributes.position,stride=n+1;
  function interval(v,axis){
    let lo=0,hi=axis.length-1;
    while(hi>lo+1){const k=(lo+hi)>>1;if(axis[k]>v)hi=k;else lo=k;}
    return lo;
  }
  const xs=Array.from({length:stride},(_,i)=>point.getX(i));
  const zs=Array.from({length:m+1},(_,i)=>point.getZ(stride*i));
  return (x,z)=>{
    const i=interval(x,xs),j=interval(z,zs),k=i+stride*j;
    const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
    const b=point.getY(k+stride),c=point.getY(k+1);
    return u+v<=1?point.getY(k)*(1-u-v)+b*v+c*u:
      point.getY(k+stride+1)*(u+v-1)+b*(1-u)+c*(1-v);
  };
}

// Each slab is a stitched shell with a single open rim buried in the
// soil. Opposite edge pairs cancel, leaving the footprint alone for lawn
// clearance. A plot then checks a few rims instead of every bevel triangle.
function slabClearance(geometry){
  if(!geometry)return ()=>1;
  const points=geometry.attributes.position,index=geometry.index;
  const rim=new Map(),count=points.count,shapes=[];
  for(let i=0;i<index.count;i+=3){
    for(let j=0;j<3;j++){
      const a=index.getX(i+j),b=index.getX(i+(j+1)%3);
      if(!rim.delete(b*count+a))rim.set(a*count+b,b);
    }
  }
  const next=new Map();
  for(const [key,b] of rim)next.set((key-b)/count,b);
  while(next.size){
    const edges=[];
    let a=next.keys().next().value;
    let left=Infinity,right=-Infinity,front=Infinity,back=-Infinity;
    while(next.has(a)){
      const b=next.get(a),x=points.getX(a),z=points.getZ(a);
      next.delete(a);
      const dx=points.getX(b)-x,dz=points.getZ(b)-z;
      edges.push({x,z,dx,dz,inv:1/(dx*dx+dz*dz)});
      left=Math.min(left,x);right=Math.max(right,x);
      front=Math.min(front,z);back=Math.max(back,z);
      a=b;
    }
    shapes.push({edges,left:left-.32,right:right+.32,front:front-.32,back:back+.32});
  }
  return (x,z)=>{
    let d=1;
    for(const shape of shapes){
      if(x<shape.left||x>shape.right||z<shape.front||z>shape.back)continue;
      let inside=false;
      for(const e of shape.edges){
        const u=x-e.x,v=z-e.z;
        if((v<0)!==(v<e.dz) && u<e.dx*v/e.dz)inside=!inside;
        const t=Math.min(1,Math.max(0,(u*e.dx+v*e.dz)*e.inv));
        d=Math.min(d,(u-e.dx*t)**2+(v-e.dz*t)**2);
      }
      if(inside)return 0;
    }
    return Math.sqrt(d);
  };
}

// A fixed pool of small plots follows a visitor. Each plot is seeded by
// its garden coordinates, so looking away or revisiting never resows it.
// Only the plots near the walker need individual blades. A single seed
// point drives a small rosette of bent ribbons, with the same root height,
// plant clearance and seasonal light as the surrounding sward.
function nearTurf(T,daylight,lightField,phone,materials,field){
  const pos=[],attrs=[],indices=[];
  let seed=7589;
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  const n=phone?10:16;
  // A crown starts with an upright folded spear. Spend its two spare
  // triangles on the older, arching leaf so it bends without a sharp
  // elbow. Three leaves still use 15 vertices and 9 triangles.
  const stations=[[0,1],[0,.57,1],[0,.37,.73,1]];
  let baseX,baseZ,angle;
  for(let i=0;i<n;i++){
    const order=i===n-1?1:i%3; // The spare blade keeps the middle profile.
    if(i%3===0){
      angle=rand()*Math.PI*2;
      baseX=(rand()-.5)*1.34;baseZ=(rand()-.5)*1.34;
    }
    const a=angle+order*2.4+.48*rand(),dx=Math.cos(a),dz=Math.sin(a);
    // The outer leaves lie across the preceding tufts as they age.
    // Keep variable tip lengths even within a single tiller.
    const length=.61+rand()*.63,reach=.074+.265*order+.19*rand(),arc=.084*order+.08*rand();
    const rx=baseX+dx*.043,rz=baseZ+dz*.043;
    const half=.025+.021*rand(),tint=.34*order+.32*rand();
    const twist=.54*(rand()-.5);
    for(const t of stations[order]){
      const first=pos.length/3;
      const bend=reach*t*(.68+.32*t);
      const h=t*length*(1-arc*t*t);
      const side=twist*t*t;
      const wx=Math.cos(a+t*.78),wz=Math.sin(a+t*.78);
      for(const edge of (t===1?[0]:[-1,1])){
        const w=edge*half*(1-.49*t);
        pos.push(rx+dx*bend-dz*side-wz*w,h,rz+dz*bend+dx*side+wx*w);
        attrs.push(t,edge,dx,dz,tint);
      }
      if(t>0)indices.push(first-2,first-1,first);
      if(t>0&&t<1)indices.push(first-1,first+1,first);
    }
  }
  const template=new T.BufferGeometry();
  template.setIndex(indices);
  template.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  const packed=new T.InterleavedBuffer(new Float32Array(attrs),5);
  template.setAttribute("blade",new T.InterleavedBufferAttribute(packed,4,0));
  template.setAttribute("tone",new T.InterleavedBufferAttribute(packed,1,4));
  const reach=phone?3.5:4.85;
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  const rgb=new Float32Array(pos.length);rgb.fill(1);
  template.setAttribute("color",new T.BufferAttribute(rgb,3));
  mat.onBeforeCompile=s=>{
    field.bind(s);field.roots(s);
    Object.assign(s.uniforms,daylight.uniforms);
    s.vertexShader=`
      attribute vec4 clump,straw,blade;
      attribute float tone;
      varying vec4 ribbon;
      uniform vec4 parkWind,gardenWeather;
      uniform vec3 gardenRay,gardenSun,gardenLeaf,gardenWindow;
      uniform float gardenSunPower,gardenNight,gardenAmbient;
    `+s.vertexShader.replace("#include <begin_vertex>",`
      vec3 centre=(modelMatrix*vec4(clump.xyz,1.)).xyz;
      float fade=1.-smoothstep(${(reach*.58).toFixed(2)},${reach.toFixed(2)},distance(centre,cameraPosition));
      float a=straw.x;
      mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
      vec2 dir=rot*blade.zw;
      float t=blade.x;
      // Leaves in one clump lean together. Vary the lay by crown,
      // independently of the higher frequency flutter at the tips.
      vec2 lay=vec2(straw.z,.43-straw.w)*.23;
      float gust=sin(dot(parkWind.xy,clump.xz)*2.1-parkWind.w*2.6+tone*.6);
      vec3 transformed=clump.xyz;
      transformed.y-=.003;
      transformed.y+=position.y*clump.w*fade;
      transformed.xz+=(rot*position.xz+(lay+parkWind.xy*parkWind.z*(.055+.12*gust))*t*t)*clump.w*fade;
      float age=clamp(.69*straw.w+.31*tone+.09*straw.z,.0,1.);
      // A young blade stands upright. Stiffer, older leaves fold
      // outwards and the free tip curls below the line of the sheath.
      transformed.xz+=dir*clump.w*fade*(age-.21)*.23*t*t;
      transformed.y-=clump.w*fade*.11*smoothstep(.48,.95,age)*t*t*t;
      vec2 load=turfLoad(transformed.xz);
      float pressure=load.x;
      // Keep the root in the soil. A half-compressed blade rotates
      // outward along its own growth direction before fully folding.
      transformed.xz+=dir*pressure*t*clump.w*fade*.26;
      transformed.y=mix(transformed.y,clump.y-.003,.96*pressure);
      transformed.y+=soilHeight(transformed.xz,clump.y)-clump.y;
      vec3 green=mix(vec3(.029,.118,.06),vec3(.178,.223,.066),age);
      green=mix(green,vec3(.31,.185,.069),smoothstep(.72,.97,age)*t*t);
      green*=mix(vec3(1.),gardenLeaf/max(.02,dot(gardenLeaf,vec3(.21,.72,.07))),.22);
      vec3 eye=normalize(cameraPosition-centre);
      float back=pow(max(0.,dot(eye,-gardenRay)),3.);
      float light=max(0.,dot(gardenRay,normalize(vec3(dir.x,.2+.8*t,dir.y))));
      float rim=.45+.55*dot(dir,gardenRay.xz);
      float overlap=mix(.27,1.51,t)*(.93+.18*straw.z+.12*tone);
      ribbon=vec4(blade.y,t,age,clamp(.16+.38*light+back*rim,.0,1.));
      // Light passes through the thinner tip. It tends towards
      // yellow-green when backlit, while the crowded base stays cool.
      vec3 sun=gardenSun*gardenSunPower*(.60+.95*light+vec3(1.22,1.,.56)*back*rim*t*1.62);
      vec3 sky=gardenWindow*gardenAmbient*vec3(.75,.81,.84);
      vColor.rgb=mix(green,vec3(.62,.65,.62),gardenWeather.z*.74)*
        (sky+sun+vec3(.074,.105,.146)*gardenNight)*overlap*(1.-.57*load.y)*(1.+.08*blade.y);
    `);
    // Fold across the midrib. Fade the fine highlights as the strip
    // becomes narrower than a pixel to avoid sparkling in motion.
    s.fragmentShader="varying vec4 ribbon;\n"+s.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float detail=1.-smoothstep(.21,1.34,fwidth(ribbon.x));
      float crease=1.-smoothstep(.025,.22,abs(ribbon.x));
      float edge=smoothstep(.72,.98,abs(ribbon.x));
      float dry=smoothstep(.70,.89,ribbon.z)*smoothstep(.68,1.,ribbon.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.51,1.19,.92),dry);
      diffuseColor.rgb*=1.+detail*(.12*smoothstep(-.12,.13,ribbon.x)-.08+
        (.27*crease+.36*edge)*ribbon.w);
    `);
  };
  // Sample the same dynamic park shadow as the tree sprays, per vertex.
  lightField?.receive(mat,true);
  materials.push(mat);
  return capacity=>{
    const g=new T.InstancedBufferGeometry();
    for(const [k,v] of Object.entries(template.attributes))g.setAttribute(k,v);
    g.setIndex(template.index);
    for(const name of ["clump","straw"])
      g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage));
    g.boundingSphere=new T.Sphere();
    g.instanceCount=0;
    const blades=new T.Mesh(g,mat);
    blades.name="grass-blades";
    blades.userData.decorative=true;
    blades.raycast=()=>{};
    return {blades,reach};
  };
}


// White clover spreads in low patches. Seed the petioles amongst actual
// grass roots to inherit the same mowing, path and stream clearances.
function cloverDrifts(T,root,materials,field,daylight,lightField,phone){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  material.onBeforeCompile=s=>{
    field.bind(s);
    Object.assign(s.uniforms,daylight.uniforms);
    s.vertexShader=`
      attribute vec4 anchor;
      uniform vec4 parkWind,gardenWeather;
      uniform vec3 gardenWindow,gardenSun;
      uniform float gardenSunPower,gardenNight,gardenAmbient;
    `+s.vertexShader.replace("#include <begin_vertex>",`
      vec3 centre=(modelMatrix*vec4(anchor.xyz,1.)).xyz;
      float a=anchor.w;
      vec2 load=turfLoad(anchor.xz);
      float size=(.77+.43*fract(a*1.912))*(1.-smoothstep(2.85,4.85,distance(centre,cameraPosition)));
      size*=1.-.96*gardenWeather.z;
      mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
      float gust=sin(dot(parkWind.xy,anchor.xz)*2.1-parkWind.w*2.6);
      vec3 transformed=anchor.xyz+position*size;
      transformed.xz=anchor.xz+size*(turn*position.xz+
        position.y*(turn*vec2(.48*load.x,0.)+parkWind.xy*parkWind.z*(.048+.09*gust)));
      transformed.y-=.002+.96*load.x*position.y*size;
      vColor.rgb*=(gardenWindow*gardenAmbient*.82+gardenSun*gardenSunPower*.96+
        vec3(.074,.105,.146)*gardenNight)*(.76+.34*fract(a*3.234))*(1.-.57*load.y);
    `);
  };
  lightField?.receive(material,true);
  materials.push(material);
  function sprig(flower){
    const positions=[],colors=[],faces=[];
    const vertex=(x,y,z,c,l=1)=>{
      positions.push(x,y,z);colors.push(c[0]*l,c[1]*l,c[2]*l);
      return positions.length/3-1;
    };
    const h=flower?.126:.081,dx=flower?-.022:.015,leaf=[.042,.132,.029];
    for(const [x,y,l] of [[0,0,.31],[dx,h,.75]]){
      vertex(x-.0012,y,0,leaf,l);vertex(x+.0012,y,0,leaf,l);
    }
    faces.push(0,1,2,1,3,2);
    if(flower){
      // Fan the florets from the crown. Lower florets fade to pink.
      for(let i=0;i<21;i++){
        const a=i*2.39996,u=Math.cos(a),v=Math.sin(a),t=i/20,r=.012*Math.sqrt(1-t*t);
        const cream=t<.21?[.52,.33,.24]:[.86,.80,.65];
        const x=dx+u*r,z=v*r,y=h+.017*t;
        const k=vertex(dx,h-.002,0,cream,.34);
        vertex(x-.0038*v,y,z+.0038*u,cream,.6+t*.3);
        vertex(x+.0038*v,y,z-.0038*u,cream,.77+t*.25);
        vertex(x+u*.003,y+.004,z+v*.003,cream);
        faces.push(k,k+1,k+2,k+2,k+1,k+3);
      }
    }else{
      for(let i=0;i<3;i++){
        const a=i*2.0944,u=Math.cos(a),v=Math.sin(a);
        const tip=vertex(dx,h,0,leaf,.53);
        // A pale V across each half, a folded vein and two rounded
        // lobes at the free edge. Keep the existing ten vertices.
        for(const [d,w,ridge] of [[.009,.006,.001],[.016,.010,.003],[.024,.006,-.002]]){
          for(const e of [-1,0,1]){
            const r=d+(e?0:ridge);
            const y=h+r*(.31+.15*i)-13*r*r+Math.abs(e)*.002;
            const pigment=ridge===.003?[.102,.196,.075]:leaf;
            vertex(dx+u*r-v*w*e,y,v*r+u*w*e,pigment,(e?1:.77)+e*.13);
          }
          const k=positions.length/3-3;
          if(k===tip+1)faces.push(tip,k,k+1,tip,k+1,k+2);
          else for(const j of [k,k+1])faces.push(j-3,j,j+1,j-3,j+1,j-2);
        }
      }
    }
    const g=new T.InstancedBufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.setIndex(faces);g.instanceCount=0;
    const capacity=flower?460:2200;
    const anchor=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
    g.setAttribute("anchor",anchor);
    const mesh=new T.Mesh(g,material);
    mesh.name=flower?"clover-blossoms":"meadow-clover";
    mesh.raycast=()=>{};mesh.userData.decorative=true;mesh.frustumCulled=false;
    root.add(mesh);
    return mesh;
  }
  const leaves=sprig(false),flowers=sprig(true);
  function place({geometry:g},x,y,z,a){
    const attr=g.attributes.anchor;
    if(g.instanceCount<attr.count)attr.setXYZW(g.instanceCount++,x,y,z,a);
  }
  let lastX,lastZ;
  return (plots,cx,cz,near)=>{
    leaves.visible=flowers.visible=near;
    if(!near || (cx===lastX && cz===lastZ))return;
    lastX=cx;lastZ=cz;
    leaves.geometry.instanceCount=flowers.geometry.instanceCount=0;
    for(const {geometry:g,userData:p} of plots){
      if(Math.abs(p.i-cx)>1 || Math.abs(p.j-cz)>1)continue;
      const {clump,straw}=g.attributes;
      for(let k=0;k<g.instanceCount;k++){
        const a=straw.getX(k);
        if(a>(phone?1.19:.65) || clump.getW(k)<.052 || clump.getY(k)<-.13)continue;
        const x=clump.getX(k),y=clump.getY(k),z=clump.getZ(k);
        if(.24*Math.sin(3.6*x+1.5*z)+.17*Math.cos(5.2*z-1.34*x)+.09*Math.sin(9*x-11*z)<.105)continue;
        place(leaves,x,y,z,a*31);
        if(Math.sin(a*79)>.86)place(flowers,x,y,z,a*31);
      }
    }
    leaves.geometry.attributes.anchor.needsUpdate=flowers.geometry.attributes.anchor.needsUpdate=true;
  };
}


export function meadow(T,root,{trees,beds,materials,textures,daylight,parkShadows,canopy,pathCenter,pathWidth,pathBorder,barriers,turf,slabs,lightField,invalidate}){
  const phone=matchMedia("(pointer:coarse)").matches;
  const size=phone?5:6,reach=size*2,density=phone?8:11,rows=size*density;
  tintSward(turf);
  const field=pressureField(T,root,textures);
  field.roots=rootSurface(T,turf,textures);
  const atlas=bladeMap(T),m=grassMaterial(T,atlas,daylight,parkShadows,canopy,reach,field);
  paintFlora(atlas,"grass",invalidate);
  materials.push(m);textures.push(atlas);
  // Grass plots are instantiated lazily when the eye is near the lawn.
  lightField?.receive(m);

  // Culms have 48 triangles per seed on desktop. Bin their seeds once
  // when planting so the renderer can skip the ones outside the camera
  // or completely contracted by the shader. The soft base is unchanged.
  const divisions=phone?2:3,span=rows/divisions;
  const createBlades=nearTurf(T,daylight,lightField,phone,materials,field);
  const stoneGap=slabClearance(slabs),sample=lawnSurface(turf),plots=[],group=new T.Group();
  const edge=forestEdge(T,root,{materials,daylight,lightField,trees,beds,barriers,sample,pathCenter,pathWidth,phone});
  const sward=growthMap(T),patchAge=patchField(sward),{verge,wear}=vergeMap(T,barriers);
  textures.push(sward,verge);swards.set(parkShadows,{sward,verge});
  vergeFlowers(T,root,materials,daylight,sample,stoneGap,pathCenter,pathWidth,phone,lightField);
  const clover=cloverDrifts(T,root,materials,field,daylight,lightField,phone);
  group.name="nearby-grasses";root.add(group);
  function plot(){
    const g=new T.InstancedBufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute([-.5,0,0,-.5,1,0,0,0,.43,0,1,.43,.5,0,0,.5,1,0],3));
    g.setAttribute("uv",new T.Float32BufferAttribute([0,0,0,1,.5,0,.5,1,1,0,1,1],2));
    g.setAttribute("normal",new T.Float32BufferAttribute(Array(6).fill([0,1,0]).flat(),3));
    g.setIndex([0,1,2,2,1,3,2,3,4,4,3,5]);
    for(const name of ["clump","straw"])
      g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(rows*rows*4),4).setUsage(T.DynamicDrawUsage));
    g.boundingSphere=new T.Sphere(new T.Vector3(),size*.82);
    const obj=new T.Mesh(g,m);
    obj.userData.decorative=true;
    obj.raycast=()=>{};
    for(let k=0;k<divisions*divisions;k++){
      const {blades,reach}=createBlades(span*span);
      obj.add(blades);obj.userData.reach=reach;
    }
    group.add(obj);return obj;
  }
  function sow(obj,i,j){
    const {geometry:g}=obj,{clump,straw}=g.attributes;
    const minX=i*size,minZ=j*size;
    for(const {geometry:patch} of obj.children)patch.instanceCount=0;
    const blocks=barriers.filter(b=>Math.abs(b.x-minX-size*.5)<(b.width+size)*.5+.1 &&
      Math.abs(b.z-minZ-size*.5)<(b.depth+size)*.5+.1);
    let count=0,seed=(Math.imul(i,19349663)^Math.imul(j,73856093)^23571)>>>0;
    const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let a=0;a<rows;a++)for(let b=0;b<rows;b++){
      const x=minX+(a+rand())/density,z=minZ+(b+rand())/density;
      if(z>33.75 && z<58.2 || z>=25.5 && Math.abs(x+2.37)<6.1 || z>=58 && z<72 && Math.abs(x)<31)continue;
      if(feedingGround(x,z) || districtPath(x,z) || x>30 && lakeRadius(x,z)<1.06)continue;
      const curve=Math.hypot(Math.max(0,Math.abs(x)-15),Math.max(0,z-14.5,-52-z));
      const shoulder=z>0 && z<=27 && Math.abs(x)<5 ?
        pathBorder?.(x,z)??Math.abs(x-pathCenter(z))-pathWidth(z)*.5:Infinity;
      const border=Math.min(Math.abs(curve-3)-1.29,shoulder);
      // Keep turf off the entrance apron, including its edge lights.
      if(z>=-.08 && z<3.78 && Math.abs(x)<5.12)continue;
      if(Math.abs(Math.abs(x)-20)<.70 && (Math.abs(z+46)<1.8 || Math.abs(z+16)<1.8 || Math.abs(z-8)<1.8))continue;
      if(border<.056 || (z<=0 && z> -12 && Math.abs(x)<7.5))continue;
      const lip=Math.hypot((x-5.32)/2.72,(z-9.54)/3.83)+.069*Math.sin((z-9.54)*1.17+(x-5.32)*1.3);
      if(lip<1.035)continue;
      const gap=stoneGap(x,z);
      if(gap<.034)continue;
      if(x>=19.28 && x<=24.95 && z> -22.5 && z< -18.95)continue;
      const h=sample(x,z);
      if(h<-.22 || blocks.some(o=>Math.abs(x-o.x)<o.width*.5+.045 && Math.abs(z-o.z)<o.depth*.5+.045))continue;
      const forest=T.MathUtils.smoothstep(Math.max(Math.abs(x)-19,z-19,-z-56),0,6);
      // Overlap a broad swale and small tufts of regrowth. Both
      // continue across plot seams and neither repeats in straight rows.
      const age=strawAge(x,z),dry=patchAge(x,z);
      const hollow=patchAge(.41*z+17,-.41*x+31);
      const clumps=.73-.48*age-.19*dry+.18*hollow;
      if(rand()<.02+.35*forest+.08*(1-clumps))continue;
      const cut=T.MathUtils.smoothstep(border,0,.74);
      const fringe=1-T.MathUtils.smoothstep(lip,1.03,1.17);
      // Shorter stems in the dry patches expose more of the thatch.
      const height=(.060+.036*clumps+.048*forest+.025*fringe)*(.66+rand()*.72-.25*dry+.12*hollow)*(.64+.36*cut);
      // Grass at the stone lip escapes the mower. Keep every
      // crown on the soil; only flexible tips can overhang the drain.
      const margin=1-T.MathUtils.smoothstep(border,.08,.27);
      const tuft=height+margin*(.013+.047*clumps);
      const length=Math.min(tuft*(1.-.82*wear(x,z)),.018+gap*.43,border);
      const type=rand()<.037?1:2+Math.floor(rand()*2);
      const angle=rand()*Math.PI*2,sprite=Math.floor(rand()*4)*4+(rand()<.3?0:type);
      const lean=(rand()-.5)*1.27+.27*dry-.23*hollow;
      const maturity=Math.min(1,Math.max(0,rand()*.29+age*.56+.095+.29*dry-.14*hollow));
      clump.setXYZW(count,x,h,z,length);
      straw.setXYZW(count,angle,sprite,lean,maturity);
      const patch=obj.children[Math.floor(a/span)*divisions+Math.floor(b/span)].geometry;
      const k=patch.instanceCount++;
      patch.attributes.clump.setXYZW(k,x,h,z,length);
      patch.attributes.straw.setXYZW(k,angle,sprite,lean,maturity);
      count++;
    }
    clump.needsUpdate=straw.needsUpdate=true;
    g.boundingSphere.center.set(minX+size*.5,0,minZ+size*.5);
    g.instanceCount=count;obj.visible=count>0;
    for(const patch of obj.children){
      const geo=patch.geometry;
      geo.attributes.clump.needsUpdate=geo.attributes.straw.needsUpdate=true;
      if(!geo.instanceCount)continue;
      const box=new T.Box3(),v=new T.Vector3();
      for(let k=0;k<geo.instanceCount;k++)box.expandByPoint(v.fromBufferAttribute(geo.attributes.clump,k));
      box.getBoundingSphere(geo.boundingSphere);
      geo.boundingSphere.radius+=.48;
    }
  }
  let px,pz;
  return (camera,now=performance.now(),reduced=false)=>{
    const x=camera.x,z=camera.z-root.position.z;
    edge(x,camera.y,z);
    group.visible=camera.y<reach && !(z< -2 && Math.abs(x)<7);
    field.frame(x,z,now,reduced,group.visible);
    if(!group.visible){clover(plots,px,pz,false);return;}
    const cx=Math.floor(x/size),cz=Math.floor(z/size);
    const replant=px!==cx || pz!==cz;
    px=cx;pz=cz;
    for(let i=cx-2;i<=cx+2;i++)for(let j=cz-2;j<=cz+2;j++){
      const key=((i%5+5)%5)*5+(j%5+5)%5;
      const o=plots[key]??=plot();
      if(replant && (o.userData.i!==i || o.userData.j!==j)){
        o.userData.i=i;o.userData.j=j;sow(o,i,j);
      }
      for(const patch of o.children){
        const {center,radius}=patch.geometry.boundingSphere;
        const dx=x-center.x,dy=camera.y-center.y,dz=z-center.z;
        patch.visible=patch.geometry.instanceCount>0 && dx*dx+dy*dy+dz*dz<(o.userData.reach+radius)**2;
      }
    }
    clover(plots,cx,cz,camera.y<5);
  };
}
