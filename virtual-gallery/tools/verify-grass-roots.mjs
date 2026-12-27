// node tools/verify-grass-roots.mjs http://127.0.0.1:20283/virtual-gallery/ [webkit]
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,600));});
  await page.route(base+"grass-root-test",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"grass-root-test");
  const stats=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {lawnGeometry,stream}=await import(base+"perimeter-garden.js");
    const {rootSurface,lawnSurface}=await import(base+"living-lawn.js");
    const turf=lawnGeometry(T),soil=lawnSurface(turf),textures=[],points=[];
    const centre=soil(8.17,10.77);
    let oldError=0;
    function sample(x,z){
      // Both interpolators must see the same coordinates after GPU upload.
      x=Math.fround(x);z=Math.fround(z);
      const y=soil(x,z);
      if(!Number.isFinite(y))throw Error("Invalid reference height at "+[x,z]);
      points.push(x,y,z);
      return y;
    }
    // One grass fan straddling a diagonal on the sloping stone garden bank.
    for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
      const y=sample(8.17+i*.01,10.77+j*.01);
      oldError=Math.max(oldError,Math.abs(y-centre)*1000);
    }
    for(let x=9.75;x<=26.25;x+=.125){
      const [z,r]=stream(x);
      sample(x,z);
      for(const side of [-1,1])for(const delta of [-.65,-.39,-.16,-.031,0,.031,.17,.38,.63])
        sample(x,z+side*(r+delta));
    }
    // Trace both sides of every 1 m to 25 cm transition and the seam itself.
    for(const d of [-.063,-.0001,0,.0001,.063]){
      for(const x of [9,27])for(let z=-62;z<27;z+=.375)sample(x+d,z);
      for(const z of [-33,-21])for(let x=-54;x<81;x+=.375)sample(x,z+d);
    }
    const n=points.length/3,w=128,h=Math.ceil(n/w);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
    const shader={uniforms:{},vertexShader:`
      varying vec4 sampleResult;
      void main(){
        float y=soilHeight(position.xz,-100.);
        float mm=abs(y-position.y)*1000.;
        bool valid=!isnan(mm)&&!isinf(mm);
        // Red holds millimetres, blue magnifies tiny errors. Check the
        // tolerance before RGBA8 conversion so rounding cannot hide a miss.
        sampleResult=vec4(mm,valid?1.:0.,64.*mm,mm<.15?1.:0.);
        vec2 pixel=vec2(gl_VertexID%${w},gl_VertexID/${w});
        gl_Position=vec4((pixel+.5)*2./vec2(${w}.,${h}.)-1.,0.,1.);
        gl_PointSize=1.;
      }`,
      fragmentShader:"varying vec4 sampleResult;void main(){gl_FragColor=sampleResult;}",
      depthTest:false,depthWrite:false};
    rootSurface(T,turf,textures)(shader);
    const material=new T.ShaderMaterial(shader),dots=new T.Points(geometry,material);
    dots.frustumCulled=false;
    const scene=new T.Scene();scene.add(dots);
    const renderer=new T.WebGLRenderer(),target=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
    const pixels=new Uint8Array(w*h*4);
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(target);
    renderer.render(scene,new T.Camera());
    renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
    const gl=renderer.getContext().getError();
    renderer.setRenderTarget(null);
    for(const resource of [target,geometry,material,turf,...textures,renderer])resource.dispose();
    let finite=0,within=0,maxMM=0,worst;
    for(let i=0;i<n;i++){
      const [r,g,b,a]=pixels.subarray(i*4,i*4+4);
      if(g===255)finite++;
      if(a===255)within++;
      const mm=b<255?b/(64*255):r/255;
      if(mm>maxMM){maxMM=mm;worst=points.slice(3*i,3*i+3);}
    }
    return {n,finite,within,oldError,maxMM,worst,gl};
  },base);
  console.log(engine,stats);
  assert.deepEqual(errors,[]);
  assert.equal(stats.gl,0);
  assert(stats.oldError>35,"expected the old centre height to miss the slope by several centimetres");
  assert.equal(stats.finite,stats.n,"missing or invalid root height");
  assert.equal(stats.within,stats.n,"root error reached 0.15 mm");
  console.log("PASS",engine,"grass roots match terrain triangles");
}finally{await browser.close();}
