import {subscribeDaylight} from "./museum-daylight.js?v=daylight71";
import {chooseEnvironment,usePark,useVisitorLocation} from "./museum-environment.js?v=daylight71";

function panel() {
  const details=document.createElement("details");
  details.className="museum-environment-menu";
  details.innerHTML=`
    <summary>天氣與季節</summary>
    <div class="environment-settings">
      <p data-museum-conditions role="status"></p>
      <label>天候<select data-museum-weather>
        <option value="">自動</option><option>晴朗</option><option>多雲</option><option>陰天</option>
        <option>雨天</option><option>霧天</option><option>雪天</option>
      </select></label>
      <label>季節<select data-museum-season>
        <option value="">依日期</option><option>春季</option><option>夏季</option><option>秋季</option><option>冬季</option>
      </select></label>
      <div class="environment-location"><button type="button" data-museum-locate>使用我的位置</button>
        <button type="button" data-museum-park hidden>回到臺中</button></div>
      <small data-museum-location-status role="status"></small>
      <small>附近測站由裝置選取，只傳送測站代碼。觀測資料來自 <a href="https://mesonet.agron.iastate.edu/api/" target="_blank" rel="noopener noreferrer">Iowa Environmental Mesonet</a>。</small>
    </div>`;
  const query=s=>details.querySelector(s);
  const locate=query("[data-museum-locate]"), park=query("[data-museum-park]");
  const locationStatus=query("[data-museum-location-status]");
  locate.onclick=async()=>{
    locate.disabled=true;
    locationStatus.textContent="正在尋找附近測站…";
    try { await useVisitorLocation(); locationStatus.textContent=""; }
    catch(e) { locationStatus.textContent=e.code===1 ? "未取得定位權限，沿用原地點。" : "暫時無法取得位置，沿用原地點。"; }
    finally {locate.disabled=false;}
  };
  park.onclick=()=>{usePark();locationStatus.textContent="";};
  query("[data-museum-weather]").onchange=e=>chooseEnvironment("weather",e.target.value);
  query("[data-museum-season]").onchange=e=>chooseEnvironment("season",e.target.value);
  return {details, paint(sample) {
    query("[data-museum-weather]").value=sample.weatherChoice;
    query("[data-museum-season]").value=sample.seasonChoice;
    park.hidden=sample.place==="臺中";
    const ob=sample.observation;
    const time=ob && new Date(ob.time).toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
    const source=sample.source==="preview" ? "手動預覽" : sample.source==="station" ? ob.station+" 測站 "+time+" 觀測" : "季節模擬・暫無近期測站資料";
    const text=sample.place+" · "+sample.season+" · "+sample.phase+" · "+sample.weather+"（"+source+"）";
    const summary=query("[data-museum-conditions]");
    if(summary.textContent!==text)summary.textContent=text;
  }};
}
const panels=[];
for(const selector of ["#lobbyOffice","#visitOffice","#catalogueOffice"]) {
  const office=document.querySelector(selector);
  if(office){
    const item=panel(),slot=office.closest(".visitor-menu")?.querySelector(".menu-weather");
    if(slot)slot.append(item.details);
    else office.before(item.details);
    panels.push(item);
  }
}
if (panels.length) subscribeDaylight(sample=>{for (const item of panels)item.paint(sample);});
