import {stairs} from "./lobby-stairs.js?v=stairs115";
// Finished wall faces, door track and stone reveals in lobby coordinates.
// Shared by the architecture, visitor routes and curatorial wall layout.
const wallNorth=-9.90, exterior=wallNorth-.39;
const doorLeft=.90,doorRight=4.98,doorZ=wallNorth+.22,doorX=(doorLeft+doorRight)/2;
const vestibuleBack=exterior-11.85;
export const corridor=Object.freeze({
  wallNorth,exterior,doorZ,doorLeft,doorRight,doorX,doorHead:2.82,
  leafWidth:.98,travel:.93,
  firstTurn:{z:exterior-7.02,left:1.49,right:4.28,head:2.64,depth:.46},
  secondTurn:{z:exterior-9.13,left:2.28,right:doorRight+.08,head:2.72,depth:.53},
  nearHead:2.98,farHead:3.14,farLeft:1.74,farRight:doorRight+.19,vestibuleBack
});

// Continue the existing solid wall plan past the fixed sidelights. Leave only
// the clear opening of the moving leaves passable, also for automatic routes.
export function corridorObstacles(halfWidth){
  const {wallNorth,doorZ,doorX,travel,doorLeft,doorRight,firstTurn,secondTurn,
    farLeft,farRight,vestibuleBack}=corridor;
  const {foyerLeft,lowerWall,left,right,upperLeft,upperBack,top}=stairs;
  const rect=(left,right,front,back)=>({x:(left+right)/2,z:(front+back)/2,width:right-left,depth:front-back});
  const edge=halfWidth+.4;
  return [
    rect(.42,doorX-travel,doorZ+.14,wallNorth),
    rect(doorX+travel,edge,doorZ+.14,wallNorth),
    rect(-edge,doorLeft,wallNorth,vestibuleBack),
    rect(doorRight,edge,wallNorth,secondTurn.z),
    ...[firstTurn,secondTurn].flatMap(t=>[
      rect(doorLeft,t.left,t.z+t.depth/2,t.z-t.depth/2),
      rect(t.right,farRight,t.z+t.depth/2,t.z-t.depth/2)
    ]),
    rect(doorLeft,farLeft,secondTurn.z,vestibuleBack),
    rect(farRight,edge,secondTurn.z,vestibuleBack),
    rect(-edge,foyerLeft,vestibuleBack,lowerWall),
    // Reserve the handrail projection along the full length of the stair.
    rect(-edge,left+.10,lowerWall,top),
    rect(right-.10,edge,lowerWall,top),
    rect(-edge,upperLeft,top,upperBack),
    rect(-edge,edge,upperBack,upperBack-.20)
  ];
}

// A pair of motorised leaves on a separate track from the fixed sidelights.
// Keep the frame, safety bands and pulls attached to their respective panes.
export function buildCorridorDoor(T,root,{glass,metal,pull,frit,sensor}){
  const {doorZ,doorX,doorLeft,doorRight,doorHead,leafWidth,travel}=corridor;
  const assembly=new T.Group();
  assembly.name="lobby-corridor-door";
  assembly.position.set(doorX,0,doorZ);
  root.add(assembly);
  function part(parent,geometry,finish,x,y,z=0){
    const mesh=new T.Mesh(geometry,finish);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  const span=doorRight-doorLeft;
  const hit=part(assembly,new T.BoxGeometry(span-.02,doorHead,.34),sensor,0,doorHead/2);
  hit.userData.signAction="corridor";
  const leaves=[];
  for(const side of [-1,1]){
    const leaf=new T.Group();
    leaves.push(leaf);assembly.add(leaf);
    const fixed=span/2-leafWidth;
    for(const [parent,x,width,z] of [[assembly,side*(leafWidth+fixed/2),fixed,-.14],[leaf,side*leafWidth/2,leafWidth,0]]){
      part(parent,new T.PlaneGeometry(width-.016,doorHead-.10),glass,x,doorHead/2+.016,z);
      for(const y of [1.412,1.444])
        part(parent,new T.PlaneGeometry(width-.018,.010),frit,x,y,z+.003).renderOrder=2;
    }
    for(const x of [leafWidth,span/2-.02])
      part(assembly,new T.BoxGeometry(.04,doorHead,.06),metal,side*x,doorHead/2,-.14);
    for(const x of [.008,leafWidth-.008])
      part(leaf,new T.BoxGeometry(.016,doorHead-.04,.04),metal,side*x,doorHead/2);
    part(leaf,new T.BoxGeometry(leafWidth,.031,.045),metal,side*leafWidth/2,.04);
    for(const z of [-.078,.078])
      part(leaf,new T.CapsuleGeometry(.014,.41,4,10),pull,side*.115,1.09,z);
    for(const y of [.935,1.245])
      part(leaf,new T.BoxGeometry(.022,.021,.156),pull,side*.115,y);
  }
  let openness=0;
  return {hit,update(position,instant,dt){
    // Proximity works in both directions. At high walking speeds the leaves
    // must be clear before the camera reaches the threshold.
    const distance=Math.abs(position.z-doorZ);
    const near=Math.abs(position.x-doorX)<1.80;
    const target=near && distance<2.15 ? 1 : 0;
    const previous=openness,step=instant?1:dt/.45;
    openness+=T.MathUtils.clamp(target-openness,-step,step);
    if(near)openness=Math.max(openness,1-T.MathUtils.smoothstep(distance,.58,2.15));
    const offset=travel*T.MathUtils.smoothstep(openness,0,1);
    leaves[0].position.x=-offset;leaves[1].position.x=offset;
    return previous!==openness || openness!==target;
  }};
}
