---
name: checkout-e2e
description: 執行花漾生活結帳流程的固定 E2E 測試（登入 → 加入購物車 → 結帳 → 綠界網路ATM/台灣土地銀行 → 付款成功），並回傳最終付款成功截圖。
---

# 結帳流程 E2E 測試

這是一個**完全固定**的迴歸測試：帳密、收件人、付款方式、銀行皆為常數，不接受參數覆寫。每次執行都會在資料庫中建立一筆新訂單（含庫存扣減），測試結束後**保留、不自動清理**——如需清理，另外處理。

適用環境：本沙盒為 WSL2 + WSLg，無 sudo 權限，且 Playwright 內建的 `chrome` channel 在此不可用。以下步驟已針對此環境調整過。

## 執行步驟

1. **確認伺服器已啟動**
   ```bash
   curl -s -o /dev/null -w "%{http_code}" http://localhost:3001 --max-time 2
   ```
   若非 `200`，於專案根目錄背景啟動：
   ```bash
   npm run start > /tmp/checkout-e2e-server.log 2>&1 &
   ```
   啟動後等待數秒，再次 curl 確認 200 才繼續。

2. **準備執行環境（冪等，可放心重複執行）**
   ```bash
   bash .claude/skills/checkout-e2e/setup-env.sh
   ```
   這一步會視情況下載 Chromium headed 執行所需的系統函式庫（解到 `~/.cache/claude-e2e-chromium-libs`）與中文字型（裝到 `~/.local/share/fonts`）。已安裝過會自動略過，不會重複下載。

3. **安裝 Playwright（僅第一次需要）**
   若 `.claude/skills/checkout-e2e/node_modules` 不存在：
   ```bash
   cd .claude/skills/checkout-e2e && npm install
   ```

4. **執行測試**
   ```bash
   cd .claude/skills/checkout-e2e
   LD_LIBRARY_PATH="$HOME/.cache/claude-e2e-chromium-libs/usr/lib/x86_64-linux-gnu" \
   DISPLAY=:0 \
   SHOT_PATH="./output/latest-paid.png" \
   node e2e.js
   ```
   瀏覽器會以 **headed 模式**開啟、視窗定位在螢幕**右側 50%**（透過 WSLg 顯示在使用者桌面），中文字型已由步驟 2 修正，畫面文字應正常顯示、不再是方框。

5. **驗證結果**
   終端機輸出會有 `FINAL_URL`，須確認網址落在 `http://localhost:3001/orders/...`，代表已成功導回商店。可額外用 `node` 讀 `database.sqlite` 確認最新一筆 `recipient_name = 'Nicole'` 的訂單 `status = 'paid'`。

6. **強制交付截圖（不可省略）**
   測試結束後，**必須**使用 `SendUserFile` 工具將 `.claude/skills/checkout-e2e/output/latest-paid.png` 傳送給使用者（`status: "normal"`），並在文字中附上這筆訂單的編號（可從截圖畫面或 DB 查詢取得，如 `ORD-20260803-XXXXX`）。這是本 skill 唯一必要的交付物，不需要額外傳送過程截圖。

## 已知的環境限制與對應方案（供除錯參考）

- **無 sudo、無系統 Chrome**：改用本地下載的 Chromium（Playwright 套件自帶）搭配手動解壓的相依函式庫，透過 `LD_LIBRARY_PATH` 注入，不動系統層級。
- **中文字型缺失**：安裝 `fonts-wqy-zenhei` 到使用者字型目錄（`~/.local/share/fonts`），非系統層級安裝。
- **headed 視窗顯示**：此機器透過 WSLg 提供 `DISPLAY=:0`，headed 模式的視窗會顯示在使用者的 Windows 桌面。若换到沒有 WSLg / X server 的環境，此步驟會失敗，需退回 headless 並改以逐步截圖回報。
- **綠界金流關鍵選擇器**（避免每次重新摸索）：
  - 網路ATM 分頁：`#liWebATM`
  - 銀行下拉選單：`#selWebATMBank`，台灣土地銀行的 value 為 `10001@2010@WebATM_LAND`
  - 送出付款：`#WebATMPaySubmit`
  - 銀行 ActiveX 提醒視窗關閉鈕：文字為「關閉」
  - 模擬台灣土地銀行回傳頁：按鈕文字為 `Save`
  - 完成後綠界「付款成功」頁會有一個返回商店的按鈕，點擊後導回 `ClientBackURL`（`localhost:3001/orders/:id?payment=pending`，實際資料庫狀態已是 `paid`）
