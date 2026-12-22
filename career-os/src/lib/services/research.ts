"use client";
// AI 調査の実行と保存。調査結果は「未確認」のまま保存し、企業情報への反映は利用者の操作で行う。
import { getRepo } from "../repo";
import { apiPost } from "../api-client";
import type { AiFact, ResearchRequest, ResearchResponse } from "../ai-contract";
import type { Company, CompanyResearch, ResearchItem, ResearchKind } from "../types";
import { DEFAULT_GRAD_YEAR, sizeFromEmployees } from "../constants";
import { INDUSTRY_MAP, industryName } from "../industries-data";
import { setIndustries, upsertRecruitment } from "./companies";

const COMPANY_ENUMS: Record<string, string[]> = {
  "company.listing_status": ["prime", "standard", "growth", "listed_other", "unlisted", "unknown"],
  "company.business_type": ["btob", "btoc", "both", "unknown"],
  "company.capital_type": ["domestic", "foreign", "unknown"],
  "recruitment.status": ["open", "planned", "unknown", "closed", "none_confirmed"],
};

function toItem(f: AiFact): ResearchItem {
  return {
    key: f.key,
    label: f.label,
    value: f.value,
    nature: f.nature,
    source_urls: f.source_urls ?? [],
    source_type: f.source_type,
    source_updated_at: f.source_updated_at,
    verification: "unverified",
    normalized: f.normalized,
    fiscal_year: f.fiscal_year,
    applied: false,
  };
}

export async function runResearch(company: Company, kind: ResearchKind = "full", graduationYear = DEFAULT_GRAD_YEAR): Promise<CompanyResearch> {
  const repo = getRepo();
  const inds = await repo.list("company_industries", { eq: { company_id: company.id } });
  const req: ResearchRequest = {
    kind: (["full", "recruitment", "financial", "news"].includes(kind) ? kind : "full") as ResearchRequest["kind"],
    graduationYear,
    company: {
      name: company.name,
      corporate_number: company.corporate_number,
      website: company.website,
      address: company.address,
      industry: inds[0] ? industryName(inds[0].industry_id) : company.industry_label,
    },
  };
  const row = await repo.insert("company_research", { company_id: company.id, kind, status: "running" });
  try {
    const res = await apiPost<ResearchResponse>("/api/ai/research", req);
    const items = res.facts.map(toItem);
    const saved = await repo.update("company_research", row.id, {
      status: "done",
      model: res.model,
      summary: res.summary + (res.warnings.length ? `\n\n注意: ${res.warnings.join(" / ")}` : ""),
      items,
      sources: res.sources,
      completed_at: new Date().toISOString(),
    });
    // 情報源を保存
    const existing = await repo.list("sources", { eq: { company_id: company.id } });
    const known = new Set(existing.map((s) => s.url));
    const typeByUrl = new Map<string, AiFact["source_type"]>();
    for (const f of res.facts) for (const u of f.source_urls) if (!typeByUrl.has(u)) typeByUrl.set(u, f.source_type);
    const newSources = res.sources
      .filter((s) => s.url && !known.has(s.url))
      .map((s) => ({
        company_id: company.id,
        url: s.url,
        title: s.title,
        source_type: (typeByUrl.get(s.url) ?? "third_party") as AiFact["source_type"],
        retrieved_at: new Date().toISOString(),
        note: "AI調査で参照",
      }));
    if (newSources.length) await repo.insertMany("sources", newSources);
    // 関連企業 (未確認として保存)
    const rels = await repo.list("company_relations", { eq: { company_id: company.id } });
    for (const r of res.relations) {
      if (!r.name || rels.some((x) => x.related_name === r.name && x.relation_type === r.type)) continue;
      const match = await repo.findCompany(r.name);
      await repo.insert("company_relations", {
        company_id: company.id,
        related_company_id: match?.id ?? null,
        related_name: r.name,
        relation_type: r.type,
        note: r.note,
        source_url: r.source_url,
        verification: "unverified",
      }).catch(() => undefined);
    }
    await repo.update("companies", company.id, { last_researched_at: new Date().toISOString() });
    await repo.insert("notifications", {
      type: "research_done",
      title: `${company.name} のAI調査が完了しました`,
      body: `${items.length}件の情報を取得（すべて未確認）。内容を確認して反映してください。`,
      company_id: company.id,
      link: `/companies/${company.id}?tab=ai`,
    });
    return saved;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await repo.update("company_research", row.id, { status: "failed", error: msg, completed_at: new Date().toISOString() });
    throw e;
  }
}

function asNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[,，円\s]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}
function asList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean);
  if (typeof v === "string") return v.split(/[,、\n]/).map((s) => s.trim()).filter(Boolean);
  return [];
}

/** 反映できる項目か (分析は反映しない。features のみ例外) */
export function isApplicable(item: ResearchItem): boolean {
  if (item.key === "analysis.features") return true;
  if (item.nature !== "fact") return false;
  return item.key.startsWith("company.") || item.key.startsWith("recruitment.") || item.key.startsWith("financial.");
}

/** 調査項目 1 件を企業情報へ反映する。onlyIfEmpty=true なら既存値は上書きしない */
export async function applyItem(company: Company, item: ResearchItem, graduationYear = DEFAULT_GRAD_YEAR, onlyIfEmpty = false): Promise<boolean> {
  const repo = getRepo();
  const v = item.normalized ?? item.value;
  const [scope, field] = item.key.split(".");
  if (!isApplicable(item)) return false;
  const srcUrl = item.source_urls[0] ?? null;

  if (item.key === "analysis.features") {
    const list = asList(v);
    if (!list.length || (onlyIfEmpty && company.features.length)) return false;
    await repo.update("companies", company.id, { features: [...new Set([...company.features, ...list])] });
    return true;
  }
  if (scope === "company") {
    if (field === "industry") {
      const id = String(v);
      if (!INDUSTRY_MAP[id]) return false;
      const cur = await repo.list("company_industries", { eq: { company_id: company.id } });
      if (onlyIfEmpty && cur.length) return false;
      await setIndustries(company.id, [id, ...cur.map((c) => c.industry_id).filter((x) => x !== id)]);
      return true;
    }
    const cur = (company as unknown as Record<string, unknown>)[field];
    if (onlyIfEmpty && cur != null && cur !== "" && cur !== "unknown") return false;
    let value: unknown = v;
    if (field === "employees" || field === "capital") value = asNumber(v);
    if (COMPANY_ENUMS[item.key] && !COMPANY_ENUMS[item.key].includes(String(v))) return false;
    if (value == null || value === "") return false;
    const patch: Record<string, unknown> = { [field]: value };
    if (field === "employees") patch.size_category = sizeFromEmployees(value as number);
    await repo.update("companies", company.id, patch);
    return true;
  }
  if (scope === "recruitment") {
    const rows = await repo.list("recruitment", { eq: { company_id: company.id, graduation_year: graduationYear } });
    const cur = rows[0] as unknown as Record<string, unknown> | undefined;
    const curV = cur?.[field];
    if (onlyIfEmpty && curV != null && curV !== "" && !(Array.isArray(curV) && !curV.length) && curV !== "unknown") return false;
    let value: unknown = v;
    if (field === "starting_salary" || field === "annual_holidays") value = asNumber(v);
    if (["job_types", "work_locations", "selection_flow"].includes(field)) value = asList(v);
    if (field === "deadline") value = /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null;
    if (COMPANY_ENUMS[item.key] && !COMPANY_ENUMS[item.key].includes(String(v))) return false;
    if (value == null || value === "") return false;
    let sourceId: string | null = null;
    if (srcUrl) {
      const ss = await repo.list("sources", { eq: { company_id: company.id, url: srcUrl } });
      sourceId = ss[0]?.id ?? null;
    }
    await upsertRecruitment(company.id, graduationYear, { [field]: value, checked_at: new Date().toISOString(), ...(sourceId ? { source_id: sourceId } : {}) });
    return true;
  }
  if (scope === "financial") {
    const fy = item.fiscal_year?.trim();
    if (!fy) return false; // 年度が分からない数値は保存しない
    const value = asNumber(v);
    if (value == null) return false;
    const rows = await repo.list("company_financials", { eq: { company_id: company.id, fiscal_year: fy } });
    let sourceId: string | null = null;
    if (srcUrl) {
      const ss = await repo.list("sources", { eq: { company_id: company.id, url: srcUrl } });
      sourceId = ss[0]?.id ?? null;
    }
    if (rows[0]) {
      if (onlyIfEmpty && (rows[0] as unknown as Record<string, unknown>)[field] != null) return false;
      await repo.update("company_financials", rows[0].id, { [field]: value, ...(sourceId ? { source_id: sourceId } : {}) });
    } else {
      await repo.insert("company_financials", { company_id: company.id, fiscal_year: fy, [field]: value, source_id: sourceId, note: "AI調査から反映（要確認）" });
    }
    return true;
  }
  return false;
}

async function markItems(research: CompanyResearch, mark: (i: ResearchItem, idx: number) => Partial<ResearchItem> | null) {
  const items = research.items.map((it, idx) => ({ ...it, ...(mark(it, idx) ?? {}) }));
  return getRepo().update("company_research", research.id, { items });
}

export async function applyResearchItem(company: Company, research: CompanyResearch, idx: number, year = DEFAULT_GRAD_YEAR) {
  const ok = await applyItem(company, research.items[idx], year, false);
  if (ok) await markItems(research, (_i, j) => (j === idx ? { applied: true } : null));
  return ok;
}

export async function setItemVerification(research: CompanyResearch, idx: number, verified: boolean) {
  return markItems(research, (_i, j) => (j === idx ? { verification: verified ? "verified" : "unverified" } : null));
}

/** 出典つきの事実情報のうち、未設定の項目だけを一括反映 */
export async function applyEmptyFields(companyId: string, research: CompanyResearch, year = DEFAULT_GRAD_YEAR) {
  const repo = getRepo();
  const applied: number[] = [];
  for (const [idx, item] of research.items.entries()) {
    if (item.applied || !isApplicable(item)) continue;
    if (item.nature === "fact" && item.source_urls.length === 0) continue;
    const company = await repo.get("companies", companyId);
    if (!company) break;
    if (await applyItem(company, item, year, true)) applied.push(idx);
  }
  if (applied.length) await markItems(research, (_i, j) => (applied.includes(j) ? { applied: true } : null));
  return applied.length;
}
