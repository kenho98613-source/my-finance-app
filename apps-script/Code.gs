// ===== My Finance App 後端（Google Apps Script）=====
// 讀寫 Ledger_2026 試算表嘅「Ledger」分頁。
// Ledger 原有 8 欄：Date, Account, Merchant, Category, Subcategory, Amount_HKD, Type, Notes
// 第一次執行會自動喺右邊加 3 欄：ID, Status, Source（唔會郁原有資料）
// Amount_HKD 沿用帳本慣例：支出 = 負數，收入 = 正數，退款 = 正數。

// ----- 設定 -----
// 密碼唔再寫喺 code 入面：請喺 Apps Script 左邊「專案設定（齒輪）→ 指令碼屬性」
// 新增屬性 SECRET_TOKEN，值填一條 20 個字以上嘅隨機密碼（同 app 設定、Apple Pay 捷徑用同一條）。
// 咁之後更新 code（無論手動貼定 GitHub 自動同步）都唔使再填密碼。
const SECRET_TOKEN_FALLBACK = "";   // 舊做法：未設指令碼屬性先會用呢度，建議留空
const LEDGER_ID = "1YcBqQi8dO4CW79ogMPaEnn5kG7Snvxc7vfTw53Z3EJo";   // Ledger_2026
const SHEET_NAME = "Ledger";
// -------------------

const COL = { DATE: 1, ACCOUNT: 2, MERCHANT: 3, CATEGORY: 4, SUBCATEGORY: 5, AMOUNT: 6, TYPE: 7, NOTES: 8, ID: 9, STATUS: 10, SOURCE: 11 };
const NCOL = 11;
const TZ = "Asia/Hong_Kong";

function doGet(e) {
  // 唔再用 GET 傳 token（避免 token 出現喺網址紀錄），只回應健康檢查
  return jsonOut({ ok: true, info: "My Finance App backend. Use POST." });
}

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const tokenError = checkToken(data.token);
    if (tokenError) return jsonOut({ ok: false, error: tokenError });

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sheet = getSheet();
      ensureMetaColumns(sheet);

      switch (data.mode) {
        case "list":
          return jsonOut({ ok: true, transactions: listAll(sheet) });

        case "pwa_add": {
          const id = newId();
          sheet.appendRow(toRow(data.transaction || {}, id, "PWA_Manual"));
          return jsonOut({ ok: true, id: id, rowIndex: sheet.getLastRow() });
        }

        case "pwa_update": {
          const row = findRow(sheet, data.id);
          if (!row) return jsonOut({ ok: false, error: "搵唔到呢筆紀錄（可能已被刪除），請重新同步" });
          const source = sheet.getRange(row, COL.SOURCE).getValue() || "Statement";
          sheet.getRange(row, 1, 1, NCOL).setValues([toRow(data.transaction || {}, data.id, source)]);
          return jsonOut({ ok: true, id: data.id });
        }

        case "pwa_delete": {
          const row = findRow(sheet, data.id);
          if (!row) return jsonOut({ ok: false, error: "搵唔到呢筆紀錄（可能已被刪除），請重新同步" });
          sheet.deleteRow(row);
          return jsonOut({ ok: true });
        }

        case "pwa_batch_reconcile": {
          const ids = Array.isArray(data.ids) ? data.ids : [];
          const idCol = readIdColumn(sheet);
          let count = 0;
          ids.forEach(function (id) {
            const i = idCol.indexOf(String(id));
            if (i >= 0) { sheet.getRange(i + 2, COL.STATUS).setValue("Reconciled"); count++; }
          });
          return jsonOut({ ok: true, count: count });
        }

        case "apple_pay": {
          // 捷徑傳入嘅欄位名稱可能唔同（大細楷、中文），全部都接受
          const merchantRaw = pick(data, ["merchant", "商戶", "商店", "merchantname", "name", "store"]);
          const amountRaw = pick(data, ["amount", "金額", "price", "total", "value"]);
          const card = pick(data, ["card", "卡", "cardorpass", "pass", "wallet"]);
          // 八達通專用自動化會傳 account=八達通（因為拍八達通時 iPhone 唔會傳卡名）
          const account = String(pick(data, ["account", "戶口", "付款方式"]) || "Apple Pay").trim();
          const merchant = String(merchantRaw || "").trim() || "未知商戶";
          const amount = parseAmount(amountRaw);
          const guess = guessCategory(merchant);
          const id = newId();
          if (!amount) {
            // 冇金額（例如八達通等儲值卡，iPhone 唔會傳交易資料）：唔入帳，避免留低 $0 紀錄
            return ContentService.createTextOutput("⚠️ 冇收到金額，今次冇入帳（八達通等儲值卡唔會傳交易資料）。收到：" + describeFields(data));
          }
          let notes = account + " 待對數" + (card ? "（" + card + "）" : "");
          let warn = "";
          if (!merchantRaw) {
            // 診斷用：記低捷徑實際傳咗咩欄位（唔包括 token）
            warn = "⚠️ 捷徑冇傳到商戶，收到：" + describeFields(data);
            notes += "｜" + warn;
          }
          sheet.appendRow([today(), account, merchant, guess[0], guess[1], -amount, "Expense", notes, id, "Pending", "iPhone_Auto"]);
          return ContentService.createTextOutput((warn ? warn + "。" : "") + "已記帳：" + merchant + " HK$" + amount + "（" + guess[1] + "）");
        }
      }
      return jsonOut({ ok: false, error: "未知模式：" + data.mode });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message || err) });
  }
}

function getSecretToken() {
  const prop = PropertiesService.getScriptProperties().getProperty("SECRET_TOKEN");
  return String(prop || SECRET_TOKEN_FALLBACK || "").trim();
}

function checkToken(token) {
  const secret = getSecretToken();
  if (secret.length < 20) return "後端未設定夠長嘅 SECRET_TOKEN（最少 20 個字），請喺 Apps Script「專案設定 → 指令碼屬性」新增 SECRET_TOKEN";
  if (String(token || "") !== secret) return "驗證失敗：token 唔啱";
  return "";
}

function getSheet() {
  const sheet = SpreadsheetApp.openById(LEDGER_ID).getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error("搵唔到分頁：" + SHEET_NAME);
  return sheet;
}

// 確保 I:K 有標題，並幫未有 ID 嘅舊紀錄補返 ID
function ensureMetaColumns(sheet) {
  if (sheet.getMaxColumns() < NCOL) sheet.insertColumnsAfter(sheet.getMaxColumns(), NCOL - sheet.getMaxColumns());
  const head = sheet.getRange(1, COL.ID, 1, 3).getValues()[0];
  if (head[0] !== "ID" || head[1] !== "Status" || head[2] !== "Source") {
    sheet.getRange(1, COL.ID, 1, 3).setValues([["ID", "Status", "Source"]]);
  }
  const last = sheet.getLastRow();
  if (last < 2) return;
  const range = sheet.getRange(2, COL.ID, last - 1, 1);
  const ids = range.getValues();
  const keys = sheet.getRange(2, 1, last - 1, 3).getValues();
  let changed = false;
  for (let i = 0; i < ids.length; i++) {
    if (!ids[i][0] && (keys[i][0] || keys[i][2])) { ids[i][0] = newId(); changed = true; }
  }
  if (changed) range.setValues(ids);
}

function listAll(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const rows = sheet.getRange(2, 1, last - 1, NCOL).getValues();
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0] && !r[2]) continue;
    const sheetType = String(r[COL.TYPE - 1] || "Expense");
    const appType = sheetType === "Savings" ? "Savings & Invest" : sheetType;
    out.push({
      id: String(r[COL.ID - 1]),
      rowIndex: i + 2,
      date: fmtDate(r[COL.DATE - 1]),
      account: String(r[COL.ACCOUNT - 1] || ""),
      merchant: String(r[COL.MERCHANT - 1] || ""),
      category: String(r[COL.CATEGORY - 1] || ""),
      subcategory: String(r[COL.SUBCATEGORY - 1] || ""),
      amount_hkd: sheetToApp(num(r[COL.AMOUNT - 1]), appType),
      type: appType,
      notes: String(r[COL.NOTES - 1] || ""),
      status: String(r[COL.STATUS - 1] || "Reconciled"),
      source: String(r[COL.SOURCE - 1] || "Statement")
    });
  }
  return out;
}

// App 入面：支出用正數（退款 = 負數）；帳本入面：支出用負數（退款 = 正數）
function sheetToApp(v, appType) { return appType === "Income" ? v : -v; }
function appToSheet(v, appType) { return appType === "Income" ? v : -v; }

function toRow(t, id, source) {
  const appType = String(t.type || "Expense");
  const sheetType = appType === "Savings & Invest" ? "Savings" : appType;
  return [
    String(t.date || today()).slice(0, 10),
    String(t.account || ""),
    String(t.merchant || "未命名"),
    String(t.category || "Lifestyle"),
    String(t.subcategory || ""),
    appToSheet(num(t.amount_hkd), appType),
    sheetType,
    String(t.notes || ""),
    String(id),
    String(t.status || "Pending"),
    String(source || t.source || "PWA_Manual")
  ];
}

function findRow(sheet, id) {
  if (!id) return 0;
  const i = readIdColumn(sheet).indexOf(String(id));
  return i >= 0 ? i + 2 : 0;
}

function readIdColumn(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, COL.ID, last - 1, 1).getValues().map(function (r) { return String(r[0]); });
}

function guessCategory(m) {
  const s = m.toLowerCase();
  const rules = [
    [/coffee|starbucks|pacific|cafe|咖啡|茶/, "Food", "咖啡/飲品"],
    [/keeta|foodpanda|deliveroo|外賣/, "Food", "外賣"],
    [/mcdonald|kfc|restaurant|餐廳|茶餐廳|飯|麵|壽司|大家樂|美心|大快活/, "Food", "堂食"],
    [/wellcome|parknshop|惠康|百佳|aeon|759|超市|yata|一田/, "Food", "超市買餸"],
    [/mtr|港鐵|地鐵|octopus|八達通|kmb|九巴|citybus|城巴|巴士|小巴|ferry|渡輪|輕鐵/, "Transport", "公共交通"],
    [/飲食|食飯|午餐|晚餐|早餐|^食/, "Food", "堂食"],
    [/購物|shopping/, "Lifestyle", "購物"],
    [/uber|taxi|的士|didi|hktaxi/, "Transport", "的士/網約車"],
    [/shell|caltex|esso|sinopec|parking|泊車|隧道/, "Transport", "泊車/油費/隧道費"],
    [/steam|netflix|spotify|disney|playstation|nintendo/, "Lifestyle", "娛樂/遊戲"],
    [/claude|anthropic|openai|chatgpt|google one|icloud|apple\.com/, "Fixed", "固定訂閱"],
    [/watsons|屈臣氏|mannings|萬寧|clinic|診所|pharmacy|藥房/, "Health", "藥物"]
  ];
  for (let i = 0; i < rules.length; i++) if (rules[i][0].test(s)) return [rules[i][1], rules[i][2]];
  return ["Lifestyle", "待分類"];
}

// 唔理大細楷同空格，搵第一個有值嘅欄位
function pick(data, keys) {
  const norm = function (k) { return String(k).toLowerCase().replace(/[\s_\-]+/g, ""); };
  const wanted = keys.map(norm);
  const names = Object.keys(data || {});
  for (let w = 0; w < wanted.length; w++) {
    for (let i = 0; i < names.length; i++) {
      if (norm(names[i]) === wanted[w]) {
        const v = data[names[i]];
        if (v !== null && v !== undefined && String(v).trim() !== "") return v;
      }
    }
  }
  return "";
}

// "HK$1,234.50"、"$38.5"、38.5 都識讀；讀唔到就 0
function parseAmount(v) {
  if (typeof v === "number") return Math.abs(v);
  const m = String(v || "").replace(/,/g, "").match(/\d+(\.\d+)?/);
  return m ? Math.abs(parseFloat(m[0])) : 0;
}

function describeFields(data) {
  const names = Object.keys(data || {}).filter(function (k) { return k !== "token" && k !== "mode"; });
  if (!names.length) return "冇其他欄位";
  return names.map(function (k) {
    const v = String(data[k] == null ? "" : data[k]);
    return k + "=" + (v === "" ? "（空白）" : JSON.stringify(v.slice(0, 30)));
  }).join("，");
}

function num(v) {
  if (typeof v === "number") return v;
  const n = parseFloat(String(v || "").replace(/[^0-9.\-]+/g, ""));
  return isNaN(n) ? 0 : n;
}

function fmtDate(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, "yyyy-MM-dd");
  return String(v || "").slice(0, 10);
}

function today() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd"); }
function newId() { return Utilities.getUuid().slice(0, 8); }

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
