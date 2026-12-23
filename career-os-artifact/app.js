// MY CAREER OS — Artifact 版
// データは Claude アーティファクトの db（本人専用フォルダ）に保存。使えない環境ではこのブラウザ内に保存する。
// AI 機能は sample（閲覧者の Claude）を使い、Web 検索の出典付きで調べる。AI の結果は常に「未確認」から始まる。
{
/* ───────── utils ───────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const nowIso = () => new Date().toISOString();
const WD = ["日", "月", "火", "水", "木", "金", "土"];
const dateJa = (s) => { if (!s) return "—"; const d = parseYmd(s); return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`; };
const timeOf = (s) => (s && s.length > 10 ? s.slice(11, 16) : "");
const daysUntil = (s) => Math.round((parseYmd(s) - parseYmd(ymd())) / 86400000);
const relDays = (s) => { const n = daysUntil(s); return n === 0 ? "今日" : n === 1 ? "明日" : n < 0 ? `${-n}日前` : `${n}日後`; };
const yen = (n) => (n == null || n === "" ? "未確認" : n >= 1e8 ? `${(n / 1e8).toLocaleString(undefined, { maximumFractionDigits: 1 })}億円` : n >= 1e4 ? `${Math.round(n / 1e4).toLocaleString()}万円` : `${Number(n).toLocaleString()}円`);
const num = (n, u = "") => (n == null || n === "" ? "未確認" : `${Number(n).toLocaleString()}${u}`);
const toInt = (v) => { const n = Number(String(v ?? "").replace(/[,，円\s]/g, "")); return v === "" || v == null || !Number.isFinite(n) ? null : Math.round(n); };
const split = (v) => String(v ?? "").split(/[、,，\n]/).map((s) => s.trim()).filter(Boolean);
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : null);
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
const hash32 = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const nameKey = (n) => String(n || "").normalize("NFKC").replace(/（/g, "(").replace(/）/g, ")").replace(/株式会社|有限会社|合同会社|合資会社|合名会社|\(株\)|\(有\)|㈱|㈲|\s|　/g, "").toLowerCase();
const link = (u, label) => { const s = safeUrl(u); return s ? `<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(label || host(s))}</a>` : esc(label || u || ""); };

/* ───────── constants ───────── */
const IND = window.INDUSTRIES || [];
const IMAP = Object.fromEntries(IND.map((i) => [i.id, i]));
const TOPS = IND.filter((i) => !i.parent);
const childrenOf = (id) => IND.filter((i) => i.parent === id);
const topOf = (id) => IMAP[id]?.parent || id;
const indName = (id) => (id ? IMAP[id]?.name || id : "未分類");
const expandInd = (ids) => { const s = new Set(); ids.forEach((id) => { s.add(id); childrenOf(id).forEach((c) => s.add(c.id)); }); return s; };
const guessIndustry = (label) => {
  if (!label) return null; const t = label.trim();
  if (window.EDINET_MAP?.[t]) return window.EDINET_MAP[t];
  let best = null;
  for (const i of IND) for (const k of [i.name, ...(i.keywords || [])]) if (k && t.includes(k) && (!best || k.length > best.len)) best = { id: i.id, len: k.length };
  return best?.id || null;
};
const REC = { open: ["採用中", "b-em"], planned: ["採用予定", "b-bl"], unknown: ["採用情報未確認", ""], closed: ["募集終了", "b-am"], none_confirmed: ["採用なしと確認済み", "b-red"] };
const recLabel = (s, gy) => (s === "open" ? `${String(gy).slice(2)}卒採用中` : REC[s]?.[0] || "採用情報未確認");
const LISTING = { prime: "東証プライム", standard: "東証スタンダード", growth: "東証グロース", listed_other: "上場（その他）", unlisted: "非上場", unknown: "未確認" };
const CAPTYPE = { domestic: "国内企業", foreign: "外資系", unknown: "未確認" };
const BIZ = { btob: "BtoB", btoc: "BtoC", both: "BtoB・BtoC", unknown: "未確認" };
const SIZE = { large: "大企業（1000名以上）", mid: "中堅（300〜999名）", small: "中小（300名未満）", unknown: "規模未確認" };
const SIZE_S = { large: "大企業", mid: "中堅", small: "中小", unknown: "未確認" };
const sizeOf = (e) => (e == null || e === "" ? "unknown" : e >= 1000 ? "large" : e >= 300 ? "mid" : "small");
const ORIGIN = { manual: "手動登録", edinet_csv: "EDINET取込", csv: "CSV取込", ai_discovery: "AI探索", sample: "サンプル" };
const SRC_TYPE = { official: "公式情報", official_recruit: "公式採用情報", government: "公的機関", third_party: "第三者情報", ai: "AI分析", manual: "手入力", csv: "CSV取込" };
const REL = { competitor: "競合", parent: "親会社", subsidiary: "子会社", customer: "主要顧客", supplier: "仕入先", partner: "提携先" };
const DEFAULT_STATUSES = [
  ["not_considered", "未検討", "pre"], ["interested", "興味あり", "pre"], ["researching", "企業研究中", "pre"], ["plan_entry", "エントリー予定", "pre"],
  ["entered", "エントリー済み", "active"], ["briefing", "説明会参加", "active"], ["es_submitted", "ES提出済み", "active"], ["webtest", "Webテスト", "active"],
  ["interview1", "一次面接", "active"], ["interview2", "二次面接", "active"], ["final", "最終面接", "active"], ["offer", "内定", "offer"],
  ["declined", "辞退", "closed"], ["rejected", "不合格", "closed"],
].map(([key, label, cat]) => ({ key, label, cat }));
const CAT = { pre: "検討段階", active: "選考中", offer: "内定", closed: "終了" };
const EVTYPE = { briefing: "説明会", es: "ES", webtest: "Webテスト", interview: "面接", group_discussion: "GD", internship: "インターン", other: "その他" };
const RESULT = { pending: "結果待ち", passed: "通過", failed: "不通過", none: "結果なし" };
const CALTYPE = { interview: ["面接", "#c62828"], briefing: ["説明会", "#1f5fa8"], es_deadline: ["ES締切", "#b26a00"], webtest: ["Webテスト", "#5b3cc4"], ob_visit: ["OB・OG訪問", "#00754b"], internship: ["インターン", "#0e7c86"], research: ["企業研究", "#55615b"], self_analysis: ["自己分析", "#8a4b9a"], other: ["その他", "#3d4a44"] };
const PRIORITY = { high: ["高", "b-red"], medium: ["中", "b-am"], low: ["低", ""] };
const PREFS = "北海道,青森県,岩手県,宮城県,秋田県,山形県,福島県,茨城県,栃木県,群馬県,埼玉県,千葉県,東京都,神奈川県,新潟県,富山県,石川県,福井県,山梨県,長野県,岐阜県,静岡県,愛知県,三重県,滋賀県,京都府,大阪府,兵庫県,奈良県,和歌山県,鳥取県,島根県,岡山県,広島県,山口県,徳島県,香川県,愛媛県,高知県,福岡県,佐賀県,長崎県,熊本県,大分県,宮崎県,鹿児島県,沖縄県".split(",");
const prefOf = (addr) => { const a = String(addr || "").trim(); return PREFS.find((p) => a.startsWith(p)) || Object.entries(window.CITY_PREF || {}).find(([c]) => a.startsWith(c))?.[1] || PREFS.find((p) => a.includes(p)) || ""; };
// EDINET の提出者業種 + 社名 → 業界ID（industries.js の EDINET_RULES を上から順に適用）
const edinetIndustry = (label, name) => {
  for (const [l, pat, id] of window.EDINET_RULES || []) if ((l === "*" || l === label) && (!pat || new RegExp(pat).test(name))) return id;
  return window.EDINET_MAP?.[label] || guessIndustry(label);
};
const ICON = {
  dashboard: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
  explore: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>',
  industries: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v4M12 11.5 6.5 17M12 11.5l5.5 5.5"/>',
  companies: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  compare: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',
  applications: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8v6M12 8v9M16 8v3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  assistant: '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
};
const NAV = [["dashboard", "ダッシュボード"], ["explore", "企業探索"], ["industries", "業界研究"], ["companies", "企業データベース"], ["compare", "企業比較"], ["applications", "選考管理"], ["calendar", "カレンダー・タスク"], ["assistant", "AIアシスタント・分析"]];
const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k] || ""}</svg>`;

/* ───────── store ───────── */
// コレクション: companies（企業・年度別採用・財務・メモ・選考・AI調査をまとめて1社1文書）, tasks, events, indres（業界リサーチ）, meta（設定）
const COLS = ["companies", "tasks", "events", "indres", "meta"];
const S = { companies: new Map(), tasks: new Map(), events: new Map(), indres: new Map(), meta: new Map(), mode: "loading", ready: false };
let DB = null, BASE = "";
const LS_KEY = "my-career-os-artifact-v1";
const settings = () => ({ gradYear: 2029, statuses: DEFAULT_STATUSES, compare: [], ...(S.meta.get("settings") || {}) });
const GY = () => settings().gradYear || 2029;
const statuses = () => settings().statuses?.length ? settings().statuses : DEFAULT_STATUSES;
const statusMap = () => Object.fromEntries(statuses().map((s) => [s.key, s]));
const queue = new Map();
function persistLocal() {
  clearTimeout(persistLocal.t);
  persistLocal.t = setTimeout(() => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(Object.fromEntries(COLS.map((c) => [c, [...S[c].values()]])))); }
    catch { toast("ブラウザの保存領域がいっぱいで保存できませんでした"); }
  }, 300);
}
// 保存は同時に2件まで・失敗したら間隔をあけて最大5回まで再試行する。
// 保存が終わるまでは、届いた読み込み結果より手元の内容を優先する（入力した内容が一瞬消えるのを防ぐ）。
const pendingW = new Map(); // key -> {col,id,data}
const failedW = new Map();  // key -> {col,id,data,err}
let active = 0; const waiters = [];
const slot = () => (active < 2 ? (active++, Promise.resolve()) : new Promise((r) => waiters.push(r)).then(() => { active++; }));
const release = () => { active--; waiters.shift()?.(); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function saveStatus() {
  const el = $("#save-status"); if (!el) return;
  if (S.mode !== "cloud") { el.textContent = ""; el.hidden = true; return; }
  el.hidden = !(pendingW.size || failedW.size);
  el.className = "savest" + (failedW.size ? " bad" : "");
  el.innerHTML = failedW.size ? `保存できなかった変更 ${failedW.size}件 <button class="btn sm" data-act="retry-writes">再試行</button>` : `保存中… ${pendingW.size}件`;
}
async function doWrite(key, col, id, data) {
  let err;
  for (let i = 0; i < 5; i++) {
    await slot();
    try {
      if (data === null) await DB.doc(BASE + key).delete(); else await DB.doc(BASE + key).set(JSON.parse(JSON.stringify(data)));
      release(); return null;
    } catch (e) { release(); err = e; console.error("write failed", key, e); if (/not_granted|permission|forbidden|too_large|invalid/i.test(String(e?.code || "") + " " + String(e?.message || ""))) break; await sleep(800 * 2 ** i); }
  }
  return err || new Error("unknown");
}
function writeDoc(col, id, data) {
  if (S.mode !== "cloud") { persistLocal(); return Promise.resolve(); }
  const key = col + "/" + id;
  pendingW.set(key, { col, id, data }); failedW.delete(key); saveStatus();
  const prev = queue.get(key) || Promise.resolve();
  const p = prev.then(async () => {
    const cur = pendingW.get(key); if (!cur || cur.data !== data) return; // 新しい変更が後に控えていればそちらを書く
    const err = await doWrite(key, col, id, data);
    if (pendingW.get(key)?.data === data) pendingW.delete(key);
    if (err) { failedW.set(key, { col, id, data, err }); toast("保存に失敗しました: " + (err?.message || err?.code || err)); }
    saveStatus();
  });
  queue.set(key, p);
  return p;
}
// 束の中の企業のうち、まだ登録されていない（同じID・法人番号・企業名がない）ものだけを追加し、終わったら束を消す。
let importing = false;
async function processImports() {
  if (importing || !S.companiesFromServer || !S.importDocs?.length || S.mode !== "cloud") return;
  importing = true;
  try {
    for (const doc of S.importDocs) {
      const list = Array.isArray(doc.data?.companies) ? doc.data.companies : [];
      const add = list.filter((o) => o?.id && o.name && !S.companies.has(o.id) && !findCompany(o.name, o.cn));
      if (add.length) { $("#mode-label").textContent = `公開データを取り込み中… ${add.length}社`; await bulkSave("companies", add); }
      const failed = add.some((o) => failedW.has("companies/" + o.id));
      if (!failed) await DB.doc(BASE + "import/" + doc.id).delete();
      if (add.length) toast(`公開データ ${add.length}社を取り込みました${failed ? "（一部は再試行が必要です）" : ""}`);
    }
  } catch (e) { console.error(e); toast("取り込みに失敗しました: " + (e?.message || e)); }
  finally { importing = false; S.importDocs = []; $("#mode-label").textContent = "保存先: あなたの Claude（どの端末でも同じデータ）"; scheduleRender(); }
}
function retryWrites() { for (const { col, id, data } of [...failedW.values()]) writeDoc(col, id, data); }
function save(col, obj) {
  const o = { ...obj, id: obj.id || uid(), updatedAt: nowIso() };
  if (!o.createdAt) o.createdAt = o.updatedAt;
  S[col].set(o.id, o);
  scheduleRender();
  return writeDoc(col, o.id, o).then(() => o);
}
function remove(col, id) { S[col].delete(id); scheduleRender(); return writeDoc(col, id, null); }
const favInds = () => (settings().favInd || []).filter((id) => IMAP[id]);
const favBtn = (id, sm = true) => { const on = favInds().includes(id); return `<button class="btn ${sm ? "sm" : ""} ${on ? "fav-on" : ""}" data-act="fav-ind" data-id="${esc(id)}" aria-pressed="${on}" title="${on ? "お気に入りから外す" : "お気に入りに登録（サイドバーからすぐ開けます）"}">${on ? "★ お気に入り" : "☆ お気に入り"}</button>`; };
const saveSettings = (patch) => save("meta", { ...settings(), ...patch, id: "settings" });
async function bulkSave(col, list, onProgress) {
  let done = 0; const now = nowIso();
  for (const o of list) { o.id ||= uid(); o.createdAt ||= now; o.updatedAt = now; S[col].set(o.id, o); }
  if (S.mode !== "cloud") { persistLocal(); onProgress?.(list.length, list.length); scheduleRender(); return; }
  await Promise.all(list.map((o) => writeDoc(col, o.id, o).then(() => onProgress?.(++done))));
  scheduleRender();
}
async function initStore() {
  const timeout = new Promise((r) => setTimeout(() => r(null), 20000));
  try {
    if (window.claude?.use) {
      const db = await Promise.race([window.claude.use("db"), timeout]);
      const user = db ? await Promise.race([window.claude.use("user"), timeout]) : null;
      const id = user ? await user.id() : null;
      if (db && id) { DB = db; BASE = "data/users/" + id + "/lists/"; }
    }
  } catch (e) { console.warn(e); }
  if (DB) {
    S.mode = "cloud";
    let pending = COLS.length;
    const failTimer = setTimeout(() => { if (!S.ready) { S.ready = true; render(); toast("データの読み込みに時間がかかっています"); } }, 10000);
    for (const c of COLS) {
      let first = true;
      DB.collection(BASE + c).onSnapshot((snap) => {
        const m = new Map();
        for (const d of snap.docs) { const v = d.data(); m.set(v.id || d.id, { ...v, id: v.id || d.id }); }
        for (const w of [...pendingW.values(), ...failedW.values()]) if (w.col === c) { if (w.data === null) m.delete(w.id); else m.set(w.id, w.data); }
        S[c] = m;
        if (c === "companies" && !snap.metadata?.fromCache) { S.companiesFromServer = true; processImports(); }
        if (first) { first = false; if (--pending === 0) { S.ready = true; clearTimeout(failTimer); } }
        scheduleRender();
      }, (err) => { console.error(err); toast("読み込みエラー: " + (err?.message || err)); if (first) { first = false; if (--pending === 0) S.ready = true; } scheduleRender(); });
    }
    // 取込待ちの束（Claude Code などから一括投入されたもの）を、企業1社ずつの文書に展開する
    DB.collection(BASE + "import").onSnapshot((snap) => {
      if (snap.metadata?.fromCache) return;
      S.importDocs = snap.docs.map((d) => ({ id: d.id, data: d.data() })); processImports();
    }, (err) => console.warn("import listener", err));
  } else {
    S.mode = "local";
    try { const raw = JSON.parse(localStorage.getItem(LS_KEY) || "{}"); for (const c of COLS) S[c] = new Map((raw[c] || []).map((o) => [o.id, o])); } catch { /* 空で開始 */ }
    S.ready = true; scheduleRender();
  }
  $("#mode-label").textContent = S.mode === "cloud" ? "保存先: あなたの Claude（どの端末でも同じデータ）" : "保存先: このブラウザのみ";
}
const companies = () => [...S.companies.values()];
const company = (id) => S.companies.get(id);

/* ───────── AI (Claude) ───────── */
let SAMPLE, SAMPLE_LIMITS;
const getSample = async () => {
  if (SAMPLE !== undefined) return SAMPLE;
  try { SAMPLE = window.claude?.use ? await window.claude.use("sample") : null; SAMPLE_LIMITS = SAMPLE ? await SAMPLE.limits().catch(() => ({})) : {}; } catch { SAMPLE = null; }
  return SAMPLE;
};
const FACT_RULES = `厳守事項:
- 確認できた事実のみを nature="fact" とし、必ず実際に参照したページの URL を source_urls に入れる。出典のない情報は fact にしない。
- 推測・評価・要約は nature="analysis" とし、事実と混同しない。
- 不明な項目は推測で埋めず出力しない。数値をでっち上げない。
- 新卒採用の状況は、公式採用ページ等で指定年度の募集が確認できた場合のみ open。翌年度以降の予定のみなら planned。確認できなければ unknown。採用中と決めつけない。
- 財務数値・平均年収は対象年度 fiscal_year（例「2025年3月期」）と出典を必ず付ける。
- source_type: 企業公式=official, 公式採用ページ=official_recruit, 官公庁・取引所・EDINET=government, 報道・就職サイト・口コミ=third_party, 出典なしの分析=ai。
- 日本語で、指定の JSON のみを返す。`;
const FACT_KEYS = {
  "company.website": "公式サイト", "company.recruit_url": "採用ページ", "company.corporate_number": "法人番号", "company.address": "本社所在地",
  "company.founded": "設立", "company.representative": "代表者", "company.employees": "従業員数", "company.capital": "資本金（円）",
  "company.listing_status": "上場区分", "company.business_type": "BtoB/BtoC", "company.capital_type": "国内/外資", "company.business_summary": "事業概要", "company.industry": "業界",
  "recruitment.status": "採用状況", "recruitment.job_types": "募集職種", "recruitment.work_locations": "勤務地", "recruitment.starting_salary": "初任給（円/月）",
  "recruitment.annual_holidays": "年間休日", "recruitment.benefits": "福利厚生", "recruitment.entry_url": "エントリーURL", "recruitment.deadline": "応募締切", "recruitment.selection_flow": "選考フロー",
  "financial.revenue": "売上高（円）", "financial.operating_income": "営業利益（円）", "financial.net_income": "純利益（円）", "financial.average_salary": "平均年収（円）", "financial.average_age": "平均年齢",
  "analysis.features": "企業の特徴", "analysis.strengths": "強み", "analysis.risks": "懸念点・リスク", "analysis.outlook": "今後の展望", "news.latest": "最近のニュース",
};
const KIND = {
  full: ["総合調査", "企業特定・公式サイト・事業・業界・財務・採用・待遇・関連企業・ニュースを10ステップで調査", Object.keys(FACT_KEYS)],
  recruitment: ["採用情報", "指定年度の募集状況・職種・初任給・締切・選考フロー", Object.keys(FACT_KEYS).filter((k) => k.startsWith("recruitment.") || k === "company.recruit_url")],
  financial: ["財務情報", "売上・利益・平均年収など（年度と出典つき）", Object.keys(FACT_KEYS).filter((k) => k.startsWith("financial.") || k === "company.employees" || k === "company.capital")],
  news: ["最新ニュース", "直近のニュースと採用状況の更新", ["news.latest", "recruitment.status", "analysis.outlook"]],
  fill: ["空欄の補完", "まだ登録されていない項目だけを調べ、出典のある値を空欄に入れる", []],
};
async function askJson(prompt, { web = true, tier = "default" } = {}) {
  const sample = await getSample();
  if (!sample) throw new Error("この画面では Claude に質問できません（claude.ai で開いてください）");
  try { return await sample.json(prompt, { webSearch: web && Boolean(SAMPLE_LIMITS?.webSearch), modelTier: tier }); }
  catch (e) { throw new Error(e?.code === "rate_limited" ? "Claude の利用上限に達しました。少し時間をおいて再実行してください。" : e?.code === "not_granted" ? "Claude への質問が許可されていません" : e?.message || String(e)); }
}
function finalizeFacts(facts) {
  const warnings = []; let down = 0;
  const out = (Array.isArray(facts) ? facts : []).filter((f) => f && FACT_KEYS[f.key] && f.value).map((f) => {
    const urls = [...new Set((f.source_urls || []).filter(safeUrl))];
    const it = { key: f.key, label: FACT_KEYS[f.key], value: String(f.value), normalized: f.normalized ?? null, fiscal_year: f.fiscal_year || null, nature: f.nature === "fact" ? "fact" : "analysis", source_urls: urls, source_type: SRC_TYPE[f.source_type] ? f.source_type : "ai", source_updated_at: f.source_updated_at || null, verified: false, applied: false };
    if (it.nature === "fact" && !urls.length) { down++; it.nature = "analysis"; it.source_type = "ai"; }
    return it;
  });
  if (down) warnings.push(`出典URLのない ${down} 件を「AI分析（未確認）」として扱いました`);
  return { items: out, warnings };
}
// 空欄の項目（AI調査で埋められるもの）を列挙する。既に値がある項目は含めない。
const EMPTY = (v) => v == null || v === "" || v === "unknown" || (Array.isArray(v) && !v.length);
const C_FIELD = { website: "website", recruit_url: "recruitUrl", corporate_number: "cn", address: "address", founded: "founded", representative: "rep", business_summary: "summary", employees: "employees", capital: "capital", industry: "industries", listing_status: "listing", business_type: "biz", capital_type: "capType" };
const R_FIELD = { status: "status", starting_salary: "salary", annual_holidays: "holidays", job_types: "jobs", work_locations: "locations", deadline: "deadline", benefits: "benefits", entry_url: "entryUrl", selection_flow: "flow" };
function isBlank(c, key) {
  const [g, f] = key.split(".");
  if (g === "company") { const m = C_FIELD[f]; if (!m) return false; return m === "listing" ? EMPTY(c.listing) || c.listing === "listed_other" : EMPTY(c[m]); }
  if (g === "recruitment") { const m = R_FIELD[f]; return Boolean(m) && EMPTY((c.recruitment?.[GY()] || {})[m]); }
  if (g === "financial") { const fin = latestFin(c); const k = { revenue: "revenue", operating_income: "op", net_income: "net", average_salary: "avgSalary", average_age: "avgAge" }[f]; return Boolean(k) && (!fin || fin[k] == null); }
  return false;
}
const missingKeys = (c) => Object.keys(FACT_KEYS).filter((k) => isBlank(c, k));
async function runResearch(c, kind, keysOverride) {
  const [label, steps, defKeys] = KIND[kind]; const keys = keysOverride || defKeys;
  const gy = GY();
  const prompt = `あなたは日本企業の新卒就職活動向けリサーチャーです。Web検索で一次情報を優先して調べ、JSONで返してください。
調査対象: ${c.name}${c.cn ? `（法人番号 ${c.cn}）` : ""}${c.website ? ` 公式サイト登録値: ${c.website}` : ""}${c.address ? ` 所在地登録値: ${c.address}` : ""}
同名の別企業と混同しないよう所在地・法人番号で同一性を確認すること。
調査内容: ${label} — ${steps}。採用情報は ${gy}年卒（${String(gy).slice(2)}卒）向けのみ。
使ってよい key: ${keys.join(", ")}
列挙値: company.listing_status=prime|standard|growth|listed_other|unlisted, company.business_type=btob|btoc|both, company.capital_type=domestic|foreign, recruitment.status=open|planned|unknown|closed|none_confirmed, company.industry の normalized は次の業界ID: ${IND.map((i) => i.id + "=" + i.name).join(", ")}
normalized は機械可読値（数値は単位なしの数字、リストは「、」区切り、日付は YYYY-MM-DD）。
${FACT_RULES}
返す JSON: {"summary": "要約3〜5文（確認できなかった点にも触れる）", "facts": [{"key","value","normalized","fiscal_year","nature":"fact|analysis","source_urls":[],"source_type","source_updated_at"}], "relations": [{"name","type":"competitor|parent|subsidiary|customer|supplier|partner","note","source_url"}], "warnings": []}`;
  const r = await askJson(prompt);
  const { items, warnings } = finalizeFacts(r?.facts);
  const res = { id: uid(), kind, at: nowIso(), summary: String(r?.summary || ""), items, warnings: [...(Array.isArray(r?.warnings) ? r.warnings.map(String) : []), ...warnings] };
  const cur = company(c.id) || c;
  const relations = [...(cur.relations || [])];
  for (const x of Array.isArray(r?.relations) ? r.relations : []) {
    if (x?.name && REL[x.type] && !relations.some((y) => y.name === x.name && y.type === x.type)) relations.push({ id: uid(), name: String(x.name), type: x.type, note: x.note ? String(x.note) : "", url: safeUrl(x.source_url), verified: false });
  }
  const sources = [...(cur.sources || [])];
  for (const it of items) for (const u of it.source_urls) if (!sources.some((s) => s.url === u)) sources.push({ url: u, type: it.source_type, at: nowIso(), note: "AI調査で参照" });
  await save("companies", { ...cur, research: [res, ...(cur.research || [])].slice(0, 8), relations, sources, lastResearchedAt: nowIso() });
  return res;
}
const listVal = (v) => (Array.isArray(v) ? v.map(String) : split(v));
function applicable(it) { return it.nature === "fact" && it.source_urls.length > 0 && !it.key.startsWith("analysis.") && it.key !== "news.latest"; }
function applyItem(c, it) {
  const v = it.normalized ?? it.value; const [grp, f] = it.key.split(".");
  const o = structuredClone(c);
  if (grp === "company") {
    const map = { website: "website", recruit_url: "recruitUrl", corporate_number: "cn", address: "address", founded: "founded", representative: "rep", business_summary: "summary", listing_status: "listing", business_type: "biz", capital_type: "capType" };
    if (f === "employees") { o.employees = toInt(v); o.size = sizeOf(o.employees); }
    else if (f === "capital") o.capital = toInt(v);
    else if (f === "industry") { if (!IMAP[v]) return null; o.industries = [v, ...(o.industries || []).filter((x) => x !== v)].slice(0, 3); }
    else if (map[f]) { if (["listing", "biz", "capType"].includes(map[f]) && !({ listing: LISTING, biz: BIZ, capType: CAPTYPE }[map[f]])[v]) return null; o[map[f]] = String(v); if (f === "address") o.pref = prefOf(v) || o.pref; }
    else return null;
  } else if (grp === "recruitment") {
    const gy = GY(); o.recruitment ||= {}; const r = { ...(o.recruitment[gy] || {}) };
    if (f === "status") { if (!REC[v]) return null; r.status = v; }
    else if (f === "starting_salary") r.salary = toInt(v);
    else if (f === "annual_holidays") r.holidays = toInt(v);
    else if (["job_types", "work_locations", "selection_flow"].includes(f)) r[{ job_types: "jobs", work_locations: "locations", selection_flow: "flow" }[f]] = listVal(v);
    else if (f === "deadline") r.deadline = /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null;
    else if (f === "benefits") r.benefits = String(v);
    else if (f === "entry_url") r.entryUrl = safeUrl(v);
    else return null;
    r.source = it.source_urls[0]; r.checkedAt = nowIso(); o.recruitment[gy] = r;
  } else if (grp === "financial") {
    if (!it.fiscal_year) return null;
    const fin = [...(o.financials || [])]; let row = fin.find((x) => x.fy === it.fiscal_year);
    if (!row) { row = { id: uid(), fy: it.fiscal_year }; fin.push(row); }
    const k = { revenue: "revenue", operating_income: "op", net_income: "net", average_salary: "avgSalary", average_age: "avgAge" }[f];
    if (!k) return null;
    row[k] = k === "avgAge" ? Number(v) || null : toInt(v); row.source = it.source_urls[0];
    o.financials = fin;
  } else return null;
  return o;
}

/* ───────── search ───────── */
const recOf = (c, gy = GY()) => c.recruitment?.[gy] || null;
const latestFin = (c) => [...(c.financials || [])].sort((a, b) => String(b.fy).localeCompare(String(a.fy)))[0] || null;
function search(p) {
  const q = (p.q || "").trim().toLowerCase(); const gy = GY(); const today = ymd();
  const inds = p.industry ? expandInd([p.industry]) : null;
  let out = [];
  for (const c of companies()) {
    const r = recOf(c, gy); const fin = latestFin(c);
    const hay = [c.name, c.kana, c.summary, c.industryLabel, ...(c.tags || []), ...(c.features || [])].join(" ").toLowerCase();
    if (q && !hay.includes(q)) continue;
    if (inds && !(c.industries || []).some((i) => inds.has(i))) continue;
    if (p.sizes?.length && !p.sizes.includes(c.size || sizeOf(c.employees))) continue;
    if (p.pref && c.pref !== p.pref) continue;
    if (p.loc && ![...(c.locations || []), ...(r?.locations || [])].join(" ").includes(p.loc)) continue;
    if (p.job && !(r?.jobs || []).join(" ").includes(p.job)) continue;
    if (p.minSalary && !((r?.salary || 0) >= p.minSalary)) continue;
    if (p.minAvg && !((fin?.avgSalary || 0) >= p.minAvg)) continue;
    if (p.minHol && !((r?.holidays || 0) >= p.minHol)) continue;
    if (p.listing === "listed" && !["prime", "standard", "growth", "listed_other"].includes(c.listing)) continue;
    if (p.listing === "unlisted" && c.listing !== "unlisted") continue;
    if (p.capType && c.capType !== p.capType) continue;
    if (p.biz && c.biz !== p.biz && c.biz !== "both") continue;
    if (p.rec?.length && !p.rec.includes(r?.status || "unknown")) continue;
    if (p.noSample && c.isSample) continue;
    if (p.unviewed && c.views) continue;
    if (p.fav && !c.favorite) continue;
    let score = 0;
    if (q) { const n = String(c.name).toLowerCase(); score = n === q ? 100 : n.startsWith(q) ? 60 : n.includes(q) ? 40 : 10; }
    out.push({ c, score, shuffle: hash32(c.id + today) });
  }
  const s = p.sort || "balanced";
  const by = {
    balanced: (a, b) => a.shuffle - b.shuffle,
    relevance: (a, b) => b.score - a.score || a.shuffle - b.shuffle,
    name: (a, b) => String(a.c.kana || a.c.name).localeCompare(String(b.c.kana || b.c.name), "ja"),
    employees: (a, b) => (b.c.employees || -1) - (a.c.employees || -1),
    salary: (a, b) => (recOf(b.c)?.salary || -1) - (recOf(a.c)?.salary || -1),
    updated: (a, b) => String(b.c.updatedAt).localeCompare(String(a.c.updatedAt)),
  }[s];
  out.sort(by);
  if (s === "balanced") out = roundRobin(out);
  return out.map((h) => ({ ...h, reasons: reasons(h.c, p, s) }));
}
// 業界（大分類）ごとに日替わりシャッフルした列を、1社ずつ順番に取り出して並べる（企業数の多い業界が上位を占めないように）
function roundRobin(hits) {
  const g = new Map(); for (const h of hits) { const k = topOf((h.c.industries || [])[0] || "none"); (g.get(k) || g.set(k, []).get(k)).push(h); }
  const lanes = [...g.values()].sort((a, b) => a[0].shuffle - b[0].shuffle); const out = [];
  for (let i = 0; out.length < hits.length; i++) for (const l of lanes) if (l[i]) out.push(l[i]);
  return out;
}
function reasons(c, p, sort) {
  const r = [], rec = recOf(c);
  if (p.q) r.push(`「${p.q}」に一致`);
  if (p.industry) r.push(`業界「${indName(p.industry)}」に該当`);
  if (p.pref) r.push(`本社が${p.pref}`);
  if (p.minSalary && rec?.salary) r.push(`初任給 ${yen(rec.salary)}（条件 ${yen(p.minSalary)}以上）`);
  if (p.rec?.length) r.push(`採用状況: ${recLabel(rec?.status || "unknown", GY())}`);
  if (c.favorite) r.push("お気に入り登録済み");
  if (!c.views) r.push("まだ詳細を見ていない企業");
  if (sort === "balanced") r.push("並び順: 業界を順番に回す日替わりシャッフル（知名度・規模・業界の企業数で順位付けしない）");
  return r.slice(0, 4);
}

/* ───────── stats ───────── */
function stats(excludeSample = false) {
  const cs = companies().filter((c) => !excludeSample || !c.isSample);
  const sm = statusMap();
  const withApp = cs.filter((c) => c.app?.status);
  const cat = (c) => sm[c.app.status]?.cat || "pre";
  const entered = withApp.filter((c) => cat(c) !== "pre" && !(c.app.status === "declined" && !c.app.entry));
  const tops = (c) => [...new Set((c.industries || []).map(topOf))];
  const views = {}, apps = {}, bySize = { large: 0, mid: 0, small: 0, unknown: 0 }, pass = {};
  for (const c of cs) for (const t of tops(c)) views[t] = (views[t] || 0) + (c.views || 0);
  for (const c of entered) { for (const t of tops(c)) apps[t] = (apps[t] || 0) + 1; bySize[c.size || sizeOf(c.employees)]++; }
  for (const c of cs) for (const e of c.app?.events || []) if (e.result === "passed" || e.result === "failed") { pass[e.type] ||= { passed: 0, failed: 0 }; pass[e.type][e.result]++; }
  const byStatus = statuses().map((s) => ({ ...s, n: withApp.filter((c) => c.app.status === s.key).length }));
  const tracked = cs.filter((c) => c.favorite || c.app?.status);
  const viewedTops = new Set(Object.keys(views).filter((k) => views[k] > 0));
  return { total: cs.length, entered: entered.length, active: withApp.filter((c) => cat(c) === "active").length, offer: withApp.filter((c) => cat(c) === "offer").length, views, apps, bySize, pass, byStatus, tracked: tracked.length, researched: tracked.filter((c) => c.lastResearchedAt).length, unexplored: TOPS.filter((t) => !viewedTops.has(t.id)) };
}
function upcoming(days = 14) {
  const today = ymd(), until = addDays(today, days), gy = GY();
  const evs = [...S.events.values()].filter((e) => e.start.slice(0, 10) >= today && e.start.slice(0, 10) <= until).sort((a, b) => a.start.localeCompare(b.start));
  const deadlines = [
    ...companies().filter((c) => (c.favorite || c.app?.status) && recOf(c, gy)?.deadline >= today && recOf(c, gy).deadline <= until).map((c) => ({ date: recOf(c, gy).deadline, cid: c.id, title: "応募締切（採用情報）" })),
    ...evs.filter((e) => e.type === "es_deadline").map((e) => ({ date: e.start, cid: e.companyId, title: e.title })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const dueTasks = [...S.tasks.values()].filter((t) => !t.done && t.due && t.due <= today).sort((a, b) => a.due.localeCompare(b.due));
  return { interviews: evs.filter((e) => ["interview", "briefing", "webtest"].includes(e.type)), deadlines, dueTasks };
}
function ruleSuggestions(st) {
  const out = [], u = upcoming(7);
  if (!st.total) out.push("まず「企業探索」で気になる企業を登録するか、「設定」で EDINET コードリストを取り込むと探索の幅が広がります。");
  if (u.dueTasks.length) out.push(`期限が今日まで（または超過）のタスクが ${u.dueTasks.length} 件あります。`);
  if (u.deadlines.length) out.push(`7日以内に応募締切・ES提出期限が ${u.deadlines.length} 件あります。`);
  if (st.unexplored.length >= 5 && st.total) out.push(`まだ閲覧していない業界が ${st.unexplored.length} 分野あります（例: ${st.unexplored.slice(0, 3).map((x) => x.name).join("・")}）。ランダム探索で視野を広げる選択肢もあります。`);
  const top = Object.entries(st.apps).sort((a, b) => b[1] - a[1])[0];
  if (st.entered >= 5 && top && top[1] / st.entered >= 0.6) out.push(`応募の約${Math.round((top[1] / st.entered) * 100)}%が「${indName(top[0])}」に集中しています。意図的でなければ関連業界も検討材料になります。`);
  if (st.tracked && st.researched / st.tracked < 0.5) out.push(`応募・お気に入り企業 ${st.tracked} 社のうち、AI調査済みは ${st.researched} 社です。`);
  return out;
}

/* ───────── render infra ───────── */
const ui = { tab: {}, explore: { mode: "search", f: { sort: "balanced" }, page: 0 }, db: { q: "", page: 0, sel: new Set() }, cal: { mode: "month", cursor: ymd().slice(0, 7) + "-01" }, apps: { mode: "kanban" }, chat: [], ai: {}, busy: {} };
let renderPending = false, deferred = false;
function scheduleRender() { if (renderPending) return; renderPending = true; requestAnimationFrame(() => { renderPending = false; render(); }); }
function render() {
  const route = (location.hash || "#dashboard").slice(1) || "dashboard";
  const a = document.activeElement;
  if (route === render.lastRoute && a && $("#view").contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== "checkbox" && a.type !== "file") { deferred = true; return; }
  deferred = false;
  const base = route.startsWith("company-") ? "companies" : route.startsWith("industry-") ? "industries" : route;
  const favs = S.ready ? favInds() : [];
  $("#snav").innerHTML = NAV.map(([k, l]) => `<a class="nav${base === k ? " on" : ""}" href="#${k}">${icon(k)}${l}</a>`).join("")
    + (favs.length ? `<div class="navh">★ お気に入り業界</div>` + favs.map((id) => `<a class="nav sub${route === "industry-" + id ? " on" : ""}" href="#industry-${esc(id)}">${esc(indName(id))}</a>`).join("") : "");
  $("#mnav").innerHTML = [...NAV.slice(0, 3), ...favs.map((id) => ["industry-" + id, "★" + indName(id)]), ...NAV.slice(3), ["settings", "設定"]].map(([k, l]) => `<a class="${base === k || route === k ? "on" : ""}" href="#${esc(k)}">${esc(l)}</a>`).join("");
  $$('[data-nav="settings"]').forEach((e) => e.classList.toggle("on", base === "settings"));
  $("#gy-label").textContent = `${GY()}年卒 就職活動`;
  if (!S.ready) { $("#view").innerHTML = `<div class="loading">データを読み込んでいます…</div>`; return; }
  const V = { dashboard: vDashboard, explore: vExplore, industries: vIndustries, companies: vCompanies, compare: vCompare, applications: vApps, calendar: vCalendar, assistant: vAssistant, settings: vSettings };
  let html, title;
  try {
    if (route.startsWith("company-")) [title, html] = vCompany(route.slice(8));
    else if (route.startsWith("industry-")) [title, html] = vIndustry(route.slice(9));
    else [title, html] = (V[route] || vDashboard)();
  } catch (e) { console.error(e); title = "エラー"; html = `<div class="page"><div class="notice warn">画面の表示中にエラーが発生しました: ${esc(e.message)}</div></div>`; }
  $("#top-title").textContent = title;
  const y = scrollY;
  $("#view").innerHTML = html;
  if (render.lastRoute === route) scrollTo(0, y); else scrollTo(0, 0);
  render.lastRoute = route;
  afterRender();
}
document.addEventListener("focusout", () => setTimeout(() => { if (deferred) render(); }, 0));
addEventListener("hashchange", () => { ui.db.sel.clear(); render(); });
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3200); }
let modalOnSubmit = null;
function modal(title, body, onSubmit, { ok = "保存", danger = false, wide = false } = {}) {
  $("#dlg-title").textContent = title;
  $("#dlg-body").innerHTML = `<form id="mform"><div class="bd">${body}</div><div class="ft"><button type="button" class="btn" data-act="close-modal">キャンセル</button>${onSubmit ? `<button class="btn ${danger ? "danger" : "pri"}" type="submit">${esc(ok)}</button>` : ""}</div></form>`;
  $(".dlg").style.width = wide ? "min(960px,100%)" : "";
  modalOnSubmit = onSubmit; $("#ov").hidden = false;
  setTimeout(() => { if (!$("#dlg-body").contains(document.activeElement)) $("#dlg-body input:not([type=hidden]),#dlg-body textarea,#dlg-body select")?.focus(); }, 30);
}
const closeModal = () => { $("#ov").hidden = true; modalOnSubmit = null; };
const confirmBox = (text, ok = "削除する") => new Promise((res) => { modal("確認", `<p>${esc(text)}</p>`, () => { res(true); return true; }, { ok, danger: true }); const prev = closeModal; $("#ov").addEventListener("click", function h(e) { if (e.target.closest('[data-act="close-modal"]') || e.target === $("#ov")) { res(false); $("#ov").removeEventListener("click", h); } }); void prev; });
// claude.ai の表示枠ではフォーム送信（submit）が届かないことがあるため、
// 保存ボタンのクリックと Enter キーを直接処理する。
let submitting = false;
async function handleForm(form) {
  if (!form || submitting) return;
  if (!form.checkValidity()) { form.reportValidity(); return; }
  if (form.id === "mform") {
    if (!modalOnSubmit) return;
    submitting = true; const fd = Object.fromEntries(new FormData(form)); const btn = form.querySelector("[type=submit]"); if (btn) btn.disabled = true;
    try { const r = await modalOnSubmit(fd, form); if (r !== false) closeModal(); } catch (er) { toast(er.message || String(er)); } finally { submitting = false; if (btn) btn.disabled = false; }
    return;
  }
  const f = form.dataset.form; if (!f || !FORMS[f]) return;
  submitting = true;
  try { await FORMS[f](Object.fromEntries(new FormData(form)), form); } catch (er) { toast(er.message || String(er)); } finally { submitting = false; }
}
document.addEventListener("submit", (e) => { e.preventDefault(); handleForm(e.target); });
document.addEventListener("click", (e) => { const b = e.target.closest('button[type="submit"]:not([data-act]),button:not([type]):not([data-act])'); if (!b || !b.form) return; e.preventDefault(); handleForm(b.form); }, true);
document.addEventListener("keydown", (e) => { const t = e.target; if (e.key !== "Enter" || e.isComposing || e.keyCode === 229 || !t.form || t.tagName !== "INPUT" || /checkbox|radio|file|button|submit/.test(t.type)) return; e.preventDefault(); handleForm(t.form); }, true);
$("#ov").addEventListener("click", (e) => { if (e.target === $("#ov")) closeModal(); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#ov").hidden) closeModal(); });

/* ───────── shared fragments ───────── */
const badge = (t, cls = "") => `<span class="bd- ${cls}">${esc(t)}</span>`;
const recBadge = (c, gy = GY()) => { const s = recOf(c, gy)?.status || "unknown"; return badge(recLabel(s, gy), REC[s]?.[1]); };
const av = (c) => `<div class="av" aria-hidden="true">${esc(String(c.name).replace(/^【サンプル】|株式会社|有限会社|合同会社/g, "").trim().charAt(0) || "?")}</div>`;
const sampleTag = (c) => (c.isSample ? badge("サンプル（架空）", "b-pk") : "");
const field = (label, name, val = "", type = "text", extra = "") => `<label class="f"><span>${label}</span><input type="${type}" name="${name}" id="f-${name}" value="${esc(val ?? "")}" ${extra}></label>`;
const sel = (label, name, opts, val = "", extra = "") => `<label class="f"><span>${label}</span><select name="${name}" id="f-${name}" ${extra}>${Object.entries(opts).map(([k, v]) => `<option value="${esc(k)}"${String(k) === String(val ?? "") ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
const area = (label, name, val = "", rows = 3) => `<label class="f"><span>${label}</span><textarea name="${name}" id="f-${name}" rows="${rows}">${esc(val ?? "")}</textarea></label>`;
const indOptions = (top = true) => ({ "": "すべての業界", ...Object.fromEntries(IND.filter((i) => !top || true).map((i) => [i.id, (i.parent ? "　└ " : "") + i.name])) });
const page = (title, desc, actions, body) => [title, `<div class="page"><div class="phead"><div><h1>${esc(title)}</h1>${desc ? `<p>${desc}</p>` : ""}</div><div class="row">${actions || ""}</div></div>${body}</div>`];
function companyCard(c, rs) {
  const rec = recOf(c);
  return `<div class="ccard"><div class="row" style="flex-wrap:nowrap;align-items:flex-start">${av(c)}<div style="flex:1"><a class="nm" href="#company-${esc(c.id)}">${esc(c.name)}</a><div class="xs muted">${esc((c.industries || []).map(indName).join("・") || c.industryLabel || "業界未分類")}${c.pref ? " ・ " + esc(c.pref) : ""}${c.employees ? ` ・ ${num(c.employees, "名")}` : ""}</div></div>
  <button class="btn ghost sm" data-act="fav" data-id="${esc(c.id)}" aria-label="お気に入り" aria-pressed="${c.favorite ? "true" : "false"}">${c.favorite ? "★" : "☆"}</button></div>
  <div class="row">${recBadge(c)}${badge(SIZE_S[c.size || sizeOf(c.employees)])}${c.listing && c.listing !== "unknown" ? badge(LISTING[c.listing]) : ""}${c.biz && c.biz !== "unknown" ? badge(BIZ[c.biz]) : ""}${sampleTag(c)}</div>
  ${c.summary ? `<div class="small">${esc(String(c.summary).slice(0, 90))}${String(c.summary).length > 90 ? "…" : ""}</div>` : ""}
  ${rec?.salary ? `<div class="xs muted">初任給 ${yen(rec.salary)}${rec.holidays ? ` ・ 年間休日 ${rec.holidays}日` : ""}</div>` : ""}
  ${rs?.length ? `<ul class="reasons">${rs.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}</div>`;
}
const results = (hits, key, per = 30) => {
  const p = ui[key]?.page || 0; const slice = hits.slice(p * per, p * per + per);
  if (!hits.length) return `<div class="card"><div class="empty">条件に合う企業は見つかりませんでした。条件を緩めるか、「設定」から企業データを取り込んでください。</div></div>`;
  return `<div class="row between small muted" style="margin-bottom:10px"><span>${hits.length.toLocaleString()}社</span><span>${p * per + 1}〜${Math.min(hits.length, p * per + per)}件目</span></div>
  <div class="grid g3">${slice.map((h) => companyCard(h.c, h.reasons)).join("")}</div>
  <div class="row" style="justify-content:center;margin-top:16px">${p > 0 ? `<button class="btn" data-act="page" data-key="${key}" data-d="-1">前へ</button>` : ""}${(p + 1) * per < hits.length ? `<button class="btn" data-act="page" data-key="${key}" data-d="1">次へ</button>` : ""}</div>`;
};

/* ───────── views: dashboard ───────── */
function vDashboard() {
  const st = stats(), u = upcoming();
  const recent = companies().filter((c) => c.lastViewed).sort((a, b) => b.lastViewed.localeCompare(a.lastViewed)).slice(0, 6);
  const weekAgo = new Date(Date.now() - 14 * 864e5).toISOString();
  const newRec = companies().filter((c) => ["open", "planned"].includes(recOf(c)?.status) && (recOf(c).checkedAt || c.updatedAt) >= weekAgo).slice(0, 6);
  const aiFound = companies().filter((c) => c.origin === "ai_discovery").sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const today = new Date();
  const onboarding = !st.total ? `<div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>はじめに</h2><p>まだ企業が登録されていません。架空の統計や企業を本物のように表示しないため、最初は空の状態から始まります。</p></div></div><div class="bd grid g3">
    <a class="btn pri" href="#explore">企業を探して登録する</a><a class="btn" href="#settings">公開データを一括取込（EDINET）</a><button class="btn" data-act="seed">サンプル（架空）で試す</button></div></div>` : "";
  const ev = (e) => `<li class="row between"><div><b class="small">${esc(e.title)}</b><div class="xs muted">${CALTYPE[e.type]?.[0] || ""} ・ ${dateJa(e.start)} ${timeOf(e.start)}</div></div>${badge(relDays(e.start), "b-bl")}</li>`;
  return page("ダッシュボード", `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日(${WD[today.getDay()]}) ・ ${GY()}年卒の就職活動`, "", `${onboarding}${favInds().length ? `<div class="card" style="margin-bottom:16px"><div class="bd row"><b class="small">★ お気に入り業界</b>${favInds().map((id) => `<a class="btn sm" href="#industry-${esc(id)}">${esc(indName(id))}</a>`).join("")}</div></div>` : ""}
  <div class="grid g4" style="margin-bottom:16px">
    <div class="kpi em"><div class="l">管理中の企業</div><div class="v num">${st.total}</div></div>
    <div class="kpi"><div class="l">エントリー済み</div><div class="v num">${st.entered}</div></div>
    <div class="kpi"><div class="l">選考中</div><div class="v num">${st.active}</div></div>
    <div class="kpi pk"><div class="l">内定</div><div class="v num">${st.offer}</div></div>
  </div>
  <div class="grid g3" style="margin-bottom:16px">
    <div class="card"><div class="hd"><div><h2>直近の面接・説明会</h2><p>14日以内</p></div><a class="small" href="#calendar">カレンダー</a></div><div class="bd">${u.interviews.length ? `<ul class="list">${u.interviews.slice(0, 6).map(ev).join("")}</ul>` : `<div class="empty">予定はありません</div>`}</div></div>
    <div class="card"><div class="hd"><div><h2>ES提出・応募締切</h2><p>応募中・お気に入り企業とカレンダーの期限</p></div></div><div class="bd">${u.deadlines.length ? `<ul class="list">${u.deadlines.slice(0, 6).map((d) => `<li class="row between"><div><b class="small">${esc(company(d.cid)?.name || d.title)}</b><div class="xs muted">${esc(d.title)} ・ ${dateJa(d.date)}</div></div>${badge(relDays(d.date), daysUntil(d.date) <= 3 ? "b-red" : "b-am")}</li>`).join("")}</ul>` : `<div class="empty">期限は登録されていません</div>`}</div></div>
    <div class="card"><div class="hd"><div><h2>今日のタスク</h2><p>期限が今日まで（超過含む）</p></div><a class="small" href="#calendar">すべて</a></div><div class="bd">${u.dueTasks.length ? `<ul class="list">${u.dueTasks.slice(0, 7).map(taskRow).join("")}</ul>` : `<div class="empty">今日が期限のタスクはありません</div>`}</div></div>
  </div>
  <div class="grid g3" style="margin-bottom:16px">
    <div class="card"><div class="hd"><h2>最近閲覧した企業</h2></div><div class="bd">${recent.length ? `<ul class="list">${recent.map((c) => `<li class="row between"><a href="#company-${esc(c.id)}">${esc(c.name)}</a>${recBadge(c)}</li>`).join("")}</ul>` : `<div class="empty">まだ企業を閲覧していません</div>`}</div></div>
    <div class="card"><div class="hd"><div><h2>AIが見つけた企業</h2><p>情報は未確認です</p></div><a class="small" href="#explore">AI探索</a></div><div class="bd">${aiFound.length ? `<ul class="list">${aiFound.map((c) => `<li><a href="#company-${esc(c.id)}">${esc(c.name)}</a></li>`).join("")}</ul>` : `<div class="empty">企業探索の「AIで探す」で見つけた企業がここに表示されます</div>`}</div></div>
    <div class="card"><div class="hd"><div><h2>新着採用情報</h2><p>14日以内に更新された募集中・予定</p></div></div><div class="bd">${newRec.length ? `<ul class="list">${newRec.map((c) => `<li class="row between"><a href="#company-${esc(c.id)}">${esc(c.name)}</a>${recBadge(c)}</li>`).join("")}</ul>` : `<div class="empty">更新はありません</div>`}</div></div>
  </div>
  ${suggestBox(st)}`);
}
function suggestBox(st) {
  const rules = ruleSuggestions(st);
  return `<div class="card"><div class="hd"><div><h2>行動提案</h2><p>判断材料として提示します。従う必要はありません。</p></div><button class="btn sm" data-act="ai-suggest" ${ui.busy.suggest ? "disabled" : ""}>${ui.busy.suggest ? "分析中…" : "Claudeに分析してもらう"}</button></div><div class="bd">
  ${rules.length ? `<div class="xs muted">データにもとづく提案（ルール）</div><ul>${rules.map((r) => `<li class="small">${esc(r)}</li>`).join("")}</ul>` : `<div class="muted small">現在の提案はありません。</div>`}
  ${ui.ai.suggest ? `<div class="xs" style="color:var(--violet)">Claudeによる提案（AI分析）</div><ul>${ui.ai.suggest.map((r) => `<li class="small">${esc(r)}</li>`).join("")}</ul>` : ""}</div></div>`;
}
function taskRow(t) {
  const c = t.companyId && company(t.companyId); const p = PRIORITY[t.priority] || PRIORITY.medium;
  return `<li class="row" style="flex-wrap:nowrap;align-items:flex-start"><input type="checkbox" class="ck" style="width:20px;height:20px;margin-top:3px;accent-color:var(--em)" data-act="task-done" data-id="${esc(t.id)}" ${t.done ? "checked" : ""} aria-label="完了"><div style="flex:1"><button class="btn ghost sm" style="padding:0;min-height:0;font-weight:600;${t.done ? "text-decoration:line-through;opacity:.6" : ""}" data-act="task-edit" data-id="${esc(t.id)}">${esc(t.title)}</button><div class="xs muted">${t.due ? `${dateJa(t.due)}（${relDays(t.due)}）` : "期限なし"}${c ? " ・ " + esc(c.name) : ""}${t.category ? " ・ " + esc(t.category) : ""}</div></div>${badge(p[0], p[1])}</li>`;
}

/* ───────── views: explore ───────── */
function vExplore() {
  const m = ui.explore.mode;
  const tabs = [["search", "条件検索"], ["industry", "業界から"], ["random", "ランダム"], ["ai", "AIで探す"], ["related", "関連企業"]];
  let body = "";
  if (m === "search") body = exploreSearch();
  if (m === "industry") body = exploreIndustry();
  if (m === "random") body = exploreRandom();
  if (m === "ai") body = exploreAi();
  if (m === "related") body = exploreRelated();
  return page("企業探索", "知名度や広告量に偏らず企業に出会うための探索画面です。並び順の既定は日替わりシャッフルで、表示理由を各企業に示します。", "", `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${m === k}" class="${m === k ? "on" : ""}" data-act="ex-mode" data-m="${k}">${l}</button>`).join("")}</div>${body}`);
}
function exploreSearch() {
  const f = ui.explore.f;
  const ck = (name, val, label, arr) => `<label class="ck"><input type="checkbox" name="${name}" value="${val}" ${(f[arr] || []).includes(val) ? "checked" : ""}>${label}</label>`;
  return `<form class="card" data-form="explore" style="margin-bottom:16px"><div class="bd stack">
   <div class="row" style="flex-wrap:nowrap"><input type="search" name="q" id="ex-q" value="${esc(f.q || "")}" placeholder="企業名・事業内容・キーワード（例: センサー、物流）" aria-label="キーワード"><button class="btn pri" type="submit">検索</button></div>
   <details ${ui.explore.open ? "open" : ""} id="ex-more"><summary class="small" style="cursor:pointer">詳しい条件</summary><div class="fgrid" style="margin-top:12px">
     ${sel("業界", "industry", indOptions(), f.industry)}
     ${sel("本社所在地", "pref", { "": "指定なし", ...Object.fromEntries(PREFS.map((p) => [p, p])) }, f.pref)}
     ${field("勤務地（含む）", "loc", f.loc, "text", 'placeholder="例: 大阪"')}
     ${field("職種（含む）", "job", f.job, "text", 'placeholder="例: 研究開発"')}
     ${field("初任給（月額・円以上）", "minSalary", f.minSalary, "number", 'inputmode="numeric"')}
     ${field("平均年収（円以上）", "minAvg", f.minAvg, "number", 'inputmode="numeric"')}
     ${field("年間休日（日以上）", "minHol", f.minHol, "number", 'inputmode="numeric"')}
     ${sel("上場", "listing", { "": "指定なし", listed: "上場", unlisted: "非上場" }, f.listing)}
     ${sel("国内・外資", "capType", { "": "指定なし", domestic: "国内企業", foreign: "外資系" }, f.capType)}
     ${sel("BtoB・BtoC", "biz", { "": "指定なし", btob: "BtoB", btoc: "BtoC" }, f.biz)}
     ${sel("並び順", "sort", { balanced: "日替わりシャッフル（偏りなし）", relevance: "関連度", name: "名前順", employees: "従業員数", salary: "初任給", updated: "更新日" }, f.sort)}
     <div class="full"><div class="xs muted">企業規模</div><div class="row">${["large", "mid", "small", "unknown"].map((k) => ck("sizes", k, SIZE[k], "sizes")).join("")}</div></div>
     <div class="full"><div class="xs muted">${GY()}年卒の採用状況</div><div class="row">${Object.keys(REC).map((k) => ck("rec", k, recLabel(k, GY()), "rec")).join("")}</div></div>
     <div class="full row"><label class="ck"><input type="checkbox" name="fav" ${f.fav ? "checked" : ""}>お気に入りのみ</label><label class="ck"><input type="checkbox" name="unviewed" ${f.unviewed ? "checked" : ""}>未閲覧のみ</label><label class="ck"><input type="checkbox" name="noSample" ${f.noSample ? "checked" : ""}>サンプルを除外</label></div>
   </div></details></div></form>
   ${results(search(f), "explore")}`;
}
function exploreIndustry() {
  const selId = ui.explore.ind || TOPS[0]?.id;
  const counts = {}; for (const c of companies()) for (const i of new Set((c.industries || []).flatMap((x) => [x, topOf(x)]))) counts[i] = (counts[i] || 0) + 1;
  const top = topOf(selId);
  return `<div class="grid" style="grid-template-columns:minmax(0,260px) minmax(0,1fr)"><div class="card" style="max-height:75vh;overflow:auto"><div class="bd" style="padding:8px">
   ${TOPS.map((t) => `<button class="btn ghost sm" style="width:100%;justify-content:space-between;${t.id === top ? "background:var(--em-soft)" : ""}" data-act="ex-ind" data-id="${t.id}">${esc(t.name)}<span class="muted">${counts[t.id] || 0}</span></button>${t.id === top ? childrenOf(t.id).map((c) => `<button class="btn ghost sm" style="width:100%;justify-content:space-between;padding-left:22px;${c.id === selId ? "font-weight:800" : "font-weight:400"}" data-act="ex-ind" data-id="${c.id}">${esc(c.name)}<span class="muted">${counts[c.id] || 0}</span></button>`).join("") : ""}`).join("")}
  </div></div><div><div class="row between" style="margin-bottom:10px"><h2>${esc(indName(selId))}</h2><a class="btn sm" href="#industry-${esc(selId)}">業界研究を見る</a></div>${results(search({ industry: selId, sort: "balanced" }), "explore")}</div></div>`;
}
function exploreRandom() {
  const o = ui.explore.rand ||= { unviewed: false, ind: "", noSample: true, seed: Date.now() };
  let pool = companies().filter((c) => (!o.unviewed || !c.views) && (!o.noSample || !c.isSample) && (!o.ind || (c.industries || []).some((i) => topOf(i) === o.ind)));
  pool = pool.map((c) => ({ c, k: hash32(c.id + o.seed) })).sort((a, b) => a.k - b.k).slice(0, 6);
  return `<div class="card" style="margin-bottom:16px"><div class="bd row">
   <label class="ck"><input type="checkbox" data-act="rand-opt" data-k="unviewed" ${o.unviewed ? "checked" : ""}>未閲覧のみ</label>
   <label class="ck"><input type="checkbox" data-act="rand-opt" data-k="noSample" ${o.noSample ? "checked" : ""}>サンプルを除外</label>
   <select data-act="rand-ind" aria-label="業界" style="width:auto"><option value="">すべての業界</option>${TOPS.map((t) => `<option value="${t.id}"${o.ind === t.id ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select>
   <button class="btn pri" data-act="rand-draw">もう一度引く</button></div></div>
   ${pool.length ? `<div class="grid g3">${pool.map((x) => companyCard(x.c, ["ランダムに選ばれた企業（規模・知名度は考慮しない）"])).join("")}</div>` : `<div class="card"><div class="empty">対象の企業がありません。「設定」から企業データを取り込むと、ランダム探索で思いがけない企業に出会えます。</div></div>`}`;
}
function exploreAi() {
  const r = ui.ai.discover;
  return `<form class="card" data-form="ai-discover" style="margin-bottom:16px"><div class="bd stack">
    <label class="f"><span>探したい企業の条件を文章で</span><textarea name="q" id="ai-q" rows="3" placeholder="例: 関西にある、医療機器の部品を作っているBtoBメーカーで、研究開発職を募集していそうな会社">${esc(ui.ai.discoverQ || "")}</textarea></label>
    <div class="row between"><label class="ck"><input type="checkbox" name="web" checked>Web検索で実在企業の候補も挙げる（出典付き）</label><button class="btn pri" type="submit" ${ui.busy.discover ? "disabled" : ""}>${ui.busy.discover ? "Claudeが探しています…" : "Claudeに探してもらう"}</button></div>
    <div class="xs muted">Claude は知名度の高い企業に偏らないよう指示されています。候補の採用状況は判断せず「採用情報未確認」で登録します。</div></div></form>
   ${r ? `<div class="notice em" style="margin-bottom:12px"><b>Claudeの解釈:</b> ${esc(r.interpretation || "")}${r.industry ? `（業界: ${esc(indName(r.industry))}）` : ""}</div>
   ${(r.companies || []).length ? `<div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>Web検索で見つかった候補（未確認）</h2><p>出典を確認してから登録してください</p></div></div><div class="bd"><ul class="list">${r.companies.map((d, i) => { const ex = findCompany(d.name, d.cn); return `<li class="row between" style="align-items:flex-start"><div style="flex:1">${ex ? `<a href="#company-${esc(ex.id)}"><b>${esc(d.name)}</b></a>` : `<button class="linkbtn" data-act="peek-cand" data-i="${i}"><b>${esc(d.name)}</b></button>`} <span class="xs muted">${esc(d.pref || "")} ${esc(indName(d.industry))}</span><div class="small">${esc(d.summary || "")}</div><div class="xs muted">理由（AI分析）: ${esc(d.reason || "")}</div><div class="xs">${(d.urls || []).map((u) => link(u)).join(" ・ ")}</div></div>${ex ? `<a class="btn sm" href="#company-${esc(ex.id)}">登録済み</a>` : `<button class="btn sm pri" data-act="ai-add" data-i="${i}">登録</button>`}</li>`; }).join("")}</ul></div></div>` : ""}
   <h2 style="margin-bottom:10px">登録済みデータからの該当企業</h2>${results(search(r.filters || {}), "explore")}` : ""}`;
}
function exploreRelated() {
  const id = ui.explore.relId; const c = id && company(id);
  const opts = companies().sort((a, b) => a.name.localeCompare(b.name, "ja"));
  let body = `<div class="card"><div class="empty">基準にする企業を選ぶと、関連企業（競合・取引先など）、同じ業界の企業、関連業界を表示します。</div></div>`;
  if (c) {
    const inds = c.industries || [];
    const same = companies().filter((x) => x.id !== c.id && (x.industries || []).some((i) => inds.includes(i))).slice(0, 9);
    const relInd = [...new Set(inds.flatMap((i) => IMAP[i]?.related || IMAP[topOf(i)]?.related || []))];
    body = `<div class="grid g2" style="margin-bottom:16px"><div class="card"><div class="hd"><div><h2>関連企業</h2><p>AI調査や手入力で登録した関係（未確認のものを含む）</p></div></div><div class="bd">${(c.relations || []).length ? `<ul class="list">${c.relations.map((r) => { const m = findCompany(r.name); return `<li class="row between"><span>${m ? `<a href="#company-${esc(m.id)}">${esc(r.name)}</a>` : `<button class="linkbtn" data-act="peek-rel" data-id="${esc(c.id)}" data-r="${esc(r.id)}">${esc(r.name)}</button>`} ${badge(REL[r.type])} ${r.verified ? badge("確認済み", "b-em") : badge("未確認", "b-am")}</span>${m ? "" : `<button class="btn sm" data-act="rel-add" data-name="${esc(r.name)}">登録</button>`}</li>`; }).join("")}</ul>` : `<div class="empty">まだありません。企業詳細の「AI分析」で調査すると関連企業が見つかります。</div>`}</div></div>
    <div class="card"><div class="hd"><h2>関連する業界</h2></div><div class="bd row">${relInd.map((i) => `<a class="btn sm" href="#industry-${esc(i)}">${esc(indName(i))}</a>`).join("") || `<span class="muted small">業界が未設定です</span>`}</div></div></div>
    <h2 style="margin-bottom:10px">同じ業界の企業</h2>${same.length ? `<div class="grid g3">${same.map((x) => companyCard(x, [`${indName((x.industries || []).find((i) => inds.includes(i)))} が共通`])).join("")}</div>` : `<div class="card"><div class="empty">同じ業界の企業はまだ登録されていません</div></div>`}`;
  }
  return `<div class="card" style="margin-bottom:16px"><div class="bd"><label class="f"><span>基準にする企業</span><select data-act="rel-pick" id="rel-pick"><option value="">選択してください</option>${opts.map((x) => `<option value="${esc(x.id)}"${x.id === id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label></div></div>${body}`;
}

/* ───────── views: industries ───────── */
function vIndustries() {
  const mode = ui.tab.ind || "list";
  const counts = {}; for (const c of companies()) for (const i of new Set((c.industries || []).map(topOf))) counts[i] = (counts[i] || 0) + 1;
  const list = `<div class="grid g3">${TOPS.map((t) => `<div class="card"><div class="hd"><div><h2><a href="#industry-${t.id}" style="color:inherit">${esc(t.name)}</a></h2><p>登録企業 ${counts[t.id] || 0}社</p></div>${favBtn(t.id)}</div><div class="bd"><p class="small" style="margin:0 0 10px">${esc(t.overview)}</p><div class="row">${childrenOf(t.id).map((c) => `<a class="bd- b-em" style="text-decoration:none" href="#industry-${c.id}">${esc(c.name)}</a>`).join("")}</div></div></div>`).join("")}</div>`;
  const fv = favInds();
  const favStrip = `<div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>★ お気に入り業界</h2><p>${fv.length ? "押すとその業界のページへ移動します。サイドバーからも開けます。" : "業界ページの「☆ お気に入り」を押すと、こことサイドバーに表示され、すぐ開けます。"}</p></div></div>${fv.length ? `<div class="bd row">${fv.map((id) => `<a class="btn sm" href="#industry-${esc(id)}">★ ${esc(indName(id))}</a>`).join("")}</div>` : ""}</div>`;
  return page("業界研究", "業界の全体像と、業界どうしのつながりを確認できます。解説は一般的な内容（出典なし）で、市場規模などの数値は Claude の出典付きリサーチで取得したものだけを表示します。", `<div class="seg"><button class="${mode === "list" ? "on" : ""}" data-act="ind-mode" data-m="list">一覧</button><button class="${mode === "map" ? "on" : ""}" data-act="ind-mode" data-m="map">関係図</button></div>`, favStrip + (mode === "list" ? list : industryMap(counts)));
}
function industryMap(counts) {
  const W = 900, H = 620, cx = W / 2, cy = H / 2, R = 240;
  const pos = Object.fromEntries(TOPS.map((t, i) => { const a = (i / TOPS.length) * Math.PI * 2 - Math.PI / 2; return [t.id, [cx + Math.cos(a) * R * 1.35, cy + Math.sin(a) * R]]; }));
  const edges = new Set();
  for (const t of TOPS) for (const r of t.related || []) { const b = topOf(r); if (pos[b] && b !== t.id) edges.add([t.id, b].sort().join("|")); }
  const max = Math.max(1, ...Object.values(counts));
  return `<div class="card"><div class="bd"><svg class="imap" viewBox="0 0 ${W} ${H}" role="img" aria-label="業界の関係図">${[...edges].map((e) => { const [a, b] = e.split("|"); return `<line x1="${pos[a][0]}" y1="${pos[a][1]}" x2="${pos[b][0]}" y2="${pos[b][1]}" stroke="var(--line)" stroke-width="1.5"/>`; }).join("")}
  ${TOPS.map((t) => { const [x, y] = pos[t.id]; const r = 16 + ((counts[t.id] || 0) / max) * 14; return `<a href="#industry-${t.id}"><circle cx="${x}" cy="${y}" r="${r}" fill="var(--em)" opacity=".9"/><text x="${x}" y="${y + r + 15}" text-anchor="middle">${esc(t.name)}</text></a>`; }).join("")}</svg>
  <p class="xs muted">線は業界解説上の「関連業界」。円の大きさは登録企業数。円を押すと業界の詳細へ移動します。</p></div></div>`;
}
function vIndustry(id) {
  const ind = IMAP[id]; if (!ind) return page("業界が見つかりません", "", "", `<a class="btn" href="#industries">業界一覧へ</a>`);
  const parent = ind.parent ? IMAP[ind.parent] : null;
  const trends = ind.trends || parent?.trends || [], ch = ind.challenges || parent?.challenges || [];
  const r = S.indres.get(id);
  const hits = search({ industry: id, sort: "balanced" });
  return page(ind.name, `${parent ? `<a href="#industry-${parent.id}">${esc(parent.name)}</a> › ` : ""}${esc(ind.overview)}`, `${favBtn(id, false)}<button class="btn pri" data-act="ind-ai" data-id="${esc(id)}" ${ui.busy.ind ? "disabled" : ""}>${ui.busy.ind ? "Claudeが調査中…" : "Claudeで市場をリサーチ"}</button>`, `
  <div class="hero"><div class="card"><div class="hd"><div><h2>業界概要・ビジネスモデル</h2><p>一般的な解説（出典なし・参考情報）</p></div></div><div class="bd small"><p style="margin-top:0">${esc(ind.businessModel)}</p><h3>今後の成長性</h3><p>${esc(ind.growth)}</p><div class="grid g2"><div><h3>トレンド</h3><ul>${trends.map((t) => `<li>${esc(t)}</li>`).join("") || "<li>—</li>"}</ul></div><div><h3>課題</h3><ul>${ch.map((t) => `<li>${esc(t)}</li>`).join("") || "<li>—</li>"}</ul></div></div></div></div>
  <div class="stack"><div class="card"><div class="hd"><h2>主な職種</h2></div><div class="bd row">${(ind.jobs || []).map((j) => badge(j)).join("")}</div></div>
  <div class="card"><div class="hd"><h2>関連業界</h2></div><div class="bd row">${(ind.related || []).map((x) => `<a class="btn sm" href="#industry-${esc(x)}">${esc(indName(x))}</a>`).join("")}</div></div>
  ${!ind.parent ? `<div class="card"><div class="hd"><h2>詳細分類</h2></div><div class="bd row">${childrenOf(id).map((c) => `<a class="btn sm" href="#industry-${c.id}">${esc(c.name)}</a>`).join("")}</div></div>` : ""}</div></div>
  <div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>市場規模・市場動向（出典付き）</h2><p>${r ? `Claudeリサーチ ${esc(r.at.slice(0, 10))}` : "数値は出典付きで取得した場合のみ表示します"}</p></div></div><div class="bd">${r ? researchItems(null, r) : `<div class="notice">市場規模: <b>未確認</b>。「Claudeで市場をリサーチ」で、公的統計や業界団体の資料などを出典付きで調べられます。</div>`}</div></div>
  <div class="row between" style="margin-bottom:10px"><h2>この業界の登録企業</h2><a class="btn sm" href="#companies" data-act="new-company" data-ind="${esc(id)}">企業を追加</a></div>${results(hits, "explore")}`);
}

/* ───────── views: companies ───────── */
function dbList() {
  const d = ui.db; const q = d.q.trim().toLowerCase();
  const list = companies().filter((c) => (!q || [c.name, c.kana, c.industryLabel].join(" ").toLowerCase().includes(q)) && (!d.fav || c.favorite) && (!d.origin || c.origin === d.origin));
  return list.sort((a, b) => (d.sort === "name" ? a.name.localeCompare(b.name, "ja") : String(b.updatedAt).localeCompare(String(a.updatedAt))));
}
function bulkCard() {
  const d = ui.db, b = ui.bulk; const n = bulkTargets().length; const scope = d.fillScope || "sel";
  return `<div class="card" style="margin-bottom:12px"><div class="bd stack"><div class="row between"><div><b>Claudeでまとめて調べる</b><div class="xs muted">「空欄を埋める」は空欄の項目だけを Web 検索で調べ、出典URLのある値だけを入れます（入力済みの値は変えません）。「戦略分析」は VRIO・SWOT・5フォースを作成します。1社 1〜3分ほどかかり、あなたの Claude の利用枠を使います。</div></div>
   ${b?.running ? `<div class="row"><span class="small">${b.done} / ${b.total}社 ・ ${esc(b.current || "")} を調査中…</span><button class="btn sm" data-act="bulk-stop">${b.stop ? "停止します…" : "停止"}</button></div>`
   : `<div class="row"><select data-act="fill-scope" aria-label="対象" style="width:auto"><option value="sel"${scope === "sel" ? " selected" : ""}>選択した企業（${d.sel.size}社）</option><option value="tracked"${scope === "tracked" ? " selected" : ""}>お気に入り・選考中の企業</option><option value="list"${scope === "list" ? " selected" : ""}>いま表示中の一覧（先頭50社）</option></select><select data-act="bulk-task" aria-label="内容" style="width:auto"><option value="fill">空欄を埋める</option><option value="strategy"${ui.db.task === "strategy" ? " selected" : ""}>戦略分析（VRIO・SWOT・5F）</option></select><button class="btn pri sm" data-act="bulk-fill" ${n ? "" : "disabled"}>${n}社を実行</button></div>`}</div>
   ${b?.log?.length ? `<ul class="list small" style="max-height:180px;overflow:auto">${b.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</div></div>`;
}
function vCompanies() {
  const d = ui.db;
  const list = dbList();
  const per = 50, p = Math.min(d.page, Math.max(0, Math.ceil(list.length / per) - 1)), slice = list.slice(p * per, p * per + per);
  return page("企業データベース", `登録済み ${companies().length.toLocaleString()}社。重複は法人番号（なければ企業名）で防止しています。`, `<a class="btn" href="#settings">一括取込</a><button class="btn pri" data-act="new-company">企業を追加</button>`, `
  <div class="card" style="margin-bottom:12px"><div class="bd row"><input type="search" id="db-q" data-act="db-q" value="${esc(d.q)}" placeholder="企業名・業種で絞り込み" aria-label="絞り込み" style="flex:1;min-width:200px">
  <select data-act="db-origin" aria-label="データ元" style="width:auto"><option value="">すべてのデータ元</option>${Object.entries(ORIGIN).map(([k, v]) => `<option value="${k}"${d.origin === k ? " selected" : ""}>${v}</option>`).join("")}</select>
  <select data-act="db-sort" aria-label="並び順" style="width:auto"><option value="updated">更新日順</option><option value="name"${d.sort === "name" ? " selected" : ""}>名前順</option></select>
  <label class="ck"><input type="checkbox" data-act="db-fav" ${d.fav ? "checked" : ""}>お気に入りのみ</label>
  ${d.sel.size ? `<button class="btn danger sm" data-act="db-bulk-del">選択した${d.sel.size}社を削除</button>` : ""}</div></div>
  ${bulkCard()}
  ${list.length ? `<div class="card"><table class="stack"><thead><tr><th style="width:36px"><input type="checkbox" data-act="db-sel-page" ${slice.length && slice.every((c) => d.sel.has(c.id)) ? "checked" : ""} aria-label="このページの企業をすべて選択" style="width:18px;height:18px"></th><th>企業名</th><th>業界</th><th>所在地</th><th>規模</th><th>${GY()}卒採用</th><th>選考</th></tr></thead><tbody>
  ${slice.map((c) => `<tr><td data-l="選択"><input type="checkbox" data-act="db-sel" data-id="${esc(c.id)}" ${d.sel.has(c.id) ? "checked" : ""} aria-label="${esc(c.name)}を選択" style="width:18px;height:18px"></td><td><a href="#company-${esc(c.id)}"><b>${esc(c.name)}</b></a> ${c.favorite ? "★" : ""} ${sampleTag(c)}</td><td>${esc((c.industries || []).map(indName).join("・") || c.industryLabel || "")}</td><td>${esc(c.pref || "")}</td><td>${SIZE_S[c.size || sizeOf(c.employees)]}</td><td>${recBadge(c)}</td><td>${c.app?.status ? esc(statusMap()[c.app.status]?.label || c.app.status) : ""}</td></tr>`).join("")}
  </tbody></table></div>
  <div class="row" style="justify-content:center;margin-top:14px">${p > 0 ? `<button class="btn" data-act="page" data-key="db" data-d="-1">前へ</button>` : ""}<span class="small muted">${p + 1} / ${Math.max(1, Math.ceil(list.length / per))}</span>${(p + 1) * per < list.length ? `<button class="btn" data-act="page" data-key="db" data-d="1">次へ</button>` : ""}</div>` : `<div class="card"><div class="empty">${companies().length ? "条件に合う企業はありません" : "まだ企業がありません。「企業を追加」または「一括取込」から始めましょう。"}</div></div>`}`);
}
// 未登録の企業名を押したときのプレビュー（わかっている情報と出典・検索リンク。登録してから企業ページで詳しく見られる）
function peekCompany(d) {
  const ex = findCompany(d.name, d.cn); if (ex) { location.hash = "company-" + ex.id; return; }
  const urls = (d.urls || []).filter(safeUrl);
  modal(d.name, `<div class="stack small">${badge("未登録", "b-am")} ${d.verified ? badge("確認済み", "b-em") : badge("未確認", "b-am")}
   ${d.industry ? `<div><b>業界</b>: ${esc(indName(d.industry))}</div>` : ""}${d.pref ? `<div><b>所在地</b>: ${esc(d.pref)}</div>` : ""}${d.rel ? `<div><b>関係</b>: ${esc(d.rel)}</div>` : ""}
   ${d.summary ? `<div><b>概要</b>: ${esc(d.summary)}</div>` : ""}${d.reason ? `<div class="muted"><b>理由（AI分析）</b>: ${esc(d.reason)}</div>` : ""}${d.note ? `<div class="muted">${esc(d.note)}</div>` : ""}
   ${urls.length ? `<div><b>出典</b>: ${urls.map((u) => link(u)).join(" ・ ")}</div>` : `<div class="muted">出典はまだありません。</div>`}
   <div class="row"><a class="btn sm" href="https://www.google.com/search?q=${encodeURIComponent(d.name)}" target="_blank" rel="noopener noreferrer">Webで検索 ↗</a><a class="btn sm" href="${esc(OW_URL(d.name))}" target="_blank" rel="noopener noreferrer">OpenWorkで検索 ↗</a></div>
   <div class="notice xs">この企業はまだあなたの企業データベースに入っていません。「登録して開く」で登録すると企業ページが開き、空欄は Claude が出典付きで自動補完します（設定でオフにできます）。</div></div>`,
   () => { closeModal(); setTimeout(() => companyForm({}, { name: d.name, cn: d.cn || "", website: safeUrl(d.website) || "", pref: d.pref || "", industries: d.industry && IMAP[d.industry] ? [d.industry] : [], summary: d.summary || "" }), 30); return true; }, { ok: "登録して開く" });
}
function findCompany(name, cn) { const k = nameKey(name); return companies().find((c) => (cn && c.cn === cn) || (!c.cn || !cn ? nameKey(c.name) === k : false)); }
function companyForm(c = {}, preset = {}) {
  const v = { ...preset, ...c }; const inds = v.industries || [];
  modal(c.id ? "企業情報を編集" : "企業を追加", `<div class="fgrid">
   <div class="full">${field("企業名 *", "name", v.name, "text", 'required placeholder="例: 株式会社〇〇"')}</div>
   ${field("フリガナ", "kana", v.kana)}${field("法人番号（13桁）", "cn", v.cn, "text", 'inputmode="numeric" pattern="\\d{13}"')}
   ${sel("業界（主）", "ind1", indOptions(), inds[0] || "")}${sel("業界（2つ目）", "ind2", indOptions(), inds[1] || "")}
   ${field("公式サイト", "website", v.website, "url", 'placeholder="https://"')}${field("採用ページ", "recruitUrl", v.recruitUrl, "url", 'placeholder="https://"')}
   ${field("本社所在地", "address", v.address)}${sel("都道府県", "pref", { "": "所在地から自動判定", ...Object.fromEntries(PREFS.map((p) => [p, p])) }, v.pref)}
   ${field("勤務地（読点区切り）", "locations", (v.locations || []).join("、"))}${field("設立", "founded", v.founded)}
   ${field("代表者", "rep", v.rep)}${field("従業員数", "employees", v.employees, "number")}
   ${field("資本金（円）", "capital", v.capital, "number")}${sel("上場区分", "listing", LISTING, v.listing || "unknown")}
   ${sel("国内・外資", "capType", CAPTYPE, v.capType || "unknown")}${sel("BtoB・BtoC", "biz", BIZ, v.biz || "unknown")}
   <div class="full">${area("事業概要", "summary", v.summary, 2)}</div>
   <div class="full">${field("特徴（読点区切り）", "features", (v.features || []).join("、"))}</div>
   <div class="full">${field("情報源URL（任意）", "srcUrl", "", "url", 'placeholder="この情報を確認したページ"')}</div>
   ${!c.id ? `<div class="full"><label class="ck"><input type="checkbox" name="research">登録後に Claude で総合調査する（結果は未確認として保存）</label></div>` : ""}
  </div>`, async (f) => {
    const name = f.name.trim(); if (!name) throw new Error("企業名を入力してください");
    const cn = f.cn.replace(/\D/g, "") || null; if (cn && cn.length !== 13) throw new Error("法人番号は13桁です");
    const dup = companies().find((x) => x.id !== c.id && ((cn && x.cn === cn) || (!cn && !x.cn && nameKey(x.name) === nameKey(name))));
    if (dup) { toast(`同じ企業が登録済みです: ${dup.name}`); location.hash = "company-" + dup.id; return true; }
    const emp = toInt(f.employees);
    const o = { ...c, name, kana: f.kana, cn, industries: [f.ind1, f.ind2].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i), website: safeUrl(f.website), recruitUrl: safeUrl(f.recruitUrl), address: f.address, pref: f.pref || prefOf(f.address), locations: split(f.locations), founded: f.founded, rep: f.rep, employees: emp, size: sizeOf(emp), capital: toInt(f.capital), listing: f.listing, capType: f.capType, biz: f.biz, summary: f.summary, features: split(f.features), origin: c.origin || preset.origin || "manual" };
    if (safeUrl(f.srcUrl)) o.sources = [...(c.sources || []), { url: f.srcUrl, type: "manual", at: nowIso(), note: "手入力" }];
    const saved = await save("companies", o);
    toast(c.id ? "保存しました" : "企業を登録しました");
    if (!c.id) location.hash = "company-" + saved.id;
    if (f.research) startResearch(saved.id, "full");
  }, { wide: true });
}

/* ───────── views: company detail ───────── */
const CTABS = [["basic", "基本情報"], ["business", "事業研究"], ["industry", "業界・競合"], ["financial", "財務情報"], ["recruit", "採用情報"], ["work", "待遇・働き方"], ["strategy", "戦略分析"], ["selection", "選考記録"], ["ai", "AI分析"]];
function vCompany(id) {
  const c = company(id); if (!c) return page("企業が見つかりません", "削除されたか、まだ読み込まれていません。", "", `<a class="btn" href="#companies">企業データベースへ</a>`);
  if (ui.viewed !== id) { ui.viewed = id; setTimeout(() => save("companies", { ...company(id), views: (company(id).views || 0) + 1, lastViewed: nowIso() }), 0); }
  maybeAutoFill(id);
  const tab = ui.tab.company || "basic"; const sm = statusMap(); const inCmp = settings().compare.includes(id);
  const T = { basic: tBasic, business: tBusiness, industry: tIndustry, financial: tFinancial, recruit: tRecruit, work: tWork, strategy: tStrategy, selection: tSelection, ai: tAi };
  return [c.name, `<div class="page"><a class="small" href="#companies">← 企業データベース</a>
   <div class="card" style="margin:10px 0 16px"><div class="bd row between" style="align-items:flex-start"><div class="row" style="flex-wrap:nowrap;align-items:flex-start">${av(c)}<div><h1 style="font-size:clamp(22px,3vw,30px)">${esc(c.name)}</h1><div class="row" style="margin-top:6px">${recBadge(c)}${c.app?.status ? badge(sm[c.app.status]?.label || c.app.status, "b-vi") : ""}${sampleTag(c)}</div>${ui.busy["r-" + id] === "fill" ? `<div class="notice em xs" style="margin-top:6px">空欄の項目を Claude が出典付きで調べています。終わると自動で入ります（1〜3分）。</div>` : ""}<div class="xs muted" style="margin-top:4px">データ元: ${esc(ORIGIN[c.origin] || "手動登録")}${c.autoFillAt ? ` ・ 自動補完 ${esc(c.autoFillAt.slice(0, 10))}` : ""}${c.lastResearchedAt ? ` ・ AI調査 ${esc(c.lastResearchedAt.slice(0, 10))}` : ""}</div></div></div>
   <div class="row"><button class="btn sm" data-act="fav" data-id="${esc(id)}" aria-pressed="${c.favorite ? "true" : "false"}">${c.favorite ? "★ お気に入り" : "☆ お気に入り"}</button>${c.app?.status ? "" : `<button class="btn sm" data-act="entry" data-id="${esc(id)}">選考管理に追加</button>`}<button class="btn sm" data-act="cmp-toggle" data-id="${esc(id)}">${inCmp ? "比較から外す" : "比較に追加"}</button><button class="btn sm pri" data-act="fill-blanks" data-id="${esc(id)}" ${ui.busy["r-" + id] ? "disabled" : ""} title="空欄の項目だけを Claude が出典付きで調べて入れます">${ui.busy["r-" + id] === "fill" ? "空欄を調査中…（1〜3分）" : `空欄をClaudeで埋める（${missingKeys(c).length}項目）`}</button><button class="btn sm" data-act="edit-company" data-id="${esc(id)}">編集</button><button class="btn sm danger" data-act="del-company" data-id="${esc(id)}">削除</button></div></div></div>
   <div class="tabs" role="tablist">${CTABS.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? "on" : ""}" data-act="ctab" data-t="${k}">${l}</button>`).join("")}</div>
   ${T[tab](c)}</div>`];
}
const dl = (rows) => `<dl class="grid g2" style="margin:0">${rows.map(([k, v]) => `<div><dt class="xs muted">${k}</dt><dd style="margin:2px 0 0">${v || '<span class="muted">未確認</span>'}</dd></div>`).join("")}</dl>`;
function tBasic(c) {
  return `<div class="grid g2"><div class="card"><div class="hd"><h2>基本情報</h2><button class="btn sm" data-act="edit-company" data-id="${esc(c.id)}">編集</button></div><div class="bd">${dl([
    ["正式名称", esc(c.name)], ["フリガナ", esc(c.kana)], ["法人番号", esc(c.cn)], ["業界", esc((c.industries || []).map(indName).join("・") || c.industryLabel)],
    ["本社所在地", esc(c.address || c.pref)], ["設立", esc(c.founded)], ["代表者", esc(c.rep)], ["従業員数", c.employees ? num(c.employees, "名") : ""],
    ["資本金", c.capital ? yen(c.capital) : ""], ["上場区分", c.listing && c.listing !== "unknown" ? LISTING[c.listing] : ""], ["国内・外資", c.capType && c.capType !== "unknown" ? CAPTYPE[c.capType] : ""], ["BtoB・BtoC", c.biz && c.biz !== "unknown" ? BIZ[c.biz] : ""],
    ["公式サイト", c.website ? link(c.website) : ""], ["採用ページ", c.recruitUrl ? link(c.recruitUrl) : ""]])}
    ${c.sourceNote ? `<p class="xs muted">${esc(c.sourceNote)}</p>` : ""}</div></div>
   <div class="stack"><div class="card"><div class="hd"><h2>メモ</h2></div><div class="bd"><form data-form="note" data-id="${esc(c.id)}" class="row" style="flex-wrap:nowrap;margin-bottom:10px"><input type="text" name="body" id="note-body" placeholder="気づいたこと・質問したいこと" aria-label="メモ"><button class="btn pri" type="submit">追加</button></form>
    ${(c.notes || []).length ? `<ul class="list">${c.notes.map((n) => `<li class="row between" style="flex-wrap:nowrap;align-items:flex-start"><div><div class="small" style="white-space:pre-wrap">${esc(n.body)}</div><div class="xs muted">${esc(n.at.slice(0, 10))}</div></div><button class="btn ghost sm" data-act="note-del" data-id="${esc(c.id)}" data-n="${esc(n.id)}" aria-label="メモを削除">✕</button></li>`).join("")}</ul>` : `<div class="muted small">メモはまだありません</div>`}</div></div>
   <div class="card"><div class="hd"><div><h2>情報源</h2><p>取得日と種別（公式・公的・第三者・AI）</p></div></div><div class="bd">${(c.sources || []).length ? `<ul class="list">${c.sources.map((s) => `<li class="small">${link(s.url, s.title)} ${badge(SRC_TYPE[s.type] || s.type)} <span class="xs muted">取得 ${esc(String(s.at || "").slice(0, 10))}${s.note ? " ・ " + esc(s.note) : ""}</span></li>`).join("")}</ul>` : `<div class="muted small">情報源はまだ登録されていません</div>`}</div></div></div></div>`;
}
const aiItemsOf = (c, pred) => (c.research || []).flatMap((r) => r.items.filter(pred).map((it) => ({ ...it, at: r.at })));
function tBusiness(c) {
  const ai = aiItemsOf(c, (it) => it.key.startsWith("analysis.") || it.key === "company.business_summary" || it.key === "news.latest");
  return `<div class="grid g2"><div class="card"><div class="hd"><h2>事業内容</h2><button class="btn sm" data-act="edit-company" data-id="${esc(c.id)}">編集</button></div><div class="bd small"><p style="margin-top:0;white-space:pre-wrap">${esc(c.summary) || '<span class="muted">未確認。AI分析タブで調査するか、編集から入力できます。</span>'}</p>${(c.features || []).length ? `<div class="row">${c.features.map((f) => badge(f, "b-em")).join("")}</div>` : ""}</div></div>
  <div class="card"><div class="hd"><div><h2>AIによる事業分析</h2><p>AI調査の結果（未確認・判断材料）</p></div></div><div class="bd">${ai.length ? `<ul class="list">${ai.slice(0, 12).map((it) => `<li><div class="row">${badge(it.label)}${badge(it.nature === "fact" ? "事実情報" : "AIによる分析", it.nature === "fact" ? "b-bl" : "b-vi")}</div><div class="small" style="margin-top:4px">${esc(it.value)}</div><div class="xs">${it.source_urls.map((u) => link(u)).join(" ・ ")}</div></li>`).join("")}</ul>` : `<div class="empty">AI分析タブで調査すると表示されます</div>`}</div></div></div>`;
}
function tIndustry(c) {
  const inds = c.industries || [];
  const same = companies().filter((x) => x.id !== c.id && (x.industries || []).some((i) => inds.includes(i))).slice(0, 8);
  return `<div class="grid g2"><div class="stack"><div class="card"><div class="hd"><h2>所属業界</h2></div><div class="bd">${inds.length ? inds.map((i) => `<div style="margin-bottom:10px"><a href="#industry-${esc(i)}"><b>${esc(indName(i))}</b></a><div class="small muted">${esc(IMAP[i]?.overview || "")}</div></div>`).join("") : `<div class="muted small">業界が未設定です。編集から設定できます。</div>`}</div></div>
  <div class="card"><div class="hd"><h2>同じ業界の登録企業</h2></div><div class="bd">${same.length ? `<ul class="list">${same.map((x) => `<li class="row between"><a href="#company-${esc(x.id)}">${esc(x.name)}</a>${recBadge(x)}</li>`).join("")}</ul>` : `<div class="muted small">まだありません</div>`}</div></div></div>
  <div class="card"><div class="hd"><div><h2>競合・関連企業</h2><p>未確認のものは出典で確認してください</p></div><button class="btn sm" data-act="rel-new" data-id="${esc(c.id)}">追加</button></div><div class="bd">${(c.relations || []).length ? `<ul class="list">${c.relations.map((r) => { const m = findCompany(r.name); return `<li class="row between" style="align-items:flex-start"><div>${m ? `<a href="#company-${esc(m.id)}">${esc(r.name)}</a>` : `<button class="linkbtn" data-act="peek-rel" data-id="${esc(c.id)}" data-r="${esc(r.id)}"><b>${esc(r.name)}</b></button>`} ${badge(REL[r.type])} ${r.verified ? badge("確認済み", "b-em") : badge("未確認", "b-am")}${r.note ? `<div class="xs muted">${esc(r.note)}</div>` : ""}${r.url ? `<div class="xs">${link(r.url)}</div>` : ""}</div><div class="row"><button class="btn ghost sm" data-act="rel-verify" data-id="${esc(c.id)}" data-r="${esc(r.id)}">${r.verified ? "未確認に戻す" : "確認した"}</button><button class="btn ghost sm" data-act="rel-del" data-id="${esc(c.id)}" data-r="${esc(r.id)}" aria-label="削除">✕</button></div></li>`; }).join("")}</ul>` : `<div class="empty">まだありません</div>`}</div></div></div>`;
}
function tFinancial(c) {
  const fin = [...(c.financials || [])].sort((a, b) => String(a.fy).localeCompare(String(b.fy)));
  const max = Math.max(1, ...fin.map((f) => f.revenue || 0));
  return `<div class="card"><div class="hd"><div><h2>財務情報</h2><p>数値は年度と出典つきでのみ表示します</p></div><button class="btn sm pri" data-act="fin-new" data-id="${esc(c.id)}">年度を追加</button></div><div class="bd">
  ${fin.length ? `${fin.some((f) => f.revenue) ? `<h3 style="margin-bottom:8px">売上高の推移</h3><div class="bars" style="margin-bottom:16px">${fin.map((f) => `<div class="bar"><span>${esc(f.fy)}</span><div class="t" style="width:${((f.revenue || 0) / max) * 100}%"></div><span class="n">${f.revenue ? yen(f.revenue) : "—"}</span></div>`).join("")}</div>` : ""}
  <div class="scroll"><table><thead><tr><th>年度</th><th class="r">売上高</th><th class="r">営業利益</th><th class="r">純利益</th><th class="r">平均年収</th><th class="r">平均年齢</th><th>出典</th><th></th></tr></thead><tbody>${fin.map((f) => `<tr><td>${esc(f.fy)}</td><td class="r num">${f.revenue != null ? yen(f.revenue) : "—"}</td><td class="r num">${f.op != null ? yen(f.op) : "—"}</td><td class="r num">${f.net != null ? yen(f.net) : "—"}</td><td class="r num">${f.avgSalary != null ? yen(f.avgSalary) : "—"}</td><td class="r num">${f.avgAge != null ? f.avgAge + "歳" : "—"}</td><td class="xs">${f.source ? link(f.source) : '<span class="muted">なし</span>'}</td><td><button class="btn ghost sm" data-act="fin-edit" data-id="${esc(c.id)}" data-f="${esc(f.id)}">編集</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">財務情報は未確認です。有価証券報告書・決算資料から入力するか、AI分析タブの「財務情報」で調べられます。</div>`}</div></div>`;
}
function finForm(c, f = {}) {
  modal(f.id ? "財務情報を編集" : "財務情報を追加", `<div class="fgrid">${field("年度 *（例: 2025年3月期）", "fy", f.fy, "text", "required")}${field("出典URL *", "source", f.source, "url", 'required placeholder="https://"')}
   ${field("売上高（円）", "revenue", f.revenue, "number")}${field("営業利益（円）", "op", f.op, "number")}${field("純利益（円）", "net", f.net, "number")}${field("平均年収（円）", "avgSalary", f.avgSalary, "number")}${field("平均年齢", "avgAge", f.avgAge, "number", 'step="0.1"')}</div>`, async (v) => {
    const row = { id: f.id || uid(), fy: v.fy.trim(), source: safeUrl(v.source), revenue: toInt(v.revenue), op: toInt(v.op), net: toInt(v.net), avgSalary: toInt(v.avgSalary), avgAge: v.avgAge ? Number(v.avgAge) : null };
    if (!row.fy || !row.source) throw new Error("年度と出典URLは必須です");
    const cur = company(c.id); const fin = (cur.financials || []).filter((x) => x.id !== row.id && x.fy !== row.fy);
    await save("companies", { ...cur, financials: [...fin, row] }); toast("保存しました");
  });
  if (f.id) $("#dlg-body .ft").insertAdjacentHTML("afterbegin", `<button type="button" class="btn danger" data-act="fin-del" data-id="${esc(c.id)}" data-f="${esc(f.id)}" style="margin-right:auto">削除</button>`);
}
function tRecruit(c) {
  const y = ui.recYear || GY(); const r = c.recruitment?.[y] || {};
  return `<div class="card"><div class="hd"><div><h2>採用情報（年度別）</h2><p>採用情報は年度ごとに分けて管理します。未確認の項目は空欄のままにしてください。</p></div><div class="seg">${[2027, 2028, 2029, 2030].map((x) => `<button class="${x === y ? "on" : ""}" data-act="rec-year" data-y="${x}">${String(x).slice(2)}卒</button>`).join("")}</div></div>
  <form class="bd" data-form="recruit" data-id="${esc(c.id)}" data-y="${y}"><div class="fgrid">
   ${sel(`${String(y).slice(2)}卒の採用状況`, "status", Object.fromEntries(Object.keys(REC).map((k) => [k, recLabel(k, y)])), r.status || "unknown")}
   ${field("初任給（月額・円）", "salary", r.salary, "number")}${field("年間休日", "holidays", r.holidays, "number")}${field("応募締切", "deadline", r.deadline, "date")}
   ${field("募集職種（読点区切り）", "jobs", (r.jobs || []).join("、"))}${field("勤務地（読点区切り）", "locations", (r.locations || []).join("、"))}
   ${field("エントリーURL", "entryUrl", r.entryUrl, "url")}${field("選考フロー（→区切り）", "flow", (r.flow || []).join(" → "))}
   <div class="full">${area("福利厚生", "benefits", r.benefits, 2)}</div><div class="full">${area("応募条件・メモ", "notes", r.notes, 2)}</div>
   <div class="full">${field("確認した情報源URL", "source", r.source, "url", 'placeholder="公式採用ページなど"')}</div>
  </div><div class="row between" style="margin-top:14px"><span class="xs muted">${r.checkedAt ? `最終確認 ${esc(r.checkedAt.slice(0, 10))}` : "まだ確認されていません"}${r.source ? ` ・ 出典 ${link(r.source)}` : ""}</span><button class="btn pri" type="submit">保存</button></div></form></div>`;
}
function tWork(c) {
  const r = recOf(c) || {}; const fin = latestFin(c);
  return `<div class="grid g2"><div class="card"><div class="hd"><div><h2>待遇</h2><p>${GY()}卒の採用情報と最新の財務情報から表示</p></div></div><div class="bd">${dl([
    ["初任給（月額）", r.salary ? yen(r.salary) : ""], ["年間休日", r.holidays ? `${r.holidays}日` : ""], ["平均年収", fin?.avgSalary ? `${yen(fin.avgSalary)}（${esc(fin.fy)}）` : ""], ["平均年齢", fin?.avgAge ? `${fin.avgAge}歳（${esc(fin.fy)}）` : ""],
    ["勤務地", esc([...(r.locations || []), ...(c.locations || [])].filter((x, i, a) => a.indexOf(x) === i).join("、"))], ["募集職種", esc((r.jobs || []).join("、"))]])}</div></div>
   <div class="card"><div class="hd"><h2>福利厚生・働き方</h2></div><div class="bd small" style="white-space:pre-wrap">${esc(r.benefits) || '<span class="muted">未確認。採用情報タブで入力するか、AI分析で調べられます。</span>'}</div></div></div>
   ${openworkCard(c)}`;
}
// OpenWork：口コミサイトの内容は転載・自動取得できないため、リンクで開き、本人が確認した数値を手入力して記録する
const OW_URL = (name) => "https://www.openwork.jp/company_list?src_str=" + encodeURIComponent(String(name).replace(/株式会社|有限会社|合同会社|\s/g, ""));
const OW_FIELDS = [["score", "総合評価（5点満点）", "number", 'step="0.01" min="0" max="5"'], ["salary", "平均年収（円）", "number", ""], ["overtime", "残業時間（月・時間）", "number", 'step="0.1"'], ["paidLeave", "有休消化率（%）", "number", 'step="0.1"'], ["reviews", "社員クチコミ数", "number", ""], ["url", "企業ページのURL", "url", 'placeholder="https://www.openwork.jp/company.php?m_id=..."'], ["checkedAt", "確認した日", "date", ""]];
function openworkCard(c) {
  const o = c.openwork || {};
  const has = OW_FIELDS.some(([k]) => o[k] != null && o[k] !== "" && k !== "checkedAt" && k !== "url");
  return `<form class="card" style="margin-top:16px" data-form="openwork" data-id="${esc(c.id)}"><div class="hd"><div><h2>OpenWork（社員クチコミ）</h2><p>口コミサイトの内容は利用規約上、自動取得・転載ができないため、ご自身で開いて確認した数値を記録する欄です。</p></div><a class="btn sm" href="${esc(o.url && safeUrl(o.url) ? o.url : OW_URL(c.name))}" target="_blank" rel="noopener noreferrer">OpenWorkで開く ↗</a></div><div class="bd">
   ${has ? `<div class="grid g4" style="margin-bottom:14px">${[["総合評価", o.score != null && o.score !== "" ? Number(o.score).toFixed(2) + " / 5" : "—"], ["残業（月）", o.overtime != null && o.overtime !== "" ? o.overtime + "時間" : "—"], ["有休消化率", o.paidLeave != null && o.paidLeave !== "" ? o.paidLeave + "%" : "—"], ["平均年収", o.salary ? yen(o.salary) : "—"]].map(([l, v]) => `<div class="kpi"><div class="l">${l}</div><div class="v num" style="font-size:24px">${esc(v)}</div></div>`).join("")}</div><div class="xs muted" style="margin-bottom:12px">${badge("第三者情報（口コミ）", "b-am")} 本人がOpenWorkで確認して入力 ・ 確認日 ${esc(o.checkedAt || "未記入")}${o.reviews ? ` ・ クチコミ ${esc(o.reviews)}件` : ""}。口コミは回答者の主観で、時期や部署による差があります。</div>` : `<div class="notice" style="margin-bottom:12px">まだ記録はありません。「OpenWorkで開く」で企業ページを確認し、下の欄に入力してください（社名で検索した結果が開きます。同名企業に注意）。</div>`}
   <div class="fgrid">${OW_FIELDS.map(([k, l, t, x]) => field(l, "ow_" + k, o[k] ?? (k === "checkedAt" ? ymd() : ""), t, x)).join("")}<div class="full">${area("気になった口コミの要点（自分の言葉で）", "ow_memo", o.memo, 2)}</div></div>
   <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn pri" type="submit">保存</button></div></div></form>`;
}
function tSelection(c) {
  const a = c.app || {}; const sm = statusMap();
  return `<div class="grid g2"><form class="card" data-form="app" data-id="${esc(c.id)}"><div class="hd"><h2>選考状況</h2><button class="btn pri sm" type="submit">保存</button></div><div class="bd fgrid">
   ${sel("ステータス", "status", { "": "選考管理に入れていない", ...Object.fromEntries(statuses().map((s) => [s.key, s.label])) }, a.status || "")}
   ${sel("志望度", "priority", { "": "未設定", 1: "高", 2: "中", 3: "低" }, a.priority || "")}
   ${field("エントリー日", "entry", a.entry, "date")}${field("ES提出日", "es", a.es, "date")}
   ${field("次のアクション", "next", a.next)}${field("次のアクション日", "nextDate", a.nextDate, "date")}
   ${field("応募URL", "url", a.url, "url")}${field("担当者・連絡先", "contact", a.contact)}
   <div class="full">${area("振り返り", "reflection", a.reflection, 3)}</div></div></form>
   <div class="card"><div class="hd"><div><h2>選考記録</h2><p>面接日などはカレンダーにも反映されます</p></div><button class="btn sm pri" data-act="sev-new" data-id="${esc(c.id)}">記録を追加</button></div><div class="bd">${(a.events || []).length ? `<ul class="list">${[...a.events].sort((x, y) => String(x.at).localeCompare(String(y.at))).map((e) => `<li class="row between" style="align-items:flex-start"><div><b class="small">${esc(EVTYPE[e.type] || e.type)}${e.stage ? "（" + esc(e.stage) + "）" : ""}</b> ${badge(RESULT[e.result] || "", e.result === "passed" ? "b-em" : e.result === "failed" ? "b-red" : "")}<div class="xs muted">${e.at ? `${dateJa(e.at)} ${timeOf(e.at)}` : "日時未定"}${e.location ? " ・ " + esc(e.location) : ""}</div>${e.questions ? `<div class="xs">質問: ${esc(e.questions)}</div>` : ""}</div><button class="btn ghost sm" data-act="sev-edit" data-id="${esc(c.id)}" data-e="${esc(e.id)}">編集</button></li>`).join("")}</ul>` : `<div class="empty">まだ記録はありません</div>`}${a.status ? `<p class="xs muted">現在: ${esc(sm[a.status]?.label || a.status)}${a.changedAt ? `（${esc(a.changedAt.slice(0, 10))} 更新）` : ""}</p>` : ""}</div></div></div>`;
}
function sevForm(c, e = {}) {
  modal(e.id ? "選考記録を編集" : "選考記録を追加", `<div class="fgrid">${sel("種類", "type", EVTYPE, e.type || "interview")}${field("段階（例: 一次）", "stage", e.stage)}${field("日時", "at", e.at, "datetime-local")}${field("場所・URL", "location", e.location)}
   ${sel("結果", "result", RESULT, e.result || "pending")}${field("面接官", "interviewer", e.interviewer)}<div class="full">${area("質問された内容", "questions", e.questions, 2)}</div><div class="full">${area("回答・振り返り", "reflection", e.reflection, 2)}</div></div>`, async (v) => {
    const cur = company(c.id); const app = { ...(cur.app || { status: "entered", changedAt: nowIso() }) };
    const ev = { ...e, id: e.id || uid(), type: v.type, stage: v.stage, at: v.at || null, location: v.location, result: v.result, interviewer: v.interviewer, questions: v.questions, reflection: v.reflection };
    app.events = [...(app.events || []).filter((x) => x.id !== ev.id), ev];
    await save("companies", { ...cur, app });
    const linked = [...S.events.values()].find((x) => x.selEventId === ev.id);
    const ct = { interview: "interview", group_discussion: "interview", briefing: "briefing", webtest: "webtest", internship: "internship", es: "es_deadline" }[ev.type] || "other";
    if (ev.at) await save("events", { ...(linked || {}), title: `${cur.name} ${EVTYPE[ev.type]}${ev.stage ? "（" + ev.stage + "）" : ""}`, type: ct, start: ev.at, allDay: false, location: ev.location, companyId: cur.id, selEventId: ev.id });
    else if (linked) await remove("events", linked.id);
    toast("保存しました");
  });
  if (e.id) $("#dlg-body .ft").insertAdjacentHTML("afterbegin", `<button type="button" class="btn danger" data-act="sev-del" data-id="${esc(c.id)}" data-e="${esc(e.id)}" style="margin-right:auto">削除</button>`);
}
function researchItems(c, r) {
  return `${r.summary ? `<div class="notice" style="white-space:pre-wrap;margin-bottom:12px">${esc(r.summary)}${(r.warnings || []).length ? `\n\n注意: ${esc(r.warnings.join(" / "))}` : ""}</div>` : ""}
  ${(r.items || []).length ? `<ul class="list">${r.items.map((it, i) => `<li><div class="row between" style="align-items:flex-start"><div style="flex:1"><div class="row"><b class="small">${esc(it.label)}</b>${badge(it.nature === "fact" ? "事実情報" : "AIによる分析", it.nature === "fact" ? "b-bl" : "b-vi")}${it.source_type ? badge(SRC_TYPE[it.source_type] || it.source_type) : ""}${it.fiscal_year ? badge(it.fiscal_year) : ""}${it.verified ? badge("確認済み", "b-em") : badge("未確認", "b-am")}${it.applied ? badge("反映済み", "b-em") : ""}</div>
   <div class="small" style="margin-top:4px;white-space:pre-wrap">${esc(it.value)}</div><div class="xs muted">${it.source_urls.length ? it.source_urls.map((u) => link(u)).join(" ・ ") : '<span style="color:var(--red)">情報源URLなし</span>'} ・ 取得 ${esc(String(r.at).slice(0, 10))}${it.source_updated_at ? ` ・ 情報の更新日 ${esc(it.source_updated_at)}` : ""}</div></div>
   ${c ? `<div class="row"><button class="btn ghost sm" data-act="ri-verify" data-id="${esc(c.id)}" data-r="${esc(r.id)}" data-i="${i}">${it.verified ? "未確認に戻す" : "出典で確認した"}</button>${applicable(it) && !it.applied ? `<button class="btn sm" data-act="ri-apply" data-id="${esc(c.id)}" data-r="${esc(r.id)}" data-i="${i}">反映</button>` : ""}</div>` : ""}</div></li>`).join("")}</ul>` : `<div class="muted small">取得できた項目はありませんでした。</div>`}`;
}
// 戦略分析（VRIO・SWOT・5フォース）。すべて Claude による分析で、根拠とした事実には出典URLを付ける
const FORCES = [["rivalry", "業界内の競争"], ["new_entrants", "新規参入の脅威"], ["substitutes", "代替品の脅威"], ["supplier_power", "売り手（供給者）の交渉力"], ["buyer_power", "買い手（顧客）の交渉力"]];
const LEVEL = { "高": 3, "中": 2, "低": 1 };
const vrioResult = (x) => (!x.v ? ["競争劣位", "b-red"] : !x.r ? ["競争均衡", ""] : !x.i ? ["一時的な競争優位", "b-am"] : !x.o ? ["未活用の競争優位", "b-bl"] : ["持続的な競争優位", "b-em"]);
const srcLinks = (urls) => (urls || []).filter(safeUrl).map((u) => link(u)).join(" ・ ");
async function runStrategy(id) {
  const c = company(id); const gy = GY();
  const known = JSON.stringify({ 業界: (c.industries || []).map(indName), 事業概要: c.summary || null, 従業員数: c.employees || null, 上場区分: LISTING[c.listing] || null, 所在地: c.address || c.pref || null, 公式サイト: c.website || null, 財務: latestFin(c) || null });
  const r = await askJson(`あなたは日本の新卒就職活動向けに企業研究を支援するアナリストです。Web検索で事実を確認したうえで、次の企業の VRIO 分析・SWOT 分析・5フォース分析を作成し、JSONで返してください。
対象企業: ${c.name}${c.cn ? `（法人番号 ${c.cn}）` : ""}
登録済みの情報（未確認を含む）: ${known}
厳守事項:
- 分析は判断材料であり、断定や優劣の決めつけをしない。就活生が面接や企業比較で使える具体性を持たせる。
- 根拠に使った事実（シェア、売上、製品、提携、規制など）には、実際に参照したページのURLを source_urls に入れる。確認できない事実は書かない。数値をでっち上げない。
- 同名の別企業と混同しない。情報が乏しい場合は項目数を減らし、summary でその旨を述べる。
- VRIO は企業の経営資源・能力を3〜5個挙げ、それぞれ V（経済的価値）・R（希少性）・I（模倣困難性）・O（組織）を true/false で判定し、理由を1〜2文で書く。
- SWOT は各2〜4項目。5フォースは各力を "高" "中" "低" で評価し理由を書く。
- 日本語。指定の JSON のみを返す。
返す JSON: {"summary": "全体の要約3〜4文", "vrio": [{"resource": "", "v": true, "r": true, "i": false, "o": true, "reason": "", "source_urls": []}], "swot": {"strengths": [{"text": "", "source_urls": []}], "weaknesses": [], "opportunities": [], "threats": []}, "five_forces": {"rivalry": {"level": "高|中|低", "reason": "", "source_urls": []}, "new_entrants": {}, "substitutes": {}, "supplier_power": {}, "buyer_power": {}}, "warnings": []}`);
  const urls = (a) => [...new Set((Array.isArray(a) ? a : []).filter(safeUrl))].slice(0, 5);
  const list = (a) => (Array.isArray(a) ? a : []).filter((x) => x?.text).slice(0, 6).map((x) => ({ text: String(x.text), source_urls: urls(x.source_urls) }));
  const sw = r?.swot || {}; const ff = r?.five_forces || {};
  const st = { at: nowIso(), gradYear: gy, summary: String(r?.summary || ""), warnings: (Array.isArray(r?.warnings) ? r.warnings : []).map(String),
    vrio: (Array.isArray(r?.vrio) ? r.vrio : []).filter((x) => x?.resource).slice(0, 6).map((x) => ({ resource: String(x.resource), v: x.v === true, r: x.r === true, i: x.i === true, o: x.o === true, reason: String(x.reason || ""), source_urls: urls(x.source_urls) })),
    swot: { strengths: list(sw.strengths), weaknesses: list(sw.weaknesses), opportunities: list(sw.opportunities), threats: list(sw.threats) },
    five: Object.fromEntries(FORCES.map(([k]) => { const f = ff[k] || {}; return [k, { level: LEVEL[f.level] ? f.level : null, reason: String(f.reason || ""), source_urls: urls(f.source_urls) }]; })) };
  const cur = company(id);
  const sources = [...(cur.sources || [])];
  for (const u of [...st.vrio, ...Object.values(st.swot).flat(), ...Object.values(st.five)].flatMap((x) => x.source_urls)) if (!sources.some((x) => x.url === u)) sources.push({ url: u, type: "third_party", at: nowIso(), note: "戦略分析で参照" });
  await save("companies", { ...cur, strategy: st, sources });
  return st;
}
async function startStrategy(id) {
  ui.busy["s-" + id] = true; scheduleRender();
  try { await runStrategy(id); toast("戦略分析を作成しました（AIによる分析・判断材料）"); }
  catch (e) { toast("失敗しました: " + e.message); }
  finally { delete ui.busy["s-" + id]; scheduleRender(); }
}
function tStrategy(c) {
  const st = c.strategy; const busy = ui.busy["s-" + c.id];
  const head = `<div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>VRIO・SWOT・5フォース分析</h2><p>Claude が Web 検索で事実を確認しながら作成する分析です。すべて「AIによる分析」で、根拠の事実には出典を付けます。面接準備や企業比較の材料としてご利用ください。</p></div><button class="btn pri sm" data-act="strategy" data-id="${esc(c.id)}" ${busy ? "disabled" : ""}>${busy ? "分析中…（1〜3分）" : st ? "作り直す" : "Claudeで分析する"}</button></div>
   ${st ? `<div class="bd"><div class="row" style="margin-bottom:8px">${badge("AIによる分析", "b-vi")}${badge("未確認", "b-am")}<span class="xs muted">作成 ${esc(st.at.slice(0, 10))}</span></div>${st.summary ? `<p class="small" style="margin:0">${esc(st.summary)}</p>` : ""}${st.warnings?.length ? `<div class="notice warn small" style="margin-top:8px">${esc(st.warnings.join(" / "))}</div>` : ""}</div>` : ""}</div>`;
  if (!st) return head + `<div class="card"><div class="empty">まだ分析していません。「Claudeで分析する」を押すと作成します。企業一覧からまとめて作成することもできます。</div></div>`;
  const yes = (b) => (b ? '<b style="color:var(--em-ink)">○</b>' : '<span class="muted">×</span>');
  const vrio = `<div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>VRIO分析</h2><p>V 経済的価値・R 希少性・I 模倣困難性・O 組織</p></div></div><div class="scroll"><table><thead><tr><th>経営資源・能力</th><th>V</th><th>R</th><th>I</th><th>O</th><th>結論</th><th style="min-width:240px">理由</th></tr></thead><tbody>${st.vrio.map((x) => { const [t, cl] = vrioResult(x); return `<tr><td><b>${esc(x.resource)}</b></td><td>${yes(x.v)}</td><td>${yes(x.r)}</td><td>${yes(x.i)}</td><td>${yes(x.o)}</td><td>${badge(t, cl)}</td><td class="small">${esc(x.reason)}<div class="xs">${srcLinks(x.source_urls)}</div></td></tr>`; }).join("") || `<tr><td colspan="7" class="muted">項目がありません</td></tr>`}</tbody></table></div></div>`;
  const q = (k, l, bg) => `<div style="background:${bg};border-radius:10px;padding:12px 14px"><h3 style="margin-bottom:6px">${l}</h3><ul style="margin:0;padding-left:18px">${st.swot[k].map((x) => `<li class="small" style="margin-bottom:6px">${esc(x.text)}<div class="xs">${srcLinks(x.source_urls)}</div></li>`).join("") || '<li class="small muted">—</li>'}</ul></div>`;
  const swot = `<div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>SWOT分析</h2><p>内部環境（強み・弱み）と外部環境（機会・脅威）</p></div></div><div class="bd grid g2">${q("strengths", "S 強み", "var(--em-soft)")}${q("weaknesses", "W 弱み", "var(--pink)")}${q("opportunities", "O 機会", "var(--blue-soft)")}${q("threats", "T 脅威", "var(--amber-soft)")}</div></div>`;
  const five = `<div class="card"><div class="hd"><div><h2>5フォース分析</h2><p>業界の収益性に影響する5つの力（バーが長いほど力が強い＝収益への圧力が大きい）</p></div></div><div class="bd"><ul class="list">${FORCES.map(([k, l]) => { const f = st.five[k] || {}; const n = LEVEL[f.level] || 0; return `<li><div class="row between"><b class="small">${l}</b>${f.level ? badge(f.level, n === 3 ? "b-red" : n === 2 ? "b-am" : "b-em") : badge("評価なし")}</div><div style="height:8px;background:var(--soft);border-radius:4px;margin:6px 0"><div style="height:8px;border-radius:0 4px 4px 0;background:var(--em);width:${(n / 3) * 100}%"></div></div><div class="small">${esc(f.reason || "")}</div><div class="xs">${srcLinks(f.source_urls)}</div></li>`; }).join("")}</ul></div></div>`;
  return head + vrio + swot + five;
}
function tAi(c) {
  const list = c.research || []; const selR = list.find((r) => r.id === ui.ai.rsel) || list[0];
  const busy = ui.busy["r-" + c.id];
  return `<div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>Claude による企業リサーチ</h2><p>Web検索で公式情報を優先して調べます。結果はすべて「未確認」から始まり、反映するまで企業情報は変わりません。</p></div></div><div class="bd grid g4">
   ${Object.entries(KIND).filter(([k]) => k !== "fill").map(([k, [l, d]]) => `<div class="kpi" style="display:flex;flex-direction:column;gap:8px"><b>${l}</b><span class="xs muted" style="flex:1">${d}</span><button class="btn ${k === "full" ? "pri" : ""} sm" data-act="research" data-id="${esc(c.id)}" data-k="${k}" ${busy ? "disabled" : ""}>${busy === k ? "調査中…（1〜3分）" : "実行"}</button></div>`).join("")}</div></div>
   ${selR ? `<div class="card"><div class="hd"><div><h2>${esc(KIND[selR.kind]?.[0] || "調査")}の結果</h2><p>実行日時 ${esc(selR.at.replace("T", " ").slice(0, 16))}</p></div><div class="row">${list.length > 1 ? `<select data-act="rsel" aria-label="調査履歴" style="width:auto">${list.map((r) => `<option value="${esc(r.id)}"${r.id === selR.id ? " selected" : ""}>${esc(r.at.slice(0, 10))} ${esc(KIND[r.kind]?.[0] || "")}</option>`).join("")}</select>` : ""}<button class="btn sm" data-act="ri-apply-empty" data-id="${esc(c.id)}" data-r="${esc(selR.id)}">未設定の項目に一括反映</button></div></div><div class="bd">${researchItems(c, selR)}</div></div>
   <p class="xs muted">AIの調査結果は推測を含む可能性があります。「事実情報」も出典で確認するまでは未確認として扱い、「AIによる分析」は判断材料の一つとしてご利用ください。</p>` : `<div class="card"><div class="empty">まだ調査していません</div></div>`}`;
}

/* ───────── views: compare ───────── */
function vCompare() {
  const ids = settings().compare.filter((id) => company(id)); const cs = ids.map(company); const gy = GY();
  const rows = [
    ["業界", (c) => esc((c.industries || []).map(indName).join("・") || "未確認")],
    ["所在地", (c) => esc(c.pref || "未確認")],
    ["従業員数", (c) => num(c.employees, "名")],
    ["資本金", (c) => yen(c.capital)],
    ["上場区分", (c) => LISTING[c.listing || "unknown"]],
    ["国内・外資", (c) => CAPTYPE[c.capType || "unknown"]],
    ["BtoB・BtoC", (c) => BIZ[c.biz || "unknown"]],
    [`${String(gy).slice(2)}卒採用状況`, (c) => recBadge(c)],
    ["初任給（月額）", (c) => { const r = recOf(c); return r?.salary ? `${yen(r.salary)}<div class="xs muted">${gy}卒${r.source ? " ・ " + link(r.source, "出典") : ""}</div>` : "未確認"; }],
    ["年間休日", (c) => { const r = recOf(c); return r?.holidays ? `${r.holidays}日<div class="xs muted">${gy}卒</div>` : "未確認"; }],
    ["平均年収", (c) => { const f = latestFin(c); return f?.avgSalary ? `${yen(f.avgSalary)}<div class="xs muted">${esc(f.fy)}${f.source ? " ・ " + link(f.source, "出典") : ""}</div>` : "未確認"; }],
    ["売上高", (c) => { const f = latestFin(c); return f?.revenue ? `${yen(f.revenue)}<div class="xs muted">${esc(f.fy)}${f.source ? " ・ " + link(f.source, "出典") : ""}</div>` : "未確認"; }],
    ["OpenWork 総合評価", (c) => (c.openwork?.score != null && c.openwork?.score !== "" ? `${Number(c.openwork.score).toFixed(2)}<div class="xs muted">本人確認 ${esc(c.openwork.checkedAt || "")}</div>` : "未記録")],
    ["残業（OpenWork）", (c) => (c.openwork?.overtime != null && c.openwork?.overtime !== "" ? `${c.openwork.overtime}時間/月` : "未記録")],
    ["持続的な競争優位（VRIO）", (c) => (c.strategy ? esc(c.strategy.vrio.filter((x) => x.v && x.r && x.i && x.o).map((x) => x.resource).join("、") || "該当なし") : "未分析")],
    ["選考状況", (c) => (c.app?.status ? esc(statusMap()[c.app.status]?.label || "") : "—")],
  ];
  const cands = companies().filter((c) => !ids.includes(c.id) && (c.favorite || c.app?.status)).slice(0, 30);
  return page("企業比較", `最大5社を並べて比較します。数値には年度と出典を表示し、ない場合は「未確認」とします。`, "", `
  <div class="card" style="margin-bottom:16px"><div class="bd row"><select id="cmp-add" aria-label="比較に追加する企業" style="flex:1;min-width:220px"><option value="">比較に追加する企業を選ぶ（${ids.length}/5）</option>${(cands.length ? cands : companies().filter((c) => !ids.includes(c.id)).slice(0, 200)).map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select><button class="btn pri" data-act="cmp-add" ${ids.length >= 5 ? "disabled" : ""}>追加</button>${ids.length ? `<button class="btn" data-act="cmp-clear">すべて外す</button>` : ""}</div></div>
  ${cs.length ? `<div class="card scroll"><table><thead><tr><th style="min-width:110px">項目</th>${cs.map((c) => `<th style="min-width:170px"><a href="#company-${esc(c.id)}">${esc(c.name)}</a> <button class="btn ghost sm" data-act="cmp-toggle" data-id="${esc(c.id)}" aria-label="外す">✕</button></th>`).join("")}</tr></thead><tbody>${rows.map(([l, fn]) => `<tr><th>${l}</th>${cs.map((c) => `<td>${fn(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<div class="card"><div class="empty">比較する企業がありません。企業詳細の「比較に追加」か、上の選択欄から追加してください。</div></div>`}`);
}

/* ───────── views: applications ───────── */
function vApps() {
  const mode = ui.apps.mode; const list = companies().filter((c) => c.app?.status); const sts = statuses();
  const kan = `<div class="kan">${sts.map((s) => { const cs = list.filter((c) => c.app.status === s.key); return `<div class="col" data-drop="${esc(s.key)}"><h3><span>${esc(s.label)}</span><span class="muted">${cs.length}</span></h3>${cs.map((c) => `<div class="kc" draggable="true" data-drag="${esc(c.id)}"><a href="#company-${esc(c.id)}">${esc(c.name)}</a>${c.app.nextDate || c.app.next ? `<div class="xs muted">次: ${esc(c.app.next || "")} ${c.app.nextDate ? dateJa(c.app.nextDate) : ""}</div>` : ""}<select data-act="app-status" data-id="${esc(c.id)}" aria-label="ステータス変更" style="min-height:32px;font-size:13px;margin-top:6px;padding:2px 6px">${sts.map((x) => `<option value="${esc(x.key)}"${x.key === s.key ? " selected" : ""}>${esc(x.label)}</option>`).join("")}</select></div>`).join("")}</div>`; }).join("")}</div>`;
  const sm = statusMap();
  const tbl = list.length ? `<div class="card"><table class="stack"><thead><tr><th>企業</th><th>ステータス</th><th>エントリー</th><th>ES提出</th><th>次のアクション</th><th>志望度</th></tr></thead><tbody>${list.sort((a, b) => sts.findIndex((s) => s.key === a.app.status) - sts.findIndex((s) => s.key === b.app.status)).map((c) => `<tr><td><a href="#company-${esc(c.id)}">${esc(c.name)}</a></td><td>${badge(sm[c.app.status]?.label || c.app.status, "b-vi")}</td><td>${c.app.entry ? dateJa(c.app.entry) : "—"}</td><td>${c.app.es ? dateJa(c.app.es) : "—"}</td><td>${esc(c.app.next || "")} ${c.app.nextDate ? dateJa(c.app.nextDate) : ""}</td><td>${{ 1: "高", 2: "中", 3: "低" }[c.app.priority] || "—"}</td></tr>`).join("")}</tbody></table></div>` : `<div class="card"><div class="empty">選考管理に企業がありません</div></div>`;
  const opts = companies().filter((c) => !c.app?.status).sort((a, b) => a.name.localeCompare(b.name, "ja")).slice(0, 500);
  return page("選考管理", "カードをドラッグするか、カード内の選択欄でステータスを変更できます。ステータスの名前や種類は設定画面で変えられます。", `<div class="seg"><button class="${mode === "kanban" ? "on" : ""}" data-act="apps-mode" data-m="kanban">カンバン</button><button class="${mode === "list" ? "on" : ""}" data-act="apps-mode" data-m="list">リスト</button></div>`, `
  <div class="card" style="margin-bottom:16px"><div class="bd row"><select id="app-add" aria-label="選考管理に追加する企業" style="flex:1;min-width:220px"><option value="">選考管理に追加する企業を選ぶ</option>${opts.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select><button class="btn pri" data-act="app-add">追加</button></div></div>
  ${mode === "kanban" ? kan : tbl}`);
}
async function setAppStatus(id, status) {
  const c = company(id); if (!c) return; const app = { ...(c.app || {}), status, changedAt: nowIso() };
  const cat = statusMap()[status]?.cat;
  if (cat !== "pre" && !app.entry) app.entry = ymd();
  if (status === "es_submitted" && !app.es) app.es = ymd();
  await save("companies", { ...c, app });
}

/* ───────── views: calendar & tasks ───────── */
function vCalendar() {
  const tab = ui.tab.cal || "cal";
  return page("カレンダー・タスク", "面接・説明会・締切などの予定と、やることを管理します。選考記録の日時もここに表示されます。", tab === "cal" ? `<button class="btn pri" data-act="ev-new">予定を追加</button>` : `<button class="btn pri" data-act="task-new">タスクを追加</button>`, `
  <div class="tabs"><button class="${tab === "cal" ? "on" : ""}" data-act="cal-tab" data-t="cal">カレンダー</button><button class="${tab === "task" ? "on" : ""}" data-act="cal-tab" data-t="task">タスク（${[...S.tasks.values()].filter((t) => !t.done).length}）</button></div>${tab === "cal" ? calendarView() : taskView()}`);
}
function calendarView() {
  const m = ui.cal.mode; const cur = parseYmd(ui.cal.cursor); const today = ymd();
  const evs = [...S.events.values()], tasks = [...S.tasks.values()].filter((t) => t.due && !t.done);
  const dayItems = (d) => [...evs.filter((e) => e.start.slice(0, 10) === d).sort((a, b) => a.start.localeCompare(b.start)).map((e) => `<button class="ev" style="background:${CALTYPE[e.type]?.[1] || "#3d4a44"}" data-act="ev-edit" data-id="${esc(e.id)}">${esc(timeOf(e.start))} ${esc(e.title)}</button>`), ...tasks.filter((t) => t.due === d).map((t) => `<button class="ev task" data-act="task-edit" data-id="${esc(t.id)}">☐ ${esc(t.title)}</button>`)].join("");
  let body = "", label = "";
  if (m === "month") {
    label = `${cur.getFullYear()}年${cur.getMonth() + 1}月`;
    const first = new Date(cur.getFullYear(), cur.getMonth(), 1); const start = new Date(first); start.setDate(1 - first.getDay());
    const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
    body = `<div class="cal">${WD.map((w) => `<div class="dh">${w}</div>`).join("")}${cells.map((d) => { const s = ymd(d); return `<div class="${d.getMonth() !== cur.getMonth() ? "out" : ""} ${s === today ? "today" : ""}" data-act="ev-new" data-d="${s}"><div class="d">${d.getDate()}</div>${dayItems(s)}</div>`; }).join("")}</div>`;
  } else if (m === "week") {
    const st = new Date(cur); st.setDate(cur.getDate() - cur.getDay());
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(st); d.setDate(st.getDate() + i); return ymd(d); });
    label = `${dateJa(days[0])} 〜 ${dateJa(days[6])}`;
    body = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr))">${days.map((d) => `<div class="card" style="${d === today ? "border-color:var(--em)" : ""}"><div class="hd" style="padding:8px 10px"><b class="small">${dateJa(d)}</b><button class="btn ghost sm" data-act="ev-new" data-d="${d}" aria-label="${d}に予定を追加">＋</button></div><div class="bd" style="padding:8px">${dayItems(d) || '<span class="xs muted">予定なし</span>'}</div></div>`).join("")}</div>`;
  } else {
    label = "今後の予定";
    const up = evs.filter((e) => e.start.slice(0, 10) >= addDays(today, -1)).sort((a, b) => a.start.localeCompare(b.start));
    body = up.length ? `<div class="card"><ul class="list" style="padding:0 16px">${up.map((e) => `<li class="row" style="flex-wrap:nowrap"><span style="width:6px;align-self:stretch;border-radius:3px;background:${CALTYPE[e.type]?.[1]}"></span><div style="width:7.5em" class="xs muted">${dateJa(e.start)}<br>${e.allDay ? "終日" : esc(timeOf(e.start))}</div><div style="flex:1"><button class="btn ghost sm" style="padding:0;min-height:0;font-weight:700" data-act="ev-edit" data-id="${esc(e.id)}">${esc(e.title)}</button><div class="xs muted">${CALTYPE[e.type]?.[0]}${e.companyId && company(e.companyId) ? " ・ " + esc(company(e.companyId).name) : ""}${e.location ? " ・ " + esc(e.location) : ""}</div></div>${badge(relDays(e.start), "b-bl")}</li>`).join("")}</ul></div>` : `<div class="card"><div class="empty">今後の予定はありません</div></div>`;
  }
  return `<div class="row between" style="margin-bottom:12px"><div class="row">${m !== "list" ? `<button class="btn sm" data-act="cal-move" data-d="-1" aria-label="前へ">‹</button><b>${esc(label)}</b><button class="btn sm" data-act="cal-move" data-d="1" aria-label="次へ">›</button><button class="btn sm" data-act="cal-today">今日</button>` : `<b>${label}</b>`}</div>
   <div class="seg"><button class="${m === "month" ? "on" : ""}" data-act="cal-mode" data-m="month">月</button><button class="${m === "week" ? "on" : ""}" data-act="cal-mode" data-m="week">週</button><button class="${m === "list" ? "on" : ""}" data-act="cal-mode" data-m="list">リスト</button></div></div>
   ${body}<div class="row xs muted" style="margin-top:10px">${Object.values(CALTYPE).map(([l, c]) => `<span class="row" style="gap:4px"><span style="width:10px;height:10px;border-radius:3px;background:${c}"></span>${l}</span>`).join("")}</div>`;
}
function evForm(e = {}, date) {
  const cs = companies().sort((a, b) => a.name.localeCompare(b.name, "ja")).slice(0, 800);
  modal(e.id ? "予定を編集" : "予定を追加", `<div class="fgrid"><div class="full">${field("タイトル *", "title", e.title, "text", "required")}</div>${sel("種類", "type", Object.fromEntries(Object.entries(CALTYPE).map(([k, v]) => [k, v[0]])), e.type || "interview")}
   ${field("開始", "start", e.start && e.start.length > 10 ? e.start : (e.start || date || ymd()) + "T10:00", "datetime-local", "required")}<label class="ck"><input type="checkbox" name="allDay" ${e.allDay ? "checked" : ""}>終日</label>
   ${sel("企業", "companyId", { "": "なし", ...Object.fromEntries(cs.map((c) => [c.id, c.name])) }, e.companyId || "")}${field("場所", "location", e.location)}${field("URL", "url", e.url, "url")}<div class="full">${area("メモ", "notes", e.notes, 2)}</div></div>`, async (v) => {
    if (!v.title.trim()) throw new Error("タイトルを入力してください");
    await save("events", { ...e, title: v.title.trim(), type: v.type, start: v.allDay ? v.start.slice(0, 10) : v.start, allDay: Boolean(v.allDay), companyId: v.companyId || null, location: v.location, url: safeUrl(v.url), notes: v.notes }); toast("保存しました");
  });
  if (e.id) $("#dlg-body .ft").insertAdjacentHTML("afterbegin", `<button type="button" class="btn danger" data-act="ev-del" data-id="${esc(e.id)}" style="margin-right:auto">削除</button>`);
}
function taskView() {
  const today = ymd(); const all = [...S.tasks.values()]; const showDone = ui.showDone;
  const open = all.filter((t) => !t.done);
  const groups = [["期限切れ", open.filter((t) => t.due && t.due < today)], ["今日", open.filter((t) => t.due === today)], ["今後", open.filter((t) => t.due && t.due > today)], ["期限なし", open.filter((t) => !t.due)]];
  if (showDone) groups.push(["完了", all.filter((t) => t.done)]);
  return `<form class="card" data-form="quick-task" style="margin-bottom:16px"><div class="bd row" style="flex-wrap:nowrap"><input type="text" name="title" id="qt" placeholder="タスクをすばやく追加（期限: 今日）" aria-label="タスク"><button class="btn pri" type="submit">追加</button></div></form>
  <label class="ck" style="margin-bottom:10px"><input type="checkbox" data-act="show-done" ${showDone ? "checked" : ""}>完了したタスクも表示</label>
  <div class="grid g2">${groups.filter(([, l]) => l.length).map(([g, l]) => `<div class="card"><div class="hd"><h2>${g}</h2><span class="muted small">${l.length}</span></div><div class="bd"><ul class="list">${l.sort((a, b) => String(a.due || "9").localeCompare(String(b.due || "9"))).map(taskRow).join("")}</ul></div></div>`).join("") || `<div class="card"><div class="empty">タスクはありません</div></div>`}</div>`;
}
function taskForm(t = {}) {
  const cs = companies().sort((a, b) => a.name.localeCompare(b.name, "ja")).slice(0, 800);
  modal(t.id ? "タスクを編集" : "タスクを追加", `<div class="fgrid"><div class="full">${field("タスク *", "title", t.title, "text", "required")}</div>${field("期限", "due", t.due, "date")}${sel("優先度", "priority", { high: "高", medium: "中", low: "低" }, t.priority || "medium")}
  ${field("カテゴリ", "category", t.category, "text", 'list="task-cats"')}<datalist id="task-cats">${["ES", "企業研究", "自己分析", "面接対策", "Webテスト", "連絡", "その他"].map((x) => `<option value="${x}">`).join("")}</datalist>
  ${sel("企業", "companyId", { "": "なし", ...Object.fromEntries(cs.map((c) => [c.id, c.name])) }, t.companyId || "")}<div class="full">${area("メモ", "notes", t.notes, 2)}</div></div>`, async (v) => {
    if (!v.title.trim()) throw new Error("タスクを入力してください");
    await save("tasks", { ...t, title: v.title.trim(), due: v.due || null, priority: v.priority, category: v.category, companyId: v.companyId || null, notes: v.notes, done: t.done || false }); toast("保存しました");
  });
  if (t.id) $("#dlg-body .ft").insertAdjacentHTML("afterbegin", `<button type="button" class="btn danger" data-act="task-del" data-id="${esc(t.id)}" style="margin-right:auto">削除</button>`);
}

/* ───────── views: assistant ───────── */
const barList = (obj, nameFn, unit = "社") => {
  const e = Object.entries(obj).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); const max = Math.max(1, ...e.map((x) => x[1]));
  return e.length ? `<div class="bars">${e.map(([k, v]) => `<div class="bar"><span>${esc(nameFn(k))}</span><div class="t" style="width:${(v / max) * 100}%"></div><span class="n">${v}${unit}</span></div>`).join("")}</div>` : `<div class="empty">まだデータがありません</div>`;
};
function vAssistant() {
  const tab = ui.tab.as || "analytics";
  return page("AIアシスタント・就活分析", "就活全体を可視化し、判断材料としての提案を行います。推薦は強制しません。", "", `<div class="tabs"><button class="${tab === "analytics" ? "on" : ""}" data-act="as-tab" data-t="analytics">就活分析</button><button class="${tab === "chat" ? "on" : ""}" data-act="as-tab" data-t="chat">Claudeに相談</button></div>${tab === "analytics" ? analytics() : chat()}`);
}
function analytics() {
  const ex = ui.exSample !== false; const st = stats(ex); const hasSample = companies().some((c) => c.isSample);
  const pass = Object.entries(st.pass);
  const topApp = Object.entries(st.apps).sort((a, b) => b[1] - a[1])[0];
  return `${hasSample ? `<label class="ck" style="margin-bottom:12px"><input type="checkbox" data-act="ex-sample" ${ex ? "checked" : ""}>サンプル（架空）データを集計から除外</label>` : ""}
  <div class="grid g4" style="margin-bottom:16px"><div class="kpi em"><div class="l">管理中の企業</div><div class="v num">${st.total}</div></div><div class="kpi"><div class="l">エントリー済み</div><div class="v num">${st.entered}</div></div><div class="kpi"><div class="l">選考中 / 内定</div><div class="v num">${st.active} / ${st.offer}</div></div><div class="kpi pk"><div class="l">企業研究の進捗</div><div class="v num">${st.tracked ? Math.round((st.researched / st.tracked) * 100) + "%" : "—"}</div><div class="xs">応募・お気に入り ${st.tracked}社中 ${st.researched}社をAI調査済み</div></div></div>
  <div class="grid g2" style="margin-bottom:16px">
   <div class="card"><div class="hd"><div><h2>業界別 企業閲覧数</h2><p>企業詳細を開いた回数（大分類）</p></div></div><div class="bd">${barList(st.views, indName, "回")}</div></div>
   <div class="card"><div class="hd"><div><h2>業界別 応募数</h2><p>エントリー済み以降</p></div></div><div class="bd">${barList(st.apps, indName)}</div></div>
   <div class="card"><div class="hd"><h2>企業規模別 応募数</h2></div><div class="bd">${barList(st.bySize, (k) => SIZE_S[k])}</div></div>
   <div class="card"><div class="hd"><div><h2>選考進捗</h2><p>ステータス別の企業数</p></div></div><div class="bd">${barList(Object.fromEntries(st.byStatus.map((s) => [s.label, s.n])), (k) => k)}</div></div>
  </div>
  <div class="grid g3" style="margin-bottom:16px">
   <div class="card"><div class="hd"><div><h2>選考通過率</h2><p>結果が記録された選考から算出</p></div></div><div class="bd">${pass.length ? `<table><thead><tr><th>種類</th><th class="r">通過</th><th class="r">不通過</th><th class="r">通過率</th></tr></thead><tbody>${pass.map(([k, v]) => `<tr><td>${esc(EVTYPE[k] || k)}</td><td class="r num">${v.passed}</td><td class="r num">${v.failed}</td><td class="r num"><b>${Math.round((v.passed / (v.passed + v.failed)) * 100)}%</b></td></tr>`).join("")}</tbody></table>` : `<div class="empty">結果が記録された選考はまだありません</div>`}</div></div>
   <div class="card"><div class="hd"><div><h2>未探索の業界</h2><p>まだ企業を閲覧していない大分類</p></div></div><div class="bd row">${st.unexplored.map((u) => `<a class="bd-" style="text-decoration:none" href="#industry-${u.id}">${esc(u.name)}</a>`).join("") || `<span class="small muted">すべての業界を閲覧済みです</span>`}</div></div>
   <div class="card"><div class="hd"><h2>応募企業の偏り</h2></div><div class="bd small">${st.entered ? `<p style="margin-top:0">応募 ${st.entered}社のうち最多の業界は <b>${esc(indName(topApp?.[0]))}</b>（${topApp?.[1]}社・${Math.round(((topApp?.[1] || 0) / st.entered) * 100)}%）です。</p><p class="xs muted">応募している大分類: ${Object.keys(st.apps).length} / ${TOPS.length} 業界</p>` : `<span class="muted">まだ応募がありません</span>`}</div></div>
  </div>${suggestBox(st)}`;
}
function chat() {
  return `<div class="card chat"><div class="msgs" id="msgs">${ui.chat.length ? ui.chat.map((m) => `<div class="msg ${m.role === "user" ? "u" : "a"}">${esc(m.content)}${m.sources?.length ? `<div class="xs" style="margin-top:6px">出典: ${m.sources.map((s) => link(s.url, s.title)).join(" ・ ")}</div>` : ""}</div>`).join("") : `<div class="empty">登録データ（応募状況・予定・タスクなど）を踏まえて相談できます。<div class="row" style="justify-content:center;margin-top:10px">${["今週やるべきことを整理して", "選考中の企業の面接準備で確認すべき点は？", "まだ見ていない業界の調べ方を教えて"].map((x) => `<button class="btn sm" data-act="chat-ex" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div></div>`}${ui.busy.chat ? `<div class="xs muted">Claudeが回答を作成中…</div>` : ""}</div>
  <form data-form="chat" style="border-top:1px solid var(--line);padding:10px"><div class="row" style="flex-wrap:nowrap;align-items:flex-end"><textarea name="q" id="chat-q" rows="2" placeholder="相談内容を入力" aria-label="メッセージ"></textarea><button class="btn pri" type="submit" ${ui.busy.chat ? "disabled" : ""}>送信</button></div>
  <div class="row between xs muted" style="margin-top:6px"><label class="ck" style="font-size:12px"><input type="checkbox" name="web">Web検索を使う（出典付き）</label><button type="button" class="btn ghost sm" data-act="chat-clear">会話をクリア</button></div></form></div>`;
}
function chatContext() {
  const st = stats(); const sm = statusMap(); const u = upcoming(14);
  return JSON.stringify({ gradYear: GY(), counts: { companies: st.total, entered: st.entered, active: st.active, offers: st.offer },
    applications: companies().filter((c) => c.app?.status).slice(0, 60).map((c) => ({ company: c.name, status: sm[c.app.status]?.label, next: c.app.next || null })),
    favorites: companies().filter((c) => c.favorite).slice(0, 40).map((c) => c.name),
    upcoming: u.interviews.slice(0, 10).map((e) => ({ title: e.title, at: e.start })), deadlines: u.deadlines.slice(0, 10).map((d) => ({ company: company(d.cid)?.name, date: d.date })),
    tasksDue: u.dueTasks.slice(0, 10).map((t) => t.title), unexploredIndustries: st.unexplored.map((x) => x.name) });
}

/* ───────── views: settings ───────── */
function vSettings() {
  const s = settings(); const imp = ui.imp || {};
  const nSample = companies().filter((c) => c.isSample).length;
  return page("設定・データ管理", "保存先の確認、データの取り込み・バックアップ、選考ステータスの編集ができます。", "", `
  <div class="grid g2" style="margin-bottom:16px">
   <div class="card"><div class="hd"><h2>保存先</h2></div><div class="bd small">${S.mode === "cloud" ? `<p style="margin-top:0">${badge("Claude に保存", "b-em")} このアーティファクトのあなた専用の保存領域に保存しています。他の閲覧者からは見えません。claude.ai にログインすれば、どの端末でも同じデータを使えます。</p>` : `<div class="notice warn">このブラウザ内にだけ保存しています（Claude の保存領域を使えない表示環境です）。ブラウザのデータ削除で消える可能性があるため、定期的にバックアップしてください。</div>`}</div></div>
   <div class="card"><div class="hd"><h2>基本設定</h2></div><div class="bd fgrid">${sel("卒業年度", "gy", Object.fromEntries([2027, 2028, 2029, 2030, 2031].map((y) => [y, `${String(y).slice(2)}卒（${y}年卒業）`])), s.gradYear, 'data-act="set-gy"')}<div class="xs muted">採用情報・ダッシュボード・Claudeへの依頼はこの年度を基準にします。</div><div class="full"><label class="ck"><input type="checkbox" data-act="set-auto" ${s.autoFill === false ? "" : "checked"}>企業ページを開いたら、空欄を Claude で自動的に埋める</label><div class="xs muted">出典のある値だけを空欄に入れ、入力済みの値は変えません。同じ企業は${AUTO_DAYS}日に1回まで・同時に1社ずつ実行し、あなたの Claude の利用枠を使います。</div></div></div></div>
  </div>
  <div class="card" style="margin-bottom:16px" id="import-card"><div class="hd"><div><h2>企業データの一括取込</h2><p>ご自身で入手した公開データファイルを取り込みます（スクレイピングは行いません）</p></div></div><div class="bd stack">
   <div class="seg"><button class="${(imp.kind || "edinet") === "edinet" ? "on" : ""}" data-act="imp-kind" data-k="edinet">EDINETコードリスト（金融庁）</button><button class="${imp.kind === "generic" ? "on" : ""}" data-act="imp-kind" data-k="generic">汎用CSV</button></div>
   ${(imp.kind || "edinet") === "edinet" ? `<div class="small"><p style="margin-top:0">EDINET の「EDINETコードリスト」には、有価証券報告書などの提出会社（上場企業と一部の非上場企業）約1万社が含まれます。</p><ol style="margin:0;padding-left:20px"><li>${link("https://disclosure2dl.edinet-fsa.go.jp/searchdocument/codelist/Edinetcode.zip", "Edinetcode.zip をダウンロード")}（開けない場合は EDINET の「ダウンロード」→「EDINETコードリスト」）</li><li>ZIP を展開し、<code>EdinetcodeDlInfo.csv</code> を下で選択（Shift_JIS のままで大丈夫です）</li></ol><label class="ck" style="margin-top:8px"><input type="checkbox" data-act="imp-listed" ${imp.listedOnly ? "checked" : ""}>上場企業のみ</label></div>`
    : `<div class="small"><p style="margin-top:0">1行目に列名がある CSV を取り込みます。必須は「企業名」列のみ。使える列: 企業名, 法人番号, 公式サイト, 所在地, 従業員数, 資本金, 設立, 代表者, 業種, 事業概要</p><button class="btn sm" data-act="copy-template">テンプレート（列名）をコピー</button></div>`}
   <input type="file" accept=".csv,text/csv" id="imp-file" aria-label="CSVファイル">
   ${imp.error ? `<div class="notice warn">${esc(imp.error)}</div>` : ""}
   ${imp.rows ? importPreview(imp) : ""}
   ${imp.result ? `<div class="notice em">${esc(imp.result)}</div>` : ""}
  </div></div>
  ${fillCard()}
  <div class="grid g2" style="margin-bottom:16px">
   <div class="card"><div class="hd"><div><h2>バックアップ</h2><p>全データを JSON で書き出し・復元。復元は追加のみで既存データは消しません。</p></div></div><div class="bd row"><button class="btn" data-act="backup">書き出す</button><label class="btn" style="cursor:pointer">復元する<input type="file" accept=".json,application/json" id="restore-file" hidden></label></div></div>
   <div class="card"><div class="hd"><div><h2>サンプルデータ</h2><p>操作を試すための架空データ。企業名に【サンプル】が付き、実データと区別されます。</p></div></div><div class="bd row"><span class="small muted">現在 ${nSample}社</span><button class="btn sm" data-act="seed" ${nSample ? "disabled" : ""}>追加する</button><button class="btn sm danger" data-act="unseed" ${nSample ? "" : "disabled"}>削除する</button></div></div>
  </div>
  <div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>選考ステータス</h2><p>名前の変更・追加・削除ができます（削除したステータスの企業は「興味あり」に移ります）</p></div><button class="btn sm" data-act="st-add">追加</button></div><div class="bd"><ul class="list">${statuses().map((x, i) => `<li class="row" style="flex-wrap:nowrap"><input type="text" value="${esc(x.label)}" data-act="st-label" data-i="${i}" aria-label="ステータス名" style="flex:1"><select data-act="st-cat" data-i="${i}" aria-label="区分" style="width:auto">${Object.entries(CAT).map(([k, v]) => `<option value="${k}"${x.cat === k ? " selected" : ""}>${v}</option>`).join("")}</select><button class="btn ghost sm" data-act="st-del" data-i="${i}" aria-label="削除" ${statuses().length <= 2 ? "disabled" : ""}>✕</button></li>`).join("")}</ul></div></div>
  <div class="card"><div class="hd"><div><h2>すべてのデータを削除</h2><p>企業・選考・予定・タスク・設定をすべて削除します。元に戻せません。</p></div><button class="btn danger sm" data-act="wipe">削除する</button></div></div>`);
}
// 企業が少ない業界を、Claude の Web 検索で見つけた実在企業（出典付き）で補う
const leafIndustries = () => IND.filter((i) => i.parent);
function industryCountsLeaf() { const n = {}; for (const c of companies()) for (const i of c.industries || []) n[i] = (n[i] || 0) + 1; return n; }
function fillCard() {
  const f = ui.fill ||= { min: 10, per: 5 }; const cnt = industryCountsLeaf();
  const thin = leafIndustries().filter((i) => (cnt[i.id] || 0) < f.min);
  return `<div class="card" style="margin-bottom:16px"><div class="hd"><div><h2>企業が少ない業界を補う（Claude）</h2><p>EDINET に載らない業界（病院・学校・団体など）や件数の少ない業界について、Claude が Web 検索で実在の企業・団体を探し、出典付きで追加します。</p></div></div><div class="bd stack">
   <div class="row small">登録企業が <select data-act="fill-min" aria-label="しきい値" style="width:auto">${[3, 5, 10, 20, 30].map((n) => `<option value="${n}"${n === f.min ? " selected" : ""}>${n}社</option>`).join("")}</select> 未満の業界に、1業界あたり最大 <select data-act="fill-per" aria-label="追加数" style="width:auto">${[3, 5, 8, 10].map((n) => `<option value="${n}"${n === f.per ? " selected" : ""}>${n}社</option>`).join("")}</select> 追加</div>
   ${thin.length ? `<div class="row">${thin.map((i) => `<span class="bd-">${esc(i.name)} ${cnt[i.id] || 0}</span>`).join("")}</div>` : `<div class="notice em">すべての業界に ${f.min}社以上あります。</div>`}
   <div class="xs muted">知名度の高い企業に偏らないよう、中堅・中小・地方の企業を含めるよう指示します。出典URLのない候補は追加しません。追加した企業は「AI探索」として記録され、採用状況は「採用情報未確認」です。1業界につき30秒〜1分ほどかかり、あなたの Claude の利用枠を使います。</div>
   ${f.log?.length ? `<ul class="list small">${f.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}
   <div class="row">${f.running ? `<button class="btn" data-act="fill-stop">${f.stopping ? "停止します…" : "停止"}</button><span class="small muted">${esc(f.progress || "")}</span>` : `<button class="btn pri" data-act="fill-run" ${thin.length ? "" : "disabled"}>${thin.length}業界をClaudeで補う</button>`}</div>
  </div></div>`;
}
async function runFill() {
  const f = ui.fill; const cnt = industryCountsLeaf();
  const thin = leafIndustries().filter((i) => (cnt[i.id] || 0) < f.min);
  f.running = true; f.stopping = false; f.log = []; let added = 0;
  for (let k = 0; k < thin.length && !f.stopping; k++) {
    const ind = thin[k]; f.progress = `${k + 1} / ${thin.length}：${ind.name} を調査中…（追加 ${added}社）`; render();
    const have = companies().filter((c) => (c.industries || []).includes(ind.id)).map((c) => c.name).slice(0, 60);
    const need = Math.min(f.per, f.min - (cnt[ind.id] || 0));
    try {
      const r = await askJson(`あなたは日本の新卒就職活動向けの企業リサーチャーです。Web検索で、日本の「${ind.name}」（大分類: ${indName(ind.parent)}）に該当する実在の企業・法人・団体を最大${need}件挙げてください。
業界の説明: ${ind.overview}
条件:
- 実在が確認できたものだけ。公式サイトや公的機関のページなど、実際に参照したページのURLを source_urls に必ず入れる。確認できなければ挙げない。
- 知名度・規模の大きい組織に偏らず、中堅・中小・地方の組織も含める。地域もばらけさせる。
- 新卒採用を行っている可能性がある組織を優先するが、採用状況は判断しない。
- 次の組織は登録済みなので除く: ${have.join("、") || "なし"}
- 架空の組織や推測の情報を作らない。不明な項目は空文字。
返す JSON: {"companies": [{"name": "正式名称", "corporate_number": "13桁または空文字", "website": "https://...", "prefecture": "都道府県名", "summary": "事業内容1〜2文", "source_urls": ["https://..."]}]}`);
      let n = 0;
      for (const x of Array.isArray(r?.companies) ? r.companies : []) {
        const urls = (x?.source_urls || []).filter(safeUrl); const name = String(x?.name || "").trim();
        if (!name || !urls.length) continue;
        const cn = /^\d{13}$/.test(x?.corporate_number || "") ? x.corporate_number : null;
        const ex = findCompany(name, cn);
        if (ex) { if (!(ex.industries || []).includes(ind.id)) await save("companies", { ...ex, industries: [...(ex.industries || []), ind.id].slice(0, 3) }); continue; }
        await save("companies", { name, cn, website: safeUrl(x.website), pref: PREFS.includes(x.prefecture) ? x.prefecture : "", industries: [ind.id], summary: String(x.summary || ""), origin: "ai_discovery", sourceNote: "Claude が Web 検索で見つけた企業（情報は未確認。出典を確認してください）", sources: urls.map((u) => ({ url: u, type: "third_party", at: nowIso(), note: "Claudeによる業界補完で参照" })) });
        n++; added++;
      }
      f.log.unshift(`${ind.name}: ${n}社を追加`);
    } catch (e) {
      f.log.unshift(`${ind.name}: 失敗（${e.message}）`);
      if (/上限|rate|許可|できません/.test(e.message)) break;
    }
  }
  f.running = false; f.progress = ""; f.log.unshift(`完了: 合計 ${added}社を追加しました（すべて未確認）`); render();
}
function importPreview(imp) {
  const { rows, inds, skipped } = imp; const per = imp.per || 100; const bal = imp.balance !== false;
  const groups = new Map(); rows.forEach((r, i) => { const g = inds[i] ? indName(inds[i]) : r.industryLabel || "未分類"; (groups.get(g) || groups.set(g, []).get(g)).push(i); });
  const pick = []; const gl = [];
  for (const [g, idx] of groups) { const ch = bal ? [...idx].sort((a, b) => hash32(rows[a].name) - hash32(rows[b].name)).slice(0, per) : idx; pick.push(...ch); gl.push([g, idx.length, ch.length]); }
  gl.sort((a, b) => b[1] - a[1]); imp.pick = pick; const max = Math.max(1, ...gl.map((x) => x[2]));
  return `<div class="card"><div class="bd stack"><div class="small"><b>${esc(imp.fileName)}</b>: ファイル内 ${rows.length.toLocaleString()}件${skipped ? `（対象外 ${skipped.toLocaleString()}件を除外済み）` : ""} → 取込対象 <b>${pick.length.toLocaleString()}</b>件</div>
   <div class="notice"><label class="ck"><input type="checkbox" data-act="imp-bal" ${bal ? "checked" : ""}>業界ごとの件数をそろえる（特定の業界に偏らないようにする）</label>${bal ? `<div class="row small" style="margin-top:6px">各業界から最大 <select data-act="imp-per" aria-label="業界ごとの上限" style="width:auto">${[20, 50, 100, 200, 500].map((n) => `<option value="${n}"${n === per ? " selected" : ""}>${n}社</option>`).join("")}</select></div><div class="xs muted">企業名から機械的に決まる順番で選ぶため、規模・知名度・五十音に左右されません。上限を増やして同じファイルを再度取り込むと続きが追加されます。</div>` : ""}</div>
   <div><div class="xs muted" style="margin-bottom:6px">業界別の件数（${gl.length}業界）</div><div style="max-height:260px;overflow:auto"><table><thead><tr><th>業界</th><th class="r">ファイル内</th><th class="r">取込</th><th style="width:35%"></th></tr></thead><tbody>${gl.map(([g, t, n]) => `<tr><td>${esc(g)}</td><td class="r num muted">${t.toLocaleString()}</td><td class="r num"><b>${n.toLocaleString()}</b></td><td><div style="height:8px;border-radius:0 4px 4px 0;background:var(--em);width:${(n / max) * 100}%"></div></td></tr>`).join("")}</tbody></table></div></div>
   <div class="xs muted">登録済みの企業（法人番号または企業名が一致）は重複としてスキップします。採用状況は「採用情報未確認」として扱います。EDINET には病院・学校・官公庁や小規模企業はほとんど含まれません。${S.mode === "cloud" ? "1件ずつ保存するため、1,000件で数分かかります。" : ""}</div>
   <div class="row"><button class="btn pri" data-act="imp-run" ${ui.busy.imp || !pick.length ? "disabled" : ""}>${ui.busy.imp ? `取込中… ${esc(ui.busy.imp)}` : `${pick.length.toLocaleString()}件を取り込む`}</button></div></div></div>`;
}

/* ───────── CSV ───────── */
function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
async function readText(file) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^\uFEFF/, ""); } catch { return new TextDecoder("shift_jis").decode(buf); }
}
const norm = (s) => String(s).normalize("NFKC").replace(/[\s　]/g, "");
function parseImport(text, kind, listedOnly) {
  const rows = parseCsv(text);
  const must = kind === "edinet" ? ["EDINETコード", "提出者名"] : ["企業名"];
  const hi = rows.slice(0, 5).findIndex((r) => must.every((m) => r.map(norm).some((c) => c.includes(m))));
  if (hi < 0) throw new Error(kind === "edinet" ? "EDINETコードリストの形式ではありません（「EDINETコード」「提出者名」列が見つかりません）" : "「企業名」列が見つかりません");
  const h = rows[hi].map(norm); const col = (n) => h.findIndex((x) => x === norm(n));
  const out = [], inds = []; let skipped = 0; const today = ymd();
  for (const r of rows.slice(hi + 1)) {
    if (kind === "edinet") {
      const name = (r[col("提出者名")] || "").replace(/　/g, " ").replace(/\s+/g, " ").trim(), kindV = r[col("提出者種別")]?.trim() || "", ind = r[col("提出者業種")]?.trim() || "", listed = (r[col("上場区分")] || "").trim() === "上場";
      if (!name || !ind || ind.includes("法人・組合") || !(kindV.startsWith("内国法人") || kindV.startsWith("外国法人")) || (listedOnly && !listed)) { skipped++; continue; }
      const cn = (r[col("提出者法人番号")] || "").replace(/\D/g, ""); const cap = Number((r[col("資本金")] || "").replace(/[^\d.]/g, "")); const addr = r[col("所在地")]?.trim() || "";
      out.push({ name, kana: r[col("提出者名（ヨミ）")]?.trim() || "", cn: cn.length === 13 ? cn : null, id: "edinet-" + (r[col("EDINETコード")] || "").trim(), edinet: r[col("EDINETコード")]?.trim(), address: addr, pref: prefOf(addr), capital: cap > 0 ? Math.round(cap * 1e6) : null, listing: listed ? "listed_other" : "unlisted", capType: kindV.startsWith("外国法人") ? "foreign" : "domestic", industryLabel: ind, origin: "edinet_csv", sourceNote: `EDINETコードリスト（金融庁）より取込 ${today}。資本金は百万円単位の公表値を換算。業界は提出者業種「${ind}」と社名から自動推定（違っていれば編集で直せます）。` });
      inds.push(edinetIndustry(ind, name));
    } else {
      const g = (n) => (col(n) >= 0 ? r[col(n)]?.trim() || "" : "");
      const name = g("企業名"); if (!name) { skipped++; continue; }
      const cn = g("法人番号").replace(/\D/g, ""); const emp = toInt(g("従業員数")); const ind = g("業種");
      out.push({ name, cn: cn.length === 13 ? cn : null, website: safeUrl(g("公式サイト")), address: g("所在地"), pref: prefOf(g("所在地")), employees: emp, size: sizeOf(emp), capital: toInt(g("資本金")), founded: g("設立"), rep: g("代表者"), industryLabel: ind, summary: g("事業概要"), origin: "csv", sourceNote: `CSV取込 ${today}` });
      inds.push(IMAP[ind] ? ind : guessIndustry(ind));
    }
  }
  return { rows: out, inds, skipped };
}

/* ───────── sample data ───────── */
const SAMPLES = [
  ["【サンプル】みなと精密工業株式会社", "静岡県", 420, "mfg-precision", "btob", "unlisted", "医療機器向けの微細加工部品を製造する設定。", "open", 232000, 122, "es_submitted"],
  ["【サンプル】あおば化成株式会社", "大阪府", 1800, "mfg-chemical", "btob", "prime", "電子材料用の機能性樹脂を開発する設定。", "open", 255000, 125, "interview1"],
  ["【サンプル】クラウドリーフ株式会社", "東京都", 260, "ict-software", "btob", "growth", "中小企業向けの会計SaaSを提供する設定。", "planned", 300000, 125, "interested"],
  ["【サンプル】ひかり物流サービス株式会社", "愛知県", 3100, "log-warehouse", "btob", "standard", "製造業向けの3PLを展開する設定。", "unknown", null, null, null],
  ["【サンプル】Northfield Japan合同会社", "東京都", 150, "mfg-electronics", "btob", "unlisted", "産業用センサーの日本法人という設定（外資系）。", "closed", 280000, 128, null],
  ["【サンプル】さくら地域銀行株式会社", "宮城県", 2400, "fin-bank", "both", "prime", "地域企業の事業承継支援に注力する地方銀行という設定。", "open", 225000, 121, "entered"],
  ["【サンプル】ゆうなぎエナジー株式会社", "福岡県", 380, "en-renewable", "btob", "unlisted", "地域の太陽光・小水力発電を運営する設定。", "open", 240000, 120, "researching"],
  ["【サンプル】こもれび教育株式会社", "京都府", 90, "edu-edtech", "btoc", "unlisted", "中高生向けの学習アプリを開発する設定。", "planned", 230000, 123, null],
];
async function seed() {
  const gy = GY(); const list = [];
  const at = (d, h) => `${addDays(ymd(), d)}T${pad(h)}:00`;
  for (const [name, pref, emp, ind, biz, listing, summary, st, sal, hol, app] of SAMPLES) {
    const id = uid();
    const c = { id, name, pref, address: pref + "（架空）", employees: emp, size: sizeOf(emp), industries: [ind], biz, listing, capType: name.includes("Northfield") ? "foreign" : "domestic", summary: "架空の企業です。" + summary, origin: "sample", isSample: true, favorite: Boolean(app), recruitment: { [gy]: { status: st, salary: sal, holidays: hol, deadline: st === "open" ? addDays(ymd(), 5 + list.length * 3) : null, checkedAt: nowIso() } } };
    if (app) c.app = { status: app, changedAt: nowIso(), entry: ["pre"].includes(statusMap()[app]?.cat) ? null : addDays(ymd(), -10), events: [] };
    list.push(c);
  }
  list[1].app.events.push({ id: uid(), type: "interview", stage: "一次", at: at(3, 10), result: "pending" });
  list[0].financials = [{ id: uid(), fy: "2025年3月期", revenue: 9.8e9, op: 8.2e8, avgSalary: 5.6e6, source: null }];
  await bulkSave("companies", list);
  await save("events", { title: "[サンプル] あおば化成 一次面接", type: "interview", start: at(3, 10), companyId: list[1].id, selEventId: list[1].app.events[0].id, notes: "[サンプル]", isSample: true });
  await save("events", { title: "[サンプル] クラウドリーフ 会社説明会", type: "briefing", start: at(7, 14), companyId: list[2].id, notes: "[サンプル]", isSample: true });
  await save("tasks", { title: "[サンプル] あおば化成 一次面接の準備", due: ymd(), priority: "high", companyId: list[1].id, category: "面接対策", notes: "[サンプル]", isSample: true });
  await save("tasks", { title: "[サンプル] 自己PRを400字にまとめる", due: addDays(ymd(), 2), priority: "medium", category: "ES", notes: "[サンプル]", isSample: true });
  toast("サンプルデータを追加しました（架空・設定から一括削除できます）");
}
async function unseed() {
  const ids = new Set(companies().filter((c) => c.isSample).map((c) => c.id));
  for (const id of ids) await remove("companies", id);
  for (const t of [...S.tasks.values()]) if (t.isSample || (t.companyId && ids.has(t.companyId))) await remove("tasks", t.id);
  for (const e of [...S.events.values()]) if (e.isSample || (e.companyId && ids.has(e.companyId))) await remove("events", e.id);
  await saveSettings({ compare: settings().compare.filter((x) => !ids.has(x)) });
  toast(`サンプル企業 ${ids.size}社を削除しました`);
}

/* ───────── actions ───────── */
// 空欄を埋める：空欄の項目だけを Claude に調べさせ、出典URLのある事実だけを空欄に反映する（既存の値は上書きしない）
async function fillBlanks(id) {
  const c0 = company(id); if (!c0) return { filled: 0, found: 0, blank: 0 };
  const keys = missingKeys(c0); if (!keys.length) return { filled: 0, found: 0, blank: 0 };
  const r = await runResearch(c0, "fill", keys);
  let c = structuredClone(company(id)); let filled = 0;
  r.items.forEach((it, i) => {
    if (!applicable(it) || !keys.includes(it.key) || !(isBlank(c, it.key) || it.key.startsWith("financial."))) return;
    const o = applyItem(c, it); if (!o) return;
    c = o; const rr = c.research.find((x) => x.id === r.id); if (rr) rr.items[i].applied = true; filled++;
  });
  if (filled) await save("companies", c);
  return { filled, found: r.items.length, blank: keys.length, rid: r.id };
}
// 企業ページを開いたときの自動補完（同じ企業は14日に1回まで・同時に1社だけ・上限に達したらこのセッションでは止める）
const AUTO_DAYS = 14;
function maybeAutoFill(id) {
  if (settings().autoFill === false || ui.autoOff || ui.autoRunning) return;
  ui.autoTried ||= new Set(); if (ui.autoTried.has(id)) return;
  const c = company(id); if (!c || ui.busy["r-" + id]) return;
  if (c.autoFillAt && Date.now() - Date.parse(c.autoFillAt) < AUTO_DAYS * 864e5) return;
  if (!missingKeys(c).length) return;
  ui.autoTried.add(id);
  setTimeout(async () => { if (!(await getSample())) return; if (location.hash.slice(1) === "company-" + id) startFill(id, true); }, 600);
}
async function startFill(id, auto = false) {
  ui.busy["r-" + id] = "fill"; if (auto) ui.autoRunning = true; scheduleRender();
  try {
    const res = await fillBlanks(id);
    if (auto) { const c = company(id); if (c) await save("companies", { ...c, autoFillAt: nowIso() }); }
    if (!res.blank) { if (!auto) toast("空欄の項目はありません"); }
    else { ui.ai.rsel = res.rid; toast(`空欄 ${res.blank}項目のうち ${res.filled}項目を出典付きで埋めました${res.found > res.filled ? `（出典のない・形式の合わない ${res.found - res.filled}件はAI分析タブに未確認で保存）` : ""}`); }
  } catch (e) {
    toast((auto ? "空欄の自動補完に失敗しました: " : "失敗しました: ") + e.message);
    if (auto && /上限|許可|できません/.test(e.message)) ui.autoOff = true;
  }
  finally { delete ui.busy["r-" + id]; if (auto) ui.autoRunning = false; scheduleRender(); }
}
async function runBulkFill(ids) {
  const task = ui.db.task || "fill";
  const b = ui.bulk = { running: true, stop: false, total: ids.length, done: 0, filled: 0, log: [] }; render();
  for (const id of ids) {
    if (b.stop) break; const c = company(id); if (!c) { b.done++; continue; }
    b.current = c.name; render();
    try {
      if (task === "strategy") { await runStrategy(id); b.filled++; b.log.unshift(`${c.name}: 戦略分析を作成`); }
      else { const r = await fillBlanks(id); b.filled += r.filled; b.log.unshift(`${c.name}: ${r.blank ? `${r.filled} / ${r.blank}項目を埋めました` : "空欄なし"}`); }
    }
    catch (e) { b.log.unshift(`${c.name}: 失敗（${e.message}）`); if (/上限|許可|できません/.test(e.message)) { b.done++; break; } }
    b.done++; b.log = b.log.slice(0, 30);
  }
  b.running = false; b.current = ""; b.log.unshift(task === "strategy" ? `完了: ${b.filled}社の戦略分析を作成しました` : `完了: ${b.done}社を処理し、合計 ${b.filled}項目を埋めました`); render();
}
function bulkTargets() {
  const d = ui.db; const scope = d.fillScope || "sel";
  if (scope === "sel") return [...d.sel].filter((id) => company(id));
  if (scope === "tracked") return companies().filter((c) => c.favorite || c.app?.status).map((c) => c.id);
  return dbList().slice(0, 50).map((c) => c.id);
}
async function startResearch(id, kind) {
  ui.busy["r-" + id] = kind; scheduleRender();
  try { const r = await runResearch(company(id), kind); ui.ai.rsel = r.id; ui.tab.company = "ai"; toast(`${KIND[kind][0]}が完了しました（${r.items.length}件・すべて未確認）`); }
  catch (e) { toast("調査に失敗しました: " + e.message); }
  finally { delete ui.busy["r-" + id]; scheduleRender(); }
}
async function updateResearchItem(cid, rid, i, fn) {
  const c = structuredClone(company(cid)); const r = c.research.find((x) => x.id === rid); if (!r?.items[i]) return; fn(r.items[i], c); await save("companies", c);
}
const ACT = {
  "close-modal": () => closeModal(),
  "retry-writes": () => retryWrites(),
  "fill-run": () => runFill(),
  "fill-stop": () => { ui.fill.stopping = true; render(); },
  page: (d) => { ui[d.key].page = Math.max(0, (ui[d.key].page || 0) + Number(d.d)); render(); scrollTo(0, 0); },
  fav: async (d) => { const c = company(d.id); await save("companies", { ...c, favorite: !c.favorite }); },
  "ex-mode": (d) => { ui.explore.mode = d.m; ui.explore.page = 0; render(); },
  "ex-ind": (d) => { ui.explore.ind = d.id; ui.explore.page = 0; render(); },
  "rand-draw": () => { ui.explore.rand.seed = Date.now(); render(); },
  "ind-mode": (d) => { ui.tab.ind = d.m; render(); },
  "new-company": (d, e) => { e?.preventDefault(); companyForm({}, d.ind ? { industries: [d.ind] } : {}); },
  "edit-company": (d) => companyForm(company(d.id)),
  "del-company": async (d) => { const c = company(d.id); if (!(await confirmBox(`「${c.name}」と関連する選考・メモ・AI調査を削除します。`))) return; for (const e of [...S.events.values()]) if (e.companyId === c.id) await remove("events", e.id); for (const t of [...S.tasks.values()]) if (t.companyId === c.id) await save("tasks", { ...t, companyId: null }); await saveSettings({ compare: settings().compare.filter((x) => x !== c.id) }); await remove("companies", c.id); location.hash = "companies"; toast("削除しました"); },
  ctab: (d) => { ui.tab.company = d.t; render(); },
  entry: async (d) => { await setAppStatus(d.id, "interested"); toast("選考管理に追加しました"); },
  "cmp-toggle": async (d) => { const cur = settings().compare; if (cur.includes(d.id)) await saveSettings({ compare: cur.filter((x) => x !== d.id) }); else if (cur.length >= 5) toast("比較できるのは最大5社です"); else { await saveSettings({ compare: [...cur, d.id] }); toast("比較に追加しました"); } },
  "cmp-add": async () => { const id = $("#cmp-add").value; if (id) await ACT["cmp-toggle"]({ id }); },
  "cmp-clear": () => saveSettings({ compare: [] }),
  "note-del": async (d) => { const c = company(d.id); await save("companies", { ...c, notes: (c.notes || []).filter((n) => n.id !== d.n) }); },
  "rel-new": (d) => modal("関連企業を追加", `<div class="fgrid">${field("企業名 *", "name", "", "text", "required")}${sel("関係", "type", REL, "competitor")}${field("出典URL", "url", "", "url")}<div class="full">${field("メモ", "note")}</div></div>`, async (v) => { const c = company(d.id); await save("companies", { ...c, relations: [...(c.relations || []), { id: uid(), name: v.name.trim(), type: v.type, url: safeUrl(v.url), note: v.note, verified: Boolean(safeUrl(v.url)) }] }); }),
  "rel-verify": async (d) => { const c = company(d.id); await save("companies", { ...c, relations: c.relations.map((r) => (r.id === d.r ? { ...r, verified: !r.verified } : r)) }); },
  "rel-del": async (d) => { const c = company(d.id); await save("companies", { ...c, relations: c.relations.filter((r) => r.id !== d.r) }); },
  "peek-cand": (d) => peekCompany(ui.ai.discover.companies[Number(d.i)]),
  "peek-rel": (d) => { const r = (company(d.id)?.relations || []).find((x) => x.id === d.r); if (r) peekCompany({ name: r.name, rel: REL[r.type], note: r.note, urls: r.url ? [r.url] : [], verified: r.verified }); },
  "fav-ind": async (d) => { const f = favInds(); const on = f.includes(d.id); await saveSettings({ favInd: on ? f.filter((x) => x !== d.id) : [...f, d.id] }); toast(on ? `「${indName(d.id)}」をお気に入りから外しました` : `「${indName(d.id)}」をお気に入りに登録しました。サイドバーからすぐ開けます`); },
  "rel-add": (d) => companyForm({}, { name: d.name }),
  "fin-new": (d) => finForm(company(d.id)),
  "fin-edit": (d) => finForm(company(d.id), company(d.id).financials.find((f) => f.id === d.f)),
  "fin-del": async (d) => { const c = company(d.id); await save("companies", { ...c, financials: c.financials.filter((f) => f.id !== d.f) }); closeModal(); },
  "rec-year": (d) => { ui.recYear = Number(d.y); render(); },
  "sev-new": (d) => sevForm(company(d.id)),
  "sev-edit": (d) => sevForm(company(d.id), company(d.id).app.events.find((e) => e.id === d.e)),
  "sev-del": async (d) => { const c = company(d.id); await save("companies", { ...c, app: { ...c.app, events: c.app.events.filter((e) => e.id !== d.e) } }); const l = [...S.events.values()].find((x) => x.selEventId === d.e); if (l) await remove("events", l.id); closeModal(); },
  research: (d) => startResearch(d.id, d.k),
  "fill-blanks": (d) => startFill(d.id),
  strategy: (d) => startStrategy(d.id),
  "bulk-fill": () => { const ids = bulkTargets(); if (!ids.length) return toast("対象の企業がありません"); runBulkFill(ids); },
  "bulk-stop": () => { if (ui.bulk) ui.bulk.stop = true; render(); },
  "ri-verify": (d) => updateResearchItem(d.id, d.r, Number(d.i), (it) => { it.verified = !it.verified; }),
  "ri-apply": async (d) => { const c = company(d.id); const it = c.research.find((x) => x.id === d.r).items[Number(d.i)]; const o = applyItem(c, it); if (!o) return toast("この値は反映できませんでした（形式または年度が不足）"); o.research = o.research.map((r) => (r.id === d.r ? { ...r, items: r.items.map((x, j) => (j === Number(d.i) ? { ...x, applied: true } : x)) } : r)); await save("companies", o); toast("企業情報に反映しました"); },
  "ri-apply-empty": async (d) => {
    let c = structuredClone(company(d.id)); const r = c.research.find((x) => x.id === d.r); let n = 0;
    r.items.forEach((it, i) => { if (applicable(it) && !it.applied && (isBlank(c, it.key) || it.key.startsWith("financial."))) { const o = applyItem(c, it); if (o) { c = o; c.research.find((x) => x.id === d.r).items[i].applied = true; n++; } } });
    await save("companies", c); toast(n ? `${n}件を反映しました` : "反映できる未設定の項目はありませんでした");
  },
  "ai-add": async (d) => { const x = ui.ai.discover.companies[Number(d.i)]; const o = await save("companies", { name: x.name, cn: x.cn, website: safeUrl(x.website), pref: x.pref || "", industries: x.industry && IMAP[x.industry] ? [x.industry] : [], summary: x.summary, origin: "ai_discovery", sources: (x.urls || []).map((u) => ({ url: u, type: "third_party", at: nowIso(), note: "AI企業探索で参照" })) }); toast("登録しました（情報は未確認です）"); void o; },
  "ai-suggest": async () => {
    ui.busy.suggest = true; render();
    try { const st = stats(); const r = await askJson(`あなたは新卒就職活動のアドバイザーです。集計データから、利用者が検討できる行動提案を3〜5個、各1〜2文で示してください。押し付けず「〜という選択肢があります」の語調。特定企業への応募を強く勧めない。知名度や規模で企業の優劣をつけない。データにない事実を作らない。
集計: ${JSON.stringify({ ...st, unexplored: st.unexplored.map((x) => x.name), views: Object.fromEntries(Object.entries(st.views).map(([k, v]) => [indName(k), v])), apps: Object.fromEntries(Object.entries(st.apps).map(([k, v]) => [indName(k), v])) })}
ルールベースの提案（重複しないこと）: ${ruleSuggestions(st).join(" / ")}
返す JSON: {"suggestions": ["..."]}`, { web: false }); ui.ai.suggest = (r?.suggestions || []).map(String).slice(0, 6); }
    catch (e) { toast(e.message); } finally { ui.busy.suggest = false; render(); }
  },
  "ind-ai": async (d) => {
    ui.busy.ind = true; render();
    try { const ind = IMAP[d.id]; const r = await askJson(`あなたは日本の新卒就職活動向けの業界アナリストです。Web検索で日本国内の「${ind.name}」${ind.parent ? `（大分類: ${indName(ind.parent)}）` : ""}業界を調べ、JSONで返してください。
key は次から: industry.market_size（市場規模。公的統計・業界団体・調査会社の公表値、年度必須）, industry.growth, industry.trends, industry.challenges, industry.players（大手だけでなく特色ある中堅企業も）, industry.jobs, industry.regulation, industry.outlook（nature=analysis）
${FACT_RULES}
返す JSON: {"summary": "3〜5文", "facts": [{"key","label","value","fiscal_year","nature","source_urls":[],"source_type","source_updated_at"}]}`);
      const items = (Array.isArray(r?.facts) ? r.facts : []).filter((f) => f?.value).map((f) => { const urls = (f.source_urls || []).filter(safeUrl); const fact = f.nature === "fact" && urls.length; return { key: String(f.key), label: String(f.label || f.key), value: String(f.value), fiscal_year: f.fiscal_year || null, nature: fact ? "fact" : "analysis", source_urls: urls, source_type: fact ? f.source_type : "ai", source_updated_at: f.source_updated_at || null, verified: false }; });
      await save("indres", { id: d.id, at: nowIso(), summary: String(r?.summary || ""), items }); toast("業界リサーチを保存しました"); }
    catch (e) { toast(e.message); } finally { ui.busy.ind = false; render(); }
  },
  "app-add": async () => { const id = $("#app-add").value; if (id) { await setAppStatus(id, "interested"); toast("追加しました"); } },
  "apps-mode": (d) => { ui.apps.mode = d.m; render(); },
  "cal-tab": (d) => { ui.tab.cal = d.t; render(); },
  "cal-mode": (d) => { ui.cal.mode = d.m; render(); },
  "cal-move": (d) => { const c = parseYmd(ui.cal.cursor); if (ui.cal.mode === "month") c.setMonth(c.getMonth() + Number(d.d)); else c.setDate(c.getDate() + 7 * Number(d.d)); ui.cal.cursor = ymd(c); render(); },
  "cal-today": () => { ui.cal.cursor = ymd(); render(); },
  "ev-new": (d, e) => { if (e.target.closest(".ev")) return; evForm({}, d.d); },
  "ev-edit": (d) => evForm(S.events.get(d.id)),
  "ev-del": async (d) => { await remove("events", d.id); closeModal(); },
  "task-new": () => taskForm(),
  "task-edit": (d) => taskForm(S.tasks.get(d.id)),
  "task-del": async (d) => { await remove("tasks", d.id); closeModal(); },
  "as-tab": (d) => { ui.tab.as = d.t; render(); },
  "chat-ex": (d) => FORMS.chat({ q: d.q }),
  "chat-clear": () => { ui.chat = []; render(); },
  "imp-kind": (d) => { ui.imp = { kind: d.k }; render(); },
  "imp-run": async () => {
    const imp = ui.imp; const keysCn = new Set(companies().map((c) => c.cn).filter(Boolean)); const keysN = new Set(companies().filter((c) => !c.cn).map((c) => nameKey(c.name)));
    const list = []; let dup = 0; const seen = new Set();
    for (const i of imp.pick) { const r = imp.rows[i]; const k = r.cn ? "c" + r.cn : "n" + nameKey(r.name); if ((r.cn && keysCn.has(r.cn)) || (!r.cn && keysN.has(nameKey(r.name))) || seen.has(k)) { dup++; continue; } seen.add(k); list.push({ ...r, industries: imp.inds[i] ? [imp.inds[i]] : [] }); }
    const total = list.length; ui.busy.imp = `0 / ${total}`; render();
    try { await bulkSave("companies", list, (n) => { ui.busy.imp = `${n} / ${total}`; const b = $('[data-act="imp-run"]'); if (b) b.textContent = `取込中… ${n} / ${total}`; }); ui.imp = { kind: imp.kind, result: `取込完了: 追加 ${total.toLocaleString()}件 / 重複スキップ ${dup.toLocaleString()}件` }; }
    catch (e) { ui.imp.error = e.message; } finally { ui.busy.imp = null; render(); }
  },
  "copy-template": async () => { try { await navigator.clipboard.writeText("企業名,法人番号,公式サイト,所在地,従業員数,資本金,設立,代表者,業種,事業概要\n"); toast("コピーしました。表計算ソフトに貼り付けて使えます"); } catch { toast("コピーできませんでした"); } },
  backup: async () => {
    const data = JSON.stringify({ app: "my-career-os-artifact", version: 1, exportedAt: nowIso(), data: Object.fromEntries(COLS.map((c) => [c, [...S[c].values()]])) }, null, 1);
    const name = `career-os-backup-${ymd()}.json`;
    try { const dl = await window.claude?.use?.("downloads"); if (dl) { await dl.save({ filename: name, data }); toast("書き出しました"); return; } } catch (e) { if (e?.code === "declined" || e?.code === "cancelled") return; }
    try { await navigator.clipboard.writeText(data); toast("ダウンロードできない環境のため、内容をクリップボードにコピーしました"); } catch { toast("書き出せませんでした"); }
  },
  seed: async () => { await seed(); },
  unseed: async () => { if (await confirmBox("サンプル（架空）の企業と関連する予定・タスクを削除します。実データは削除されません。")) await unseed(); },
  "st-add": () => saveSettings({ statuses: [...statuses(), { key: "custom_" + Date.now().toString(36), label: "新しいステータス", cat: "active" }] }),
  "st-del": async (d) => { const sts = statuses(); const x = sts[Number(d.i)]; if (!(await confirmBox(`ステータス「${x.label}」を削除します。該当する企業は「興味あり」に移ります。`))) return; for (const c of companies()) if (c.app?.status === x.key) await save("companies", { ...c, app: { ...c.app, status: "interested" } }); await saveSettings({ statuses: sts.filter((_, i) => i !== Number(d.i)) }); },
  wipe: async () => { if (!(await confirmBox("すべてのデータ（企業・選考・予定・タスク・設定）を削除します。元に戻せません。", "すべて削除"))) return; for (const c of COLS) for (const id of [...S[c].keys()]) await remove(c, id); toast("すべて削除しました"); },
};
const CHANGE = {
  "rand-opt": (d, e) => { ui.explore.rand[d.k] = e.target.checked; render(); },
  "rand-ind": (d, e) => { ui.explore.rand.ind = e.target.value; render(); },
  "rel-pick": (d, e) => { ui.explore.relId = e.target.value; render(); },
  "db-origin": (d, e) => { ui.db.origin = e.target.value; ui.db.page = 0; render(); },
  "db-sort": (d, e) => { ui.db.sort = e.target.value; render(); },
  "db-fav": (d, e) => { ui.db.fav = e.target.checked; ui.db.page = 0; render(); },
  "db-sel": (d, e) => { e.target.checked ? ui.db.sel.add(d.id) : ui.db.sel.delete(d.id); render(); },
  "task-done": async (d, e) => { const t = S.tasks.get(d.id); await save("tasks", { ...t, done: e.target.checked, doneAt: e.target.checked ? nowIso() : null }); },
  "show-done": (d, e) => { ui.showDone = e.target.checked; render(); },
  "app-status": async (d, e) => { await setAppStatus(d.id, e.target.value); },
  rsel: (d, e) => { ui.ai.rsel = e.target.value; render(); },
  "ex-sample": (d, e) => { ui.exSample = e.target.checked; render(); },
  "set-gy": async (d, e) => { await saveSettings({ gradYear: Number(e.target.value) }); toast("卒業年度を変更しました"); },
  "imp-listed": (d, e) => { ui.imp.listedOnly = e.target.checked; if (ui.imp.text) loadImport(); else render(); },
  "db-sel-page": (d, e) => { const d2 = ui.db; const list = dbList(); const p = Math.min(d2.page, Math.max(0, Math.ceil(list.length / 50) - 1)); for (const c of list.slice(p * 50, p * 50 + 50)) e.target.checked ? d2.sel.add(c.id) : d2.sel.delete(c.id); render(); },
  "set-auto": async (d, e) => { await saveSettings({ autoFill: e.target.checked }); toast(e.target.checked ? "自動補完をオンにしました" : "自動補完をオフにしました"); },
  "bulk-task": (d, e) => { ui.db.task = e.target.value; render(); },
  "fill-scope": (d, e) => { ui.db.fillScope = e.target.value; render(); },
  "fill-min": (d, e) => { ui.fill.min = Number(e.target.value); render(); },
  "fill-per": (d, e) => { ui.fill.per = Number(e.target.value); render(); },
  "imp-bal": (d, e) => { ui.imp.balance = e.target.checked; render(); },
  "imp-per": (d, e) => { ui.imp.per = Number(e.target.value); render(); },
  "st-label": async (d, e) => { const sts = structuredClone(statuses()); sts[Number(d.i)].label = e.target.value.trim() || sts[Number(d.i)].label; await saveSettings({ statuses: sts }); },
  "st-cat": async (d, e) => { const sts = structuredClone(statuses()); sts[Number(d.i)].cat = e.target.value; await saveSettings({ statuses: sts }); },
};
ACT["db-bulk-del"] = async () => { const n = ui.db.sel.size; if (!(await confirmBox(`選択した${n}社を削除します。`))) return; for (const id of ui.db.sel) await remove("companies", id); ui.db.sel.clear(); toast(`${n}社を削除しました`); };
function loadImport() {
  const imp = ui.imp;
  try { Object.assign(imp, parseImport(imp.text, imp.kind || "edinet", imp.listedOnly), { error: null, result: null }); }
  catch (e) { Object.assign(imp, { rows: null, error: e.message }); }
  render();
}
const FORMS = {
  explore: (v, form) => {
    const fd = new FormData(form); ui.explore.f = { q: v.q, industry: v.industry, pref: v.pref, loc: v.loc, job: v.job, minSalary: toInt(v.minSalary), minAvg: toInt(v.minAvg), minHol: toInt(v.minHol), listing: v.listing, capType: v.capType, biz: v.biz, sort: v.sort || (v.q ? "relevance" : "balanced"), sizes: fd.getAll("sizes"), rec: fd.getAll("rec"), fav: Boolean(v.fav), unviewed: Boolean(v.unviewed), noSample: Boolean(v.noSample) };
    ui.explore.open = $("#ex-more")?.open; ui.explore.page = 0; document.activeElement?.blur(); render();
  },
  note: async (v, form) => { if (!v.body?.trim()) return; const c = company(form.dataset.id); form.reset(); document.activeElement?.blur(); await save("companies", { ...c, notes: [{ id: uid(), body: v.body.trim(), at: nowIso() }, ...(c.notes || [])] }); },
  recruit: async (v, form) => {
    const c = company(form.dataset.id); const y = Number(form.dataset.y);
    const r = { ...(c.recruitment?.[y] || {}), status: v.status, salary: toInt(v.salary), holidays: toInt(v.holidays), deadline: v.deadline || null, jobs: split(v.jobs), locations: split(v.locations), entryUrl: safeUrl(v.entryUrl), flow: String(v.flow || "").split(/→|->|>/).map((s) => s.trim()).filter(Boolean), benefits: v.benefits, notes: v.notes, source: safeUrl(v.source), checkedAt: nowIso() };
    document.activeElement?.blur(); await save("companies", { ...c, recruitment: { ...(c.recruitment || {}), [y]: r } }); toast("採用情報を保存しました");
  },
  app: async (v, form) => {
    const c = company(form.dataset.id); document.activeElement?.blur();
    if (!v.status) { const { app, ...rest } = c; void app; await save("companies", rest); toast("選考管理から外しました"); return; }
    const changed = c.app?.status !== v.status;
    await save("companies", { ...c, app: { ...(c.app || {}), status: v.status, priority: v.priority ? Number(v.priority) : null, entry: v.entry || null, es: v.es || null, next: v.next, nextDate: v.nextDate || null, url: safeUrl(v.url), contact: v.contact, reflection: v.reflection, changedAt: changed ? nowIso() : c.app?.changedAt } }); toast("保存しました");
  },
  openwork: async (v, form) => {
    const c = company(form.dataset.id); const num = (x) => (x === "" || x == null ? null : Number(x));
    const o = { score: num(v.ow_score), salary: toInt(v.ow_salary), overtime: num(v.ow_overtime), paidLeave: num(v.ow_paidLeave), reviews: toInt(v.ow_reviews), url: safeUrl(v.ow_url), checkedAt: v.ow_checkedAt || null, memo: v.ow_memo || "" };
    if (o.score != null && (o.score < 0 || o.score > 5)) return toast("総合評価は0〜5で入力してください");
    document.activeElement?.blur(); await save("companies", { ...c, openwork: o }); toast("OpenWorkの記録を保存しました");
  },
  "quick-task": async (v, form) => { if (!v.title?.trim()) return; form.reset(); document.activeElement?.blur(); await save("tasks", { title: v.title.trim(), due: ymd(), priority: "medium", done: false }); requestAnimationFrame(() => requestAnimationFrame(() => $("#qt")?.focus())); },
  "ai-discover": async (v) => {
    const q = (v.q || "").trim(); if (!q) return toast("条件を入力してください"); ui.ai.discoverQ = q; ui.busy.discover = true; document.activeElement?.blur(); render();
    try {
      const web = Boolean(v.web);
      const r = await askJson(`あなたは日本の新卒就職活動の企業探索アシスタントです。利用者の条件を検索条件に変換${web ? "し、さらに Web検索で条件に合う実在の日本企業を最大10社挙げて" : "して"}ください。
${web ? "知名度・広告露出の大きい企業に偏らず、中堅・中小・BtoB企業も積極的に含める。実在が確認できた企業のみ、出典URL付きで挙げる。採用状況は判断しない。" : "companies は空配列にする。"}
業界ID: ${IND.map((i) => i.id + "=" + i.name).join(", ")}
都道府県は正式名（例: 大阪府）。
利用者の条件: ${q}
返す JSON: {"interpretation": "解釈1〜2文", "filters": {"q": "キーワードまたは空文字", "industry": "業界IDまたは空文字", "pref": "都道府県または空文字", "sizes": ["large|mid|small"], "biz": "btob|btoc|空文字", "capType": "domestic|foreign|空文字", "listing": "listed|unlisted|空文字"}, "companies": [{"name","corporate_number","website","prefecture","industry":"業界ID","summary","reason","source_urls":[]}]}`, { web });
      const f = r?.filters || {};
      ui.ai.discover = { interpretation: String(r?.interpretation || ""), industry: IMAP[f.industry] ? f.industry : "", filters: { q: f.q || "", industry: IMAP[f.industry] ? f.industry : "", pref: PREFS.includes(f.pref) ? f.pref : "", sizes: (f.sizes || []).filter((x) => SIZE[x]), biz: BIZ[f.biz] ? f.biz : "", capType: CAPTYPE[f.capType] ? f.capType : "", listing: ["listed", "unlisted"].includes(f.listing) ? f.listing : "", sort: f.q ? "relevance" : "balanced" },
        companies: (Array.isArray(r?.companies) ? r.companies : []).map((x) => ({ name: String(x?.name || ""), cn: /^\d{13}$/.test(x?.corporate_number || "") ? x.corporate_number : null, website: safeUrl(x?.website), pref: PREFS.includes(x?.prefecture) ? x.prefecture : "", industry: IMAP[x?.industry] ? x.industry : "", summary: String(x?.summary || ""), reason: String(x?.reason || ""), urls: (x?.source_urls || []).filter(safeUrl) })).filter((x) => x.name && x.urls.length) };
      ui.explore.page = 0;
    } catch (e) { toast(e.message); } finally { ui.busy.discover = false; render(); }
  },
  chat: async (v) => {
    const q = (v.q || "").trim(); if (!q || ui.busy.chat) return;
    ui.chat.push({ role: "user", content: q }); ui.busy.chat = true; document.activeElement?.blur(); render();
    try {
      const sample = await getSample(); if (!sample) throw new Error("この画面では Claude に質問できません（claude.ai で開いてください）");
      const sys = `あなたは「MY CAREER OS」の就活アシスタントです。${GY()}年卒の利用者の就職活動を支援します。登録データ（JSON）を踏まえて具体的に答え、データにないことは推測と明示します。企業の採用状況・待遇・業績などの事実は、確認できた場合のみ出典付きで述べ、確認できなければ「未確認」と伝えます。押し付けず判断材料と選択肢を示し、知名度で企業の優劣をつけません。簡潔に答え、Markdown記法は最小限にします。\n登録データ: ${chatContext()}\n\n`;
      const msgs = ui.chat.slice(-12).map((m, i, a) => ({ role: m.role, content: i === a.length - 1 ? sys + m.content : m.content }));
      while (msgs.length && msgs[0].role !== "user") msgs.shift();
      const r = await sample(msgs, { cache: false, webSearch: Boolean(v.web) && Boolean(SAMPLE_LIMITS?.webSearch) });
      ui.chat.push({ role: "assistant", content: r.text || "（回答を生成できませんでした）", sources: (r.sources || []).filter((s) => safeUrl(s.url)) });
    } catch (e) { ui.chat.push({ role: "assistant", content: "エラー: " + (e?.code === "rate_limited" ? "利用上限に達しました。少し時間をおいてください。" : e?.message || e) }); }
    finally { ui.busy.chat = false; render(); setTimeout(() => { const m = $("#msgs"); if (m) m.scrollTop = m.scrollHeight; }, 0); }
  },
};
// サンドボックス内でもアプリ内リンク（#〜）が確実に画面遷移するように、ハッシュを直接切り替える
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a || a.dataset.act || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const h = a.getAttribute("href").slice(1); if (!h) return; e.preventDefault();
  if (!$("#ov").hidden) closeModal();
  if (location.hash.slice(1) === h) render(); else location.hash = h;
  scrollTo(0, 0);
});
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  if (el.tagName === "SELECT" || (el.tagName === "INPUT" && el.type !== "button")) return;
  const fn = ACT[el.dataset.act]; if (!fn) return;
  if (el.tagName === "A") e.preventDefault();
  Promise.resolve(fn(el.dataset, e)).catch((er) => toast(er.message || String(er)));
});
document.addEventListener("change", async (e) => {
  const el = e.target;
  if (el.id === "imp-file" && el.files[0]) { ui.imp ||= {}; ui.imp.fileName = el.files[0].name; ui.imp.text = await readText(el.files[0]); loadImport(); return; }
  if (el.id === "restore-file" && el.files[0]) {
    try {
      const j = JSON.parse(await el.files[0].text()); if (j.app !== "my-career-os-artifact" || !j.data) throw new Error("MY CAREER OS（Artifact版）のバックアップではありません");
      let n = 0, sk = 0;
      for (const c of COLS) { const list = (j.data[c] || []).filter((o) => o?.id && (c === "meta" || !S[c].has(o.id)) ? true : (sk++, false)); n += list.length; await bulkSave(c, list); }
      toast(`復元しました: 追加 ${n}件 / 既存のためスキップ ${sk}件`);
    } catch (er) { toast(er.message); } finally { el.value = ""; }
    return;
  }
  const fn = CHANGE[el.dataset.act]; if (fn) Promise.resolve(fn(el.dataset, e)).catch((er) => toast(er.message || String(er)));
});
// 企業DBの絞り込み欄は入力中も結果を更新し、フォーカスとカーソル位置を戻す
document.addEventListener("input", (e) => {
  if (e.target.id !== "db-q") return;
  ui.db.q = e.target.value; ui.db.page = 0; clearTimeout(ui.dbT);
  ui.dbT = setTimeout(() => { const pos = e.target.selectionStart; e.target.blur(); render(); const q = $("#db-q"); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 250);
});
function afterRender() {
  // カンバンのドラッグ&ドロップ
  $$("[data-drag]").forEach((el) => el.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", el.dataset.drag); }));
  $$("[data-drop]").forEach((col) => {
    col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("over"); });
    col.addEventListener("dragleave", () => col.classList.remove("over"));
    col.addEventListener("drop", (e) => { e.preventDefault(); col.classList.remove("over"); const id = e.dataTransfer.getData("text/plain"); if (id && company(id)?.app?.status !== col.dataset.drop) setAppStatus(id, col.dataset.drop); });
  });
}

/* ───────── boot ───────── */
render();
initStore().then(() => { render(); getSample(); });
}
