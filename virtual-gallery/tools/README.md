# 美術館園區的入口檔案

公開網站會優先使用 `visit-*.min.js`，後臺預覽會直接讀取原始模組。修改訪客端程式後，在 `virtual-gallery` 執行以下指令，生成的檔案和 `index.html` 隨原始碼一起發布。

```sh
node tools/build-visitor.mjs
node tools/build-visitor.mjs --check
```

使用 esbuild 0.28.2。若尚未安裝，可在開發環境執行 `npm install --no-save --no-package-lock esbuild@0.28.2`。開發時在網址加上 `?modules=source` 可直接看原始模組的結果。一般網址可用來驗證發布版本。

館內外與工作室共用的 Three.js 保留原檔名、類別名稱與授權聲明。重建這兩個檔案時，使用 three 0.187.0 與 esbuild 0.28.2 執行 `node tools/build-three.mjs`，再以 `node tools/build-three.mjs --check` 核對。一般更新展覽無須重建。

調整初始鏡頭或前庭景觀後，可在本機開啟靜態網站，使用 Playwright 和 Chrome 重新拍攝入園背景。以下範例假設從儲存庫根目錄提供網頁。

```sh
node tools/build-arrival-views.mjs http://127.0.0.1:20284/virtual-gallery/
node tools/verify-visitor-entry.mjs http://127.0.0.1:20284/virtual-gallery/ chromium
node tools/verify-entry-programs.mjs http://127.0.0.1:20284/virtual-gallery/ webkit
```

背景只取自 3D 畫布，保留晴天與陰天各六個時段的橫式和直式版本。更換背景後請同步更新 `arrival-light.js` 中的圖片版本。

## 展廳載入與畫面穩定性

先重建訪客版，再從儲存庫根目錄啟動靜態網站。以下檢查使用隨站展覽和瀏覽器內的測試資料，不會修改典藏或發布內容。可將第二個參數換成 webkit 測試手機版面。

```sh
base=http://127.0.0.1:20284/virtual-gallery/
node tools/verify-visitor-revisit.mjs "$base" chromium
node tools/verify-gallery-stability.mjs "$base" chromium
node tools/verify-gallery-uploads.mjs "$base" chromium
node tools/verify-arcade-linings.mjs "$base" chromium
node tools/verify-lobby-assembly.mjs "$base" chromium
node tools/verify-orchard-detail.mjs "$base" chromium
```

切換測試會延遲一份展廳資料，在載入期間改變目的地，確認返回後的畫面、暫停時的繪圖次數與繪圖服務中斷後的恢復。穩定性測試會在作品前移動，逐幀檢查畫布尺寸、吊掛零件、陰影與作品清晰度。量測首次可操作時間時，請使用支援壓縮的伺服器，分開跑一般連線與限速測試，避免多個視窗同時爭用繪圖資源。
