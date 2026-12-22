// テーブルごとの既定値 (DB の default と揃える)。ローカルモードの insert と新規作成フォームで使う。
import type { TableMap, TableName } from "./types";
import { DEFAULT_GRAD_YEAR } from "./constants";

type Defaults = { [K in TableName]: Partial<TableMap[K]> };

export const TABLE_DEFAULTS: Defaults = {
  companies: {
    name_kana: null, name_en: null, corporate_number: null, edinet_code: null, securities_code: null,
    website: null, recruit_url: null, logo_url: null, address: null, prefecture: null, work_locations: [],
    founded: null, representative: null, employees: null, capital: null, listing_status: "unknown",
    capital_type: "unknown", business_type: "unknown", size_category: "unknown", industry_label: null,
    business_summary: null, description: null, features: [], tags: [], data_origin: "manual",
    is_sample: false, verification: "unverified", source_note: null, last_researched_at: null,
  },
  company_industries: { is_primary: false },
  recruitment: {
    graduation_year: DEFAULT_GRAD_YEAR, status: "unknown", job_types: [], work_locations: [],
    starting_salary: null, starting_salary_note: null, benefits: null, annual_holidays: null,
    requirements: null, entry_url: null, deadline: null, selection_flow: [], notes: null,
    source_id: null, checked_at: null,
  },
  company_financials: {
    revenue: null, operating_income: null, net_income: null, average_salary: null,
    average_age: null, employees: null, source_id: null, note: null,
  },
  sources: {
    company_id: null, url: null, title: null, publisher: null, source_type: "manual",
    retrieved_at: null, published_at: null, note: null,
  },
  company_research: {
    kind: "full", status: "running", model: null, summary: null, items: [], sources: [],
    error: null, completed_at: null,
  },
  industry_research: { summary: null, items: [], sources: [], model: null },
  company_relations: { related_company_id: null, note: null, source_url: null, verification: "unverified" },
  saved_companies: { is_favorite: false, interest_level: null, view_count: 0, last_viewed_at: null },
  notes: {},
  selection_statuses: { sort_order: 0 },
  applications: {
    status: "interested", entry_date: null, apply_url: null, es_submitted_date: null, result: null,
    next_action: null, next_action_date: null, contact_name: null, contact_info: null,
    reflection: null, priority: null, status_changed_at: null,
  },
  selection_events: {
    type: "interview", stage: "", scheduled_at: null, location: null, result: "pending",
    interviewer: null, questions: null, answers: null, reflection: null,
  },
  tasks: { due_date: null, priority: "medium", done: false, done_at: null, company_id: null, category: null, notes: null },
  calendar_events: {
    type: "other", end_at: null, all_day: false, location: null, url: null, company_id: null,
    selection_event_id: null, notes: null,
  },
  documents: { company_id: null, application_id: null, kind: "other", mime: null, size: null },
  company_comparisons: { name: "比較", company_ids: [] },
  notifications: { type: "system", body: null, company_id: null, link: null, read: false },
  user_settings: { graduation_year: DEFAULT_GRAD_YEAR, auto_research: false, periodic_research: "off" },
};

// updated_at を持つテーブル
export const HAS_UPDATED_AT = new Set<TableName>([
  "companies", "recruitment", "saved_companies", "notes", "applications", "selection_events",
  "tasks", "calendar_events", "company_comparisons", "user_settings",
]);

/** 企業名の正規化 (SQL の company_name_key と同じ規則) */
export function companyNameKey(n: string): string {
  return n
    .replace(/[（）＆　]/g, (c) => ({ "（": "(", "）": ")", "＆": "&", "　": " " })[c] ?? c)
    .replace(/(株式会社|有限会社|合同会社|合資会社|合名会社|\(株\)|\(有\)|㈱|㈲|\s)/g, "")
    .toLowerCase();
}
