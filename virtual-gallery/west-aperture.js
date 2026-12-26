// Section in metres. Both the observed court and the light reaching the
// hanging use the same clear spans, stops and bronze vent sash.
export const wellSection={top:5.605,near:.16,far:3.42,end:.14};
export const studySection={
  sill:1.19,head:2.98,glass:.206,frame:.075,meeting:.022,vent:.432,
  rail:.015,bead:.009,liner:.033,apron:.042,lintel:.034
};
const f=x=>x.toFixed(6);

// Project a finite sun through the top of the well, in court coordinates.
// The glass and the end returns do not extend periodically beyond the wall.
// This code also runs on the raised rail, liner and paper at their own depths.
export function wellOpening(w,halfSpan,center=0){
  const {top,near,far,end}=wellSection;
  return `
    vec2 wellLocal=roomPoint.xz+vec2(${f(w)},${f(-center)});
    float wellReach=max(0.,${f(top)}-roomPoint.y)/max(.06,sunDir.y);
    vec2 wellHit=wellLocal+sunDir.xz*wellReach;
    vec2 wellClear=vec2(min(-${f(near)}-wellHit.x,wellHit.x+${f(far)}),${f(halfSpan-end)}-abs(wellHit.y));
    float wellMargin=min(wellClear.x,wellClear.y);
    float wellBlur=.006+wellReach*.00465/max(.13,sunDir.y)+.5*fwidth(wellMargin);
    float wellSun=smoothstep(-wellBlur,wellBlur,wellMargin)*smoothstep(.025,.12,sunDir.y);
  `;
}

export function studyAperture({w,l,bayPitch,openingWidth:width},court,reveal=false){
  const {sill,head,glass,frame,meeting,vent,rail,bead,liner,apron,lintel}=studySection;
  const cx=width*.15;
  return `
    float travel=max(0.,roomPoint.x+${f(w+glass)});
    vec2 tilt=sunDir.yz/max(.07,-sunDir.x);
    vec2 atGlass=roomPoint.yz+tilt*travel;
    float bayZ=mod(atGlass.y+${f(l)},${f(bayPitch)})-${f(bayPitch/2)};
    // Integrate the opening at the inside face, bronze frame and outside
    // face. Refer all three intersections to the same physical window.
    vec2 pane=vec2(atGlass.x,bayZ);
    vec2 inner=pane-tilt*min(travel,${f(glass+.06)});
    vec2 outer=pane+tilt*${f(.30-glass)};
    vec2 slot=vec2(min(pane.x-${f(sill+apron+.042+bead)},${f(head-lintel-.042-bead)}-pane.x),
      ${f(width/2-frame-bead)}-abs(pane.y));
    ${reveal?"if(travel>.2661)":""}slot=min(slot,vec2(min(inner.x-${f(sill+apron)},${f(head-lintel)}-inner.x),
      ${f(width/2-liner)}-abs(inner.y)));
    slot=min(slot,vec2(min(outer.x-${f(sill+apron)},${f(head)}-outer.x),
      ${f(width/2)}-abs(outer.y)));
    float spanClear=min(min(slot.x,slot.y),${f(l)}-abs(atGlass.y));
    // Finite solar diameter, plus the footprint of one pixel. Bound the
    // integration across a bay seam to avoid bright streaks at grazing angles.
    vec2 radius=vec2(.0025)+.00465*travel*sqrt(1.+tilt*tilt)/max(.09,-sunDir.x)
      +min(.5*fwidth(atGlass),vec2(.09));
    float edgeWidth=max(radius.x,radius.y);
    float beam=smoothstep(-edgeWidth,edgeWidth,spanClear)*smoothstep(.06,.27,-sunDir.x);
    float bar=bayZ+${f(cx)};
    // For a narrow strip use the difference of two smooth step functions.
    // This conserves the darkening even when the strip is subpixel.
    float post=${f(meeting+bead)}+.040*abs(tilt.y);
    float stile=smoothstep(-radius.y,radius.y,bar+post)-smoothstep(-radius.y,radius.y,bar-post);
    float ventY=pane.x-${f(head-vent)};
    float barHeight=${f(rail+bead)}+.026*abs(tilt.x);
    float rail=(smoothstep(-radius.x,radius.x,ventY+barHeight)-smoothstep(-radius.x,radius.x,ventY-barHeight))
      *(1.-smoothstep(-radius.y,radius.y,bar));
    beam*=(1.-stile)*(1.-rail);
    ${court?wellOpening(w,l)+`
      // Leaves and baffles are real shadow casters in the connected gallery.
      // Beam transmission includes both layers of glazing. Scattered light
      // through the court is accounted for by the diffuse field.
      beam*=wellSun;
      float transmission=5.10*(.89-.54*pow(1.-clamp(-sunDir.x,0.,1.),5.));
    `:`
      // The independent design preview uses the garden panorama.
      vec2 breeze=outdoorWind.xy*(.082*outdoorWind.z*sin(dot(atGlass,vec2(.77,.95))-outdoorWind.w*1.91));
      float transmission=.46+3.6*texture2D(studyLeafMask,(atGlass.yx-breeze)*vec2(.083,.16)+vec2(.23,.07)).r;
    `}
    vec3 daylightTerm=sunRGB*sunLevel*max(0.,dot(worldNormal,sunDir))*beam*transmission;
  `;
}

// Reuse the renderer's existing PCF sample. The court has a single directional
// shadow caster. Materials with no shadow map (previews) retain visibility 1.
export function courtVisibility(chunk){
  return "float wellVisibility=1.;\n"+chunk.replace(
    /directLight\.color \*= ([^;]+getShadow\( directionalShadowMap[^;]+);/,
    "directLight.color *= (wellVisibility = $1);");
}
