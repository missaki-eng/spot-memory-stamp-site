"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Star, Upload, Trash2, Search } from "lucide-react";
import type { CompanySearchParams, DataOrigin } from "@/lib/types";
import { useQuery } from "@/lib/hooks";
import { DATA_ORIGIN, DEFAULT_GRAD_YEAR } from "@/lib/constants";
import { industryName } from "@/lib/industries-data";
import { dateJa } from "@/lib/format";
import { deleteCompany } from "@/lib/services/companies";
import { Button, Card, Checkbox, EmptyState, ErrorBox, Input, LoadingBlock, PageHeader, Select, useToast, cx } from "@/components/ui";
import { CompanyFormModal, CompanyLogo, DataBadges, RecruitmentBadge, useCompanyActions } from "@/components/company";
import { SORTS } from "@/components/search-results";

const PAGE = 50;

function CompaniesInner() {
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (sp.get("new") === "1") setOpen(true); }, [sp]);
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [fav, setFav] = useState(false);
  const [origin, setOrigin] = useState<"" | DataOrigin>("");
  const [sort, setSort] = useState<NonNullable<CompanySearchParams["sort"]>>("updated");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { toast, confirm } = useToast();
  const actions = useCompanyActions();

  const params = useMemo<CompanySearchParams>(() => ({
    q: applied || undefined, favoritesOnly: fav, dataOrigins: origin ? [origin] : [], sort, limit: PAGE, offset: page * PAGE, graduationYear: DEFAULT_GRAD_YEAR,
  }), [applied, fav, origin, sort, page]);
  const { data, error, loading, reload } = useQuery(`db:${JSON.stringify(params)}`, (r) => r.searchCompanies(params));
  const { data: apps } = useQuery("apps:all", (r) => r.list("applications"));
  const { data: statuses } = useQuery("statuses", (r) => r.list("selection_statuses"));
  const appBy = new Map((apps ?? []).map((a) => [a.company_id, a]));
  const label = new Map((statuses ?? []).map((s) => [s.key, s.label]));
  const pages = data ? Math.ceil(data.total / PAGE) : 0;

  const bulkDelete = async () => {
    if (!selected.size) return;
    if (!(await confirm(`選択した ${selected.size} 社を削除します。応募・メモ・調査履歴など関連データも削除されます。よろしいですか？`, { danger: true, ok: "削除する" }))) return;
    for (const id of selected) await deleteCompany(id);
    toast(`${selected.size}社を削除しました`);
    setSelected(new Set());
  };
  const toggleSel = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div>
      <PageHeader title="企業データベース" description="登録したすべての企業。情報源・取得日つきで管理し、重複登録は自動で防止します。"
        actions={<>
          <Link href="/settings#import"><Button icon={<Upload className="size-4" />}>一括取込</Button></Link>
          <Button variant="primary" onClick={() => setOpen(true)} icon={<Plus className="size-4" />}>企業を登録</Button>
        </>} />
      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); setPage(0); }} className="flex min-w-[240px] flex-1 gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="企業名・事業内容で絞り込み" aria-label="絞り込み" />
          <Button type="submit" icon={<Search className="size-4" />}>検索</Button>
        </form>
        <Checkbox label="お気に入りのみ" checked={fav} onChange={(v) => { setFav(v); setPage(0); }} />
        <Select value={origin} onChange={(e) => { setOrigin(e.target.value as typeof origin); setPage(0); }} className="w-auto" aria-label="データ元">
          <option value="">すべてのデータ元</option>
          {Object.entries(DATA_ORIGIN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="w-auto" aria-label="並び順">
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </Select>
      </Card>
      {selected.size > 0 && (
        <div className="mb-3 flex items-center gap-3 rounded-md bg-navy-50 px-3 py-2 text-sm">
          {selected.size}社を選択中
          <Button size="sm" variant="danger" onClick={bulkDelete} icon={<Trash2 className="size-4" />}>削除</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>選択解除</Button>
        </div>
      )}
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data && <LoadingBlock />}
      {data && data.total === 0 && (
        <Card><EmptyState title={applied || fav || origin ? "条件に合う企業がありません" : "まだ企業が登録されていません"}
          action={<><Button variant="primary" onClick={() => setOpen(true)}>企業を登録</Button><Link href="/explore?mode=public"><Button>公的データベースから探す</Button></Link></>}>
          企業探索・AI探索・公的データベース検索・CSV取込から企業を追加できます。
        </EmptyState></Card>
      )}
      {data && data.total > 0 && (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[860px] text-[13px]">
              <thead className="bg-slate-50 text-left text-xs text-muted">
                <tr>
                  <th className="w-8 px-3 py-2"><input type="checkbox" aria-label="すべて選択" className="accent-navy-800"
                    checked={data.hits.length > 0 && data.hits.every((h) => selected.has(h.company.id))}
                    onChange={(e) => setSelected(e.target.checked ? new Set(data.hits.map((h) => h.company.id)) : new Set())} /></th>
                  <th className="px-3 py-2 font-medium">企業名</th>
                  <th className="px-3 py-2 font-medium">業界</th>
                  <th className="px-3 py-2 font-medium">所在地</th>
                  <th className="px-3 py-2 text-right font-medium">従業員</th>
                  <th className="px-3 py-2 font-medium">29卒採用</th>
                  <th className="px-3 py-2 font-medium">選考状況</th>
                  <th className="px-3 py-2 font-medium">データ元</th>
                  <th className="px-3 py-2 font-medium">更新</th>
                  <th className="w-8 px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.hits.map((h) => {
                  const c = h.company;
                  const app = appBy.get(c.id);
                  return (
                    <tr key={c.id} className={cx("hover:bg-navy-50/40", selected.has(c.id) && "bg-navy-50/60")}>
                      <td className="px-3 py-2"><input type="checkbox" aria-label={`${c.name}を選択`} className="accent-navy-800" checked={selected.has(c.id)} onChange={() => toggleSel(c.id)} /></td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <CompanyLogo company={c} size={26} />
                          <Link href={`/companies/${c.id}`} className="font-medium text-ink hover:text-navy-700 hover:underline">{c.name}</Link>
                          <DataBadges company={c} />
                        </div>
                      </td>
                      <td className="px-3 py-2 text-muted">{h.industryIds[0] ? industryName(h.industryIds[0]) : c.industry_label ?? "—"}</td>
                      <td className="px-3 py-2 text-muted">{c.prefecture ?? "—"}</td>
                      <td className="tabular px-3 py-2 text-right text-muted">{c.employees?.toLocaleString() ?? "—"}</td>
                      <td className="px-3 py-2"><RecruitmentBadge status={h.recruitment?.status} /></td>
                      <td className="px-3 py-2 text-muted">{app ? label.get(app.status) ?? app.status : "—"}</td>
                      <td className="px-3 py-2 text-xs text-muted">{DATA_ORIGIN[c.data_origin]}</td>
                      <td className="px-3 py-2 text-xs text-muted">{dateJa(c.updated_at)}</td>
                      <td className="px-3 py-2">
                        <button type="button" aria-label="お気に入り" onClick={() => actions.favorite(c.id)}>
                          <Star className={cx("size-4", h.saved?.is_favorite ? "fill-amber-400 text-amber-500" : "text-slate-300 hover:text-amber-400")} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-line px-3 py-2 text-xs text-muted">
            <span>{data.total.toLocaleString()}社</span>
            {pages > 1 && (
              <div className="flex items-center gap-2">
                <Button size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>前へ</Button>
                <span className="tabular">{page + 1} / {pages}</span>
                <Button size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>次へ</Button>
              </div>
            )}
          </div>
        </Card>
      )}
      <CompanyFormModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

export default function CompaniesPage() {
  return <Suspense><CompaniesInner /></Suspense>;
}
