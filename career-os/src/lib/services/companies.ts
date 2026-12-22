"use client";
import { getRepo, RepoError } from "../repo";
import type { Company, CompanyComparison, Recruitment, Source } from "../types";
import { DEFAULT_GRAD_YEAR, MAX_COMPARE, prefectureFromAddress, sizeFromEmployees } from "../constants";
import { companyNameKey } from "../defaults";

export class DuplicateCompanyError extends RepoError {
  existing: Company;
  constructor(existing: Company) {
    super(`「${existing.name}」はすでに企業データベースに登録されています`, "23505");
    this.existing = existing;
  }
}

function normalize(input: Partial<Company>): Partial<Company> {
  const c = { ...input };
  if (c.name) c.name = c.name.trim();
  if (c.employees != null && (!c.size_category || c.size_category === "unknown")) c.size_category = sizeFromEmployees(c.employees);
  if (!c.prefecture && c.address) c.prefecture = prefectureFromAddress(c.address);
  if (c.corporate_number) c.corporate_number = c.corporate_number.replace(/\D/g, "") || null;
  return c;
}

export interface CreateCompanyOptions {
  industryIds?: string[];
  recruitment?: Partial<Recruitment>;
  source?: Partial<Source>;
}

/** 企業を登録する。重複 (法人番号 or 正規化企業名) があれば DuplicateCompanyError */
export async function createCompany(input: Partial<Company>, opts: CreateCompanyOptions = {}): Promise<Company> {
  const repo = getRepo();
  const c = normalize(input);
  if (!c.name) throw new RepoError("企業名を入力してください");
  const dup = await repo.findCompany(c.name, c.corporate_number);
  if (dup) throw new DuplicateCompanyError(dup);
  const company = await repo.insert("companies", c);
  if (opts.industryIds?.length) await setIndustries(company.id, opts.industryIds);
  let sourceId: string | null = null;
  if (opts.source && (opts.source.url || opts.source.title)) {
    const s = await repo.insert("sources", { ...opts.source, company_id: company.id, retrieved_at: opts.source.retrieved_at ?? new Date().toISOString() });
    sourceId = s.id;
  }
  if (opts.recruitment) {
    await repo.insert("recruitment", {
      graduation_year: DEFAULT_GRAD_YEAR,
      ...opts.recruitment,
      company_id: company.id,
      source_id: opts.recruitment.source_id ?? sourceId,
    });
  }
  return company;
}

export async function updateCompany(id: string, patch: Partial<Company>) {
  const repo = getRepo();
  const c = normalize(patch);
  if (c.employees !== undefined && patch.size_category === undefined) c.size_category = sizeFromEmployees(c.employees);
  if (c.name) {
    const dup = await repo.findCompany(c.name, c.corporate_number ?? null);
    if (dup && dup.id !== id) {
      const sameCn = Boolean(c.corporate_number) && dup.corporate_number === c.corporate_number;
      const sameName = !c.corporate_number && !dup.corporate_number && companyNameKey(dup.name) === companyNameKey(c.name);
      if (sameCn || sameName) throw new DuplicateCompanyError(dup);
    }
  }
  return repo.update("companies", id, c);
}

export async function setIndustries(companyId: string, industryIds: string[]) {
  const repo = getRepo();
  const ids = [...new Set(industryIds.filter(Boolean))];
  const current = await repo.list("company_industries", { eq: { company_id: companyId } });
  for (const ci of current) if (!ids.includes(ci.industry_id)) await repo.remove("company_industries", ci.id);
  for (const [i, id] of ids.entries()) {
    const ex = current.find((c) => c.industry_id === id);
    if (!ex) await repo.insert("company_industries", { company_id: companyId, industry_id: id, is_primary: i === 0 });
    else if (ex.is_primary !== (i === 0)) await repo.update("company_industries", ex.id, { is_primary: i === 0 });
  }
}

export async function deleteCompany(id: string) {
  const repo = getRepo();
  // 関連ファイルの実体も削除
  const docs = await repo.list("documents", { eq: { company_id: id } });
  for (const d of docs) await repo.deleteFile(d.storage_path).catch(() => undefined);
  await repo.remove("companies", id);
  // 比較リストからも外す
  for (const cmp of await repo.list("company_comparisons")) {
    if (cmp.company_ids.includes(id)) await repo.update("company_comparisons", cmp.id, { company_ids: cmp.company_ids.filter((x) => x !== id) });
  }
}

async function getSaved(companyId: string) {
  const repo = getRepo();
  const rows = await repo.list("saved_companies", { eq: { company_id: companyId } });
  return rows[0] ?? null;
}

export async function recordView(companyId: string) {
  const repo = getRepo();
  const s = await getSaved(companyId);
  const now = new Date().toISOString();
  if (s) await repo.update("saved_companies", s.id, { view_count: s.view_count + 1, last_viewed_at: now });
  else {
    try {
      await repo.insert("saved_companies", { company_id: companyId, view_count: 1, last_viewed_at: now });
    } catch {
      // 同時実行で既に作成済み
    }
  }
}

export async function toggleFavorite(companyId: string): Promise<boolean> {
  const repo = getRepo();
  const s = await getSaved(companyId);
  if (s) {
    await repo.update("saved_companies", s.id, { is_favorite: !s.is_favorite });
    return !s.is_favorite;
  }
  await repo.insert("saved_companies", { company_id: companyId, is_favorite: true });
  return true;
}

export async function setInterest(companyId: string, level: number | null) {
  const repo = getRepo();
  const s = await getSaved(companyId);
  if (s) await repo.update("saved_companies", s.id, { interest_level: level });
  else await repo.insert("saved_companies", { company_id: companyId, interest_level: level });
}

// ───── 比較リスト ─────
const CURRENT_COMPARE = "現在の比較";

export async function getCurrentComparison(): Promise<CompanyComparison> {
  const repo = getRepo();
  const rows = await repo.list("company_comparisons", { eq: { name: CURRENT_COMPARE } });
  if (rows[0]) return rows[0];
  return repo.insert("company_comparisons", { name: CURRENT_COMPARE, company_ids: [] });
}

export async function addToCompare(companyId: string): Promise<{ ok: boolean; message: string }> {
  const repo = getRepo();
  const cmp = await getCurrentComparison();
  if (cmp.company_ids.includes(companyId)) return { ok: true, message: "すでに比較リストに入っています" };
  if (cmp.company_ids.length >= MAX_COMPARE) return { ok: false, message: `比較できるのは最大${MAX_COMPARE}社です` };
  await repo.update("company_comparisons", cmp.id, { company_ids: [...cmp.company_ids, companyId] });
  return { ok: true, message: "比較リストに追加しました" };
}

export async function setCompareIds(ids: string[]) {
  const repo = getRepo();
  const cmp = await getCurrentComparison();
  await repo.update("company_comparisons", cmp.id, { company_ids: ids.slice(0, MAX_COMPARE) });
}

export async function saveComparisonAs(name: string, ids: string[]) {
  return getRepo().insert("company_comparisons", { name: name.trim() || "比較", company_ids: ids.slice(0, MAX_COMPARE) });
}

// ───── 採用情報 (年度別) ─────
export async function upsertRecruitment(companyId: string, year: number, patch: Partial<Recruitment>) {
  const repo = getRepo();
  const rows = await repo.list("recruitment", { eq: { company_id: companyId, graduation_year: year } });
  if (rows[0]) return repo.update("recruitment", rows[0].id, patch);
  return repo.insert("recruitment", { ...patch, company_id: companyId, graduation_year: year });
}

export async function addNote(companyId: string, body: string) {
  if (!body.trim()) throw new RepoError("メモを入力してください");
  return getRepo().insert("notes", { company_id: companyId, body: body.trim() });
}

export async function notify(n: { type: string; title: string; body?: string | null; company_id?: string | null; link?: string | null }) {
  return getRepo().insert("notifications", { ...n, read: false });
}
