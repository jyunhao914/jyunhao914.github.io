import {mountFields} from "../mount-fields.js?v=touch100";

// Resolve a physical mount from catalogue metadata, never a bitmap or file name.
// Only the resolved public fields cross the publication boundary.
const clamp=(v,a,b)=>+Math.max(a,Math.min(b,v)).toFixed(3);
export function recommendMount(art) {
  const w=Number(art.width),h=Number(art.height);
  if(!(Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0))return null;
  // Scale the original recommendation, including the scroll starts and ends.
  // Reapplying the normal full-size minima can make even a tiny image too wide.
  const ref=art.fitMount;
  if(ref?.width>w && ref.height>0){
    const choice=recommendMount({...art,fitMount:null,width:ref.width,height:ref.height});
    if(!choice)return null;
    for(const key of ["frameWidth","mat","headLength","tailLength","topBorder","bottomBorder","rodDiameter"]){
      const value=choice.settings[key];
      if(value!=null)choice.settings[key]=Math.max(key==="rodDiameter" ? .01 : 0,+(value*w/ref.width).toFixed(8));
    }
    return choice;
  }
  const type=art.type||"", category=String(art.category||"").trim() || art.room || "";
  const small=Math.min(w,h), large=Math.max(w,h);
  const trim=clamp(small*.096,.032,.109), rail=clamp(large*.017,.016,.044);
  const wood={mount:"畫框",frame:"木框",profile:"平框",woodSpecies:"胡桃木",frameColor:"#52362a",
    frameWidth:rail,mat:trim,depth:clamp(rail*1.8,.033,.075),glazing:"低反射玻璃",matMaterial:"亞麻",matColor:"#e3ddd0"};
  const flat={frame:"無框",frameWidth:0,glazing:"無罩",mat:0,depth:.05};
  const pick=(name,why,overrides)=>{
    const fields={finish:"霧面",...overrides};
    return {name,why,settings:Object.fromEntries(mountFields.map(key=>[key,fields[key]??null]))};
  };
  if(/影片|動態|影音|錄像|影像裝置/.test(type+" "+category))
    return pick("無框薄板","動態影像保留完整畫面",{...flat,mount:"無框板裱",boardMaterial:"鋁複合板",boardThickness:.012,wallStandoff:.012});
  if(/攝影|照片|相片|photogra/i.test(category))
    return pick("攝影白卡細框","攝影作品搭配中性白卡",{...wood,frame:"金屬框",frameColor:"#343737",metalFinish:"鋁合金",
      frameWidth:clamp(rail*.67,.012,.024),matMaterial:"棉紙",matColor:"#f2f1eb"});
  if(/設計|海報|平面|design|poster/i.test(category))
    return pick("無框鋁板","設計作品保留出血邊緣",{...flat,mount:"無框板裱",boardMaterial:"鋁複合板",
      boardThickness:large>1?.008:.004,wallStandoff:.015});
  if(/水墨|國畫|書畫|書法|書道|墨蹟|篆刻|書藝|書帖|長卷|卷軸|calligraph/i.test(category)){
    if(w/h>=3.2)return pick("橫式手卷","長幅書畫沿展牆展開",{...flat,mount:"手卷",mat:clamp(h*.10,.02,.063),
      headLength:clamp(w*.085,.16,.67),tailLength:clamp(w*.105,.22,.9),silkPattern:"素絹",silkColor:"#948b70"});
    if(h/w>=1.43 && h<2.95){
      const side=clamp(w*.083,.024,.075);
      return pick("直幅掛軸","直幅書畫採天地留白",{...flat,mount:"掛軸",scrollStyle:"二色裱",mat:side,
        topBorder:clamp(h*.18,.094,.34),bottomBorder:clamp(h*.12,.063,.227),rodDiameter:clamp(w*.066,.026,.062),
        silkPattern:"素絹",silkColor:"#c6bc9f",accentColor:"#686c59",rodMaterial:"木軸",rodColor:"#593928"});
    }
    return pick("胡桃木窄框","平展書畫搭配亞麻襯邊",wood);
  }
  if(/油畫|壓克力畫|布面|畫布|canvas/i.test(category))
    return pick("胡桃木浮框","畫布保留側邊與厚度",{...wood,profile:"浮框",mat:.009,depth:.055,glazing:"無罩"});
  return pick("白橡木細框","依短邊長度調整留白",{...wood,woodSpecies:"白橡木",frameColor:"#bc9971",matMaterial:"棉紙"});
}

export function resolveMount(work) {
  if(work.autoMount!==true)return work;
  const choice=recommendMount(work);
  return choice?{...work,...choice.settings}:work;
}
