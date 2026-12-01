# 改 app 之前

1. 先讀 [DESIGN.md](DESIGN.md)。
2. 改完之後，喺同一個 PR 更新 DESIGN.md。
3. 改咗 `apps-script/Code.gs` 就要行 `python3 scripts/sync-embedded-code.py`。
4. 永遠唔好 commit token、Apps Script 網址或者真實交易（repo 係公開嘅）。
