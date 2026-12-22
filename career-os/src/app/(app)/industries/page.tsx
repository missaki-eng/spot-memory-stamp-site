"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@/lib/hooks";
import { childrenOf, INDUSTRY_MAP, TOP_INDUSTRIES } from "@/lib/industries-data";
import { Card, PageHeader, Segmented, Notice } from "@/components/ui";
import { IndustryMap } from "@/components/industry-map";

export default function IndustriesPage() {
  const [view, setView] = useState<"list" | "map">("list");
  const { data: links } = useQuery("ci:all", (r) => r.list("company_industries"));
  const { data: saved } = useQuery("saved:all", (r) => r.list("saved_companies"));
  const { counts, viewed } = useMemo(() => {
    const m: Record<string, Set<string>> = {};
    const companyTops = new Map<string, Set<string>>();
    for (const l of links ?? []) {
      (m[l.industry_id] ??= new Set()).add(l.company_id);
      const p = INDUSTRY_MAP[l.industry_id]?.parent ?? l.industry_id;
      (m[p] ??= new Set()).add(l.company_id);
      (companyTops.get(l.company_id) ?? companyTops.set(l.company_id, new Set()).get(l.company_id)!).add(p);
    }
    const v = new Set<string>();
    for (const s of saved ?? []) if (s.view_count > 0) for (const t of companyTops.get(s.company_id) ?? []) v.add(t);
    return { counts: Object.fromEntries(Object.entries(m).map(([k, s]) => [k, s.size])), viewed: v };
  }, [links, saved]);

  return (
    <div>
      <PageHeader title="業界研究" description="日本の産業構造を階層で俯瞰し、業界ごとのビジネスモデルや職種、関連業界を確認できます。"
        actions={<Segmented value={view} onChange={setView} options={[{ id: "list", label: "階層一覧" }, { id: "map", label: "業界マップ" }]} />} />
      <Notice tone="gray" className="mb-4">業界解説は一般的な産業知識にもとづく参考情報（出典なし）です。市場規模などの数値は、各業界ページの「AIリサーチ」で出典付きで取得してください。</Notice>
      {view === "map" ? (
        <Card className="p-4"><IndustryMap counts={counts} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {TOP_INDUSTRIES.map((t) => (
            <Card key={t.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/industries/${t.id}`} className="text-[15px] font-semibold text-ink hover:text-navy-700 hover:underline">{t.name}</Link>
                <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted">
                  {!viewed.has(t.id) && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">未探索</span>}
                  <span className="tabular">{counts[t.id] ?? 0}社</span>
                </div>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-muted">{t.overview}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {childrenOf(t.id).map((c) => (
                  <Link key={c.id} href={`/industries/${c.id}`} className="rounded border border-line px-2 py-0.5 text-xs text-slate-700 hover:border-navy-300 hover:text-navy-800">
                    {c.name}<span className="ml-1 text-[10px] text-muted">{counts[c.id] ?? 0}</span>
                  </Link>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
