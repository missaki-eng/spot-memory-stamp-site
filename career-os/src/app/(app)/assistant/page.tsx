"use client";
import { useMemo, useRef, useState, useEffect } from "react";
import Link from "next/link";
import { Sparkles, Send, Table2, BarChart3, Lightbulb } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { useQuery } from "@/lib/hooks";
import { computeStats, loadAll, ruleSuggestions, upcoming, withoutSample, type AllData } from "@/lib/services/stats";
import { industryName } from "@/lib/industries-data";
import { SELECTION_EVENT_TYPE, SIZE_SHORT } from "@/lib/constants";
import { AXIS, BAR_RADIUS, GRID, SEQ_NAVY } from "@/lib/chart-theme";
import { apiPost, ApiError } from "@/lib/api-client";
import { Button, Card, CardHeader, Checkbox, EmptyState, ErrorBox, LoadingBlock, Notice, PageHeader, Stat, Tabs, Textarea, cx } from "@/components/ui";
import { useSession } from "@/components/providers";

export default function AssistantPage() {
  const [tab, setTab] = useState<"analytics" | "chat">("analytics");
  const { data, error, loading, reload } = useQuery("dashboard", loadAll);
  return (
    <div>
      <PageHeader title="AIアシスタント・就活分析" description="就活全体を可視化し、判断材料としての提案を行います。推薦は強制しません。" />
      <Tabs tabs={[{ id: "analytics", label: "就活分析" }, { id: "chat", label: "AIアシスタント" }]} value={tab} onChange={setTab} className="mb-4" />
      {loading && !data && <LoadingBlock />}
      <ErrorBox error={error} onRetry={reload} />
      {data && (tab === "analytics" ? <Analytics data={data} /> : <Chat data={data} />)}
    </div>
  );
}

interface Datum { name: string; value: number }

function ChartCard({ title, sub, data, unit = "件", horizontal = false, empty }: { title: string; sub?: string; data: Datum[]; unit?: string; horizontal?: boolean; empty: string }) {
  const [table, setTable] = useState(false);
  const has = data.some((d) => d.value > 0);
  return (
    <Card>
      <CardHeader title={title} sub={sub} action={has && <Button size="sm" variant="ghost" onClick={() => setTable((t) => !t)} icon={table ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />}>{table ? "グラフ" : "表で見る"}</Button>} />
      <div className="p-4">
        {!has ? <p className="py-8 text-center text-xs text-muted">{empty}</p> : table ? (
          <table className="w-full text-[13px]"><tbody className="divide-y divide-line">
            {data.map((d) => <tr key={d.name}><td className="py-1.5">{d.name}</td><td className="tabular py-1.5 text-right">{d.value.toLocaleString()}{unit}</td></tr>)}
          </tbody></table>
        ) : (
          <div style={{ height: horizontal ? Math.max(160, data.length * 30 + 20) : 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              {horizontal ? (
                <BarChart data={data} layout="vertical" margin={{ top: 0, right: 36, left: 0, bottom: 0 }}>
                  <CartesianGrid {...GRID} horizontal={false} vertical />
                  <XAxis type="number" {...AXIS} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" {...AXIS} width={110} tick={{ fontSize: 11, fill: "#5f6b7a" }} />
                  <Tooltip formatter={(v) => [`${v}${unit}`, ""]} cursor={{ fill: "#f2f5f9" }} />
                  <Bar dataKey="value" fill={SEQ_NAVY} radius={[0, 4, 4, 0]} maxBarSize={18}>
                    <LabelList dataKey="value" position="right" style={{ fontSize: 11, fill: "#1b2430" }} />
                  </Bar>
                </BarChart>
              ) : (
                <BarChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="name" {...AXIS} interval={0} tick={{ fontSize: 11, fill: "#5f6b7a" }} />
                  <YAxis {...AXIS} allowDecimals={false} width={32} />
                  <Tooltip formatter={(v) => [`${v}${unit}`, ""]} cursor={{ fill: "#f2f5f9" }} />
                  <Bar dataKey="value" fill={SEQ_NAVY} radius={BAR_RADIUS} maxBarSize={40}>
                    <LabelList dataKey="value" position="top" style={{ fontSize: 11, fill: "#1b2430" }} />
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}

const toData = (rec: Record<string, number>, name: (k: string) => string) =>
  Object.entries(rec).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: name(k), value: v }));

function Analytics({ data }: { data: AllData }) {
  const [excludeSample, setExcludeSample] = useState(true);
  const d = useMemo(() => (excludeSample ? withoutSample(data) : data), [data, excludeSample]);
  const s = useMemo(() => computeStats(d), [d]);
  const rules = useMemo(() => ruleSuggestions(d, s), [d, s]);
  const { status } = useSession();
  const [ai, setAi] = useState<string[] | null>(null);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const hasSample = data.companies.some((c) => c.is_sample);

  const passRows = Object.entries(s.passRates).map(([k, v]) => ({ type: SELECTION_EVENT_TYPE[k as keyof typeof SELECTION_EVENT_TYPE] ?? k, ...v, rate: Math.round((v.passed / (v.passed + v.failed)) * 100) }));
  const appTotal = s.enteredCount;
  const topApp = toData(s.appsByIndustry, industryName)[0];

  const ask = async () => {
    setPending(true); setErr(null);
    try { setAi((await apiPost<{ suggestions: string[] }>("/api/ai/analyze", { stats: { ...s, unexplored: s.unexplored.map((u) => u.name) }, rules })).suggestions); }
    catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); }
    finally { setPending(false); }
  };

  return (
    <div className="space-y-5">
      {hasSample && <Checkbox label="サンプル（架空）データを集計から除外" checked={excludeSample} onChange={setExcludeSample} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="管理中の企業" value={s.companyCount} />
        <Stat label="エントリー済み" value={s.enteredCount} />
        <Stat label="選考中 / 内定" value={`${s.activeCount} / ${s.offerCount}`} />
        <Stat label="企業研究の進捗" value={s.trackedCount ? `${Math.round((s.trackedResearched / s.trackedCount) * 100)}%` : "—"} sub={`応募・お気に入り ${s.trackedCount}社中 ${s.trackedResearched}社をAI調査済み`} />
      </div>
      {s.companyCount === 0 && <Notice tone="gray">まだ集計できるデータがありません。企業の閲覧・応募・選考記録が増えるとグラフが表示されます（架空の統計は表示しません）。</Notice>}

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="業界別 企業閲覧数" sub="企業詳細を開いた回数の合計（大分類）" data={toData(s.viewsByIndustry, industryName)} unit="回" horizontal empty="まだ企業を閲覧していません" />
        <ChartCard title="業界別 応募数" sub="エントリー済み以降の企業（大分類）" data={toData(s.appsByIndustry, industryName)} unit="社" horizontal empty="まだ応募がありません" />
        <ChartCard title="企業規模別 応募数" data={(["large", "mid", "small", "unknown"] as const).map((k) => ({ name: SIZE_SHORT[k], value: s.appsBySize[k] ?? 0 }))} unit="社" empty="まだ応募がありません" />
        <ChartCard title="選考進捗" sub="ステータス別の企業数" data={s.byStatus.filter((x) => x.count > 0).map((x) => ({ name: x.label, value: x.count }))} unit="社" horizontal empty="選考管理に企業がありません" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title="選考通過率" sub="結果が出た選考記録（通過・不通過）から算出" />
          <div className="p-4">
            {passRows.length === 0 ? <p className="py-6 text-center text-xs text-muted">結果が記録された選考はまだありません</p> : (
              <table className="w-full text-[13px]">
                <thead className="text-xs text-muted"><tr><th className="py-1 text-left font-medium">種類</th><th className="py-1 text-right font-medium">通過</th><th className="py-1 text-right font-medium">不通過</th><th className="py-1 text-right font-medium">通過率</th></tr></thead>
                <tbody className="tabular divide-y divide-line">{passRows.map((r) => <tr key={r.type}><td className="py-1.5">{r.type}</td><td className="py-1.5 text-right">{r.passed}</td><td className="py-1.5 text-right">{r.failed}</td><td className="py-1.5 text-right font-semibold">{r.rate}%</td></tr>)}</tbody>
              </table>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="未探索の業界" sub="まだ企業を閲覧していない大分類" />
          <div className="flex flex-wrap gap-1.5 p-4">
            {s.unexplored.length === 0 ? <p className="text-xs text-muted">すべての業界を閲覧済みです</p> :
              s.unexplored.map((u) => <Link key={u.id} href={`/industries/${u.id}`} className="rounded-full border border-line px-2.5 py-1 text-xs hover:border-navy-300">{u.name}</Link>)}
          </div>
          {s.unexplored.length > 0 && <div className="px-4 pb-4"><Link href="/explore?mode=random" className="text-xs text-navy-600 hover:underline">ランダム探索で出会う →</Link></div>}
        </Card>
        <Card>
          <CardHeader title="応募企業の偏り" />
          <div className="space-y-2 p-4 text-[13px]">
            {appTotal === 0 ? <p className="text-xs text-muted">まだ応募がありません</p> : <>
              <p>応募 {appTotal} 社のうち最多の業界は <span className="font-semibold">{topApp?.name}</span>（{topApp?.value}社・{Math.round(((topApp?.value ?? 0) / appTotal) * 100)}%）です。</p>
              <p className="text-xs text-muted">応募している大分類: {Object.keys(s.appsByIndustry).length} / 17 業界</p>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                {toData(s.appsByIndustry, industryName).map((d, i) => <div key={d.name} style={{ width: `${(d.value / appTotal) * 100}%`, background: i === 0 ? SEQ_NAVY : i === 1 ? "#6d87aa" : "#c6d2e1" }} className="border-r-2 border-white last:border-0" />)}
              </div>
            </>}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title={<span className="flex items-center gap-1.5"><Lightbulb className="size-4 text-amber-500" />分析にもとづく行動提案</span>} sub="判断材料として提示します。従う必要はありません。"
          action={<Button size="sm" variant="subtle" onClick={ask} loading={pending} disabled={!status?.openai} icon={<Sparkles className="size-3.5" />}>AIに分析してもらう</Button>} />
        <div className="space-y-3 p-4">
          {rules.length ? <ul className="list-disc space-y-1 pl-5 text-[13px]">{rules.map((r) => <li key={r}>{r}</li>)}</ul> : <p className="text-xs text-muted">現在の提案はありません。</p>}
          {ai && <div><div className="mb-1 text-[11px] font-medium text-violet-700">AIによる提案（AI分析）</div><ul className="list-disc space-y-1 pl-5 text-[13px]">{ai.map((r) => <li key={r}>{r}</li>)}</ul></div>}
          <ErrorBox error={err} />
          {!status?.openai && <Notice tone="gray">AI分析には OPENAI_API_KEY の設定が必要です。上記のルールにもとづく提案は設定なしで表示されます。</Notice>}
        </div>
      </Card>
    </div>
  );
}

interface Msg { role: "user" | "assistant"; content: string; sources?: { url: string; title: string | null }[] }

function buildContext(d: AllData) {
  const s = computeStats(d, { excludeSample: false });
  const byId = new Map(d.companies.map((c) => [c.id, c.name]));
  const label = new Map(d.statuses.map((x) => [x.key, x.label]));
  const up = upcoming(d, 14);
  return {
    counts: { companies: s.companyCount, entered: s.enteredCount, active: s.activeCount, offers: s.offerCount },
    applications: d.applications.slice(0, 60).map((a) => ({ company: byId.get(a.company_id), status: label.get(a.status) ?? a.status, next: a.next_action })),
    favorites: d.saved.filter((x) => x.is_favorite).slice(0, 40).map((x) => byId.get(x.company_id)).filter(Boolean),
    upcoming: up.interviews.slice(0, 10).map((e) => ({ title: e.title, at: e.start_at })),
    deadlines: up.esDeadlines.slice(0, 10).map((e) => ({ company: e.company_id ? byId.get(e.company_id) : null, date: e.date })),
    tasksDue: up.todayTasks.slice(0, 10).map((t) => t.title),
    unexploredIndustries: s.unexplored.map((u) => u.name),
  };
}

function Chat({ data }: { data: AllData }) {
  const { status } = useSession();
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(sessionStorage.getItem("cos-chat") ?? "[]"); } catch { return []; }
  });
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [web, setWeb] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { sessionStorage.setItem("cos-chat", JSON.stringify(msgs.slice(-30))); end.current?.scrollIntoView({ block: "end" }); }, [msgs]);

  const send = async (text = input) => {
    if (!text.trim() || pending) return;
    const next = [...msgs, { role: "user" as const, content: text.trim() }];
    setMsgs(next); setInput(""); setPending(true); setErr(null);
    try {
      const r = await apiPost<{ reply: string; sources: { url: string; title: string | null }[] }>("/api/ai/chat", {
        messages: next.slice(-12).map(({ role, content }) => ({ role, content })), context: buildContext(data), web,
      });
      setMsgs([...next, { role: "assistant", content: r.reply, sources: r.sources }]);
    } catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); }
    finally { setPending(false); }
  };

  if (!status?.openai) {
    return <Card><EmptyState icon={<Sparkles className="size-5" />} title="AIアシスタントを使うには OPENAI_API_KEY の設定が必要です">サーバーの環境変数に OpenAI の API キーを設定すると、登録データを踏まえた相談（ES の構成、面接準備、企業研究の観点など）ができます。手順は設定画面と README を参照してください。</EmptyState></Card>;
  }
  const examples = ["今週やるべきことを整理して", "選考中の企業の面接準備で確認すべき点は？", "まだ見ていない業界から、自分に合いそうな業界の調べ方を教えて"];
  return (
    <Card className="flex h-[calc(100dvh-15rem)] min-h-[420px] flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {msgs.length === 0 && (
          <div className="py-6 text-center">
            <p className="text-sm text-muted">登録データ（応募状況・予定・タスクなど）を踏まえて相談できます。</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">{examples.map((e) => <button key={e} type="button" onClick={() => send(e)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-navy-300">{e}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={cx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div className={cx("max-w-[85%] rounded-lg px-3.5 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-wrap", m.role === "user" ? "bg-navy-800 text-white" : "bg-slate-100 text-ink")}>
              {m.content}
              {m.sources && m.sources.length > 0 && <div className="mt-2 border-t border-slate-200 pt-1.5 text-[11px]">出典: {m.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="mr-2 text-navy-600 underline">{s.title ?? new URL(s.url).hostname}</a>)}</div>}
            </div>
          </div>
        ))}
        {pending && <div className="text-xs text-muted">回答を作成中…</div>}
        <div ref={end} />
      </div>
      <div className="border-t border-line p-3">
        <ErrorBox error={err} />
        <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="mt-1 flex gap-2">
          <Textarea rows={2} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }} placeholder="相談内容を入力（Ctrl/⌘+Enterで送信）" aria-label="メッセージ" />
          <Button type="submit" variant="primary" loading={pending} icon={<Send className="size-4" />} className="self-end">送信</Button>
        </form>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
          <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-navy-800" checked={web} onChange={(e) => setWeb(e.target.checked)} />Web検索を使う（出典付き）</label>
          <button type="button" className="hover:text-ink" onClick={() => setMsgs([])}>会話をクリア</button>
        </div>
      </div>
    </Card>
  );
}
