"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Trash2, Pencil, CheckSquare } from "lucide-react";
import type { CalendarEvent, CalendarEventType, Company, Priority, Task } from "@/lib/types";
import type { Repo } from "@/lib/repo/types";
import { useQuery } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { CALENDAR_TYPE, PRIORITY, TASK_CATEGORIES } from "@/lib/constants";
import { dateJa, fromLocalInput, relDays, toLocalInput, weekdayJa, ymd } from "@/lib/format";
import { Badge, Button, Card, Checkbox, ErrorBox, Field, Input, LoadingBlock, Modal, PageHeader, Segmented, Select, Tabs, Textarea, useToast, cx } from "@/components/ui";

async function load(repo: Repo) {
  const [events, tasks, companies] = await Promise.all([repo.list("calendar_events"), repo.list("tasks"), repo.list("companies", { order: { column: "name" } })]);
  return { events, tasks, companies };
}

const startOfWeek = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - x.getDay()); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const timeOf = (iso: string) => { const d = new Date(iso); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };

function CalendarInner() {
  const sp = useSearchParams();
  const [tab, setTab] = useState<"calendar" | "tasks">(sp.get("tab") === "tasks" ? "tasks" : "calendar");
  const { data, error, loading, reload } = useQuery("calendar", load);
  if (loading && !data) return <LoadingBlock />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return null;
  return (
    <div>
      <PageHeader title="カレンダー・タスク管理" description="面接・説明会・ES提出期限・Webテスト・OB/OG訪問・インターン・企業研究・自己分析を管理します。" />
      <Tabs tabs={[{ id: "calendar", label: "カレンダー" }, { id: "tasks", label: `タスク（未完了 ${data.tasks.filter((t) => !t.done).length}）` }]} value={tab} onChange={setTab} className="mb-4" />
      {tab === "calendar" ? <CalendarView data={data} /> : <TaskView data={data} />}
    </div>
  );
}
export default function CalendarPage() { return <Suspense><CalendarInner /></Suspense>; }

type Data = Awaited<ReturnType<typeof load>>;

function CalendarView({ data }: { data: Data }) {
  const [mode, setMode] = useState<"month" | "week" | "list">("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [edit, setEdit] = useState<Partial<CalendarEvent> | null>(null);
  const today = ymd();
  const evByDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const e of [...data.events].sort((a, b) => a.start_at.localeCompare(b.start_at))) {
      const k = ymd(new Date(e.start_at));
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return m;
  }, [data.events]);
  const taskByDay = useMemo(() => {
    const m = new Map<string, Task[]>();
    for (const t of data.tasks) if (t.due_date && !t.done) m.set(t.due_date, [...(m.get(t.due_date) ?? []), t]);
    return m;
  }, [data.tasks]);

  const move = (d: -1 | 1) => setCursor((c) => (mode === "month" ? new Date(c.getFullYear(), c.getMonth() + d, 1) : addDays(c, 7 * d)));
  const newAt = (day: Date) => { const s = new Date(day); s.setHours(10, 0, 0, 0); setEdit({ start_at: s.toISOString(), end_at: new Date(s.getTime() + 3600000).toISOString(), type: "other" }); };
  const title = mode === "month" ? `${cursor.getFullYear()}年${cursor.getMonth() + 1}月` : mode === "week" ? `${dateJa(ymd(startOfWeek(cursor)))} 〜 ${dateJa(ymd(addDays(startOfWeek(cursor), 6)))}` : "今後の予定";

  const chip = (e: CalendarEvent) => (
    <button key={e.id} type="button" onClick={(ev) => { ev.stopPropagation(); setEdit(e); }} className="block w-full truncate rounded px-1 py-0.5 text-left text-[11px] text-white" style={{ background: CALENDAR_TYPE[e.type].color }} title={e.title}>
      {!e.all_day && <span className="opacity-80">{timeOf(e.start_at)} </span>}{e.title}
    </button>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {mode !== "list" && <>
          <Button size="sm" onClick={() => move(-1)} aria-label="前へ" icon={<ChevronLeft className="size-4" />} />
          <Button size="sm" onClick={() => setCursor(new Date())}>今日</Button>
          <Button size="sm" onClick={() => move(1)} aria-label="次へ" icon={<ChevronRight className="size-4" />} />
        </>}
        <h2 className="text-base font-semibold">{title}</h2>
        <div className="ml-auto flex items-center gap-2">
          <Segmented value={mode} onChange={setMode} options={[{ id: "month", label: "月" }, { id: "week", label: "週" }, { id: "list", label: "一覧" }]} />
          <Button variant="primary" size="sm" onClick={() => newAt(new Date())} icon={<Plus className="size-4" />}>予定を追加</Button>
        </div>
      </div>
      <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1">
        {Object.entries(CALENDAR_TYPE).map(([k, v]) => <span key={k} className="flex items-center gap-1 text-[11px] text-muted"><span className="size-2.5 rounded-sm" style={{ background: v.color }} />{v.label}</span>)}
      </div>

      {mode === "month" && (() => {
        const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
        const start = startOfWeek(first);
        const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
        return (
          <Card className="overflow-hidden">
            <div className="grid grid-cols-7 border-b border-line bg-slate-50 text-center text-[11px] text-muted">
              {"日月火水木金土".split("").map((d, i) => <div key={d} className={cx("py-1.5", i === 0 && "text-red-600", i === 6 && "text-sky-700")}>{d}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const k = ymd(d);
                const inMonth = d.getMonth() === cursor.getMonth();
                const evs = evByDay.get(k) ?? [];
                const ts = taskByDay.get(k) ?? [];
                return (
                  <div key={k} role="button" tabIndex={0} onClick={() => newAt(d)} onKeyDown={(e) => e.key === "Enter" && newAt(d)} aria-label={`${dateJa(k)}に予定を追加`}
                    className={cx("min-h-20 cursor-pointer border-r border-b border-line p-1 last:border-r-0 hover:bg-navy-50/40 sm:min-h-24", !inMonth && "bg-slate-50/70 text-slate-400")}>
                    <div className={cx("mb-0.5 text-right text-[11px]", k === today && "font-bold text-navy-800")}>
                      <span className={cx(k === today && "rounded-full bg-navy-800 px-1.5 py-0.5 text-white")}>{d.getDate()}</span>
                    </div>
                    <div className="space-y-0.5">
                      {evs.slice(0, 3).map(chip)}
                      {evs.length > 3 && <div className="text-[10px] text-muted">他{evs.length - 3}件</div>}
                      {ts.length > 0 && <div className="flex items-center gap-0.5 truncate text-[10px] text-emerald-700"><CheckSquare className="size-3" />タスク{ts.length}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })()}

      {mode === "week" && (
        <div className="grid gap-2 md:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(cursor), i)).map((d) => {
            const k = ymd(d);
            return (
              <Card key={k} className={cx("min-h-40 p-2", k === today && "border-navy-400")}>
                <div className="mb-1 flex items-center justify-between">
                  <span className={cx("text-xs font-semibold", d.getDay() === 0 && "text-red-600", d.getDay() === 6 && "text-sky-700")}>{d.getMonth() + 1}/{d.getDate()}（{weekdayJa(d)}）</span>
                  <button type="button" aria-label={`${dateJa(k)}に予定を追加`} className="text-slate-400 hover:text-ink" onClick={() => newAt(d)}><Plus className="size-3.5" /></button>
                </div>
                <div className="space-y-1">
                  {(evByDay.get(k) ?? []).map(chip)}
                  {(taskByDay.get(k) ?? []).map((t) => <div key={t.id} className="truncate rounded border border-emerald-200 bg-emerald-50 px-1 py-0.5 text-[11px] text-emerald-800">☐ {t.title}</div>)}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {mode === "list" && (
        <Card>
          <ul className="divide-y divide-line">
            {data.events.filter((e) => e.start_at >= new Date(Date.now() - 86400000).toISOString()).sort((a, b) => a.start_at.localeCompare(b.start_at)).map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="h-9 w-1 rounded-full" style={{ background: CALENDAR_TYPE[e.type].color }} />
                <div className="w-28 shrink-0 text-xs text-muted">{dateJa(e.start_at)}<br />{e.all_day ? "終日" : timeOf(e.start_at)}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{e.title}</div>
                  <div className="text-[11px] text-muted">{CALENDAR_TYPE[e.type].label}{e.location ? ` ・ ${e.location}` : ""}</div>
                </div>
                <Badge tone="navy">{relDays(e.start_at)}</Badge>
                <button type="button" aria-label="編集" className="text-slate-400 hover:text-ink" onClick={() => setEdit(e)}><Pencil className="size-3.5" /></button>
              </li>
            ))}
            {data.events.length === 0 && <li className="px-4 py-8 text-center text-xs text-muted">予定はありません</li>}
          </ul>
        </Card>
      )}
      {edit && <EventModal ev={edit} companies={data.companies} onClose={() => setEdit(null)} />}
    </div>
  );
}

function EventModal({ ev, companies, onClose }: { ev: Partial<CalendarEvent>; companies: Company[]; onClose: () => void }) {
  const { toast, confirm } = useToast();
  const [f, setF] = useState({
    title: ev.title ?? "", type: (ev.type ?? "other") as CalendarEventType, start: toLocalInput(ev.start_at), end: toLocalInput(ev.end_at),
    all_day: ev.all_day ?? false, location: ev.location ?? "", url: ev.url ?? "", company_id: ev.company_id ?? "", notes: ev.notes ?? "",
  });
  const save = async () => {
    if (!f.title.trim()) { toast("タイトルを入力してください", "error"); return; }
    const start = fromLocalInput(f.start);
    if (!start) { toast("開始日時を入力してください", "error"); return; }
    const end = fromLocalInput(f.end);
    if (end && end < start) { toast("終了は開始より後にしてください", "error"); return; }
    const row = { title: f.title.trim(), type: f.type, start_at: start, end_at: end, all_day: f.all_day, location: f.location || null, url: f.url || null, company_id: f.company_id || null, notes: f.notes || null };
    try {
      if (ev.id) await getRepo().update("calendar_events", ev.id, row); else await getRepo().insert("calendar_events", row);
      onClose();
    } catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
  };
  return (
    <Modal open onClose={onClose} title={ev.id ? "予定を編集" : "予定を追加"}
      footer={<>
        {ev.id && <Button variant="danger" className="mr-auto" onClick={async () => { if (await confirm("この予定を削除しますか？", { danger: true })) { await getRepo().remove("calendar_events", ev.id!); onClose(); } }} icon={<Trash2 className="size-4" />}>削除</Button>}
        <Button onClick={onClose}>キャンセル</Button><Button variant="primary" onClick={save}>保存</Button>
      </>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="タイトル *" className="sm:col-span-2"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus /></Field>
        <Field label="種類">
          <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as CalendarEventType })}>{Object.entries(CALENDAR_TYPE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        </Field>
        <Field label="関連企業">
          <Select value={f.company_id} onChange={(e) => setF({ ...f, company_id: e.target.value })}>
            <option value="">なし</option>
            {companies.slice(0, 2000).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="開始 *"><Input type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
        <Field label="終了"><Input type="datetime-local" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Checkbox label="終日" checked={f.all_day} onChange={(v) => setF({ ...f, all_day: v })} /></div>
        <Field label="場所"><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
        <Field label="URL"><Input type="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></Field>
        <Field label="メモ" className="sm:col-span-2"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        {ev.selection_event_id && <p className="text-[11px] text-muted sm:col-span-2">この予定は選考記録と連動しています。</p>}
      </div>
    </Modal>
  );
}

function TaskView({ data }: { data: Data }) {
  const { toast, confirm } = useToast();
  const [edit, setEdit] = useState<Partial<Task> | null>(null);
  const [quick, setQuick] = useState("");
  const [showDone, setShowDone] = useState(false);
  const today = ymd();
  const cname = new Map(data.companies.map((c) => [c.id, c.name]));
  const open = data.tasks.filter((t) => !t.done);
  const order = (a: Task, b: Task) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || ["high", "medium", "low"].indexOf(a.priority) - ["high", "medium", "low"].indexOf(b.priority);
  const groups = [
    { label: "期限切れ", items: open.filter((t) => t.due_date && t.due_date < today) },
    { label: "今日", items: open.filter((t) => t.due_date === today) },
    { label: "今後", items: open.filter((t) => t.due_date && t.due_date > today) },
    { label: "期限なし", items: open.filter((t) => !t.due_date) },
  ];
  const toggle = (t: Task) => getRepo().update("tasks", t.id, { done: !t.done, done_at: !t.done ? new Date().toISOString() : null });
  const row = (t: Task) => (
    <li key={t.id} className="flex items-center gap-3 px-4 py-2">
      <input type="checkbox" checked={t.done} onChange={() => toggle(t)} className="size-4 accent-navy-800" aria-label={`${t.title}を${t.done ? "未完了に戻す" : "完了"}`} />
      <div className="min-w-0 flex-1">
        <div className={cx("truncate text-[13px]", t.done && "text-muted line-through")}>{t.title}</div>
        <div className="text-[11px] text-muted">
          {t.due_date ? `${dateJa(t.due_date)}（${relDays(t.due_date)}）` : "期限なし"}{t.category ? ` ・ ${t.category}` : ""}
          {t.company_id && cname.get(t.company_id) && <> ・ <Link href={`/companies/${t.company_id}`} className="hover:underline">{cname.get(t.company_id)}</Link></>}
        </div>
      </div>
      <Badge tone={PRIORITY[t.priority].tone}>優先度 {PRIORITY[t.priority].label}</Badge>
      <button type="button" aria-label="編集" className="text-slate-400 hover:text-ink" onClick={() => setEdit(t)}><Pencil className="size-3.5" /></button>
      <button type="button" aria-label="削除" className="text-slate-300 hover:text-red-600" onClick={async () => { if (await confirm("このタスクを削除しますか？", { danger: true })) await getRepo().remove("tasks", t.id); }}><Trash2 className="size-3.5" /></button>
    </li>
  );
  return (
    <div className="space-y-4">
      <Card className="p-3">
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!quick.trim()) return; await getRepo().insert("tasks", { title: quick.trim(), due_date: today, priority: "medium" }); setQuick(""); toast("今日のタスクに追加しました"); }}>
          <Input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="タスクを入力してEnter（期限: 今日）" aria-label="新しいタスク" />
          <Button type="submit" variant="primary">追加</Button>
          <Button onClick={() => setEdit({ priority: "medium" })}>詳細を指定</Button>
        </form>
      </Card>
      {groups.map((g) => g.items.length > 0 && (
        <Card key={g.label}>
          <div className={cx("border-b border-line px-4 py-2 text-xs font-semibold", g.label === "期限切れ" ? "text-red-700" : "text-muted")}>{g.label}（{g.items.length}）</div>
          <ul className="divide-y divide-line">{[...g.items].sort(order).map(row)}</ul>
        </Card>
      ))}
      {open.length === 0 && <p className="py-6 text-center text-sm text-muted">未完了のタスクはありません</p>}
      <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" className="accent-navy-800" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />完了済みを表示（{data.tasks.length - open.length}件）</label>
      {showDone && <Card><ul className="divide-y divide-line">{data.tasks.filter((t) => t.done).sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? "")).map(row)}</ul></Card>}
      {edit && <TaskModal task={edit} companies={data.companies} onClose={() => setEdit(null)} />}
    </div>
  );
}

function TaskModal({ task, companies, onClose }: { task: Partial<Task>; companies: Company[]; onClose: () => void }) {
  const { toast } = useToast();
  const [f, setF] = useState({ title: task.title ?? "", due_date: task.due_date ?? "", priority: (task.priority ?? "medium") as Priority, category: task.category ?? "", company_id: task.company_id ?? "", notes: task.notes ?? "" });
  const save = async () => {
    if (!f.title.trim()) { toast("タイトルを入力してください", "error"); return; }
    const row = { title: f.title.trim(), due_date: f.due_date || null, priority: f.priority, category: f.category || null, company_id: f.company_id || null, notes: f.notes || null };
    if (task.id) await getRepo().update("tasks", task.id, row); else await getRepo().insert("tasks", row);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={task.id ? "タスクを編集" : "タスクを追加"} footer={<><Button onClick={onClose}>キャンセル</Button><Button variant="primary" onClick={save}>保存</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="タイトル *" className="sm:col-span-2"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus /></Field>
        <Field label="期限"><Input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></Field>
        <Field label="優先順位">
          <Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        </Field>
        <Field label="カテゴリ">
          <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">なし</option>{TASK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
        </Field>
        <Field label="関連企業">
          <Select value={f.company_id} onChange={(e) => setF({ ...f, company_id: e.target.value })}><option value="">なし</option>{companies.slice(0, 2000).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </Field>
        <Field label="メモ" className="sm:col-span-2"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
