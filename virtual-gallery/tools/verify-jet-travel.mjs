// Exercise the actual flight shaders. Read each landing just before the
// drop recycles, then the splash and ring immediately after the handoff.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const url=new URL("test-jet-travel",base).href;
  await page.route(url,r=>r.fulfill({body:"<!doctype html>",contentType:"text/html"}));
  await page.goto(url);
  const report=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {runningWater,sprays}=await import("./water-features.js");
    const root=new T.Group();
    runningWater(T,root,{daylight:{uniforms:{}},materials:[]});
    const drops=root.getObjectByName("garden-spray"),rings=root.getObjectByName("garden-impact-rings");
    const gl=document.createElement("canvas").getContext("webgl2");
    gl.enable(gl.RASTERIZER_DISCARD);
    const output=gl.createBuffer();
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,16,gl.STREAM_READ);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
    function sample(obj){
      const prog=gl.createProgram();
      function attach(type,text){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,"#version 300 es\nprecision highp float;\n"+text);
        gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(prog,shader);
      }
      const header=`#define attribute in
#define varying out
in vec3 position;
uniform vec3 cameraPosition;
uniform mat4 projectionMatrix,modelMatrix,viewMatrix,modelViewMatrix;
`;
      attach(gl.VERTEX_SHADER,header+obj.material.vertexShader);
      attach(gl.FRAGMENT_SHADER,"out vec4 frag; void main(){frag=vec4(0.);}");
      gl.transformFeedbackVaryings(prog,["gl_Position"],gl.SEPARATE_ATTRIBS);
      gl.linkProgram(prog);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const uniform=name=>gl.getUniformLocation(prog,name);
      for(const name of ["projectionMatrix","modelMatrix","viewMatrix","modelViewMatrix"])
        gl.uniformMatrix4fv(uniform(name),false,new T.Matrix4().elements);
      // The ring uses instance coordinates. Read its centre, not a corner.
      const attributes=Object.entries(obj.geometry.attributes).map(([name,attr])=>
        [gl.getAttribLocation(prog,name),name==="position"&&obj===rings?null:attr]);
      return (i,time)=>{
        gl.useProgram(prog);
        gl.uniform4f(uniform("parkWind"),.8,-.6,.95,time);
        for(const [slot,attr] of attributes){
          if(slot<0)continue;
          if(!attr){gl.vertexAttrib3f(slot,0,0,0);continue;}
          const n=attr.itemSize;
          gl["vertexAttrib"+n+"fv"](slot,attr.array.subarray(i*n,(i+1)*n));
        }
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS,0,1);
        gl.endTransformFeedback();
        const point=new Float32Array(4);
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,point);
        return new T.Vector3().fromArray(point);
      };
    }
    const drop=sample(drops),ring=sample(rings);
    const {position,size,speed,parentFlight}=drops.geometry.attributes;
    const {impact,arc}=rings.geometry.attributes;
    // The sparse impact-ring and secondary-spray sets are independent.
    const parents=new Map();
    for(let i=0;i<position.count;i++)
      if(position.getX(i)<0&&parentFlight.getY(i)===0)parents.set([size.getX(i),speed.getW(i)].join("/"),i);
    let checked=0,maxGap=0,drift=0;
    for(const [target,params,points] of [[ring,arc,impact],[drop,parentFlight,position]]){
      const counts=sprays.map(()=>0);
      for(let j=0;j<params.count;j++){
        if(points.getX(j)>0||!params.getY(j))continue;
        const phase=params.getX(j),flight=params.getY(j),parent=parents.get([phase,flight].join("/"));
        if(parent===undefined)throw Error("missing parent "+[phase,flight,j]);
        const jet=sprays.findIndex(([,z])=>Math.abs(position.getZ(parent)-z)<.1);
        if(counts[jet]++>=4)continue;
        const end=(12-phase)*flight,epsilon=.00002;
        const p=drop(parent,end-epsilon),contact=target(j,end+epsilon);
        if(target===ring)contact.y-=.002;
        maxGap=Math.max(maxGap,p.distanceTo(contact));
        drift+=p.distanceTo(drop(parent,end+flight-epsilon));
        checked++;
      }
    }
    return {checked,maxGap,drift:drift/checked,gl:gl.getError()};
  });
  console.log(engine,report);
  assert(report.checked===24 && report.maxGap<.0003 && report.drift>.01);
  assert.equal(report.gl,0);
}finally{await browser.close();}
