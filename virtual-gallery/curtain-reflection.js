import {parkFar} from "./highlands.js?v=range148";
// A unit is a continuous wall, not an individual pane. The mirror camera
// clips the scene at its outside face. Its horizontal basis is reversed
// relative to a visitor looking at that wall.
export function curtainViews(T,depth){
  const list=[], slots=[0,1].map(()=>({
    plane:{value:new T.Vector4()},clip:{value:new T.Matrix4()},image:{value:null},
    opacity:{value:0},last:-Infinity,eye:new T.Vector3(),owner:null,target:null
  }));
  function register(side,origin,a,b,sill,head){
    const sign=side==="W"||side==="N"?-1:1, swap=side==="W"||side==="E";
    const n=new T.Vector3(swap?sign:0,0,swap?0:sign);
    const tangent=new T.Vector3(n.z,0,-n.x);
    const face=origin+sign*.052;
    const point=(x,y)=>new T.Vector3(swap?face:x,y,(swap?x:face)+depth);
    const lo=point(a,sill),hi=point(b,head);
    let bank=list.find(p=>p.n.equals(n)&&Math.abs(lo.dot(n)-p.w)<.001);
    if(!bank){
      bank={n,w:n.dot(lo),tangent,bounds:new T.Box3(),parts:[],score:0};
      list.push(bank);
    }
    bank.bounds.expandByPoint(lo).expandByPoint(hi);
    bank.parts.push({bounds:new T.Box3(lo,hi),area:(b-a)*(head-sill)});
  }
  const uniforms={};
  for(const [i,s] of slots.entries()){
    uniforms['courtyardPlane'+i]=s.plane;
    uniforms['courtyardClip'+i]=s.clip;
    uniforms['courtyardMap'+i]=s.image;
    uniforms['courtyardMix'+i]=s.opacity;
  }
  const shade=slots.map((_,i)=>`
    uniform vec4 courtyardPlane${i};
    uniform mat4 courtyardClip${i};
    uniform sampler2D courtyardMap${i};
    uniform float courtyardMix${i};
    vec3 gardenView${i}(vec3 fallback,vec3 p,vec3 normal,vec3 r){
      vec4 wall=courtyardPlane${i};
      if(courtyardMix${i}<=0. || dot(normal,wall.xyz)<.99 || abs(dot(p,wall.xyz)-wall.w)>.004)return fallback;
      // Reproject the glass and a short reflected ray. This also makes
      // a subtle change in the pane normal affect the captured image.
      vec4 q=courtyardClip${i}*vec4(p+r*5.5,1.);
      vec2 uv=q.xy/max(.001,q.w)*.5+.5;
      vec2 inside=min(uv,1.-uv);
      float weight=courtyardMix${i}*smoothstep(.0,.009,min(inside.x,inside.y));
      return mix(fallback,texture2D(courtyardMap${i},uv).rgb,weight);
    }`).join("");
  function attach(renderer,scene,outer,compact){
    const cam=new T.PerspectiveCamera(),smooth=T.MathUtils.smoothstep;
    cam.name="courtyard-mirror";
    const reset=()=>{for(const s of slots){s.owner=null;s.opacity.value=0;s.last=-Infinity;}};
    renderer.domElement.addEventListener('webglcontextrestored',reset);
    const near=compact?11:15,far=compact?18:24;
    const candidates=[];
    function update(eye,frustum,now,busy){
      for(const s of slots)s.opacity.value=0;
      if(!frustum || eye.y>21)return;
      candidates.length=0;
      for(const bank of list){
        const gap=bank.n.dot(eye)-bank.w;
        if(gap<.055||gap>far||!frustum.intersectsBox(bank.bounds))continue;
        let score=0,distance=Infinity;
        for(const {bounds,area} of bank.parts){
          if(!frustum.intersectsBox(bounds))continue;
          const d=bounds.distanceToPoint(eye);
          distance=Math.min(distance,d);
          score+=Math.min(2.,area/(d*d+1))*gap/(d+.1);
        }
        if(!score||distance>=far)continue;
        bank.fade=smooth(gap,.055,.38)*(1-smooth(distance,near,far))*(1-smooth(eye.y,14,21));
        bank.score=bank.fade*score*(slots.some(s=>s.owner===bank)?1.16:1);
        bank.gap=gap;
        if(bank.score>.008)candidates.push(bank);
      }
      if(!candidates.length)return;
      candidates.sort((a,b)=>b.score-a.score);
      if(candidates.length>2)candidates.length=2;
      let due=null,priority=0;
      for(const bank of candidates){
        let s=slots.find(s=>s.owner===bank);
        if(!s){
          s=slots.find(s=>!candidates.includes(s.owner));
          s.owner=bank;s.last=-Infinity;
        }
        const drift=eye.distanceToSquared(s.eye),age=now-s.last;
        const fresh=Number.isFinite(s.last)&&drift<1.75;
        if(fresh)s.opacity.value=bank.fade;
        // Stagger the two storeys, near panes and front canopy. Keep the
        // previous projective transform paired with its own texture.
        const delay=drift<.001?(compact?540:330):(compact?107:55);
        if(fresh && (age<delay || (busy&&age<delay*1.8)))continue;
        const rank=(fresh?Math.min(5,age/delay):9)*Math.sqrt(bank.score);
        if(rank>priority){due=s;priority=rank;}
      }
      if(!due)return;
      const s=due,{n,tangent,w,bounds,gap,fade}=s.owner;
      if(!s.target){
        s.target=new T.WebGLRenderTarget(compact?480:864,compact?224:400,{stencilBuffer:false});
        s.target.texture.name="courtyard-reflection";
        s.target.texture.colorSpace=T.SRGBColorSpace;
      }
      cam.position.copy(eye).addScaledVector(n,-2*gap);
      cam.rotation.y=Math.atan2(-n.x,-n.z);
      cam.updateMatrixWorld();
      const x=eye.dot(tangent),a=bounds.min.dot(tangent),b=bounds.max.dot(tangent);
      cam.near=gap;cam.far=parkFar;
      cam.projectionMatrix.makePerspective(x-Math.max(a,b)-.15,x-Math.min(a,b)+.15,
        bounds.max.y-eye.y+.12,bounds.min.y-eye.y-.12,gap,cam.far);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const prior=renderer.getRenderTarget(),visible=outer.visible;
      try{
        // Hide this shared material to avoid sampling the active draw target.
        outer.visible=false;
        renderer.setRenderTarget(s.target);renderer.clear();renderer.render(scene,cam);
        s.plane.value.set(n.x,n.y,n.z,w);
        s.clip.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
        s.image.value=s.target.texture;s.opacity.value=fade;s.eye.copy(eye);s.last=now;
      }finally{
        renderer.setRenderTarget(prior);outer.visible=visible;
      }
    }
    return {update,dispose(){
      renderer.domElement.removeEventListener('webglcontextrestored',reset);
      for(const s of slots){s.target?.dispose();s.image.value=null;}
    }};
  }
  return {register,uniforms,shade,attach};
}
