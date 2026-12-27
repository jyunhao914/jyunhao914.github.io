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
  ["doves","鴿舍與麻雀",[3.7,1.38,18.7],[1.6,1.23,15.15]],
  ["eagle","鷹",[0,20,11],[0,18,7]],
  ["butterfly","蝴蝶",[-.45,1.38,8.64],[1.04,.87,8.2]],
  ["dragonfly","蜻蜓",[18.81,1.52,-26.4],[20.86,.87,-26.25]],
  ["beetles","獨角仙與鍬形蟲",[17.10,1.36,-26.45],[16.79,1.09,-26.56]]
];
// Use the same species identifiers as the observation menu. A shared
// link follows the live animal, even after it has moved from the trailhead.
const viewpoints=new Set(["campus","roof","stream","pavilions","ridge","forecourt","highlands","pteranodon",ridge.id,
  ...herd.map(site=>site.id),...gardenStops.map(([key])=>key)]);
export const isGardenView=id=>viewpoints.has(id);
