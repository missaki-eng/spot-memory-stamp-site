"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, Settings2, ArrowUp, ArrowDown, Trash2, CalendarClock } from "lucide-react";
import type { Application, Company, SelectionStatus, StatusCategory } from "@/lib/types";
import type { Repo } from "@/lib/repo/types";
import { useQuery } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { STATUS_CATEGORY } from "@/lib/constants";
import { industryName } from "@/lib/industries-data";
import { dateJa, relDays } from "@/lib/format";
import { addStatus, ensureStatuses, getOrCreateApplication, removeStatus, setApplicationStatus } from "@/lib/services/applications";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, LoadingBlock, Modal, PageHeader, Segmented, Select, useToast, cx } from "@/components/ui";
import { CompanyLogo } from "@/components/company";
import { StatusSelect } from "@/components/selection";
import { CompanyPicker } from "../explore/related";

async function load(repo: Repo) {
  const statuses = await ensureStatuses();
  const [apps, companies, events, inds] = await Promise.all([
    repo.list("applications"), repo.list("companies"), repo.list("selection_events"), repo.list("company_industries"),
  ]);
  return { statuses, apps, companies: new Map(companies.map((c) => [c.id, c])), events, inds };
}

const CAT_TONE: Record<StatusCategory, string> = { pre: "bg-slate-400", active: "bg-navy-500", offer: "bg-emerald-500", closed: "bg-slate-300" };
const PRIORITY_LABEL: Record<number, string> = { 1: "志望度 高", 2: "志望度 中", 3: "志望度 低" };

export default function ApplicationsPage() {
  const { data, error, loading, reload } = useQuery("applications", load);
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [hideClosed, setHideClosed] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const { toast } = useToast();

  const nextEvent = useMemo(() => {
    const m = new Map<string, string>();
    const now = new Date().toISOString();
    for (const e of [...(data?.events ?? [])].sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""))) {
      if (e.scheduled_at && e.scheduled_at >= now && !m.has(e.application_id)) m.set(e.application_id, `${e.stage} ${dateJa(e.scheduled_at, true)}`);
    }
    return m;
  }, [data]);
  const indOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of data?.inds ?? []) if (i.is_primary || !m.has(i.company_id)) m.set(i.company_id, i.industry_id);
    return m;
  }, [data]);

  if (loading && !data) return <LoadingBlock />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return null;
  const statuses = data.statuses.filter((s) => !hideClosed || s.category !== "closed");
  const appsFor = (key: string) => data.apps.filter((a) => a.status === key);

  const drop = async (key: string) => {
    const app = data.apps.find((a) => a.id === dragId);
    setDragId(null); setOver(null);
    if (app && app.status !== key) await setApplicationStatus(app, key);
  };

  const card = (a: Application, c: Company | undefined) => (
    <div key={a.id} draggable onDragStart={(e) => { setDragId(a.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDragId(null)}
      className={cx("rounded-md border border-line bg-white p-2.5 shadow-sm", dragId === a.id && "opacity-50")}>
      <div className="flex items-start gap-2">
        {c && <CompanyLogo company={c} size={24} />}
        <Link href={`/companies/${a.company_id}?tab=selection`} className="min-w-0 flex-1 text-[13px] leading-snug font-medium text-ink hover:underline">{c?.name ?? "（削除済み）"}</Link>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        {indOf.get(a.company_id) && <Badge tone="gray">{industryName(indOf.get(a.company_id))}</Badge>}
        {a.priority && <Badge tone={a.priority === 1 ? "red" : "gray"}>{PRIORITY_LABEL[a.priority]}</Badge>}
      </div>
      {nextEvent.get(a.id) && <div className="mt-1 flex items-center gap-1 text-[11px] text-navy-700"><CalendarClock className="size-3" />{nextEvent.get(a.id)}</div>}
      {a.next_action && <div className="mt-1 text-[11px] text-muted">次: {a.next_action}{a.next_action_date ? `（${relDays(a.next_action_date)}）` : ""}</div>}
      <StatusSelect statuses={data.statuses} value={a.status} onChange={(v) => setApplicationStatus(a, v)} className="mt-2 h-7 text-xs lg:hidden" />
    </div>
  );

  return (
    <div>
      <PageHeader title="選考管理" description="企業ごとの選考状況を管理します。カードをドラッグしてステータスを変更できます（スマホはプルダウン）。"
        actions={<>
          <Segmented value={view} onChange={setView} options={[{ id: "kanban", label: "カンバン" }, { id: "list", label: "一覧" }]} />
          <Button onClick={() => setStatusOpen(true)} icon={<Settings2 className="size-4" />}>ステータス編集</Button>
          <Button variant="primary" onClick={() => setAddOpen(true)} icon={<Plus className="size-4" />}>企業を追加</Button>
        </>} />
      <label className="mb-3 flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" className="accent-navy-800" checked={hideClosed} onChange={(e) => setHideClosed(e.target.checked)} />辞退・不合格の列を隠す
      </label>

      {data.apps.length === 0 && (
        <Card className="mb-4"><EmptyState title="選考管理中の企業はありません" action={<Button variant="primary" onClick={() => setAddOpen(true)}>企業を追加</Button>}>企業詳細の「エントリー登録」からも追加できます。</EmptyState></Card>
      )}

      {view === "kanban" ? (
        <div className="scrollbar-thin -mx-3 flex gap-3 overflow-x-auto px-3 pb-3 sm:mx-0 sm:px-0">
          {statuses.map((s) => {
            const list = appsFor(s.key);
            return (
              <div key={s.id} onDragOver={(e) => { e.preventDefault(); setOver(s.key); }} onDragLeave={() => setOver((o) => (o === s.key ? null : o))} onDrop={() => drop(s.key)}
                className={cx("flex w-60 shrink-0 flex-col rounded-lg bg-slate-100/70 p-2", over === s.key && "ring-2 ring-navy-300")} aria-label={`${s.label}の列`}>
                <div className="mb-2 flex items-center gap-1.5 px-1">
                  <span className={cx("size-2 rounded-full", CAT_TONE[s.category])} />
                  <span className="text-[13px] font-semibold">{s.label}</span>
                  <span className="tabular ml-auto text-xs text-muted">{list.length}</span>
                </div>
                <div className="flex min-h-16 flex-col gap-2">{list.map((a) => card(a, data.companies.get(a.company_id)))}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead className="bg-slate-50 text-left text-xs text-muted">
                <tr><th className="px-3 py-2 font-medium">企業</th><th className="px-3 py-2 font-medium">ステータス</th><th className="px-3 py-2 font-medium">エントリー日</th><th className="px-3 py-2 font-medium">ES提出日</th><th className="px-3 py-2 font-medium">次の予定</th><th className="px-3 py-2 font-medium">志望度</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...data.apps].sort((a, b) => (data.statuses.find((s) => s.key === a.status)?.sort_order ?? 0) - (data.statuses.find((s) => s.key === b.status)?.sort_order ?? 0)).map((a) => (
                  <tr key={a.id}>
                    <td className="px-3 py-2"><Link href={`/companies/${a.company_id}?tab=selection`} className="font-medium hover:underline">{data.companies.get(a.company_id)?.name ?? "（削除済み）"}</Link></td>
                    <td className="px-3 py-2"><StatusSelect statuses={data.statuses} value={a.status} onChange={(v) => setApplicationStatus(a, v)} className="h-8 w-40 text-xs" /></td>
                    <td className="px-3 py-2 text-muted">{dateJa(a.entry_date)}</td>
                    <td className="px-3 py-2 text-muted">{dateJa(a.es_submitted_date)}</td>
                    <td className="px-3 py-2 text-muted">{nextEvent.get(a.id) ?? (a.next_action ? `${a.next_action} ${a.next_action_date ? dateJa(a.next_action_date) : ""}` : "—")}</td>
                    <td className="px-3 py-2 text-muted">{a.priority ? PRIORITY_LABEL[a.priority] : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="選考管理に企業を追加">
        <p className="mb-2 text-xs text-muted">企業データベースに登録済みの企業から選びます。未登録の企業は先に企業データベースで登録してください。</p>
        <CompanyPicker onPick={async (c) => { await getOrCreateApplication(c.id, "interested"); toast(`「${c.name}」を追加しました`); setAddOpen(false); }} />
      </Modal>
      <StatusEditor open={statusOpen} onClose={() => setStatusOpen(false)} statuses={data.statuses} apps={data.apps} />
    </div>
  );
}

function StatusEditor({ open, onClose, statuses, apps }: { open: boolean; onClose: () => void; statuses: SelectionStatus[]; apps: Application[] }) {
  const [label, setLabel] = useState("");
  const [cat, setCat] = useState<StatusCategory>("active");
  const { toast, confirm } = useToast();
  const repo = getRepo();
  const move = async (i: number, d: -1 | 1) => {
    const a = statuses[i], b = statuses[i + d];
    if (!a || !b) return;
    await repo.update("selection_statuses", a.id, { sort_order: b.sort_order });
    await repo.update("selection_statuses", b.id, { sort_order: a.sort_order === b.sort_order ? a.sort_order + d : a.sort_order });
  };
  return (
    <Modal open={open} onClose={onClose} title="選考ステータスの編集" wide>
      <p className="mb-3 text-xs text-muted">企業ごとに異なる選考フローに合わせて、ステータスの追加・名称変更・並べ替え・削除ができます。</p>
      <ul className="divide-y divide-line rounded-md border border-line">
        {statuses.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2 px-3 py-1.5">
            <Input defaultValue={s.label} className="h-8 flex-1" aria-label="ステータス名" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.label) void repo.update("selection_statuses", s.id, { label: v }); }} />
            <Select value={s.category} className="h-8 w-28 text-xs" aria-label="区分" onChange={(e) => repo.update("selection_statuses", s.id, { category: e.target.value as StatusCategory })}>
              {Object.entries(STATUS_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <span className="tabular w-8 text-right text-xs text-muted">{apps.filter((a) => a.status === s.key).length}</span>
            <button type="button" aria-label="上へ" disabled={i === 0} onClick={() => move(i, -1)} className="p-1 text-slate-400 hover:text-ink disabled:opacity-30"><ArrowUp className="size-4" /></button>
            <button type="button" aria-label="下へ" disabled={i === statuses.length - 1} onClick={() => move(i, 1)} className="p-1 text-slate-400 hover:text-ink disabled:opacity-30"><ArrowDown className="size-4" /></button>
            <button type="button" aria-label="削除" className="p-1 text-slate-300 hover:text-red-600" onClick={async () => {
              if (statuses.length <= 1) return;
              const fallback = statuses.find((x) => x.id !== s.id && x.category === s.category) ?? statuses.find((x) => x.id !== s.id)!;
              const n = apps.filter((a) => a.status === s.key).length;
              if (!(await confirm(`「${s.label}」を削除しますか？${n ? `\n使用中の${n}件は「${fallback.label}」に移動します。` : ""}`, { danger: true }))) return;
              await removeStatus(s, fallback.key);
            }}><Trash2 className="size-4" /></button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <Field label="新しいステータス" className="flex-1"><Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="例: グループディスカッション" /></Field>
        <Field label="区分">
          <Select value={cat} onChange={(e) => setCat(e.target.value as StatusCategory)} className="w-28">{Object.entries(STATUS_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Button variant="primary" disabled={!label.trim()} onClick={async () => {
          const last = [...statuses].reverse().find((s) => s.category === cat) ?? statuses[statuses.length - 1];
          await addStatus(label, cat, last?.sort_order ?? 0);
          setLabel(""); toast("追加しました");
        }}>追加</Button>
      </div>
    </Modal>
  );
}
