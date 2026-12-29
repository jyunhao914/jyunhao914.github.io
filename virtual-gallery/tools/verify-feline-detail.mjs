// node tools/verify-feline-detail.mjs http://localhost:19633/virtual-gallery/ [webkit]
// Track actual mesh vertices in local millimetres. Lighting, eyes and
// mouth use the same materials and geometry as the live garden.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,300));});
  await page.route(base+"feline",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"feline");
  const result=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {makeCat}=await import(base+"garden-cat.js?v=fauna163");
    const renderer=new T.WebGLRenderer({antialias:true});
    renderer.setSize(760,250);
    const gl=renderer.getContext(),rows=[],v=new T.Vector3(),u=new T.Vector3();
    for(const coat of ["ginger","silver"]){
      const {root,pose}=makeCat(T,{materials:[],textures:[],coat});
      const find=name=>root.getObjectByName(name);
      const fur=find("tabby mask"),nose=find("nose"),follicles=find("mask"),down=find("cheek down");
      const cheek=[fur,nose,follicles,down].map(mesh=>{
        // Closest vertex to the middle of the right pad or nasal wing.
        const p=mesh.geometry.attributes.position;
        u.set(...(mesh===nose?[5,-17,75]:[15,-23,73]));
        let index=0,nearest=Infinity;
        for(let i=0;i<p.count;i++){
          const d=v.fromBufferAttribute(p,i).distanceToSquared(u);
          if(d<nearest){index=i;nearest=d;}
        }
        return {mesh,index,min:Infinity,max:-Infinity};
      });
      // Four vertices of the first closed ring locate a whisker's
      // anatomical root. Compare it to the moving face, not to an
      // analytical profile or a second copy of the same formula.
      const triangle=new T.Triangle(),anchor=new T.Vector3(),point=anchor.clone();
      const skin=fur.geometry.index,vertices=Array.from({length:fur.geometry.attributes.position.count},()=>new T.Vector3());
      const rootErrors=[];
      const stem=7*7+7*5,sideCount=12*stem+4*7*5+15*7;
      if(follicles.geometry.attributes.position.count!==2*sideCount)throw Error("whisker layout changed");
      function checkPads(){
        vertices.forEach((q,i)=>fur.getVertexPosition(i,q));
        let deviation=0;
        for(const start of [0,sideCount])for(let i=0;i<12;i++){
          anchor.setScalar(0);
          for(let j=0;j<4;j++)anchor.add(follicles.getVertexPosition(start+i*stem+49+j,v));
          anchor.multiplyScalar(.25);
          let nearest=Infinity;
          for(let k=0;k<skin.count;k+=3){
            const a=vertices[skin.getX(k)];
            if(a.z<40 || Math.abs(a.y-anchor.y)>5 || Math.abs(a.x-anchor.x)>11)continue;
            triangle.set(a,vertices[skin.getX(k+1)],vertices[skin.getX(k+2)]);
            nearest=Math.min(nearest,triangle.closestPointToPoint(anchor,point).distanceTo(anchor));
          }
          deviation=Math.max(deviation,nearest);
        }
        rootErrors.push(deviation);
      }
      const ears=root.getObjectsByProperty("name","ear");
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,760/250,.01,5);
      scene.add(root,new T.HemisphereLight(0xffffff,0xffdda9,1.5),new T.AmbientLight(0xffffff,.51));
      camera.position.set(.11,.325,.51);camera.lookAt(0,.31,.21);
      let closure=0,fold=0,frames=0;
      for(let i=0;i<=168;i++){
        const t=i/30;
        pose(t,0,0,.56,false,.42,i>=36&&i<44?.84:0,i>=72?1:0);
        for(const p of cheek){
          p.mesh.getVertexPosition(p.index,v);
          p.min=Math.min(p.min,v.z);p.max=Math.max(p.max,v.z);
        }
        if(i===27||i===39||i===121)checkPads();
        if(i>=72){
          closure=Math.max(closure,find("eyelids").morphTargetInfluences[0]);
          fold=Math.max(fold,ears[0].rotation.x-ears[1].rotation.x);
        }
        if(i%16===0){
          renderer.render(scene,camera);frames++;
        }
      }
      pose(0,0,0,0,true);
      checkPads();
      const rest=cheek.every(({mesh})=>mesh.morphTargetInfluences.every(w=>w===0));
      // A lateral view must displace the visible pupil relative to the
      // corneal apex. Compare opposite sightlines through the same eye.
      const eyes=find("eyes"),room=new T.Scene();
      room.add(eyes,new T.HemisphereLight(0xffffff,0xffffff,1.54),new T.AmbientLight(0xffffff,.46));
      const lens=new T.OrthographicCamera(-38,38,12.5,-12.5,.1,240);
      const apex=eyes.getVertexPosition(19*65*2-1,new T.Vector3());
      const line=new Uint8Array(760*4);
      const shifts=[-.31,.31].map(angle=>{
        lens.position.copy(apex).add(new T.Vector3(120*Math.sin(angle),0,120*Math.cos(angle)));
        lens.lookAt(apex);renderer.render(room,lens);
        gl.readPixels(0,116,760,1,gl.RGBA,gl.UNSIGNED_BYTE,line);
        const dark=x=>line[4*x]<50&&line[4*x+1]<50;
        let a=380,b=380;
        if(!dark(a))throw Error("missing pupil");
        while(a>310 && dark(a-1))a--;
        while(b<450 && dark(b+1))b++;
        return (a+b-759)/20;
      });
      // The corneal reflection is visible until the lid reaches it.
      // In head coordinates its brightest pixel should not slide toward
      // the lower lid with the aperture when the viewing ray is fixed.
      lens.position.copy(apex).add(new T.Vector3(0,0,120));lens.lookAt(apex);
      const pixels=new Uint8Array(120*80*4);
      const highlights=[0,.18,.37].map(blink=>{
        eyes.morphTargetInfluences[0]=blink;
        renderer.render(room,lens);
        gl.readPixels(320,125,120,80,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let value=-1,row=-1;
        for(let i=0;i<pixels.length;i+=4){
          const score=pixels[i+2]+pixels[i+1]+pixels[i];
          if(score>value){value=score;row=Math.floor(i/480);}
        }
        if(value<280)throw Error("missing corneal highlight");
        return row/10;
      });
      rows.push({coat,frames,shifts,highlights,rootErrors,excursion:cheek.map(p=>p.max-p.min),fold,closure,rest,gl:gl.getError()});
    }
    renderer.dispose();return rows;
  },base);
  console.log(engine,result);
  assert.deepEqual(errors,[]);
  for(const row of result){
    assert(!row.gl && row.rest && row.frames===11);
    assert(row.closure>.93 && row.fold>.25,"the cheek rub must fold the nearer ear while closing both eyes");
    assert(row.excursion.every(d=>d>.51&&d<3.6),"no detached or static whisker pad");
    assert(Math.max(...row.rootErrors)<.09,"whiskers floating above or buried under the cheek");
    assert(Math.max(...row.highlights)-Math.min(...row.highlights)<.55,"corneal reflection slides with the lid");
    assert(row.shifts[1]-row.shifts[0]>.5,"pupil fixed to cornea");
  }
}finally{await browser.close();}
