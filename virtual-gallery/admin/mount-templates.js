import { paintWallMount } from "./mount-editor.js?v=studio85";
import { mountSpec, mountKind } from "../mount-spec.js?v=mount83";
import { mountFields } from "../mount-fields.js?v=desk33";

// Explicit defaults replace any decoration inherited from the destination's library record.
function snapshot(art) {
  const base = {
    mount: "畫框",
    frame: "木框", finish: "霧面", mat: .07, frameWidth: .06, depth: .05,
  };
  base.mount=mountKind(art.mount) || base.mount;
  art={...art,mount:base.mount};
  if(["掛軸","手卷"].includes(base.mount))Object.assign(art,{frame:"無框",frameWidth:0,glazing:"無罩"});
  return Object.fromEntries(mountFields.map(key => [key, art[key] ?? base[key] ?? null]));
}

const recipes = [
  ["油畫", "胡桃木浮框", {profile:"浮框", woodSpecies:"胡桃木", frameWidth:.047, depth:.055, mat:0, surfaceSheen:.22}],
  ["油畫", "古典暖金凹面框", {profile:"內凹框", frame:"金屬框", metalFinish:"黃銅", frameColor:"#ac8852", frameWidth:.085, depth:.052, mat:0, surfaceSheen:.46}],
  ["西畫", "水彩棉紙斜面框", {profile:"斜面框", woodSpecies:"梣木", matMaterial:"棉紙", matColor:"#f1ebde", frameWidth:.026, mat:.082, depth:.031}],
  ["西畫", "素描細黑平框", {profile:"平框", woodSpecies:"白橡木", surfaceCover:"包膜", filmPattern:"素色", frameColor:"#292a28", matColor:"#eae8de", frameWidth:.016, mat:.064, depth:.032, surfaceSheen:.12}],
  ["水墨", "素絹淺木鏡片", {mount:"鏡片", profile:"階梯框", woodSpecies:"白橡木", silkPattern:"素絹", silkColor:"#cec4aa", frameWidth:.032, mat:.064, mirrorEnd:.095, depth:.041, surfaceSheen:.18}],
  ["水墨", "石青三色裱", {mount:"掛軸", scrollStyle:"三色裱", silkPattern:"織錦", silkColor:"#43585c", accentColor:"#cabf9e", thirdColor:"#9c926e", mat:.064, topBorder:.30, bottomBorder:.20, rodDiameter:.042}],
  ["水墨", "山水大鑲手卷", {mount:"手卷", handscrollStyle:"大鑲手卷", headLength:.35, tailLength:.56, mat:.032, silkPattern:"素絹", silkColor:"#99977e", accentColor:"#cbb791", thirdColor:"#eee4ce"}],
  ["水墨", "墨綠布面蝴蝶冊", {mount:"冊頁", albumStyle:"蝴蝶裝", albumCoverColor:"#54625b", albumLeafColor:"#e6ddc9", mat:.026}],
  ["書法", "宣紙懸浮盒框", {profile:"立體盒框", woodSpecies:"胡桃木", matColor:"#b5a690", matMaterial:"亞麻", linerColor:"#51483d", frameWidth:.031, depth:.066, floatLift:.012, mat:.072, glazing:"低反射玻璃"}],
  ["書法", "胡桃木窄框", {mount:"畫框",frame:"木框",profile:"平框",woodSpecies:"胡桃木",frameColor:"#51372a",frameWidth:.027,mat:.076,depth:.047,matMaterial:"亞麻",matColor:"#dfd8c9",surfaceSheen:.28,glazing:"低反射玻璃"}],
  ["書法", "月白宣和裱", {mount:"掛軸", scrollStyle:"宣和裱", silkPattern:"素絹", silkColor:"#666f69", accentColor:"#c5c1aa", thirdColor:"#876f4e", rodMaterial:"漆軸", mat:.04, topBorder:.33, bottomBorder:.22, rodDiameter:.044}],
  ["攝影", "攝影白卡典藏框", {mount:"畫框", frame:"木框", profile:"平框", woodSpecies:"梣木", frameColor:"#333331", matColor:"#f4f1e9", matMaterial:"棉紙", frameWidth:.018, mat:.065, depth:.032, surfaceSheen:.16}],
  ["攝影", "攝影鋁板懸浮裱", {mount:"無框板裱", frame:"無框", frameWidth:0, mat:0, boardMaterial:"鋁複合板", boardThickness:.003, wallStandoff:.018, surfaceSheen:.22}],
  ["攝影", "攝影壓克力面裱", {mount:"壓克力面裱", frame:"無框", frameWidth:0, mat:0, boardMaterial:"鋁複合板", boardThickness:.003, acrylicThickness:.006, wallStandoff:.018, surfaceSheen:.82}],
  ["設計", "海報窄邊鋁框", {mount:"畫框", frame:"金屬框", profile:"平框", metalFinish:"鋁合金", frameWidth:.012, mat:0, depth:.022, surfaceSheen:.38}],
  ["設計", "設計原木浮框", {mount:"畫框", frame:"木框", profile:"浮框", woodSpecies:"白橡木", frameWidth:.026, mat:0, depth:.04, surfaceSheen:.20}],
  ["設計", "設計輸出硬板裱", {mount:"無框板裱", frame:"無框", frameWidth:0, mat:0, boardMaterial:"發泡板", boardThickness:.01, wallStandoff:0, surfaceSheen:.14}],
  ["無框", "無框只加厚度", {mount:"無框板裱", frame:"無框", frameWidth:0, mat:0, boardMaterial:"木質板", boardThickness:.01, wallStandoff:0}],
];

const featured = ["胡桃木浮框","胡桃木窄框","月白宣和裱","攝影白卡典藏框","無框只加厚度"];
const categories = [
  ["書法", /書法|書藝|篆刻|書道/], ["水墨", /水墨|國畫|山水|工筆/],
  ["攝影", /攝影|相片|照片/], ["設計", /設計|海報|印刷/],
  ["油畫", /油畫|油彩/], ["西畫", /西畫|水彩|版畫|素描|粉彩/],
];
function initialFamily(art) {
  const family = categories.find(([,pattern]) => pattern.test(art.category || ""));
  if (family) return family[0];
  if (["手卷","冊頁","鏡片"].includes(art.mount)) return "水墨";
  if (mountKind(art.mount) === "掛軸") return "書法";
  return "精選";
}

function preview(settings) {
  const example = { ...settings, width:.58, height:.46 };
  if (example.mount === "掛軸") {example.width=.37;example.height=.67;}
  if (example.mount === "手卷") {example.width=1.48;example.height=.36;}
  const spec = mountSpec(example);
  const scale = Math.min(79/spec.width,46/spec.height);
  const stage = document.createElement("span");
  stage.className = "mount-swatch-stage";
  stage.setAttribute("aria-hidden","true");
  const piece = document.createElement("span");
  piece.className = "mount-swatch-piece";
  Object.assign(piece.style, {
    width:example.width*scale+"px",height:example.height*scale+"px",
    marginLeft:-(spec.left+spec.right)*scale/2+"px",marginTop:(spec.bottom+spec.top)*scale/2+"px",
  });
  paintWallMount(piece,example);
  const paper = document.createElement("i");
  paper.className="mount-swatch-paper";
  if (spec.isBoard) {
    paper.style.boxShadow="1px 1px 0 "+spec.boardEdgeColor+", 2px 2px 0 "+spec.boardEdgeColor;
    if (spec.isAcrylic) paper.classList.add("acrylic");
  }
  piece.append(paper);
  stage.append(piece);
  return stage;
}

const lastFilter = new Map();

function recipePicker(artwork, apply) {
  const art = () => typeof artwork === "function" ? artwork() : artwork;
  const section = document.createElement("div");
  section.className = "mount-recipe-picker";
  const label = document.createElement("label");
  label.className = "mount-recipe-filter";
  label.append("裝裱樣式");
  const filter = document.createElement("select");
  filter.setAttribute("aria-label","篩選裝裱樣式");
  for (const family of ["精選", ...categories.map(([name])=>name), "無框", "全部"]) {
    filter.add(new Option(family,family));
  }
  filter.value = lastFilter.get(art().id) || initialFamily(art());
  label.append(filter);
  const grid = document.createElement("div");
  grid.className = "mount-recipe-cards";
  grid.setAttribute("role","group");
  grid.setAttribute("aria-label","套用裝裱樣式");
  const buttons = recipes.map(([family,title,options]) => {
    const settings = snapshot(options);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.mountRecipe = title;
    const name = document.createElement("span");
    name.textContent = title;
    button.append(preview(settings),name);
    button.onclick = () => { apply(settings); };
    grid.append(button);
    return {button,settings,family,title};
  });
  function update() {
    const settings = snapshot(art());
    for(const recipe of buttons) {
      recipe.button.hidden = !(filter.value === "全部" || filter.value === recipe.family ||
        filter.value === "精選" && featured.includes(recipe.title));
      const exact = mountFields.every(key => settings[key] === recipe.settings[key]);
      recipe.button.setAttribute("aria-pressed",String(exact));
    }
  }
  const initial = snapshot(art());
  const current = buttons.find(recipe => mountFields.every(key=>initial[key] === recipe.settings[key]));
  if (!lastFilter.has(art().id) && current) filter.value = current.family;
  filter.onchange = () => {lastFilter.set(art().id, filter.value);update();};
  const reference = document.createElement("a");
  reference.href = "https://ws.tfri.gov.tw/001/Upload/OldFile/files/116%E5%B0%88%E8%A8%8A_%E6%9E%97%E6%A5%AD%E8%AB%96%E5%A3%8708.pdf";
  reference.target = "_blank";
  reference.rel = "noopener noreferrer";
  reference.textContent = "傳統裝裱圖解（林業試驗所 PDF）";
  const source = document.createElement("small");
  const classification = document.createElement("a");
  classification.href = "https://kmweb.moa.gov.tw/subject/subject.php?id=47169";
  classification.target = "_blank";
  classification.rel = "noopener noreferrer";
  classification.textContent = "農業部裝裱分類";
  source.append(classification, " · ", reference);
  update();
  section.append(label, grid, source);
  return {section, update};
}

export function mountTemplates(host, artwork, apply, db, changed) {
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "我的常用裝裱";
  const stored = db.mountStyles ?? [];
  const label = document.createElement("label");
  label.textContent = "私人樣式名稱";
  const name = document.createElement("input");
  name.type = "text";
  name.maxLength = 60;
  label.append(name);
  const save = button("儲存目前裝裱");
  const choose = document.createElement("label");
  choose.textContent = "已儲存的樣式";
  const list = document.createElement("select");
  list.setAttribute("aria-label", "已儲存的樣式");
  choose.append(list);
  const use = button("套用到這件作品");
  const remove = button("刪除樣式");
  const actions = document.createElement("div");
  actions.className = "bar";
  actions.append(use, remove);
  const status = document.createElement("small");
  status.setAttribute("role", "status");
  const form = document.createElement("div");
  form.append(label, save, choose, actions, status);
  details.append(summary, form);
  const picker = recipePicker(artwork, apply);
  host.replaceChildren(picker.section, details);

  function button(text) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = text;
    return el;
  }
  function refresh(selected) {
    list.replaceChildren(...stored.map(s => new Option(s.name, s.id)));
    if (selected) list.value = selected;
    if (!stored.length) list.add(new Option("尚無私人樣式", ""));
    list.disabled = use.disabled = remove.disabled = !stored.length;
  }
  save.onclick = () => {
    const title = name.value.trim();
    if (!title) {
      status.textContent = "請輸入樣式名稱。";
      name.focus();
      return;
    }
    let style = stored.find(s => s.name === title);
    if (style && !confirm("更新「" + title + "」的裝裱設定？")) return;
    if (!style) {
      style = { id: crypto.randomUUID(), name: title };
      stored.push(style);
    }
    style.settings = snapshot(typeof artwork === "function" ? artwork() : artwork);
    db.mountStyles = stored;
    changed();
    refresh(style.id);
    name.value = "";
    status.textContent = "已加入常用裝裱。";
  };
  use.onclick = () => {
    const style = stored.find(s => s.id === list.value);
    if (!style) return;
    apply(snapshot(style.settings));
    status.textContent = "已套用「" + style.name + "」。";
  };
  remove.onclick = () => {
    const index = stored.findIndex(s => s.id === list.value);
    if (index < 0 || !confirm("刪除常用樣式「" + stored[index].name + "」？")) return;
    stored.splice(index, 1);
    changed();
    refresh();
    status.textContent = "已刪除常用樣式。";
  };
  refresh();
  return picker.update;
}
