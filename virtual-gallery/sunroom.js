import {sunroomGarden} from "./sunroom-garden.js?v=sun181";
import {sunroomLounge} from "./sunroom-lounge.js?v=sun181";

// The roof and wall are cut in architecture.js. The reveal, mullions and
// shadow projection below all take dimensions from that same opening.
export function buildSunroom(T,scene,bay,texture,climate,outside,illuminate){
  const {w,l,height:h,x,z,side,span,head,panes,roofX:cx,roofZ:cz,roofWidth:rw,roofDepth:rd,rows}=bay;
  const mouldings=[],lights=[];
  function bar(width,height,depth,u,v,t,color=0xfbf6e9){
    mouldings.push([width,height,depth,u,v,t,color]);
  }
  function batch(pieces,geometry,material,name){
    if(!pieces.length)return;
    const mesh=new T.InstancedMesh(geometry,material,pieces.length);
    const matrix=new T.Matrix4();
    pieces.forEach(([dx,dy,dz,u,v,t,tint],i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(dx,dy,dz).setPosition(u,v,t));
      mesh.setColorAt(i,new T.Color(tint));
    });
    mesh.name=name;
    scene.add(mesh);
  }
  const plane=(width,height,u,v,t,mat,roof=false)=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);
    mesh.position.set(u,v,t);
    if(roof)mesh.rotation.x=Math.PI/2;else mesh.rotation.y=-side*Math.PI/2;
    mesh.name="sunroom-glazing";
    scene.add(mesh);
    return mesh;
  };
  // A profiled plaster cornice with shadow reveals. Terminate the end
  // returns against the side pieces rather than overlapping at each corner.
  for(const [reach,rise,tone] of [[.09,.207,0xd5c9b6],[.12,.182,0xfffcf4],[.15,.154,0xe4dcd0],
    [.185,.12,0xfefbef],[.216,.092,0xd8cbb8],[.242,.077,0xfffbf2]]){
    const y=h-(rise+.056)/2;
    for(const sign of [-1,1]){
      bar(reach,rise-.056,2*l-.116,sign*(w-.058-reach/2),y,0,tone);
      bar(2*(w-.058-reach),rise-.056,reach,0,y,sign*(l-.058-reach/2),tone);
    }
  }
  const n=Math.min(60,Math.ceil(l*2/2.08));
  for(const sign of [-1,1])for(let i=0;i<n;i++){
    const px=sign*(w-.63),pz=l*((2*i+1)/n-1);
    if(rw && Math.abs(px-cx)<rw/2+.22 && Math.abs(pz-cz)<rd/2+.22)continue;
    lights.push([.132,.013,.132,px,h-.066,pz,0x948672],[.102,.015,.102,px,h-.069,pz,0x453625],
      [.073,.015,.073,px,h-.071,pz,0xffe7b3]);
  }
  if(span){
    const mid=(head+.102)/2,high=head-.102;
    const glass=new T.MeshStandardMaterial({color:0xc7e2ed,roughness:.14,transparent:true,
      opacity:.08,depthWrite:false,side:T.DoubleSide});
    climate.glass(glass,false,false,span,high);
    plane(span,high,x,mid,z,glass);
    for(const a of [-1,1]){
      bar(.194,high+.15,.105,x,mid,z+a*span/2);
      bar(.164,.095,span,x,mid+a*high/2,z);
      bar(.024,high+.26,.065,x-side*.073,mid,z+a*(span/2+.085),0xe3dacc);
    }
    // Deep frames, a narrower transom rail and paired brass pulls.
    for(let i=0;i<=panes;i++){
      const p=z+span*(i/panes-.5);
      bar(.122,high,.075,x-side*.026,mid,p);
      bar(.019,high,.048,x-side*.092,mid,p,0xe2dccf);
      bar(.016,high,.013,x-side*.085,mid,p+.033,0xafa797);
    }
    bar(.102,.071,span,x,head-.59,z);
    bar(.034,.025,span,x-side*.066,head-.63,z,0xd2c2af);
    const centre=z+span*(Math.floor(panes/2)/panes-.5);
    for(const a of [-1,1]){
      const p=centre+a*.044;
      bar(.021,.38,.024,x-side*.154,1.01,p,0x765537);
      for(const v of [.835,1.185])bar(.095,.021,.023,x-side*.112,v,p,0x9c7f58);
    }
    const landscape=new T.MeshBasicMaterial({map:texture("study-garden-detail.webp",true,1,1,"study-garden-preview.webp")});
    // Wrap a single panorama around the planting bed. The returns share
    // UVs with the back, so oblique views never show a seam or a second sky.
    climate.landscape(landscape,true);outside.push(landscape);
    const reach=span/2+2.25,run=3.52,top=head+1.55;
    const surround=new T.PlaneGeometry(1,1,3,1);
    const {position,uv}=surround.attributes;
    for(let i=0;i<8;i++){
      const j=i%4;
      position.setXYZ(i,x+side*[.01,run,run,.01][j],i<4?top:-.18,z-side*[reach,reach,-reach,-reach][j]);
      uv.setXY(i,[0,run,run+2*reach,2*(run+reach)][j]/(2*(run+reach)),i<4?1:.22);
    }
    const garden=new T.Mesh(surround,landscape);
    garden.name="sunroom-garden";
    scene.add(garden);
    bar(3.58,.1,span+4.54,x+side*1.8,-.055,z,0x38422b);
    for(let i=0;i<panes*2;i++)bar(.52,.04,span/(2*panes)-.009,x+side*.31,.016,z+span*((i+.5)/(2*panes)-.5),0xd4c5ac);
  }
  if(rw){
    // Keep the sky outside the tree canopy so the leaves have real parallax.
    const sky=new T.MeshStandardMaterial({color:0xbcd6e7,roughness:1});
    climate.glass(sky,true,false,96,96);
    plane(96,96,cx,h+3.75,cz,sky,true);
    const pane=new T.MeshStandardMaterial({color:0xd3eeff,roughness:.11,transparent:true,
      opacity:.057,depthWrite:false,side:T.DoubleSide});
    plane(rw,rd,cx,h+.118,cz,pane,true);
    for(const a of [-1,1]){
      bar(.135,.29,rd+.12,cx+a*rw/2,h+.039,cz);
      bar(rw-.135,.29,.135,cx,h+.039,cz+a*rd/2);
      bar(.11,.031,rd+.46,cx+a*(rw/2+.13),h-.074,cz,0xfdf9ec);
      bar(rw+.15,.031,.11,cx,h-.074,cz+a*(rd/2+.13),0xfdf9ec);
    }
    bar(.088,.167,rd,cx,h+.036,cz);
    for(let i=1;i<rows;i++){
      const p=cz+rd*(i/rows-.5);
      bar(rw,.117,.075,cx,h+.058,p);
      bar(rw,.025,.095,cx,h+.003,p,0xe8e2d7);
    }
  }
  batch(mouldings,new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.64}),"sunroom-joinery");
  batch(lights,new T.CylinderGeometry(.5,.5,1,16),new T.MeshBasicMaterial(),"sunroom-downlights");
  const update=sunroomGarden(T,scene,{texture,...bay});
  const solids=bay.lounge?sunroomLounge(T,scene,{texture,...bay.lounge}):[];
  if(solids.length)solids[0].parent.traverse(m=>{if(m.isMesh)illuminate(m.material);});
  return {update,solids,rug:solids[0]?.parent.getObjectByName("sunroom-jute")};
}

// Ray positions are in room metres. Use the same pane layout on plaster,
// satin boards, paper and furniture, including the grazing-angle penumbra.
export function sunroomLight(bay){
  const {x,z,height,side,span,head,panes,roofX,roofZ,roofWidth,roofDepth,rows}=bay;
  const f=n=>"("+n.toFixed(5)+")";
  function project(roof){
    const width=roof?roofWidth:span,h=roof?roofDepth:head-.102;
    if(!width)return "";
    const center=roof?[roofX,height+.23,roofZ]:[x+side*.6,head*.54,z];
    const uv=roof?[roofX,roofZ]:[z,(head+.102)/2];
    const axis=roof?"xz":"zy";
    return `{
      float facing=${roof?"sunDir.y":f(side)+"*sunDir.x"};
      float dist=${roof?f(height+.05)+"-roomPoint.y":"("+f(x)+"-roomPoint.x)*"+f(side)};
      dist/=max(.055,facing);
      vec2 hit=roomPoint.${axis}+sunDir.${axis}*dist-vec2(${uv.map(f)});
      vec2 dims=vec2(${f(width/2)},${f(h/2)});
      vec2 margin=dims-abs(hit);
      float pitch=${f(roof?h/rows:width/panes)};
      float rail=abs(mod(hit.${roof?"y":"x"}+dims.${roof?"y":"x"}+.5*pitch,pitch)-.5*pitch);
      float bars=min(rail,abs(${roof?"hit.x":"hit.y-dims.y+.59"}));
      float blur=.006+.005*dist+.45*fwidth(bars);
      float frame=smoothstep(.055-blur,.055+blur,min(margin.x,margin.y))*smoothstep(.041-blur,.041+blur,bars);
      vec2 gust=outdoorWind.xy*(.082*outdoorWind.z*sin(dot(hit,vec2(.77,.95))-outdoorWind.w*1.91));
      float leaves=texture2D(studyLeafMask,vec2(.44,.51)+.112*(hit-gust)).r;
      beam+=frame*(.16+.84*leaves)*smoothstep(.055,.16,facing);
      vec3 delta=vec3(${center.map(f)})-roomPoint;
      patioBounce+=max(0.,dot(worldNormal,normalize(delta)))*${f(roof?width*h*.74:width)}/(6.+dot(delta,delta));
    }`;
  }
  return `
    float beam=0.,patioBounce=0.;
    ${project(true)}
    ${project(false)}
    vec3 daylightTerm=sunRGB*sunLevel*beam*max(0.,dot(worldNormal,sunDir))*3.55+
      windowRGB*skyLevel*min(patioBounce,1.5)*.68;
  `;
}
