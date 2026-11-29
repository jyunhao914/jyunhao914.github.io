// The park uses Taichung unless a visitor explicitly chooses their location.
// Only nearby station identifiers leave the browser, even in location mode.
const park = {name:"臺中", lat:24.15, stations:["RCMQ"]};
export const weatherTypes = {
  晴朗:[.03,0,0,0], 多雲:[.46,0,0,.05], 陰天:[.90,0,0,.13],
  雨天:[.94,.75,0,.28], 霧天:[.70,0,0,.88], 雪天:[.90,0,.78,.39],
};
const seasons = ["春季","夏季","秋季","冬季"];
const colors = [0xa8ca80,0x769860,0xc29367,0x929987];
const preferencesKey = "museum.environment.v1", dataKey = "museum.observation.v1";
const interval = 30*60000, maxAge = 3*3600000;
const events = new EventTarget();
function read(store,key) {
  try { return JSON.parse(window[store].getItem(key)); } catch { return null; }
}
function write(store,key,value) {
  try { window[store].setItem(key,JSON.stringify(value)); } catch { /* Private browsing can disable storage. */ }
}
const saved = read("sessionStorage",preferencesKey);
const validStation = code => typeof code === "string" && /^[A-Z0-9]{3,4}$/.test(code);
function validLocation(loc) {
  return loc && loc.name === "我的位置" && Number.isFinite(loc.lat) && Math.abs(loc.lat)<=90 &&
    Array.isArray(loc.stations) && loc.stations.length<=10 && loc.stations.every(validStation);
}
let place = validLocation(saved?.place) ? saved.place : park;
let weather = Object.hasOwn(weatherTypes,saved?.weather) ? saved.weather : "";
let season = seasons.includes(saved?.season) ? saved.season : "";
let cache = read("localStorage",dataKey), request, lastAttempt = 0, attemptedKey, locationVersion=0;
const notify = () => events.dispatchEvent(new Event("change"));
const stationKey = () => place.stations.join(",");
function persist() {
  write("sessionStorage",preferencesKey,{place:place===park ? null : place,weather,season});
}
function automaticSeason(date,lat) {
  const index = Math.floor(((date.getMonth()+10)%12)/3);
  return seasons[(index + (lat<0 ? 2 : 0))%4];
}
function simulatedWeather(date,lat,seasonName) {
  // Reproducible six-hour conditions while no current observation is available.
  const day = Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  const seed = Math.sin(day*12.9898 + Math.floor(date.getHours()/6)*6.733 + Math.round(lat)*.713)*43758.5453;
  const u = seed-Math.floor(seed);
  if (u < .06) return "霧天";
  if (u < .24) return seasonName==="冬季" && Math.abs(lat)>42 ? "雪天" : "雨天";
  return u<.44 ? "陰天" : u<.76 ? "多雲" : "晴朗";
}
function usable(row,now) {
  return row && Object.hasOwn(weatherTypes,row.weather) && Number.isFinite(row.time) &&
    row.time<=now+5*60000 && now-row.time<=maxAge;
}

export function environmentAt(date=new Date()) {
  const localSeason=season || automaticSeason(date,place.lat);
  const ob=cache?.key===stationKey() && usable(cache.observation,date.getTime()) ? cache.observation : null;
  const actualWeather=weather || ob?.weather || simulatedWeather(date,place.lat,localSeason);
  const [cloud,rain,snow,mist]=weatherTypes[actualWeather];
  return {
    season:localSeason,weather:actualWeather,foliage:colors[seasons.indexOf(localSeason)],
    cloud,rain,snow,mist,latitude:place.lat,place:place.name,
    source:weather ? "preview" : ob ? "station" : "simulation",
    observation:ob, weatherChoice:weather, seasonChoice:season,
  };
}
export function chooseEnvironment(key,value) {
  if (key==="weather" && (value==="" || Object.hasOwn(weatherTypes,value))) weather=value;
  else if (key==="season" && (value==="" || seasons.includes(value))) season=value;
  else return;
  persist();notify();refreshObservation();
}

function observation(row) {
  if (!row || !String(row.network).endsWith("_ASOS") || !row.raw) return null;
  const raw=String(row.raw).split(/\b(?:RMK|TEMPO|BECMG|NOSIG)\b/)[0];
  const tokens=String(row.wxcodes || raw).trim().split(/\s+/);
  const phenomena=tokens.filter(t=>/^[-+]?(?:VC)?(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ)+$/.test(t));
  const sky=[row.skyc1,row.skyc2,row.skyc3,row.skyc4,...raw.split(/\s+/).map(t=>t.slice(0,3))];
  let kind;
  if (phenomena.some(t=>/SN|SG|PL/.test(t))) kind="雪天";
  else if (phenomena.some(t=>/RA|DZ|GR|GS|UP/.test(t))) kind="雨天";
  else if (phenomena.some(t=>/FG|BR|HZ/.test(t)) || (row.vsby!=null && row.vsby<1.3)) kind="霧天";
  else if (sky.includes("OVC") || /\bVV\d{3}/.test(raw)) kind="陰天";
  else if (sky.some(t=>t==="SCT" || t==="BKN")) kind="多雲";
  else if (sky.some(t=>["FEW","CLR","SKC","NSC","NCD","CAV"].includes(t))) kind="晴朗";
  else return null;
  return {weather:kind,time:Date.parse(row.utc_valid),station:row.station};
}

export async function refreshObservation() {
  if (typeof document==="undefined" || document.hidden || weather || !place.stations.length) return;
  const key=stationKey(), now=Date.now();
  const age=now-(cache?.fetched || 0);
  if (cache?.key===key && usable(cache.observation,now) && age>=0 && age<interval) return;
  if (request?.key===key || (attemptedKey===key && now>=lastAttempt && now-lastAttempt<interval)) return;
  attemptedKey=key; lastAttempt=now;
  const task={key};request=task;
  try {
    const query=new URLSearchParams();
    for (const id of place.stations)query.append("station",id);
    const response=await fetch("https://mesonet.agron.iastate.edu/api/1/currents.json?"+query,{
      credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(10000),
    });
    if (!response.ok) return;
    const json=await response.json();
    if (request!==task || key!==stationKey() || !Array.isArray(json.data)) return;
    const rows=json.data.filter(row=>place.stations.includes(row.station)).map(observation);
    const ob=place.stations.map(id=>rows.find(row=>row?.station===id && usable(row,Date.now()))).find(Boolean);
    if (!ob) return;
    cache={key,fetched:Date.now(),observation:ob};
    write("localStorage",dataKey,cache);notify();
  } catch { /* A failed or stale station is labelled as a simulation. */ }
  finally { if (request===task) request=null; }
}
export function watchEnvironment(callback) {
  events.addEventListener("change",callback);
  return ()=>events.removeEventListener("change",callback);
}
export function usePark() {
  locationVersion++;place=park;persist();notify();refreshObservation();
}
function distanceKm(lat,lon,a,b) {
  const rad=Math.PI/180;
  const h=Math.sin((a-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(a*rad)*Math.sin((b-lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
export async function useVisitorLocation() {
  const version=++locationVersion;
  if (!navigator.geolocation) throw Error("此瀏覽器無法提供位置。");
  const fix=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{
    enableHighAccuracy:false,timeout:9000,maximumAge:3600000,
  }));
  const lat=fix.coords.latitude,lon=fix.coords.longitude;
  const response=await fetch(new URL("./weather-stations.json",import.meta.url),{signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error("測站名錄尚未載入。");
  const {stations}=await response.json();
  const near=stations.map(([id,a,b])=>({id,d:distanceKm(lat,lon,a,b)}))
    .filter(st=>st.d<=90).sort((a,b)=>a.d-b.d).slice(0,5);
  if(version!==locationVersion)return;
  // IEM uses the FAA identifier at most US stations. Ignore distant stations
  // altogether so an ocean or remote location cannot inherit another city's weather.
  const ids=near.flatMap(({id})=>id.startsWith("K") && lat>17 && lon< -60 ? [id.slice(1),id] : [id]);
  place={name:"我的位置",lat:Math.round(lat*10)/10,stations:ids};
  persist();notify();refreshObservation();
}
