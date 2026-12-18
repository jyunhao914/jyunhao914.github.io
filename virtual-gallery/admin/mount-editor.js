import {veneers,grainTile,railColor} from "../frame-material.js?v=touch100";
import {mountHistory} from "./mount-history.js?v=touch100";
import {recommendMount,resolveMount} from "./auto-mount.js?v=stairs115";
import { mountChoices, mountFields } from "../mount-fields.js?v=touch100";
import { mountSpec, mountKind, frameProfiles, scrollBands, handscrollBands, albumPanels, mirrorBands } from "../mount-spec.js?v=touch100";

const framePalettes = [
  ["胡桃與暖白", { frameColor: "#624532", matColor: "#f3ebd9" }],
  ["墨黑與象牙", { frameColor: "#292c2b", matColor: "#f0efe4" }],
  ["香檳與石灰", { frameColor: "#b7a17c", matColor: "#d7d6ca" }],
  ["煙灰與靛青", { frameColor: "#797d76", matColor: "#404d57" }],
];
const scrollPalettes = [
  ["月白石青", { silkColor: "#c8d1c9", accentColor: "#465d62", thirdColor: "#efe9d4", rodColor: "#493c32" }],
  ["茶褐米金", { silkColor: "#b6a285", accentColor: "#d9c8a3", thirdColor: "#796043", rodColor: "#523c2c" }],
  ["黛藍銀灰", { silkColor: "#465765", accentColor: "#b9bcb1", thirdColor: "#d4c291", rodColor: "#303331" }],
  ["藕灰棗紅", { silkColor: "#b8a7a2", accentColor: "#744742", thirdColor: "#e2c8b0", rodColor: "#453830" }],
];

const albumPalettes = [
  ["月白墨藍", {albumLeafColor:"#ede8d7", albumCoverColor:"#384b5b"}],
  ["象牙赭石", {albumLeafColor:"#f1eadb", albumCoverColor:"#955f44"}],
  ["米紙靛青", {albumLeafColor:"#e2ceb0", albumCoverColor:"#434c61"}],
  ["茶箋松綠", {albumLeafColor:"#d9c5a6", albumCoverColor:"#525e52"}],
];
const mirrorPalettes = [
  ["胡桃與月白絹", {frameColor:"#624532", silkColor:"#c8d1c9"}],
  ["墨框與灰絹", {frameColor:"#292c2b", silkColor:"#b8b9ae"}],
  ["暖金與黛青", {frameColor:"#b7a17c", silkColor:"#63716e"}],
  ["淺木與米絹", {frameColor:"#b49065", silkColor:"#d7c69e"}],
];
function elem(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

const openSections = new Set();

// One listener for both editors, including when the preview has focus.
// Leave text editing, other tools and dialogs to their native shortcuts.
export function mountShortcut(e){
  if(!(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing || e.defaultPrevented)return;
  const key=e.key.length===1 && /[a-z]/i.test(e.key) ? e.key.toLowerCase() :
    e.code==="KeyZ" ? "z" : e.code==="KeyY" ? "y" : "";
  if(key!=="z" && !(key==="y" && e.ctrlKey && !e.shiftKey))return;
  if(e.target.closest?.('dialog,textarea,[contenteditable],input:not([data-mount-field])'))return;
  const button=document.querySelector(e.shiftKey || key==="y" ? "[data-mount-redo]" : "[data-mount-undo]");
  if(!button?.getClientRects().length || button.closest("[inert]"))return;
  e.preventDefault();
  button.click();
}

export function mountEditor(host, art, save, addTemplates, {exhibit=art, overrides=()=>art, original={}}={}) {
  const history=mountHistory(exhibit,art.id,overrides);
  const heading=elem("div",undefined,"mount-current");
  const current=elem("strong"),actions=elem("div",undefined,"mount-history");
  current.setAttribute("aria-live","polite");
  actions.setAttribute("role","group");
  actions.setAttribute("aria-label","裝裱修改紀錄");
  function historyButton(redo){
    const button=elem("button");
    button.type="button";
    button.dataset[redo?"mountRedo":"mountUndo"]="";
    button.setAttribute("aria-keyshortcuts",redo?"Meta+Shift+Z Control+Shift+Z Control+Y":"Meta+Z Control+Z");
    button.innerHTML='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3 2 8l5 5M3 8h8a6 6 0 0 1 6 6v2"/></svg>';
    button.append(redo?"重做":"復原");
    button.onclick=()=>restoreStep(redo);
    actions.append(button);
    return button;
  }
  const undo=historyButton(false),redo=historyButton(true);
  heading.append(current,actions);
  const mode=elem("div",undefined,"auto-mount");
  const auto=elem("button","自動裝裱"),manual=elem("button","手動調整");
  const note=elem("small");
  note.setAttribute("aria-live","polite");
  auto.type=manual.type="button";
  auto.dataset.autoMount="on";
  manual.dataset.autoMount="off";
  auto.onclick=()=>{
    const proposed=recommendMount(art);
    if(proposed && !art.autoMount)apply({...proposed.settings,autoMount:true});
  };
  manual.onclick=()=>{if(art.autoMount)apply({autoMount:false});};
  mode.append(auto,manual,note);
  let refreshRecipes;
  const title = host.querySelector("legend");
  host.onkeydown = e => {
    if (e.code === "Space" && e.target.closest("button,summary")) e.stopPropagation();
  };
  let paletteList;
  const sizeReadout=elem("div",undefined,"mount-size-readout");
  sizeReadout.setAttribute("role","status");
  sizeReadout.setAttribute("aria-label","裝裱尺寸，寬乘高");
  const imageSize=elem("span"), outerSize=elem("span");
  sizeReadout.append(imageSize,outerSize);
  const cmFormat=new Intl.NumberFormat("zh-Hant",{maximumFractionDigits:2,useGrouping:false});
  const sizeText=(width,height)=>cmFormat.format(width*100)+" × "+cmFormat.format(height*100)+" 公分";
  // Truncate the physical ceiling to the same hundredth of a centimetre shown on screen.
  const availableLiftCm = spec => Math.floor((spec.maxLift + Number.EPSILON) * 10000) / 100;
  const sides=["matTop","matBottom","matLeft","matRight"];
  function linkedSides(spec,key) {
    if(!spec.separateMat || (key!=="mat" && key!=="mirrorEnd"))return [];
    if(!spec.isMirror)return key==="mat" ? sides : [];
    const vertical=(key==="mat")===(spec.w>spec.h);
    return vertical ? sides.slice(0,2) : sides.slice(2);
  }
  function displayValue(spec,key) {
    const linked=linkedSides(spec,key);
    if(!linked.length)return spec[key] ?? art[key];
    return linked.every(k=>spec[k]===spec[linked[0]]) ? spec[linked[0]] : "";
  }
  // Update the controls in place, including controls whose defaults depend on other fields.
  function refresh(restored=false) {
    const spec = mountSpec(art);
    const choice=recommendMount(art);
    auto.disabled=!choice;
    auto.setAttribute("aria-pressed",String(art.autoMount===true));
    manual.setAttribute("aria-pressed",String(art.autoMount!==true));
    note.textContent=choice ? (art.autoMount ? "已套用" : "建議")+"「"+choice.name+"」 · "+choice.why+
      (art.autoMount ? "。更動細節會切換為手動。" : "。") : "請先填寫作品的實際寬高。";
    const imageText="畫心 "+sizeText(spec.w,spec.h), outerText="裝裱完成 "+sizeText(spec.width,spec.height);
    if(imageSize.textContent!==imageText)imageSize.textContent=imageText;
    if(outerSize.textContent!==outerText)outerSize.textContent=outerText;
    const isScroll=spec.isScroll, isHand=spec.isHandscroll, textile=isScroll || isHand;
    const album=spec.isAlbum, mirror=spec.isMirror, board=spec.isBoard, frameMount=!textile && !album && !board;
    const isFramed = frameMount && art.frame !== "無框";
    const formName = isScroll ? spec.scrollStyle+"掛軸" : isHand ? spec.handscrollStyle :
      album ? spec.albumStyle+"冊頁" : board || mirror ? art.mount :
      isFramed ? spec.frame+"・"+spec.profile : "無框";
    if(current.textContent!==formName)current.textContent=formName;
    const [back,forward]=history.counts();
    undo.disabled=!back;
    redo.disabled=!forward;
    undo.title=back?"復原上一步（⌘Z / Ctrl+Z）・可復原 "+back+" 步":"尚無可復原的裝裱調整";
    redo.title=forward?"重做（⇧⌘Z / Ctrl+Shift+Z）・可重做 "+forward+" 步":"尚無可重做的裝裱調整";
    refreshRecipes?.();
    // Keep one control per field. Move shared controls only when switching
    // construction, so a slider never loses focus during a live preview.
    const tabNames=board ? ["背板","表面"] : album ? ["頁紙","封面"] :
      textile ? ["裱料","軸頭"] : ["畫框",mirror ? "裱料" : "內襯"];
    for(const [i,name] of tabNames.entries()){
      if(sections[i+1].tab.textContent!==name)sections[i+1].tab.textContent=name;
    }
    const frameHost=frameMount ? frameBase : form;
    if(frameChoice.parentElement.parentElement!==frameHost){
      if(frameMount)frameBase.prepend(frameChoice.parentElement);
      else form.append(frameChoice.parentElement);
    }
    const edges=frameMount ? liningEdge : paper;
    if(matWidth.parentElement.parentElement!==edges)edges.prepend(matWidth.parentElement);
    const silkHost=mirror ? liningEdge : paper;
    for(const el of [silkPattern,silkColor]){
      if(el.parentElement.parentElement!==silkHost)silkHost.append(el.parentElement);
    }
    const visibility = {
      scroll:isScroll, hand:isHand, textile, album, mirror, silk:textile || mirror, board,
      acrylic:spec.isAcrylic, trim:!board, paper:textile || album,
      separateMat:spec.separateMat, picture:frameMount, framed:isFramed, card:frameMount && !mirror,
      wood:isFramed && (spec.frame==="木框" || spec.woodGrain),metal:isFramed && spec.frame==="金屬框",
      grain:spec.woodGrain,
      textured:isFramed && (spec.surfaceCover==="包膜" ? spec.filmPattern!=="素色" : spec.railTexture!=="素面"),
      box: isFramed && spec.profile === "立體盒框",
      bevel: isFramed && !mirror && !spec.isBox,
      doubleMat: isFramed && !mirror && !spec.isBox,
      lining: spec.isBox || spec.linerWidth>0,
      natural: isFramed && spec.surfaceCover!=="包膜",
      film: isFramed && spec.surfaceCover === "包膜",
      accent: isHand || isScroll && spec.scrollStyle !== "一色裱",
      third: isHand || isScroll && ["三色裱", "宣和裱"].includes(spec.scrollStyle),
    };
    const sheenHost=board ? boardSurface : texture;
    if(sheen.parentElement.parentElement!==sheenHost){
      if(board)boardSurface.append(sheen.parentElement);
      else natural.before(sheen.parentElement);
    }
    for (const group of host.querySelectorAll("[data-mount-when]"))
      group.hidden = !visibility[group.dataset.mountWhen];
    host.querySelector('[data-mount-field="mat"]').parentElement.firstChild.textContent =
      (album ? "頁面留邊" : isHand || mirror && art.width>art.height ? "上下裱邊寬" :
        isScroll || mirror ? "左右裱邊寬" : isFramed ? "內襯四邊同寬" : "卡紙寬") + "（公分）";
    host.querySelector('[data-mount-field="mirrorEnd"]').parentElement.firstChild.textContent =
      (art.width>art.height ? "左右耳寬" : "上下天地寬") + "（公分）";
    host.querySelector('[data-mount-field="matColor"]').parentElement.firstChild.textContent =
      isHand ? "引首與拖尾紙色" : visibility.box ? "背板色" : "內襯色";
    host.querySelector('[data-mount-field="matMaterial"]').parentElement.firstChild.textContent =
      visibility.box ? "背板材質" : "內襯材質";
    host.querySelector('[data-mount-field="linerMaterial"]').parentElement.firstChild.textContent =
      visibility.box ? "框內側材質" : "第二層材質";
    host.querySelector('[data-mount-field="linerColor"]').parentElement.firstChild.textContent =
      visibility.box ? "框內側顏色" : "第二層顏色";
    const width=host.querySelector('[data-mount-field="linerWidth"]');
    const limit=+(Math.min(.05,spec.matTop,spec.matBottom,spec.matLeft,spec.matRight)*1000).toFixed(3);
    width.max=limit; width.disabled=limit===0;
    edgeHelp.textContent=limit ? "露邊可設 0 到 "+limit+" mm。設為 0 即為單層。" : "請先為內襯四邊留白，再增加第二層。";
    host.querySelector('[data-mount-field="frame"]').parentElement.firstChild.textContent=frameMount?"框材":"改用畫框";
    host.querySelector('[data-mount-field="floatLift"]').max = availableLiftCm(spec);
    host.querySelector('[data-mount-field="thirdColor"]').parentElement.firstChild.textContent =
      isHand ? "隔水細邊色" : spec.scrollStyle === "宣和裱" ? "仿古細邊色" : "副隔水色";
    if(board) {
      const backing=spec.boardThickness, cover=spec.isAcrylic ? spec.acrylicThickness : 0, gap=spec.wallStandoff;
      const profile=host.querySelector("#mount-board-section");
      const mm=value=>cmFormat.format(1000*value);
      profile.querySelector("[data-board-gap]").style.flexGrow=gap*1000;
      const core=profile.querySelector("[data-board-backing]");
      core.style.flexGrow=backing*1000;core.style.backgroundColor=spec.boardEdgeColor;
      core.dataset.boardBacking=spec.boardMaterial;
      const face=profile.querySelector("[data-board-cover]");
      face.style.flexGrow=cover*1000;face.hidden=!cover;
      profile.querySelector("figcaption").textContent=(gap ? "離牆 "+mm(gap)+" mm" : "貼牆")+
        " · 背板 "+mm(backing)+" mm"+(cover ? " · 壓克力 "+mm(cover)+" mm" : "")+
        "　總厚 "+mm(backing+cover)+" mm";
    }
    for (const summary of host.querySelectorAll("[data-sample-value]")) summary.textContent = spec[summary.dataset.sampleValue];
    for (const button of host.querySelectorAll("[data-mount-sample]")) {
      button.setAttribute("aria-pressed", String(spec[button.dataset.sampleKey] === button.dataset.mountSample));
    }
    for (const input of host.querySelectorAll("[data-mount-field]")) {
      const key = input.dataset.mountField;
      let value = displayValue(spec,key);
      if(key==="mat" || key==="mirrorEnd") {
        input.placeholder=value==="" ? "已分邊設定" : "";
        input.required=value!=="";
      }
      if (key === "mount") value = board ? art.mount : album ? "冊頁" : mirror ? "鏡片" : isHand ? "手卷" : isScroll ? "掛軸" : "畫框";
      if (key === "frame") value = frameMount ? spec.frame : "";
      if(key==="linerWidth")value=spec.linerWidth;
      if (key === "finish") value = art.finish || "霧面";
      const factor=Number(input.dataset.factor) || 1;
      if(factor!==1 && value!=="")value=+(value*factor).toFixed(2);
      // Keep a partially entered decimal usable on touch keyboards.
      if (restored || document.activeElement !== input || input.type !== "number") input.value = value;
      if(input.type==="range"){
        const text=input.value+"%";
        input.parentElement.querySelector("output").textContent=text;
        input.setAttribute("aria-valuetext",text);
      }
    }
    railScale.parentElement.firstChild.textContent=spec.woodGrain ? "木紋長度" : "紋理比例";
    if(isHand && matColor.parentElement.parentElement!==paper)paper.append(matColor.parentElement);
    if(!isHand && matColor.parentElement.parentElement!==lining)matMaterial.parentElement.after(matColor.parentElement);
    const palettes = album ? albumPalettes : mirror ? mirrorPalettes : textile ? scrollPalettes : framePalettes;
    if (paletteList !== palettes) {
      paletteList = palettes;
      swatches.replaceChildren(...palettes.map(([name, colors]) => {
        const b = elem("button", undefined, "mount-palette");
        b.type = "button";
        b.dataset.mountPalette = name;
        const chips = elem("span", undefined, "mount-chips");
        chips.setAttribute("aria-hidden", "true");
        for (const color of Object.values(colors)) {
          const chip = elem("i");
          chip.style.backgroundColor = color;
          chips.append(chip);
        }
        b.append(chips, name);
        b.onclick = () => apply(colors);
        return b;
      }));
    }
    palettes.forEach(([,colors], i) => swatches.children[i].setAttribute(
      "aria-pressed", Object.entries(colors).every(([key, value]) => spec[key].toLowerCase() === value)
    ));
  }
  function apply(patch, gesture) {
    // A manual adjustment pins the resolved materials and sizes at this revision.
    const pin=art.autoMount===true && patch.autoMount!==true;
    const delta = pin ? {...recommendMount(art)?.settings,...patch,autoMount:false} : {...patch};
    if (delta.mount) delta.mount=mountKind(delta.mount);
    if (["掛軸","手卷"].includes(delta.mount)) {
      Object.assign(delta,{frame:"無框",frameWidth:0,glazing:"無罩"});
    }
    if (delta.profile === "立體盒框" && art.profile !== delta.profile && !("depth" in delta) && art.floatLift == null) {
      delta.depth = Math.max(.06, mountSpec(art).depth);
      delta.floatLift = .01;
    }
    const next = mountSpec({...art,...delta});
    if (next.isBox) {
      const lift = Math.min(next.floatLift, availableLiftCm(next) / 100);
      if (lift !== (delta.floatLift ?? art.floatLift)) delta.floatLift = lift;
    }
    for (const key of Object.keys(delta)) {
      if (!pin && (Object.is(delta[key],art[key]) || (delta[key] == null && art[key] == null)))delete delta[key];
    }
    if (!Object.keys(delta).length) return;
    const before=history.read();
    Object.assign(art,delta);
    save(delta);
    history.record(before,gesture);
    refresh();
  }
  function restoreStep(redo){
    const step=history.move(redo);
    if(!step){refresh();return;}
    // Recompute automatic mounts with the current display dimensions. Only
    // mount fields are restored, even if the work has since moved or resized.
    const resolved=resolveMount({...original,...step.target,width:art.width,height:art.height,
      category:art.category,type:art.type,room:art.room});
    for(const key of [...mountFields,"autoMount"]){
      if(Object.hasOwn(resolved,key))art[key]=resolved[key];
      else delete art[key];
    }
    save(step.delta,step.inherited);
    refresh(true);
  }
  function section(title, when) {
    const group = elem(title ? "details" : "div", undefined, "mount-section");
    if (when) group.dataset.mountWhen = when;
    if (title) {
      group.append(elem("summary", title));
      group.open = openSections.has(title);
      group.addEventListener("toggle", () => {
        if (!group.isConnected) return;
        if (group.open) openSections.add(title);
        else openSections.delete(title);
      });
    }
    const grid = elem("div", undefined, "mount-grid");
    group.append(grid);
    host.append(group);
    return grid;
  }
  function shapeSamples(key, caption, when) {
    const grid = section(caption, when);
    const current = elem("small",undefined,"mount-recap");
    current.dataset.sampleValue=key;
    grid.parentElement.querySelector("summary").append(current);
    grid.className = "mount-samples";
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", caption);
    for (const name of mountChoices[key]) {
      const button = elem("button");
      button.type = "button";
      button.dataset.mountSample = name;
      button.dataset.sampleKey = key;
      button.onclick = () => apply({ [key]:name });
      const sample = elem("span", undefined, "mount-example");
      sample.setAttribute("aria-hidden", "true");
      if (key === "profile") {
        const slice = elem("i", undefined, "frame-slice");
        const points = frameProfiles[name].map(([u,v]) => 100*u + "% " + (100-100*v) + "%");
        slice.style.clipPath = "polygon(" + points.join(",") + ")";
        if (name === "立體盒框") {
          sample.classList.add("box-example");
          const backing=elem("i", undefined, "box-example-backing");
          sample.append(backing);
        }
        sample.append(slice);
      } else if (key === "albumStyle") {
        const example={mount:"冊頁", albumStyle:name, width:.29, height:.30, mat:.045,
          albumLeafColor:"#e6dcc4",albumCoverColor:"#515f58"};
        const spec=mountSpec(example);
        const scale=Math.min(62/spec.width,54/spec.height);
        const canvas=elem("i",undefined,"album-sample");
        canvas.style.width=example.width*scale+"px";
        canvas.style.height=example.height*scale+"px";
        canvas.style.left="calc(50% - "+(spec.right+spec.left)*scale/2+"px)";
        canvas.style.top="calc(50% + "+(spec.top+spec.bottom)*scale/2+"px)";
        canvas.append(elem("i",undefined,"paper-sample"));
        paintWallMount(canvas,example);
        sample.append(canvas);
      } else {
        const hand=key === "handscrollStyle";
        const canvas = elem("i", undefined, hand ? "handscroll-sample" : "scroll-sample");
        canvas.append(elem("i", undefined, "paper-sample"));
        paintWallMount(canvas, {
          width:hand ? 1.2 : .48, height:hand ? .36 : .78, mat:hand ? .085 : .12,
          topBorder:.44, bottomBorder:.25, headLength:.48, tailLength:.34, rodDiameter:.055,
          mount:hand ? "手卷" : "掛軸", [key]:name, silkColor:"#aeb8ac", accentColor:"#506567", thirdColor:"#c19668"
        });
        sample.append(canvas);
      }
      button.append(sample, name);
      grid.append(button);
    }
  }
  function control(parent, key, label, opts, when) {
    const wrap = elem("label", label);
    if (when) wrap.dataset.mountWhen = when;
    const input = elem(opts.choices ? "select" : "input");
    input.dataset.mountField = key;
    if (opts.choices) {
      const aliases = key === "handscrollStyle" ? {"大鑲手卷":"大鑲手卷（翻邊）","套邊手卷":"套邊手卷（包邊）"} : {};
      input.append(...opts.choices.map(value => new Option(aliases[value] ?? value, value)));
    }
    else {
      input.type = opts.type;
      if (opts.type === "number" || opts.type === "range") {
        input.min = opts.min;
        input.max = opts.max;
        input.step = opts.type === "number" ? "any" : "1";
        if (opts.type === "number") {
          input.dataset.factor = String(opts.factor || 100);
          input.inputMode = "decimal";
          input.required = true;
        }
      }
    }
    if(input.type==="range"){
      input.dataset.factor="100";
      wrap.append(elem("output"));
    }
    if (input.type === "color") wrap.className = "mount-color";
    wrap.append(input);
    parent.append(wrap);
    let gesture;
    input.addEventListener("focus",()=>{gesture={};});
    input.addEventListener("pointerdown",()=>{gesture={};});
    const update = () => {
      if (!input.value || !input.validity.valid) return;
      let value = input.value;
      if(input.dataset.factor)value=Number(value)/Number(input.dataset.factor);
      const linked=linkedSides(mountSpec(art),key);
      if (art[key] === value && !linked.some(side=>art[side]!=null) && key!=="frame") return;
      const delta = { [key]: value };
      for(const side of linked)delta[side]=null;
      if((key==="frame" || key==="metalFinish" || key==="woodSpecies") && value!==art[key]){
        // A new material starts in its own colour, even after a custom palette.
        delta.frameColor="";
      }
      if(key==="frame"){
        // The frame shortcut works on every category, including auto-mounted scrolls.
        if(!["畫框","鏡片"].includes(art.mount))delta.mount="畫框";
        if(value!=="無框" && !(art.frameWidth>0))delta.frameWidth=value==="金屬框"?.02:.04;
        if(value!=="無框" && !(art.depth>0))delta.depth=.04;
      }
      if (key === "finish") delta.surfaceSheen = null;
      if (key === "mount" && ["畫框","鏡片"].includes(value) && (["掛軸","手卷"].includes(mountKind(art.mount)) || art.frame === "無框" && !art.profile)) {
        delta.frame = "木框";
        if (!(art.frameWidth > 0)) delta.frameWidth = .04;
      }
      const changingToFrame=key==="frame" && !["畫框","鏡片"].includes(art.mount);
      apply(delta, opts.choices ? null : gesture);
      if(changingToFrame)selectPanel(1);
    };
    input.addEventListener("input", update);
    input.addEventListener("change", ()=>{update();gesture={};});
    if (input.type === "number") input.onblur = () => {
      const value = displayValue(mountSpec(art),key);
      input.value = value==="" ? "" : +(value * Number(input.dataset.factor)).toFixed(2);
    };
    return input;
  }
  const select = (parent, key, label, choices, when) => control(parent, key, label, {choices}, when);
  const cm = (parent, key, label, min, max, when) =>
    control(parent, key, label + "（公分）", {type:"number", min, max}, when);
  const color = (parent, key, label, when) => control(parent, key, label, {type:"color"}, when);
  host.replaceChildren(title,mode,heading,sizeReadout);
  const form=section();
  select(form,"mount","裝裱方式",["畫框","掛軸","手卷","冊頁","鏡片","無框板裱","壓克力面裱"]);
  const frameBase=section(undefined,"picture");
  const frameChoice=select(frameBase,"frame","框材",["木框","金屬框","無框"]);
  frameChoice.prepend(new Option("選擇框材…",""));
  frameChoice.options[0].disabled=true;
  select(frameBase,"metalFinish","金屬",mountChoices.metalFinish,"metal");
  select(frameBase,"woodSpecies","木種",mountChoices.woodSpecies,"wood");
  cm(frameBase,"frameWidth","框寬",0,50,"framed");
  cm(frameBase,"depth","框深",1,50,"framed");
  color(frameBase,"frameColor","框色","framed");
  select(frameBase,"glazing","罩面",mountChoices.glazing,"framed");
  cm(frameBase,"floatLift","畫心墊高",0,20,"box");
  const surface=section(undefined,"framed");
  select(surface,"surfaceCover","框面處理",mountChoices.surfaceCover);
  select(surface,"railTexture","框面紋理",mountChoices.railTexture,"natural");
  select(surface,"filmPattern","包膜紋理",mountChoices.filmPattern,"film");
  const slider=(parent,key,label,min,max,when)=>control(parent,key,label,{type:"range",min,max},when);
  const texture=section(undefined,"framed");
  texture.classList.add("finish-tuning");
  slider(texture,"grainWidth","紋理粗細",25,200,"grain");
  slider(texture,"grainDensity","紋理密度",25,400,"grain");
  slider(texture,"grainStrength","紋理深淺",0,200,"grain");
  slider(texture,"grainRelief","凹凸感",0,200,"grain");
  const railScale=slider(texture,"railScale","紋理比例",25,400,"textured");
  slider(texture,"frameAge","仿舊程度",0,100);
  select(texture,"finish","表面光澤",["霧面","亮面"]);
  const sheen=slider(texture,"surfaceSheen","光澤微調",0,100);
  const natural=elem("button","還原紋理與仿舊");
  natural.type="button";
  natural.onclick=()=>apply({grainWidth:1,grainDensity:1,grainStrength:1,grainRelief:1,railScale:1,frameAge:0});
  texture.append(natural);
  const resetFrame=elem("button","恢復框材原色");
  resetFrame.type="button";resetFrame.onclick=()=>apply({frameColor:""});
  texture.append(resetFrame);

  const liningEdge=section(undefined,"picture");
  const matWidth=cm(liningEdge,"mat","裱邊寬",0,50,"trim");
  cm(liningEdge,"mirrorEnd","上下天地寬",0,50,"mirror");
  const inset=section(undefined,"separateMat");
  inset.classList.add("mount-insets");
  inset.append(elem("strong","框內留白"),elem("small","各邊獨立調整"));
  for(const [index,label] of ["天（上）","地（下）","左","右"].entries()) {
    const input=control(inset,sides[index],label+" cm",{type:"number",min:0,max:50});
    input.title="畫心到框內緣的距離，0 至 50 公分";
  }
  const paper=section(undefined,"paper");
  const silkPattern=select(paper,"silkPattern","裱料",mountChoices.silkPattern,"silk");
  const silkColor=color(paper,"silkColor","裱料主色","silk");
  color(paper,"accentColor","副裱色","accent");
  color(paper,"thirdColor","副隔水色","third");
  color(paper,"albumLeafColor","頁紙色","album");
  const cover=section(undefined,"album");
  color(cover,"albumCoverColor","封面色");
  const rod=section(undefined,"textile");
  select(rod,"rodMaterial","軸頭材質",mountChoices.rodMaterial);
  color(rod,"rodColor","軸頭色");
  cm(rod,"rodDiameter","地軸直徑",1,20,"scroll");
  const boardSurface=section(undefined,"board");
  const boards=section(undefined,"board");
  const mm=(key,label,min,max,when)=>control(boards,key,label+"（mm）",{type:"number",min,max,factor:1000},when);
  mm("boardThickness","背板厚度",1,50);
  color(boards,"boardEdgeColor","側邊顏色");
  select(boards,"boardMaterial","背板材質",mountChoices.boardMaterial);
  mm("wallStandoff","離牆距離",0,120);
  control(boardSurface,"acrylicThickness","壓克力厚度（mm）",{type:"number",min:1,max:30,factor:1000},"acrylic");
  const resetEdge=elem("button","使用板材原色");
  resetEdge.type="button";resetEdge.onclick=()=>apply({boardEdgeColor:""});
  boards.append(resetEdge);
  const crossSection=elem("figure");
  crossSection.id="mount-board-section";
  const caption=elem("figcaption"), sectionBar=elem("div",undefined,"mount-board-cross-section");
  sectionBar.setAttribute("aria-hidden","true");
  for(const key of ["boardGap","boardBacking","boardCover"]) {
    const segment=elem("i");segment.dataset[key]="";sectionBar.append(segment);
  }
  crossSection.append(elem("strong","側面剖面　牆 → 作品正面"),sectionBar,caption);
  boards.after(crossSection);
  shapeSamples("profile", "框型", "framed");
  shapeSamples("scrollStyle", "裱式小樣", "scroll");
  shapeSamples("handscrollStyle", "手卷小樣", "hand");
  shapeSamples("albumStyle", "冊頁單開小樣", "album");
  const lining=section(undefined,"card");
  lining.classList.add("mat-adjust");
  const matHeading=elem("strong","內襯與切口");matHeading.dataset.mountWhen="card";lining.append(matHeading);
  const matMaterial=select(lining,"matMaterial","內襯材質",mountChoices.matMaterial,"card");
  const matColor=color(lining,"matColor","內襯色");
  control(lining,"matScale","內襯紋理比例（%）",{type:"number",min:25,max:400},"card");
  control(lining,"matBevel","斜切寬（mm）",{type:"number",min:0,max:8,factor:1000},"bevel");
  control(lining,"linerWidth","第二層露邊（mm）",{type:"number",min:0,max:50,factor:1000},"doubleMat");
  select(lining,"linerMaterial","第二層材質",mountChoices.linerMaterial,"lining");
  color(lining,"linerColor","第二層顏色","lining");
  const edgeHelp=elem("small");
  edgeHelp.dataset.mountWhen="doubleMat";lining.append(edgeHelp);
  const colors=elem("div",undefined,"mount-section");
  colors.dataset.mountWhen="trim";
  const swatches=elem("div",undefined,"mount-palettes");
  colors.append(swatches);
  const restore = elem("button", "恢復原材色", "mount-restore");
  restore.type = "button";
  restore.onclick = () => {
    const palette=mountKind(art.mount)==="掛軸" || art.mount==="手卷"
      ? {silkColor:"", accentColor:"", thirdColor:"", rodColor:""} : {frameColor:"", matColor:"", linerColor:""};
    if(art.mount==="冊頁")return apply({albumLeafColor:"",albumCoverColor:""});
    if(art.mount==="手卷")palette.matColor="";
    if(art.mount==="鏡片")palette.silkColor="";
    apply(palette);
  };
  colors.append(restore);

  const specs=section(undefined,"textile");
  cm(specs, "topBorder", "天頭高度", 0, 200, "scroll");
  cm(specs, "bottomBorder", "地頭高度", 0, 200, "scroll");
  cm(specs, "headLength", "引首長", 0, 300, "hand");
  cm(specs, "tailLength", "拖尾長", 0, 300, "hand");
  const proportion=elem("button", "依天頭配地頭（3:2）", "mount-ratio");
  proportion.type="button";
  proportion.dataset.mountWhen="scroll";
  proportion.onclick=()=>apply({bottomBorder:+(mountSpec(art).topBorder * 2 / 3).toFixed(4)});
  specs.after(proportion);
  const [profile,...samples]=[...host.querySelectorAll(".mount-samples")].map(grid=>grid.parentElement);
  const templates = elem("div", undefined, "mount-section");
  host.append(templates);
  refreshRecipes = addTemplates(templates, apply);
  const recipes=templates.querySelector(".mount-recipe-picker");
  if (recipes) {
    sizeReadout.before(recipes);
    const source = recipes.querySelector("small");
    if (source) {
      const references = elem("details", undefined, "mount-section mount-reference");
      references.append(elem("summary", "裝裱參考資料"), source);
      host.append(references);
    }
  }
  const nav=elem("div",undefined,"finish-nav");
  const grouped=[
    ["樣式",[mode,form.parentElement,recipes,colors]],
    ["畫框",[frameBase.parentElement,surface.parentElement,texture.parentElement,profile,
      boards.parentElement,...samples,paper.parentElement,specs.parentElement]],
    ["內襯",[liningEdge.parentElement,inset.parentElement,lining.parentElement,rod.parentElement,
      boardSurface.parentElement,cover.parentElement]],
    ["常用",[templates,host.querySelector(".mount-reference")]]
  ];
  host.replaceChildren(...(title?[title]:[]),heading,sizeReadout,nav);
  const sections=grouped.map(([name,items],index)=>{
    const tab=elem("button",name),panel=elem("section",undefined,"finish-group");
    tab.type="button";
    tab.onclick=()=>selectPanel(index);
    nav.append(tab);
    panel.append(...items.filter(Boolean));
    for(const el of panel.querySelectorAll(":scope > details.mount-section:not(.mount-reference)")){
      el.open=true;
      el.querySelector("summary").tabIndex=-1;
    }
    host.append(panel);
    return {tab,panel};
  });
  function selectPanel(active){
    sections.forEach(({tab,panel},i)=>{
      tab.setAttribute("aria-pressed",String(active===i));
      panel.hidden=i!==active;
    });
    const scroll=host.closest(".mount-options,#layout-inspector");
    if(scroll)scroll.scrollTop=0;
  }
  selectPanel(0);
  refresh();
  return refresh;
}

// The flat plan has no lighting pass. Cut four strips from the same
// veneer as the 3D frame and keep a solid backing under the mitres.
function planGrain(frame,s){
  if(!s.woodGrain || !s.grainStrength)return;
  const {id,vertical,mean}=veneers[s.woodSpecies], [along,across]=grainTile(s);
  const image=new URL("../materials/mount/veneer/"+id+"_Diffuse.webp",import.meta.url);
  const light=128/parseInt(mean.slice(3,5),16);
  const {width:w,height:h,frameWidth:f}=s;
  frame.style.isolation="isolate";
  for(const [side,length] of [w,h,w,h].entries()){
    const strip=elem("i"), grain=elem("i");
    const percent=n=>100*n+"%";
    const m=percent(f/length);
    Object.assign(strip.style,{
      left:side===1 || side===2 ? "100%" : "0",top:side>=2 ? "100%" : "0",
      width:percent(length/w),height:percent(f/h),transformOrigin:"top left",
      transform:"rotate("+side*90+"deg)",mixBlendMode:"overlay",
      clipPath:"polygon(0 0,100% 0,calc(100% - "+m+") 100%,"+m+" 100%)"
    });
    Object.assign(grain.style,{
      width:vertical ? percent(f/length) : "100%",height:vertical ? percent(length/f) : "100%",
      transformOrigin:"top left",top:vertical ? "100%" : "0",left:"0",
      transform:vertical ? "rotate(-90deg)" : "none",
      backgroundImage:'url("'+image.href+'")',
      backgroundSize:vertical ? percent(across/f)+" "+percent(along/length) : percent(along/length)+" "+percent(across/f),
      backgroundPosition:percent(.12+.24*side)+" "+percent(.13+.21*side),
      filter:"grayscale(1) brightness("+light+") contrast("+s.grainStrength*1.6+")"
    });
    strip.append(grain);frame.append(strip);
  }
}

// The plan uses the same physical dimensions as the 3D mount. Layers are
// positioned relative to the artwork so its size and hanging point stay fixed.
export function paintWallMount(button, art) {
  const spec = mountSpec(art);
  button.querySelector(".plan-mount")?.remove();
  const layers = elem("div", undefined, "plan-mount");
  layers.setAttribute("aria-hidden", "true");
  const layer = (left, right, top, bottom, color) => {
    const el = elem("i");
    el.style.left = -100 * left / art.width + "%";
    el.style.right = -100 * right / art.width + "%";
    el.style.top = -100 * top / art.height + "%";
    el.style.bottom = -100 * bottom / art.height + "%";
    el.style.backgroundColor = color;
    layers.append(el);
    return el;
  };
  const m = spec.mat;
  const cut=(color,x,y,w,h)=>{
    const dx=(w-art.width)/2, dy=(h-art.height)/2;
    layer(dx-x, dx+x, dy+y, dy-y, color);
  };
  if (spec.isBoard) {
    layers.dataset.boardMount=art.mount;
    layer(0,0,0,0,spec.boardEdgeColor);
    if(spec.wallStandoff) {
      const offset=Math.min(4,spec.wallStandoff*100);
      layers.style.boxShadow=offset*.45+"px "+offset+"px "+(1+offset)+"px #192c3545";
    }
  } else if (spec.isAlbum) {
    albumPanels(spec,cut);
  } else if (spec.isMirror) {
    const f=spec.frameWidth;
    const {matLeft:l,matRight:r,matTop:t,matBottom:b}=spec;
    planGrain(layer(l+f,r+f,t+f,b+f,railColor(spec)),spec);
    layer(l,r,t,b,spec.silkColor);
    mirrorBands(spec,cut);
  } else if (spec.isHandscroll) {
    const base=spec.rects[0];
    cut(spec.handscrollStyle === "大鑲手卷" ? spec.silkColor : spec.matColor,base.x,base.y,base.w,base.h);
    handscrollBands(spec,cut);
    const [,core,cover]=spec.rects;
    cut(spec.rodColor,core.x,core.y,core.w,core.h);
    cut(spec.accentColor,cover.x,cover.y,cover.w,cover.h);
  } else if (spec.isScroll) {
    const upper=spec.head-spec.h/2,lower=-spec.foot-spec.h/2;
    layer(m, m, upper, lower, spec.silkColor);
    scrollBands(spec,cut);
    const cap = spec.battenHeight / 2;
    layer(m, m, upper + cap, -art.height - upper + cap, spec.rodColor);
    const rod = spec.rodDiameter;
    const rollerTop = -art.height - lower + rod / 2, rollerBottom = lower + rod / 2;
    layer(m + spec.finialLength, m + spec.finialLength, rollerTop, rollerBottom, spec.rodColor);
    layer(m, m, rollerTop, rollerBottom, spec.silkColor);
  } else {
    const f = art.frame === "無框" ? 0 : spec.frameWidth;
    const {matLeft:l,matRight:r,matTop:t,matBottom:b}=spec;
    planGrain(layer(l+f,r+f,t+f,b+f,railColor(spec)),spec);
    layer(l,r,t,b,spec.matColor);
    const edge=spec.linerWidth;
    if(edge)layer(edge,edge,edge,edge,spec.linerColor);
  }
  button.prepend(layers);
}
