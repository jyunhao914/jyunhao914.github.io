import {beginGoogle,googleLogin,driveLogout,access} from "./cloud.js?v=turn94";
import { login } from "./storage.js?v=speed105";
import { authorize, restore, signOut, accessToken, deviceSaveFailed, keys } from "./oauth.js?v=frame86";
const $ = (id) => document.getElementById(id);
let studio;
async function show(value,provider) {
  if(access.owner)await login(value,provider);
  $("key").value = "";
  $("status").textContent="已登入";
  $("open-note").textContent="正在讀取私人作品庫…";
  $("open-progress").hidden=false;
  $("login").classList.add("loading");
  studio=await import("./studio.js?v=welcome107");
  $("login").hidden = true;
  if(access.owner){
    $("team").hidden=false;
    $("team").onclick=async()=>{const {openTeam}=await import("./team.js?v=speed105");openTeam(studio.saveBeforeLogout);};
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
      await driveLogout();
      Object.assign(access,{owner:true,library:true,layout:true,drive:false});
    }
    if($("login").classList.contains("loading")){
      $("login").classList.remove("loading");
      $("open-progress").hidden=true;
      $("open-note").textContent=e.message;
      $("open-retry").hidden=false;
    }
    $("status").textContent = e.message;
  } finally {
    $("google-account").disabled = $("account").disabled = $("signin").disabled = false;
  }
}
$("open-retry").onclick=()=>location.reload();
$("google-account").onclick=()=>run(beginGoogle);
$("account").onclick = () => run(()=>authorize($("remember-device").checked));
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
run(async () => {
  $("status").textContent="正在確認登入狀態…";
  if(await googleLogin()){await show();return;}
  const token = await restore();
  if (token) await show(token,accessToken);
  else $("status").textContent="尚未登入";
});
