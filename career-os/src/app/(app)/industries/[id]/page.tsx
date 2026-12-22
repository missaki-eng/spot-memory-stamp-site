"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronRight, Sparkles, TrendingUp, AlertTriangle, Briefcase, Network, Building2, BarChart3 } from "lucide-react";
import { childrenOf, INDUSTRY_MAP, industryName, topOf } from "@/lib/industries-data";
import { useQuery } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { apiPost, ApiError } from "@/lib/api-client";
import type { AiFact } from "@/lib/ai-contract";
import { DEFAULT_GRAD_YEAR, SOURCE_TYPE } from "@/lib/constants";
import { dateJa } from "@/lib/format";
import { Badge, Button, Card, CardHeader, EmptyState, ErrorBox, Notice, PageHeader, SourceLink, useToast } from "@/components/ui";
import { SearchResults } from "@/components/search-results";
import { useSession } from "@/components/providers";

export default function IndustryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ind = INDUSTRY_MAP[id];
  const { status } = useSession();
  const { toast } = useToast();
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { data: research } = useQuery(ind ? `ir:${id}` : null, (r) => r.list("industry_research", { eq: { industry_id: id }, order: { column: "created_at", ascending: false } }));
  const params = useMemo(() => ({ industryIds: [id], graduationYear: DEFAULT_GRAD_YEAR }), [id]);

  if (!ind) return <EmptyState title="業界が見つかりません" action={<Link href="/industries"><Button>業界一覧へ</Button></Link>} />;
  const parent = ind.parent ? INDUSTRY_MAP[ind.parent] : null;
  const trends = ind.trends ?? parent?.trends ?? [];
  const challenges = ind.challenges ?? parent?.challenges ?? [];
  const latest = research?.[0];

  const runAi = async () => {
    setPending(true); setErr(null);
    try {
      const r = await apiPost<{ model: string; summary: string; facts: AiFact[]; sources: { url: string; title: string | null }[] }>("/api/ai/industry", { industry: industryName(id), parent: parent?.name ?? null });
      await getRepo().insert("industry_research", {
        industry_id: id, model: r.model, summary: r.summary, sources: r.sources,
        items: r.facts.map((f) => ({ key: f.key, label: f.label, value: f.value, nature: f.nature, source_urls: f.source_urls, source_type: f.source_type, source_updated_at: f.source_updated_at, verification: "unverified" as const, fiscal_year: f.fiscal_year })),
      });
      toast("業界リサーチを保存しました");
    } catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); }
    finally { setPending(false); }
  };

  return (
    <div>
      <nav className="mb-2 flex items-center gap-1 text-xs text-muted">
        <Link href="/industries" className="hover:underline">業界研究</Link>
        {parent && <><ChevronRight className="size-3" /><Link href={`/industries/${parent.id}`} className="hover:underline">{parent.name}</Link></>}
        <ChevronRight className="size-3" /><span>{ind.name}</span>
      </nav>
      <PageHeader title={ind.name} description={ind.overview}
        actions={<>
          <Link href={`/explore?mode=industry&industry=${id}`}><Button icon={<Building2 className="size-4" />}>この業界の企業を探す</Button></Link>
          <Button variant="primary" onClick={runAi} loading={pending} disabled={!status?.openai} title={!status?.openai ? "OPENAI_API_KEY が未設定です" : undefined} icon={<Sparkles className="size-4" />}>AIリサーチ</Button>
        </>} />
      <ErrorBox error={err} />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="業界概要・ビジネスモデル" sub="一般的な解説（出典なし・参考情報）" />
            <div className="space-y-3 p-4 text-[13.5px] leading-relaxed">
              <p>{ind.overview}</p>
              <div><div className="mb-1 text-xs font-semibold text-muted">ビジネスモデル</div><p>{ind.businessModel}</p></div>
              <div><div className="mb-1 text-xs font-semibold text-muted">今後の成長性</div><p>{ind.growth}</p></div>
            </div>
          </Card>

          <Card>
            <CardHeader title={<span className="flex items-center gap-1.5"><BarChart3 className="size-4" />市場規模・市場動向（出典付き）</span>}
              sub={latest ? `AIリサーチ ${dateJa(latest.created_at, true)}・${latest.model ?? ""}` : "数値は出典付きで取得した場合のみ表示します"} />
            <div className="p-4">
              {!latest && (
                <Notice tone="gray">市場規模: <span className="font-medium">未確認</span>。{status?.openai ? "「AIリサーチ」で公的統計や業界団体の資料などを出典付きで調査できます。" : "OPENAI_API_KEY を設定すると、AIリサーチで出典付きの情報を取得できます。"}</Notice>
              )}
              {latest && (
                <div className="space-y-3">
                  {latest.summary && <p className="text-[13px] text-slate-700">{latest.summary}</p>}
                  <ul className="divide-y divide-line rounded-md border border-line">
                    {latest.items.map((it, i) => (
                      <li key={i} className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold">{it.label}</span>
                          <Badge tone={it.nature === "fact" ? "navy" : "violet"}>{it.nature === "fact" ? "事実情報" : "AIによる分析"}</Badge>
                          <Badge tone="gray">{SOURCE_TYPE[it.source_type]}</Badge>
                          <Badge tone="amber">未確認</Badge>
                          {it.fiscal_year && <span className="text-[11px] text-muted">{it.fiscal_year}</span>}
                        </div>
                        <p className="mt-1 text-[13px]">{it.value}</p>
                        <div className="mt-1 flex flex-wrap gap-x-3">
                          {it.source_urls.length ? it.source_urls.map((u) => <SourceLink key={u} url={u} />) : <span className="text-[11px] text-red-700">情報源を取得できませんでした</span>}
                          {it.source_updated_at && <span className="text-[11px] text-muted">情報の更新日 {it.source_updated_at}</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {research && research.length > 1 && <p className="text-[11px] text-muted">過去のリサーチ {research.length - 1} 件を保存しています。</p>}
                </div>
              )}
            </div>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader title={<span className="flex items-center gap-1.5"><TrendingUp className="size-4" />市場動向</span>} sub={ind.trends ? "参考情報" : parent ? `${parent.name}全体の傾向（参考）` : "参考情報"} />
              <ul className="list-disc space-y-1 p-4 pl-8 text-[13px]">{trends.length ? trends.map((t) => <li key={t}>{t}</li>) : <li className="list-none text-muted">未登録</li>}</ul>
            </Card>
            <Card>
              <CardHeader title={<span className="flex items-center gap-1.5"><AlertTriangle className="size-4" />業界の課題</span>} sub={ind.challenges ? "参考情報" : parent ? `${parent.name}全体の傾向（参考）` : "参考情報"} />
              <ul className="list-disc space-y-1 p-4 pl-8 text-[13px]">{challenges.length ? challenges.map((t) => <li key={t}>{t}</li>) : <li className="list-none text-muted">未登録</li>}</ul>
            </Card>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold">代表的企業（企業データベースに登録済みの企業）</h2>
            <p className="mb-3 text-xs text-muted">知名度ではなく日替わりの均等な並びで表示します。</p>
            <SearchResults params={params} pageSize={12} emptyAction={<Link href={`/explore?mode=ai`}><Button size="sm">AIでこの業界の企業を探す</Button></Link>} />
          </div>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title={<span className="flex items-center gap-1.5"><Briefcase className="size-4" />主な職種</span>} />
            <div className="flex flex-wrap gap-1.5 p-4">{ind.jobs.map((j) => <Badge key={j} tone="navy">{j}</Badge>)}</div>
          </Card>
          {childrenOf(id).length > 0 && (
            <Card>
              <CardHeader title="詳細業種" />
              <ul className="divide-y divide-line">
                {childrenOf(id).map((c) => (
                  <li key={c.id}><Link href={`/industries/${c.id}`} className="flex items-center justify-between px-4 py-2 text-[13px] hover:bg-navy-50">{c.name}<ChevronRight className="size-4 text-muted" /></Link></li>
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <CardHeader title={<span className="flex items-center gap-1.5"><Network className="size-4" />関連業界</span>} sub="取引・技術・顧客でつながる業界" />
            <ul className="divide-y divide-line">
              {ind.related.map((r) => (
                <li key={r}><Link href={`/industries/${r}`} className="flex items-center justify-between px-4 py-2 text-[13px] hover:bg-navy-50">
                  <span>{industryName(r)}{INDUSTRY_MAP[r]?.parent && <span className="ml-1 text-[11px] text-muted">{industryName(topOf(r))}</span>}</span>
                  <ChevronRight className="size-4 text-muted" />
                </Link></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
