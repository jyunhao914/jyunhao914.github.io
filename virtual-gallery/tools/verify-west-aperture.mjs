// Exercise the actual fragment code on both graphics backends. Positions
// below are hand measured from the section, independent of its constants.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1100,height:720}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,500));});
  const url=new URL("aperture-test",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:"<!DOCTYPE html><body></body>"}));
  await page.goto(url);
  const values=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {studyAperture,courtVisibility}=await import("./west-aperture.js?v=court154");
    if(!courtVisibility(T.ShaderChunk.lights_fragment_begin).includes("(wellVisibility = "))
      throw new Error("Missing directional visibility");
    const r=new T.WebGLRenderer(),s=new T.Scene(),c=new T.OrthographicCamera(-1,1,1,-1,0,2);
    const rt=new T.WebGLRenderTarget(8,8);
    const pos=new T.Vector3(),sun=new T.Vector3();
    const m=new T.ShaderMaterial({
      uniforms:{samplePoint:{value:pos},sunDir:{value:sun}},
      vertexShader:"void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader:`
        uniform vec3 samplePoint,sunDir;
        void main(){
          vec3 roomPoint=samplePoint,worldNormal=sunDir,sunRGB=vec3(1.);
          float sunLevel=1.;
          ${studyAperture({w:3.1,l:10.5,bayPitch:3,openingWidth:2.30},true)}
          gl_FragColor=vec4(.18*daylightTerm,1.);
        }`
    });
    const panel=new T.Mesh(new T.PlaneGeometry(2,2),m);
    panel.frustumCulled=false;s.add(panel);r.setRenderTarget(rt);
    function ray(y,z,rise=1.55,along=0,travel=1){
      pos.set(-3.306+travel,y-travel*rise,z-travel*along);
      sun.set(-1,rise,along).normalize();r.render(s,c);
      const data=new Uint8Array(4);r.readRenderTargetPixels(rt,4,4,1,1,data);
      return data[0];
    }
    const readings={
      clear:ray(2,.38),throughWellWall:ray(2,.38,.70),post:ray(2,-.345),
      vent:ray(2.548,-.72),fixedPane:ray(2.548,.45),sill:ray(1.45,.38,1.55,0,.8),
      head:ray(2.89,.38),endWall:ray(2,9.38,1.55,.58),endBay:ray(2,9.38,1.55,-.58),
      beyond:ray(2,12.38,1.55,-1.4),grazing:ray(2,.38,3.605/3.214),
      wrongSide:ray(2,.38,-.72)
    };
    rt.dispose();panel.geometry.dispose();m.dispose();r.dispose();
    return readings;
  });
  assert.deepEqual(errors,[]);
  for(const k of ["clear","fixedPane","endBay"])assert(values[k]>175,k);
  for(const k of ["throughWellWall","post","vent","sill","head","endWall","beyond","wrongSide"])
    assert.equal(values[k],0,k);
  assert(values.grazing>66&&values.grazing<135,"solar penumbra");
  console.log(engine,values);
}finally{await browser.close();}
