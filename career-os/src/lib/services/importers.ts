"use client";
// 企業データの一括取込: EDINET コードリスト (金融庁公開の CSV) と汎用 CSV。
// どちらも利用者が自分で入手したファイルを取り込む方式で、スクレイピングは行わない。
import { getRepo } from "../repo";
import { companyNameKey } from "../defaults";
import { parseCsv } from "../csv";
import { prefectureFromAddress, sizeFromEmployees } from "../constants";
import { guessIndustryId, INDUSTRY_MAP } from "../industries-data";
import type { Company } from "../types";

export interface ImportPreview {
  kind: "edinet" | "generic";
  rows: Partial<Company>[];
  industryByIndex: (string | null)[];
  skippedInvalid: number;
  header: string[];
}

export interface ImportResult {
  inserted: number;
  duplicates: number;
  failed: number;
  errors: string[];
}

const norm = (s: string) => s.replace(/[\s　]/g, "").replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

function findHeader(rows: string[][], must: string[]): number {
  for (let i = 0; i < Math.min(rows.length, 5); i++) {
    const h = rows[i].map(norm);
    if (must.every((m) => h.some((c) => c.includes(m)))) return i;
  }
  return -1;
}

export function parseEdinetCodeList(text: string, opts: { listedOnly: boolean }): ImportPreview {
  const rows = parseCsv(text);
  const hi = findHeader(rows, ["EDINETコード", "提出者名"]);
  if (hi < 0) throw new Error("EDINETコードリストの形式ではありません（「EDINETコード」「提出者名」列が見つかりません）");
  const header = rows[hi].map(norm);
  const col = (name: string) => header.findIndex((h) => h === norm(name));
  const c = {
    code: col("EDINETコード"), kind: col("提出者種別"), listed: col("上場区分"), capital: col("資本金"),
    name: col("提出者名"), en: col("提出者名（英字）"), kana: col("提出者名（ヨミ）"), addr: col("所在地"),
    ind: col("提出者業種"), sec: col("証券コード"), cn: col("提出者法人番号"),
  };
  const out: Partial<Company>[] = [];
  const inds: (string | null)[] = [];
  let skipped = 0;
  const today = new Date().toISOString().slice(0, 10);
  for (const r of rows.slice(hi + 1)) {
    const name = r[c.name]?.trim();
    const kind = r[c.kind]?.trim() ?? "";
    const indLabel = r[c.ind]?.trim() ?? "";
    const listed = (r[c.listed] ?? "").trim() === "上場";
    if (!name || !indLabel || !(kind.startsWith("内国法人") || kind.startsWith("外国法人"))) { skipped++; continue; }
    if (opts.listedOnly && !listed) { skipped++; continue; }
    const cn = (r[c.cn] ?? "").replace(/\D/g, "");
    const capM = Number((r[c.capital] ?? "").replace(/[^\d.]/g, ""));
    const addr = r[c.addr]?.trim() || null;
    out.push({
      name,
      name_kana: r[c.kana]?.trim() || null,
      name_en: r[c.en]?.trim() || null,
      edinet_code: r[c.code]?.trim() || null,
      securities_code: r[c.sec]?.trim() || null,
      corporate_number: cn.length === 13 ? cn : null,
      address: addr,
      prefecture: prefectureFromAddress(addr),
      capital: Number.isFinite(capM) && capM > 0 ? Math.round(capM * 1_000_000) : null,
      listing_status: listed ? "listed_other" : "unlisted",
      capital_type: kind.startsWith("外国法人") ? "foreign" : "domestic",
      industry_label: indLabel,
      data_origin: "edinet_csv",
      source_note: `EDINETコードリスト（金融庁）より取込 ${today}。資本金は百万円単位の公表値を換算。`,
    });
    inds.push(guessIndustryId(indLabel));
  }
  return { kind: "edinet", rows: out, industryByIndex: inds, skippedInvalid: skipped, header: rows[hi] };
}

// 汎用 CSV のヘッダ名 → 項目
const GENERIC: Record<string, keyof Company | "industry"> = {
  企業名: "name", 会社名: "name", name: "name",
  法人番号: "corporate_number", corporate_number: "corporate_number",
  公式サイト: "website", url: "website", website: "website",
  採用ページ: "recruit_url", recruit_url: "recruit_url",
  所在地: "address", 本社所在地: "address", address: "address",
  従業員数: "employees", employees: "employees",
  資本金: "capital", capital: "capital",
  設立: "founded", founded: "founded",
  代表者: "representative", representative: "representative",
  業界: "industry", 業種: "industry", industry: "industry",
  事業概要: "business_summary", 事業内容: "business_summary", business_summary: "business_summary",
  タグ: "tags", tags: "tags",
};

export const GENERIC_TEMPLATE = "企業名,法人番号,公式サイト,所在地,従業員数,資本金,設立,代表者,業種,事業概要,タグ\n";

export function parseGenericCsv(text: string): ImportPreview {
  const rows = parseCsv(text);
  if (!rows.length) throw new Error("CSV が空です");
  const header = rows[0].map((h) => h.trim());
  const map = header.map((h) => GENERIC[h] ?? GENERIC[h.toLowerCase()] ?? null);
  if (!map.includes("name")) throw new Error("「企業名」列が必要です");
  const out: Partial<Company>[] = [];
  const inds: (string | null)[] = [];
  let skipped = 0;
  for (const r of rows.slice(1)) {
    const c: Partial<Company> = { data_origin: "csv", source_note: "CSV取込（取込元の情報源を確認してください）" };
    let ind: string | null = null;
    map.forEach((k, i) => {
      const v = r[i]?.trim();
      if (!k || !v) return;
      if (k === "industry") { ind = INDUSTRY_MAP[v] ? v : guessIndustryId(v); c.industry_label = v; }
      else if (k === "employees" || k === "capital") { const n = Number(v.replace(/[^\d]/g, "")); if (Number.isFinite(n) && v.match(/\d/)) (c as Record<string, unknown>)[k] = n; }
      else if (k === "tags") c.tags = v.split(/[、,;]/).map((s) => s.trim()).filter(Boolean);
      else if (k === "corporate_number") { const d = v.replace(/\D/g, ""); if (d.length === 13) c.corporate_number = d; }
      else (c as Record<string, unknown>)[k] = v;
    });
    if (!c.name) { skipped++; continue; }
    if (c.address) c.prefecture = prefectureFromAddress(c.address);
    if (c.employees != null) c.size_category = sizeFromEmployees(c.employees);
    out.push(c);
    inds.push(ind);
  }
  return { kind: "generic", rows: out, industryByIndex: inds, skippedInvalid: skipped, header };
}

/** 取込実行。既存と重複する企業はスキップする */
export async function runImport(p: ImportPreview, onProgress?: (done: number, total: number) => void): Promise<ImportResult> {
  const repo = getRepo();
  const existing = await repo.list("companies");
  const cns = new Set(existing.map((c) => c.corporate_number).filter(Boolean));
  const keys = new Set(existing.filter((c) => !c.corporate_number).map((c) => companyNameKey(c.name)));
  const res: ImportResult = { inserted: 0, duplicates: 0, failed: 0, errors: [] };
  const queue: { row: Partial<Company>; ind: string | null }[] = [];
  const seen = new Set<string>();
  p.rows.forEach((row, i) => {
    const k = row.corporate_number ? `cn:${row.corporate_number}` : `nk:${companyNameKey(row.name!)}`;
    if ((row.corporate_number && cns.has(row.corporate_number)) || (!row.corporate_number && keys.has(companyNameKey(row.name!))) || seen.has(k)) {
      res.duplicates++;
      return;
    }
    seen.add(k);
    queue.push({ row, ind: p.industryByIndex[i] });
  });
  const chunk = 200;
  for (let i = 0; i < queue.length; i += chunk) {
    const part = queue.slice(i, i + chunk);
    try {
      const inserted = await repo.insertMany("companies", part.map((x) => x.row));
      const links = inserted
        .map((c, j) => ({ company_id: c.id, industry_id: part[j].ind, is_primary: true }))
        .filter((l): l is { company_id: string; industry_id: string; is_primary: boolean } => Boolean(l.industry_id));
      if (links.length) await repo.insertMany("company_industries", links);
      res.inserted += inserted.length;
    } catch (e) {
      // まとめて失敗したら 1 件ずつ再試行
      for (const x of part) {
        try {
          const c = await repo.insert("companies", x.row);
          if (x.ind) await repo.insert("company_industries", { company_id: c.id, industry_id: x.ind, is_primary: true });
          res.inserted++;
        } catch (e2) {
          res.failed++;
          if (res.errors.length < 5) res.errors.push(`${x.row.name}: ${e2 instanceof Error ? e2.message : String(e2)}`);
        }
      }
      void e;
    }
    onProgress?.(Math.min(i + chunk, queue.length), queue.length);
  }
  return res;
}

/** 取込データの業界グループ名 (EDINET の業種ラベル → 推定業界 → 未分類) */
function groupOf(p: ImportPreview, i: number): string {
  const label = p.rows[i].industry_label?.trim();
  if (label) return label;
  const ind = p.industryByIndex[i];
  return ind ? (INDUSTRY_MAP[ind]?.name ?? ind) : "未分類";
}

/** 企業名から決まる疑似乱数 (同じファイルなら毎回同じ順番 → 上限を増やして再取込すると続きが追加される) */
function stableHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export interface IndustryGroupCount { group: string; total: number; selected: number }

/**
 * 業界ごとの件数をそろえる。各業界から最大 perGroup 社を選ぶ。
 * 選び方は企業名ハッシュ順 (規模・知名度・五十音に依存しない) で、少ない業界はすべて残す。
 */
export function balanceByIndustry(p: ImportPreview, perGroup: number): { preview: ImportPreview; groups: IndustryGroupCount[] } {
  const byGroup = new Map<string, number[]>();
  p.rows.forEach((_, i) => {
    const g = groupOf(p, i);
    (byGroup.get(g) ?? byGroup.set(g, []).get(g)!).push(i);
  });
  const keep: number[] = [];
  const groups: IndustryGroupCount[] = [];
  for (const [group, idx] of byGroup) {
    const picked = [...idx].sort((a, b) => stableHash(p.rows[a].name ?? "") - stableHash(p.rows[b].name ?? "")).slice(0, perGroup);
    keep.push(...picked);
    groups.push({ group, total: idx.length, selected: picked.length });
  }
  keep.sort((a, b) => a - b);
  groups.sort((a, b) => b.total - a.total);
  return {
    preview: { ...p, rows: keep.map((i) => p.rows[i]), industryByIndex: keep.map((i) => p.industryByIndex[i]) },
    groups,
  };
}

/** 業界ごとの件数 (偏りの確認用) */
export function industryCounts(p: ImportPreview): IndustryGroupCount[] {
  const m = new Map<string, number>();
  p.rows.forEach((_, i) => m.set(groupOf(p, i), (m.get(groupOf(p, i)) ?? 0) + 1));
  return [...m].map(([group, total]) => ({ group, total, selected: total })).sort((a, b) => b.total - a.total);
}
