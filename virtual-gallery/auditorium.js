import {auditorium as hall} from "./arcade-plan.js?v=walk120";

// One acoustic shell on the west side of the arcade. Beyond the central
// aisle the visitor can take a seat and use the native film player.
export function buildAuditorium(T,parent,door){
  const room=new T.Group(),hits=[],resources=new Set();
  parent.add(room);room.name="cinema-aisle";
  room.position.set(door.x,0,door.z);
  const w=hall.width/2,depth=hall.depth,h=5.32;
  const keep=v=>{resources.add(v);return v;};
  const batches=[],unit=keep(new T.BoxGeometry(1,1,1,4,4,4)),matrix=new T.Matrix4();
  function part(type,geometry,mat,x,y,z){
    const m=new T.Mesh(keep(geometry),keep(mat));
    m.position.set(-x,y,z);m.name=type;room.add(m);return m;
  }
  function block(x,y,z,a,b,c,colour,gain=1,angle=0){
    matrix.makeRotationZ(angle).scale(new T.Vector3(a,b,c)).setPosition(-x,y,z);
    batches.push([matrix.clone(),new T.Color(colour).multiplyScalar(gain)]);
  }
  const seatLight=0xffcd84;
  const wood=0x937456,black=0x111413;
  // Repeated oak fins, sloping acoustic panels and warm guide lights.
  for(const side of [-1,1]){
    block(depth/2,h/2,side*(w+.065),depth,h,.13,black);
    block(.20,h/2,side*(w+1.10)/2,.12,h,w-1.10,0x211e1d);
    block(.15,1.27,side*1.109,.24,2.55,.03,0x906e4b);
    block(depth/2,.16,side*(w-.11),depth-.6,.028,.036,seatLight);
    for(let n=0;n<8;n++){
      const u=(n+.5)*1.44+.28;
      for(let k=0;k<14;k++)block(u+(k-6.5)*.094,h/2,side*(w-.069-k*.006),
        .073,h-.52,.122,wood,.38+.24*Math.cos(k*1.45)+.16*Math.cos(n));
      // Recessed paper lanterns. Slats stay behind the bronze light,
      // completely outside both the chair backs and the central aisle.
      block(u,2.4,side*(w-.205),.81,3.38,.026,0x987955,.66);
      for(const t of [-1,-.33,.33,1])block(u+t*.408,2.4,side*(w-.236),.029,3.426,.038,0x332820);
      for(let k=-4;k<=4;k++)block(u,2.4+k*.42,side*(w-.239),.852,.03,.037,0x332820);
      block(u,2.18,side*(w-.255),.21,.93,.044,black);
      block(u,2.18,side*(w-.28),.061,.82,.012,seatLight,1.25);
    }
    for(let j=0;j<4;j++)for(let k=0;k<5;k++){
      const x=hall.backRow+j*(hall.frontRow-hall.backRow)/3,z=side*(1.4+.744*k);
      const colour=0x3f584c,gain=.63+.16*j;
      block(x,.24,z,.42,.48,.54,black);
      block(x,.49,z,.60,.174,.62,colour,gain);
      block(x-.275,.79,z,.174,.83,.63,colour,gain,.116);
      block(x-.315,1.168,z,.185,.17,.54,colour,gain*1.14,.116);
      block(x-.37,.86,z,.04,.44,.576,0x2d4138,gain,.116);
      for(const s of [-1,1])block(x+.03,.6,z+s*.328,.65,.17,.069,0x453829);
      if(k===0)block(x+.04,.28,side*1.104,.14,.035,.035,seatLight);
    }
    block(6.2,.014,side*.98,7.6,.011,.018,0xeeae70,.52);
  }
  block(.18,(h+2.55)/2,0,.16,h-2.55,2.21,black);
  block(depth+.05,h/2,0,.1,h,hall.width,black);
  block(depth-.91,.16,0,1.82,.32,hall.width,0x2b211c);
  block(depth-1.826,.28,0,.02,.024,hall.width,seatLight,.78);
  block(depth/2,h+.065,0,depth,.13,hall.width,black);
  for(let i=0;i<9;i++){
    const x=.77+i*1.312;
    block(x,h-.10,0,1.26,.195,hall.width-.52,0x211f1e);
    for(const s of [-1,1])block(x,h-.205,s*3.65,.113,.016,.131,seatLight,.95);
  }
  for(let i=-36;i<=36;i++)
    block(depth-.075,2.77,i*.142,.117,4.85,.089,wood,.44+.09*Math.sin(i*1.62));
  block(depth-.21,2.75,0,.33,4.32,7.56,0x080808);
  const count=batches.length;
  const panels=new T.InstancedMesh(unit,keep(houseLights(T)),count);
  batches.forEach(([m,c],i)=>{panels.setMatrixAt(i,m);panels.setColorAt(i,c);});
  room.add(keep(panels));
  const floor=part("cinema-carpet",new T.PlaneGeometry(depth-.10,hall.width),
    houseLights(T,true),depth/2+.05,0,0);
  floor.rotation.x=-Math.PI/2;
  function lettering(label,width,height,x,y,yaw){
    const canvas=document.createElement("canvas");canvas.width=1280;canvas.height=Math.round(1280*height/width);
    const g=canvas.getContext("2d"),b=canvas.height/2,film=yaw>0;
    const light=g.createRadialGradient(640,b,0,640,b,780);
    light.addColorStop(0,film?"#32444d":"#332a20");light.addColorStop(1,"#0e1419");
    g.fillStyle=light;g.fillRect(0,0,1280,canvas.height);
    g.textAlign="center";g.textBaseline="middle";g.fillStyle="#fde5b7";
    if(film){
      for(let i=0;i<42;i++){
        g.strokeStyle="rgba(220,184,128,"+(.14+i*.004)+")";
        g.beginPath();g.moveTo(-10,200+i*9);
        g.bezierCurveTo(680,120+i*19,630,955-i*11,1300,410-i*6);g.stroke();
      }
      g.beginPath();g.arc(640,b-84,54,0,Math.PI*2);g.lineWidth=3;g.strokeStyle="#efdeba";g.stroke();
      g.beginPath();g.moveTo(626,b-108);g.lineTo(664,b-84);g.lineTo(626,b-60);g.fill();
    }
    g.font=(film?"600 52":"600 148")+"px system-ui,sans-serif";
    g.fillText(label,640,film?b+48:b);
    const map=keep(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;
    const m=part("auditorium-sign",new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,toneMapped:false}),x,y,0);
    m.rotation.y=yaw;return m;
  }
  const sensor=keep(new T.MeshBasicMaterial({visible:false}));
  for(const side of [-1,1]){
    const seats=part("auditorium-seats",new T.BoxGeometry(4.53,1.28,3.77),sensor,6.30,.64,side*2.91);
    seats.userData.signAction="film";hits.push(seats);
  }
  const screen=lettering("選 片 放 映",7.32,4.1175,depth-.39,2.75,Math.PI/2);
  screen.userData.signAction="film";hits.push(screen);
  const exit=lettering("展 廊   ↑",1.84,.39,.27,2.84,-Math.PI/2);
  exit.userData.signAction="film-exit";hits.push(exit);
  return {door,floor,hits,dispose(){room.removeFromParent();resources.forEach(r=>r.dispose());}};
}

// Sample each sconce and the reflected screen wash in auditorium metres.
// The seat and wall batches share one material and need no extra scene lights.
function houseLights(T,carpet=false){
  // This room also shares the gallery's logarithmic depth target in
  // oblique floor reflections. Keep seats, shell and carpet on the same
  // depth curve as the partitions that occlude them.
  return new T.ShaderMaterial({
    defines:carpet?{CARPET:1}:{},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 p,n,dye,unit;
      void main(){
        unit=position;
        #ifdef CARPET
          p=vec3(position.x-6.05,0.,-position.y);
          n=vec3(0.,1.,0.);
          dye=vec3(.021,.015,.014);
        #else
          vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vec3 q=position;
          vec3 norm=normal;
          if(instanceMatrix[3].y<1.3 && span.z<.9 && span.x<.90 && min(span.z,span.y)>.04){
            float bevel=min(.048,min(span.x,min(span.y,span.z))*.38);
            vec3 inner=.5*span-bevel;
            vec3 bound=clamp(q*span,-inner,inner);
            vec3 axis=normalize(q*span-bound);
            q=(bound+axis*bevel)/span;
            norm=axis;
          }
          p=(instanceMatrix*vec4(q,1.)).xyz;
          n=mat3(instanceMatrix)*(norm/span);
          dye=instanceColor;
        #endif
        #ifdef CARPET
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #else
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        #endif
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 p,n,dye,unit;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 norm=normalize(n);
        float u=-p.x,y=p.y,z=abs(p.z);
        float wall=max(0.,5.34-z);
        float lamp=mod(u-.28,1.44)-.72;
        vec3 light=vec3(-lamp,2.18-y,sign(p.z)*(5.1-z));
        float source=1./(1.+9.*dot(light,light));
        float lift=1.-smoothstep(.15,1.85,abs(y-2.18));
        float vertical=lift/(1.+6.*lamp*lamp+3.*wall*wall);
        float spill=.15+.78*max(0.,dot(norm,normalize(vec3(-4.,2.,-p.z*.3))));
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.0058388))))-.5;
        vec3 lit=vec3(.155,.129,.126)+vec3(.26,.42,.61)*spill*(.74+.21*u);
        lit+=vec3(1.,.55,.205)*(source*5.6+vertical*1.46+.34*max(0.,norm.y));
        float grain=1.+.084*noise;
        float grainPhase=513.*u+.55*sin(y*8.);
        float fade=1.-smoothstep(.5,2.9,fwidth(grainPhase));
        if(wall<.26 && abs(norm.z)>.7)grain+=.067*fade*sin(grainPhase);
        float row=abs(mod(u-4.45+.616667,1.233333)-.616667);
        float chair=smoothstep(3.7,4.25,u)*(1.-smoothstep(8.35,8.9,u))*smoothstep(.97,1.28,z);
        #ifdef CARPET
          lit*=.53+.44*smoothstep(0.,.8,1.-z);
          lit*=1.-chair*(.86-.26*row);
          lit+=vec3(.68,.32,.13)*exp(-5.*length(vec2(z-.998,row)))*step(4.,u)*step(u,8.7);
          lit+=vec3(.092,.106,.148)*exp(-.65*abs(u-9.));
          grain+=.19*noise;
        #else
          if(y<1.32 && z>1.02 && z<4.92 && u>3.8 && u<8.88){
            float seam=1.-smoothstep(.32,.47,max(abs(unit.z),abs(unit.y)));
            lit*=.41+.59*smoothstep(.4,1.22,y);
            lit+=vec3(.30,.20,.18)*smoothstep(.6,1.,norm.y);
            lit+=vec3(.32,.29,.27)*(1.-seam)*smoothstep(.82,1.22,y);
          }
        #endif
        float ao=(.54+.46*smoothstep(.01,.57,wall))*(.65+.35*smoothstep(0.,.63,y));
        vec3 outColor=dye.r>.68?dye:dye*lit*grain*ao;
        gl_FragColor=vec4(outColor,1.);
        #include <colorspace_fragment>
      }`
  });
}
