// Export local Three.js scenes as editable static Blender references.
// node tools/blender/survey.mjs http://127.0.0.1:19005/virtual-gallery/ /tmp/site
import {chromium} from "playwright";
import {mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const [base,folder,...locations]=process.argv.slice(2);
if(!folder||!["localhost","127.0.0.1"].includes(new URL(base).hostname))throw Error("Use a local gallery and supply an output directory.");
const browser=await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({viewport:{width:1260,height:772},timezoneId:"Asia/Taipei"});
  await page.clock.setFixedTime(new Date("2026-05-22T15:57:00+08:00"));
  await page.addInitScript(async url=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",url));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(!r.getRenderTarget() && ["lobbyStage","stage"].includes(r.domElement.parentElement?.id) && c.isPerspectiveCamera)
        window.survey={T,r,s,c};
    };
  },base);
  for(const project of locations.length?locations:["campus","calligraphy","permanent"]){
    if(!/^[\w-]+$/.test(project))throw Error("Unexpected view name");
    const path=resolve(folder,project);
    mkdirSync(path,{recursive:true});
    // Intercept all export writes locally, even when using a read-only server.
    await page.route("**/__survey__/*",async route=>{
      const name=new URL(route.request().url()).pathname.split("/").pop();
      if(!/^[\w.-]+$/.test(name))throw Error("Unexpected buffer name");
      writeFileSync(resolve(path,name),route.request().postDataBuffer());
      await route.fulfill({status:200,body:"saved"});
    });
    const campus=project==="campus";
    await page.goto(base+(campus?"?entry=grounds&view=air":"?view=room#"+project),{waitUntil:"domcontentloaded"});
    await page.waitForFunction(id=>window.survey?.r.domElement.parentElement?.id===id&&!document.querySelector(".garden-opening"),campus?"lobbyStage":"stage");
    await page.waitForTimeout(2600);
    if(campus){
      await page.waitForFunction(()=>window.survey.s.getObjectByName("central-highlands")!==undefined);
      // Visit the stream once. Its fish and dragonflies are positioned
      // lazily and otherwise have identity matrices at the entrance.
      const focus=page.locator("select.garden-focus");
      const home=await focus.inputValue();
      await focus.selectOption({label:"溪橋茶亭"});
      await page.waitForFunction(()=>window.survey.s.getObjectByName("brook-koi")?.instanceMatrix.array[12]>10);
      await focus.selectOption(home);
      await page.waitForFunction(()=>!window.survey.s.getObjectByName("brook-koi").visible);
    }
    const data=await page.evaluate(async campus=>{
      const {T,s,c}=window.survey;
      const save=(name,data)=>fetch("./__survey__/"+name,{method:"POST",body:data});
      const nodes=[],optics=[],geometries={},materials={},maps={},parts=[];
      let offset=0;
      function pack(a){
        if(!a)return null;
        const f=new Float32Array(a.count*a.itemSize);
        for(let i=0;i<a.count;i++)for(let k=0;k<a.itemSize;k++)f[i*a.itemSize+k]=a.getComponent(i,k);
        parts.push(f);offset+=f.byteLength;
        return [offset-f.byteLength,a.count,a.itemSize];
      }
      s.updateMatrixWorld(true);
      s.traverse(o=>{
        if(o.isSpotLight && ["gallery-optic","aisle-optic"].includes(o.name)){
          const origin=o.getWorldPosition(new T.Vector3());
          const aim=o.target.getWorldPosition(new T.Vector3());
          optics.push({aisle:o.name==="aisle-optic",origin:origin.toArray(),aim:aim.toArray(),color:o.color.toArray(),
            power:o.intensity,halfAngle:o.angle,penumbra:o.penumbra});
        }
        if(!o.visible&&o.geometry?.type==="RingGeometry")return; // Hidden click destination.
        const g=o.geometry,m=Array.isArray(o.material)?o.material[0]:o.material;
        if(!o.isMesh||!g?.attributes.position||!m?.visible||m.opacity<.025)return;
        // Do not export an unplaced shader prototype at the origin.
        // The two sedge banks have explicit root transforms, unlike the
        // camera-local grass patches and the ripples on the water.
        const tufts=g.attributes.tuft,axis=g.attributes.habit;
        if(g.isInstancedBufferGeometry&&!(tufts&&axis))return;
        const group=[];
        for(let p=o;p;p=p.parent)if(p.name)group.unshift(p.name);
        const name=group.join("/");
        if(o.name==="entry-letter-shadow")return; // Cycles casts this from the raised letters.
        if(/park-sky|celestial|panorama|park-cloud|shadow|contact|on-ground|park-star|motes|hit$|waypoint|mount-cast|picture-wire-penumbra|park-haze|outline|reflection-back/i.test(name))return;
        if(m.transparent && !m.depthWrite && m.blending===T.AdditiveBlending)return;
        if(!geometries[g.id]){
          const {position,normal,color,uv}=g.attributes;
          geometries[g.id]={pos:pack(position),normal:pack(normal),color:pack(color),uv:pack(uv),indices:pack(g.index)};
        }
        if(!materials[m.id]){
          function snapshot(t){
            const img=t?.image;
            if(!img?.width||!img?.height||t.isVideoTexture)return;
            if(!maps[t.id]){
              try{
                const a=document.createElement("canvas"),scale=Math.min(1,1024/Math.max(img.width,img.height));
                a.width=Math.max(1,Math.round(img.width*scale));a.height=Math.max(1,Math.round(img.height*scale));
                a.getContext("2d").drawImage(img,0,0,a.width,a.height);
                maps[t.id]=a;
              }catch{}
            }
            if(maps[t.id])return t.id+".png";
          }
          const t=m.map,file=snapshot(t);
          materials[m.id]={name:m.name||name.split("/").pop(),color:m.color?.toArray()??[.32,.31,.27],rough:m.roughness,metal:m.metalness,
            alpha:m.opacity,cutout:m.alphaTest,emission:m.emissive?.toArray().map(v=>v*m.emissiveIntensity),file,repeat:t?.repeat.toArray(),vertex:m.vertexColors};
          if(m.userData.courseTurn)Object.assign(materials[m.id],{
            courseTurn:m.userData.courseTurn,relief:snapshot(m.normalMap),polish:snapshot(m.roughnessMap)
          });
        }
        const instances=[];
        if(tufts&&axis){
          materials[m.id].color=[.092,.119,.038];
          for(let i=0;i<tufts.count;i++){
            const size=tufts.getW(i);
            const matrix=new T.Matrix4().makeRotationY(-Math.atan2(axis.getY(i),axis.getX(i)));
            matrix.scale(new T.Vector3(size,size,size)).setPosition(tufts.getX(i),tufts.getY(i),tufts.getZ(i));
            instances.push(matrix.premultiply(o.matrixWorld).elements);
          }
        }else if(o.isInstancedMesh)for(let i=0;i<o.count;i++){
          const matrix=new T.Matrix4();o.getMatrixAt(i,matrix);instances.push(matrix.premultiply(o.matrixWorld).elements);
        }
        else instances.push(o.matrixWorld.toArray());
        if(instances.length){
          const node={name,mesh:g.id,mat:m.id,instances,bake:o.userData.pavilionBatch||""};
          // Per-head colour and dimming survive instancing in Cycles.
          if(o.instanceColor && /^gallery-light-(lens|reflector)$/.test(o.name)){
            const rgb=new T.Color();
            node.radiance=instances.map((_,i)=>{o.getColorAt(i,rgb);return rgb.toArray();});
          }
          nodes.push(node);
        }
      });
      const raw=new Blob(parts);
      for(let i=0;i<raw.size;i+=4194304)await save("chunk"+i,raw.slice(i,i+4194304));
      for(const [id,canvas] of Object.entries(maps))await save(id+".png",await new Promise(done=>canvas.toBlob(done)));
      return {nodes,optics,geometries,materials,bytes:raw.size,camera:c.matrixWorld.toArray(),fov:c.fov};
    },campus);
    writeFileSync(resolve(path,"scene.json"),JSON.stringify(data));
    await page.unroute("**/__survey__/*");
    console.log(project,data.nodes.length,"meshes",data.bytes,"bytes",data.nodes.filter(n=>n.bake).length,"receivers");
  }
}finally{await browser.close();}
