// With Playwright installed, run against a local HTTP server or the deployed site:
// node tools/verify-mounts.mjs http://localhost:8000/virtual-gallery/ chromium
// node tools/verify-mounts.mjs http://localhost:8000/virtual-gallery/ webkit
import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
const [base,engine='chromium']=process.argv.slice(2);
const phone=engine==='webkit';
const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:'chrome'});
try {
  const page=await browser.newPage(phone?devices['iPhone 13']:{});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  const url=new URL('mount-test',base).href;
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Mount test</title>'}));
  await page.goto(url);
  const results=await page.evaluate(async ()=>{
    const T=await import('./vendor/three.module.js');
    const {mountRenderer,disposeMount}=await import('./mount-render.js?v=stride152');
    const {mountChoices}=await import('./mount-fields.js');
    const shows=await (await fetch('./exhibitions.json',{cache:'no-store'})).json();
    const works=shows.flatMap(s=>s.works);
    const examples=[];
    function add(name,mount,props={}) {
      examples.push({title:name,width:1.75,height:1.18,depth:.04,mat:.065,frameWidth:.034,mount,...props});
    }
    for(const profile of mountChoices.profile)for(const frame of ['木框','金屬框']){
      add(frame+profile,'畫框',{frame,profile,matTop:.09,matLeft:.03,matRight:.16,linerWidth:.009,
        glazing:'低反射玻璃',floatLift:0,depth:.01});
    }
    for(const scrollStyle of mountChoices.scrollStyle)add(scrollStyle,'掛軸',{scrollStyle,width:.49,height:2.2});
    for(const handscrollStyle of mountChoices.handscrollStyle)add(handscrollStyle,'手卷',{handscrollStyle,width:9,height:.78});
    for(const albumStyle of mountChoices.albumStyle)add(albumStyle,'冊頁',{albumStyle,depth:.01});
    for(const frame of ['無框','木框','金屬框'])for(const profile of ['平框','立體盒框']){
      add(frame+profile+'鏡片','鏡片',{frame,profile,floatLift:0,matLeft:.15,matTop:.02,width:.8,height:1.7});
    }
    for(const mount of ['無框板裱','壓克力面裱'])for(const boardMaterial of mountChoices.boardMaterial){
      add(mount+boardMaterial,mount,{boardMaterial,wallStandoff:.01,boardThickness:.001,acrylicThickness:.001});
    }
    add('無邊掛軸','掛軸',{mat:0,topBorder:0,bottomBorder:0});
    add('無邊冊頁','冊頁',{mat:0});
    add('無邊手卷','手卷',{mat:0,headLength:0,tailLength:0});
    add('舊版掛軸','框內掛軸',{frame:'木框'});
    add('無框白邊','畫框',{frame:'無框',mat:.02});
    add('懸浮薄框','畫框',{profile:'立體盒框',floatLift:.0001,depth:.01});
    add('貼牆薄板','無框板裱',{wallStandoff:0,boardThickness:.001});
    // No ID, title or dimension is tied to the public catalogue. Exercise
    // automatic mounting, then remount the same new work after resizing.
    const {resolveMount}=await import('./admin/auto-mount.js?v=stairs115');
    const future=[
      ['書法',.43,1.75],['水墨',12.73,.51],['書法',2.424,.96],['攝影',.28,.21],
      ['油畫',1.6,1.6],['設計',.53,.88],['影片',1.92,1.08],['其他',.095,.122]
    ];
    for(const [category,width,height] of future){
      const work={id:crypto.randomUUID(),title:'新作品 '+category,width,height,category,autoMount:true};
      examples.push(resolveMount(work),resolveMount({...work,width:width*1.1,height:height*1.1}),
        {...work,width:width*.8,height:height*.8,autoMount:false,mount:'畫框',frame:'金屬框',
          matLeft:0,matRight:.05,matTop:.13,matBottom:.001,depth:.01,profile:'立體盒框',floatLift:0});
    }
    const views=[
      [.25,0,0],[.7,32,0],[1.3,-35,24],[2.8,0,-36],[3.7,55,0],[4.1,-55,0],
      [5,0,0],[5,16,0],[5,-26,0],[6,0,48],[6,0,-48],[8,60,-12],[8,-60,12],
      [10,0,0],[12,73,0],[12,-73,0],[15,0,0],[15,37,-16],[16,-37,15],
      [20,84,0],[20,-84,0],[25,0,0],[32,-21,0],[45,0,0],[67,19,0],
    ];
    const renderer=new T.WebGLRenderer();
    const longRoom=new T.WebGLRenderer({logarithmicDepthBuffer:true});
    const factory=mountRenderer(renderer,()=>{});
    // Simulate regression to a closed backing just 0.08 mm behind the print.
    // Guard must remove the offending front only, preserving all physical edges.
    const addChild=T.Group.prototype.add;
    try{
      T.Group.prototype.add=function(part,...rest){
        if(this.name==='mount' && part.name==='artwork-support'){
          const {width,height,depth}=part.geometry.parameters;
          part.geometry.dispose();
          part.geometry=new T.BoxGeometry(width,height,depth-.00016);
        }
        return addChild.call(this,part,...rest);
      };
      const injected=factory.build({id:crypto.randomUUID(),width:1.237,height:.491,mount:'畫框'});
      if(injected.userData.clearedFaces!==2 || injected.getObjectByName('artwork-support').geometry.index.count!==30)
        throw Error('Closed support was not automatically reopened');
      disposeMount(injected);
    }finally{T.Group.prototype.add=addChild;}
    // Deterministic variations make dimension, material and border
    // regressions reproducible without writing anything to the catalogue.
    function checkGeometry(mount){
      mount.traverse(o=>{
        if(o.isMesh)for(const attr of Object.values(o.geometry.attributes))
          if(!attr.array.every(Number.isFinite))throw Error('Invalid mount geometry');
      });
      if(mount.userData.clearedFaces)throw Error('Unexpected repair '+JSON.stringify(mount.userData.spec));
      disposeMount(mount);
    }
    let seed=628;
    function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
    const choose=a=>a[Math.floor(random()*a.length)],val=(max)=>random()<.25?0:+(random()*max).toFixed(4);
    const combinations=1400;
    for(let i=0;i<combinations;i++){
      const work={id:crypto.randomUUID(),width:.05+val(9),height:.05+val(2.8),
         mount:['畫框','掛軸','手卷','冊頁','鏡片','壓克力面裱','無框板裱'][i%7],
         depth:.01+val(.12),mat:val(.28),frame:choose(['木框','金屬框','無框']),frameWidth:val(.09),
         rodDiameter:.01+val(.19),topBorder:val(.5),bottomBorder:val(.4),matTop:val(.35),matBottom:val(.35),
         matLeft:val(.35),matRight:val(.35),linerWidth:val(.015),matBevel:val(.008),
         wallStandoff:val(.12),boardThickness:.001+val(.039),floatLift:val(.05),headLength:val(.25),tailLength:val(.25)};
      for(const k of Object.keys(mountChoices))work[k]=choose(mountChoices[k]);
      checkGeometry(factory.build(work));
    }
    const legacy=factory.build({width:0,height:-1,matScale:0,railScale:0,depth:0,mount:'畫框'});
    checkGeometry(legacy);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.06,256);
    const ink=new T.MeshBasicMaterial({color:0xffffff});
    const black=[T.FrontSide,T.BackSide,T.DoubleSide].map(side=>new T.MeshBasicMaterial({color:0,side}));
    // Leave the real bevels, folds and rails in place. The reference changes
    // only depth precision, so physical occlusion is identical in both passes.
    const size=192,columns=5,rows=Math.ceil(views.length/columns);
    const target=new T.WebGLRenderTarget(columns*size,rows*size);
    const pixels=()=>new Uint8Array(target.width*target.height*4);
    const ref=pixels(),test=pixels();
    const wall=new T.Mesh(new T.PlaneGeometry(200,200),black[0]);
    scene.add(wall);
    const farTarget=target.clone();
    const at=new T.Vector3(),eye=new T.Vector3();
    function render(renderer,target,a,precise,out) {
      renderer.setRenderTarget(target);renderer.clear();renderer.autoClear=false;
      for(const [i,[d,yaw,pitch]] of views.entries()){
        const u=yaw*Math.PI/180,v=pitch*Math.PI/180;
        eye.set(Math.sin(u)*Math.cos(v),Math.sin(v),Math.cos(u)*Math.cos(v));
        camera.position.copy(at).addScaledVector(eye,d);camera.lookAt(at);
        camera.near=precise ? Math.max(.04,d*.49) : .06;
        camera.zoom=Math.max(1,d/Math.max(a.width,a.height));camera.updateProjectionMatrix();
        renderer.setViewport(i%columns*size,Math.floor(i/columns)*size,size,size);
        renderer.render(scene,camera);
      }
      renderer.readRenderTargetPixels(target,0,0,target.width,target.height,out);
      renderer.setRenderTarget(null);
    }
    // An extremely oblique sightline can be physically blocked by the
    // raised frame of a miniature. Verify this independently of GPU depth.
    function frameBlocks(view,s,mount){
      const [d,yaw,pitch]=view;
      if(Math.abs(yaw)<70 || !s.frameWidth)return false;
      const u=yaw*Math.PI/180,v=pitch*Math.PI/180;
      const eye=new T.Vector3(Math.sin(u)*Math.cos(v),Math.sin(v),Math.cos(u)*Math.cos(v)).multiplyScalar(d).add(at);
      const ray=new T.Raycaster(),cam=camera.clone();
      cam.position.copy(eye);cam.lookAt(at);cam.updateMatrixWorld();
      cam.zoom=Math.max(1,d/Math.max(s.w,s.h));cam.updateProjectionMatrix();
      const paper=new T.Plane(new T.Vector3(0,0,1),-s.faceZ);
      let samples=0;
      // Check every pixel centre across the print, even if the last sliver
      // beyond the frame is too narrow to cover one pixel.
      for(let i=0;i<size;i++){
        ray.setFromCamera({x:2*(i+.5)/size-1,y:0},cam);
        const point=ray.ray.intersectPlane(paper,new T.Vector3());
        if(!point || Math.abs(point.x)>s.w/2)continue;
        samples++;
        const hit=ray.intersectObjects(mount.children,true).find(h=>h.object.visible);
        if(!hit || hit.point.z<=s.faceZ || !['frame-rail','box-liner'].includes(hit.object.name))return false;
      }
      return samples>0;
    }
    const failures=[],checks=[];
    for(const a of [...works,...examples]) {
      const mount=factory.build(a),s=mount.userData.spec;
      if(mount.userData.clearedFaces!==0)throw Error(a.title+' unexpectedly needed geometry repair '+mount.userData.clearedFaces);
      factory.align(mount,{...a,y:a.y??1.6},4,new T.Vector3(0,1.5,2));
      const rig=mount.getObjectByName("scroll-suspension");
      if(rig?.visible){
        const cord=rig.getObjectByName("braided-cord"),pin=rig.getObjectByName("scroll-pin").position;
        const points=cord.geometry.attributes.position;
        let nearest=Infinity;
        const loops=cord.userData.eyes.map(()=>false);
        for(let i=0;i<points.count;i++){
          const v=new T.Vector3().fromBufferAttribute(points,i);
          if(!Number.isFinite(v.lengthSq()) || v.y<s.head)throw Error(a.title+" loose thread");
          nearest=Math.min(nearest,Math.hypot(v.x-pin.x,v.y-pin.y));
          cord.userData.eyes.forEach((eye,j)=>{
            const r=Math.hypot(v.x-eye.x,v.y-eye.y);
            if(Math.abs(v.z-eye.z)<.001 && r<.0054)loops[j]=true;
          });
        }
        if(nearest<.0058||nearest>.0063||loops.length!==2||!loops.every(Boolean))
          throw Error(a.title+" unseated cord "+nearest+" "+loops);
      }
      for(const name of ['mount-contact','mount-cast','box-paper-shadow']){
        const shadow=mount.getObjectByName(name);
        if(shadow?.visible && shadow.position.z>=s.faceZ)throw Error(a.title+' shadow on print');
      }
      const face=new T.Mesh(new T.PlaneGeometry(s.w,s.h),ink);
      face.position.z=s.faceZ;
      // Draw the picture first. A hidden backing must not win even on equal depth.
      face.renderOrder=-1;
      scene.add(face,mount);at.copy(face.position);
      const old=new Map();
      mount.traverse(o=>{
        if(!o.isMesh)return;
        if(o.material.transparent){o.visible=false;return;}
        old.set(o,o.material);o.material=black[o.material.side];
      });
      // Check the isolated mount with ordinary depth. The gallery pass also includes
      // the actual wall plane, even for flush 1 mm panels.
      wall.position.z=-.07-(a.z||0);wall.visible=false;
      render(renderer,target,a,true,ref);
      for(const mode of ["mount","gallery"]){
        wall.visible=mode==="gallery";
        if(wall.visible)render(longRoom,farTarget,a,false,test);
        else render(renderer,target,a,false,test);
        const losses=new Array(views.length).fill(0),seen=new Array(views.length).fill(0);
        for(let n=0;n<ref.length;n+=4)if(ref[n]){
          const x=n/4%target.width,y=Math.floor(n/4/target.width),i=Math.floor(x/size)+columns*Math.floor(y/size);
          seen[i]++;
          // The exact coverage of a shared bevel edge can vary by one
          // raster sample. Count every missing interior pixel, even one.
          const row=4*target.width;
          if(!test[n] && ref[n-4] && ref[n+4] && ref[n-row] && ref[n+row])losses[i]++;
        }
        for(const [i,count] of losses.entries())if(count || (!seen[i] && !frameBlocks(views[i],s,mount)))failures.push({work:a.title,mode,view:views[i],lost:count,visible:seen[i]});
        checks.push({work:a.title,mode,loss:losses.reduce((x,y)=>x+y)});
      }
      for(const [o,m] of old)o.material=m;
      disposeMount(mount);face.removeFromParent();face.geometry.dispose();
    }
    target.dispose();farTarget.dispose();factory.dispose();renderer.dispose();longRoom.dispose();

    // Materials must cover the entire sheet exactly once, including
    // incomplete tile sets, edge crops and an edit to display size.
    const {readingSurface,rollSurface}=await import('./art-surface.js?v=studio112');
    function checkSurface(face){
      face.updateMatrixWorld(true);
      const hits=new T.Raycaster();
      for(let i=0;i<92;i++)for(let j=0;j<17;j++){
        const point=face.localToWorld(new T.Vector3((i+.37)/92-.5,(j+.21)/17-.5,1));
        hits.set(point,new T.Vector3(0,0,-1));
        const visible=hits.intersectObject(face,true).filter(h=>h.object.visible && h.object.material.visible);
        if(visible.length!==1 || Math.abs(visible[0].distance-1)>1e-7)throw Error('Gap or overlap at '+i+','+j);
      }
    }
    const face=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial());
    const roll=rollSurface(face,16);
    for(let i=0;i<16;i++)if(i!==5)roll.fill(new T.Texture(),i);
    checkSurface(face);
    roll.fill(new T.Texture(),5);
    face.scale.set(1.1,.8,1);
    checkSurface(face);
    const page=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial());
    for(const rect of [{x:45,y:37,w:215,h:217},{x:0,y:50,w:50,h:250},{x:0,y:0,w:400,h:300}]){
      const detail=readingSurface(page,new T.Texture(),rect,{width:400,height:300});
      checkSurface(page);detail.show(false);checkSurface(page);detail.dispose();checkSurface(page);
    }
    return {combinations,rooms:[...new Set(works.map(a=>a.room))],works:works.length,examples:examples.length,views:views.length,checks,failures};
  });
  console.log(engine,results.combinations,"geometry combinations + injected regression OK");
  console.log(engine,results.rooms,results.works,'works +',results.examples,'samples x',results.views,'views');
  console.log(results.checks.length*results.views,"comparisons, missing interior pixels",results.checks.reduce((total,r)=>total+r.loss,0));
  if(results.failures.length)console.log('Differences',results.failures.length,results.failures.slice(0,8));
  assert.deepEqual(errors,[]);
  assert.equal(results.failures.length,0);
} finally {await browser.close();}
