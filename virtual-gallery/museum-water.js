import {parkFar} from "./highlands.js?v=sky161";
import {waterExposure,waterResponse,waterView,waterOptics,waterCurrent} from "./water-response.js?v=nature200";
import {gardenShader} from "./garden-lighting.js?v=retry185";
import {sprays,jetFlow} from "./water-features.js?v=nature200";
// Pool and façade geometry share metres. Trace the first opaque architectural
// surface in the reflected direction, then composite any glass in front of it.
export function waterMaterial(T, panorama, front, halfWidth, daylight) {
  return new T.ShaderMaterial({
    uniforms: { ...daylight.uniforms,...waterView(T),skyMap:{value:panorama}, front:{value:front}, hallWidth:{value:halfWidth},
      jets:{value:sprays.map(([x,z,h])=>new T.Vector3(x,z,h))} },
    vertexShader: `
      varying vec3 waterPoint;
      void main() {
        vec4 world=modelMatrix*vec4(position,1.);
        waterPoint=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: gardenShader+waterExposure+waterResponse+waterOptics+waterCurrent+jetFlow+`
      uniform sampler2D skyMap;
      uniform float front,hallWidth;
      uniform vec3 jets[3];
      varying vec3 waterPoint;

      // Resolve a few of the larger air cells only where the footprint
      // is fine enough. Their bright rims and dark interiors are carried
      // by the same short waves as the foam. One hash per cell, with
      // jitter constrained so adjacent cells never clip the rim.
      vec2 bubble(vec2 uv,float blur){
        vec3 h=currentNoise(floor(uv));
        float size=.08+.29*h.z;
        vec2 d=fract(uv)-.5-(h.xy-.5)*(.94-2.*size);
        float radius=length(d);
        float edge=.035+blur;
        float ring=1.-smoothstep(.0,edge,abs(radius-size));
        float lens=1.-smoothstep(size-edge,size+edge,radius);
        float shine=1.-smoothstep(.014,.076+blur,length(d+size*vec2(.38,.52)));
        return vec2(lens,.28*ring+.74*shine);
      }

      struct Hit {float t;vec3 normal;int surface;};
      bool bounds(vec3 origin,vec3 inverse,vec3 lo,vec3 hi,out float start,out float end,out vec3 normal) {
        vec3 a=(lo-origin)*inverse,b=(hi-origin)*inverse;
        vec3 nearFace=min(a,b),farFace=max(a,b);
        start=max(max(nearFace.x,nearFace.y),nearFace.z);
        end=min(min(farFace.x,farFace.y),farFace.z);
        normal=nearFace.x>=nearFace.y && nearFace.x>=nearFace.z ? vec3(-sign(inverse.x),0,0) :
            (nearFace.y>=nearFace.z ? vec3(0,-sign(inverse.y),0) : vec3(0,0,-sign(inverse.z)));
        return start>.001 && end>=start;
      }
      void block(vec3 origin,vec3 inv,vec3 lo,vec3 hi,int surface,inout Hit hit) {
        float a,b;vec3 n;
        if(bounds(origin,inv,lo,hi,a,b,n) && a<hit.t)hit=Hit(a,n,surface);
      }
      void clipPlane(vec3 p,vec3 r,vec3 normal,float plane,inout float nearT,inout float farT,inout vec3 face) {
        float side=dot(p,normal)-plane,advance=dot(r,normal);
        if(abs(advance)<.00001){if(side>0.)farT=-1.;return;}
        float t=-side/advance;
        if(advance>0.)farT=min(farT,t);
        else if(t>nearT){nearT=t;face=normalize(normal);}
      }
      vec3 landscape(vec3 origin,vec3 ray) {
        // Sample the actual rotated garden sphere, including its close-range parallax.
        float radius=max(48.,3.*length(vec2(hallWidth,front)));
        vec3 world=origin+vec3(0,0,front);
        float offset=dot(world,ray);
        float t=-offset+sqrt(max(0.,offset*offset+radius*radius-dot(world,world)));
        vec3 direction=normalize(world+t*ray);
        vec2 local=mat2(-.407,-.913,.913,-.407)*direction.xz;
        vec2 uv=vec2(fract(atan(local.y,-local.x)/6.2831853),asin(clamp(direction.y,-1.,1.))/3.1415927+.5);uv=crownRay(uv);
        return gardenRadiance(texture2D(skyMap,uv,.38).rgb,ray,uv)*vec3(.77,.82,.80);
      }
      float seam(float distance,float fade) {
        return (1.-smoothstep(.001,.006+fade,distance))*min(1.,.011/fade);
      }
      vec3 reflection(vec3 p,vec3 r) {
        float w=hallWidth;
        vec3 inv=(2.*step(vec3(0),r)-1.)/max(abs(r),vec3(.00001));
        Hit hit=Hit(10000.,vec3(0),0);
        float left=-w-8.25,right=w+2.05,lengthX=right-left;
        float footSlope=0.,roofSlope=1.36/lengthX;
        float nearT=.0,farT=10000.;vec3 paneNormal=vec3(0);
        clipPlane(p,r,vec3(-1,0,0),-left,nearT,farT,paneNormal);
        clipPlane(p,r,vec3(1,0,0),right,nearT,farT,paneNormal);
        clipPlane(p,r,vec3(-.34,0,1),.64,nearT,farT,paneNormal);
        clipPlane(p,r,vec3(.34,0,-1),5.20-.64,nearT,farT,paneNormal);
        clipPlane(p,r,vec3(footSlope,-1,0),footSlope*left-4.72,nearT,farT,paneNormal);
        clipPlane(p,r,vec3(-roofSlope,1,0),7.46-roofSlope*left+.12,nearT,farT,paneNormal);
        if(nearT>.001 && nearT<farT)hit=Hit(nearT,paneNormal,9);
        float pierX=-w-5.06,pierZ=.34*pierX-1.76;
        block(p,inv,vec3(pierX-.68,0,pierZ-1.91),vec3(pierX+.68,4.87,pierZ+1.91),2,hit);
        pierX=w+.70;pierZ=.34*pierX-1.76;
        block(p,inv,vec3(pierX-.87,0,pierZ-1.91),vec3(pierX+.87,4.87,pierZ+1.91),2,hit);
        block(p,inv,vec3(-w-8.55,0,2.95),vec3(-w-.35,1.005,3.29),2,hit);
        block(p,inv,vec3(-w-8.55,0,-1.40),vec3(-w-8.27,.97,3.20),2,hit);
        block(p,inv,vec3(w+.07,3.64,-4.5),vec3(w+4.87,3.82,-.62),10,hit);
        block(p,inv,vec3(right-2.72,0,.34*(right-2.72)+.64-5.20),vec3(right-.08,7.46+roofSlope*(right-left)-.05,.34*right+.64-3.18),10,hit);
        block(p,inv,vec3(-w-.04,3.82,-.003),vec3(w+.04,4.45,.157),5,hit);
        block(p,inv,vec3(-w,3.64,-.05),vec3(w,3.82,.27),2,hit);
        block(p,inv,vec3(-w,0,-2.*front),vec3(w,4.34,-2.*front+.04),7,hit);
        // The flat soffit is continuous except at the open sky court. World z
        // is translated to the same local façade coordinates as the pool.
        vec3 wellLo=vec3(-2.18,4.34,-front-4.90),wellHi=vec3(2.18,5.20,-front-.72);
        float roofT=(4.34-p.y)*inv.y;
        vec3 roofPoint=p+roofT*r;
        bool inCourt=abs(roofPoint.x)<wellHi.x && roofPoint.z>wellLo.z && roofPoint.z<wellHi.z;
        if(r.y>.001 && roofT<hit.t && abs(roofPoint.x)<w && roofPoint.z>=-2.*front && roofPoint.z<.14 && !inCourt)
          hit=Hit(roofT,vec3(0,-1,0),5);
        float a,b;vec3 n;
        if(bounds(p,inv,wellLo,wellHi,a,b,n) && a<hit.t) {
          if(abs(n.y)<.5)hit=Hit(a,n,8);
          else if(b<hit.t && p.y+b*r.y<wellHi.y-.001) {
            vec3 exitPoint=p+b*r;
            n=abs(abs(exitPoint.x)-wellHi.x)<.002 ? vec3(-sign(exitPoint.x),0,0) : vec3(0,0,-sign(r.z));
            hit=Hit(b,n,8);
          }
        }
        vec3 color;
        if(hit.surface==0)color=landscape(p,r);
        else {
          vec3 q=p+hit.t*r;
          float facing=.81+.10*hit.normal.z-.11*hit.normal.x+.22*hit.normal.y;
          if(hit.surface==9) {
            float base=4.72,top=7.46+roofSlope*(q.x-left);
            if(hit.normal.y<-.5)color=vec3(.115,.097,.071);
            else if(hit.normal.y>.5 || q.y>top-.015 || q.y<base+.30)color=vec3(.057,.067,.062);
            else {
              vec3 env=landscape(q,reflect(r,hit.normal));
              color=vec3(.009,.023,.026)+min(dot(env,vec3(.21,.72,.07)),.72)*vec3(.077,.113,.121)+env*vec3(.034,.058,.066);
              vec2 grid=vec2(abs(hit.normal.x)>.8?(q.z-.34*q.x-.64)/2.60:(q.x-left)*13./lengthX,
                (q.y-base-.30)/(top-base-.30));
              float distance=min(abs(fract(grid.x+.5)-.5),abs(fract(grid.y+.5)-.5));
              color=mix(color*.32,color,smoothstep(.005,.037,distance));
              if(abs(hit.normal.x)<.8 && (grid.x<4. || grid.x>10.)){
                float fin=1.-smoothstep(.19,.32,abs(fract(grid.x*7.)-.5));
                color=mix(color,vec3(.19,.106,.056)*(.5+gardenAmbient*.68),fin);
              }
            }
          }else if(hit.surface==10)color=vec3(.042,.051,.044);
          else if(hit.surface==6)color=vec3(.16,.118,.079)*facing;
          else if(hit.surface==7)color=mix(vec3(.268,.283,.265),vec3(.44,.438,.395),smoothstep(-2.4,2.,q.x))*facing;
          else if(hit.surface==8)color=vec3(.71,.68,.58)*facing;
          else if(hit.surface==5)color=vec3(.55,.565,.515)*facing;
          else color=vec3(.433,.44,.402)*facing;
        }
        // Only the side lights are glazed; the centre passage opens into the hall.
        if(r.z<-.001) {
          float t=(.199-p.z)*inv.z;vec3 g=p+t*r;
          bool side=abs(g.x)>2.40 && abs(g.x)<w-.36 && g.y>.10 && g.y<3.64;
          if(side && t>0. && t<hit.t) {
            vec3 glassRay=vec3(r.xy,-r.z);
            vec3 reflected=landscape(g,glassRay)*vec3(.87,.98,1.03);
            color=mix(color,reflected,.22+.58*pow(1.-abs(r.z),3.));
            float spacing=(w-.36-2.40)/max(1.,floor((w-.36-2.40)/1.65+.5));
            float mullion=abs(fract((abs(g.x)-2.40)/spacing+.5)-.5)*spacing;
            color=mix(color,vec3(.096,.116,.11),1.-smoothstep(.008,.030,mullion));
          }
        }
        if(hit.surface!=0)color*=mix(vec3(.13,.15,.19),vec3(1.),gardenAmbient);
        return color;
      }
      // Trace a ray through the aerated core and the looser cloud that
      // surrounds it. Flight time is the rising root of the same gravity
      // equation as the jets. The falling spray spreads farther downwind.
      vec2 plumeDensity(vec2 base,vec3 ray,int i,vec2 breeze,float grain){
        float run=dot(ray.xz,ray.xz);
        float t=-dot(base,ray.xz)/max(.0001,run);
        float h=jets[i].z;
        float peak=sqrt(2.*h/9.81);
        float q=ray.y*t/h;
        if(t<=0. || q>1.28 || q<0.)return vec2(0.);
        float crest=1.+.094*peak*pressure(parkWind.w-peak,float(i))/h;
        float f=q/crest;
        float rise=peak*(1.-sqrt(max(0.,1.-f)));
        float fall=2.*peak-rise;
        vec2 delta=base+ray.xz*t;
        float core=length(delta-.15*rise*rise*breeze);
        float mist=length(delta-.15*fall*fall*breeze);
        // The reflected silhouette widens with the outgoing sheets.
        // Denser tangents around each fan replace the bright axial stripe
        // of a solid column. The returning drops occupy a much wider arc.
        float pace=.21+.1*h;
        float radius=.032+pace*rise;
        float spread=.032+pace*fall;
        float skirt=exp(-2.5*abs(core/radius-.87));
        // Fast inner filaments reach the crown, while the slower
        // outer skirt opens and falls earlier.
        float narrow=.015+.33*pace*rise;
        float column=exp(-core*core/(narrow*narrow))*(1.-smoothstep(.70,1.06,f));
        float volume=.52*column+(.57*exp(-core*core/(radius*radius))+.50*skirt)*(1.-smoothstep(.43,.94,f));
        float veil=exp(-1.6*abs(mist/spread-.84))*(1.-smoothstep(.64,1.15,f));
        float pulse=pressure(parkWind.w-rise,float(i));
        float density=smoothstep(.0,.034,t)*((.96+.10*pulse)*volume+.26*veil)*grain;
        float height=q*h;
        return vec2(density,density/(1.+2.7*height*height));
      }
      void main() {
        vec3 local=waterPoint-vec3(0,0,front);
        vec3 eye=normalize(cameraPosition-waterPoint);
        float tide=parkWind.w;
        float swell=sin(local.x*.77+local.z*.51-.58*tide)+.57*sin(local.z*1.47-local.x*.61+.77*tide);
        vec3 normal=normalize(vec3(.0038*sin(local.z*10.6+local.x*3.7+swell-2.12*tide)
          +.0015*sin(local.z*17.2-swell+2.64*tide),1.,.0041*sin(local.x*8.4+local.z*3.1+swell-1.8*tide)));
        float footprint=length(fwidth(local.xz));
        vec3 rains=rainWave(local.xz,footprint);
        vec2 exposure=waterExposure(waterPoint);
        vec2 breeze=parkWind.xy*parkWind.z;
        normal.xz*=.55+.88*parkWind.z;
        normal.xz+=breeze*.008*sin(14.1*dot(local.xz,parkWind.xy)-3.5*tide+swell);
        normal.xz+=rains.xy*.128;
        // Capillary waves advect through a slower wind field. Filter
        // their amplitude as individual crests become subpixel.
        float fine=1.-smoothstep(.007,.054,footprint);
        vec3 grain=current(6.8*local.xz-breeze*tide*1.43+.26*swell);
        vec3 fleck=current(mat2(27.,18.,-18.,27.)*local.xz+grain.xy*2.7+vec2(-2.6,3.4)*tide);
        vec3 beads=current(119.*local.xz+fleck.xy*3.2+vec2(2.8,3.1)*tide);
        vec2 chop=(grain.xy-.5)+fine*.56*(fleck.xy-.5);
        normal.xz+=chop*(.008+.013*parkWind.z);
        float coarse=1.-smoothstep(.04,.18,footprint);
        float breakUp=smoothstep(.34,.85,.39*grain.z+.32*fleck.x+.38*beads.y);
        vec2 nozzleOffset=local.xz-jets[0].xy;
        vec2 mirror=vec2(0.);
        float foam=0.,light=0.,stir=0.,collar=0.,jump=0.,entrained=0.;
        for(int i=0;i<3;i++){
          vec2 nozzle=local.xz-jets[i].xy;
          if(dot(nozzle,nozzle)<dot(nozzleOffset,nozzleOffset))nozzleOffset=nozzle;
          float h=jets[i].z;
          // Mean flight, launch radius, radial velocity and quadratic
          // wind offset from the ballistic spray in water-features.
          float flight=2.*sqrt(2.*h/9.81)*.90;
          float landing=.032+1.11*(.21+.10*h)*flight;
          vec2 delta=nozzle-.15*flight*flight*breeze;
          float radius=length(delta);
          float phase=radius*26.-tide*15.97+.73*swell+dot(chop,vec2(.78,1.26));
          float trail=radius*45.1-tide*21.06+grain.g*3.1+.72*swell;
          float disturbed=exp(-radius*1.12);
          // Pressure at launch changes the fall time and landing radius.
          // Eddies drift radially away from each point of re-entry.
          vec2 radial=delta/max(.04,radius);
          float rim=0.;
          // Bubbles swept down by the two returning families of
          // drops penetrate below the crests. Rays through that layer
          // scatter light back, especially at oblique angles.
          if(radius<1.24){
            vec3 boil=current(4.7*radial+vec2(9.*radius-1.64*tide,3.7*radius-.67*tide)+.73*grain.yz);
            float pump=pressure(tide-flight,float(i));
            float outer=landing*(.99+.024*pump+.75*(boil.z-.5));
            float inner=.015+.37*(landing-.032)+.072*(boil.y-.5);
            float band=radius+.12*chop.x;
            float lobes=.27+1.26*boil.x;
            float skirt=exp(-8.6*abs(band-outer))*lobes;
            float core=exp(-13.*abs(band-inner))*(.49+.47*boil.g);
            float fringe=1.-smoothstep(.88,1.24,radius);
            rim=(skirt+.56*core)*fringe;
            float submerged=length(delta-.064*eye.xz)-outer;
            entrained+=max(0.,1.-6.8*submerged*submerged)*fringe*lobes;
          }
          // Phase speed follows gravity-wave dispersion. Short capillary
          // crests broaden, then vanish as they approach the pixel pitch.
          float crest=coarse*(.078*sin(phase)+.04*cos(trail))+fine*.029*sin(trail*1.8+3.*fleck.z);
          normal.xz+=disturbed*(radial*crest+(.105+.38*rim)*chop);
          jump+=rim*(.037+.74*breakUp)*(.76+.24*cos(phase))*fine;
          float flecks=mix(.18,smoothstep(.64,.93,fleck.z+.31*grain.z+.71*(beads.x-.5)),fine);
          foam+=rim*(.066+.76*flecks)*(.55+.63*grain.g);
          light+=disturbed*(.46+.21*grain.z+.085*cos(phase));
          collar+=1.-smoothstep(.083,.176,length(nozzle));
          stir+=rim;
        }
        vec2 halfSize=vec2(1.705,5.21);
        vec2 pos=local.xz-vec2(-7.27,8.62);
        vec2 edge=halfSize-abs(pos);
        float wall=min(edge.x,edge.y);
        // The same capillary climb occurs around the outer edge of
        // each brass nozzle. Hold the disturbed normal still at contact.
        float nozzleDistance=length(nozzleOffset);
        float meniscus=max(0.,nozzleDistance-.102);
        normal.xz*=.12+.88*smoothstep(.0,.068,meniscus);
        normal.xz+=.22*exp(-meniscus*121.)*fine*nozzleOffset/max(.02,nozzleDistance);
        // The wetting line climbs the coping. Damp the waves over its
        // last few centimetres so they do not drag the rim across the basin.
        vec2 inward=edge.x<edge.y?vec2(sign(pos.x),0.):vec2(0.,sign(pos.y));
        normal.xz*=.16+.84*smoothstep(.0,.072,wall);
        normal.xz-=inward*.10*exp(-wall*92.)*fine;
        normal=normalize(normal);
        vec3 ray=reflect(-eye,normal);
        // A local reflected ray sees an unoccluded part of the stream,
        // even where the capture omits transparent sub-pixel spray.
        for(int i=0;i<3;i++){
          mirror+=plumeDensity(local.xz-jets[i].xy,ray,i,breeze,1.+fine*(fleck.g+.52*beads.x-.76));
        }
        vec4 shore=shoreView(waterPoint,ray);
        vec3 reflected=shore.a>.999?shore.rgb:mix(reflection(local,ray),shore.rgb,shore.a);
        float fresnel=waterFresnel(dot(normal,eye));
        vec3 white=vec3(.78,.91,1.)*gardenAmbient+vec3(1.,.71,.46)*gardenNight;
        // Refract into the lined basin and stop at the first side wall.
        vec3 through=refract(-eye,normal,.751);
        vec2 reach=(halfSize-sign(through.xz)*pos)/max(abs(through.xz),vec2(.0001));
        float floorT=.38/max(.1,-through.y),depth=min(floorT,min(reach.x,reach.y));
        vec2 bed=pos+through.xz*depth;
        float direct=exposure.x*gardenSunPower*(1.-gardenWeather.x)*(1.-gardenNight);
        vec3 stone=current(bed*13.);
        // Follow sunlight back out of the water at the refracted angle.
        // The penumbra stretches in the evening, and vanishes in shade.
        vec3 sunPath=-refract(-gardenRay,vec3(0.,1.,0.),.751);
        vec2 sunPoint=bed+sunPath.xz*(depth*(-through.y)/max(.1,sunPath.y));
        float shade=0.,beam=direct;
        if(beam>.002 && gardenRay.y>.0){
          for(int i=0;i<3;i++){
            shade+=plumeDensity(sunPoint+vec2(-7.27,8.62)-jets[i].xy,gardenRay,i,breeze,1.).x;
          }
        }
        beam*=1.-.75*min(1.,shade);
        // Trace two intersecting wave trains over the bed. Each fold
        // narrows to a bright cusp at the overlap. Capillaries disturb
        // the projected caustic more strongly near the falling spray.
        vec2 train=sunPoint*11.+.86*sin(6.3*sunPoint.yx+vec2(.94,-1.37)*tide)
          +(.33+.78*stir)*(grain.xy-.5);
        vec2 fork=sin(mat2(.46,.74,-.74,.46)*train+vec2(.79,-1.36)*tide);
        vec2 fold=sin(train+1.16*fork.yx+vec2(.43,-.69)*tide);
        vec2 ridge=abs(vec2(fold.x+fold.y+.36*fork.x, fork.x-fork.y+.51*fold.y));
        vec2 line=exp(-vec2(12.,16.)*ridge);
        float contact=(.36+.64*smoothstep(.0,.15,wall))*(1.-.7*collar);
        float focus=(line.x+.49*line.y+2.9*line.x*line.y)*fine*(.29+1.69*grain.y);
        // Joints continue down the pool walls and hold their width even
        // at the corner. Tile variation stays fixed in basin coordinates.
        vec2 tile=bed;
        if(depth<floorT){
          if(reach.x<reach.y)tile.x=depth*through.y;
          else tile.y=depth*through.y;
        }
        vec2 unit=tile*vec2(1.76,1.73);
        vec2 joint=abs(fract(unit+.5)-.5);
        float grout=1.-.51*(1.-smoothstep(.002,.012+footprint,min(joint.x,joint.y)))*fine;
        float slab=.82+.28*currentNoise(floor(unit)).r+.21*stone.z;
        vec3 bottom=vec3(.026,.066,.061)*exposure.y*gardenAmbient*
                    (.58+.57*beam+1.08*focus*beam)*contact*grout*slab;
        bottom*=.31+.69*smoothstep(.89,1.,depth/floorT);
        // The feed continues through the water to a recessed bronze
        // flange in the basin. Intersect the *refracted* viewing ray.
        // The same cylinder casts a short shadow away from the sun.
        if(nozzleDistance<.96){
          vec2 base=nozzleOffset+depth*through.xz;
          float radius=length(base);
          vec2 az=base/max(.001,radius);
          float bolts=2.*pow(abs(az.x*(az.x*az.x-3.*az.y*az.y)),2.)-1.;
          float plate=1.-smoothstep(.149,.156,radius);
          float seat=1.-smoothstep(.089,.156,radius);
          float patina=.8+.22*stone.z;
          float bolt=smoothstep(.95,.995,bolts)*(1.-smoothstep(.003,.011,abs(radius-.127)));
          float groove=1.-smoothstep(.001,.006,abs(radius-.143));
          vec3 metal=vec3(.113,.092,.059)*exposure.y*gardenAmbient;
          vec3 mount=metal*(.51+.46*beam+bolt*.94-.36*groove)*patina;
          bottom=mix(bottom,mount,plate)*(1.-.62*seat);
          vec2 travel=sunPoint-bed;
          float along=clamp(-dot(base,travel)/max(.00001,dot(travel,travel)),0.,1.);
          float penumbra=.008+.023*along;
          float pipeShade=1.-smoothstep(.066-penumbra,.066+penumbra,length(base+along*travel));
          bottom*=1.-.59*min(beam,1.)*pipeShade;
          float a=max(.000001,dot(through.xz,through.xz));
          float b=dot(nozzleOffset,through.xz);
          float disc=b*b-a*(dot(nozzleOffset,nozzleOffset)-.066*.066);
          if(disc>0. && b<0.){
            float hit=(-b-sqrt(disc))/a;
            if(hit>0. && hit<depth){
              vec2 n=normalize(nozzleOffset+hit*through.xz);
              float y=-hit*through.y;
              float ring=1.-smoothstep(.002,.008,abs(y-.326));
              float diffuse=max(0.,dot(n,sunPath.xz));
              float gleam=pow(max(0.,dot(n,normalize(sunPath-through).xz)),32.);
              float shade=.34+.66*smoothstep(.01,.10,y)*(1.-smoothstep(.31,.38,y));
              bottom=metal*shade*(.45+.42*ring+.47*diffuse*direct+gleam*direct)*patina;
            }
          }
        }
        // Long paths through the water lose warmer wavelengths first.
        bottom*=exp(-vec3(.71,.24,.16)*depth);
        float air=clamp(entrained*(.027+.12*grain.g+.13*fleck.r),0.,.42);
        bottom=mix(bottom,white*vec3(.42,.66,.69),air*(.49+.48*exposure.x));
        // Warm uplights are recessed in the basin, so their reflection
        // decays towards the top of the spray as on the visible jets.
        vec3 jetColor=vec3(.66,.79,.89)*gardenAmbient+
          vec3(1.,.66,.33)*gardenNight*mirror.y/max(.0001,mirror.x);
        reflected=mix(reflected,jetColor*(.54+.8*grain.r),clamp(mirror.x,0.,1.));
        // Short broken reflection from the brass lip. The mirror alone
        // cannot resolve a two-centimetre rise above the waterline.
        if(nozzleDistance<.32){
          float along=-dot(nozzleOffset,ray.xz)/max(.0001,dot(ray.xz,ray.xz));
          float crossTrack=length(nozzleOffset+ray.xz*along);
          float lip=smoothstep(.0,.006,along)*(1.-smoothstep(.090,.103,crossTrack))*
            (1.-smoothstep(.010,.026,along*ray.y))*smoothstep(.0,.09,ray.y);
          reflected=mix(reflected,vec3(.19,.096,.041)*gardenAmbient+
            vec3(.43,.26,.09)*gardenNight,lip);
        }
        vec3 pool=mix(bottom,reflected,fresnel);
        float gleam=pow(clamp(dot(ray,gardenRay),0.,1.),470.);
        pool+=gardenSun*direct*gleam*1.28+white*rains.z*.32;
        white*=mix(.54,1.,exposure.x);
        float fizz=stir*fine*smoothstep(.81,.98,beads.z);
        // Subsurface aeration stays in the ring while sharp highlights
        // ride the short surface crests, not a static painted disk.
        float aerated=min(1.,jump+.46*foam);
        // Preserve some dark water between the clumps of bubbles rather
        // than painting the entire impact area with a broad white halo.
        float cellMask=(1.-smoothstep(.004,.018,footprint))*smoothstep(.07,.63,stir);
        float cellShine=0.;
        if(cellMask>.001){
          vec2 drift=local.xz-.039*breeze*tide+.026*(grain.xy-.5)+.006*(fleck.xy-.5);
          vec2 cells=bubble(mat2(46.,21.,-21.,46.)*drift,32.*footprint);
          cells+=.71*bubble(mat2(89.,-58.,58.,89.)*drift+.68*grain.yz,56.*footprint);
          float cluster=cellMask*(.22+.78*breakUp);
          aerated*=1.-.39*cluster*cells.x;
          cellShine=cluster*cells.y;
        }
        pool=mix(pool,white*(.68+.27*grain.x),min(.82,aerated*(.63+.67*beads.z)));
        pool+=white*(foam*.16+fizz*.49+light*.039+cellShine)+jetColor*mirror.x*.044;
        pool+=vec3(.67,.47,.26)*light*light*gardenNight;
        gl_FragColor=vec4(pool,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Pool, pond and stream are in different parts of the grounds. Share a
// single off-axis capture among them and keep the analytical reflection
// for aerial views. Its projection spans the water, not the whole screen.
export function waterMirror(T,renderer,scene,root,facade){
  const compact=matchMedia("(pointer:coarse)").matches;
  const camera=new T.PerspectiveCamera();
  camera.rotation.x=Math.PI/2;
  camera.name="shore-reflection";
  const eyeAtCapture=new T.Vector3(),offset=new T.Vector3();
  const planes=["garden-reflecting-pool","garden-rill","cypress-pond"]
    .map(name=>root.getObjectByName(name)).filter(Boolean);
  const sheets=planes.map(plane=>{
    const u=plane.material.uniforms;
    const box=new T.Box3().setFromObject(plane);
    const centre=box.getCenter(new T.Vector3()),span=box.getSize(new T.Vector3());
    u.waterDomain.value.set(centre.x,centre.z,span.x+1.04,span.z+1.04);
    return {plane,u,box,centre};
  });
  const omitted=[...sheets.map(s=>s.plane),...["garden-water-jets","garden-impact-rings","garden-spray"]
    .map(name=>root.getObjectByName(name))].filter(Boolean);
  const hide=omitted.map(()=>true);
  const shoreTrees=new Set();
  let target,active,last=-Infinity;
  const reset=()=>{last=-Infinity;};
  renderer.domElement.addEventListener("webglcontextrestored",reset);
  function render(eye,frustum,now){
    const frame=renderer.info.render.frame;
    facade.render(eye,frustum,now);
    for(const sheet of sheets)sheet.u.waterWeight.value=0;
    if(!frustum || !root.visible || eye.y>8.2)return;
    const sheet=sheets.find(s=>s.box.distanceToPoint(eye)<12 && frustum.intersectsBox(s.box));
    if(!sheet)return;
    const {u,box,centre}=sheet;
    const h=eye.y-centre.y;
    if(h<.105)return;
    const fade=(1-T.MathUtils.smoothstep(box.distanceToPoint(eye),6.2,12))*(1-T.MathUtils.smoothstep(h,4.4,8.2));
    const step=eyeAtCapture.distanceToSquared(eye);
    // On phones, prefer frames without a façade capture. Reproject from
    // the previous eye while waiting, but never reuse after a jump.
    const defer=compact && frame!==renderer.info.render.frame;
    const interval=step<.001?(compact?580:390):(compact?(defer?196:126):65);
    if(sheet===active && step<(compact?.23:.071) && now-last<interval){
      u.waterWeight.value=fade;return;
    }
    if(!target){
      if(compact){
        // These are below a reflected texel at 256px or outside the
        // water gardens. Leave the actual crowns, banks and their shadows in.
        const skip=new Set(["garden-insects","nearby-grasses","prehistoric-ridge",
          "garden-orchard","garden-deer","conservatory-plants"]);
        // The cherry trees overhang the east shore. On phones capture only
        // the trunk and crown batches there, without individual petals.
        root.traverse(o=>{
          if(o.parent?.name==="flowering-walks"){
            omitted.push(o);
            if(o.name==="cherry-branches" || o.name==="cherry-blossoms")shoreTrees.add(o);
          }else if(skip.has(o.name))omitted.push(o);
        });
      }
      const size=compact?256:448;
      target=new T.WebGLRenderTarget(size,size,{stencilBuffer:false});
      // Expose the existing depth attachment instead of drawing the
      // surroundings twice. All three sheets sample the same capture.
      target.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
      target.depthTexture.name="garden-shore-depth";
      target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
      target.texture.name="garden-shore-view";target.texture.colorSpace=T.SRGBColorSpace;
    }
    offset.subVectors(centre,eye);
    const width=u.waterDomain.value.z*.5,length=u.waterDomain.value.w*.5;
    camera.position.set(eye.x,centre.y-h,eye.z);
    camera.updateMatrixWorld();
    camera.near=h;camera.far=parkFar;
    camera.projectionMatrix.makePerspective(offset.x-width,offset.x+width,offset.z+length,offset.z-length,h,parkFar);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const prior=renderer.getRenderTarget();
    for(let i=0;i<omitted.length;i++){
      hide[i]=omitted[i].visible;
      if(sheet.plane.name!=="cypress-pond" || !shoreTrees.has(omitted[i]))omitted[i].visible=false;
    }
    try{
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
      u.waterEye.value.copy(camera.position);
      u.waterDepth.value=target.depthTexture;
      u.waterDepthScale.value=1-h/parkFar;
      u.waterImage.value=target.texture;u.waterWeight.value=fade;
      eyeAtCapture.copy(eye);active=sheet;last=now;
    }finally{
      renderer.setRenderTarget(prior);
      for(let i=0;i<omitted.length;i++)omitted[i].visible=hide[i];
    }
  }
  return {render,dispose(){
    renderer.domElement.removeEventListener("webglcontextrestored",reset);
    for(const {u} of sheets){
      u.waterWeight.value=u.waterDepthScale.value=0;
      u.waterImage.value=u.waterDepth.value=null;
    }
    target?.dispose();facade.dispose();
  }};
}
