"use client";
// ダッシュボード・就活分析の集計。すべて実データから計算し、データがなければ 0 / 空を返す。
import type { Repo } from "../repo/types";
import type {
  Application, CalendarEvent, Company, CompanyIndustry, Recruitment, SavedCompany, SelectionEvent,
  SelectionStatus, Task,
} from "../types";
import { topOf, TOP_INDUSTRIES } from "../industries-data";
import { ymd } from "../format";
import { ensureStatuses } from "./applications";

export interface AllData {
  companies: Company[];
  industries: CompanyIndustry[];
  recruitment: Recruitment[];
  saved: SavedCompany[];
  applications: Application[];
  statuses: SelectionStatus[];
  events: SelectionEvent[];
  tasks: Task[];
  calendar: CalendarEvent[];
  researchCount: number;
}

export async function loadAll(repo: Repo): Promise<AllData> {
  const [companies, industries, recruitment, saved, applications, statuses, events, tasks, calendar, research] = await Promise.all([
    repo.list("companies"), repo.list("company_industries"), repo.list("recruitment"), repo.list("saved_companies"),
    repo.list("applications"), ensureStatuses(), repo.list("selection_events"), repo.list("tasks"),
    repo.list("calendar_events"), repo.list("company_research", { eq: { status: "done" } }),
  ]);
  return { companies, industries, recruitment, saved, applications, statuses, events, tasks, calendar, researchCount: research.length };
}

export function statusMap(statuses: SelectionStatus[]) {
  return new Map(statuses.map((s) => [s.key, s]));
}

export function computeStats(d: AllData, opts: { excludeSample?: boolean } = {}) {
  const sampleIds = new Set(d.companies.filter((c) => c.is_sample).map((c) => c.id));
  const keep = (cid: string | null) => !opts.excludeSample || !cid || !sampleIds.has(cid);
  const companies = d.companies.filter((c) => keep(c.id));
  const apps = d.applications.filter((a) => keep(a.company_id));
  const sm = statusMap(d.statuses);
  const cat = (a: Application) => sm.get(a.status)?.category ?? "pre";
  // エントリー済み = 検討段階以外 (エントリー前に辞退したものは除く)
  const entered = apps.filter((a) => cat(a) !== "pre" && !(a.status === "declined" && !a.entry_date));
  const active = apps.filter((a) => cat(a) === "active");
  const offers = apps.filter((a) => cat(a) === "offer");

  // 業界別
  const indOf = new Map<string, string[]>();
  for (const ci of d.industries) indOf.set(ci.company_id, [...(indOf.get(ci.company_id) ?? []), ci.industry_id]);
  const topIndustriesOf = (cid: string) => [...new Set((indOf.get(cid) ?? []).map(topOf))];
  const viewsByIndustry: Record<string, number> = {};
  for (const s of d.saved.filter((x) => keep(x.company_id))) {
    for (const t of topIndustriesOf(s.company_id)) viewsByIndustry[t] = (viewsByIndustry[t] ?? 0) + s.view_count;
  }
  const appsByIndustry: Record<string, number> = {};
  for (const a of entered) for (const t of topIndustriesOf(a.company_id)) appsByIndustry[t] = (appsByIndustry[t] ?? 0) + 1;
  const companiesByIndustry: Record<string, number> = {};
  for (const c of companies) for (const t of topIndustriesOf(c.id)) companiesByIndustry[t] = (companiesByIndustry[t] ?? 0) + 1;

  // 規模別応募
  const cById = new Map(d.companies.map((c) => [c.id, c]));
  const appsBySize: Record<string, number> = { large: 0, mid: 0, small: 0, unknown: 0 };
  for (const a of entered) appsBySize[cById.get(a.company_id)?.size_category ?? "unknown"]++;

  // 選考通過率 (結果が出た選考イベント)
  const evs = d.events.filter((e) => keep(e.company_id) && (e.result === "passed" || e.result === "failed"));
  const byType: Record<string, { passed: number; failed: number }> = {};
  for (const e of evs) {
    byType[e.type] ??= { passed: 0, failed: 0 };
    byType[e.type][e.result === "passed" ? "passed" : "failed"]++;
  }

  // 選考進捗 (ステータス別件数)
  const byStatus = d.statuses.map((s) => ({ key: s.key, label: s.label, category: s.category, count: apps.filter((a) => a.status === s.key).length }));

  // 企業研究の進捗
  const researched = new Set(companies.filter((c) => c.last_researched_at).map((c) => c.id));
  const tracked = new Set([...apps.map((a) => a.company_id), ...d.saved.filter((s) => s.is_favorite && keep(s.company_id)).map((s) => s.company_id)]);
  const trackedResearched = [...tracked].filter((id) => researched.has(id)).length;

  const viewedTops = new Set(Object.entries(viewsByIndustry).filter(([, v]) => v > 0).map(([k]) => k));
  const unexplored = TOP_INDUSTRIES.filter((t) => !viewedTops.has(t.id));

  return {
    companyCount: companies.length,
    enteredCount: entered.length,
    activeCount: active.length,
    offerCount: offers.length,
    viewsByIndustry, appsByIndustry, companiesByIndustry, appsBySize, passRates: byType, byStatus,
    trackedCount: tracked.size, trackedResearched, unexplored,
  };
}

export function upcoming(d: AllData, days = 14) {
  const now = Date.now();
  const until = now + days * 86400000;
  const cal = d.calendar
    .filter((e) => { const t = new Date(e.start_at).getTime(); return t >= now - 3600000 && t <= until; })
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
  const interviews = cal.filter((e) => e.type === "interview" || e.type === "webtest" || e.type === "briefing");
  const today = ymd();
  const limit = ymd(new Date(until));
  const appCompanies = new Set(d.applications.map((a) => a.company_id));
  const favCompanies = new Set(d.saved.filter((s) => s.is_favorite).map((s) => s.company_id));
  const esDeadlines = [
    ...d.recruitment
      .filter((r) => r.deadline && r.deadline >= today && r.deadline <= limit && (appCompanies.has(r.company_id) || favCompanies.has(r.company_id)))
      .map((r) => ({ id: r.id, date: r.deadline!, company_id: r.company_id as string | null, title: "応募締切（採用情報）" })),
    ...cal.filter((e) => e.type === "es_deadline").map((e) => ({ id: e.id, date: e.start_at, company_id: e.company_id, title: e.title })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const todayTasks = d.tasks.filter((t) => !t.done && t.due_date && t.due_date <= today).sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));
  const soonTasks = d.tasks.filter((t) => !t.done && t.due_date && t.due_date > today && t.due_date <= ymd(new Date(now + 3 * 86400000)));
  return { interviews, esDeadlines, todayTasks, soonTasks };
}

/** ルールベースの行動提案 (AI未設定でも動く)。判断材料として提示し、強制しない */
export function ruleSuggestions(d: AllData, s: ReturnType<typeof computeStats>): string[] {
  const out: string[] = [];
  const u = upcoming(d, 7);
  if (s.companyCount === 0) out.push("まず企業探索から気になる企業を登録するか、設定画面で EDINET コードリストを取り込むと探索の幅が広がります。");
  if (u.todayTasks.length) out.push(`期限が今日まで（または超過）のタスクが ${u.todayTasks.length} 件あります。`);
  if (u.esDeadlines.length) out.push(`7日以内に応募締切・ES提出期限が ${u.esDeadlines.length} 件あります。`);
  if (s.unexplored.length >= 5 && s.companyCount > 0)
    out.push(`まだ閲覧していない業界が ${s.unexplored.length} 分野あります（例: ${s.unexplored.slice(0, 3).map((x) => x.name).join("・")}）。ランダム探索で視野を広げる選択肢があります。`);
  const appInds = Object.entries(s.appsByIndustry).sort((a, b) => b[1] - a[1]);
  if (s.enteredCount >= 5 && appInds[0] && appInds[0][1] / s.enteredCount >= 0.6)
    out.push(`応募の約${Math.round((appInds[0][1] / s.enteredCount) * 100)}%が同じ業界に集中しています。意図的でなければ、関連業界も検討材料になります。`);
  if (s.trackedCount > 0 && s.trackedResearched / s.trackedCount < 0.5)
    out.push(`応募・お気に入り企業 ${s.trackedCount} 社のうち、企業研究（AI調査）済みは ${s.trackedResearched} 社です。`);
  const stale = d.applications.filter((a) => a.status_changed_at && Date.now() - new Date(a.status_changed_at).getTime() > 21 * 86400000 && ["entered", "es_submitted", "webtest", "interview1", "interview2", "final"].includes(a.status));
  if (stale.length) out.push(`3週間以上ステータスが更新されていない選考が ${stale.length} 件あります。結果の確認や更新を検討してください。`);
  return out;
}

/** サンプル（架空）企業と、それに紐づくデータ・[サンプル]付きの予定/タスクを除いたデータ */
export function withoutSample(d: AllData): AllData {
  const ids = new Set(d.companies.filter((c) => c.is_sample).map((c) => c.id));
  if (!ids.size) return d;
  const keep = (cid: string | null | undefined) => !cid || !ids.has(cid);
  const notMarked = (notes: string | null) => notes !== "[サンプル]";
  return {
    ...d,
    companies: d.companies.filter((c) => !c.is_sample),
    industries: d.industries.filter((x) => keep(x.company_id)),
    recruitment: d.recruitment.filter((x) => keep(x.company_id)),
    saved: d.saved.filter((x) => keep(x.company_id)),
    applications: d.applications.filter((x) => keep(x.company_id)),
    events: d.events.filter((x) => keep(x.company_id)),
    tasks: d.tasks.filter((x) => keep(x.company_id) && notMarked(x.notes)),
    calendar: d.calendar.filter((x) => keep(x.company_id) && notMarked(x.notes)),
  };
}
