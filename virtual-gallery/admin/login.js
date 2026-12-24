import {beginGoogle,googleLogin,driveLogout,access} from "./cloud.js?v=studio112";
import { authorize, restore, signOut, accessToken, deviceSaveFailed, keys } from "./oauth.js?v=frame86";
const $ = (id) => document.getElementById(id);
let studio,opening=false;
function progress(message){
  $("open-note").textContent=message;
  $("login").classList.toggle("loading",!!message);
  $("open-progress").hidden=!message;
  $("open-retry").hidden=true;
}
async function show(value,provider) {
  progress("正在確認管理權限…");
  const styles=$("studio-styles");
  if(styles){
    document.head.append(styles.content);
    styles.remove();
  }
  // Fetch the module graph during permission checks. Evaluate only after approval.
  if(!document.getElementById("studio-preload")){
    const link=document.createElement("link");
    link.id="studio-preload";
    link.rel="modulepreload";
    link.href="./studio.js?v=lighting121";
    document.head.append(link);
  }
  if(access.owner){
    const {login}=await import("./storage.js?v=lighting121");
    await login(value,provider);
  }
  $("key").value = "";
  opening=true;
  progress("正在讀取作品清單…");
  studio=await import("./studio.js?v=lighting121");
  $("login").hidden = true;
  if(access.owner){
    $("team").hidden=false;
    $("team").onclick=async()=>{const {openTeam}=await import("./team.js?v=lighting121");openTeam(studio.saveBeforeLogout);};
  }
  $("logout").hidden = false;
  $("status").textContent = deviceSaveFailed ? "已登入，瀏覽器未允許記住裝置。" : "草稿已儲存";
}
async function run(fn) {
  $("google-account").disabled = $("account").disabled = $("signin").disabled = true;
  try {
    await fn();
  } catch (e) {
    if(!access.owner && !studio){
      void driveLogout();
      Object.assign(access,{owner:true,library:true,layout:true,drive:false});
    }
    if(studio) $("status").textContent=e.message;
    else {
      progress("");
      $("open-note").textContent=e.message || "登入失敗，請重試。";
      $("open-retry").hidden=!opening;
    }
  } finally {
    $("google-account").disabled = $("account").disabled = $("signin").disabled = false;
  }
}
$("open-retry").onclick=()=>location.reload();
$("google-account").onclick=()=>run(()=>{progress("正在前往 Google…");return beginGoogle();});
$("account").onclick = () => run(()=>{progress("正在前往 GitHub…");return authorize($("remember-device").checked);});
$("signin").onclick = () => run(() => show($("key").value.trim()));
$("key").onkeydown = (e) => {
  if (e.key === "Enter") $("signin").click();
};
$("logout").onclick = () =>
  run(async () => {
    $("logout").disabled=true;
    document.querySelector("main").inert=true;
    try {
      await studio.saveBeforeLogout();
      try { await driveLogout();if(access.owner)await signOut(); }
      finally {
        channel?.postMessage("logout");
        location.reload();
      }
    } finally {
      $("logout").disabled=false;
      document.querySelector("main").inert=false;
    }
  });
const channel=typeof BroadcastChannel==="function" ? new BroadcastChannel("virtual-gallery.login") : null;
if(channel)channel.onmessage=event=>{
  if(event.data==="logout") {
    sessionStorage.removeItem(keys.ticket);
    location.reload();
  }
};
window.addEventListener("pageshow",event=>{if(event.persisted && !studio)progress("");});
run(async () => {
  if(await googleLogin()){await show();return;}
  const token = await restore();
  if (token) await show(token,accessToken);
  else progress("");
});
