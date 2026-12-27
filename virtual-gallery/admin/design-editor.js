import {sunroomPlan} from "../sunroom-plan.js?v=sun181";
import {presets,scheme,objects,plan,spaceWarnings,validateSpaces} from "../space-model.js?v=sun181";
import {roomSize} from "../room-size.js?v=touch100";
import {preview} from "./art-preview.js?v=studio112";

// Work on a detached draft. Cancel never mutates the exhibition or its published works.
export function editSpace(show,works,art,apply){
  const room=art.room,base=roomSize(works.map(a=>({...a,space:null})));
  const defaults=()=>({...scheme(base.theme==="projection"?"沉浸式影像展廳":"東方當代書畫館"),
    width:Math.min(300,+(2*base.width).toFixed(2)),depth:Math.min(300,+(2*base.depth).toFixed(2)),height:Math.min(24,+base.height.toFixed(2)),items:[]});
  let design=structuredClone(show.spaces?.[room]||defaults()),tab=0,selected,mode="entry",active=art;
  let changed=false,pointKind="印章",newKind="隔牆";
  const guides=new Map();
  const templateKey="museum.room.styles.v1";
  const builtins=Object.keys(presets);
  const customLabel=s=>"自訂 · "+s.name;
  let styles=[];
  try{
    styles=JSON.parse(localStorage.getItem(templateKey)||"[]").filter(s=>s?.name && Array.isArray(s.value?.items));
  }catch{}
  function currentStyle(){
    if(!show.spaces?.[room])return "";
    const saved=styles.find(s=>JSON.stringify(s.value)===JSON.stringify(design));
    if(saved)return customLabel(saved);
    if(design.sunroom===true)return "日光花房";
    return builtins.find(name=>Object.entries(scheme(name)).every(([key,value])=>value===design[key]))||"";
  }
  let styleName=currentStyle();
  const dialog=document.createElement("dialog");
  dialog.className="space-editor";dialog.setAttribute("aria-label","空間設計");
  dialog.innerHTML='<header><strong>空間設計</strong><span></span><button type="button">取消</button></header><nav></nav>'+
    '<div class="space-grid"><section><div class="space-drawing"></div><p></p></section><div class="space-form"></div></div>'+
    '<footer><output role="status"></output><button type="button" class="primary">套用至草稿</button></footer>';
  document.body.append(dialog);
  const get=s=>dialog.querySelector(s),form=get(".space-form"),drawing=get(".space-drawing"),note=get("output");
  get("header span").textContent=room;get("header button").onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  function el(tag,parent,text){
    const e=document.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e;
  }
  function button(parent,label,action){
    const b=el("button",parent,label);b.type="button";b.onclick=action;return b;
  }
  function select(parent,label,list,value,action){
    const field=el("label",parent,label),s=el("select",field);
    list.forEach((text,i)=>s.add(new Option(text,i)));
    s.selectedIndex=Math.max(0,list.indexOf(value));s.onchange=()=>action(list[s.selectedIndex],s.selectedIndex);
    return s;
  }
  function row(){const r=el("div",form);r.className="space-row";return r;}
  function stylePicker(){
    const picker=select(form,"套用風格",["選擇範本",...builtins,...styles.map(customLabel)],styleName,(name,i)=>{
      if(!i)return;
      if(Object.hasOwn(presets,name)){
        // A finish preset leaves the room, entrance and curator's fixtures in place.
        delete design.sunroom;
        delete design.lounge;
        Object.assign(design,scheme(name));
      }else{
        // Saved templates are whole rooms. Older templates omit the sunroom fields.
        design=structuredClone(styles[i-builtins.length-1].value);
      }
      styleName=name;changed=true;render();
      form.querySelector("select").focus({preventScroll:true});
      // On a phone the floor plan sits above the form. Bring the lounge
      // switch into view along with the example when choosing this preset.
      form.querySelector(".sunroom-preview")?.scrollIntoView({block:"nearest"});
    });
    picker.options[0].disabled=true;
    if(design.sunroom!==true)return;
    const card=el("div",form);
    card.className="sunroom-preview";
    const image=el("img",card);
    image.alt="日光花房風格示意";
    image.onerror=()=>image.remove();
    image.src=new URL("../materials/sunroom-preview.webp?v=sun181",import.meta.url).href;
    const options=el("div",card);
    options.className="sunroom-options";
    el("small",options,"格窗天光與樹影落在暖木地板上。");
    field(options,design,"lounge","藤編休憩區","checkbox");
    el("small",options,"空間足夠時自動配置，保留通道與觀賞距離。");
  }
  function field(r,obj,key,label,type,min,max,step=.1){
    const f=el("label",r,label),input=el(type==="textarea"?"textarea":"input",f);
    if(type!=="textarea")input.type=type;
    if(type==="number")Object.assign(input,{min,max,step,required:true});
    if(type==="checkbox")input.checked=obj[key]!==false;else input.value=obj[key]??"";
    input.oninput=()=>{
      if(!input.validity.valid)return;
      obj[key]=type==="checkbox"?input.checked:type==="number"?input.valueAsNumber:input.value;
      if(tab<3)changed=true;
      draw();
    };
    input.onchange=()=>{if(!input.validity.valid){input.value=obj[key];note.textContent=label+" 請填 "+min+" 至 "+max;}};
    return input;
  }
  const num=(r,obj,k,label,min,max,step=.01)=>field(r,obj,k,label,"number",min,max,step);
  const defaultGuide={include:true,order:0,seconds:3,speed:1,direction:"自動",points:[],voice:true};
  function guide(){
    if(!guides.has(active.id))guides.set(active.id,structuredClone(active.guide || defaultGuide));
    return guides.get(active.id);
  }
  const tabs=["展間","材質與燈光","設施","導覽路線","作品註記"];
  tabs.forEach((name,i)=>button(get("nav"),name,()=>{tab=i;mode=i===3?"view":i===2?"item":"entry";render();}));
  function size(){return roomSize(works.map(w=>({...w,space:design})));}
  function draw(){
    if(tab===4)return;
    const canvas=drawing.firstChild,dim=size();
    const sun=design.sunroom && sunroomPlan(works.map(a=>({...a,guide:guides.get(a.id)||a.guide})),dim,design);
    const items=sun?.lounge?[...design.items,sun.lounge.fixture]:design.items;
    const locate=plan(canvas,dim,works,items,selected||active,design.entry,null,tab===3?guide().view:null);
    get("section p").textContent="實際 "+[2*dim.width,2*dim.depth,dim.height].map(n=>+n.toFixed(2)).join(" × ")+" m　"+
      (tab===2?"點圖移動選取的設施":tab===3?"點圖設定此作觀賞點":"綠點為入口，點圖可移動")+(sun && design.lounge!==false && !sun.lounge?"。已讓出走道與作品視線，略過休憩區。":"");
    canvas.onclick=e=>{
      const p=locate(e);
      if(Math.abs(p.x)>=dim.width-.35||Math.abs(p.z)>=dim.depth-.35)return;
      if(mode==="view")guide().view=p;
      else if(mode==="item"){if(!selected)return;Object.assign(selected,p);changed=true;}
      else {design.entry={...p,yaw:design.entry?.yaw||0};changed=true;}
      render();
    };
  }
  function render(){
    form.replaceChildren();drawing.replaceChildren();note.textContent="";
    [...get("nav").children].forEach((b,i)=>b.setAttribute("aria-pressed",i===tab));
    if(tab!==2)selected=null;
    if(tab!==4){
      const canvas=el("canvas",drawing);canvas.width=720;canvas.height=590;
      canvas.setAttribute("aria-label","展間平面圖");
    }
    if(tab===0){
      stylePicker();
      const r=row();
      num(r,design,"width","寬度 m",4,300);num(r,design,"depth","長度 m",4,300);num(r,design,"height","淨高 m",2.8,24);
      el("small",form,"尺寸會自動放大以容納已掛作品。範本保留現有作品。");
      if(design.entry){
        const pos=row();num(pos,design.entry,"x","入口 X",-150,150);num(pos,design.entry,"z","入口 Z",-150,150);
        num(pos,design.entry,"yaw","朝向 °",-180,180,1);
        button(form,"恢復自動入口",()=>{delete design.entry;changed=true;render();});
      }else el("p",form,"預設正對作品群。點平面圖指定入口與朝向。");
      button(form,"儲存空間範本到此裝置",()=>{
        const name=prompt("範本名稱")?.trim();if(!name)return;
        const next=[{name,value:structuredClone(design)},...styles.filter(s=>s.name!==name)].slice(0,30);
        try{localStorage.setItem(templateKey,JSON.stringify(next));styles=next;styleName=customLabel(next[0]);render();note.textContent="已儲存 "+name;}catch{note.textContent="此裝置無法儲存範本";}
      });
      button(form,"恢復展廳原貌",()=>{design=defaults();styleName="";changed="reset";render();});
    }else if(tab===1){
      for(const [key,label,values] of [["wall","展牆",["灰泥","木飾面","石材"]],["floor","地坪",["石材","地磚","木地板"]],["ceiling","天花",["平頂","格柵","軌道","天窗"]]]){
        select(form,label,values,design[key],v=>{design[key]=v;changed=true;});
      }
      let r=row();field(r,design,"tint","牆色","color");num(r,design,"rough","粗糙度 %",5,100,1);num(r,design,"period","紋理 m",.3,8);
      r=row();num(r,design,"reflection","地面反射 %",0,100,1);num(r,design,"kelvin","色溫 K",2500,7000,50);
      r=row();num(r,design,"ambient","環境光 %",10,180,1);num(r,design,"wash","洗牆光 %",0,180,1);num(r,design,"daylight","日光 %",0,150,1);
    }else if(tab===2){
      el("small",form,"設施用於分隔空間與引導動線。作品掛在展廳四周的牆面。");
      const r=row();
      select(r,"新增設施",Object.keys(objects),newKind,v=>newKind=v);
      button(r,"加入",()=>{
        const kind=newKind,[w,d,h]=objects[kind];
        selected={kind,x:0,z:0,w,d,h,angle:0};design.items.push(selected);changed=true;render();
      });
      if(design.items.length){
        selected??=design.items.at(-1);
        const names=design.items.map((b,i)=>(i+1)+" · "+b.kind);
        select(form,"選取設施",names,names[design.items.indexOf(selected)],(_,i)=>{selected=design.items[i];render();});
        const pos=row();num(pos,selected,"x","水平 X",-150,150);num(pos,selected,"z","縱向 Z",-150,150);num(pos,selected,"angle","旋轉 °",-180,180,1);
        const dim=row();num(dim,selected,"w","寬 m",.4,30);num(dim,selected,"d","深 m",.1,4);num(dim,selected,"h","高 m",.3,12);
        if(selected.kind==="指引牌")field(form,selected,"text","標示文字","text").maxLength=28;
        button(form,"移除此設施",()=>{design.items.splice(design.items.indexOf(selected),1);selected=null;changed=true;render();});
      }
    }else{
      const names=works.map((a,i)=>(i+1)+" · "+a.title);
      select(form,"作品",names,names[works.indexOf(active)],(_,i)=>{active=works[i];render();});
      const g=guide();
      if(tab===3){
        const toggles=row();field(toggles,g,"include","加入導覽","checkbox");field(toggles,g,"voice","播放作品語音","checkbox");
        const r=row();num(r,g,"order","順序（0 自動）",0,9999,1);num(r,g,"seconds","全幅停留 秒",1,120,.5);num(r,g,"speed","運鏡倍率",.25,3,.05);
        select(form,"閱讀方向",["自動","從右向左","從左向右","由上而下","只看全幅"],g.direction,v=>g.direction=v);
        if(g.view)button(form,"恢復自動觀賞點",()=>{delete g.view;render();});
        el("p",form,"有編號的作品優先，其他依展牆順序。紫點為全幅觀賞位置。作品語音沿用編輯庫音檔。");
      }else{
        const pic=preview(active,true);drawing.append(pic);
        get("section p").textContent="點作品標示位置。導覽依標記順序移動，釋文按相同順序顯示。";
        if(pic.tagName==="IMG"){
          pic.className="space-art";
          select(form,"標記類型",["印章","題跋","筆觸","局部"],pointKind,v=>pointKind=v);
          pic.onclick=e=>{
            if(!pic.naturalWidth)return;
            const rect=pic.getBoundingClientRect();
            g.points.push({u:(e.clientX-rect.left)/rect.width,v:(e.clientY-rect.top)/rect.height,kind:pointKind,text:""});
            render();form.lastElementChild.querySelector("input")?.focus();
          };
        }
        field(form,g,"transcript","釋文（每行對應一段）","textarea");
        g.points.forEach((pt,i)=>{
          const pin=el("span",drawing,i+1);pin.style.left=pt.u*100+"%";pin.style.top=pt.v*100+"%";
          const r=row();field(r,pt,"text",(i+1)+" · "+pt.kind,"text");
          button(r,"移除",()=>{g.points.splice(i,1);render();});
        });
      }
    }
    draw();
  }
  get("footer button").onclick=()=>{
    const invalid=form.querySelector(":invalid");if(invalid){invalid.reportValidity();return;}
    const members=works.map(a=>({...a,guide:guides.get(a.id)||a.guide}));
    const data=changed==="reset"?null:changed?design:show.spaces?.[room];
    try{
      validateSpaces({spaces:data?{[room]:data}:null,layout:members.map(a=>({guide:a.guide}))});
    }catch(error){note.textContent=error.message;return;}
    const issues=spaceWarnings(data?size():base,data,members);
    if(issues.length){note.textContent=issues[0];return;}
    if(changed){
      const spaces={...show.spaces,[room]:data};
      if(!data)delete spaces[room];
      if(Object.keys(spaces).length)show.spaces=spaces;else delete show.spaces;
    }
    for(const [id,guide] of guides){
      if(JSON.stringify(guide)===JSON.stringify(show.layout[id]?.guide||defaultGuide))continue;
      (show.layout[id]??={}).guide=guide;
    }
    dialog.close();apply();
  };
  render();dialog.showModal();
}
