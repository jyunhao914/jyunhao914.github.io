import {corridor} from "./lobby-corridor.js?v=stairs115";
import {stairs} from "./lobby-stairs.js?v=stairs115";

// Local U runs to the right when facing the wall. Y is always height above
// the finished floor. Origins are on the front surface, in lobby metres.
export const lobbyId="lobby";
const walls=[];
function face(name,wall,x,z,width,top=2.95,bottom=.22,retreat=4,yaw=wall*Math.PI/2,floor=0){
  walls.push({name,wall,x,z,width,top,bottom,retreat,yaw,floor});
}
// The slatted screen and the two recesses stand proud of the masonry.
// Keep the lower edges clear of glazing and the stone skirting. Benches can overlap the view.
face("迎賓木牆",0,-3.30,-4.427,4.44,2.83,.16);
face("西側凹牆",1,-5.581,-.54,4.54,2.84);
face("東側長椅牆",3,5.581,1.065,2.94,2.45,.16);
face("西側入口石牆",1,-5.70,3.96,3.47,2.56);
face("東側入口石牆",3,5.70,4.13,2.31,3.36);
face("西側窗下牆",1,-5.70,-3.78,1.02,2.70,.30,2.7);
face("東側轉角牆",3,5.70,-1.88,2.12,3.34);
face("入口西端柱",2,-5.52,5.90,.29,3.38,.28,2.6);
face("入口東端柱",2,5.52,5.90,.29,3.38,.28,2.6);
// The directory occupies the left pier. Its west return and the opposite
// pier are solid. The two jambs and the entire glazed opening stay clear.
face("導覽牌側牆",3,-.90,-3.40,.54,3,.28,3.4);
face("長廊入口右柱",0,5.34,-3.08,.61,3,.22,2.1);
face("長廊西牆・前段",1,.545,-4.50,1.38,3,.22,3.5);
face("長廊東牆・前段",3,5.70,-4.88,2.03,3,.22,3.5);
face("長廊西牆・中段",1,.42,-5.67,.65,3,.22,3.5);
face("長廊西柱",1,1.07,-6.40,.59,3,.22,3.3);
face("長廊東柱",3,4.825,-6.40,.59,3,.22,3.3);
face("長廊西柱・正面",0,.75,-6.055,.53,3,.22,2.1);
face("長廊西柱・背面",2,.75,-6.745,.53,3,.22,2.1);
face("長廊東柱・正面",0,5.23,-6.055,.68,3,.22,2.1);
face("長廊東柱・背面",2,5.23,-6.745,.68,3,.22,2.1);
face("長廊東牆・中段",3,5.40,-7.43,1.16,3,.22,3.5);
face("長廊西牆・後段",1,.575,-8.38,2.03,3,.22,3.5);
face("長廊東牆・後段",3,5.70,-8.72,1.03,3,.22,3.5);
face("迎賓背牆",2,-2.76,-4.745,5.44,2.90,.22,1.62);
face("後廊北牆",0,-2.48,-9.90,4.96,2.99,.22,1.68);
face("後廊東牆",3,.14,-7.31,4.75,3.22,.22,3.3);
face("後廊西牆・前段",1,-5.70,-5.70,1.42,3,.22,3.5);
face("後廊西牆・後段",1,-5.70,-8.11,1.99,3,.22,1.8);
// Use short tangent runs on both faces of the curved screen. The backing
// stands clear of the arc so that a flat wood frame cannot cut into the stone.
for(const [side,title] of [[1,"內側"],[-1,"外側"]]){
  for(const [t,part] of [[.32,"左段"],[.75,"右段"]]){
    const u=1-t;
    const [x,z]=[[-5.92,-4.91,-4.25,-3.57],[-6.67,-6.64,-7.02,-7.61]].map(([a,b,c,d])=>a*u**3+3*b*u*u*t+3*c*u*t*t+d*t**3);
    const yaw=Math.atan2(-(.03*u*u-.76*t*u-.59*t*t),1.01*u*u+1.32*u*t+.68*t*t)+(side<0?Math.PI:0);
    face("弧形隔牆・"+title+part,side>0?0:2,x+.23*Math.sin(yaw),z+.23*Math.cos(yaw),.88,2.36,.25,1.48,yaw);
  }
}
// Past the glass, the two stone reveals interrupt the walls. Keep the rail
// clear of the sliding leaves, skirting, returns, and perpendicular mounts.
{
  const {doorLeft,doorRight,doorZ,firstTurn,secondTurn,nearHead,farHead,
    farLeft,farRight}=corridor;
  function pair(part,left,right,front,back,head){
    const z=(front+back)/2,width=front-back,retreat=right-left-.54;
    face("玻璃門後・左牆"+part,1,left,z,width,head-.22,.22,retreat);
    face("玻璃門後・右牆"+part,3,right,z,width,head-.22,.22,retreat);
  }
  pair("前段",doorLeft,doorRight,doorZ-.72,firstTurn.z+firstTurn.depth/2+.27,nearHead);
  pair("中段",doorLeft,doorRight,firstTurn.z-firstTurn.depth/2-.20,
    secondTurn.z+secondTurn.depth/2+.20,nearHead);
  // Preserve the existing rail lengths and wall names when the stair foyer
  // replaces the old end wall. The two end rails flank the stair opening.
  const rear=secondTurn.z-secondTurn.depth/2-.22;
  pair("後段",farLeft,farRight,rear,rear-1.12,farHead);
  const {foyerLeft,foyerRight,left,right,lowerWall}=stairs;
  face("玻璃門後・端景牆",0,(foyerLeft+left)/2,lowerWall,1.45,farHead-.22,.22,2.6);
  face("玻璃門後・右側背牆",0,(right+foyerRight)/2,lowerWall,1.10,farHead-.22,.22,2.6);
}
{
  const {upperLeft,upperRight,upperBack,top,upperHead,rise,left}=stairs;
  const width=upperRight-upperLeft,depth=top-upperBack;
  function upper(name,wall,x,z,length){
    const retreat=(wall%2 ? width : depth)-.60;
    face("二樓・"+name,wall,x,z,length,upperHead-.25,.22,retreat,wall*Math.PI/2,rise);
  }
  upper("左牆",1,upperLeft,(top+upperBack)/2,depth-.80);
  upper("右牆",3,upperRight,(top+upperBack)/2,depth-.80);
  upper("端景牆",0,(upperLeft+upperRight)/2,upperBack,width-.80);
  upper("樓梯旁長牆",2,(upperLeft+left)/2,top,left-upperLeft-.80);
}
export const lobbyWalls=walls;
export const wallByName=new Map(walls.map(w=>[w.name,w]));
export function wallCaption(w){
  return w.name+"　"+Math.round(w.width*100)+" × "+Math.round((w.top-w.bottom)*100)+" cm";
}
export const wallPoint=(w,u,y,out=0)=>({
  x:w.x+Math.cos(w.yaw)*u+Math.sin(w.yaw)*out,y:y+(w.floor||0),
  z:w.z-Math.sin(w.yaw)*u+Math.cos(w.yaw)*out
});
