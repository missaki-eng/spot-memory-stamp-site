"use client";
import { useMemo, useState } from "react";
import type { CompanySearchParams } from "@/lib/types";
import { useQuery } from "@/lib/hooks";
import { explainHit } from "@/lib/search";
import { Button, EmptyState, ErrorBox, LoadingBlock, Select } from "./ui";
import { CompanyCard } from "./company";
import { Search } from "lucide-react";

export const SORTS: { id: NonNullable<CompanySearchParams["sort"]>; label: string }[] = [
  { id: "balanced", label: "バランス（日替わり・偏り抑制）" },
  { id: "relevance", label: "キーワード一致度" },
  { id: "name", label: "企業名順" },
  { id: "employees", label: "従業員数が多い順" },
  { id: "salary", label: "初任給が高い順" },
  { id: "updated", label: "更新が新しい順" },
];

/** 検索条件を受け取り、ページング付きで企業カードを表示する */
export function SearchResults({ params, pageSize = 24, emptyAction }: { params: CompanySearchParams; pageSize?: number; emptyAction?: React.ReactNode }) {
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<NonNullable<CompanySearchParams["sort"]>>(params.sort ?? "balanced");
  const full = useMemo(() => ({ ...params, sort, limit: pageSize, offset: page * pageSize }), [params, sort, page, pageSize]);
  const key = `search:${JSON.stringify(full)}`;
  const { data, error, loading, reload } = useQuery(key, (r) => r.searchCompanies(full));
  const [lastKey, setLastKey] = useState(JSON.stringify(params));
  if (JSON.stringify(params) !== lastKey) { setLastKey(JSON.stringify(params)); setPage(0); }

  const pages = data ? Math.ceil(data.total / pageSize) : 0;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-muted" aria-live="polite">
          {data ? <><span className="tabular font-semibold text-ink">{data.total.toLocaleString()}</span> 社が該当</> : "検索中…"}
        </div>
        <label className="flex items-center gap-2 text-xs text-muted">
          並び順
          <Select value={sort} onChange={(e) => { setSort(e.target.value as typeof sort); setPage(0); }} className="h-8 w-auto text-[13px]">
            {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </label>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data && <LoadingBlock label="検索中…" />}
      {data && data.hits.length === 0 && (
        <EmptyState icon={<Search className="size-5" />} title="条件に合う企業が見つかりません" action={emptyAction}>
          条件をゆるめるか、企業データベースに企業を追加してください。採用状況や初任給は、情報が登録されている企業のみ条件に一致します。
        </EmptyState>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data?.hits.map((h) => <CompanyCard key={h.company.id} hit={{ ...h, reasons: explainHit(full, h) }} year={params.graduationYear} />)}
      </div>
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <Button size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>前へ</Button>
          <span className="tabular text-xs text-muted">{page + 1} / {pages}</span>
          <Button size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>次へ</Button>
        </div>
      )}
    </div>
  );
}
