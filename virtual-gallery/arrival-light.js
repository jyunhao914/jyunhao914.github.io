import {subscribeDaylight} from "./museum-daylight.js?v=daylight71";

// These stills are taken from the live arrival camera at the indicated local
// hours. Interpolate their lighting during a cold start and on WebGL fallback.
const views=[[0,"night"],[4.5,"night"],[6.25,"dawn"],[9,"morning"],[14,"afternoon"],
  [16.5,"late"],[18,"dusk"],[19.5,"night"],[24,"night"]];
const stage=document.getElementById("lobbyStage");
subscribeDaylight(light=>{
  const local=new Date();
  const hour=local.getHours()+local.getMinutes()/60;
  stage.dataset.weather=light.weather||"";
  stage.dataset.season=light.season||"";
  // Choose a clear or overcast photograph before adjusting the still layers
  // for haze, precipitation and seasonal foliage.
  const cloud=light.cloud||0,mist=light.mist||0;
  const autumn=light.season==="秋季",winter=light.season==="冬季";
  const overcast=cloud>.60;
  const saturation=1-(overcast?0:cloud*.16)-mist*.13-(winter?.18:0);
  stage.style.setProperty("--arrival-air",
    `saturate(${saturation}) sepia(${autumn?.15:winter?.055:0}) brightness(${overcast?1:1-cloud*.16})`);
  const sky=(light.sky>>>0).toString(16).padStart(6,"0");
  const opacity=Math.round(255*(.25*mist+.07*cloud+(light.snow||0)*.11)).toString(16).padStart(2,"0");
  stage.style.setProperty("--arrival-veil","#"+sky+opacity);
  const index=views.findIndex(([at])=>at>hour);
  const [start,from]=views[index-1], [end,to]=views[index];
  const blend=(hour-start)/(end-start);
  // Save the second transfer around a keyframe and during stable daylight.
  // Keep the gradual transition around sunrise and sunset.
  const single=from===to || blend<.12 || blend>.88 || (start===9 && end===14);
  const base=single && blend>.5?to:from;
  stage.dataset.daylightPhase=light.phase;
  // The woodland link faces away from the building in the arrival stills.
  if(["grove","fireflies"].includes(new URLSearchParams(location.search).get("view")))return;
  for(const format of ["wide","portrait"]){
    const url=name=>{
      const plate=overcast ? "overcast-"+name+"-"+format : name==="morning" ? format : name+"-"+format;
      return 'url("'+new URL("./materials/arrival-"+plate+".webp?v=forest186",import.meta.url).href+'")';
    };
    stage.style.setProperty("--arrival-base-"+format,url(base));
    stage.style.setProperty("--arrival-next-"+format,single ? "none" : url(to));
  }
  stage.style.setProperty("--arrival-transition",String(blend));
});
