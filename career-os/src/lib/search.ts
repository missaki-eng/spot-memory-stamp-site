// 企業検索: ローカルモード用の実装 (SQL の search_companies と同じ規則) と、表示用の「理由」の生成。
import type {
  Company,
  CompanyFinancial,
  CompanyIndustry,
  CompanySearchHit,
  CompanySearchParams,
  CompanySearchResult,
  Recruitment,
  SavedCompany,
} from "./types";
import { DEFAULT_GRAD_YEAR, recruitmentLabel, SIZE_SHORT, PREFECTURES } from "./constants";
import { expandIndustryIds, industryName } from "./industries-data";

const LISTED = new Set(["prime", "standard", "growth", "listed_other"]);

// md5 と同じ結果である必要はない: 「日替わりで決定的に並べる」性質だけ揃える
function dailyHash(id: string): number {
  const s = id + new Date().toISOString().slice(0, 10);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const has = (v: string | null | undefined, q: string) => (v ?? "").toLowerCase().includes(q);

export function scoreCompany(c: Company, q: string | null): number {
  if (!q) return 0;
  const lq = q.toLowerCase();
  const name = c.name.toLowerCase();
  let s = 0;
  if (c.name === q) s = 100;
  else if (name.startsWith(lq)) s = 60;
  else if (name.includes(lq)) s = 40;
  else if (has(c.name_kana, lq)) s = 30;
  if (has(c.business_summary, lq) || has(c.description, lq)) s += 10;
  if (has(c.industry_label, lq) || has([...c.tags, ...c.features].join(" "), lq)) s += 5;
  return s;
}

export function searchLocal(
  data: {
    companies: Company[];
    company_industries: CompanyIndustry[];
    recruitment: Recruitment[];
    company_financials: CompanyFinancial[];
    saved_companies: SavedCompany[];
  },
  p: CompanySearchParams,
): CompanySearchResult {
  const gy = p.graduationYear ?? DEFAULT_GRAD_YEAR;
  const q = p.q?.trim() || null;
  const lq = q?.toLowerCase() ?? "";
  const indIds = p.industryIds?.length ? new Set(expandIndustryIds(p.industryIds)) : null;

  const indBy = new Map<string, CompanyIndustry[]>();
  for (const ci of data.company_industries) {
    const a = indBy.get(ci.company_id) ?? [];
    a.push(ci);
    indBy.set(ci.company_id, a);
  }
  const recBy = new Map<string, Recruitment>();
  for (const r of data.recruitment) if (r.graduation_year === gy) recBy.set(r.company_id, r);
  const finBy = new Map<string, CompanyFinancial>();
  for (const f of data.company_financials) {
    const cur = finBy.get(f.company_id);
    if (!cur || f.fiscal_year > cur.fiscal_year) finBy.set(f.company_id, f);
  }
  const savedBy = new Map(data.saved_companies.map((s) => [s.company_id, s]));

  const hits: CompanySearchHit[] = [];
  for (const c of data.companies) {
    const r = recBy.get(c.id) ?? null;
    const f = finBy.get(c.id) ?? null;
    const s = savedBy.get(c.id) ?? null;
    const cis = (indBy.get(c.id) ?? []).sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
    if (q) {
      const ok =
        has(c.name, lq) || has(c.name_kana, lq) || has(c.name_en, lq) || has(c.business_summary, lq) ||
        has(c.description, lq) || has(c.industry_label, lq) || has([...c.tags, ...c.features].join(" "), lq);
      if (!ok) continue;
    }
    if (indIds && !cis.some((ci) => indIds.has(ci.industry_id))) continue;
    if (p.sizes?.length && !p.sizes.includes(c.size_category)) continue;
    if (p.prefectures?.length && !(c.prefecture && p.prefectures.includes(c.prefecture))) continue;
    if (p.workLocation?.trim()) {
      const w = p.workLocation.trim().toLowerCase();
      if (!has(c.work_locations.join(" "), w) && !has(r?.work_locations.join(" "), w)) continue;
    }
    if (p.jobType?.trim() && !has(r?.job_types.join(" "), p.jobType.trim().toLowerCase())) continue;
    if (p.minStartingSalary != null && !(r?.starting_salary != null && r.starting_salary >= p.minStartingSalary)) continue;
    if (p.minAverageSalary != null && !(f?.average_salary != null && f.average_salary >= p.minAverageSalary)) continue;
    if (p.minHolidays != null && !(r?.annual_holidays != null && r.annual_holidays >= p.minHolidays)) continue;
    if (p.listing === "listed" && !LISTED.has(c.listing_status)) continue;
    if (p.listing === "unlisted" && c.listing_status !== "unlisted") continue;
    if (p.capitalType && c.capital_type !== p.capitalType) continue;
    if (p.businessType && c.business_type !== p.businessType && c.business_type !== "both") continue;
    if (p.recruitmentStatuses?.length && !p.recruitmentStatuses.includes(r?.status ?? "unknown")) continue;
    if (p.hasNewGradRecruitment && !(r && (r.status === "open" || r.status === "planned"))) continue;
    if (p.excludeSample && c.is_sample) continue;
    if (p.onlyUnviewed && (s?.view_count ?? 0) > 0) continue;
    if (p.favoritesOnly && !s?.is_favorite) continue;
    if (p.dataOrigins?.length && !p.dataOrigins.includes(c.data_origin)) continue;
    hits.push({
      company: c,
      industryIds: cis.map((x) => x.industry_id),
      recruitment: r,
      latestFinancial: f,
      saved: s,
      score: scoreCompany(c, q),
      reasons: [],
    });
  }

  const sort = p.sort ?? "balanced";
  const tie = (a: CompanySearchHit, b: CompanySearchHit) => dailyHash(a.company.id) - dailyHash(b.company.id);
  const nullsLast = (a: number | null | undefined, b: number | null | undefined) =>
    a == null && b == null ? 0 : a == null ? 1 : b == null ? -1 : b - a;
  hits.sort((a, b) => {
    let d = 0;
    if (sort === "relevance") d = b.score - a.score;
    else if (sort === "name") d = a.company.name.localeCompare(b.company.name, "ja");
    else if (sort === "employees") d = nullsLast(a.company.employees, b.company.employees);
    else if (sort === "salary") d = nullsLast(a.recruitment?.starting_salary, b.recruitment?.starting_salary);
    else if (sort === "updated") d = b.company.updated_at.localeCompare(a.company.updated_at);
    return d || tie(a, b);
  });
  const off = Math.max(p.offset ?? 0, 0);
  const lim = Math.min(Math.max(p.limit ?? 30, 1), 200);
  return { total: hits.length, hits: hits.slice(off, off + lim) };
}

/** 検索結果ごとの「この企業が表示された理由」 */
export function explainHit(p: CompanySearchParams, h: CompanySearchHit): string[] {
  const out: string[] = [];
  const q = p.q?.trim();
  if (q) {
    if (h.company.name.includes(q)) out.push(`企業名に「${q}」を含む`);
    else out.push(`事業内容・業種・タグに「${q}」を含む`);
  }
  if (p.industryIds?.length) {
    const want = new Set(expandIndustryIds(p.industryIds));
    const m = h.industryIds.filter((i) => want.has(i));
    if (m.length) out.push(`業界: ${m.map(industryName).join("・")}`);
  }
  if (p.prefectures?.length && h.company.prefecture) out.push(`所在地: ${h.company.prefecture}`);
  if (p.sizes?.length) out.push(`規模: ${SIZE_SHORT[h.company.size_category]}`);
  if (p.minStartingSalary && h.recruitment?.starting_salary)
    out.push(`初任給 ${Math.round(h.recruitment.starting_salary / 1000) / 10}万円`);
  if (p.minHolidays && h.recruitment?.annual_holidays) out.push(`年間休日 ${h.recruitment.annual_holidays}日`);
  if (p.recruitmentStatuses?.length || p.hasNewGradRecruitment)
    out.push(recruitmentLabel(h.recruitment?.status ?? "unknown", p.graduationYear));
  if (p.onlyUnviewed) out.push("まだ閲覧していない企業");
  const sort = p.sort ?? "balanced";
  if (sort === "balanced") out.push("並び順: 日替わりシャッフル（知名度・規模で順位付けしない）");
  else if (sort === "relevance") out.push(`並び順: 一致度スコア ${h.score}`);
  return out;
}

export function isPrefecture(s: string) {
  return PREFECTURES.includes(s);
}
