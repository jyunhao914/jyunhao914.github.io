// Coordinates are in metres. Indoor walls use the lobby origin, exterior
// footprints use the threshold as their origin. Test the open segment so
// grazing a corner or standing at a jamb does not count as a wall crossing.
function blocked(walls,x,y,z,tx,ty,tz){
  const dx=tx-x,dz=tz-z;
  for(const wall of walls){
    const left=wall.x-wall.width*.5,right=wall.x+wall.width*.5;
    const back=wall.z-wall.depth*.5,front=wall.z+wall.depth*.5;
    if(Math.max(x,tx)<=left || Math.min(x,tx)>=right ||
       Math.max(z,tz)<=back || Math.min(z,tz)>=front)continue;
    const enter=Math.max(0,dx ? ((dx>0?left:right)-x)/dx : 0,dz ? ((dz>0?back:front)-z)/dz : 0);
    const exit=Math.min(1,dx ? ((dx>0?right:left)-x)/dx : 1,dz ? ((dz>0?front:back)-z)/dz : 1);
    if(exit>enter+.0001 && (!wall.height || y+(ty-y)*(ty<y?exit:enter)<wall.height))return true;
  }
  return false;
}

function smooth(x){
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}

export function buildingAcoustics(door,walls,exterior){
  const half=door.width/2;
  return {
    throughWall(a,b){return blocked(walls,a.x,a.y,a.z,b.x,b.y,b.z);},
    // Music and the outdoor field overlap in the doorway. Keep the
    // loudspeaker audible just beyond the moving leaves, never through
    // a side wall, on a flyover, or at the back of the building.
    speakerPath(eye,open,inside){
      const z=eye.z-door.z;
      if(inside)return 1-.5*smooth((z+2.4)/2.4);
      if(z<0 || z>=3.6)return 0;
      const side=Math.max(0,Math.abs(eye.x-door.x)-half);
      return .5*open*(1-smooth(Math.hypot(z,side*2)/3.6));
    },
    // Keep a diffuse return while a direct line to the open doorway is
    // available. Walking past a side panel or around an internal pier
    // attenuates the direct path before the doors finish sliding shut.
    entrance(eye,open,lower){
      const depth=Math.max(0,door.z-eye.z),offset=Math.abs(eye.x-door.x);
      const distance=Math.hypot(depth,Math.max(0,offset-half));
      const jamb=Math.min(half,Math.max(-half,eye.x-door.x));
      const partition=blocked(walls,eye.x,eye.y,eye.z,door.x+jamb,1.6,door.z);
      const side=1-.83*smooth((offset-half+.12)/1.25);
      const clear=(partition ? .13 : 1)*side*open;
      const range=1/(1+.245*distance);
      const reach=lower?0:1-smooth((distance-10)/7);
      const gain=reach*range*(.12+.88*clear);
      const cutoff=420+reach*range*(740+16840*clear*range);
      // Pan and room reflections build up over the first steps indoors.
      return {gain,cutoff,depth,open,enclosure:smooth(depth/1.5)};
    },
    // Test each source separately. A jet on the far side of the museum
    // must not sound as loud as the one visible through the front doors.
    transmission(x,y,z,sx,sy,sz,entry){
      if(!entry)return blocked(exterior,x,y,z,sx,sy,sz) ? .08 : 1;
      const {depth,open}=entry;
      if(sz<=0)return .095;
      const crossing=x+(sx-x)*depth/(sz+depth);
      const edge=Math.abs(crossing)-half*open;
      const indirect=smooth((edge+.16)/.68)*smooth(depth/.6);
      return 1-.71*indirect;
    }
  };
}
