// Usage: node tools/verify-heel-contact.mjs <gallery-base-url> chromium|webkit
// Play the real visitor inputs. Observe successful Web Audio starts and
// connections, without replacing the context, the sources or their clock.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1160,height:730}});
  const errors=[];
  const delay=process.argv.includes("--delay");
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(40000);
  await page.addInitScript(delay=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false,controlsDelay:0,pace:2}));
    localStorage.setItem("museum.music.paused","1");
    const trace=window.trace={steps:[],notes:[],distance:0,frames:0,lastMove:0,firstMove:0};
    // Drop two clusters of display frames on demand, without blocking
    // the audio clock or changing the positions supplied by the gallery.
    trace.stalls=0;trace.longest=0;trace.movingFrame=0;
    if(delay&&location.hash==="#calligraphy"){
      const raf=window.requestAnimationFrame.bind(window);
      let resume=0;
      window.requestAnimationFrame=cb=>raf(function draw(now){
        if(now<resume)return raf(draw);
        if(trace.distance>.06 && trace.stalls<2 && now>resume+65){
          resume=now+410;trace.stalls++;
          return raf(draw);
        }
        cb(now);
      });
    }
    const graph=new WeakMap(),pans=new WeakMap();
    let serial=0;
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(target,...rest){
      const result=connect.call(this,target,...rest);
      if(!graph.has(this))graph.set(this,[]);
      graph.get(this).push(target);
      return result;
    };
    for(const type of [AudioBufferSourceNode,OscillatorNode]){
      const start=type.prototype.start;
      type.prototype.start=function(...args){
        const result=start.apply(this,args);
        const oscillator=this instanceof OscillatorNode;
        const filter=graph.get(this)?.[0];
        const envelope=oscillator?filter:graph.get(filter)?.[0];
        const pan=graph.get(envelope)?.[0];
        if(!(pan instanceof StereoPannerNode)||!(envelope instanceof GainNode))return result;
        if(!oscillator&&(!(filter instanceof BiquadFilterNode)||args.length!==3))return result;
        const outputs=graph.get(pan)||[];
        const direct=outputs.find(o=>o instanceof GainNode&&graph.get(o)?.includes(this.context.destination));
        if(!direct)return result;
        if(!pans.has(pan))pans.set(pan,++serial);
        trace.notes.push({id:pans.get(pan),oscillator,when:args[0],duration:args[2],pan:pan.pan.value,
          beat:trace.steps.length,state:this.context.state,frame:trace.frames,
          room:outputs.some(o=>o instanceof ConvolverNode),hz:(oscillator?this:filter).frequency.value});
        return result;
      };
    }
  },delay);
  await page.route("**/walking-rhythm.js*",async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace("export function walkingRhythm(","function build(")+`
      export function walkingRhythm(){
        const rhythm=build();
        return {...rhythm,travel(dx,dz,dy){
          const d=Math.hypot(dx,dz);
          trace.distance+=d;
          if(d>.00001){trace.longest=Math.max(trace.longest,d);trace.movingFrame=trace.frames;trace.lastMove=performance.now();trace.firstMove ||= trace.lastMove;}
          return rhythm.travel(dx,dz,dy);
        },frame(...args){
          const s=rhythm.frame(...args);
          trace.frames++;
          if(s.beat)trace.steps.push({...s.beat,frame:trace.frames,distance:trace.distance});
          return s;
        }};
      }`;
    await route.fulfill({response,body});
  });
  const read=()=>page.evaluate(()=>window.trace);
  async function open(route){
    await page.goto(base+(route.startsWith("#")?"?modules=source&v=step152b"+route:route+"&modules=source&v=step152b"),{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.trace?.frames>=4&&!document.querySelector(".garden-opening"));
    await page.waitForTimeout(450);
  }
  async function pause(label){
    const a=await read();
    await page.waitForTimeout(640);
    const b=await read();
    console.log(label,b.distance.toFixed(2)+"m",b.steps.length+" steps",b.notes.length+" scheduled sources");
    assert.equal(a.notes.length,b.notes.length,"New footstep after "+label);
    assert.equal(a.steps.length,b.steps.length);
    assert.equal(a.distance,b.distance);
  }
  function checkSteps(t,route){
    const indoor=route!=="?entry=grounds",wood=route==="#calligraphy";
    assert.ok(t.steps.length>=2,route+" missing footfalls");
    const pans=new Set(),materials=new Set();
    t.steps.forEach(({side,pace,frame},i)=>{
      if(i)assert.equal(side,-t.steps[i-1].side,"Footfalls did not alternate");
      const notes=t.notes.filter(n=>n.beat===i+1);
      assert.ok(notes.length>=2,route+" missing heel or sole at step "+(i+1));
      const [heel,sole,third]=notes;
      assert.ok(!pans.has(heel.id));
      pans.add(heel.id);
      for(const n of notes){
        assert.equal(n.id,heel.id);
        assert.equal(n.state,"running");
        assert.equal(n.room,indoor);
        assert.equal(n.frame,frame,"Audio scheduled outside the contact frame");
        assert.ok(Math.abs(n.pan-side*.115)<1e-5,"Wrong stereo position");
      }
      const soft=!indoor&&heel.hz<400;
      const material=soft?"grass":wood?"wood":"stone";
      materials.add(material);
      const variation=heel.hz/(soft?334:wood?545:823);
      assert.ok(variation>.929&&variation<1.071,material+" heel frequency");
      assert.equal(notes.length,soft||wood?3:2);
      assert.ok(!heel.oscillator&&!sole.oscillator);
      assert.ok(Math.abs(heel.duration-(soft ? .24 : .18))<1e-6);
      const roll=.083-.025*pace;
      assert.ok(Math.abs(sole.when-heel.when-roll)<1e-6,"Heel to sole timing");
      assert.ok(Math.abs(sole.hz/variation-(soft?1620:wood?770:1490))<.01);
      if(third){
        assert.equal(third.oscillator,wood);
        assert.ok(Math.abs(third.when-heel.when-(soft?roll*2.1:0))<1e-6);
        assert.ok(Math.abs(third.hz/variation-(soft?3280:164))<.01);
      }
    });
    assert.ok(t.notes.every(n=>n.beat>0),"Sound before walking");
    console.log(route,[...materials].join("/"),"alternating channels and timing OK");
  }
  async function hold(key,ms){
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
  }
  for(const route of ["#calligraphy","?entry=lobby","?entry=grounds"]){
    await open(route);
    console.log(engine,route);
    if(route.startsWith("#")){
      const canvas=page.locator("#stage canvas").first(),rect=await canvas.boundingBox();
      const x=rect.x+rect.width*.39,y=rect.y+rect.height*.90;
      if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
      await page.waitForFunction(()=>trace.distance>1&&trace.frames-trace.movingFrame>4&&performance.now()-trace.lastMove>350);
      await pause("floor");
      const floor=await read();
      console.log("Floor route",(floor.lastMove-floor.firstMove).toFixed(0),"ms");
      if(delay){
        console.log("Missed frame clusters",floor.stalls,"largest increment",floor.longest);
        assert.equal(floor.stalls,2);
        assert.ok(floor.longest<.34,"A skipped frame jumped ahead on a straight floor route");
      }
      assert.ok(floor.distance>1&&floor.steps.length>=2,"Missing contacts on the floor route");
    }
    const before=await read();
    await hold("w",1480);
    await pause("release");
    const released=await read();
    assert.ok(released.steps.length>before.steps.length,"No keyboard footfall");
    if(route.startsWith("#")){
      await page.keyboard.down("a");
      await page.waitForFunction(d=>trace.distance>d+.4&&trace.frames-trace.movingFrame>4&&performance.now()-trace.lastMove>350,
        released.distance,{timeout:15000});
      await pause("wall");
      await page.keyboard.up("a");
    }
    const stopped=await read();
    await hold("ArrowRight",480);
    const t=await read();
    assert.equal(t.distance,stopped.distance,"Turning moved the visitor");
    assert.equal(t.notes.length,stopped.notes.length,"Turning created footsteps");
    checkSteps(t,route);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
