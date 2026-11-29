import {environmentAt, refreshObservation, watchEnvironment} from "./museum-environment.js?v=daylight71";

// Exhibition daylight follows the visitor's wall clock. Azimuth turns from east
// (+X) through the south (+Z) to the west; elevation is measured above the floor.
// Rows are local hour, sky, direct light, skylight, window, sunlight strength,
// ambient strength, night blend, azimuth and elevation (degrees).
const keys = [
  [0,     0x15263d,0x9eb6df,0x829abb,0x46607e, .04,.18,1,   -90,14],
  [4.35,  0x1d304c,0xb8c1db,0x899bb9,0x526987, .04,.21,.94, -8, 9],
  [5,     0x596880,0xf6b998,0xabb1c5,0xb19a9b, .13,.34,.62,  5, 6],
  [6.25,  0xd7ad99,0xffc397,0xd4c9c1,0xffd5ad, .47,.62,.16, 14,15],
  [8,     0xa4c9e3,0xffe2b9,0xe2e6eb,0xffe8c9, .76,.82,0,   30,30],
  [10,    0x8ebde0,0xffebd5,0xe3ecf2,0xfff0db, .91,.94,0,   52,48],
  [12,    0x85b8df,0xfff1e1,0xe3edf5,0xfff5e8, 1,  1,  0,   90,65],
  [14,    0x8dbbdb,0xffe9cb,0xe4e6e7,0xffead1, .94,.94,0,  126,51],
  [16,    0xb2c0ce,0xffcf9a,0xdfd9cc,0xffdcaf, .79,.82,0,  150,30],
  [17,    0xd1b5a3,0xffb47d,0xd8c5b9,0xffc393, .63,.69,.04,162,19],
  [18,    0xc18a7d,0xfa9d75,0xc5acb0,0xf5ac87, .35,.51,.30,172, 9],
  [18.75, 0x626781,0xcba8b0,0xa3a6bd,0xab98a9, .13,.33,.68,182, 6],
  [19.5,  0x2c405c,0xabbede,0x919fb9,0x647d9b, .05,.22,.93,197, 9],
  [21,    0x1c2d46,0x9eb7d9,0x889db8,0x4f6986, .04,.19,1,  222,12],
  [24,    0x15263d,0x9eb6df,0x829abb,0x46607e, .04,.18,1,   270,14],
];

function blendColor(a,b,t) {
  let color = 0;
  for (const shift of [16,8,0]) {
    const left = (a >> shift) & 255, right = (b >> shift) & 255;
    color |= Math.round(left + (right-left)*t) << shift;
  }
  return color;
}

export function localDaylight(date = new Date(), environment = environmentAt(date)) {
  const hour = date.getHours() + date.getMinutes()/60;
  const index = keys.findIndex(row => row[0] > hour);
  const a = keys[index-1], b = keys[index];
  const t = (hour-a[0])/(b[0]-a[0]);
  const blend = i => a[i]+(b[i]-a[i])*t;
  const {season,latitude,cloud,rain,snow,mist} = environment;
  const seasonalTilt = (season==="夏季" ? 9 : season==="冬季" ? -10 : season==="春季" ? 2 : -2) *
    Math.min(1,Math.abs(latitude)/42);
  const altitude = blend(9) + seasonalTilt*Math.sin(blend(9)*Math.PI/180);
  const azimuth = blend(8)*Math.PI/180, elevation = altitude*Math.PI/180;
  const ground = Math.cos(elevation);
  const phase = hour < 5 || hour >= 19 ? "夜間" :
    hour < 8 ? "清晨" : hour < 12 ? "上午" : hour < 17 ? "下午" : "傍晚";
  const night=blend(7);
  const sky=blendColor(a[1],b[1],t);
  const overcast=blendColor(0xb7bec3,0x273340,night);
  return {
    ...environment, phase,
    stamp: Math.floor(date.getTime()/60000) - date.getTimezoneOffset(),
    sky:blendColor(sky,overcast,Math.min(.93,cloud*.72+mist*.24)),
    sun:blendColor(blendColor(a[2],b[2],t),0xe0e4e8,cloud*.42),
    ambient:blendColor(blendColor(a[3],b[3],t),overcast,cloud*.23),
    window:blendColor(blendColor(a[4],b[4],t),overcast,cloud*.68),
    sunPower:blend(5)*(1-Math.min(.95,cloud*cloud*.78+rain*.12+snow*.15+mist*.12)),
    ambientPower:blend(6)*(1-.17*cloud), night,
    direction: [ground*Math.cos(azimuth), Math.sin(elevation), ground*Math.sin(azimuth)],
  };
}

// Idle and hidden galleries do not need a render loop to keep museum time.
export function subscribeDaylight(apply) {
  let timer, last, disposed = false;
  function update() {
    clearTimeout(timer);
    if (disposed) return;
    refreshObservation();
    const now = new Date();
    const light = localDaylight(now);
    if (last !== light.stamp) {
      last = light.stamp;
      apply(light);
    }
    if (!disposed && !document.hidden) {
      timer = setTimeout(update, 60000 - (now.getTime() % 60000));
    }
  }
  const visibility = () => document.hidden ? clearTimeout(timer) : update();
  const stopEnvironment=watchEnvironment(()=>{last=undefined;update();});
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pageshow", update);
  update();
  return () => {
    disposed = true;
    stopEnvironment();
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pageshow", update);
  };
}
