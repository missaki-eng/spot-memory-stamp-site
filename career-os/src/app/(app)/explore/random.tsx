"use client";
import { useCallback, useEffect, useState } from "react";
import { Shuffle } from "lucide-react";
import type { CompanySearchHit, CompanySearchParams } from "@/lib/types";
import { getRepo } from "@/lib/repo";
import { DEFAULT_GRAD_YEAR } from "@/lib/constants";
import { TOP_INDUSTRIES } from "@/lib/industries-data";
import { Button, Card, Checkbox, EmptyState, ErrorBox, LoadingBlock, Select } from "@/components/ui";
import { CompanyCard } from "@/components/company";

const COUNT = 6;

export function RandomExplore() {
  const [onlyUnviewed, setOnlyUnviewed] = useState(true);
  const [industry, setIndustry] = useState("");
  const [excludeSample, setExcludeSample] = useState(false);
  const [hits, setHits] = useState<CompanySearchHit[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draw = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const repo = getRepo();
      const base: CompanySearchParams = { onlyUnviewed, excludeSample, industryIds: industry ? [industry] : [], graduationYear: DEFAULT_GRAD_YEAR, sort: "balanced" };
      const head = await repo.searchCompanies({ ...base, limit: 1 });
      setTotal(head.total);
      if (head.total === 0) { setHits([]); return; }
      // 重複しないランダムな位置を COUNT 件選ぶ
      const picks = new Set<number>();
      while (picks.size < Math.min(COUNT, head.total)) picks.add(Math.floor(Math.random() * head.total));
      const res = await Promise.all([...picks].map((off) => repo.searchCompanies({ ...base, limit: 1, offset: off })));
      setHits(res.flatMap((r) => r.hits).map((h) => ({
        ...h,
        reasons: [onlyUnviewed ? "まだ閲覧していない企業からランダムに選出" : "登録企業からランダムに選出", "知名度・規模による重み付けなし"],
      })));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [onlyUnviewed, industry, excludeSample]);

  useEffect(() => { void draw(); }, [draw]);

  return (
    <div>
      <Card className="mb-4 flex flex-wrap items-center gap-4 p-4">
        <Checkbox label="未閲覧の企業のみ" checked={onlyUnviewed} onChange={setOnlyUnviewed} />
        <Checkbox label="サンプルを除外" checked={excludeSample} onChange={setExcludeSample} />
        <Select value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-auto" aria-label="業界で絞る">
          <option value="">すべての業界</option>
          {TOP_INDUSTRIES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Select>
        <Button variant="primary" onClick={draw} loading={loading} icon={<Shuffle className="size-4" />} className="ml-auto">別の企業を表示</Button>
      </Card>
      <p className="mb-3 text-xs text-muted">対象 {total.toLocaleString()} 社から{Math.min(COUNT, total)}社を無作為に表示しています。</p>
      <ErrorBox error={error} />
      {loading && !hits && <LoadingBlock />}
      {hits && hits.length === 0 && (
        <EmptyState icon={<Shuffle className="size-5" />} title="対象の企業がありません">
          {onlyUnviewed ? "未閲覧の企業がありません。条件を変えるか、" : ""}企業データベースに企業を追加（設定 → 企業データ取込）すると、知らない企業と出会えます。
        </EmptyState>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {hits?.map((h) => <CompanyCard key={h.company.id} hit={h} />)}
      </div>
    </div>
  );
}
