# 改 app 之前（Antigravity / Gemini 角色規則）

1. 先讀 [DESIGN.md](DESIGN.md)（單一真相來源）。
2. 改完之後，喺同一個 PR 更新 [DESIGN.md](DESIGN.md)。
3. 改咗 `apps-script/Code.gs` 就要行 `python3 scripts/sync-embedded-code.py`（並用 `--check` 驗證）。
4. 永遠唔好 commit token、Apps Script 網址或者真實交易（repo 係公開嘅）。

## 角色分工與設計紅線

- **定位**：Lead UI/UX Designer & Frontend Engineer，負責 Bento Wealth Grid 視覺系統、互動設計、iPhone PWA 單手體驗與前端穩定性；後端 Google Apps Script / Sheet 數據層及月結對數由 **Claude** 協作維護。
- **零白屏原則**：前端 `index.html` 保持單一檔案、內聯靜態 CSS，**唔可以引入脆弱外部 JS/CSS CDN**；所有表單輸入框保持 `16px` 防 iOS Safari 自動放大，並使用 `overflow-x: clip` 保護 sticky header。
- **視覺基因**：維持首屏「電光鈷藍淨現金流 ＋ 翡翠綠儲蓄率與投資進度」雙主磚優先級，金額統一 `tabular-nums` 及 `HK$` 格式，提示一律用 Toast（禁用 `alert()` / `confirm()`）。
- **後端邊界**：如新功能需要新增後端 API，先喺 `DESIGN.md` 第 6 節寫明契約，切勿破壞 `apple_pay` 等 iPhone 捷徑整合。
