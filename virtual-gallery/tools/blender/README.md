# 園區與展館的 Blender 來源

製作環境為 Blender 5.2 LTS、Node.js 22 以上、Playwright 與 Chrome。請先讓 cwebp 與 Blender 執行檔可從命令列開啟。從 virtual-gallery 目錄執行，輸出放在網站以外的目錄。下列流程會更新 materials 中的網頁素材。

## 植物與動物

```sh
out="$(mktemp -d)"
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/blender/flora.py -- "$out/Flora.blend"
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/blender/fauna.py -- "$out/Fauna.blend"
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/blender/dino-bake.py -- "$out/Dinosaurs.blend"
blender -b --factory-startup --python-exit-code 1 -P tools/blender/plaster.py -- materials
```

網站保留動物的骨架、行走與互動。若更改角色的網格、頂點順序或精細度，需一併重算對應的資料。植物使用 Cycles 產出的透明圖集，草叢、樹冠與葉片在瀏覽器內隨風擺動。

## 場景與遮光

請使用本機網站與公開範例資料。以下假設網站已從上層目錄在 19005 埠啟動。

```sh
base=http://127.0.0.1:19005/virtual-gallery/
node tools/blender/survey.mjs "$base" "$out/site"
blender -b --factory-startup --python-exit-code 1 -P tools/blender/architecture.py -- "$out/site/campus" materials
blender -b --factory-startup -t 6 --python-exit-code 1 -P tools/blender/lantern.py -- materials
blender -b --factory-startup --python-exit-code 1 -P tools/blender/campus.py -- "$out/site" "$out/Campus.blend"
node tools/verify-blender.mjs "$base" chromium
node tools/verify-blender.mjs "$base" webkit
```

二樓地坪的光照圖由 lantern.py 在簡化的展間中分別計算中央天窗、兩側天窗與洗牆燈的照度。瀏覽器依當下天色混合三個色頻。移動窗框、隔牆或大型家具時，需同步調整腳本中的位置並重算。

Campus.blend 為公尺制靜態場景，包含園區與大廳、書法展廳、光的形跡。網頁的互動、天候、即時光照和聲音保留在網站。場景檔包含當時的作品與貼圖，請勿將匯出目錄或工作檔放入公開網站。

大廳與外觀共用一份遮光圖與一份頂點座標表。只將固定建築標記為 pavilionBatch，物件位置或配置變更後應重新擷取與計算，並同時更新兩個檔案的版本。網站會略過頂點配置不合的部件。展廳可重新布展，牆面以一公尺為單位平鋪灰泥紋理，作品的陰影由網站依照實際位置計算。
