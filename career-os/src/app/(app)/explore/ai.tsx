"use client";
import { useState } from "react";
import Link from "next/link";
import { Sparkles, Plus, Check } from "lucide-react";
import type { CompanySearchParams } from "@/lib/types";
import type { DiscoverResponse, DiscoveredCompany } from "@/lib/ai-contract";
import { apiPost, ApiError } from "@/lib/api-client";
import { createCompany, DuplicateCompanyError } from "@/lib/services/companies";
import { INDUSTRY_MAP, industryName } from "@/lib/industries-data";
import { DEFAULT_GRAD_YEAR } from "@/lib/constants";
import { Badge, Button, Card, CardHeader, ErrorBox, Notice, SourceLink, Textarea, useToast } from "@/components/ui";
import { SearchResults } from "@/components/search-results";
import { useSession } from "@/components/providers";

const EXAMPLES = [
  "日本の中堅製造業で独自技術を持つ企業",
  "海外展開しているBtoB企業",
  "特定分野で高い市場シェアを持つ企業",
  "IT業界以外でプログラミングを活用できる企業",
];

export function AiExplore() {
  const { status } = useSession();
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<DiscoverResponse | null>(null);
  const [fallback, setFallback] = useState<CompanySearchParams | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Record<string, string>>({});
  const [web, setWeb] = useState(true);

  const run = async (text = q) => {
    if (!text.trim()) return;
    setQ(text);
    setError(null);
    setRes(null);
    setFallback(null);
    if (!status?.openai) {
      // AI 未設定時: キーワード検索で代替 (その旨を明示)
      setFallback({ q: text.trim(), graduationYear: DEFAULT_GRAD_YEAR, sort: "relevance" });
      return;
    }
    setPending(true);
    try {
      setRes(await apiPost<DiscoverResponse>("/api/ai/discover", { query: text.trim(), web }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setPending(false);
    }
  };

  const add = async (d: DiscoveredCompany) => {
    try {
      const c = await createCompany(
        {
          name: d.name, corporate_number: d.corporate_number, website: d.website, prefecture: d.prefecture,
          business_summary: d.business_summary, data_origin: "ai_discovery", verification: "unverified",
          source_note: `AI企業探索「${q}」で発見（未確認）。理由: ${d.reason}`,
        },
        { industryIds: d.industry_guess && INDUSTRY_MAP[d.industry_guess] ? [d.industry_guess] : [], source: d.source_urls[0] ? { url: d.source_urls[0], source_type: "third_party", note: "AI企業探索で参照" } : undefined },
      );
      setAdded((a) => ({ ...a, [d.name]: c.id }));
      toast(`「${d.name}」を企業データベースに追加しました（未確認）`);
    } catch (e) {
      if (e instanceof DuplicateCompanyError) { setAdded((a) => ({ ...a, [d.name]: e.existing.id })); toast("すでに登録済みです"); }
      else toast(e instanceof Error ? e.message : String(e), "error");
    }
  };

  const dbParams: CompanySearchParams | null = res
    ? { ...res.filters, graduationYear: DEFAULT_GRAD_YEAR, sort: res.filters.q ? "relevance" : "balanced" }
    : fallback;

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); void run(); }} className="space-y-3">
          <Textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} placeholder="探したい企業を自然な文章で入力してください" aria-label="AIへの検索文" />
          <div className="flex flex-wrap items-center gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" onClick={() => run(ex)} className="rounded-full border border-line px-2.5 py-1 text-xs text-slate-600 hover:border-navy-300 hover:text-navy-800">{ex}</button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-muted">
              <input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} className="accent-navy-800" />
              Web検索で新しい企業も探す（出典URL付き）
            </label>
            <Button type="submit" variant="primary" loading={pending} icon={<Sparkles className="size-4" />}>AIで探す</Button>
          </div>
        </form>
        {!status?.openai && (
          <Notice tone="amber" className="mt-3">OPENAI_API_KEY が未設定のため、AIによる解釈は行わず、入力文をキーワードとして企業データベースを検索します。</Notice>
        )}
      </Card>

      <ErrorBox error={error} />

      {res && (
        <Notice>
          <span className="font-medium">AIの解釈:</span> {res.interpretation}
          {res.filters.industryIds?.length ? <span className="ml-1">（業界: {res.filters.industryIds.map(industryName).join("・")}）</span> : null}
        </Notice>
      )}

      {res && res.companies.length > 0 && (
        <Card>
          <CardHeader title="AIが発見した企業（Web）" sub="AIの調査結果です。事実は出典で確認してください。追加すると「AI発見・未確認」として登録されます。" />
          <ul className="divide-y divide-line">
            {res.companies.map((d) => (
              <li key={d.name} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[15px] font-semibold">{d.name}</span>
                      <Badge tone="amber">未確認</Badge>
                      {d.industry_guess && INDUSTRY_MAP[d.industry_guess] && <Badge tone="gray">{industryName(d.industry_guess)}</Badge>}
                      {d.prefecture && <Badge tone="gray">{d.prefecture}</Badge>}
                    </div>
                    <p className="mt-1 text-[13px] text-slate-600">{d.business_summary}</p>
                    <p className="mt-1 text-xs text-violet-800"><span className="font-medium">推薦理由（AI分析）:</span> {d.reason}</p>
                    <div className="mt-1 flex flex-wrap gap-x-3">
                      {d.source_urls.length ? d.source_urls.map((u) => <SourceLink key={u} url={u} />) : <span className="text-xs text-red-700">情報源URLを取得できませんでした</span>}
                    </div>
                  </div>
                  {added[d.name] ? (
                    <Link href={`/companies/${added[d.name]}`}><Button size="sm" icon={<Check className="size-4" />}>登録済み・開く</Button></Link>
                  ) : (
                    <Button size="sm" variant="subtle" onClick={() => add(d)} icon={<Plus className="size-4" />}>企業DBに追加</Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {dbParams && (
        <div>
          <h2 className="mb-2 text-sm font-semibold">{fallback ? "キーワード検索の結果（企業データベース）" : "条件に合う登録済み企業（企業データベース）"}</h2>
          <SearchResults params={dbParams} />
        </div>
      )}
    </div>
  );
}
