import {BufferAttribute} from "./vendor/three.module.js";

function packedXYZ(attribute){
  return attribute?.isBufferAttribute && attribute.itemSize===3 && !attribute.normalized &&
    attribute.array instanceof Float32Array && attribute.count*3===attribute.array.length;
}

// The garden builders already produce contiguous indexed triangles. Avoid
// converting millions of vertices into vectors and back while the visitor
// is waiting. Leave other layouts (including packed leaf normals) to Three.
export function computeNormals(geometry){
  const {position,normal}=geometry.attributes,index=geometry.index;
  if(!packedXYZ(position) || (normal && !packedXYZ(normal)) ||
    !index?.isBufferAttribute || index.itemSize!==1 || index.normalized ||
    index.count%3 || index.array.length!==index.count ||
    !(index.array instanceof Uint16Array || index.array instanceof Uint32Array)){
    return geometry.computeVertexNormals();
  }
  const p=position.array,indices=index.array;
  let n;
  if(normal?.count===position.count){
    n=normal.array;
    n.fill(0);
  }else{
    n=new Float32Array(p.length);
    geometry.setAttribute("normal",new BufferAttribute(n,3));
  }

  // Keep Three's face order, area weighting and Float32 rounding after
  // every addition. Averaging unit face normals would change the shading.
  for(let i=0;i<indices.length;i+=3){
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
    const cx=p[c]-p[b],cy=p[c+1]-p[b+1],cz=p[c+2]-p[b+2];
    const ax=p[a]-p[b],ay=p[a+1]-p[b+1],az=p[a+2]-p[b+2];
    const x=cy*az-cz*ay,y=cz*ax-cx*az,z=cx*ay-cy*ax;
    n[a]+=x;n[a+1]+=y;n[a+2]+=z;
    n[b]+=x;n[b+1]+=y;n[b+2]+=z;
    n[c]+=x;n[c+1]+=y;n[c+2]+=z;
  }
  for(let i=0;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2];
    const scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
    n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale;
  }
  geometry.attributes.normal.needsUpdate=true;
}
