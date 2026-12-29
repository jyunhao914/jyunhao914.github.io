import {buildSlabs} from "./garden-slabs.js?v=land159";
import {buildShingle} from "./garden-shingle.js?v=cliff185";
import {stoneShade} from "./garden-footing.js?v=stone124";
import {outcropBatch,stoneFinishes} from "./garden-outcrops.js?v=stone193";

// Reset the scale between the long gallery and the trees: a gravel court at
// the threshold, a recirculating cascade and a covered seat across the brook.
// All positions use the promenade's local metre grid.
export function gardenCourts(T,root,{materials,texture,textures,daylight,limestone,limeNormal,parkShadows,
  block,batch,barrier,ground,lamps,ashlar,bronze,timber,dark,pale,lampLens}){
  let seed=7610;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const {cos,sin,PI}=Math;
  const rock=new T.MeshStandardMaterial({map:limestone,normalMap:limeNormal,roughness:.77,
    normalScale:new T.Vector2(.63,.63),vertexColors:true});
  materials.push(rock);
  rock.onBeforeCompile=s=>{
    const {gardenWeather,gardenNight}=daylight.uniforms;
    Object.assign(s.uniforms,{gardenWeather,gardenNight,parkShadows});
    s.vertexShader="varying vec3 tor;\n"+s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ntor=position;");
    s.fragmentShader="varying vec3 tor; uniform vec4 gardenWeather; uniform float gardenNight; uniform sampler2D parkShadows;\n"+s.fragmentShader
      .replace("#include <map_fragment>",`
        vec3 look=normalize(cross(dFdx(tor),dFdy(tor)));
        float mineral=texture2D(map,vMapUv*.74).g;
        float fleck=texture2D(map,mat2(.75,.66,-.66,.75)*vMapUv*4.61).r;
        float strata=.55*mineral+.28*fleck+.15*sin(tor.y*29.+tor.z*5.8+tor.x*3.+mineral*5.);
        float tide=1.-smoothstep(-.25,-.16,tor.y+.052*strata);
        float damp=max(tide,.91*gardenWeather.y);
        float ledge=clamp(.73*look.y+.35*strata,0.,1.);
        // Porous granite catches pale lichen on sheltered upward ledges.
        float mottling=texture2D(map,tor.xz*.36+tor.y*.64).r;
        float moss=smoothstep(.47,.69,.55*strata+.22*ledge+.17*mottling+.15*fleck)
          *smoothstep(-.22,.38,look.y)*(1.-damp*.32);
        vec3 stone=vec3(.24+.68*mineral+.44*fleck+.27*strata);
        float pits=texture2D(map,vMapUv*14.2).r;
        float contact=.65+.35*smoothstep(-.082,.105,tor.y);
        diffuseColor.rgb=mix(stone,vec3(.21,.275,.126)*(.63+1.9*fleck),moss)
          *(.94-.36*damp)*(.82+.48*pits)*contact;
      `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        roughnessFactor=mix(.68+.21*mineral,.25+.18*fleck,damp);`)
      .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        vec3 field=texture2D(parkShadows,.5+(tor.xz+vec2(0.,19.))/128.).rgb;
        totalEmissiveRadiance+=diffuseColor.rgb*gardenNight*(vec3(.083,.11,.19)+vec3(.69,.41,.15)*field.b);
      `);
  };
  const {boulders,river,slabs}=stoneFinishes(T,{texture,materials,daylight,parkShadows});
  const stones=batch(boulders),place=outcropBatch(T,stones);
  const occluders=[];
  function setStone(id,x,y,z,w,h,d,angle,slope,tone){
    // Projected radius and centre of the exposed part of each outcrop.
    const r2=w*d*.64;
    occluders.push({start:stones.p.length,x,y:y+h*.29,z,r2:Math.min(r2,h*h*.45)});
    place(id,x,y,z,w,h,d,angle,slope,tone);
  }
  for(const [id,x,z,w,h,d,angle,slope,tone] of [
    [4,5.56,8.02,.52,.79,.49,.38,.10,1.04],[2,5.01,7.71,.44,.407,.338,.36,-.13,.81],
    [0,5.55,8.62,.39,.23,.315,-1.32,.08,.88],[5,6.12,11.59,.64,.61,.46,-.10,-.26,.96],
    [4,5.56,11.81,.32,.32,.26,-.41,-.15,.93],[2,6.43,11.08,.47,.28,.31,-1.03,.02,1.05],
    [2,7.46,10.41,.41,.45,.45,2.12,.18,1.01],[5,7.71,7.91,.42,.31,.64,2.24,.23,.87]
  ]){
    setStone(id,x,ground(x,z)-h*.091,z,w,h,d,angle,slope,tone);
    barrier(x,z,w*1.84,d*1.84,h);
  }
  // Submerged toe stones break up the sand at the foot of the tall groups.
  for(const [id,x,z,w,h,d,r] of [[2,5.07,8.29,.247,.203,.205,-.94],
    [1,5.96,8.02,.245,.185,.34,.25],[5,5.17,8.55,.176,.164,.167,.94],[4,4.72,7.94,.136,.094,.164,.42],
    [0,6.08,8.26,.18,.107,.165,-.36],[1,6.35,11.97,.322,.18,.19,1.44],
    [4,5.36,11.36,.29,.17,.23,1.52]]){
    setStone(id,x,ground(x,z)-h*.06,z,w,h,d,r,0,.8);
  }
  // Bake soft interreflection loss into the existing stone colours.
  // Only adjacent masses in the surface normal's hemisphere block light.
  // This also shades the underside where it meets the raised moss.
  const {p,n,color}=stones;
  for(let j=0;j<occluders.length;j++){
    const own=occluders[j],end=occluders[j+1]?.start??p.length;
    const near=occluders.filter(o=>o!==own&&(o.x-own.x)**2+(o.z-own.z)**2<1.8);
    for(let i=own.start;i<end;i+=3){
      let lost=0;
      for(const o of near){
        const dx=o.x-p[i],dy=o.y-p[i+1],dz=o.z-p[i+2];
        const d2=dx*dx+dy*dy+dz*dz;
        const facing=Math.max(0,dx*n[i]+dy*n[i+1]+dz*n[i+2]);
        lost+=facing*o.r2/((d2+.3*o.r2)*Math.sqrt(d2+.001));
      }
      const groundShade=1-.48*(1-T.MathUtils.smoothstep(p[i+1],-.018,.15))*(.68-.32*n[i+1]);
      const sky=groundShade/(1+1.48*lost);
      color[i]*=sky;color[i+1]*=sky;color[i+2]*=sky;
    }
  }
  const pebbles=buildShingle(T,batch(river),ground);
  let profileId=0;
  // Mounded sandstone on two levels. The flat shelf meets the water sheets
  // at their lip. The neighbouring rocks sit clear of the swimming fish.
  for(const [x,y,z,w,h,d,slope] of [
    [9.7,.21,-26.11,.65,1.18,.64,.12],[9.84,.13,-27.72,.73,.79,.74,-.22],
    [10.53,-.08,-26.87,.67,.36,.81,-.23],[10.1,.18,-26.92,.56,.58,.65,.19],
    [10.51,.30,-26.08,.42,.92,.53,.24],[10.67,.11,-27.83,.41,.61,.39,-.23],
    [10.89,-.12,-25.78,.48,.47,.63,-.06],[11.06,-.21,-28.19,.48,.41,.67,.04],
    [10.33,.03,-24.78,.46,.39,.64,-.06],[11.54,-.07,-28.99,.35,.67,.44,.33],
    [11.88,-.14,-29.67,.47,.32,.54,.16],[11.48,-.10,-25.11,.57,.43,.39,.15],
    [12.86,-.03,-24.32,.51,.36,.48,-.12],[13.84,-.12,-24.18,.61,.26,.38,.17],
    [14.37,-.08,-29.63,.58,.46,.53,.14],[15.2,-.14,-29.1,.47,.35,.64,.11],
    [22.36,-.16,-29.46,.65,.63,.53,.26],[23.13,-.06,-29.56,.46,.47,.36,-.11],
    [24.53,-.23,-25.08,.48,.63,.54,.32],[24.92,-.15,-24.82,.61,.32,.43,.19]
  ]){
    const id=[5,2,0,1,4,5,2,0,1,4,2,1,0,5,1,2,0,5,4,1][profileId++];
    place(id,x,y,z,w,h,d,(random()-.5)*.92,slope,.74+random()*.31);
    if(y+h>.12)barrier(x,z,w*1.73,d*1.75,y+h);
  }
  block(rock,10.39,.712,-26.9,.86,.144,1.24,.131);
  block(rock,11.04,.085,-27.02,.82,.22,1.32,.099);
  block(rock,11.11,-.284,-27.02,.55,.54,1.21,.088);
  // Bank stones flank the spillways within the existing stream bed.
  // Their rotations are fixed so downstream plantings retain their seed.
  for(const args of [
    [1,10.32,.49,-26.80,.37,.43,.61, .26, .07,.86],
    [2,10.54,.36,-27.62,.45,.69,.36, .12,-.16,.92],
    [5,10.81,.33,-27.56,.30,.56,.23,-.42, .21,.78],
    [4,10.76,.31,-26.34,.35,.58,.33, .66, .13,.84],
    [0,11.10,-.04,-27.75,.46,.56,.34, .26,-.14,.85],
    [2,11.34,-.03,-26.26,.46,.40,.38,-.30,-.07,.94],
    [5,11.45,-.10,-27.69,.27,.49,.29, .46,-.24,.79],
    [1,11.56,-.14,-26.33,.30,.32,.23, .11, .22,.84]
  ])place(...args);
  lamps.push([11.5,-26.91],[10.2,-26.1]);


  // Snow-viewing stone lantern: splayed feet, framed opal panes, curved
  // cap with a curved waist and shallow upturn at each corner.
  function lantern(x,y,z,k){
    const part=(m,u,v,w,b,h,d,l=1)=>block(m,x+u*k,y+v*k,z+w*k,b*k,h*k,d*k,l);
    // Bed the lantern on a level base extending into the weathered boulder.
    part(rock,0,-.058,0,.607,.087,.607,.25);
    if(z<0)part(rock,0,-.31,0,.524,.448,.524,.26);
    const data=batch(rock);
    // Radial courses with a chamfer, drip edge and carved finial. Compute
    // each course's normal from its profile instead of lighting it as a lid.
    function course(profile,offset=0){
      for(let j=1;j<profile.length;j++){
        const [a,b]=profile[j-1],[r,h,tone]=profile[j];
        const length=Math.hypot(h-b,r-a),ny=(a-r)/length;
        const ring=data.p.length/3;
        for(let i=0;i<=40;i++){
          const t=PI*i/20,dx=cos(t),dz=sin(t);
          const edge=radius=>Math.max(0,radius-.15)**2*(.19-.29*cos(t*4));
          for(const [radius,level] of [[a,b],[r,h]]){
            const X=x+k*radius*dx,Z=z+k*radius*dz,Y=y+k*(level+offset+edge(radius));
            data.p.push(X,Y,Z);data.n.push(dx*(h-b)/length,ny,dz*(h-b)/length);
            data.color.push(tone,tone*.99,tone*.92);
            data.uv.push(X+.57*Y,Z-.46*Y);
          }
          const p=ring+2*i;
          if(i)data.idx.push(p-2,p-1,p+1,p+1,p,p-2);
        }
      }
    }
    for(const u of [-1,1])for(const w of [-1,1]){
      // Four gently splayed carved supports, inset beneath a stone sill.
      const start=data.p.length/3;
      const foot=[[.018,.181,.062],[.052,.179,.061],[.109,.164,.05],
        [.188,.152,.047],[.253,.144,.056],[.308,.142,.089]];
      for(const [i,[h,reach,width]] of foot.entries()){
        for(let j=0;j<12;j++){
          const t=PI*j/6,X=x+(u*reach+width*cos(t))*k,Z=z+(w*reach+width*sin(t))*k;
          const l=.14+.18*sin(PI*i/5);
          data.p.push(X,y+h*k,Z);data.n.push(cos(t),0,sin(t));data.uv.push(X+h,Z-h);
          data.color.push(l,l*.98,l*.93);
          if(i){
            const a=start+i*12+j,b=start+i*12+(j+1)%12;
            data.idx.push(a-12,a,b,b,b-12,a-12);
          }
        }
      }
      part(rock,u*.182,.01,w*.182,.14,.05,.14,.195);
      part(rock,u*.127,.583,w*.127,.048,.289,.048,.19);
    }
    course([[.02,.303],[.247,.303,.11],[.318,.348,.265],[.318,.386,.345],
      [.306,.398,.41],[.215,.398,.32],[.20,.419,.235],[.19,.442,.28],[.01,.442,.19]]);
    part(lampLens,0,.579,0,.212,.268,.212,.60);
    for(const side of [-1,1]){
      for(const q of [-.054,.054]){
        part(bronze,.113*side,.58,q,.011,.258,.008);
        part(bronze,q,.58,.113*side,.008,.258,.011);
      }
      for(const h of [.474,.675]){
        part(bronze,.115*side,h,0,.01,.012,.213);
        part(bronze,0,h,.115*side,.213,.012,.01);
      }
    }
    course([[.02,.706],[.21,.706,.105],[.25,.732,.168],[.445,.745,.096],
      [.482,.757,.128],[.487,.785,.26],[.477,.793,.32],[.401,.801,.42],[.254,.85,.384],
      [.156,.903,.365],[.109,.945,.32],[.087,.954,.28],[.087,.97,.14],
      [.111,.979,.23],[.11,.997,.34],[.071,1.01,.33],[.057,1.022,.185],
      [.079,1.048,.31],[.083,1.087,.35],[.067,1.118,.37],[.022,1.15,.39],[0,1.18,.31]]);
    barrier(x,z,.51*k,.51*k,k);
    lamps.push([x,z]);
  }
  lantern(5.69,ground(5.69,12.96),12.96,1.12);
  lantern(12.95,.34,-24.29,1.28);
  lantern(14.37,.393,-29.68,.86);
  lantern(21.51,-.048,-29.72,1.07);
  lantern(-9.67,ground(-9.67,13.38),13.38,1.26);

  // Shallow, irregular stepping slabs. Their tops are real walk targets;
  // stone and grass remain on the same navigation plane.
  buildSlabs(T,batch(slabs),ground);
  const footing=stoneShade(T,batch(slabs),pebbles,batch(boulders));
  textures.push(footing);
  // Open timber shelter. The broad deck is flush with the walk; slender
  // columns stay on its perimeter and leave the view to the cascade open.
  const x=22.39,z=-20.71;
  block(pale,22.10,-.102,z,5.63,.175,3.38,.47);
  for(let i=0;i<19;i++)block(timber,x,-.05,z+(i-9)*.169,4.8,.095,.162,.62+.22*random());
  const deck=new T.Mesh(new T.PlaneGeometry(4.83,3.28),new T.MeshBasicMaterial({visible:false}));
  deck.name="stream-pavilion-floor";deck.rotation.x=-PI/2;deck.position.set(x,-.001,z);
  root.add(deck);materials.push(deck.material);
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const X=x+s*1.99,Z=z+t*1.27;
      block(ashlar,X,.108,Z,.219,.23,.219);
      block(bronze,X,.232,Z,.182,.056,.182);
      block(timber,X,1.38,Z,.142,2.26,.142,.82,true);
      // Mortised shoulders transfer the two crossing beams to the posts.
      block(timber,X,2.205,Z,.204,.076,.207,.72);
      block(timber,X,2.277,Z,.221,.082,.406,.87);
      block(timber,X,2.394,Z,.47,.116,.106,.74);
      block(bronze,X,.302,Z,.154,.084,.154,1.26);
      block(bronze,X,.349,Z,.163,.015,.163,1.79);
      block(timber,X+s*.114,2.279,Z,.021,.028,.064,.46);
      barrier(X,Z,.22,.22,2.54);
    }
    block(timber,x+s*1.99,2.408,z,.132,.184,3.83);
    block(timber,x,2.531,z+s*1.27,5.09,.153,.135);
    block(lampLens,x,2.439,z+s*1.27,3.69,.026,.051);
    lamps.push([x,z+s]);
    block(ashlar,x+s*1.55,.181,z+1.17,.264,.40,.52,.73);
  }
  for(let i=0;i<6;i++)block(timber,x,.418,z+.961+i*.09,3.65,.081,.085,.91);
  barrier(x,z+1.19,3.67,.56,.48);
  for(let i=0;i<20;i++)block(timber,x+1.95,1.29,z-1.14+.12*i,.069,2.25,.051,.82,true);
  barrier(x+1.95,z,.09,2.47,2.3);
  for(let j=-10;j<=10;j++)block(timber,x+j*.245,2.64,z,.07,.128,3.9,.78);
  // Soffit boards, fascia and a recessed shadow line behind a copper drip.
  for(let j=-9;j<=9;j++)block(timber,x,2.68,z+j*.21,5.32,.026,.206,.72+.13*random());
  block(dark,x,2.716,z,5.38,.079,4.09);
  for(const side of [-1,1]){
    block(timber,x,2.65,z+side*1.992,5.364,.116,.072,.97);
    block(timber,x+side*2.646,2.65,z,.072,.116,3.91,.97);
    block(bronze,x,2.725,z+side*2.049,5.448,.091,.036);
    block(bronze,x+side*2.706,2.725,z,.036,.091,4.062);
  }
  // Rolled copper strips run toward the ridge. Shorter strips end exactly
  // on the hip; each folded rib follows the same shallow concave profile.
  // Use the existing mottled mineral scan for the oxidised top layer.
  const copper=new T.MeshStandardMaterial({vertexColors:true,map:limestone,normalMap:limeNormal,
    metalness:.19,roughness:.61,normalScale:new T.Vector2(.115,.115)});
  materials.push(copper);
  const roof=batch(copper);
  const width=2.724,depth=2.067,ridge=.86;
  const rise=t=>2.77+.505*t*(.47+.53*t);
  for(const side of [-1,1])for(const end of [false,true]){
    const run=end?width-ridge:depth,base=end?depth:width,peak=end?0:ridge;
    const reach=t=>base+(peak-base)*t;
    // Positive lateral coordinates run to the right as seen from outside.
    function corner(u,t,h,tone){
      const v=(end?width:depth)-run*t,q=.505*(.47+1.06*t)/run;
      const nx=end?side*q:0,nz=end?0:side*q,norm=1/Math.hypot(q,1);
      roof.p.push(x+side*(end?v:u),rise(t)+h,z+side*(end?-u:v));
      roof.n.push(nx*norm,norm,nz*norm);
      roof.uv.push(.76*u+side*.73,t*.88+side*.31);
      roof.color.push(.178*tone,.32*tone,.303*tone);
    }
    function strip(a,b,low,high,y0,y1,tone){
      const index=roof.p.length/3;
      for(const t of [a,b]){
        const limit=reach(t),clamp=u=>Math.max(-limit,Math.min(limit,u));
        corner(clamp(low),t,y0,tone);
        corner(clamp(high),t,y1,tone);
      }
      roof.idx.push(index,index+1,index+2);
      if(low<reach(b)-1e-6 && high>-reach(b)+1e-6)
        roof.idx.push(index+2,index+1,index+3);
    }
    const n=end?10:14,step=base*2/n;
    const stop=v=>Math.min(1,(base-Math.abs(v))/(base-peak));
    const intervals=[0,.23,.51,.78,1];
    for(let i=1;i<n/2;i++)intervals.push(stop(-base+i*step));
    intervals.sort((a,b)=>a-b);
    for(let i=0;i<n;i++){
      const u=-base+i*step,patina=.8+.33*random();
      for(let k=1;k<intervals.length;k++){
        const a=intervals[k-1],b=intervals[k];
        if(b-a<1e-6 || u>=reach(a)-1e-6 || u+step<=-reach(a)+1e-6)continue;
        strip(a,b,u,u+step,0,0,patina);
        if(i && b<=stop(u)+1e-6){
          strip(a,b,u-.022,u-.008,0,.032,.31);
          strip(a,b,u-.008,u+.008,.032,.032,1.58);
          strip(a,b,u+.008,u+.022,.032,0,.62);
        }
      }
    }
    // The hip cover straddles both planes and closes the folded ends.
    for(const sign of [-1,1]){
      for(let i=0;i<12;i++){
        const start=roof.p.length/3;
        for(const t of [i/12,(i+1)/12]){
          const u=reach(t);
          corner(sign*Math.max(0,u-.105),t,.005,.59);
          corner(sign*Math.max(0,u-.041),t,.054,1.45);
          corner(sign*u,t,.059,.93);
        }
        for(let j=start;j<start+2;j++){
          const a=sign>0?j:j+1,b=sign>0?j+1:j;
          roof.idx.push(a,b,a+3,a+3,b,b+3);
        }
      }
    }
  }
  block(bronze,x,3.287,z,1.854,.098,.189,1.28);
  block(copper,x,3.339,z,1.854,.032,.214,.27);
  for(const u of [-.87,0,.87])block(bronze,x+u,3.326,z,.035,.067,.228,2.2);
  return {deck,slabs,footing,boulders,river};
}
