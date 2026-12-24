// Reset the scale between the long gallery and the trees: a gravel court at
// the threshold, a recirculating cascade and a covered seat across the brook.
// All positions use the promenade's local metre grid.
export function gardenCourts(T,root,{materials,daylight,limestone,limeNormal,parkShadows,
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
  // Fractured shoulders retain small planar faces; the weathered top and
  // buried footing vary independently. Batch the stones in the masonry pass.
  const blank=new T.IcosahedronGeometry(1,3),chip=new T.IcosahedronGeometry(1,0);
  const v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3(),c=new T.Color();
  const pad=(x,y,z,w,h,d,tint,slope=0,small=false)=>{
    const g=small?chip:blank,p=g.attributes.position,r=random()*8;
    const data=batch(rock),start=data.p.length/3;
    c.setHex(tint).multiplyScalar(.81+random()*.25);
    const edge=f=>Math.sign(f)*Math.abs(f)**.69;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      const f=.96+.15*v.z*v.x+.072*sin(v.y*9+r+v.x*3)*cos(6*v.z+v.y*2);
      const X=x+w*(edge(v.x)*f+v.y*slope),Y=y+h*edge(v.y)*f*(1-.27*v.x),Z=z+d*edge(v.z)*(1+.13*v.x);
      data.p.push(X,Y,Z);
      const l=.44+.64*T.MathUtils.smoothstep(v.y,-.45,.8);
      data.color.push(c.r*l,c.g*l,c.b*l);
      if(i%3===2){
        const j=start+i;
        a.fromArray(data.p,(j-1)*3);b.fromArray(data.p,(j-2)*3);
        n.set(X,Y,Z).sub(b);n.crossVectors(a.sub(b),n).normalize();
        for(let k=j-2;k<=j;k++){
          data.n.push(n.x,n.y,n.z);
          v.fromArray(data.p,k*3);
          data.uv.push((Math.abs(n.x)>.7?v.z:v.x)*1.27,(Math.abs(n.y)>.64?v.z:v.y)*1.27);
          data.idx.push(k);
        }
      }
    }
  };
  const shale=[0x73716b,0x5f6367,0x878173,0x555756,0x878481];
  for(const [x,z,w,h,d,slope] of [
    [5.56,8.02,.46,1.02,.41,.28],[5.01,7.71,.42,.43,.25,-.18],[5.54,8.67,.41,.23,.34,.32],
    [6.12,11.59,.63,.58,.39,-.37],[5.56,11.81,.33,.33,.24,-.23],[6.43,11.08,.49,.24,.26,.04],
    [7.46,10.41,.4,.51,.45,.23],[7.71,7.91,.42,.28,.67,.12]
  ]){
    pad(x,ground(x,z)+h*.12,z,w,h,d,shale[Math.floor(random()*shale.length)],slope);
    barrier(x,z,w*1.84,d*1.84,h);
  }
  // A broken rim of river stone follows the same sinuous edge as the sand.
  for(let i=0;i<196;i++){
    const t=2*PI*(i+random())/196;
    const radius=1.02-.069*sin(4.48*sin(t)+3.54*cos(t))+.054*random();
    const x=5.32+2.72*radius*cos(t),z=9.54+3.83*radius*sin(t);
    const size=.039+.074*random();
    pad(x,ground(x,z),z,size,size*.67,size*1.2,shale[i%5],.14,true);
  }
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
    pad(x,y,z,w,h,d,shale[Math.floor(random()*5)],slope);
    if(y+h>.12)barrier(x,z,w*1.73,d*1.75,y+h);
  }
  block(rock,10.39,.712,-26.9,.86,.144,1.24,.131);
  block(rock,11.04,.085,-27.02,.82,.22,1.32,.099);
  block(rock,11.11,-.284,-27.02,.55,.54,1.21,.088);
  lamps.push([11.5,-26.91],[10.2,-26.1]);
  blank.dispose();chip.dispose();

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
  const slabs=rock.clone();
  slabs.onBeforeCompile=rock.onBeforeCompile;
  materials.push(slabs);
  const step=(x,z,w,d)=>{
    const data=batch(slabs),start=data.p.length/3;
    const l=.19+.17*random(),offset=random();
    for(let i=0;i<9;i++){
      const a=2*PI*i/9+.2*random(),f=.82+.18*random();
      const X=x+cos(a)*w*f,Z=z+sin(a)*d*f;
      for(const [scale,y,m] of [[.87,-.043,l],[1,-.055,l*.64],[1.04,-.139,l*.21]]){
        data.p.push(x+(X-x)*scale,y,z+(Z-z)*scale);data.n.push(0,1,0);
        data.color.push(m,m*.97,m*.92);data.uv.push(X+offset,Z+offset);
      }
      const p=start+i*3,q=start+((i+1)%9)*3;
      data.idx.push(p,q,q+1,p,q+1,p+1,p+1,q+1,q+2,p+1,q+2,p+2);
      if(i>1)data.idx.push(start,p,p-3);
    }
  };
  for(let j=0;j<17;j++){
    const z=4.26+.72*j;
    step(2.26+.65*cos(z*.74)+.16*sin(j*2.42),z,.39+random()*.12,.32+random()*.05);
  }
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
  // Copper-clad hip roof with a raised ridge and a deep shadow below the eaves.
  block(dark,x,2.716,z,5.38,.079,4.09);
  const roof=batch(bronze);
  for(let i=0;i<4;i++){
    const start=roof.p.length/3;
    for(const j of [i,(i+1)%4]){
      const sx=j===0||j===1?-1:1,sz=j===0||j===3?-1:1;
      for(const [w,h,d] of [[2.724,2.701,2.067],[2.724,2.79,2.067],[1.94,2.91,1.27],[.886,3.276,.08]]){
        roof.p.push(x+w*sx,h,z+d*sz);roof.uv.push(w*sx,d*sz);
        roof.n.push(.22*sx,1,.3*sz);roof.color.push(.8,.93,.83);
      }
    }
    for(let j=start;j<start+3;j++)roof.idx.push(j,j+4,j+1,j+1,j+4,j+5);
  }
  block(bronze,x,3.306,z,1.854,.098,.189);
  return {deck,slabs};
}
