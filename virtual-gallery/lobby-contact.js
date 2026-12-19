// Distance from each patch of stone to the nearest wall or plinth, in plan.
// Rasterise once so the cost of shading a reflection is independent of the
// number of piers, recesses or steps. The stairwell separates the two floors.
export function floorContacts(T,w,d,north,stairs,walls,partition){
  const pitch=.025,span=.64;
  const width=Math.ceil(2*w/pitch),depth=Math.ceil((d-stairs.upperBack)/pitch);
  const field=new Uint8Array(width*depth).fill(255);
  function stamp(x,z,a,b,r=0){
    const reach=span+r;
    const i0=Math.max(0,Math.floor((x+w-a-reach)/pitch));
    const i1=Math.min(width,Math.ceil((x+w+a+reach)/pitch));
    const j0=Math.max(0,Math.floor((d-z-b-reach)/pitch));
    const j1=Math.min(depth,Math.ceil((d-z+b+reach)/pitch));
    for(let j=j0;j<j1;j++){
      const dz=Math.max(0,Math.abs(d-(j+.5)*pitch-z)-b);
      for(let i=i0;i<i1;i++){
        const dx=Math.max(0,Math.abs((i+.5)*pitch-w-x)-a);
        const dist=Math.max(0,Math.sqrt(dx*dx+dz*dz)-r);
        const k=j*width+i;
        field[k]=Math.min(field[k],Math.round(255*dist/span));
      }
    }
  }
  for(const wall of walls)stamp(wall.x,wall.z,wall.width/2,wall.depth/2);
  for(const side of [-1,1]){
    stamp(side*w,(d+stairs.upperBack)/2,0,(d-stairs.upperBack)/2);
    stamp(side*(w+2.4)/2,d,(w-2.4)/2,0);
  }
  stamp(-w/2,north,w/2,0);
  stamp((stairs.upperLeft+stairs.left)/2,stairs.top,(stairs.left-stairs.upperLeft)/2,0);
  stamp((stairs.upperRight+stairs.right)/2,stairs.top,(stairs.upperRight-stairs.right)/2,0);
  for(const q of partition.line)stamp(q.x,q.z,0,0,partition.half);
  const texture=new T.DataTexture(field,width,depth,T.RedFormat);
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  texture.name="stone-wall-clearance";
  return {texture,uv:new T.Vector4(w,d,1/(width*pitch),1/(depth*pitch))};
}
