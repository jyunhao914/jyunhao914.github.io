// Mean scan colour normalises the grain independently of the chosen stain.
// Scans run either down the image or across it. Turn all three maps together.
export const veneers={
  "白橡木":{id:"white_oak_veneer",mean:"#907962",vertical:true,span:.5},
  "胡桃木":{id:"walnut_veneer",mean:"#8a6951",vertical:true,span:.82},
  "梣木":{id:"ash_veneer",mean:"#ac947d",span:1},
  "柚木":{id:"teak_veneer",mean:"#af8257",span:1},
  "櫻桃木":{id:"cherry_veneer",mean:"#e0b084",span:1},
  "白楓木":{id:"white_maple_veneer",mean:"#e3d4b9",span:1},
  "玫瑰木":{id:"rosewood_veneer_02",mean:"#b37956",span:1}
};

// Length along the rail and the pitch across it are independent. Keep the
// selected species even when choosing a finer or broader cut.
export function grainTile(spec){
  const {span}=veneers[spec.woodSpecies];
  const cut=spec.surfaceCover==="包膜" ? 1 : spec.railTexture==="細直木紋" ? .55 : spec.railTexture==="寬木紋" ? 1.65 : 1;
  return [span*spec.railScale,span*cut/spec.grainDensity];
}

export function railColor({frameColor,frameAge}){
  if(!frameAge)return frameColor;
  const tint=[.34,.5,.61];
  return "#"+frameColor.slice(1).match(/../g).map((ch,i)=>{
    const faded=parseInt(ch,16)*Math.pow(1-tint[i]*frameAge,1/2.2);
    return Math.round(faded).toString(16).padStart(2,"0");
  }).join("");
}
