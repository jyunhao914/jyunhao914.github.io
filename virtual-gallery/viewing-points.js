// All the marks share one texture and one draw call, including in large exhibitions.
export function floorWaypoints(T,scene,works,groups,mounted,walls,halfWidth,halfDepth,hasBench) {
  const image=document.createElement("canvas");
  image.width=image.height=128;
  const pen=image.getContext("2d");
  pen.fillStyle="rgba(26,47,49,.48)";
  pen.strokeStyle="rgba(255,248,223,.88)";
  pen.lineWidth=4;
  pen.beginPath();pen.arc(64,64,52,0,Math.PI*2);pen.fill();pen.stroke();
  pen.lineWidth=8;pen.lineCap="round";pen.lineJoin="round";
  pen.beginPath();pen.moveTo(43,73);pen.lineTo(64,52);pen.lineTo(85,73);pen.stroke();
  const texture=new T.CanvasTexture(image);
  texture.colorSpace=T.SRGBColorSpace;
  const marks=new T.InstancedMesh(new T.PlaneGeometry(.86,.86),new T.MeshBasicMaterial({
    map:texture,transparent:true,opacity:.85,depthWrite:false,toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
  }),works.length);
  marks.name="gallery-viewing-points";
  const pose=new T.Object3D();
  works.forEach((work,i)=>{
    const angle=walls[work.wall || 0], spec=mounted.get(work.id).mount.userData.spec;
    const offset=(spec.left+spec.right)/2;
    pose.position.copy(groups[i].position);
    pose.position.x+=Math.cos(angle)*offset+Math.sin(angle)*1.20;
    pose.position.z-=Math.sin(angle)*offset-Math.cos(angle)*1.20;
    pose.position.x=T.MathUtils.clamp(pose.position.x,-halfWidth+.45,halfWidth-.45);
    pose.position.z=T.MathUtils.clamp(pose.position.z,-halfDepth+.45,halfDepth-.45);
    if(hasBench && Math.abs(pose.position.x)<1.82 && pose.position.z> -1.95 && pose.position.z<-.45)
      pose.position.z=pose.position.z< -1.2 ? -2.18 : -.24;
    pose.position.y=.014;
    pose.rotation.set(-Math.PI/2,angle,0,"YXZ");
    pose.updateMatrix();marks.setMatrixAt(i,pose.matrix);
  });
  marks.instanceMatrix.needsUpdate=true;
  marks.computeBoundingSphere();scene.add(marks);
  return {marks,dispose(){texture.dispose();marks.dispose();}};
}
