import {stairs,mineralFinish,washGLSL} from "./lobby-stairs.js?v=light187";
// Finished wall faces, door track and stone reveals in lobby coordinates.
// Shared by the architecture, visitor routes and curatorial wall layout.
const wallNorth=-9.90, exterior=wallNorth-.39;
const doorLeft=.90,doorRight=4.98,doorZ=wallNorth+.22,doorX=(doorLeft+doorRight)/2;
const vestibuleBack=exterior-11.85;
export const corridor=Object.freeze({
  wallNorth,exterior,doorZ,doorLeft,doorRight,doorX,doorHead:2.82,
  // Cross-passage into the west gallery, behind the walnut screen.
  rearPortal:{front:-6.805,back:-8.045,head:3.04},
  leafWidth:.98,travel:.93,
  firstTurn:{z:exterior-7.02,left:1.49,right:4.28,head:2.64,depth:.46},
  secondTurn:{z:exterior-9.13,left:2.28,right:doorRight+.08,head:2.72,depth:.53},
  nearHead:2.98,farHead:3.14,farLeft:1.74,farRight:doorRight+.19,vestibuleBack
});

// Continue the existing solid wall plan past the fixed sidelights. Leave only
// the clear opening between the parked leaves passable, also for automatic routes.
export function corridorObstacles(halfWidth){
  const {wallNorth,doorZ,doorX,travel,doorLeft,doorRight,firstTurn,secondTurn,
    farLeft,farRight,vestibuleBack}=corridor;
  const {foyerLeft,lowerWall,left,right,upperLeft,upperBack,top}=stairs;
  const rect=(left,right,front,back)=>({x:(left+right)/2,z:(front+back)/2,width:right-left,depth:front-back});
  const edge=Math.max(halfWidth,-upperLeft,stairs.upperRight)+.4;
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
    rect(-edge,upperLeft,top,upperBack),rect(stairs.upperRight,edge,top,upperBack),
    rect(-edge,edge,upperBack,upperBack-.20)
  ];
}

// Light the side walls from the recessed picture lights, leaving the two
// stone portals dimmer so the next bay remains visible through the glass.
function passageLighting({vestibuleWalls,passageStone,ceilingFinish,pull}){
  const {firstTurn,secondTurn,farLeft,farRight,nearHead,farHead,doorZ,vestibuleBack}=corridor;
  for(const finish of [vestibuleWalls,passageStone,ceilingFinish]){
    finish.normalScale.setScalar(finish===passageStone ? .28 : finish===ceilingFinish ? .58 : 1.04);
    finish.customProgramCacheKey=()=>"passage-"+finish.uuid;
    finish.onBeforeCompile=shader=>{
      mineralFinish(shader,finish===passageStone?"limestone":"plaster","passagePoint");
      shader.vertexShader="varying vec3 passagePoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\npassagePoint=(modelMatrix*vec4(position,1.)).xyz;");
      shader.fragmentShader=washGLSL+"varying vec3 passagePoint;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec3 p=passagePoint;
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 warmth=vec3(1.,.92,.79);
        bool tail=p.z<${secondTurn.z-.1};
        float head=tail?${farHead}:${nearHead};
        float flank=tail?min(p.x-${farLeft},${farRight}-p.x):min(p.x-${doorLeft},${doorRight}-p.x);
        float piers=min(abs(p.z - (${firstTurn.z}))-${firstTurn.depth/2},abs(p.z - (${secondTurn.z}))-${secondTurn.depth/2});
        float end=min(${doorZ}-p.z,p.z - (${vestibuleBack}));
        float corner=min(end,piers);
        float d=min(distance(p.xz,vec2(${firstTurn.left},${firstTurn.z-.09})),
                    distance(p.xz,vec2(${secondTurn.left},${secondTurn.z-.09})));
        float spill=(1.-smoothstep(.84,1.52,abs(p.y-1.36)))/(1.+19.*d*d);
        float ao=(.46+.54*smoothstep(.035,.46,p.y))*(.67+.33*smoothstep(0.,.56,max(flank,corner)));
        float shine=.31+1.22*spill;
        ${finish===vestibuleWalls?`
          float u=${doorZ}-p.z;
          vec3 facing=vec3(-N.z,N.y,abs(N.x));
          float hand=sign(N.x);
          float drop=head-.023-p.y;
          float lamps=2.24*wallWash(1.32-u,drop,.685,.20*hand,1.41,.846,facing)
                     +2.58*wallWash(3.62-u,drop,.685,-.31*hand,1.72,.704,facing)
                     +2.31*wallWash(5.92-u,drop,.685,-.13,1.26,.862,facing);
          // The entry receives large, cool reflected light from the atrium.
          float entry=exp(-.62*max(0.,u));
          float bounce=exp(-5.2*abs(head-.09-p.y));
          // The glass admits the lobby fill in the first bay. Beyond
          // the first reveal the downlights provide the local illumination.
          reflectedLight.directDiffuse*=.14+.56*entry;
          reflectedLight.indirectDiffuse*=.38+.40*entry;
          shine+=1.28*lamps+.24*bounce+.32*entry;
          warmth=mix(vec3(1.,.897,.752),vec3(.79,.89,1.),.72*entry);
          ao*=.47+.53*smoothstep(.0,.43,head-p.y);
          ao*=.72+.28*smoothstep(.01,.54,abs(p.z - (${firstTurn.z+.23})));
        `:finish===passageStone?`
          float edge=min(abs(p.z - (${firstTurn.z})),abs(p.z - (${secondTurn.z})));
          float side=abs(N.x);
          float underside=.52+.48*smoothstep(-1.,-.2,N.y);
          ao*=underside*(.55+.45*smoothstep(.0,.59,head-p.y));
          ao*=.68+.32*smoothstep(.0,.24,flank+.36*side);
          // The two recessed strips run up the left returns. Allow the
          // light to wrap around the bevel, then die away across the face.
          float inset=min(abs(p.x-${firstTurn.left})+abs(p.z-(${firstTurn.z}))*.47,
                          abs(p.x-${secondTurn.left})+abs(p.z-(${secondTurn.z}))*.47);
          float sconce=exp(-5.4*inset)*smoothstep(.03,.41,p.y)*smoothstep(.08,.66,head-p.y);
          float overhead=exp(-.92*abs(p.y-2.14)-.76*edge);
          reflectedLight.directDiffuse*=.15;
          reflectedLight.indirectDiffuse*=.39;
          shine+=.19+.92*overhead+.91*sconce;
          warmth=mix(vec3(1.,.91,.80),vec3(1.,.76,.48),min(1.,spill+sconce));
        `:`
          float track=p.z>${firstTurn.z+.22} ? ${(doorLeft+doorRight)/2-.33} : (tail?3.82:${(doorLeft+doorRight)/2+.18});
          ao=.48+.52*smoothstep(.0,.42,min(flank,corner));
          ao*=.74+.26*smoothstep(.066,.24,abs(p.x-track));
          shine+=.18+.31*exp(-2.5*abs(flank-.42));
        `}
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmth*shine;
        float glance=1.-abs(dot(N,normalize(cameraPosition-p)));
        reflectedLight.indirectSpecular+=warmth*shine*ao*(.003+.036*glance*glance);
        reflectedLight.indirectDiffuse*=ao;
        reflectedLight.directDiffuse*=ao;
      `);
    };
  }
  pull.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float streak=exp(-48.*(ray.x+.27)*(ray.x+.27))+.34*exp(-38.*(ray.x-.7)*(ray.x-.7));
      reflectedLight.indirectSpecular+=vec3(1.,.77,.5)*(.055+.46*streak+.095*smoothstep(-.8,.9,ray.y));
    `);
  };
}

// The glass remains parked alongside the fixed sidelights, including in reflections.
// Keep the frame, safety bands and pulls attached to their respective panes.
export function buildCorridorDoor(T,root,options){
  const {glass,metal,pull,frit,sensor,box,lightLens}=options;
  passageLighting(options);
  const {doorZ,doorX,doorLeft,doorRight,doorHead,leafWidth,travel}=corridor;
  if(box){
    // Slim wall washer trims and recessed lenses sit inside the soffit.
    const {firstTurn,nearHead}=corridor;
    for(const side of [-1,1]){
      const wall=side<0?doorLeft:doorRight;
      const length=doorZ-firstTurn.z-firstTurn.depth/2;
      box(metal,.028,.020,length,wall-side*.014,nearHead-.010,doorZ-length/2);
      box(pull,.009,.008,length,wall-side*.013,.064,doorZ-length/2);
      for(let n=0;n<3;n++){
        const x=wall-side*.685,z=doorZ-1.32-2.30*n;
        box(metal,.090,.018,.23,x,nearHead-.009,z);
        box(lightLens,.044,.003,.153,x-side*.008,nearHead-.019,z);
      }
      box(pull,.007,doorHead-.09,.007,doorX+side*(leafWidth+.013),doorHead/2,doorZ-.109);
      box(pull,.006,doorHead-.10,.008,wall-side*.033,doorHead/2,doorZ-.109);
    }
    // A flush brass lip protects the exposed front edges of both returns.
    for(const {left,right,head,z,depth} of [firstTurn,corridor.secondTurn]){
      for(const x of [left,right])box(pull,.006,head-.016,.004,x,head/2,z+depth/2+.027);
    }
    for(const z of [doorZ+.048,doorZ-.041,doorZ-.148])
      box(pull,doorRight-doorLeft,.004,.009,doorX,.013,z);
    box(pull,doorRight-doorLeft,.010,.007,doorX,doorHead-.062,doorZ+.069);
  }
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
    part(leaf,new T.BoxGeometry(leafWidth,.006,.007),pull,side*leafWidth/2,.050,.024);
    for(const z of [-.078,.078])
      part(leaf,new T.CapsuleGeometry(.014,.41,4,10),pull,side*.115,1.09,z);
    for(const y of [.935,1.245])
      part(leaf,new T.BoxGeometry(.022,.021,.156),pull,side*.115,y);
  }
  leaves[0].position.x=-travel;
  leaves[1].position.x=travel;
  return {hit,glass,assembly,slide:travel};
}
