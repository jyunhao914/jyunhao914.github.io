import * as T from "./vendor/three.module.js";

// Support a single continuous cord on the neck of the pin. All dimensions
// are metres in mount coordinates. The eyes stand in the plane of the silk.
const V=T.Vector3;
const lineRadius=.00196, seat=.006+lineRadius;
export function hangCord(eyes,pin){
  const pos=[],normal=[],uv=[],index=[];
  // Parallel transport along the centre line, preserving the pitch of the
  // weave on straight spans as well as tight bends. Batch the two bindings
  // with the long cord so extra details don't add draw calls.
  function lay(path,r,segments){
    const base=pos.length/3,axis=new V(),tangent=new V(),u=new V(0,0,1),v=new V();
    let length=0;
    for(let i=0;i<path.length;i++){
      const p=path[i];
      if(i)length+=p.distanceTo(path[i-1]);
      axis.subVectors(path[i+1]||p,p).normalize();
      tangent.subVectors(p,path[i-1]||p).normalize().add(axis).normalize();
      if(Math.abs(u.dot(tangent))>.998)u.set(0,1,0);
      v.crossVectors(tangent,u).normalize();
      u.crossVectors(v,tangent);
      for(let j=0;j<=segments;j++){
        const a=j*2*Math.PI/segments;
        const n=axis.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));
        normal.push(n.x,n.y,n.z);
        pos.push(p.x+n.x*r,p.y+n.y*r,p.z+n.z*r);
        uv.push(length/.008,j/segments);
        if(i&&j){
          const end=base+i*(segments+1)+j,start=end-segments-1;
          index.push(start-1,start,end,end,end-1,start-1);
        }
      }
    }
  }
  const main=[];
  for(const e of eyes){
    const sign=Math.sign(e.x);
    const root=e.clone().add(new V(0,.008,.00465));
    const dx=Math.abs(root.x),dy=pin.y-root.y;
    // The two straight sections approach the capstan tangentially.
    const theta=Math.acos(seat/Math.hypot(dx,dy))-Math.atan2(dy,dx);
    const point=a=>pin.clone().add(new V(sign*seat*Math.cos(a),seat*Math.sin(a),0));
    const direction=point(theta).sub(root).normalize();
    const snare=[];
    const along=t=>root.clone().addScaledVector(direction,t);
    const length=Math.min(.027,root.distanceTo(pin)*.42);
    // Double back through the inside of each brass eye. The returning tail
    // tucks under a short spiral whipping on the loaded strand.
    const lateral=new V(-sign*direction.y,sign*direction.x,0).normalize();
    const depth=new V().crossVectors(direction,lateral).normalize();
    const tail=t=>along(t).addScaledVector(lateral,.0036);
    snare.push(tail(length),tail(length*.51));
    for(let i=0;i<=10;i++){
      const a=Math.PI*i/10;
      snare.push(e.clone().add(new V(0,.008-.00465*Math.sin(a),-.00465*Math.cos(a))));
    }
    snare.push(along(.0025).addScaledVector(lateral,(1-direction.y)*.0008),along(length));
    for(let i=0;i<=9;i++)snare.push(point(theta+(Math.PI/2-theta)*i/9));
    if(sign<0)main.push(...snare);
    else main.push(...snare.reverse().slice(1));
    const whip=[];
    for(let i=0;i<=64;i++){
      const a=i*Math.PI/8;
      whip.push(along(length-.008+i*.000122)
        .addScaledVector(lateral,.0018+.00392*Math.cos(a)).addScaledVector(depth,.00242*Math.sin(a)));
    }
    lay(whip,.00102,6);
  }
  lay(main,lineRadius,10);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute("normal",new T.Float32BufferAttribute(normal,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  return geometry;
}
