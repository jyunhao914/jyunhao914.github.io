import {roost} from "./dovecote-site.js?v=meadow177";
import {manorPlaces} from "./manor-plan.js?v=estate174";
import {ridge,herd} from "./ridge-habitat.js?v=light138";
// Landing points on the paths. The smaller wildlife also has a close
// camera position independent of the visitor's normal eye height.
export const gardenStops=[
  ["fountain","噴泉池畔",[-4.74,1.29,10.39],[-7.27,.72,8.47]],
  ["karesansui","枯山水石庭",[2.08,1.04,7.03],[5.52,.34,8.17]],
  ["courtyard","北側庭院",[-3,1.56,-58.7],[-1,3.4,-49.35]],
  ["westcourt","西側格柵",[-17.5,1.6,-20.25],[-13.16,2.09,-17.35]],
  ["sports","運動中心",[-17.89,2.06,-4.4],[-27,2.7,-7]],
  ["glasshouse","室內花園",[-26.64,1.57,-36],[-38,1.18,-36]],
  ["flowers","戶外花園",[30,1.68,-24.47],[38,.8,-24.5]],
  ["cherry","櫻花步道",[22,1.54,6.12],[36,2.21,6]],
  ["cypress","落羽松水池",[36.5,1.6,3.24],[40,1.63,-4.2]],
  ["plum","梅花園",[31,1.53,-33],[38,1.77,-33]],
  ["gold","黃花風鈴木步道",[22,1.58,-46],[33,2.13,-46]],
  ["orchard","果園",[69,1.57,3.28],[65.55,1.53,1]],
  ["deer","梅花鹿",[36.25,1.4,-9.38],[38,.9,-14]],
  ["tabby","前庭橘貓",[-.44,.5,12.32],[-2.18,.22,11.4]],
  ["silver","木橋灰貓",[18.34,.54,-25.1],[18,.22,-27]],
  ["scops","林間貓頭鷹",[10,1.76,19.1],[9.8,1.77,21.2]],
  ["doves","鴿舍與麻雀",[roost.x-4.78,1.75,roost.z+6.18],[roost.x-.06,1.15,roost.z+1.15]],
  ["eagle","鷹",[0,20,11],[0,18,7]],
  ["butterfly","蝴蝶",[-.45,1.38,8.64],[1.04,.87,8.2]],
  ["dragonfly","蜻蜓",[18.81,1.52,-26.4],[20.86,.87,-26.25]],
  ["beetles","獨角仙與鍬形蟲",[17.10,1.36,-26.45],[16.79,1.09,-26.56]]
];
// Use the same species identifiers as the observation menu. A shared
// link follows the live animal, even after it has moved from the trailhead.
export const aerialViews=[
  {id:"campus",label:"全園",x:-.7,y:1.95,z:-20.6,angle:.69,pitch:.72},
  {id:"forecourt",label:"前庭水景",x:-.5,y:1.28,z:6,angle:-.47,pitch:.68,radius:24},
  {id:"stream",label:"溪橋茶亭",x:17.7,y:.8,z:-25,angle:-.78,pitch:.94,radius:18},
  {id:"roof",label:"二樓天窗",x:-.74,y:5.1,z:-43.3,angle:2.58,pitch:.68,radius:23},
  {id:"highlands",label:"山林與展館",x:0,y:7.75,z:-24,angle:.017,pitch:.106,radius:59.34},
  {id:"mountain",label:"後山全景",x:-64,y:28,z:-71,angle:1.23,pitch:.38,radius:98},
  {id:"estate",label:"莊園鳥瞰",x:118,y:2,z:-17,angle:-.15,pitch:.68,radius:65},
  {id:"boulevard",label:"大門鳥瞰",x:-2.37,y:1.5,z:35.7,angle:.4,pitch:.42,radius:32},
  {id:"ridge",label:"史前山林",x:0,y:10.6,z:-84,angle:-.16,pitch:.4,radius:51},
  {id:"pavilions",label:"運動中心與溫室",x:-39,y:4,z:-22,angle:.8075,pitch:.393,radius:44.934},
  {id:"arrival",label:"前庭上空",x:0,y:3.8,z:3.5,angle:-.105,pitch:.211,radius:28}
];
const north=-61.08,south=-56.26;
export const lookout={
  eye:[0,1.6,-56.92],target:[0,5.2,-83],
  deck:{x:0,z:(south+north)/2,width:9.6,depth:south-north,north},
  contains:(x,z)=>Math.abs(x)<=4.8 && z>=north && z<=south
};
// A mountain stop is a place to stand, not an orbit target. Heights of
// the eye are relative to the timber deck, targets are absolute metres.
export const mountainViews=new Map([
  ["summit","後山觀景台",[-78.18,1.6,-75.24],[0,9,-17]],
  ["cloudsea","雲海群峰",[-84.9,1.6,-84.4],[-112,65,-248]],
  ["highway","山谷公路",[-87.54,1.6,-84.4],[-183,28,-160]],
  ["falls","瀑布觀景台",[-51.7,1.6,-71.12],[-68,20.45,-67]],
  ["creek","山澗溪流",[-50.65,1.6,-63],[-54,9.4,-62]],
  ["trail","後山登山口",[-19,1.6,-46.7],[-48,3,-46.7]]
].map(([id,label,eye,target])=>[id,{id,label,eye,target}]));
export const gateViews=new Map([
  ["gate","園區大門",[-2.37,1.6,38.18],[-2.37,2.07,30.5]],
  ["street","門外街景",[1.35,1.6,36.96],[-13.5,1.56,46.4]]
].map(([id,label,eye,target])=>[id,{id,label,eye,target}]));
export const walkingViews=new Map([...mountainViews,...gateViews,...manorPlaces]);
export const reservePlaces=[
  ["ridge","恐龍區全景"],...[ridge,...herd].map(({id,label})=>[id,label]),["pteranodon","無齒翼龍"]
];
const reserveIds=new Set(reservePlaces.map(([id])=>id));
export const inReserve=id=>reserveIds.has(id);
const observations=[
  ...aerialViews.filter(view=>!inReserve(view.id)).map(({id,label})=>[id,id==="campus"?"全園鳥瞰":label]),
  ...gardenStops.map(([id,label])=>[id,label])
];
const viewpoints=new Set(observations.map(([id])=>id));
export const isGardenView=id=>viewpoints.has(id)||inReserve(id);
export const gardenPlaces=[...observations,...Array.from(walkingViews,([id,{label}])=>[id,label]),["grove","林間步道"],["fireflies","溪畔賞螢"],["ring","環館導覽"]];
