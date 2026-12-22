"use client";
import { getRepo } from "../repo";
import { DEFAULT_SELECTION_STATUSES } from "../constants";
import type { Application, SelectionEvent, SelectionStatus } from "../types";

let ensuring: Promise<SelectionStatus[]> | null = null;

/** 選考ステータスの初期値を (なければ) 作成して返す */
export async function ensureStatuses(): Promise<SelectionStatus[]> {
  const repo = getRepo();
  const cur = await repo.list("selection_statuses", { order: { column: "sort_order" } });
  if (cur.length) return cur;
  ensuring ??= (async () => {
    try {
      await repo.insertMany(
        "selection_statuses",
        DEFAULT_SELECTION_STATUSES.map((s, i) => ({ ...s, sort_order: i * 10 })),
      );
    } catch {
      // 他タブで作成済み
    }
    return repo.list("selection_statuses", { order: { column: "sort_order" } });
  })();
  const r = await ensuring;
  ensuring = null;
  return r;
}

export async function getOrCreateApplication(companyId: string, status = "interested"): Promise<Application> {
  const repo = getRepo();
  const ex = await repo.list("applications", { eq: { company_id: companyId } });
  if (ex[0]) return ex[0];
  await ensureStatuses();
  return repo.insert("applications", { company_id: companyId, status, status_changed_at: new Date().toISOString() });
}

export async function setApplicationStatus(app: Application, status: string) {
  const patch: Partial<Application> = { status, status_changed_at: new Date().toISOString() };
  if (status === "entered" && !app.entry_date) patch.entry_date = new Date().toISOString().slice(0, 10);
  if (status === "es_submitted" && !app.es_submitted_date) patch.es_submitted_date = new Date().toISOString().slice(0, 10);
  return getRepo().update("applications", app.id, patch);
}

export async function addStatus(label: string, category: SelectionStatus["category"], afterSort: number) {
  const repo = getRepo();
  const key = `custom_${Date.now().toString(36)}`;
  return repo.insert("selection_statuses", { key, label: label.trim(), category, sort_order: afterSort + 5 });
}

/** ステータス削除: 使用中の応募は代替ステータスへ移す */
export async function removeStatus(s: SelectionStatus, fallbackKey: string) {
  const repo = getRepo();
  const apps = await repo.list("applications", { eq: { status: s.key } });
  for (const a of apps) await repo.update("applications", a.id, { status: fallbackKey });
  await repo.remove("selection_statuses", s.id);
}

/** 選考イベント (面接など) を保存し、日時があればカレンダーにも連動させる */
export async function saveSelectionEvent(ev: Partial<SelectionEvent> & { application_id: string; company_id: string }, companyName: string) {
  const repo = getRepo();
  const saved = ev.id ? await repo.update("selection_events", ev.id, ev) : await repo.insert("selection_events", ev);
  const linked = (await repo.list("calendar_events", { eq: { selection_event_id: saved.id } }))[0];
  if (saved.scheduled_at) {
    const type =
      saved.type === "interview" || saved.type === "group_discussion" ? "interview"
      : saved.type === "briefing" ? "briefing"
      : saved.type === "webtest" ? "webtest"
      : saved.type === "es" ? "es_deadline"
      : saved.type === "internship" ? "internship" : "other";
    const title = `${companyName} ${saved.stage || ""}`.trim();
    const end = new Date(new Date(saved.scheduled_at).getTime() + 60 * 60 * 1000).toISOString();
    if (linked) await repo.update("calendar_events", linked.id, { title, type, start_at: saved.scheduled_at, end_at: end, location: saved.location });
    else await repo.insert("calendar_events", { title, type, start_at: saved.scheduled_at, end_at: end, location: saved.location, company_id: saved.company_id, selection_event_id: saved.id });
  } else if (linked) {
    await repo.remove("calendar_events", linked.id);
  }
  return saved;
}
