"use client";
import type { Repo } from "@/lib/repo/types";

export async function loadCompanyBundle(repo: Repo, id: string) {
  const company = await repo.get("companies", id);
  if (!company) return null;
  const eq = { eq: { company_id: id } };
  const [industries, recruitment, financials, sources, relations, saved, notes, apps, events, documents, research, statuses] = await Promise.all([
    repo.list("company_industries", eq),
    repo.list("recruitment", { ...eq, order: { column: "graduation_year", ascending: false } }),
    repo.list("company_financials", { ...eq, order: { column: "fiscal_year", ascending: true } }),
    repo.list("sources", { ...eq, order: { column: "created_at", ascending: false } }),
    repo.list("company_relations", eq),
    repo.list("saved_companies", eq),
    repo.list("notes", { ...eq, order: { column: "created_at", ascending: false } }),
    repo.list("applications", eq),
    repo.list("selection_events", { ...eq, order: { column: "scheduled_at", ascending: true } }),
    repo.list("documents", { ...eq, order: { column: "created_at", ascending: false } }),
    repo.list("company_research", { ...eq, order: { column: "created_at", ascending: false } }),
    repo.list("selection_statuses", { order: { column: "sort_order" } }),
  ]);
  return {
    company,
    industryIds: industries.sort((a, b) => Number(b.is_primary) - Number(a.is_primary)).map((i) => i.industry_id),
    recruitment, financials, sources, relations, saved: saved[0] ?? null, notes,
    application: apps[0] ?? null, events, documents, research, statuses,
  };
}

export type CompanyBundle = NonNullable<Awaited<ReturnType<typeof loadCompanyBundle>>>;
