# 100以內的進位加法

專為香港小一至小三輕度智力障礙學生設計的純前端數學網頁遊戲。透過**直式格線對齊**（十位／個位及十位右下角進位紅框）與**方塊數粒積木動畫**，協助學生建立 100 以內進位加法的「滿十進一」概念。

## 專案特色

- **純靜態網頁**：僅使用 `index.html`、`style.css`、`game.js`，所有資料只保存在瀏覽器記憶體中，無需登入、伺服器、API 金鑰或資料庫。
- **相對路徑相容**：CSS 與 JS 皆採相對路徑引用（`style.css`、`game.js`），且插圖使用內嵌 SVG 與純 CSS 方塊繪製，可直接部署於 GitHub Pages 專案子路徑（例如 `https://<username>.github.io/<repo>/`）。
- **特殊教育友善介面**：大字體、高對比色彩、以 10 顆星星視覺化表示分數（5 + 5 分組）、答對時播放愉快音效、撒彩紙及星星飛入右上角動畫、文字與符號雙重標示（`✓` / `✕`）、明確鍵盤焦點框與大觸控按鈕。
- **數粒動畫演示**：支援分步顯示「個位合併 → 滿 10 粒變 1 條十位條 → 直式十位右下角紅框記下 `1`」的動態過程。
- **鍵盤與觸控操作**：支援點擊、觸控，以及鍵盤 `Tab`、方向鍵、`Enter`/`Space` 與數字鍵 `1`–`4` 快速選答。

## 檔案清單

- `index.html`：首頁、10 題作答頁與結算錯題回顧頁結構。
- `style.css`：版面樣式、高對比焦點、直式算式排版與數粒動畫樣式。
- `game.js`：出題器（每局 10 題進位加法：前 5 題「兩位數 + 一位數」、後 5 題「兩位數 + 兩位數」，且局內不重複）、選項生成、狀態鎖定計分與動畫控制。
- `README.md`：本機啟動方式、GitHub Pages 發布步驟與使用說明。

---

## 本機啟動方式

### 方法 A：透過本機 HTTP 伺服器開啟（建議）

若電腦已安裝 Python 或 Node.js，可於專案資料夾執行以下任一指令：

```bash
# Python 3
python -m http.server 8080

# 或 Node.js
npx serve -l 8080
```

在瀏覽器開啟 `http://localhost:8080/`（或目前本機測試伺服器網址）。

### 方法 B：Windows PowerShell 內建指令啟動（無需安裝 Python/Node）

若未安裝 Python 或 Node.js，可直接使用 Windows PowerShell 啟動簡易靜態伺服器，或直接雙擊 `index.html` 用瀏覽器（Edge / Chrome）開啟離線試玩。

---

## GitHub Pages 發布步驟

> 注意：以下步驟供確認本機版本後進行發布時使用。

1. 在 GitHub 建立一個新的公開儲存庫（Repository），例如 `addition-within-100`。
2. 將專案資料夾內的 `index.html`、`style.css`、`game.js` 與 `README.md` 上傳（push）至儲存庫的 `main` 分支根目錄。
3. 進入 GitHub 儲存庫頁面，點選 **Settings** → 左側選單 **Pages**。
4. 在 **Build and deployment** 的 **Source** 選擇 **Deploy from a branch**。
5. 在 **Branch** 選擇 `main` 分支與 `/ (root)` 資料夾，按 **Save**。
6. 等待約 1–2 分鐘重新整理頁面，GitHub Pages 即會提供網站連結（例如 `https://<你的帳號>.github.io/addition-within-100/`）。
7. 因本專案所有引用皆為相對路徑（無 `/style.css` 等根路徑斜線開頭寫法），放於子路徑下亦可正常載入樣式與程式。
