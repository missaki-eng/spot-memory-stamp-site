import type {
  BusinessType,
  CalendarEventType,
  CapitalType,
  DataOrigin,
  ListingStatus,
  Priority,
  RecruitmentStatus,
  RelationType,
  SelectionEventType,
  SelectionResult,
  SizeCategory,
  SourceType,
  StatusCategory,
} from "./types";

export const APP_NAME = "MY CAREER OS";
export const DEFAULT_GRAD_YEAR = 2029;
export const MAX_COMPARE = 5;

export const RECRUITMENT_STATUS: Record<RecruitmentStatus, { label: string; tone: Tone }> = {
  open: { label: "29卒採用中", tone: "green" },
  planned: { label: "採用予定", tone: "blue" },
  unknown: { label: "採用情報未確認", tone: "gray" },
  closed: { label: "募集終了", tone: "amber" },
  none_confirmed: { label: "採用なしと確認済み", tone: "red" },
};
export function recruitmentLabel(s: RecruitmentStatus, year = DEFAULT_GRAD_YEAR) {
  if (s === "open") return `${String(year).slice(2)}卒採用中`;
  return RECRUITMENT_STATUS[s].label;
}

export const LISTING_STATUS: Record<ListingStatus, string> = {
  prime: "東証プライム",
  standard: "東証スタンダード",
  growth: "東証グロース",
  listed_other: "上場（その他市場）",
  unlisted: "非上場",
  unknown: "未確認",
};
export const CAPITAL_TYPE: Record<CapitalType, string> = {
  domestic: "国内企業",
  foreign: "外資系",
  unknown: "未確認",
};
export const BUSINESS_TYPE: Record<BusinessType, string> = {
  btob: "BtoB",
  btoc: "BtoC",
  both: "BtoB・BtoC",
  unknown: "未確認",
};
export const SIZE_CATEGORY: Record<SizeCategory, string> = {
  large: "大企業（従業員1000名以上）",
  mid: "中堅企業（300〜999名）",
  small: "中小企業（300名未満）",
  unknown: "規模未確認",
};
export const SIZE_SHORT: Record<SizeCategory, string> = {
  large: "大企業",
  mid: "中堅",
  small: "中小",
  unknown: "未確認",
};
export function sizeFromEmployees(n: number | null | undefined): SizeCategory {
  if (n == null || Number.isNaN(n)) return "unknown";
  if (n >= 1000) return "large";
  if (n >= 300) return "mid";
  return "small";
}

export const DATA_ORIGIN: Record<DataOrigin, string> = {
  manual: "手動登録",
  edinet_csv: "EDINETコードリスト",
  gbizinfo: "gBizINFO",
  houjin: "国税庁法人番号",
  ai_discovery: "AI発見（未確認）",
  csv: "CSV取込",
  sample: "サンプル（架空）",
};

export const SOURCE_TYPE: Record<SourceType, string> = {
  official: "公式情報",
  official_recruit: "公式採用情報",
  government: "公的機関",
  third_party: "第三者情報",
  ai: "AI分析",
  manual: "手入力",
  csv: "CSV取込",
};

export const RELATION_TYPE: Record<RelationType, string> = {
  competitor: "競合",
  parent: "親会社",
  subsidiary: "子会社",
  customer: "主要取引先（顧客）",
  supplier: "主要取引先（仕入先）",
  partner: "提携先",
};

export const DEFAULT_SELECTION_STATUSES: {
  key: string;
  label: string;
  category: StatusCategory;
}[] = [
  { key: "not_considered", label: "未検討", category: "pre" },
  { key: "interested", label: "興味あり", category: "pre" },
  { key: "researching", label: "企業研究中", category: "pre" },
  { key: "plan_entry", label: "エントリー予定", category: "pre" },
  { key: "entered", label: "エントリー済み", category: "active" },
  { key: "briefing", label: "説明会参加", category: "active" },
  { key: "es_submitted", label: "ES提出", category: "active" },
  { key: "webtest", label: "Webテスト", category: "active" },
  { key: "interview1", label: "一次面接", category: "active" },
  { key: "interview2", label: "二次面接", category: "active" },
  { key: "final", label: "最終面接", category: "active" },
  { key: "offer", label: "内定", category: "offer" },
  { key: "declined", label: "辞退", category: "closed" },
  { key: "rejected", label: "不合格", category: "closed" },
];

export const STATUS_CATEGORY: Record<StatusCategory, string> = {
  pre: "検討段階",
  active: "選考中",
  offer: "内定",
  closed: "終了",
};

export const SELECTION_EVENT_TYPE: Record<SelectionEventType, string> = {
  briefing: "説明会",
  es: "ES",
  webtest: "Webテスト",
  interview: "面接",
  group_discussion: "グループディスカッション",
  internship: "インターン",
  other: "その他",
};
export const SELECTION_RESULT: Record<SelectionResult, { label: string; tone: Tone }> = {
  pending: { label: "結果待ち", tone: "gray" },
  passed: { label: "通過", tone: "green" },
  failed: { label: "不通過", tone: "red" },
  none: { label: "合否なし", tone: "gray" },
};

export const CALENDAR_TYPE: Record<CalendarEventType, { label: string; color: string }> = {
  interview: { label: "面接", color: "#1e3a5f" },
  briefing: { label: "説明会", color: "#3b6ea5" },
  es_deadline: { label: "ES提出期限", color: "#b45309" },
  webtest: { label: "Webテスト", color: "#7c3aed" },
  ob_visit: { label: "OB・OG訪問", color: "#0f766e" },
  internship: { label: "インターン", color: "#2563eb" },
  research: { label: "企業研究", color: "#64748b" },
  self_analysis: { label: "自己分析", color: "#94a3b8" },
  other: { label: "その他", color: "#475569" },
};

export const PRIORITY: Record<Priority, { label: string; tone: Tone }> = {
  high: { label: "高", tone: "red" },
  medium: { label: "中", tone: "amber" },
  low: { label: "低", tone: "gray" },
};

export const TASK_CATEGORIES = [
  "ES",
  "面接準備",
  "Webテスト",
  "説明会",
  "OB・OG訪問",
  "インターン",
  "企業研究",
  "自己分析",
  "その他",
];

export const PREFECTURES = [
  "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
  "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
  "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県",
  "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県",
  "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県",
  "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県",
  "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県",
];

export function prefectureFromAddress(addr: string | null | undefined): string | null {
  if (!addr) return null;
  const a = addr.replace(/^〒?\s*\d{3}-?\d{4}\s*/, "").trim();
  return PREFECTURES.find((p) => a.startsWith(p)) ?? null;
}

export const JOB_TYPES = [
  "総合職", "営業", "企画・マーケティング", "事務・管理", "エンジニア（ソフトウェア）",
  "エンジニア（機械・電気）", "研究・開発", "生産技術・製造", "品質管理", "データサイエンス",
  "コンサルタント", "デザイン", "専門職（金融）", "専門職（医療・薬学）", "販売・サービス",
];

export type Tone = "gray" | "blue" | "green" | "amber" | "red" | "navy" | "violet";
