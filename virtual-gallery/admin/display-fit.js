import {mountSpec} from "../mount-spec.js?v=touch100";
import {resolveMount} from "./auto-mount.js?v=stairs115";

// Use the same public dimensions for the editor, labels and visitor view.
// The catalogue and the mount on any other exhibition remain untouched.
const dimensions=["frameWidth","mat","matLeft","matRight","matTop","matBottom","mirrorEnd",
  "headLength","tailLength","topBorder","bottomBorder","rodDiameter","linerWidth","matBevel"];
const round=n=>+n.toFixed(8);
export function resized(work,width,height){
  const item={...work,width:round(width),height:round(height)};
  if(work.autoMount){
    const ref=work.fitMount || {width:work.width,height:work.height};
    item.fitMount=item.width===ref.width?null:ref;
    return resolveMount(item);
  }
  const spec=mountSpec(work);
  const keys=["mat"];
  if(spec.isScroll)keys.push("topBorder","bottomBorder","rodDiameter");
  else if(spec.isHandscroll)keys.push("headLength","tailLength");
  else if(!spec.isBoard && !spec.isAlbum){
    if(spec.isMirror)keys.push("mirrorEnd");
    if(spec.frameWidth)keys.push("frameWidth");
    for(const key of ["matLeft","matRight","matTop","matBottom","linerWidth","matBevel"])
      if(work[key]!=null)keys.push(key);
  }
  // Keep an unrounded reference for repeated slider changes and 1:1 restoration.
  const ref=work.fitMount || {width:work.width,...Object.fromEntries(keys.map(k=>[k,spec[k]]))};
  const factor=Math.min(1,item.width/ref.width);
  for(const k of keys)if(ref[k]!=null)item[k]=round(Math.max(k==="rodDiameter" ? .01 : 0,ref[k]*factor));
  item.fitMount=item.width===ref.width ? null : ref;
  return item;
}

export function sizeChanges(before,after){
  if(before.width===after.width && before.height===after.height)return {};
  const delta={width:after.width,height:after.height};
  if(before.fitMount!==after.fitMount)delta.fitMount=after.fitMount;
  if(!after.autoMount){
    for(const k of dimensions)if(before[k]!==after[k])delta[k]=after[k];
  }
  return delta;
}

// Search the actual rotated, mounted envelope. Rod ends, album covers and
// automatic mounts need not scale linearly. Retain relative panel spacing.
export function shrinkToFit(group,anchor,test){
  let low=Math.max(...group.map(a=>.001/Math.min(a.width,a.height))),high=1,result;
  const index=group.indexOf(anchor);
  if(index<0 || !(low>0 && low<1))return;
  for(let i=0;i<18;i++){
    const factor=i===0 ? low : (low+high)/2;
    const items=group.map(a=>({...resized(a,a.width*factor,a.height*factor),
      x:anchor.x+(a.x-anchor.x)*factor,y:anchor.y+(a.y-anchor.y)*factor}));
    const target=test(items,items[index]);
    if(target){low=factor;result={items,target,factor};}
    else if(!i)return;
    else high=factor;
  }
  return result;
}
