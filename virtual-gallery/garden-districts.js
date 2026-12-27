// Shared footprint for the lawns, woodland clearances and walking limits.
// Coordinates here and in the planting plans are relative to the museum sill.
const smooth=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x));
export function district(x,z){
  const east=Math.min(x-18,(101-x)*.23,(25-z)*.29,(z+59)*.38);
  const west=Math.min(-18-x,(69+x)*.29,(22-z)*.38,z+54);
  return smooth(Math.max(east,west)/4);
}
export function openPark(x,z){
  return Math.abs(x)<=26 && z>=-63 && z<=27 ||
    (x>26 && x<=81 || x< -26 && x>=-54) && z>=-49 && z<=10;
}
export function lakeRadius(x,z){
  const X=(x-40)/7.52,Z=(z+2)/4.37;
  return Math.hypot(X,Z)+.054*Math.sin(1.07*x+.46*z)+.034*Math.cos(1.95*z-.2*x);
}

// Surveyed in laying order so the timber and flagstone batches keep their UVs.
// Each bed supplies its own barrier. The lawn reaches the back of each bed.
const walkZ=-24.5,course=.69;
export const parterre={
  z:walkZ,left:31.2,length:18.6,course,halfWidth:1.5*course,
  aisles:[36.14,40.63,45.02],aisleWidth:1.066,step:.771,steps:3,
  plots:[-1,1].flatMap(side=>[[33.9,3.2],[38.4,3.25],[42.83,3.2],[47.2,3.12]]
    .map(([x,w])=>[x,walkZ+side*2.07,w,1.72]))
};
export function districtPath(x,z){
  if(x>=parterre.left && x<=parterre.left+parterre.length){
    const offset=Math.abs(z-parterre.z)-parterre.halfWidth;
    // Keep the same 25 mm joint allowance around the three short aisles.
    if(offset<.025 || offset<parterre.steps*parterre.step+.025 &&
      parterre.aisles.some(c=>Math.abs(x-c)<parterre.aisleWidth*.5+.025))return true;
  }
  return x>=19 && x<=70.3 && (Math.abs(z-6)<1.62||Math.abs(z+46)<1.62) ||
    z<6 && z> -46 && [30,51,69].some(c=>Math.abs(x-c)<1.24) ||
    Math.abs(z+33)<1.14 && x>=30 && x<=51 ||
    x<=-19 && x>=-28 && (Math.abs(z+7)<2.82||Math.abs(z+36)<2.23) ||
    x< -25 && x> -48 && Math.abs(z+36)<9;
}
