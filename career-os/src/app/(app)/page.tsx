"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarClock, FileText, ListChecks, Eye, Sparkles, Newspaper, Lightbulb, Compass, Database, Upload, FlaskConical } from "lucide-react";
import { useQuery } from "@/lib/hooks";
import { computeStats, loadAll, ruleSuggestions, upcoming } from "@/lib/services/stats";
import { Badge, Button, Card, CardHeader, EmptyState, ErrorBox, LoadingBlock, Notice, PageHeader, Stat, useToast } from "@/components/ui";
import { CompanyLogo, RecruitmentBadge } from "@/components/company";
import { CALENDAR_TYPE, PRIORITY } from "@/lib/constants";
import { dateJa, relDays } from "@/lib/format";
import { getRepo } from "@/lib/repo";
import { seedSampleData } from "@/lib/services/sample";
import { useSession } from "@/components/providers";
import { apiPost, ApiError } from "@/lib/api-client";

export default function DashboardPage() {
  const { data, error, loading, reload } = useQuery("dashboard", loadAll);
  const { toast } = useToast();
  const [seeding, setSeeding] = useState(false);

  const view = useMemo(() => {
    if (!data) return null;
    const stats = computeStats(data);
    const up = upcoming(data);
    const byId = new Map(data.companies.map((c) => [c.id, c]));
    const recent = data.saved.filter((s) => s.last_viewed_at).sort((a, b) => b.last_viewed_at!.localeCompare(a.last_viewed_at!)).slice(0, 6);
    const aiFound = data.companies.filter((c) => c.data_origin === "ai_discovery").sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);
    const weekAgo = new Date(Date.now() - 14 * 86400000).toISOString();
    const newRec = data.recruitment
      .filter((r) => (r.status === "open" || r.status === "planned") && r.updated_at >= weekAgo)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6);
    return { stats, up, byId, recent, aiFound, newRec, suggestions: ruleSuggestions(data, stats) };
  }, [data]);

  if (loading && !data) return <LoadingBlock />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data || !view) return null;
  const { stats, up, byId } = view;
  const isEmpty = data.companies.length === 0 && data.tasks.length === 0;
  const name = (id: string | null) => (id ? byId.get(id)?.name ?? "（削除済み企業）" : "");

  const seed = async () => {
    setSeeding(true);
    try { await seedSampleData(); toast("サンプルデータを追加しました（架空データ・設定から一括削除できます）"); }
    catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
    finally { setSeeding(false); }
  };

  return (
    <div>
      <PageHeader title="ダッシュボード" description={`${new Date().toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric", weekday: "short" })} ・ 2029年卒の就職活動`} />

      {isEmpty && (
        <Card className="mb-5">
          <CardHeader title="MY CAREER OS へようこそ" sub="まだデータがありません。次のどれかから始めてください。" />
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <Guide href="/explore" icon={<Compass className="size-4" />} title="企業を探す" body="条件・業界・ランダム・AIで、知らない企業と出会う" />
            <Guide href="/companies?new=1" icon={<Database className="size-4" />} title="企業を登録する" body="気になる企業を手動で登録し、AIで調査する" />
            <Guide href="/settings#import" icon={<Upload className="size-4" />} title="企業データを取り込む" body="EDINETコードリスト等の公開データを一括取込" />
            <button type="button" onClick={seed} disabled={seeding} className="rounded-lg border border-dashed border-line p-3 text-left hover:border-navy-300 disabled:opacity-60">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink"><FlaskConical className="size-4 text-violet-600" />サンプルで試す</div>
              <p className="mt-1 text-xs text-muted">{seeding ? "追加中…" : "架空の企業8社で操作を確認（「サンプル」表示付き・一括削除可）"}</p>
            </button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="管理中の企業" value={stats.companyCount} sub="企業データベース登録数" href="/companies" />
        <Stat label="エントリー済み" value={stats.enteredCount} href="/applications" />
        <Stat label="選考中" value={stats.activeCount} href="/applications" />
        <Stat label="内定" value={stats.offerCount} href="/applications" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><CalendarClock className="size-4 text-navy-600" />直近の面接・説明会</span>} sub="14日以内" action={<Link href="/calendar" className="text-xs text-navy-600 hover:underline">カレンダー</Link>} />
          <ul className="divide-y divide-line">
            {up.interviews.length === 0 && <li className="px-4 py-6 text-center text-xs text-muted">予定はありません</li>}
            {up.interviews.slice(0, 6).map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="h-8 w-1 rounded-full" style={{ background: CALENDAR_TYPE[e.type].color }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{e.title}</div>
                  <div className="text-[11px] text-muted">{CALENDAR_TYPE[e.type].label} ・ {dateJa(e.start_at, !e.all_day)}</div>
                </div>
                <Badge tone="navy">{relDays(e.start_at)}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><FileText className="size-4 text-amber-600" />ES提出・応募締切</span>} sub="応募・お気に入り企業／カレンダーの期限" />
          <ul className="divide-y divide-line">
            {up.esDeadlines.length === 0 && <li className="px-4 py-6 text-center text-xs text-muted">14日以内の期限はありません</li>}
            {up.esDeadlines.slice(0, 6).map((x) => (
              <li key={x.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{x.company_id ? <Link className="hover:underline" href={`/companies/${x.company_id}`}>{name(x.company_id)}</Link> : x.title}</div>
                  <div className="text-[11px] text-muted">{x.title} ・ {dateJa(x.date)}</div>
                </div>
                <Badge tone="amber">{relDays(x.date)}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><ListChecks className="size-4 text-emerald-600" />今日のタスク</span>} sub="期限が今日まで（超過含む）" action={<Link href="/calendar?tab=tasks" className="text-xs text-navy-600 hover:underline">すべて</Link>} />
          <ul className="divide-y divide-line">
            {up.todayTasks.length === 0 && <li className="px-4 py-6 text-center text-xs text-muted">今日が期限のタスクはありません{up.soonTasks.length ? `（3日以内: ${up.soonTasks.length}件）` : ""}</li>}
            {up.todayTasks.slice(0, 6).map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2">
                <input type="checkbox" aria-label={`${t.title}を完了`} className="size-4 accent-navy-800" checked={t.done}
                  onChange={() => getRepo().update("tasks", t.id, { done: true, done_at: new Date().toISOString() })} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px]">{t.title}</div>
                  <div className="text-[11px] text-muted">{t.company_id ? `${name(t.company_id)} ・ ` : ""}{dateJa(t.due_date)}（{relDays(t.due_date)}）</div>
                </div>
                <Badge tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><Eye className="size-4 text-navy-600" />最近閲覧した企業</span>} />
          <ul className="divide-y divide-line">
            {view.recent.length === 0 && <li className="px-4 py-6 text-center text-xs text-muted">まだ企業を閲覧していません</li>}
            {view.recent.map((s) => {
              const c = byId.get(s.company_id);
              if (!c) return null;
              return (
                <li key={s.id}><Link href={`/companies/${c.id}`} className="flex items-center gap-3 px-4 py-2 hover:bg-navy-50">
                  <CompanyLogo company={c} size={28} />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{c.name}</span>
                  <span className="text-[11px] text-muted">{relDays(s.last_viewed_at)}</span>
                </Link></li>
              );
            })}
          </ul>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><Sparkles className="size-4 text-violet-600" />AIが発見した新しい企業</span>} sub="情報は未確認です" action={<Link href="/explore?mode=ai" className="text-xs text-navy-600 hover:underline">AI探索</Link>} />
          <ul className="divide-y divide-line">
            {view.aiFound.length === 0 && <li className="px-4 py-6 text-center text-xs text-muted">企業探索の「AI企業探索」で発見した企業がここに表示されます</li>}
            {view.aiFound.map((c) => (
              <li key={c.id}><Link href={`/companies/${c.id}`} className="block px-4 py-2 hover:bg-navy-50">
                <div className="truncate text-[13px] font-medium">{c.name}</div>
                <div className="line-clamp-1 text-[11px] text-muted">{c.business_summary ?? ""}</div>
              </Link></li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-1.5"><Newspaper className="size-4 text-sky-600" />新着採用情報</span>} sub="14日以内に更新された募集中・予定の採用情報" />
          <ul className="divide-y divide-line">
            {view.newRec.length === 0 && <li className="px-4 py-6 text-center text-xs text-muted">新しい採用情報はありません（企業詳細でAI調査・手入力すると反映されます）</li>}
            {view.newRec.map((r) => (
              <li key={r.id}><Link href={`/companies/${r.company_id}?tab=recruit`} className="flex items-center gap-2 px-4 py-2 hover:bg-navy-50">
                <span className="min-w-0 flex-1 truncate text-[13px]">{name(r.company_id)}</span>
                <RecruitmentBadge status={r.status} year={r.graduation_year} />
              </Link></li>
            ))}
          </ul>
        </Card>
      </div>

      <Suggestions rules={view.suggestions} stats={stats} />
    </div>
  );
}

function Guide({ href, icon, title, body }: { href: string; icon: React.ReactNode; title: string; body: string }) {
  return (
    <Link href={href} className="rounded-lg border border-line p-3 hover:border-navy-300">
      <div className="flex items-center gap-2 text-sm font-semibold text-ink"><span className="text-navy-600">{icon}</span>{title}</div>
      <p className="mt-1 text-xs text-muted">{body}</p>
    </Link>
  );
}

function Suggestions({ rules, stats }: { rules: string[]; stats: ReturnType<typeof computeStats> }) {
  const { status } = useSession();
  const [ai, setAi] = useState<string[] | null>(null);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ask = async () => {
    setPending(true); setErr(null);
    try {
      const r = await apiPost<{ suggestions: string[] }>("/api/ai/analyze", { stats: { ...stats, unexplored: stats.unexplored.map((u) => u.name) }, rules });
      setAi(r.suggestions);
    } catch (e) { setErr(e instanceof ApiError ? e.message : String(e)); }
    finally { setPending(false); }
  };
  return (
    <Card className="mt-5">
      <CardHeader title={<span className="flex items-center gap-1.5"><Lightbulb className="size-4 text-amber-500" />行動提案</span>} sub="判断材料として提示します。従う必要はありません。"
        action={<Button size="sm" variant="subtle" onClick={ask} loading={pending} disabled={!status?.openai} title={!status?.openai ? "OPENAI_API_KEY が未設定です" : undefined} icon={<Sparkles className="size-3.5" />}>AIに提案してもらう</Button>} />
      <div className="space-y-3 p-4">
        {rules.length === 0 && !ai && <EmptyState title="現在の提案はありません">データが増えると、期限・偏り・未探索業界などにもとづく提案が表示されます。</EmptyState>}
        {rules.length > 0 && (
          <div>
            <div className="mb-1 text-[11px] font-medium text-muted">データにもとづく提案（ルール）</div>
            <ul className="list-disc space-y-1 pl-5 text-[13px]">{rules.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        )}
        {ai && (
          <div>
            <div className="mb-1 text-[11px] font-medium text-violet-700">AIによる提案（AI分析・事実確認は各自で）</div>
            <ul className="list-disc space-y-1 pl-5 text-[13px]">{ai.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        )}
        {err && <ErrorBox error={err} />}
        {!status?.openai && <Notice tone="gray">AIによる提案を使うには、サーバーに OPENAI_API_KEY を設定してください（設定画面に手順あり）。</Notice>}
      </div>
    </Card>
  );
}
