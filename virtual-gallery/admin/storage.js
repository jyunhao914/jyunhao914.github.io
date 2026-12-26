import {validateSpaces} from "../space-model.js?v=museum98";
import {cinemaId,cinemaRoom,ensureCinema,filmProblem} from "./cinema-program.js?v=stairs115";
import {access,cloud,cloudRead,cloudWrite,setOwner,resolveMedia,comparisonMedia} from "./cloud.js?v=studio112";
export {cachedMedia,resolveMedia,isPendingMedia,mediaTypeOf} from "./cloud.js?v=studio112";
import {lobbyId} from "../lobby-walls.js?v=lantern143";
import {lobbyIssues,restoreLobbyWalls} from "./lobby-placement.js?v=lantern143";
import {indexPhotos,comparisonView,splitImages,commitImages,inlineMedia} from "./public-images.js?v=walk120";
import {classify} from "./collection.js?v=touch100";
import {packDraft, expandDraft} from "./private-media.js?v=frame86";
import {resolveMount} from "./auto-mount.js?v=stairs115";
import {packCatalogue} from "../visitor-catalogue.js?v=walk120";
import {prepareWallImages} from "./wall-images.js?v=walk120";
import { mountFields, validateMount } from "../mount-fields.js?v=touch100";
import { blobId, describePublication, hasExhibitionContent, lobbyAudio, listChanges, readPages, requireCatalogue, samePublication } from "./publication.js?v=lantern143";

const owner = "jyunhao914",
  privateRepo = "virtual-gallery-private",
  publicRepo = "jyunhao914.github.io";
const privatePath = "studio.json",
  publicPath = "virtual-gallery/exhibitions.json";
let tokenProvider, credential = "",
  stateSha = "",
  loadedRevision, mediaRefs = new Map(), unconfirmed, verifiedLogin=false;
const endpoint = (repo, path = "") => "/repos/" + owner + "/" + repo + path;
async function apiResponse(
  path,
  { method = "GET", body, accept = "application/vnd.github+json", etag, signal } = {},
) {
  if(tokenProvider) credential=await tokenProvider();
  const large=body?.content?.length>1_500_000 || path.includes("/git/blobs");
  signal ??= AbortSignal.timeout(large ? 120000 : 30000);
  if (!credential) throw Error("請先登入 GitHub。");
  const send = () => fetch("https://api.github.com" + path, {
    method,
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    signal,
    referrerPolicy: "no-referrer",
    headers: {
      Authorization: "Bearer " + credential,
      Accept: accept,
      ...(etag ? { "If-None-Match": etag } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let response = await send();
  if (response.status===401 && tokenProvider && !signal.aborted) {
    // A refused request cannot have written anything. Refresh once, including on long uploads.
    credential=await tokenProvider(true);
    response=await send();
  }
  if (!response.ok && !(etag && response.status === 304)) {
    let msg = {
      401: "憑證無效或已到期。",
      403: "權限不足或已達 GitHub 速率限制。請確認兩個儲存庫的 Contents 讀寫權限。",
      404: "無法存取指定儲存庫，請檢查憑證所選的兩個儲存庫。",
      409: "其他裝置已更新資料。請備份當前變更後重新登入。",
      422: "GitHub 拒絕此次變更，請檢查檔案大小及分支規則。",
    };
    throw Object.assign(Error(msg[response.status] || "GitHub 回應 " + response.status), { status: response.status });
  }
  return response;
}
async function api(path, options) {
  return (await apiResponse(path, options)).json();
}
async function guard() {
  let repo = await api(endpoint(privateRepo));
  if (repo.private !== true || !repo.permissions?.push)
    throw Error("草稿庫必須為私人，且登入者須具備寫入權限。");
}
export async function login(value,provider) {
  verifiedLogin=false;
  tokenProvider=provider;
  credential = value;
  try {
    let user = await api("/user");
    if (user.login.toLowerCase() !== owner)
      throw Error("請使用策展帳號 jyunhao914。");
    const [,pub]=await Promise.all([guard(),api(endpoint(publicRepo))]);
    if (!pub.permissions?.push) throw Error("缺少展廳發布權限。");
    setOwner(()=>tokenProvider?tokenProvider():credential);
    verifiedLogin=true;
  } catch (e) {
    credential = "";
    tokenProvider=undefined;
    throw e;
  }
}
const decoder = new TextDecoder(),
  encoder = new TextEncoder();
function decode(value) {
  if (Uint8Array.fromBase64) return JSON.parse(decoder.decode(Uint8Array.fromBase64(value)));
  const binary = atob(value), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return JSON.parse(decoder.decode(bytes));
}
function bytesFor(value, isCatalogue) {
  let bytes = encoder.encode(isCatalogue ? packCatalogue(value) : JSON.stringify(value));
  if (isCatalogue && bytes.length > 85_000_000) bytes=encoder.encode(packCatalogue(value,true,false));
  if (isCatalogue && bytes.length > 85_000_000) bytes=encoder.encode(packCatalogue(value,false));
  if (bytes.length > 85_000_000)
    throw Error("資料超過 85 MB，請縮小影音或移除大型檔案。");
  return bytes;
}
function encode(bytes) {
  if(bytes.toBase64)return bytes.toBase64();
  let chunks = [];
  for (let i = 0; i < bytes.length; i += 24576)
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  return chunks.join("");
}
function contents(repo, path, ref = "main") {
  return endpoint(repo, "/contents/" + path + "?ref=" + encodeURIComponent(ref));
}
async function blobData(repo, meta, signal) {
  if (meta.encoding === "base64") return decode(meta.content);
  return api(endpoint(repo, "/git/blobs/" + meta.sha), { accept: "application/vnd.github.raw+json", signal });
}
const draftMeta = (ref="main") => api(contents(privateRepo, privatePath, ref), {accept:"application/vnd.github.object+json"});
async function expand(raw,sha){
  const result=await expandDraft(raw,sha,id=>blobData(privateRepo,{sha:id}),mediaRefs);
  await indexPhotos(result.data.arts);
  return result;
}
const pointer="virtual-gallery/drive-1";
async function fromDrive(rev,version,progress,verify=false){
  const result=await cloudRead(rev,version,progress);
  if(result){
    // Initial reads and conflict checks keep stable media handles. History
    // restoration and storage migration need the full verified originals.
    if(version || verify)result.data=await resolveMedia(result.data);
    validate(result.data);
    await indexPhotos(result.data.arts);
  }
  return result;
}
async function file(ref,progress) {
  if(access.drive)return fromDrive(undefined,ref,progress);
  const meta=await draftMeta(ref),raw=await blobData(privateRepo,meta);
  if(raw.format===pointer){
    if(stateSha && !access.drive)throw Error("儲存位置已切換至 Google 雲端硬碟，請重新開啟工作室。");
    access.drive=true;
    return fromDrive(undefined,undefined,progress);
  }
  return expand(raw,meta.sha);
}
async function write(repo, path, bytes, sha, message) {
  const result = await api(endpoint(repo, "/contents/" + path), {
    method:"PUT",body:{branch:"main",sha,message,content:encode(bytes)},
  });
  if (!result.content?.sha) throw Error("未收到 GitHub 的寫入確認。");
  return result.content.sha;
}
export async function activateDrive(){
  if(!access.owner)throw Error("只有擁有者能移轉。");
  if(!access.drive){
    await guard();
    const source=await file();
    if(source.sha!==stateSha || source.data.rev!==loadedRevision)throw draftConflict();
    validate(source.data);
    const target=await fromDrive(undefined,undefined,undefined,true);
    if(!samePublication(source.data,target.data)){
      if(target.data.rev>source.data.rev)throw Error("雲端有較新紀錄，已停止切換。");
      const migrated=await cloudWrite(source.data,target.data.rev);
      const verified=await fromDrive(undefined,undefined,undefined,true);
      if(!samePublication({...source.data,rev:migrated},verified.data))throw Error("檔案核對失敗，未切換儲存位置。");
    }
    // This is also a compare-and-swap barrier against writes by an older tab.
    await write(privateRepo,privatePath,bytesFor({format:pointer},false),source.sha,"Use private Drive storage for gallery studio");
    access.drive=true;
    acceptVersion(await fromDrive());
  }
  await cloud("activate",{rev:loadedRevision});
}
export async function state(progress) {
  // login() already checked private-repository permissions for the initial read.
  if(access.owner && !verifiedLogin)await guard();
  verifiedLogin=false;
  let result = await file(undefined,progress);
  acceptVersion(result);
  return result.data;
}
export async function latestDraft(){
  if(access.drive)return fromDrive(loadedRevision);
  await guard();
  const meta=await draftMeta();
  if(meta.sha===stateSha)return null;
  const raw=await blobData(privateRepo,meta);
  if(raw.format===pointer)throw Error("已切換 Google 雲端硬碟，請重新開啟工作室。");
  const result=await expand(raw,meta.sha);
  validate(result.data);
  return result;
}
export function acceptVersion(result) {
  validate(result.data);
  unconfirmed=undefined;
  mediaRefs=result.refs;
  stateSha = result.sha;
  loadedRevision = result.data.rev;
}
function validate(s) {
  if (
    !Number.isSafeInteger(s.rev) ||
    !Array.isArray(s.arts) ||
    !Array.isArray(s.shows)
  )
    throw Error("策展備份格式無效。");
  for (let items of [s.arts, s.shows]) {
    if (
      new Set(items.map((a) => a.id)).size !== items.length ||
      items.some((a) => typeof a.id !== "string" || !a.title?.trim())
    )
      throw Error("展覽與作品需要名稱及唯一識別碼。");
  }
  for (let a of s.arts)
    if (
      typeof a.src !== "string" ||
      !Number.isFinite(a.width) ||
      !Number.isFinite(a.height)
    )
      throw Error("作品媒體或尺寸無效。");
  if (s.mountStyles != null) {
    if (!Array.isArray(s.mountStyles) ||
        s.mountStyles.some(t => !t || typeof t.name !== "string" || !t.name.trim() ||
          typeof t.id !== "string" || !t.settings || typeof t.settings !== "object") ||
        new Set(s.mountStyles.map(t => t.id)).size !== s.mountStyles.length)
      throw Error("私人裝裱樣式格式無效。");
    s.mountStyles.forEach(t => validateMount(t.settings));
  }
  s.arts.forEach(validateMount);
  classify(s);
  ensureCinema(s,access);
  let ids = new Set(s.arts.map((a) => a.id));
  for (let x of s.shows) {
    if (
      !x.layout ||
      !Array.isArray(x.playlist) ||
      !Array.isArray(x.ids) ||
      x.ids.some((i) => !ids.has(i)) ||
      (x.start && x.end && x.start > x.end)
    )
      throw Error("請檢查展覽作品、播放清單與檔期。");
    validateSpaces(x);
    Object.values(x.layout).forEach(validateMount);
    if(x.id===lobbyId)restoreLobbyWalls(x,s.arts,resolveMount);
  }
}
function draftConflict() {
  return Object.assign(Error("草稿有更新，請合併修改。"),{status:409,conflict:true});
}
async function acceptDraft(raw,sha) {
  const verified=await expand(raw,sha);
  mediaRefs=verified.refs;
  unconfirmed=undefined;
  stateSha=sha;
  loadedRevision=verified.data.rev;
  return loadedRevision;
}
async function save(s) {
  validate(s);
  if (s.rev !== loadedRevision) throw draftConflict();
  if(access.drive){
    await indexPhotos(s.arts);
    if(s.rev!==loadedRevision)throw draftConflict();
    const rev=await cloudWrite(s,s.rev);
    if(loadedRevision!==s.rev && loadedRevision!==rev)throw draftConflict();
    loadedRevision=rev;stateSha="drive-"+rev;
    return rev;
  }
  await guard();
  const meta=await draftMeta();
  if(meta.sha!==stateSha) {
    // A previous PUT may have succeeded even though the response was lost.
    if(unconfirmed?.sha!==meta.sha)throw draftConflict();
    const unconfirmedData=unconfirmed.raw.draft ?? unconfirmed.raw;
    const accepted=await acceptDraft(unconfirmed.raw,meta.sha);
    if(samePublication({...s,rev:accepted},unconfirmedData))return accepted;
  }
  const next=loadedRevision+1;
  const raw=packDraft({...s,rev:next},mediaRefs);
  const bytes=bytesFor(raw,false);
  const expected=await blobId(bytes);
  let sha;
  try {
    sha=await write(privateRepo,privatePath,bytes,stateSha,"Save gallery studio revision "+next);
  } catch(error) {
    if(error.status && error.status!==409 && error.status<500)throw error;
    unconfirmed={sha:expected,raw};
    const observed=await draftMeta().catch(()=>null);
    if(observed?.sha===expected)sha=expected;
    else {
      if(observed && observed.sha!==stateSha)throw draftConflict();
      if(error.status===409)throw Error("GitHub 正在更新，請稍後重試儲存。");
      throw error;
    }
  }
  return acceptDraft(raw,sha);
}
const workFields = [
  ..."id title artist category type description src tiles source voice captions subtitle guide room wall x y z width height rotate kelvin power angle lx ly lz".split(" "),
  ...mountFields,
];
function pick(obj, keys) {
  return Object.fromEntries(
    keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]),
  );
}
export function exhibition(s, x) {
  if(x.ids.some(id=>s.arts.find(a=>a.id===id)?.libraryState==="editing"))throw Error("編輯中的作品無法上架。");
  // Only text attached to the selected playlist belongs in the public projection.
  // Empty slots retain their indices. Unused draft titles and media references stay private.
  const titles=Array.isArray(x.playlistTitles) ? Array.from(x.playlistTitles.slice(0,x.playlist?.length || 0),
    value=>typeof value==="string" && !/^(?:urn:vg-media:|data:|blob:)/i.test(value.trim()) ? value.trim():"") : [];
  return {
    ...(titles.some(Boolean)?{playlistTitles:titles}:{}),
    ...pick(
      x,
      "id title description start end playlist volume fade spaces".split(" "),
    ),
    works: x.ids.map(id=>{
      const work={...s.arts.find(a=>a.id===id),...x.layout[id]};
      if(x.id===cinemaId)return pick({...work,room:cinemaRoom},workFields);
      return pick(resolveMount(work),workFields);
    }),
  };
}
let sourceFile, pagesFile, lastRead, reading, epoch = 0;
let liveRead,liveAt=0;
// Catalogue labels rely on Pages, independently of the private GitHub connection.
export async function liveExhibitions(force=false) {
  if(!force && pagesFile && Date.now()-liveAt<30000)return pagesFile.data;
  const version=epoch,previous=pagesFile;
  const request=liveRead ??= readPages(previous,AbortSignal.timeout(60000));
  try{
    const result=await request;
    if(version!==epoch)return liveExhibitions(true);
    if(pagesFile===previous){
      pagesFile=result;
      liveAt=Date.now();
      if(previous!==result)lastRead=undefined;
    }
    return pagesFile.data;
  }finally{if(liveRead===request)liveRead=undefined;}
}
function invalidatePublication() {
  epoch++;liveRead=undefined;liveAt=0;
  lastRead = undefined;
  reading = undefined;
}
async function loadPublication() {
  if(!access.owner){
    const pages=await readPages(pagesFile,AbortSignal.timeout(60000));
    return {source:pages,pages,checkedAt:Date.now()};
  }
  const previous = sourceFile;
  const signal = AbortSignal.timeout?.(120000);
  const [response, pages] = await Promise.all([
    apiResponse(contents(publicRepo, publicPath), { accept: "application/vnd.github.object+json", etag: previous?.etag, signal }),
    readPages(pagesFile, signal),
  ]);
  let source = previous;
  if (response.status !== 304) {
    const meta = await response.json();
    let data;
    if (meta.sha === pages.sha) data = pages.data;
    else if (meta.sha === previous?.sha) data = previous.data;
    else data = requireCatalogue(await blobData(publicRepo, meta, signal));
    source = { data, sha: meta.sha, etag: response.headers.get("ETag") };
  }
  if (source.sha === pages.sha && source.data !== pages.data) source = { ...source, data: pages.data };
  return { source, pages, checkedAt: Date.now() };
}
export function cachedPublication(id) {
  if (!lastRead) return null;
  return {
    source: sourceFile.data.find(show => show.id === id) ?? null,
    live: pagesFile.data.find(show => show.id === id) ?? null,
    checkedAt: lastRead,
  };
}
export async function readPublication(id) {
  const generation = epoch;
  const request = reading ??= loadPublication();
  try {
    const { source, pages, checkedAt } = await request;
    if (generation !== epoch) return readPublication(id);
    sourceFile = source;
    pagesFile = pages;
    lastRead = liveAt = checkedAt;
    return cachedPublication(id);
  } finally {
    if (request === reading) reading = undefined;
  }
}
const taipeiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" });
// A published photo's key hashes its *data URL*, while Drive hashes the
// binary bytes. Never compare a private handle to a public URL. Only the
// selected show is verified, after the editor has already been rendered.
export async function checkPublicationMedia(db,show,snapshot){
  if(!access.drive || !snapshot.source)return;
  const projected=exhibition(db,show);
  const ready=await resolveMedia(projected,{priority:"low"});
  await indexPhotos(ready.works);
}
export function publicationState(db, show, snapshot) {
  const projected=exhibition(db,show);
  const {copy,missing}=access.drive?comparisonMedia(projected):{copy:projected};
  const normalized=comparisonView(copy);
  // The original may have finished downloading just before indexPhotos()
  // recorded its public key. Don't cache a false change during that gap.
  if(snapshot.source && (missing || access.drive && normalized.works.some(inlineMedia))){
    return {state:"checking",hasSource:true,hasLive:Boolean(snapshot.live),checkedAt:snapshot.checkedAt};
  }
  return describePublication(normalized,show,{...snapshot,source:comparisonView(snapshot.source),live:comparisonView(snapshot.live)},taipeiDate.format());
}
export function publicationChanges(db, show, snapshot) {
  const projected=exhibition(db,show);
  return listChanges(comparisonView(access.drive?comparisonMedia(projected).copy:projected),comparisonView(snapshot.live),true);
}
export async function versions() {
  if(access.drive)return (await cloud("versions")).entries;
  return (
    await api(
      endpoint(privateRepo, "/commits?sha=main&path=studio.json&per_page=100"),
    )
  ).map((c) => ({
    id: c.sha,
    label:
      c.commit.author.date.replace("T", " ").slice(0, 19) +
      " UTC · " +
      c.sha.slice(0, 7),
  }));
}
export async function post(op, input, approvedSource, progress=()=>{}) {
  let body = structuredClone(input);
  if (op === "save") return save(body);
  if(!access.owner)throw Error("只有擁有者可以還原或發布展覽。");
  if (op === "restore") {
    let old = (await file(body.version)).data;
    old.rev = body.rev;
    return save(old);
  }
  progress("正在核對私人草稿與公開版本。");
  let knownSha = stateSha;
  let latest = await file();
  validate(latest.data);
  if (latest.sha !== knownSha || latest.data.rev !== body.rev)
    throw draftConflict();
  let s = latest.data,
    x = s.shows.find((a) => a.id === body.id);
  if (!x || !["publish", "end"].includes(op)) throw Error("找不到展覽。");
  let today = taipeiDate.format();
  if (
    op === "publish" &&
    (!hasExhibitionContent(x) || (x.start && today < x.start) || (x.end && today > x.end))
  )
    throw Error(x.id===lobbyId?"請加入作品或上傳大廳音樂，並於展期內發布。":"請選擇作品並於展期內發布。");
  const meta = await api(contents(publicRepo, publicPath), { accept: "application/vnd.github.object+json" });
  const previous = meta.sha === sourceFile?.sha ? sourceFile.data : requireCatalogue(await blobData(publicRepo, meta));
  const index = previous.findIndex(show => show.id === x.id);
  let projection = op === "publish" ? exhibition(s, x) : null;
  if(projection && access.drive){
    progress(x.id===lobbyId && !x.ids.length?"正在準備大廳音樂…":"正在準備本展作品…");
    projection=await resolveMedia(projection);
    await indexPhotos(projection.works);
    if(stateSha!==knownSha || loadedRevision!==body.rev)throw draftConflict();
  }
  if(projection?.id===lobbyId){
    if(!projection.playlist.every(lobbyAudio))throw Error("大廳音檔無法公開，請重新上傳音樂。");
    const issue=lobbyIssues(projection.works)[0];
    if(issue)throw Error(issue.text);
  }
  if(projection?.id===cinemaId){
    const issue=projection.works.map(filmProblem).find(Boolean);
    if(issue)throw Error(issue);
  }
  if (!samePublication(comparisonView(previous[index] ?? null),comparisonView(projection))) {
    if (approvedSource !== undefined && !samePublication(previous[index] ?? null, approvedSource)) {
      throw Object.assign(Error("此展的公開版本已變更，請重新核對再送出。"), {reviewRequired:true});
    }
    const items = previous.slice();
    if (index < 0) items.unshift(projection);
    else if (projection) items[index] = projection;
    else items.splice(index, 1);
    progress(x.id===cinemaId?"正在準備公開片單…":"正在準備公開展牆的預覽圖，可繼續佈展。");
    await prepareWallImages(items,previous);
    const order=new Map(s.shows.map((show,i)=>[show.id,i]));
    items.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
    const split=await splitImages(items,previous);
    const bytes=bytesFor(split.items,true);
    progress("正在傳送公開清單（"+(bytes.length/1000000).toFixed(1)+" MB），可繼續佈展。");
    let sha;
    try {
      const message=projection ? "Publish curated exhibition" : "Archive curated exhibition";
      sha=split.add.size || split.remove.length ? await commitImages({
        api:(path,options)=>api(endpoint(publicRepo,path),options),expected:meta.sha,
        ...split,path:publicPath,content:encode(bytes),message,progress
      }) : await write(publicRepo,publicPath,bytes,meta.sha,message);
    } catch (error) {
      invalidatePublication();
      if (!error.reviewRequired && (!error.status || error.status >= 500)) error.publicUncertain = true;
      throw error;
    }
    sourceFile = { data: split.items, sha };
  }
  invalidatePublication();
  const status = projection ? "已發布" : "歷史典藏";
  if (x.status === status) return s.rev;
  x.status = status;
  try {
    return await save(s);
  } catch (e) {
    throw Object.assign(Error("GitHub 公開清單已就緒，私人展務狀態未能儲存。" + e.message),
      { publicUpdated: true });
  }
}
