// The two pools leave a continuous three-metre cross walk to the house.
// All planting, furniture and the bronze are cut into the same stock mesh.
const centre=118, source=-8.25, tau=Math.PI*2;
// A tileable leaf relief. Every splat has a dark base, a lit half and
// an offset vein. Mipmapping preserves the low canopy contrast at distance.
function boxwood(T){
  const size=128,pixels=new Uint8Array(size*size);
  pixels.fill(39);
  let seed=92;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<834;i++){
    const u=rand()*size,v=rand()*size,a=rand()*tau,c=Math.cos(a),s=Math.sin(a);
    const w=1.3+1.52*rand(),len=3.+2.2*rand(),value=55+119*rand();
    for(let x=Math.floor(u)-5;x<=u+6;x++)for(let y=Math.floor(v)-5;y<=v+6;y++){
      const p=((x-u)*c+(y-v)*s)/len,q=((y-v)*c-(x-u)*s)/w;
      if(p*p+q*q<1)
        pixels[(x&127)+(y&127)*size]=value+q*38+p*26+(Math.abs(q)<.18?20:0);
    }
  }
  const t=new T.DataTexture(pixels,size,size,T.RedFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
function stock(T,barrier,small){
  const p=[],n=[],colour=[],finish=[],index=[];
  const v=new T.Color(),cube=new T.BoxGeometry(),cn=cube.attributes.normal,cp=cube.attributes.position;
  let seed=781;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function vertex(x,y,z,nx,ny,nz,kind,tone=1){
    p.push(centre+x,y,z);n.push(nx,ny,nz);
    colour.push(v.r*tone,v.g*tone,v.b*tone);finish.push(kind);
  }
  function box(x,y,z,w,h,d,tint,kind=0){
    v.setHex(tint);
    const base=finish.length;
    for(const i of cube.index.array)index.push(i+base);
    for(let i=0;i<cp.count;i++)
      vertex(x+w*cp.getX(i),y+h*cp.getY(i),z+d*cp.getZ(i),cn.getX(i),cn.getY(i),cn.getZ(i),kind);
  }
  function surface(x,y,z,w,d,tint,kind){
    const base=finish.length;
    v.setHex(tint);
    for(const i of [-1,1])for(const j of [-1,1])vertex(x+i*w*.5,y,z+j*d*.5,0,1,0,kind);
    index.push(base,base+1,base+2,base+2,base+1,base+3);
  }
  const stone=0xeadfc5,bronze=0x705437,dark=0x25312f,light=0xffe2a9;
  surface(0,0,-11.5,26,35,stone,1);
  for(const [z,len] of [[-22.1,7.52],[-6,17.26]]){
    barrier(centre,z,6.38,len,.21);
    for(const side of [-1,1]){
      box(side*3.03,.084,z,.33,.217,len,0xaea08c);
      box(side*3.03,.201,z,.36,.037,len,stone);
      box(0,.085,z+side*(len*.5-.145),5.73,.214,.29,0xafa08c);
      box(0,.201,z+side*(len*.5-.145),5.73,.037,.30,stone);
      box(side*2.834,.15,z,.036,.026,len-.59,light,4);
      box(side*3.205,.172,z,.02,.014,len-.01,bronze,3);
    }
  }
  // Laminated teak benches with cast feet and bronze shoes.
  for(const sign of [-1,1]){
    for(const z of [source,-22.11]){
      const x=5.93*sign;
      barrier(centre+x,z,.40,2.42,.83);
      for(let i=-3;i<=3;i++)box(x+i*.09,.456,z,.079,.074,2.38,0xa76c46,2);
      for(let i=0;i<4;i++)box(x+sign*(.272+i*.026),.574+.095*i,z,.056,.081,2.38,0xab744e,2);
      for(const k of [-.95,.95]){
        box(x,.372,z+k,.639,.086,.092,bronze,3);
        for(const s of [-1,1])box(x+s*.224,.175,z+k,.073,.35,.091,dark);
        box(x+.321*sign,.625,z+k,.062,.564,.061,dark);
        box(x,.327,z+k,.58,.014,.067,light,4);
      }
    }
  }
  // Round profiles used on clipped yews, ball finials and the shallow
  // planters. A lower, darker skirt keeps the foliage rooted in the bed.
  function orb(x,y,z,r,h,tint,steps=9,style=5){
    v.setHex(tint);
    const base=finish.length;
    const rows=Math.ceil(steps*.6);
    for(let j=0;j<=rows;j++){
      const a=Math.PI*(j/rows-.5),ny=Math.sin(a);
      for(let k=0;k<steps;k++){
        const b=k*tau/steps,nx=Math.cos(a)*Math.sin(b),nz=Math.cos(a)*Math.cos(b);
        const rough=style===5?1+.068*rand():1;
        vertex(x+nx*r*rough,y+ny*h*rough,z+nz*r*rough,nx,ny,nz,style,
          style===5?(.85+.22*rand())*(.68+.32*ny):1);
        if(j){
          const i=base+j*steps+k,t=base+j*steps+(k+1)%steps;
          index.push(i-steps,t-steps,i,t-steps,t,i);
        }
      }
    }
    if(style!==5 || r<.37)return;
    // Fine leaves interrupt the outline of the six clipped standards.
    for(let i=0;i<(small?125:310);i++){
      const a=i*2.39996,ny=rand()*2-1,b=Math.sqrt(1-ny*ny),c=Math.cos(a),s=Math.sin(a);
      const u=x+c*r*b,Y=y+ny*h,Z=z+s*r*b,half=.009+.026*rand();
      const j=finish.length;
      v.setHex(tint).multiplyScalar((.46+rand())*(.98+.5*ny));
      vertex(u-.031*c,Y-.006,Z-.031*s,c*b,ny,s*b,5,.6);
      vertex(u+.021*c+half*s,Y+.003,Z+.021*s-half*c,c*b,ny,s*b,5,.86);
      vertex(u+.021*c-half*s,Y-.013,Z+.021*s+half*c,c*b,ny,s*b,5,1.13);
      vertex(u+.049*c,Y+.071*rand(),Z+.049*s,c*b,ny,s*b,5,1.);
      index.push(j,j+1,j+2,j+2,j+3,j+1);
    }
  }
  function lamp(x,z){
    box(x,.058,z,.315,.116,.315,bronze,3);
    box(x,.438,z,.107,.7,.107,dark);
    box(x,.792,z,.204,.054,.204,bronze,3);
    box(x,.958,z,.183,.29,.183,light,4);
    for(const a of [-1,1])for(const b of [-1,1])
      box(x+.092*a,.964,z+.092*b,.018,.3,.018,dark);
    box(x,1.122,z,.253,.049,.253,dark);
    orb(x,1.17,z,.051,.057,0xb9955b,7,3);
  }
  // Twist a flattened ellipse around a closed, tilted loop. Derivatives
  // along the sweep determine the moving highlights of the brushed alloy.
  function ribbon(s){
    const sections=120,sides=12;
    const span=(a,b)=>{
      const curve=t=>new T.Vector3(s*(.91*Math.sin(t)+.34*Math.cos(t)+.16),
        2.02+1.75*Math.cos(t),-22.1+s*.39*Math.cos(t+.66)+.45*Math.sin(t));
      const dir=curve(a+.001).sub(curve(a-.001)).normalize();
      const u=new T.Vector3().crossVectors(dir,new T.Vector3(0,0,1)).normalize().applyAxisAngle(dir,a+.55);
      const normal=new T.Vector3().crossVectors(dir,u);
      return curve(a).addScaledVector(u,.215*Math.cos(b)).addScaledVector(normal,.066*Math.sin(b));
    };
    v.setHex(s===1?0xd69444:0xc2ad79);
    const base=finish.length;
    for(let i=0;i<=sections;i++)for(let j=0;j<sides;j++){
      const a=tau*i/sections,b=tau*j/sides,V=span(a,b);
      const N=span(a,b+.002).sub(V).cross(span(a+.002,b).sub(V)).normalize();
      vertex(V.x,V.y,V.z,N.x,N.y,N.z,3,.88+.12*Math.cos(b));
      const k=base+i*sides+j,m=base+i*sides+(j+1)%sides;
      if(i)index.push(k-sides,m-sides,k,k,m-sides,m);
    }
  }
  box(0,.254,-22.1,2.38,.302,1.78,dark);
  box(0,.298,-22.1,2.41,.031,1.8,light,4);
  for(const s of [-1,1])ribbon(s);
  // Ranks of mixed roses and salvia inside a clipped boxwood parterre.
  // Each inflorescence has a separate cup, heart and scaled leaf rosette.
  function bloom(x,z,tint,tall){
    const h=(tall?.65:.435)+rand()*.273,r=(tall?.042:.063)+.028*rand(),a=rand()*tau;
    let base=finish.length;
    v.setHex(0x54803a);
    vertex(x,.03,z,0,.7,0,5,.32);
    vertex(x-.018,h,z,0,1,0,5);
    vertex(x+.018,h,z,0,1,0,5);
    index.push(base,base+1,base+2);
    for(let i=0;i<4;i++){
      const b=a+2.36*i,c=Math.cos(b),s=Math.sin(b),y=h*(.29+.137*i),d=.12+.08*rand();
      const k=finish.length;
      vertex(x,y-.065,z,c,.84,s,5,.47);
      vertex(x+c*.07-s*.046,y+.017,z+s*.07+c*.046,c,.8,s,5,.87);
      vertex(x+c*.07+s*.046,y+.017,z+s*.07-c*.046,c,.8,s,5,1.12);
      vertex(x+c*d,y+.042,z+s*d,c,.82,s,5,.8);
      index.push(k,k+1,k+2,k+1,k+2,k+3);
    }
    const k=finish.length;
    v.setHex(tint).multiplyScalar(.72+.51*rand());
    vertex(x,h-.061,z,0,-1,0,6,.6);
    vertex(x,h+.022,z,0,1,0,6,.97);
    const size=tall?6:10;
    for(let i=0;i<size;i++){
      const b=tau*i/size+a,c=Math.cos(b),s=Math.sin(b),j=k+2+i,l=k+2+(i+1)%size;
      const R=r*(.77+.28*rand());
      vertex(x+c*R,h+.027+rand()*.023,z+s*R,c,.61,s,6,.72+rand()*.39);
      index.push(k,j,l,k+1,l,j);
    }
    v.setHex(tall?0xfac6fb:0xffbc53);
    const pistil=finish.length;
    for(let i=0;i<5;i++){
      const b=tau*i/5+a;
      vertex(x+.34*r*Math.cos(b),h+.048,z+.34*r*Math.sin(b),0,1,0,6,.75+rand()*.5);
    }
    index.push(pistil,pistil+1,pistil+2,pistil,pistil+2,pistil+3,pistil,pistil+3,pistil+4);
  }
  for(const side of [-1,1]){
    const x=side*8.1;
    for(const [z,len] of [[-22.1,7.52],[-10.6,8.0],[-1.98,8.0]]){
      barrier(centre+x,z,3.66,len,.67);
      box(x,.044,z,3.64,.09,len,0x8c8975);
      surface(x,.092,z,3.48,len-.15,0x503b23,0);
      for(const s of [-1,1]){
        box(x+s*1.543,.231,z,.33,.282,len-.42,0x4c8039,5);
        box(x,.232,z+s*(len*.5-.39),2.78,.29,.32,0x5b8639,5);
        lamp(x+s*1.48,z+side*s*(len*.5-.37));
        orb(x+s*1.48,.547,z-side*s*(len*.5-.43),.322,.396,0x568742);
        for(let i=0;i<17;i++){
          const f=i/16-.5,ox=s*(.63+.46*Math.cos(f*tau)),oz=f*(len-1.37);
          orb(x+ox,.316,z+oz,.261,.28,0x4c7b35,6);
        }
      }
      // Paired topiary standards and green skirts.
      box(x,.682,z,.104,1.29,.104,0x714529,2);
      orb(x,1.44,z,.57,.6,0x376b36,12);
      orb(x,.398,z,.51,.476,0x416933,10);
      for(let i=0;i<(small?108:189);i++){
        const t=(rand()-.5)*(len-1.12),a=rand()*2-1;
        const px=x+1.32*a;
        if(Math.abs(t)<.57 && Math.abs(a)<.45)continue;
        const violet=Math.abs(a)>.74;
        bloom(px,z+t,violet?(i%5?0xb39ad7:0x7a48b2):[0xffefd1,0xffd0ae,0xff8b7b,0xdd4763][(t>0?2:0)+i%2],violet);
      }
    }
  }
  cube.dispose();
  const g=new T.BufferGeometry();
  for(const [k,data,count] of [["position",p,3],["normal",n,3],["color",colour,3],["stock",finish,1]])
    g.setAttribute(k,new T.Float32BufferAttribute(data,count));
  g.setIndex(index);
  return g;
}

const common=`
uniform sampler2D skyMap,limestone,oak;
uniform float gardenNight,gardenSunPower,gardenAmbient,clockC,showC;
uniform vec3 gardenSky,gardenSun,gardenRay;
uniform vec4 gardenWeather;
varying vec3 site,viewRay;
#include <fog_pars_fragment>
vec3 ambientC(){return gardenAmbient*mix(vec3(.71,.82,.92),gardenSky,.27)*(1.-.57*gardenNight);}
vec3 mirrorC(vec3 r){
  vec2 st=vec2(fract(atan(r.z,-r.x)/6.283185+.99999),asin(clamp(r.y,-1.,1.))/3.141593+.5);
  vec3 crown=texture2D(skyMap,st).rgb;
  vec3 horizon=mix(crown*gardenAmbient,1.18*gardenSky,smoothstep(.17,.41,r.y));
  return horizon*(1.-.83*gardenNight);
}
float patternC(float z){return (sin(z*1.91+clockC*1.62)*.5+.5);}
vec3 lampsC(float z){
  return mix(vec3(1.,.69,.34),mix(vec3(.16,.85,1.),vec3(.94,.48,.8),
    patternC(z)),showC);
}
`;
const end=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;
const project=`
  site=position-vec3(118.,0.,0.);
  vec4 world=modelMatrix*vec4(position,1.);
  viewRay=world.xyz-cameraPosition;
  vec4 mvPosition=viewMatrix*world;
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
`;
const stoneVertex=`
varying vec3 site,viewRay,ink,axisN;
varying float style;
attribute float stock;
#include <fog_pars_vertex>
void main(){
  ink=color;axisN=normal;style=stock;
  `+project+`
}
`;
const stoneFragment=common+`
uniform sampler2D foliageC;
varying vec3 ink,axisN;
varying float style;
float gapC(vec2 delta,vec2 halfExtent){
  vec2 q=abs(delta)-halfExtent;
  return length(max(vec2(0.),q))+min(0.,max(q.x,q.y));
}
void main(){
  vec2 q=site.xz;
  vec3 n=normalize(axisN),dir=normalize(viewRay);
  vec3 c=ink;
  float x=abs(q.x),z=q.y;
  float direct=max(dot(gardenRay,n),0.);
  float under=1.,shadow=1.;
  float glow=0.;
  vec3 warmth=vec3(1.,.66,.33);
  float side=min(abs(x-6.62),abs(x-9.58));
  float along=min(min(abs(z+25.49),abs(z+18.71)),min(min(abs(z+14.23),abs(z+6.97)),min(abs(z+5.61),abs(z-1.65))));
  float pathLight=1./(1.+side*side+along*along+1.8*pow(abs(site.y-.9),2.));
  vec2 grain=vec2(q.x+site.y*(1.-abs(n.y)),q.y+site.y*abs(n.x));
  if(style<1.5){
    if(style>.5){
      float strip=min(abs(z+16.5),min(abs(z+27.5),abs(z-4.5)));
      float seam=min(abs(x-3.47),min(abs(x-10.14),min(abs(x-12.71),abs(x-5.93))));
      if(strip<1.61)seam=abs(strip-1.276);
      vec2 tile=vec2(q.x,z+.7)*vec2(.99,1.48);
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 joint=abs(fract(tile+.5)-.5)/max(vec2(.0001),fwidth(tile));
      float reveals=smoothstep(.0,.83,min(joint.x,joint.y));
      float variation=fract(dot(floor(tile),vec2(.733,.459)));
      c*=mix(.77,1.,reveals)*(.84+.14*variation);
      c*=.68+.32*smoothstep(.011,.022,seam);
      vec2 bed=vec2(x-8.1,z);
      float borders=min(gapC(bed+vec2(0.,22.1),vec2(1.82,3.76)),gapC(bed+vec2(0.,6.29),vec2(1.82,8.31)));
      float pool=min(gapC(q+vec2(0.,22.1),vec2(3.2,3.76)),gapC(q+vec2(0.,6.),vec2(3.2,8.63)));
      float seats=gapC(vec2(x-5.93,min(abs(z+8.25),abs(z+22.11))),vec2(.3,1.1));
      under*=.58+.42*smoothstep(-.02,.46,min(min(borders,pool),seats));
      vec2 ray=gardenRay.xz/max(.22,gardenRay.y);
      vec2 shadowQ=q+.28*ray;
      shadow=.29+.71*smoothstep(-.02,.1,min(gapC(shadowQ+vec2(0.,22.1),vec2(3.2,3.76)),gapC(shadowQ+vec2(0.,6.),vec2(3.2,8.63))));
      vec2 parterre=q+.61*ray;
      parterre.x=abs(parterre.x)-8.1;
      float trim=min(gapC(parterre+vec2(0.,22.1),vec2(1.72,3.6)),gapC(parterre+vec2(0.,6.29),vec2(1.72,8.1)));
      shadow*=.28+.72*smoothstep(-.18,.12,trim);
      shadow*=.29+.71*smoothstep(-.45,.14,seats);
      glow+=.09*gardenNight*exp(-abs(pool)*1.98);
      vec2 bench=vec2(x-5.93,min(abs(z+8.25),abs(z+22.11)));
      glow+=.51*gardenNight*exp(-bench.x*bench.x*3.1)*(1.-smoothstep(0.,1.22,bench.y));
    }else under=.54+.46*smoothstep(.0,.27,site.y);
    c*=.58+.71*texture2D(limestone,grain*.48).rgb;
  }else if(style<2.5){
    c*=.51+1.07*texture2D(oak,grain.yx*.52).rgb;
  }else if(style<3.5){
    vec3 r=reflect(dir,n);
    vec3 env=mirrorC(r);
    float sun=pow(max(0.,dot(r,gardenRay)),44.);
    vec3 metal=c*(.21*ambientC()+env*.92+gardenSunPower*gardenSun*(.21*direct+sun*5.));
    vec3 studio=normalize(vec3(.52,.09,.87));
    float highlight=pow(abs(dot(r,studio)),9.);
    metal+=c*(.14+.72*highlight+.19*sin(r.y*12.))*mix(1.,.45,gardenNight);
    if(z< -20. && x<2.)metal+=c*gardenNight*vec3(1.,.74,.47)*(.58+1.13*highlight);
    gl_FragColor=vec4(max(vec3(.01),metal),1.);
  }else if(style<4.5){
    glow+=.55+2.9*gardenNight;
    if(x<3. && site.y<.19)warmth=lampsC(z);
  }else{
    // Break up the trimmed faces with two levels of dapple and curled
    // leaf tips. The roots stay dark even when the sun is low.
    vec2 leafUV=vec2(q.x+site.y*.84,z-site.y*.93);
    vec3 w=n*n;
    float leaf=dot(w,vec3(texture2D(foliageC,site.yz*1.58).r,
      texture2D(foliageC,q*1.58).r,texture2D(foliageC,site.xy*1.58).r));
    float toneC=texture2D(foliageC,leafUV*.43).r;
    c*=.27+leaf*1.19+.28*toneC;
    c*=vec3(.92+.16*toneC,.87,.77+.21*leaf);
    direct*=.72+leaf*.67;
    under=.37+.63*smoothstep(.09,.66,site.y);
    if(style>5.5){
      under=.9;
      c=ink*(.9+.24*leaf);
      direct=.36+.64*abs(dot(n,gardenRay));
    }
    glow+=.17*gardenNight*under;
  }
  glow+=gardenNight*(.038+.91*pathLight);
  if(style<2.5 || style>3.5){
    vec3 l=ambientC()*(.52+.17*n.y)*under+gardenSun*gardenSunPower*(.78*direct*shadow);
    gl_FragColor=vec4(c*(l+warmth*glow),1.);
  }
`+end;

// The basin has just one water draw. Model the paving, the coping and
// the house's broad lit openings in the reflection ray, with the skyline
// from the shared panorama. Ripples refract the submerged mosaic in metres.
const waterVertex=`
varying vec3 site,viewRay;
#include <fog_pars_vertex>
void main(){
`+project+`
}
`;
const waterFragment=common+`
void main(){
  vec2 q=site.xz;
  float t=clockC,x=abs(q.x),z=q.y;
  float pool=step(-17.,z);
  float rim=min(2.86-x,mix(3.5-abs(z+22.1),8.35-abs(z+6.),pool));
  float radius=distance(q,vec2(0.,-8.25));
  vec2 p=vec2(x-1.19,mod(z+13.25,2.25)-1.125);
  float d=length(p);
  float ring=sin(radius*17.-t*6.3)*exp(-abs(radius-1.05)*.68);
  float lateral=sin(d*29.-t*7.)*exp(-1.27*d);
  float energy=pool*(.71+.34*showC);
  float a=sin(z*14.3+t*2.5+sin(x*8.-t*1.45)),b=sin(x*14.7+t*2.1+sin(z*5.5-t));
  vec2 ripple=vec2(.023*a,.016*b)+.014*vec2(sin(z*38.-t),cos(q.x*27.+t));
  ripple+=energy*.052*(p/max(.05,d)*lateral+vec2(x,z+8.25)/max(radius,.08)*ring);
  ripple.x*=sign(q.x);
  ripple*=1.+gardenWeather.y*.7;
  vec3 n=normalize(vec3(ripple.x,1.,ripple.y)),dir=normalize(viewRay);
  vec3 r=reflect(dir,n);
  vec3 env=mirrorC(r);
  float f=.043+.93*pow(1.-max(.0,-dot(n,dir)),3.);
  float north=(-29.-z)/min(-.0001,r.z);
  vec2 building=vec2(q.x,.108)+r.xy*north;
  if(abs(building.x)<19. && building.y<7.8 && r.z<0.){
    float light=step(.18,fract((building.x+.29)*.33))*step(building.y,5.8);
    env=mix(vec3(.15,.094,.052)*gardenAmbient,vec3(.065,.084,.083)*gardenAmbient+
      vec3(.73,.49,.22)*gardenNight,light);
  }
  if(pool<.5){
    // Each ribbon centreline lies in a skew plane. Intersect that plane
    // with the water reflection ray, then invert its ellipse parameters.
    for(int i=0;i<2;i++){
      float s=i==0?-1.:1.;
      float m=(.45-s*.2391)/(s*.91),k=(s*.3081-.34*s*m)/1.75;
      float tHit=(-22.1+m*(site.x-.16*s)+k*(site.y-2.02)-z)/(r.z-m*r.x-k*r.y);
      vec3 hit=site+r*tHit;
      float cy=(hit.y-2.02)/1.75,sx=(s*hit.x-.16-.34*cy)/.91;
      float arc=abs(length(vec2(sx,cy))-1.);
      if(tHit>0.)env=mix(env,vec3(.84,.54,.24)*(.41+gardenAmbient)*(.78+.59*cy),
        1.-smoothstep(.082,.142,arc));
    }
  }
  vec2 tile=(q+ripple*.4+dir.xz*.4)*6.;
  vec2 gap=abs(fract(tile)-.5)/max(vec2(.0001),fwidth(tile));
  float grout=smoothstep(0.,.84,min(gap.x,gap.y));
  float caustic=.48+.25*abs(a+b)*grout;
  vec3 body=vec3(.025,.209,.196)*(.19+caustic)*(.82*gardenAmbient+.42*gardenSunPower);
  vec3 c=mix(body,env,f);
  float shade=.51+.49*smoothstep(.0,.75,rim);
  c*=shade;
  c+=gardenSun*gardenSunPower*pow(max(dot(r,gardenRay),0.),165.)*1.71;
  c+=energy*vec3(.54,.66,.72)*(.53*exp(-abs(radius-1.06)*6.)+.35*exp(-6.*d));
  c+=gardenNight*lampsC(z)*(.59*exp(-rim*2.67)+energy*(.21*exp(-abs(radius-.8))+.14*exp(-2.*d)));
  gl_FragColor=vec4(c,1.);
`+end;

// A particle starts at a nozzle, follows a ballistic arc, and fans out
// towards the catchment. The phase of each row sets the travelling crest.
function jets(T,small){
  const positions=[],flow=[],randoms=[];
  let seed=42;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function spray(x,z,dx,dz,h,n,phase,scatter){
    n=small?Math.round(n*.61):n;
    for(let i=0;i<n;i++){
      positions.push(centre+x,.132,z);
      flow.push(dx,dz,h,phase);
      randoms.push((i+random())/n,random()-.5,random()-.5,scatter);
    }
  }
  for(const s of [-1,1])for(let i=0;i<7;i++){
    spray(s*2.51,-12.125+i*2.25,-s*1.32,0,.45,303,i*.93,.132);
  }
  for(let j=0;j<14;j++){
    const a=j*tau/14;
    spray(.34*Math.cos(a),source+.34*Math.sin(a),.73*Math.cos(a),.73*Math.sin(a),1.13,321,a,.21);
  }
  for(let j=0;j<5;j++){
    const a=j*tau/5;
    spray(.066*Math.cos(a),source+.066*Math.sin(a),.27*Math.cos(a),.27*Math.sin(a),1.98,390,0,.41);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("flow",new T.Float32BufferAttribute(flow,4));
  g.setAttribute("randoms",new T.Float32BufferAttribute(randoms,4));
  g.boundingSphere=new T.Sphere(new T.Vector3(centre,2,-6.),10.4);
  return g;
}
const sprayVertex=`
uniform float clockC,showC;
attribute vec4 flow,randoms;
varying vec2 water;
#include <fog_pars_vertex>
void main(){
  // Sample pump pressure at launch. The longest possible throw sets
  // the repeat interval, so crossing a crest never respawns a drop in air.
  float loopTime=sqrt(flow.z*8.*2.18/9.81);
  float elapsed=fract(clockC/loopTime+randoms.x)*loopTime;
  float wave=.5+.5*sin((clockC-elapsed)*1.83-flow.w);
  float head=flow.z*mix(1.+.062*wave,.41+1.58*wave,showC)*(1.+.16*randoms.y);
  float rise=sqrt(2.*9.81*head);
  float u=elapsed*9.81/(2.*rise);
  float curve=4.*u*(1.-u);
  vec3 p=position;
  p.y+=elapsed*(rise-4.905*elapsed);
  p.xz+=flow.xy*u+randoms.yz*randoms.w*u*(1.+showC);
  vec4 mvPosition=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mvPosition;
  if(u>1.)gl_Position=vec4(2.,2.,2.,1.);
  gl_PointSize=clamp((12.+10.*u+13.*randoms.z)*projectionMatrix[1][1]/max(.7,-mvPosition.z),1.,12.);
  water=vec2(position.z,.19+.58*abs(randoms.y)+.28*abs(curve-.7));
  #include <fog_vertex>
}
`;
const sprayFragment=`
varying vec2 water;
uniform float gardenNight,gardenAmbient,gardenSunPower,clockC,showC;
#include <fog_pars_fragment>
void main(){
  float d=length(gl_PointCoord-.5);
  if(d>.5)discard;
  float wave=sin(water.x*1.91+clockC*1.62)*.5+.5;
  vec3 lamp=mix(vec3(1.,.74,.42),mix(vec3(.13,.8,1.),vec3(.97,.41,.79),wave),showC);
  vec3 c=vec3(.87,.94,1.)*(.95*gardenAmbient+.56*gardenSunPower)+lamp*1.44*gardenNight;
  float opacity=water.y*(1.-smoothstep(.22,.49,d));
  gl_FragColor=vec4(c,opacity);
`+end;

export function manorCourt(T,root,{materials,textures,daylight,stone,grain,surroundings,barrier}){
  const small=matchMedia("(pointer:coarse)").matches;
  const group=new T.Group();group.name="manor-court";root.add(group);
  const relief=boxwood(T);textures.push(relief);
  const clockC={value:0},showC={value:0};
  function mat(vertexShader,fragmentShader,options){
    const m=new T.ShaderMaterial({
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...daylight.uniforms,
        clockC,showC,foliageC:{value:relief},limestone:{value:stone},oak:{value:grain},skyMap:{value:surroundings}},
      vertexShader,fragmentShader,fog:true,...options
    });
    materials.push(m);
    return m;
  }
  const garden=new T.Mesh(stock(T,barrier,small),mat(stoneVertex,stoneFragment,{vertexColors:true,side:T.DoubleSide}));
  garden.name="manor-parterre";garden.raycast=()=>{};
  group.add(garden);
  const pool=new T.BufferGeometry();
  const xyz=[];
  for(const [z,len] of [[-22.1,6.974],[-6.,16.69]]){
    for(const s of [-1,1])for(const t of [-1,1])xyz.push(centre+2.876*s,.12,z+t*len*.5);
  }
  pool.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  pool.setIndex([0,1,2,2,1,3,4,5,6,6,5,7]);
  const reflecting=new T.Mesh(pool,mat(waterVertex,waterFragment));
  reflecting.name="manor-water";reflecting.raycast=()=>{};
  const fountain=new T.Points(jets(T,small),mat(sprayVertex,sprayFragment,{transparent:true,depthWrite:false}));
  fountain.name="manor-jets";
  fountain.raycast=()=>{};
  group.add(reflecting,fountain);
  const domain=new T.Box3(),offset=new T.Vector3();
  let previous,active=false;
  return {
    setShow(value){active=Boolean(value);},
    frame(eye,now,reduced,frustum){
      if(frustum){
        offset.setFromMatrixPosition(group.matrixWorld);
        domain.min.set(105,-.1,-29).add(offset);
        domain.max.set(131,4.55,6).add(offset);
        group.visible=frustum.intersectsBox(domain);
        if(!group.visible)return false;
      }
      const dt=previous===undefined?0:Math.max(0,Math.min(.12,(now-previous)/1000));
      previous=now;
      if(!reduced)clockC.value+=dt;
      showC.value+=(Number(active)-showC.value)*(reduced?1:1.-Math.exp(-dt*3.1));
      return !reduced;
    }
  };
}
