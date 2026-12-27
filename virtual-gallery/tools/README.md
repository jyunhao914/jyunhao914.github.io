# 美術館園區的入口檔案

公開網站會優先使用 `visit-*.min.js`，後臺預覽會直接讀取原始模組。修改訪客端程式後，在 `virtual-gallery` 執行以下指令，生成的檔案和 `index.html` 隨原始碼一起發布。

```sh
node tools/build-visitor.mjs
node tools/build-visitor.mjs --check
```

使用 esbuild 0.28.2。若尚未安裝，可在開發環境執行 `npm install --no-save --no-package-lock esbuild@0.28.2`。開發時在網址加上 `?modules=source` 可直接看原始模組的結果。一般網址可用來驗證發布版本。

調整初始鏡頭或前庭景觀後，可在本機開啟靜態網站，使用 Playwright 和 Chrome 重新拍攝入園背景。以下範例假設從儲存庫根目錄提供網頁。

```sh
node tools/build-arrival-views.mjs http://127.0.0.1:20284/virtual-gallery/
node tools/verify-visitor-entry.mjs http://127.0.0.1:20284/virtual-gallery/ chromium
node tools/verify-entry-programs.mjs http://127.0.0.1:20284/virtual-gallery/ webkit
```

背景只取自 3D 畫布，保留晴天與陰天各六個時段的橫式和直式版本。更換背景後請同步更新 `arrival-light.js` 中的圖片版本。
