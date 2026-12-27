// Inspect the actual park draw, including the lower density phone mesh.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1200,height:780}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|gl_invalid|framebuffer incomplete|遠山載入失敗/i.test(m.text()))
      errors.push(m.text().slice(0,320));
  });
  await page.clock.setFixedTime(new Date("2026-05-22T10:19:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Mesh.prototype.onAfterRender;
    T.Mesh.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(this.name==="central-highlands"&&!r.getRenderTarget()&&c.isPerspectiveCamera&&
        r.domElement.parentElement?.id==="lobbyStage")
        window.highlands={r,s,c,T,hill:this,frame:(window.highlands?.frame||0)+1};
    };
  },base);
  const survey=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith("/materials/highlands.bin"));
  await page.goto(base+"?v=atrium162&entry=grounds&view=ridge",{waitUntil:"domcontentloaded"});
  const response=await survey;
  assert(response.ok(),"Terrain request failed");
  const bytes=await response.body();
  assert.equal(bytes.length,768*97*6);
  await page.waitForFunction(()=>window.highlands?.frame>2&&!document.querySelector(".garden-opening"));
  assert.equal(await page.inputValue(".garden-focus"),"史前山林");
  assert.deepEqual(errors,[]);
  const result=await page.evaluate(({phone,packed})=>{
    const {r,s,c,T,hill}=window.highlands;
    const sky=s.getObjectByName("park-sky-and-canopy");
    const stride=phone?2:1,cols=768/stride,rows=96/stride+1,count=cols*rows;
    const {attributes:a,index}=hill.geometry;
    const {position:p,normal,uv,color,ridgeEast,ridgeWest}=a;
    const source=new DataView(Uint8Array.from(atob(packed),ch=>ch.charCodeAt(0)).buffer);
    function check(ok,why,k){if(!ok)throw Error(why+" @ "+k);}
    check([p,normal,uv,color,ridgeEast,ridgeWest].every(v=>v.count===count),"Mesh dimensions",count);
    check(index.count===6*cols*(rows-1)&&index.array.BYTES_PER_ELEMENT===(phone?2:4),"Index format",index.count);
    check(ridgeEast.normalized&&ridgeWest.normalized&&ridgeEast.itemSize===4&&ridgeWest.itemSize===4,"Horizon channels",0);
    // gardenSightlines sorts triangles into spatial bins after loading.
    // Match by oriented vertices, independent of storage order. Cyclic
    // rotations keep their winding. Base-count triples fit in 49 bits.
    const triangles=new Set();
    function key(a,b,c){
      if(b<a&&b<c)return (b*count+c)*count+a;
      if(c<a&&c<b)return (c*count+a)*count+b;
      return (a*count+b)*count+c;
    }
    for(let n=0;n<index.count;n+=3){
      const a=index.getX(n),b=index.getX(n+1),c=index.getX(n+2);
      check(a<count&&b<count&&c<count&&a!==b&&a!==c&&b!==c,"Invalid triangle",n/3);
      const face=key(a,b,c);
      check(!triangles.has(face),"Duplicate triangle",n/3);
      triangles.add(face);
    }
    const centre=sky.getWorldPosition(new T.Vector3()),point=new T.Vector3();
    const radius=sky.geometry.parameters.radius;
    const eye=c.getWorldPosition(new T.Vector3());
    check(centre.distanceTo(eye)<.01&&sky.material.side===T.BackSide,"Sky orientation",radius);
    const levels=Array.from({length:8},()=>new Set());
    const layers=[Infinity,Infinity,Infinity];
    let nearestPeak=Infinity,peak=-Infinity,minNormalY=1,maxDistance=0,shaded=0,lit=0;
    for(let i=0;i<cols;i++){
      const bearing=i*2*Math.PI/cols;
      let high=-Infinity;
      const lowBand=[Infinity,Infinity,Infinity],highBand=[-Infinity,-Infinity,-Infinity];
      for(let j=0;j<rows;j++){
        const k=j*cols+i,offset=6*stride*(j*768+i);
        const distance=316*(2480/316)**(j/(rows-1));
        const y=p.getY(k);
        check(Math.abs(p.getX(k)-distance*Math.cos(bearing))<.001&&
          Math.abs(p.getZ(k)+18.55-distance*Math.sin(bearing))<.001&&
          32*y===source.getInt16(offset,true),"Survey direction or height",k);
        const band=Math.min(2,Math.floor(3*j/(rows-1)));
        lowBand[band]=Math.min(lowBand[band],y);
        highBand[band]=Math.max(highBand[band],y);
        high=Math.max(high,y);
        maxDistance=Math.max(maxDistance,point.fromBufferAttribute(p,k).applyMatrix4(hill.matrixWorld).distanceTo(eye));
        minNormalY=Math.min(minNormalY,normal.getY(k));
        check(Math.abs(point.fromBufferAttribute(normal,k).length()-1)<1e-5,"Normal length",k);
        if(j<rows-1){
          // Both triangles wind upwards, including the closing meridian.
          const next=j*cols+(i+1)%cols;
          check(triangles.delete(key(k,next,k+cols))&&triangles.delete(key(k+cols,next,next+cols)),
            "Missing triangle, inverted winding or open seam",k);
        }
        // Compare all eight decoded directions to the bytes actually
        // served, then test visibility for a sun 0.2 radians above level.
        for(let d=0;d<8;d++){
          const code=(source.getUint8(offset+2+(d>>1))>>(4*(d%2)))&15;
          const h=(d<4?ridgeEast:ridgeWest).array[4*k+d%4];
          check(h===17*code,"Solar horizon channel "+d,k);
          levels[d].add(h);
          const elevation=1.2*(h/255)**2;
          if(elevation>.232)shaded++;
          if(elevation<.135)lit++;
        }
      }
      for(let b=0;b<3;b++)layers[b]=Math.min(layers[b],highBand[b]-lowBand[b]);
      nearestPeak=Math.min(nearestPeak,high);
      peak=Math.max(peak,high);
    }
    check(!triangles.size,"Unexpected triangles",triangles.size);
    return {cols,rows,vertices:count,triangles:index.count/3,minNormalY,lowestPeak:nearestPeak,peak,
      minRelief:layers,levels:levels.map(l=>l.size),lit,shaded,maxDistance,radius,far:c.far,gl:r.getContext().getError()};
  },{phone,packed:bytes.toString("base64")});
  assert(result.minNormalY>0,"Inverted slope");
  assert(result.lowestPeak>70&&result.peak>250,"Missing skyline");
  assert(result.minRelief.every((h,i)=>h>[10,20,50][i]),"Flat radial band");
  assert(result.levels.every(n=>n>=8)&&result.lit>result.vertices&&result.shaded>result.vertices,"Missing horizon variation");
  assert(result.radius>result.maxDistance+100&&result.far>result.radius+100,"Sky or terrain clipped");
  assert.equal(result.gl,0);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,JSON.stringify(result));
}finally{await browser.close();}
