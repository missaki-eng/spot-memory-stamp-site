"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GitBranch, Plus, Sparkles } from "lucide-react";
import type { Company, CompanyRelation, RelationType } from "@/lib/types";
import { useQuery } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { RELATION_TYPE, DEFAULT_GRAD_YEAR } from "@/lib/constants";
import { INDUSTRY_MAP, industryName, topOf } from "@/lib/industries-data";
import { createCompany, DuplicateCompanyError } from "@/lib/services/companies";
import { runResearch } from "@/lib/services/research";
import { Badge, Button, Card, CardHeader, EmptyState, Input, Notice, SourceLink, useToast } from "@/components/ui";
import { SearchResults } from "@/components/search-results";
import { useSession } from "@/components/providers";

export function CompanyPicker({ onPick, placeholder = "企業名を入力して選択" }: { onPick: (c: Company) => void; placeholder?: string }) {
  const [q, setQ] = useState("");
  const { data } = useQuery(q.trim() ? `pick:${q}` : null, (r) => r.searchCompanies({ q: q.trim(), sort: "relevance", limit: 8 }));
  return (
    <div className="relative">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="企業を検索" />
      {q.trim() && data && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-line bg-white shadow-lg">
          {data.hits.length === 0 && <li className="px-3 py-2 text-xs text-muted">該当なし</li>}
          {data.hits.map((h) => (
            <li key={h.company.id}>
              <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-navy-50" onClick={() => { onPick(h.company); setQ(""); }}>
                {h.company.name}<span className="ml-2 text-xs text-muted">{h.company.prefecture ?? ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function RelatedExplore({ initialCompanyId }: { initialCompanyId: string | null }) {
  const [company, setCompany] = useState<Company | null>(null);
  const { status } = useSession();
  const { toast } = useToast();
  const [researching, setResearching] = useState(false);
  useEffect(() => {
    if (initialCompanyId) getRepo().get("companies", initialCompanyId).then((c) => c && setCompany(c));
  }, [initialCompanyId]);

  const { data } = useQuery(company ? `related:${company.id}` : null, async (r) => ({
    rels: await r.list("company_relations", { eq: { company_id: company!.id } }),
    inds: await r.list("company_industries", { eq: { company_id: company!.id } }),
  }));
  const indIds = useMemo(() => (data?.inds ?? []).map((i) => i.industry_id), [data]);
  const relatedTops = useMemo(() => {
    const s = new Set<string>();
    for (const id of indIds) for (const r of INDUSTRY_MAP[id]?.related ?? []) s.add(r);
    return [...s].filter((x) => !indIds.includes(x)).slice(0, 8);
  }, [indIds]);
  const params = useMemo(() => ({ industryIds: indIds, graduationYear: DEFAULT_GRAD_YEAR }), [indIds]);

  const addRel = async (rel: CompanyRelation) => {
    try {
      const c = await createCompany({ name: rel.related_name, data_origin: "ai_discovery", source_note: `「${company?.name}」の${RELATION_TYPE[rel.relation_type]}として調査結果に記載（未確認）` }, rel.source_url ? { source: { url: rel.source_url, source_type: "third_party" } } : {});
      await getRepo().update("company_relations", rel.id, { related_company_id: c.id });
      toast("企業データベースに追加しました");
    } catch (e) {
      if (e instanceof DuplicateCompanyError) { await getRepo().update("company_relations", rel.id, { related_company_id: e.existing.id }); toast("登録済みの企業と関連付けました"); }
      else toast(e instanceof Error ? e.message : String(e), "error");
    }
  };

  const research = async () => {
    if (!company) return;
    setResearching(true);
    try { await runResearch(company); toast("AI調査が完了しました。関連企業を更新しました"); }
    catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
    finally { setResearching(false); }
  };

  const groups = (Object.keys(RELATION_TYPE) as RelationType[]).map((t) => ({ t, rows: (data?.rels ?? []).filter((r) => r.relation_type === t) })).filter((g) => g.rows.length);

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="mb-2 text-sm font-medium">起点にする企業</div>
        <CompanyPicker onPick={setCompany} />
        {company && <p className="mt-2 text-sm">選択中: <Link className="font-semibold text-navy-700 hover:underline" href={`/companies/${company.id}`}>{company.name}</Link></p>}
      </Card>
      {!company && <EmptyState icon={<GitBranch className="size-5" />} title="企業を選ぶと、競合・親会社・子会社・取引先・関連業界の企業を表示します" />}
      {company && (
        <>
          <Card>
            <CardHeader title="調査済みの関連企業" sub="AI調査・手入力で登録された関係（未確認のものを含む）"
              action={<Button size="sm" variant="subtle" disabled={!status?.openai} loading={researching} onClick={research} icon={<Sparkles className="size-3.5" />}>AIで関連企業を調査</Button>} />
            <div className="p-4">
              {groups.length === 0 && <p className="text-xs text-muted">まだ関連企業の情報はありません。{status?.openai ? "「AIで関連企業を調査」を実行するか、" : ""}企業詳細の「業界・競合」タブで手入力できます。</p>}
              <div className="grid gap-4 md:grid-cols-2">
                {groups.map((g) => (
                  <div key={g.t}>
                    <div className="mb-1 text-xs font-semibold text-muted">{RELATION_TYPE[g.t]}</div>
                    <ul className="space-y-1.5">
                      {g.rows.map((r) => (
                        <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
                          {r.related_company_id ? <Link href={`/companies/${r.related_company_id}`} className="font-medium text-navy-700 hover:underline">{r.related_name}</Link> : <span className="font-medium">{r.related_name}</span>}
                          {r.verification === "unverified" && <Badge tone="amber">未確認</Badge>}
                          {r.source_url && <SourceLink url={r.source_url} />}
                          {!r.related_company_id && <Button size="sm" variant="ghost" onClick={() => addRel(r)} icon={<Plus className="size-3.5" />}>DBに追加</Button>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </Card>
          {relatedTops.length > 0 && (
            <Card className="p-4">
              <div className="mb-2 text-sm font-semibold">関連業界</div>
              <div className="flex flex-wrap gap-2">
                {relatedTops.map((id) => (
                  <Link key={id} href={`/explore?mode=industry&industry=${id}`} className="rounded-full border border-line px-3 py-1 text-xs hover:border-navy-300">{industryName(id)}{INDUSTRY_MAP[id]?.parent ? `（${industryName(topOf(id))}）` : ""}</Link>
                ))}
              </div>
            </Card>
          )}
          <div>
            <h2 className="mb-2 text-sm font-semibold">同じ業界の企業（競合候補）</h2>
            {indIds.length ? <SearchResults params={params} /> : <Notice tone="gray">この企業の業界が未設定です。企業詳細で業界を設定すると、同業他社を表示できます。</Notice>}
          </div>
        </>
      )}
    </div>
  );
}
