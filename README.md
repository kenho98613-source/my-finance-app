# my-finance-app

手機理財 app（GitHub Pages），經 Google Apps Script 讀寫 Google Sheet「Ledger_2026」嘅「Ledger」分頁。

- `index.html`：app 本身。Apps Script 網址同 token 只會喺 app「設定」輸入，存喺手機，**唔好 commit 落呢個 public repo**。
- `apps-script/Code.gs`：後端程式碼（app 設定頁「一鍵複製」複製出嚟嘅都係呢份）。

## Ledger 欄位
A–H 沿用原有帳本：Date, Account, Merchant, Category, Subcategory, Amount_HKD, Type, Notes（支出負數、收入正數、退款正數）。
後端第一次執行會自動加 I–K：ID, Status, Source。修改／刪除靠 ID 搵行，唔再靠行號。
