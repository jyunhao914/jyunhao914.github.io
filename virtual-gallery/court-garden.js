import {wellSection,wellOpening,courtVisibility} from "./west-aperture.js?v=court154";
import * as T from "./vendor/three.module.js";

// One continuous bed below the west windows. Branches, fine twigs and
// curved fronds occupy separate depths even from the end of the gallery.
export function courtGarden(group,span,texture,daylight){
  let seed=49751;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const vec=(...p)=>new T.Vector3(...p),up=vec(0,1,0);
  const polar=(a,r,h)=>vec(r*Math.cos(a),h,r*Math.sin(a));
  const batch=()=>({p:[],uv:[],c:[],idx:[]});
  const bark=batch(),tips=batch(),ferns=batch();
  // Bake broad sky occlusion at the back of the well from the generated
  // shoots. Directional shadows still come from the gallery's sun camera.
  const canvas=document.createElement("canvas");
  canvas.width=Math.min(1024,Math.ceil(span*48));canvas.height=272;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.scale(canvas.width/span,-canvas.height/5.6);
  ctx.translate(span*.5,-5.6);
  function shadow(p,scale){
    const distance=Math.max(0,p.x+wellSection.far);
    const radius=scale*.69+distance*.42;
    const y=p.y-distance*.38;
    const fade=ctx.createRadialGradient(p.z,y,0,p.z,y,radius);
    fade.addColorStop(0,"rgba(0,0,0,"+(.135*scale/radius)+")");
    fade.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle=fade;
    ctx.fillRect(p.z-radius,y-radius,radius*2,radius*2);
  }
  function vertex(g,p,c,u,v,k){
    g.p.push(p.x,p.y,p.z);g.c.push(c.r*k,c.g*k,c.b*k);g.uv.push(u,v);
  }
  function branch(points,base,tip){
    const color=new T.Color(0x645144).multiplyScalar(.69+.48*random());
    const sides=base>.025?9:5;
    let tangent=vec(.19,0,.93);
    for(let i=0;i<points.length;i++){
      const p=points[i],axis=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const cross=axis.clone().cross(tangent).normalize();
      tangent=cross.clone().cross(axis).normalize();
      const radius=T.MathUtils.lerp(base,tip,i/(points.length-1)),start=bark.p.length/3;
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides;
        const q=p.clone().addScaledVector(tangent,radius*Math.cos(a)).addScaledVector(cross,radius*Math.sin(a));
        vertex(bark,q,color,0,0,.6+.27*random()+.08*p.y);
        if(i){
          const x=start+j,y=start+(j+1)%sides;
          bark.idx.push(x-sides,y-sides,x,y-sides,y,x);
        }
      }
    }
  }
  // Each spray has a real insertion point on its twig, a changing fold
  // across the midrib and a progressively softer tip.
  function spray(g,point,dir,size,tile,roll,tone){
    const fern=g===ferns,rows=fern?7:3;
    const spine=dir.clone().normalize();
    const across=spine.clone().cross(up).normalize().applyAxisAngle(spine,roll);
    const normal=across.clone().cross(spine);
    const cols=fern?4:3,first=g.p.length/3,flip=random()<.5?1:-1;
    shadow(point.clone().addScaledVector(dir,.58),size);
    for(let i=0;i<=rows;i++){
      const t=i/rows;
      const center=point.clone().addScaledVector(dir,t);
      center.y+=size*t*((fern?1.77:.53)*(1-t)-.09*t);
      for(let j=-1;j<=1;j++){
        const q=center.clone().addScaledVector(across,j*size*.5).addScaledVector(normal,-Math.abs(j)*size*(.14*t+.04));
        const u=((tile%cols)+.5+j*flip*.494)/cols;
        const v=fern?.01+.98*t:(1-Math.floor(tile/3)+.012+.976*t)*.5;
        vertex(g,q,tone,u,v,(.65+.38*t)*(1+.065*j));
        if(i && j<1){
          const n=first+3*i+j+1;
          g.idx.push(n-3,n-2,n,n-2,n+1,n);
        }
      }
    }
  }
  const limit=span*.5-.24,trees=Math.min(19,Math.max(2,Math.round(span/2.85)));
  const stems=[0x74944d,0x466d45,0x97a747,0x637638,0x598558];
  const within=p=>{
    p.z=T.MathUtils.clamp(p.z,-limit,limit);
    p.x=T.MathUtils.clamp(p.x,-3.06,-.87);
    return p;
  };
  for(let i=0;i<trees;i++){
    const z=(i+.46+.23*(random()-.5))*span/trees-span*.5;
    const base=vec(-2.57+.5*random(),.39,z),bearing=1.24+Math.PI*i;
    const height=2.36+random()*1.04+(i%3===1?.80:.04);
    const colour=new T.Color(stems[i%stems.length]);
    for(let j=0;j<(i%3===2?2:3);j++){
      const a=bearing+2.26*j;
      const h=height*(1-j*.17);
      const trunk=[base];
      for(let k=1;k<=6;k++){
        const t=k/6;
        const shoot=base.clone().add(polar(a+.48*Math.sin(6*t),.64*t+.13*Math.sin(3*t),h*t));
        // The leaders lean into the open sky toward the glazing.
        shoot.x+=(i%3===1?.79:.43)*t*t;
        trunk.push(within(shoot));
      }
      branch(trunk,j===0?.065:.041,.009);
      for(let k=0;k<10;k++){
        const level=1.38+k*.472,b=a+k*2.4;
        const start=trunk[Math.floor(level)].clone().lerp(trunk[Math.ceil(level)],level%1);
        const length=.41+random()*.4-.19*(level/6);
        const joint=within(start.clone().add(polar(b-.15,length*.54,.18+.22*random())));
        const end=within(joint.clone().add(polar(b+.26,length*.46,.08+.14*random())));
        branch([start,joint,end],.014,.0026);
        for(let m=0;m<5;m++){
          const u=b+.76*(m%2?1:-1)+.62*(random()-.5);
          const shoot=joint.clone().lerp(end,m*.25);
          const bud=within(shoot.clone().add(polar(u,.14+.15*random(),.08+.15*random())));
          branch([shoot,bud],.0038,.0018);
          const tone=colour.clone().lerp(new T.Color(0xb6c764),random()**3*.48);
          tone.multiplyScalar((.54+.73*random())*(.71+.123*bud.y));
          // The back rank is denser. Open sprays leave gaps toward the
          // glazing and expose the structure of the branch.
          const tile=(i%3===2?3:0)+(m%3===0?2:Math.floor(random()*2));
          const scale=.32+.24*random();
          spray(tips,shoot,bud.sub(shoot).setLength(scale),scale,tile,(random()-.5)*2.45,tone);
        }
      }
    }
  }
  for(let i=0;i<Math.min(96,span*3.3);i++){
    const root=vec(-1.63-random()*1.2,.428,(random()-.5)*(span-.74));
    const h=.37+.53*random();
    for(let j=0;j<12;j++){
      const d=random(),length=h*(.58+.46*random());
      const tone=new T.Color(0x315837).lerp(new T.Color(0x97a042),random()**2*.78);
      spray(ferns,root,polar(j*2.4+i,length*(.3+.62*d),length*(1.18-d)),length*.48,
        i%2,(random()-.5)*1.3,tone);
    }
  }
  function finish(g,name,file){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(g.p,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(g.c,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(g.uv,2));
    geo.setIndex(g.idx);geo.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84});
    if(file){mat.map=texture(file);mat.alphaTest=.34;}
    const sway=file?`
      float t=wellWind.w*1.66+position.z*2.22+position.x;
      float flicker=sin(t)+.38*sin(t*2.73+position.y*3.);
      transformed.xz+=wellWind.xy*flicker*wellWind.z*.009*max(0.,position.y-.43);
    `:"";
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,daylight);
      shader.uniforms.wellWind=daylight.outdoorWind;
      shader.vertexShader="uniform vec4 wellWind;varying vec3 plant;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>",`#include <begin_vertex>
        ${sway}
        plant=transformed;`);
      shader.fragmentShader=`uniform float skyLevel,sunLevel;
        uniform vec3 sunDir,sunRGB,windowRGB;varying vec3 plant;
      `+shader.fragmentShader
        .replace("#include <lights_fragment_begin>",courtVisibility(T.ShaderChunk.lights_fragment_begin))
        .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
          vec3 roomPoint=plant;
          ${wellOpening(0,span*.5)}
          float high=smoothstep(.35,4.6,plant.y);
          float edge=min(plant.x+${wellSection.far.toFixed(3)},${(span*.5).toFixed(3)}-abs(plant.z));
          float openSky=(.43+.57*smoothstep(.06,1.02,edge))*(.51+1.28*high);
          vec3 norm=inverseTransformDirection(normal,viewMatrix);
          float facing=dot(sunDir,norm);
          float sunlit=wellSun*wellVisibility*sunLevel;
          vec3 bounced=windowRGB*skyLevel*openSky*(.91+.29*norm.y);
          vec3 beam=sunRGB*sunlit*${file?`(vec3(1.76)*max(facing,0.)+
            vec3(1.42,1.82,.72)*max(-facing,0.)+vec3(.47,.56,.26))`:"(2.4*max(facing,0.))"};
          vec3 uplight=vec3(1.,.76,.41)*(.085+.86*(1.-skyLevel))*(1.-high);
          reflectedLight.indirectDiffuse*=.31+.28*skyLevel;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*(bounced+beam+uplight);
          reflectedLight.indirectSpecular*=.36;
          reflectedLight.directSpecular*=.22+.78*wellSun;
        `);
    };
    mat.customProgramCacheKey=()=>name+"-"+span;
    const mesh=new T.Mesh(geo,mat);mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    if(file){
      // Evaluate exactly the same displaced silhouette when a shadow refreshes.
      const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,
        side:T.DoubleSide,map:mat.map,alphaTest:mat.alphaTest});
      depth.onBeforeCompile=shader=>{
        shader.uniforms.wellWind=daylight.outdoorWind;
        shader.vertexShader="uniform vec4 wellWind;\n"+shader.vertexShader.replace(
          "#include <begin_vertex>","#include <begin_vertex>\n"+sway);
      };
      mesh.customDepthMaterial=depth;
      mat.addEventListener("dispose",()=>depth.dispose());
    }
    group.add(mesh);
  }
  finish(bark,"court-branches");
  finish(tips,"court-canopy","flora-canopy.webp");
  finish(ferns,"court-understory","flora-fronds.webp");
  const occlusion=new T.CanvasTexture(canvas);
  occlusion.name="light-court-occlusion";
  return occlusion;
}
