// Manual movement in metres, independent of camera heading. All probes use
// the same short-step collision resolver as the final move, without entering
// a room, changing elevation or mutating the live camera.
const stride=.095, horizon=8;
const smooth=t=>t*t*(3-2*t);

export const turnKey=code=>code==="ArrowLeft" || code==="ArrowRight";
export const turnTap=.072;
export function turnRate(heldMs){
  return .32+1.08*smooth(Math.min(1,Math.max(0,heldMs/315)));
}

export function assistedStep(from,dx,dz,resolve,forward){
  const length=Math.hypot(dx,dz);
  if(!length)return {x:from.x,z:from.z};
  const ux=dx/length,uz=dz/length;
  let at=from;
  for(let i=1;i<=horizon;i++){
    const x=from.x+i*stride*ux,z=from.z+i*stride*uz;
    const probe=resolve(at,x,z);
    const ex=x-probe.x,ez=z-probe.z,miss=Math.hypot(ex,ez);
    if(miss<1e-6){at=probe;continue;}
    // Dampen only the component into the wall. Moving away from a wall
    // immediately restores the requested speed, even when backing out.
    const nx=ex/miss,nz=ez/miss,dot=ux*nx+uz*nz;
    if(dot<=0)break;
    const gap=Math.max(0,(probe.x-from.x)*nx+(probe.z-from.z)*nz);
    const brake=1-smooth(Math.min(1,gap/(horizon*stride)));
    let along=uz*nx-ux*nz;
    // A small angular error on a head-on approach should not produce a
    // continuous sideways drift. Preserve intentional diagonal input.
    if(Math.abs(along)<.035)along*=1-brake;
    // Missed a jamb or the end of a bench by a few centimetres? Favour
    // the open side only when there is one clear choice. Check a parallel
    // lane past the obstruction, then move normally through the real plan.
    if(forward && dot>.94 && brake>.01){
      const open=sign=>{
        const shift=.42*sign;
        let p={x:at.x-nz*shift,z:at.z+nx*shift};
        for(let j=0;j<3;j++){
          const a=p.x+stride*ux,b=p.z+stride*uz;
          p=resolve(p,a,b);
          if(Math.hypot(p.x-a,p.z-b)>1e-5)return false;
        }
        return true;
      };
      const bias=Number(open(1))-Number(open(-1));
      if(bias && along*bias>=-.06)along+=bias*brake*.64;
    }
    // Keep the last few centimetres responsive to short taps. The same
    // collision solver still clamps every substep at the actual wall.
    const into=dot*(1-.76*brake);
    const scale=length/Math.max(1,Math.hypot(into,along));
    dx=(nx*into-nz*along)*scale;
    dz=(nz*into+nx*along)*scale;
    break;
  }
  return resolve(from,from.x+dx,from.z+dz);
}
