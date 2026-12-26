// North slope in garden metres. Each trail starts on the near edge of
// a meadow. Separate feeding routes leave the trees between herds intact.
export const ridge={id:"brachiosaurus",label:"腕龍",voice:"giant",
  x:0,z:-86,y:6.45,length:24,height:14.8,angle:-.24,pitch:.23,
  stride:2.9,speed:1.07,reach:14.8,young:[.53],start:-4.6,
  trail:[[0,-86],[7,-86.8],[10,-93],[6.8,-100],[-1,-101],[-9,-99],[-10.5,-92],[-6,-86.8]]};
export const herd=[
  {id:"tyrannosaurus",label:"暴龍",voice:"hunter",x:-24,z:-86,length:12.4,height:4.9,angle:.26,pitch:.22,
    stride:3.3,speed:1.28,start:-2.8,trail:[[-24,-86],[-19,-87],[-17.9,-92],[-22,-98],[-29,-99],[-33,-94],[-32,-88]]},
  {id:"triceratops",label:"三角龍",voice:"grazer",x:1.2,z:-69.4,length:8.6,height:3.4,angle:-.16,pitch:.18,
    stride:1.7,speed:.84,reach:3.7,young:[.6,.44],start:-1.3,
    trail:[[1.2,-69.4],[-3.8,-70.3],[-5,-74.7],[-2.5,-77.7],[3.2,-78.6],[6,-75.6],[5.3,-71.4]]},
  {id:"stegosaurus",label:"劍龍",voice:"grazer",x:15,z:-72,length:9.2,height:4.2,angle:.19,pitch:.17,
    stride:1.54,speed:.76,reach:3.35,young:[.55],start:-5.5,
    trail:[[15,-72],[19,-71.4],[21,-74.2],[19.5,-78.7],[14,-80],[10.3,-77.7],[11,-73.9]]},
  {id:"parasaurolophus",label:"副櫛龍",voice:"crest",x:23,z:-86,length:10,height:4.4,angle:-.19,pitch:.24,
    stride:2.55,speed:1.21,reach:3.85,young:[.76,.52],start:-8.9,
    trail:[[23,-86],[18,-87.6],[17.7,-94.6],[22.4,-99.5],[29,-98],[31,-93],[28.1,-87.7]]},
  {id:"ankylosaurus",label:"甲龍",voice:"grazer",x:-14,z:-71,length:8.3,height:2.3,angle:.05,pitch:.26,
    stride:1.32,speed:.65,reach:2.96,young:[.51],start:-.35,
    trail:[[-14,-71],[-10.5,-71.5],[-9.6,-75.4],[-12,-79],[-17.6,-79.1],[-19.4,-75.9],[-18.6,-72.6]]},
  {id:"dilophosaurus",label:"雙脊龍",voice:"hunter",x:29,z:-72,length:6.8,height:2.65,angle:-.16,pitch:.2,
    stride:1.96,speed:1.08,young:[.82],start:-6.2,
    trail:[[29,-72],[25.7,-73.4],[25.1,-78.4],[28,-81],[33.7,-79.4],[35,-74.8]]},
  {id:"deinonychus",label:"恐爪龍",voice:"wing",x:-27,z:-73,length:3.4,height:1.35,angle:.28,pitch:.21,
    stride:1.1,speed:1.16,young:[.93,.79],start:-5.5,
    trail:[[-27,-73],[-23.8,-75.4],[-24,-79.7],[-29,-81],[-33.8,-78.8],[-33,-74.6]]}
];

const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
// Continuous terraces. Sampled again at each foot, including on a turn.
// Two former bends of the same river, at successive terrace heights.
// The signed bank distance is also used for gravel, ferns and riparian reeds.
export const backwater=[
  {west:-37,east:36,level:7.08,centre:x=>-103.55+1.65*Math.sin(x*.22)+.62*Math.cos(x*.42),width:x=>2.08+.94*Math.cos(x*.33)+.56*Math.sin(x*.66)},
  {west:-25,east:17,level:5.56,centre:x=>-81.67+1.15*Math.sin(x*.32)+.54*Math.cos(x*.54),width:x=>1.25+.45*Math.cos(x*.32)+.65*Math.sin(x*.46)}
];
export function riverBank(channel,x,z){
  const edge=Math.abs(z-channel.centre(x))-channel.width(x);
  const end=Math.max(channel.west-x,x-channel.east);
  return Math.max(edge,end)+.22*Math.sin(1.58*x+.81*z)+.13*Math.sin(.98*x-2.14*z);
}

export function slope(x,z,h){
  if(z> -62||z< -117||Math.abs(x)>49)return h;
  const w=smooth((-62-z)/5)*smooth((z+117)/11)*smooth((49-Math.abs(x))/10);
  const rise=2.65+3.68*smooth((-74-z)/10.6)+1.32*smooth((-90-z)/16);
  const relief=.35*Math.sin(.18*x-.1*z)+.29*Math.sin(.23*z+.048*x)+.11*Math.cos(.31*x-.19*z);
  const hummocks=.106*Math.sin(.62*x+1.13*z)+.061*Math.cos(1.31*x-.87*z);
  const knoll=smooth((-z-99)*.13)*(1.51+.84*Math.cos(x*.33))+
    smooth((Math.abs(x)-30)*.086)*(.91+.84*Math.cos(z*.44));
  let altitude=rise+relief+hummocks+knoll;
  for(const channel of backwater){
    if(x<channel.west-4||x>channel.east+4||Math.abs(z-channel.centre(x))>8)continue;
    const d=riverBank(channel,x,z);
    const bank=channel.level+Math.max(-.54,Math.min(.47,d*.32))+.042*Math.cos(1.24*x+z);
    altitude+=(bank-altitude)*(1-smooth((d-.86)/3.12));
  }
  return h+(altitude-h)*w;
}
export function inClearing(x,z){
  if(z> -66||z< -106||Math.abs(x)>40)return false;
  return !(z< -83 && Math.abs(Math.abs(x)-14)<1.1 && z> -96);
}
export function verge(x,z){
  return z< -58&&z>=-66&&Math.abs(x)<38;
}
