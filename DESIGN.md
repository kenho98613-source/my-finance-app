# DESIGN.md — 個人理財 App

> **改 app 之前請先讀呢份文件；改完之後請同一個 PR 更新呢份文件。**
> 呢條規則適用於任何人或 AI 工具（Claude、Gemini 等）。
> 呢份文件記錄嘅係 **現時已有** 嘅功能同設計，唔係將來計劃。

最後更新：2026-12-02（Apple Pay 欄位診斷）

---

## 1. 係咩

Ken 自用嘅手機理財 app（PWA，加入 iPhone 主畫面使用）。用途：

- 即時睇本月收支、儲蓄率、分類開支
- 手動記帳、修改、刪除、核對交易
- Apple Pay 拍卡後經 iPhone 捷徑自動記帳
- 所有數據都喺 Google Sheet **Ledger_2026**，同 Claude 做月結報告嗰本係同一本帳

## 2. 架構

```
iPhone (Safari PWA) ──POST JSON──▶ Google Apps Script Web App ──▶ Google Sheet「Ledger_2026」/「Ledger」分頁
iPhone 捷徑 (Apple Pay) ──POST JSON──┘
GitHub (main) ──GitHub Action (clasp)──▶ 自動更新 Apps Script + 重新部署
GitHub Pages ◀── index.html
```

| 部分 | 位置 |
|---|---|
| 前端 | `index.html`（單一檔案，冇 build step），GitHub Pages 發佈 |
| 後端 | `apps-script/Code.gs` + `apps-script/appsscript.json`，Google Apps Script（獨立專案，唔係綁喺 Sheet） |
| 數據 | Google Sheet Ledger_2026（ID 寫喺 `Code.gs` 嘅 `LEDGER_ID`），分頁 `Ledger` |
| 自動部署 | `.github/workflows/apps-script.yml` |
| 「升級碼」同步 | `scripts/sync-embedded-code.py` |

外部依賴：`cdn.tailwindcss.com`（Tailwind Play CDN）、Google Fonts（Inter、Noto Sans TC）。冇其他 library，圖表全部係手寫 SVG。

## 3. 畫面同功能

底部固定分頁列（5 個掣）：**首頁｜分析｜➕記帳｜流水｜設定**。中間「記帳」係浮起嘅圓形藍色掣，撳開底部彈出表格。頂部 header 顯示 app 名、同步狀態（示範模式／已同步）、月份左右切換、重新整理掣。

### 3.1 首頁（`view-home`）
- **淨現金流 hero 卡**（藍色漸變）：本月收入 − 支出、收／支金額、走勢線（sparkline，只計 Income 同 Expense）
- **儲蓄率** 卡：(收入 − 支出) ÷ 收入
- **投資進度** 卡（綠色漸變）：本月 `Savings & Invest` 金額 ÷ 每月投資目標（目標喺設定頁改，只存手機）
- **Claude 指令橫額**（深靛藍）：自動異常提示（邊類比上月升得最多，或本月最大單筆）、Pending 交易逐筆快速分類／確認（triage）、Claude 備忘（見分析頁）
- **支出類別** 圓餅圖：撳某類可以高亮
- **支付渠道** 分佈：Apple Pay／FPS／AlipayHK／WeChat Pay／Bank
- **近期交易**（最新 5 筆）：可按「全部／待核對／付款方式」篩選，撳入去編輯

### 3.2 分析（`view-analytics`）
- 月度支出對比：每類本月 vs 上月雙柱圖，撳柱睇差額
- 分類開支明細表
- **Claude AI 月度財務洞察**：可以貼 Claude 月報嘅重點，按月份儲存（只存手機 localStorage，唔會寫入 Sheet），會顯示喺首頁橫額

### 3.3 記帳／編輯（底部彈出表格）
- 類型：支出／收入／投資儲蓄／內部轉帳
- 金額（HKD）：支出輸入正數；**退款輸入負數**
- 商戶、付款方式、分類、子分類、日期、對數狀態（Pending／已核對）、備註
- 編輯模式有「刪除」：要撳兩次確認（4 秒內）

### 3.4 流水（`view-ledger`）
- 搜尋（商戶、備註、子分類）；篩選：全部／僅看 Pending、類別下拉、付款方式
- 按日期分組，顯示每日支出、收入小計
- 每筆右邊有核對掣（Pending ↔ Reconciled）
- 「批次核對」：將本月所有 Pending 一次標做已核對

### 3.5 設定（`view-settings`）
- Google Sheets 連線：Apps Script Web App URL + SECRET_TOKEN（存喺手機 localStorage）、連線測試、切換示範模式、重設示範數據
- 每月投資儲蓄目標
- 匯出本月 CSV／複製 CSV（俾 Claude 分析）
- 「升級碼」：顯示 `Code.gs` 全文，一鍵複製（自動同步之後一般唔使用）

### 3.6 示範模式
未連線時用內置虛構數據（2026 年 11–12 月），存喺 localStorage。示範數據 **唔可以** 換成真實交易，因為 repo 係公開。

## 4. 視覺風格（Bento grid）

- 手機優先，最闊 440px，置中；桌面顯示成手機框
- 背景 `#EEF2F7`（外）、`#F8FAFC`（app 內）；卡片白色、`rounded-3xl`、淺邊框、`shadow-bento`
- 字體：Inter + Noto Sans TC；數字用 `tabular-nums`；標題 `font-extrabold`
- 主色：藍 `#1D4ED8 → #2563EB`（hero、主要掣）；綠 `#059669 → #10B981`（投資）；深靛藍 `#1E1B4B → #312E81`（Claude 橫額）
- 支出用深色字，收入／退款用綠色字，內部轉帳用灰色字
- 提示用 toast（頂部彈出），**唔用 `alert()` / `confirm()`**
- 介面文字用廣東話書面語；類別 key 用英文

**類別顏色**（`CATEGORY_META`）：

| Key | 中文 | 顏色 |
|---|---|---|
| Food | 飲食 | `#F97316` |
| Transport | 交通 | `#0EA5E9` |
| Fixed | 固定支出 | `#6366F1` |
| Lifestyle | 生活消費 | `#EC4899` |
| Social & Travel | 社交旅遊 | `#8B5CF6` |
| Health | 醫療健康 | `#14B8A6` |
| Income | 收入 | `#10B981` |
| Savings & Invest | 投資儲蓄 | `#059669` |
| Transfer | 內部轉帳 | `#64748B` |

**付款方式**（`PAYMENT_METHODS`）：Apple Pay `#0F172A`、FPS `#EA580C`、AlipayHK `#0284C7`、WeChat Pay `#16A34A`、Bank `#4F46E5`。帳本 Account 欄嘅文字會按關鍵字歸類（含 apple／fps／alipay／wechat，其餘當 Bank）。

## 5. 數據格式（Ledger_2026 →「Ledger」分頁）

| 欄 | 名稱 | 說明 |
|---|---|---|
| A | Date | `yyyy-MM-dd` |
| B | Account | 例如 `HSBC Red 信用卡`、`中銀綜合戶口`、`Apple Pay` |
| C | Merchant | |
| D | Category | 見上面類別 key |
| E | Subcategory | 中文，例如 `堂食`、`公共交通` |
| F | Amount_HKD | **支出負數、收入正數、退款正數** |
| G | Type | `Expense`／`Income`／`Transfer`／`Savings` |
| H | Notes | 外幣原額、`退款`、`Apple Pay 待對數` 等 |
| I | ID | 8 位隨機碼，後端自動補；**修改／刪除靠佢搵行** |
| J | Status | `Pending`／`Reconciled`；留空 = Reconciled（月結單紀錄） |
| K | Source | `Statement`／`PWA_Manual`／`iPhone_Auto` |

**App 內部同 Sheet 嘅轉換**（只喺 `Code.gs` 做）：
- App 金額：支出用正數、退款用負數；收入正數。即係除 Income 外，`app = −sheet`。
- Type `Savings`（Sheet）↔ `Savings & Invest`（App）。
- 計數規則：Transfer 同 Savings & Invest **唔計** 入收入或支出；退款會減少支出。

**八達通（由 2026-12 起，Ken 2026-12-02 決定）**：八達通當獨立戶口。信用卡「OCTOPUS AUTO ADD-VALUE」= `Transfer`／八達通增值（唔計支出）；八達通每筆消費 = `Expense`，按真實分類，Account 寫 `八達通`。資料來源係 Ken 月尾截圖「銀包 → 八達通 → 交易紀錄」（iPhone 捷徑攞唔到八達通資料）；同 app 手動記嘅紀錄按金額＋日期對數，避免重複。2026-01 至 11 月沿用舊做法：增值 = `Transport`／公共交通。

**整理帳本時要注意**：A–K 係一行。匯入月結單請整行加喺下面；**唔好** 淨係排序或者重寫 A–H 而唔郁 I–K，否則 ID 會對錯行。

## 6. 後端 API（`apps-script/Code.gs`）

全部都係 `POST`，body 係 JSON（`Content-Type: text/plain`，避開 CORS preflight），一定要有 `token`。`GET` 只會回覆健康檢查，唔會回傳數據。

| `mode` | 輸入 | 回覆 |
|---|---|---|
| `list` | — | `{ok, transactions:[{id,rowIndex,date,account,merchant,category,subcategory,amount_hkd,type,notes,status,source}]}` |
| `pwa_add` | `transaction` | `{ok, id, rowIndex}` |
| `pwa_update` | `id`, `transaction` | `{ok, id}`；搵唔到就 `ok:false` |
| `pwa_delete` | `id` | `{ok}` |
| `pwa_batch_reconcile` | `ids[]` | `{ok, count}` |
| `apple_pay` | `merchant`, `amount`, `card`（選填）；欄位名唔分大細楷，亦接受 `商戶`／`金額`／`卡` | 純文字：`已記帳：商戶 HK$金額（子分類）`；**冇收到金額就唔入帳**，回覆 `⚠️ 冇收到金額，今次冇入帳…，收到：欄位=值`；有金額但冇商戶就照入帳（`未知商戶`），開頭加 `⚠️ 捷徑冇傳到商戶…` 並記入 Notes |

- 錯誤一律回 `{ok:false, error:"中文訊息"}`；前端會彈紅色 toast，然後重新同步。
- 寫入用 `LockService` 避免同時寫。
- 新增或刪除之後，前端會重新 `list` 一次，攞返正確嘅 ID 同行號。
- Apple Pay 分類：按商戶關鍵字估（`guessCategory`），估唔到就係 `Lifestyle／待分類`；Status 係 `Pending`，Notes 寫 `Apple Pay 待對數`。匯入月結單時要同對應嘅月結單紀錄配對（金額相同、日期 ±3 日），配到就刪走 Pending 嗰行。

### iPhone 捷徑（Apple Pay 自動記帳）設定
自動化：「交易」觸發，「立即執行」。動作「取得 URL 的內容」：方法 POST、要求本文 JSON，欄位：
`token`（文字，密碼）、`mode` = `apple_pay`、`merchant` = 捷徑輸入 → 商戶、`amount` = 捷徑輸入 → 金額、`card` = 捷徑輸入 → 卡或通行證。
手動撳 ▶ 試行冇交易資料，所以唔會入帳。
**八達通唔好揀**：拍八達通時 iPhone 唔會傳金額、商戶或者卡（實測 2026-12-02）；八達通消費改由月尾截圖入帳（見第 5 節）。自動化嘅「卡」只揀信用卡（HSBC Red、中銀、DBS）。

## 7. 部署

- **前端**：merge 入 `main` 之後，GitHub Pages 自動更新（約 1 分鐘）。
- **後端**：`apps-script/**` 有改動並 merge 入 `main` 之後，`.github/workflows/apps-script.yml` 會 `clasp push` 再 `clasp deploy --deploymentId`，網址不變。需要 repo secrets：`CLASPRC_JSON`、`SCRIPT_ID`、`DEPLOYMENT_ID`。
- **改 `Code.gs` 之後一定要行** `python3 scripts/sync-embedded-code.py`，等 app 入面嘅「升級碼」同 `Code.gs` 一致。CI 會檢查呢一步。
- `Code.gs` 唔可以有反引號（`` ` ``）或者 `${`，因為佢會被嵌入 JS template literal。

## 8. 安全同私隱（一定要遵守）

- Repo 同 GitHub Pages 都係 **公開** 嘅。**永遠唔好 commit**：SECRET_TOKEN、Apps Script exec 網址、`.clasprc.json`、任何真實交易或者個人資料。
- SECRET_TOKEN 只可以存喺 Apps Script「指令碼屬性」`SECRET_TOKEN`（最少 20 個字）、手機 app 設定（localStorage）同 iPhone 捷徑。`SECRET_TOKEN_FALLBACK` 要保持空白。
- Token 只可以經 POST body 傳送，唔好放喺網址。
- Apps Script 部署設定：以「我」身分執行、「所有人」可存取，安全全靠 token 保護。
- 顯示用戶或者 Sheet 嘅文字，一定要經 `escapeHtml()` 處理先可以放入 `innerHTML`。

## 9. 已知限制

- 只讀寫 Ledger_2026（2026 年）。到 2027 年要另外決定：開新 Sheet 改 `LEDGER_ID`，定繼續用同一本。
- 「核對」只係改 Status，唔會自動同月結單配對或者刪重複。
- 投資目標同 Claude 備忘只存手機，換機或者清除 Safari 資料就會冇咗。
- 未有預算功能。Sheet 有 `Budget` 分頁，但 app 未有用到。
- 依賴 Tailwind Play CDN，冇咗網絡或者 CDN 出事，介面就會冇樣式。
