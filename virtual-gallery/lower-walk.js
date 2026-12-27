import {supportedHeight} from "./walking-rhythm.js?v=atrium162";
import {lowerStairs as stair} from "./lower-stairs.js?v=walk120";
import {auditorium as hall} from "./arcade-plan.js?v=walk120";

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const radius=.25;
const lane=z=>z>=stair.back+radius && z<=stair.front-radius;
const junction={x:stair.right+.44,z:stair.z};
const stairFoot={x:stair.left-.52,z:stair.z};
export const below=({x,z})=>x<=stair.left || (x<junction.x && z>=stair.back && z<=stair.front);
export const lowerLevel=p=>supportedHeight(stair.start-p.x,stair);

// The lobby route solver knows about the upstairs gallery and the garden.
// Join it at the first landing only, with no shortcuts across foundations.
export function connectWalk(interior,plan){
  const originalStep=interior.constrainLobbyStep,originalRoute=interior.lobbyRoute;
  function room(){return plan().doors.find(d=>d.cinema);}
  const insideCinema=p=>p.x<plan().left;
  const aisleWidth=hall.aisle/2-radius;
  const wide=hall.width/2-radius;
  function step(x,z,u,v){
    const {left,right,front,back}=plan();
    if(x>right+radius && x<junction.x+.2 && lane(v) && u<junction.x+.08)
      return {x:u,z:v};
    if(x>=junction.x || (x>=stair.right+.18 && u>=stair.right+.18) || (x>right+radius && !below({x,z})))return originalStep(x,z,u,v);
    if(x>right+radius){
      return {x:u,z:clamp(v,stair.back+radius,stair.front-radius)};
    }
    if(x<=right+radius && x>right-radius){
      if(x<=right-radius+.13 && !lane(v))return {x:Math.min(u,right-radius),z:clamp(v,back+radius,front-radius)};
      return {x:u,z:clamp(v,stair.back+radius,stair.front-radius)};
    }
    const film=room();
    if(film && u<left+radius){
      const along=left-u,dz=v-film.z,was=left-x;
      if(was<=-radius && Math.abs(dz)>aisleWidth)
        return {x:left+radius,z:clamp(v,back+radius,front-radius)};
      // A short acoustic reveal, rear cross aisle and central aisle.
      if(along<.72 || (along>hall.backRow-.75 && along<hall.frontRow+.75)){
        if(Math.abs(z-film.z)>aisleWidth){
          u=left-clamp(along,.72,hall.backRow-.75);
        } else v=film.z+clamp(dz,-aisleWidth,aisleWidth);
      }
      return {x:Math.max(left-7.4,u),z:clamp(v,film.z-wide,film.z+wide)};
    }
    return {x:clamp(u,left+radius,lane(v)?right+radius:right-radius),z:clamp(v,back+radius,front-radius)};
  }
  function path(from){
    const {left,right}=plan(),list=[];
    if(insideCinema(from)){
      const film=room();
      if(!film)return null;
      list.push({x:left-1.54,z:film.z},{x:left+.51,z:film.z});
    }
    if(from.x<=right)list.push(stairFoot);
    return list;
  }
  function route(a,b){
    const lo=below(a),hi=below(b);
    if(!lo&&!hi)return originalRoute(a,b);
    if(!lo)return route(b,a)?.reverse() ?? null;
    if(hi){
      if(insideCinema(a)&&insideCinema(b)){
        const x=plan().left-1.54;
        if(Math.abs(a.z-b.z)<.001||Math.min(a.x,b.x)>plan().left-hall.backRow+.75)return [];
        return [{x,z:room().z}];
      }
      const p=path(a),q=path(b);
      if(!p||!q)return null;
      if(p.at(-1)===stairFoot && q.at(-1)===stairFoot){p.pop();q.pop();}
      return p.concat(q.reverse());
    }
    const first=path(a),last=originalRoute(junction,b);
    return first && last ? [...first,junction,...last] : null;
  }
  interior.constrainLobbyStep=step;
  interior.lobbyRoute=route;
  return {
    // Touch targets and keyboard movement share the same door widths.
    project(point){
      const {left,right,front,back}=plan(),{x,z}=point;
      if(x<left && room()){
        const width=left-x>hall.backRow-.75||left-x<.72?aisleWidth:wide;
        return {x:Math.max(left-7.35,x),z:room().z+clamp(z-room().z,-width,width)};
      }
      if(x<=right)return {x:clamp(x,left+radius,right-radius),z:clamp(z,back+radius,front-radius)};
      return {x,z:clamp(z,stair.back+radius,stair.front-radius)};
    },
    crossing(p,dx){
      const {left,doors}=plan();
      if(p.x<left)return p.x<=left-7.32 && dx<0?room():null;
      return doors.find(d=>!d.cinema && d.side*dx>0 && (d.x-p.x)*d.side<.33 && Math.abs(p.z-d.z)<.83);
    }
  };
}
