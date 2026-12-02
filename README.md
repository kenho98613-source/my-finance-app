# my-finance-app

> 改 app 之前請先讀 [DESIGN.md](DESIGN.md)，改完要同步更新。

手機理財 app（GitHub Pages），經 Google Apps Script 讀寫 Google Sheet「Ledger_2026」嘅「Ledger」分頁。

- `index.html`：app 本身。Apps Script 網址同 token 只會喺 app「設定」輸入，存喺手機，**唔好 commit 落呢個 public repo**。
- `apps-script/Code.gs`：後端程式碼（app 設定頁「一鍵複製」複製出嚟嘅都係呢份）。

## Ledger 欄位
A–H 沿用原有帳本：Date, Account, Merchant, Category, Subcategory, Amount_HKD, Type, Notes（支出負數、收入正數、退款正數）。
後端第一次執行會自動加 I–K：ID, Status, Source。修改／刪除靠 ID 搵行，唔再靠行號。

## 密碼（SECRET_TOKEN）
唔好寫喺 code。喺 Apps Script「專案設定（齒輪）→ 指令碼屬性」新增 `SECRET_TOKEN`，值最少 20 個字，同 app 設定、Apple Pay 捷徑用同一條。

## 自動同步 Apps Script（GitHub Action）
`apps-script/` 有改動並 merge 入 main 之後，`.github/workflows/apps-script.yml` 會用 clasp 將 code 推上 Apps Script，再更新現有部署作業（網址不變）。PR 階段會檢查 app 入面嘅「升級碼」同 `Code.gs` 一致（改完 `Code.gs` 行 `python3 scripts/sync-embedded-code.py`）。

一次性設定（要用電腦）：
1. 先做上面「密碼」嗰步（設好指令碼屬性 `SECRET_TOKEN`）。
2. 開 https://script.google.com/home/usersettings ，將「Google Apps Script API」轉做「開啟」。
3. 裝 Node.js（https://nodejs.org ，揀 LTS）。
4. 開「命令提示字元」（Windows）或「終端機」（Mac），行：`npx @google/clasp@2.4.2 login`，喺彈出嘅瀏覽器登入同一個 Google 帳戶並撳「允許」。
5. 打開 `C:\Users\你的名\.clasprc.json`（Mac：`~/.clasprc.json`），全選複製。
6. GitHub repo → Settings → Secrets and variables → Actions → New repository secret，加 3 個：
   - `CLASPRC_JSON`：第 5 步複製嘅全部內容
   - `SCRIPT_ID`：Apps Script「專案設定」入面嘅「指令碼 ID」
   - `DEPLOYMENT_ID`：Apps Script「部署 → 管理部署作業」入面嘅「部署作業 ID」（以 AKfy 開頭）
7. GitHub repo → Actions → Apps Script → Run workflow，試行一次。

注意：`CLASPRC_JSON` 等於你 Google 帳戶管理 Apps Script 嘅登入憑證，只可以放喺 GitHub Secrets，唔好貼喺任何檔案或對話。
