// MY CAREER OS — ドメイン型定義
// DB (supabase/migrations) のテーブル定義と 1:1 で対応させている。

export type ID = string;

export type ListingStatus =
  | "prime"
  | "standard"
  | "growth"
  | "listed_other"
  | "unlisted"
  | "unknown";
export type CapitalType = "domestic" | "foreign" | "unknown";
export type BusinessType = "btob" | "btoc" | "both" | "unknown";
export type SizeCategory = "large" | "mid" | "small" | "unknown";
export type DataOrigin =
  | "manual"
  | "edinet_csv"
  | "gbizinfo"
  | "houjin"
  | "ai_discovery"
  | "csv"
  | "sample";
export type Verification = "unverified" | "verified";

export interface Company {
  id: ID;
  owner_id?: string;
  name: string;
  name_kana: string | null;
  name_en: string | null;
  corporate_number: string | null;
  edinet_code: string | null;
  securities_code: string | null;
  website: string | null;
  recruit_url: string | null;
  logo_url: string | null;
  address: string | null;
  prefecture: string | null;
  work_locations: string[];
  founded: string | null; // YYYY-MM or YYYY
  representative: string | null;
  employees: number | null;
  capital: number | null; // 円
  listing_status: ListingStatus;
  capital_type: CapitalType;
  business_type: BusinessType;
  size_category: SizeCategory;
  industry_label: string | null; // 情報源での業種表記 (例: EDINET 提出者業種)
  business_summary: string | null;
  description: string | null;
  features: string[];
  tags: string[];
  data_origin: DataOrigin;
  is_sample: boolean;
  verification: Verification;
  source_note: string | null;
  last_researched_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Industry {
  id: string;
  parent_id: string | null;
  name: string;
  sort_order: number;
}

export interface CompanyIndustry {
  id: ID;
  owner_id?: string;
  company_id: ID;
  industry_id: string;
  is_primary: boolean;
  created_at: string;
}

export type RecruitmentStatus =
  | "open" // 29卒採用中
  | "planned" // 採用予定
  | "unknown" // 採用情報未確認
  | "closed" // 募集終了
  | "none_confirmed"; // 採用なしと確認済み

export interface Recruitment {
  id: ID;
  owner_id?: string;
  company_id: ID;
  graduation_year: number;
  status: RecruitmentStatus;
  job_types: string[];
  work_locations: string[];
  starting_salary: number | null; // 円/月
  starting_salary_note: string | null;
  benefits: string | null;
  annual_holidays: number | null;
  requirements: string | null;
  entry_url: string | null;
  deadline: string | null; // YYYY-MM-DD
  selection_flow: string[];
  notes: string | null;
  source_id: ID | null;
  checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyFinancial {
  id: ID;
  owner_id?: string;
  company_id: ID;
  fiscal_year: string; // 例: 2025年3月期
  revenue: number | null; // 円
  operating_income: number | null;
  net_income: number | null;
  average_salary: number | null; // 円/年
  average_age: number | null;
  employees: number | null;
  source_id: ID | null;
  note: string | null;
  created_at: string;
}

export type SourceType =
  | "official"
  | "official_recruit"
  | "government"
  | "third_party"
  | "ai"
  | "manual"
  | "csv";

export interface Source {
  id: ID;
  owner_id?: string;
  company_id: ID | null;
  url: string | null;
  title: string | null;
  publisher: string | null;
  source_type: SourceType;
  retrieved_at: string | null;
  published_at: string | null;
  note: string | null;
  created_at: string;
}

export type ResearchKind =
  | "full"
  | "recruitment"
  | "financial"
  | "news"
  | "periodic"
  | "discovery";
export type ResearchStatus = "running" | "done" | "failed";
export type ItemNature = "fact" | "analysis";

export interface ResearchItem {
  key: string; // 例: business_summary, competitors, recruitment.starting_salary
  label: string;
  value: string;
  nature: ItemNature; // 事実情報 or AIによる分析
  source_urls: string[];
  source_type: SourceType;
  source_updated_at: string | null;
  verification: Verification;
  normalized?: string | number | string[] | null; // DB へ反映する正規化値
  fiscal_year?: string | null; // 財務情報の年度
  applied?: boolean;
}

export interface CompanyResearch {
  id: ID;
  owner_id?: string;
  company_id: ID;
  kind: ResearchKind;
  status: ResearchStatus;
  model: string | null;
  summary: string | null;
  items: ResearchItem[];
  sources: { url: string; title: string | null }[];
  error: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface IndustryResearch {
  id: ID;
  owner_id?: string;
  industry_id: string;
  summary: string | null;
  items: ResearchItem[];
  sources: { url: string; title: string | null }[];
  model: string | null;
  created_at: string;
}

export type RelationType =
  | "competitor"
  | "parent"
  | "subsidiary"
  | "customer"
  | "supplier"
  | "partner";

export interface CompanyRelation {
  id: ID;
  owner_id?: string;
  company_id: ID;
  related_company_id: ID | null;
  related_name: string;
  relation_type: RelationType;
  note: string | null;
  source_url: string | null;
  verification: Verification;
  created_at: string;
}

export interface SavedCompany {
  id: ID;
  owner_id?: string;
  company_id: ID;
  is_favorite: boolean;
  interest_level: number | null; // 1-5
  view_count: number;
  last_viewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: ID;
  owner_id?: string;
  company_id: ID;
  body: string;
  created_at: string;
  updated_at: string;
}

export type StatusCategory = "pre" | "active" | "offer" | "closed";

export interface SelectionStatus {
  id: ID;
  owner_id?: string;
  key: string;
  label: string;
  category: StatusCategory;
  sort_order: number;
  created_at: string;
}

export interface Application {
  id: ID;
  owner_id?: string;
  company_id: ID;
  status: string; // SelectionStatus.key
  entry_date: string | null;
  apply_url: string | null;
  es_submitted_date: string | null;
  result: string | null;
  next_action: string | null;
  next_action_date: string | null;
  contact_name: string | null;
  contact_info: string | null;
  reflection: string | null;
  priority: number | null; // 1-3
  status_changed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type SelectionEventType =
  | "briefing"
  | "es"
  | "webtest"
  | "interview"
  | "group_discussion"
  | "internship"
  | "other";
export type SelectionResult = "pending" | "passed" | "failed" | "none";

export interface SelectionEvent {
  id: ID;
  owner_id?: string;
  application_id: ID;
  company_id: ID;
  type: SelectionEventType;
  stage: string;
  scheduled_at: string | null;
  location: string | null;
  result: SelectionResult;
  interviewer: string | null;
  questions: string | null;
  answers: string | null;
  reflection: string | null;
  created_at: string;
  updated_at: string;
}

export type Priority = "high" | "medium" | "low";

export interface Task {
  id: ID;
  owner_id?: string;
  title: string;
  due_date: string | null; // YYYY-MM-DD
  priority: Priority;
  done: boolean;
  done_at: string | null;
  company_id: ID | null;
  category: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type CalendarEventType =
  | "interview"
  | "briefing"
  | "es_deadline"
  | "webtest"
  | "ob_visit"
  | "internship"
  | "research"
  | "self_analysis"
  | "other";

export interface CalendarEvent {
  id: ID;
  owner_id?: string;
  title: string;
  type: CalendarEventType;
  start_at: string; // ISO
  end_at: string | null;
  all_day: boolean;
  location: string | null;
  url: string | null;
  company_id: ID | null;
  selection_event_id: ID | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentFile {
  id: ID;
  owner_id?: string;
  company_id: ID | null;
  application_id: ID | null;
  name: string;
  kind: string; // es, resume, memo, other
  storage_path: string;
  mime: string | null;
  size: number | null;
  created_at: string;
}

export interface CompanyComparison {
  id: ID;
  owner_id?: string;
  name: string;
  company_ids: ID[];
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: ID;
  owner_id?: string;
  type: string; // recruitment_update, research_done, deadline, system
  title: string;
  body: string | null;
  company_id: ID | null;
  link: string | null;
  read: boolean;
  created_at: string;
}

export interface UserSettings {
  id: ID;
  owner_id?: string;
  graduation_year: number;
  auto_research: boolean;
  periodic_research: "off" | "daily" | "weekly";
  created_at: string;
  updated_at: string;
}

// テーブル名 → 型のマップ (汎用 CRUD 用)
export interface TableMap {
  companies: Company;
  company_industries: CompanyIndustry;
  recruitment: Recruitment;
  company_financials: CompanyFinancial;
  sources: Source;
  company_research: CompanyResearch;
  industry_research: IndustryResearch;
  company_relations: CompanyRelation;
  saved_companies: SavedCompany;
  notes: Note;
  selection_statuses: SelectionStatus;
  applications: Application;
  selection_events: SelectionEvent;
  tasks: Task;
  calendar_events: CalendarEvent;
  documents: DocumentFile;
  company_comparisons: CompanyComparison;
  notifications: AppNotification;
  user_settings: UserSettings;
}
export type TableName = keyof TableMap;

export const ALL_TABLES: TableName[] = [
  "companies",
  "company_industries",
  "recruitment",
  "company_financials",
  "sources",
  "company_research",
  "industry_research",
  "company_relations",
  "saved_companies",
  "notes",
  "selection_statuses",
  "applications",
  "selection_events",
  "tasks",
  "calendar_events",
  "documents",
  "company_comparisons",
  "notifications",
  "user_settings",
];

// 企業検索条件
export interface CompanySearchParams {
  q?: string;
  industryIds?: string[]; // 親業界 ID を指定すると子業界も含む
  sizes?: SizeCategory[];
  prefectures?: string[];
  workLocation?: string;
  jobType?: string;
  minStartingSalary?: number; // 円
  minAverageSalary?: number; // 円
  minHolidays?: number;
  listing?: "listed" | "unlisted" | "";
  capitalType?: CapitalType | "";
  businessType?: BusinessType | "";
  recruitmentStatuses?: RecruitmentStatus[];
  graduationYear?: number;
  hasNewGradRecruitment?: boolean;
  excludeSample?: boolean;
  onlyUnviewed?: boolean;
  favoritesOnly?: boolean;
  dataOrigins?: DataOrigin[];
  sort?: "balanced" | "relevance" | "name" | "employees" | "salary" | "updated";
  limit?: number;
  offset?: number;
}

export interface CompanySearchHit {
  company: Company;
  industryIds: string[];
  recruitment: Recruitment | null;
  latestFinancial: CompanyFinancial | null;
  saved: SavedCompany | null;
  score: number;
  reasons: string[];
}

export interface CompanySearchResult {
  hits: CompanySearchHit[];
  total: number;
}
