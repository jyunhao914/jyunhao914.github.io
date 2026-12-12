import {resolveMount} from "./auto-mount.js?v=studio85";
import {packCatalogue} from "../visitor-catalogue.js?v=focus75";
import {prepareWallImages} from "./wall-images.js?v=focus75";
import { mountFields, validateMount } from "../mount-fields.js?v=desk33";
import { describePublication, listChanges, readPages, requireCatalogue, samePublication } from "./publication.js?v=focus75";

const owner = "jyunhao914",
  privateRepo = "virtual-gallery-private",
  publicRepo = "jyunhao914.github.io";
const privatePath = "studio.json",
  publicPath = "virtual-gallery/exhibitions.json";
let tokenProvider, credential = "",
  stateSha = "",
  loadedRevision;
const endpoint = (repo, path = "") => "/repos/" + owner + "/" + repo + path;
async function apiResponse(
  path,
  { method = "GET", body, accept = "application/vnd.github+json", etag, signal } = {},
) {
  if(tokenProvider) credential=await tokenProvider();
  if (!credential) throw Error("請先登入 GitHub。");
  let response = await fetch("https://api.github.com" + path, {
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
  tokenProvider=provider;
  credential = value;
  try {
    let user = await api("/user");
    if (user.login.toLowerCase() !== owner)
      throw Error("請使用策展帳號 jyunhao914。");
    await guard();
    let pub = await api(endpoint(publicRepo));
    if (!pub.permissions?.push) throw Error("缺少展廳發布權限。");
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
function encode(value, isCatalogue) {
  let bytes = encoder.encode(isCatalogue ? packCatalogue(value) : JSON.stringify(value));
  if (isCatalogue && bytes.length > 85_000_000) bytes=encoder.encode(packCatalogue(value,true,false));
  if (isCatalogue && bytes.length > 85_000_000) bytes=encoder.encode(packCatalogue(value,false));
  if (bytes.length > 85_000_000)
    throw Error("資料超過 85 MB，請縮小影音或移除大型檔案。");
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
async function file(repo, path, ref = "main") {
  const meta = await api(contents(repo, path, ref), { accept: "application/vnd.github.object+json" });
  return { data: await blobData(repo, meta), sha: meta.sha };
}
async function write(repo, path, data, sha, message) {
  return (
    await api(endpoint(repo, "/contents/" + path), {
      method: "PUT",
      body: { branch: "main", sha, message, content: encode(data, repo === publicRepo && path === publicPath) },
    })
  ).content.sha;
}
export async function state() {
  await guard();
  let result = await file(privateRepo, privatePath);
  validate(result.data);
  stateSha = result.sha;
  loadedRevision = result.data.rev;
  return result.data;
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
    Object.values(x.layout).forEach(validateMount);
  }
}
async function save(s) {
  validate(s);
  if (s.rev !== loadedRevision) throw Error("版本已變更，請重新載入。");
  let next = s.rev + 1;
  await guard();
  stateSha = await write(
    privateRepo,
    privatePath,
    { ...s, rev: next },
    stateSha,
    "Save gallery studio revision " + next,
  );
  loadedRevision = next;
  return next;
}
const workFields = [
  ..."id title artist category type description src tiles source voice captions subtitle room wall x y z width height rotate kelvin power angle lx ly lz".split(" "),
  ...mountFields,
];
function pick(obj, keys) {
  return Object.fromEntries(
    keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]),
  );
}
export function exhibition(s, x) {
  return {
    ...pick(
      x,
      "id title description start end playlist volume fade".split(" "),
    ),
    works: x.ids.map((id) =>
      pick(resolveMount({ ...s.arts.find((a) => a.id === id), ...x.layout[id] }), workFields),
    ),
  };
}
let sourceFile, pagesFile, lastRead, reading, epoch = 0;
function invalidatePublication() {
  epoch++;
  lastRead = undefined;
  reading = undefined;
}
async function loadPublication() {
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
    lastRead = checkedAt;
    return cachedPublication(id);
  } finally {
    if (request === reading) reading = undefined;
  }
}
const taipeiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" });
export function publicationState(db, show, snapshot) {
  return describePublication(exhibition(db, show), show, snapshot, taipeiDate.format());
}
export function publicationChanges(db, show, snapshot) {
  return listChanges(exhibition(db, show), snapshot.live);
}
export async function versions() {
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
export async function post(op, input, approvedSource) {
  let body = structuredClone(input);
  if (op === "save") return save(body);
  if (op === "restore") {
    let old = (await file(privateRepo, privatePath, body.version)).data;
    old.rev = body.rev;
    return save(old);
  }
  let knownSha = stateSha;
  let latest = await file(privateRepo, privatePath);
  if (latest.sha !== knownSha || latest.data.rev !== body.rev)
    throw Error("草稿已由其他裝置更新，請重新登入。");
  let s = latest.data,
    x = s.shows.find((a) => a.id === body.id);
  if (!x || !["publish", "end"].includes(op)) throw Error("找不到展覽。");
  let today = taipeiDate.format();
  if (
    op === "publish" &&
    (!x.ids.length || (x.start && today < x.start) || (x.end && today > x.end))
  )
    throw Error("請選擇作品並於展期內發布。");
  const meta = await api(contents(publicRepo, publicPath), { accept: "application/vnd.github.object+json" });
  const previous = meta.sha === sourceFile?.sha ? sourceFile.data : requireCatalogue(await blobData(publicRepo, meta));
  const index = previous.findIndex(show => show.id === x.id);
  const projection = op === "publish" ? exhibition(s, x) : null;
  if (!samePublication(previous[index] ?? null, projection)) {
    if (approvedSource !== undefined && !samePublication(previous[index] ?? null, approvedSource)) {
      throw Object.assign(Error("此展的公開版本已變更，請重新核對再送出。"), {reviewRequired:true});
    }
    const items = previous.slice();
    if (index < 0) items.unshift(projection);
    else if (projection) items[index] = projection;
    else items.splice(index, 1);
    await prepareWallImages(items,previous);
    let sha;
    try {
      sha = await write(publicRepo, publicPath, items, meta.sha,
        projection ? "Publish curated exhibition" : "Archive curated exhibition");
    } catch (error) {
      invalidatePublication();
      if (!error.status || error.status >= 500) error.publicUncertain = true;
      throw error;
    }
    sourceFile = { data: items, sha };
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
