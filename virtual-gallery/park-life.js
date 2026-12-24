import {treeBuilder} from "./grove.js?v=lighting121";
import {ground} from "./perimeter-garden.js?v=estate119";

// Three older trees overhang the forecourt. Their planting positions match
// the ground shadow and the fixed collision footprint of the root collars.
export function parkTrees(T,root,materials,daylight,parkShadows,barrier){
  const front=treeBuilder(T,root,materials,daylight,parkShadows,true);
  for(const [x,z,h,r,scale,kind] of [[11.05,8.85,8.04,4,1.04,"oak"],
    [-11.42,9.36,7.86,4,.98,"oak"],[-10.15,15.64,5.8,2.65,.71,"willow"]]){
    front.plant(x,ground(x,z),z,h,r,kind,0);
    barrier(x,z,.95*scale,.95*scale);
  }
  front.finish();
}

// Articulated shoulders and wrists alternate recovery strokes with glides.
export function parkBirds(T,root,materials,daylight) {
  const geo=new T.BufferGeometry(),vertices=new T.BufferAttribute(new Float32Array(4*96*3),3);
  geo.setAttribute("position",vertices.setUsage(T.DynamicDrawUsage));
  const mat=new T.MeshBasicMaterial({color:0x282623,side:T.DoubleSide});
  const flock=new T.Mesh(geo,mat);
  flock.name="park-swifts";flock.frustumCulled=false;flock.visible=false;
  root.add(flock);materials.push(mat);
  let cursor=0;
  const face=(a,b,c)=>{for(const v of [a,b,c])vertices.setXYZ(cursor++,...v);};
  function swift(x,y,z,t,d,scale,i){
    const roll=.22*Math.sin(t*1.45+i*1.9)+.15;
    const lean=.18*Math.cos(t*.84+i)-.12,cos=Math.cos(roll),sin=Math.sin(roll);
    const v=(a,b,c)=>[x+d*scale*(a+c*lean),y+scale*(b*cos-c*sin),z+scale*(c*cos+b*sin-a*lean)];
    const nose=v(.26,.008,0),back=v(.042,.078,0),belly=v(.046,-.076,0),tail=v(-.22,0,0);
    const beat=t*(21.5+i*.87)+i*1.4,stroke=1.-T.MathUtils.smoothstep(Math.sin(t*1.93+2.26*i),-.24,.47);
    const lift=stroke*Math.sin(beat),wrist=stroke*Math.sin(beat-.79);
    for(const side of [-1,1]){
      const hip=v(-.052,0,side*.067),head=v(.144,.022,side*.051);
      face(nose,head,back);face(nose,head,belly);face(hip,head,back);face(hip,head,belly);
      face(tail,hip,back);face(tail,hip,belly);
      face(hip,v(-.38,-.052,side*.126),tail);face(hip,belly,tail);
      const reach=.89+.11*Math.cos(lift*1.65);
      const joint=v(.086,.046+.21*lift,side*.29*reach);
      const elbow=v(-.085,.023+.18*lift,side*.275*reach);
      const tip=v(-.21-.10*wrist,.074+.22*lift+.21*wrist,side*(.55-.064*Math.abs(wrist))*reach);
      const edge=v(-.15,.048+.20*lift+.12*wrist,side*.44*reach);
      face(head,joint,elbow);face(hip,elbow,head);face(joint,tip,edge);face(elbow,edge,joint);
    }
  }
  let climate;
  return {update(s){climate=s;},frame(still){
    const t=daylight.uniforms.parkWind.value.w;
    const period=t%133;
    const pass=period<40?0:period<87?1:2;
    const time=period-[0,40,87][pass],sign=pass===1?-1:1;
    const x=-37+time*(pass===1?6.3:7.55);
    flock.visible=!still && x<41 && !!climate && climate.night<.5 && climate.rain<.5 && climate.snow<.2 && climate.mist<.6;
    if(!flock.visible)return false;
    cursor=0;
    const count=pass===1?1:pass===2?4:3;
    for(let i=0;i<count;i++){
      const dx=(x-[0,3.4,5.1,9.2][i])*sign,alt=17.48+[0,.86,-.39,1.1][i]+pass*.57+.58*Math.sin(.94*time+i*.77);
      swift(dx,alt,-9.6+[0,1.85,-2.4,2.35][i]+Math.cos(.47*time+i)*2.1,t,sign,.81+.08*Math.sin(i*3.8),i);
    }
    geo.setDrawRange(0,cursor);vertices.needsUpdate=true;
    return true;
  }};
}
