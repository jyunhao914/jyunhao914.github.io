// North slope in garden metres. Each shelf is shared by the terrain,
// the trees bordering its clearing and the animal standing on it.
export const ridge={id:"brachiosaurus",label:"腕龍",voice:"giant",
  x:0,z:-83,y:5.55,length:24,height:14.8,shelf:4,depth:3,angle:-.24,pitch:.23};
export const herd=[
  {id:"tyrannosaurus",label:"暴龍",voice:"hunter",x:-19,z:-87,y:6.1,length:12.4,height:4.6,turn:-.22,angle:.26,pitch:.22},
  {id:"triceratops",label:"三角龍",voice:"grazer",x:1.2,z:-70.6,y:2.45,length:8.6,height:3.4,turn:Math.PI+.19,angle:-.16,pitch:.18},
  {id:"stegosaurus",label:"劍龍",voice:"grazer",x:14,z:-73.4,y:3.2,length:9.2,height:4.2,turn:-.13,angle:.19,pitch:.17},
  {id:"parasaurolophus",label:"副櫛龍",voice:"crest",x:16,z:-86,y:6.4,length:10,height:4.3,turn:Math.PI+.22,angle:-.19,pitch:.24},
  {id:"ankylosaurus",label:"甲龍",voice:"grazer",x:-11.5,z:-73.4,y:3.75,length:8.3,height:2.3,turn:-.35,angle:.05,pitch:.26},
  {id:"dilophosaurus",label:"雙脊龍",voice:"hunter",x:28,z:-79.4,y:4.6,length:6.8,height:2.55,turn:Math.PI+.32,angle:-.16,pitch:.17},
  {id:"deinonychus",label:"恐爪龍",voice:"wing",x:-26.6,z:-77.4,y:3.6,length:3.4,height:1.35,turn:-.4,angle:.28,pitch:.19}
];
const clearings=[ridge,...herd];
export function slope(x,z,h){
  if(z> -63||z< -97||Math.abs(x)>38)return h;
  for(const a of clearings){
    const dx=Math.max(0,Math.abs(x-a.x)-(a.shelf??a.length*.28));
    const dz=Math.max(0,Math.abs(z-a.z)-(a.depth??2.2));
    const r=Math.min(1,Math.sqrt(dx*dx+dz*dz)/(a===ridge?6:5));
    h+=(a.y-h)*(1-r*r*(3-2*r));
  }
  return h;
}
export function inClearing(x,z){
  return z< -64 && z> -92 && clearings.some(a=>
    Math.abs(x-a.x)<a.length*.5+1.3 && z-a.z> -2.4 && z-a.z<(a===ridge?6.5:5.3));
}

// Keep the tall canopy between habitats. Along the viewing corridors
// let shorter saplings and understory plants frame the larger animals.
export function verge(x,z){
  if(z> -58||z< -84)return false;
  return herd.some(a=>{
    const front=z-a.z;
    if(front<3||front>a.length*1.6+3)return false;
    const centre=a.x+Math.sin(a.angle)*front;
    return Math.abs(x-centre)<a.length*.52+2.9;
  });
}
