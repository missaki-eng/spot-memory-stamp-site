// AI API のリクエスト/レスポンス型 (サーバーとクライアントで共有)
import type { ItemNature, RelationType, SourceType } from "./types";

export interface AiFact {
  key: string; // 例: company.website / recruitment.starting_salary / financial.revenue / analysis.strengths
  label: string;
  value: string; // 表示用テキスト
  normalized: string | number | string[] | null;
  fiscal_year: string | null;
  nature: ItemNature;
  source_urls: string[];
  source_type: SourceType;
  source_updated_at: string | null;
}

export interface AiRelation {
  name: string;
  type: RelationType;
  note: string | null;
  source_url: string | null;
}

export interface ResearchResponse {
  model: string;
  summary: string;
  facts: AiFact[];
  relations: AiRelation[];
  sources: { url: string; title: string | null }[];
  warnings: string[];
}

export interface ResearchRequest {
  kind: "full" | "recruitment" | "financial" | "news";
  graduationYear: number;
  company: {
    name: string;
    corporate_number?: string | null;
    website?: string | null;
    address?: string | null;
    industry?: string | null;
  };
}

export interface DiscoveredCompany {
  name: string;
  corporate_number: string | null;
  website: string | null;
  prefecture: string | null;
  industry_guess: string | null; // 業界 ID
  business_summary: string;
  reason: string; // この条件に合うと判断した理由 (AI分析)
  source_urls: string[];
}

export interface DiscoverResponse {
  model: string;
  interpretation: string;
  filters: {
    q?: string;
    industryIds?: string[];
    prefectures?: string[];
    sizes?: ("large" | "mid" | "small")[];
    businessType?: "btob" | "btoc" | "";
    capitalType?: "domestic" | "foreign" | "";
    listing?: "listed" | "unlisted" | "";
  };
  companies: DiscoveredCompany[];
  sources: { url: string; title: string | null }[];
}

export interface ApiErrorBody {
  error: string;
  code?: "not_configured" | "unauthorized" | "bad_request" | "upstream" | "rate_limited";
  missing?: string[];
}

export const FACT_FIELDS: Record<string, { label: string; type: "text" | "number" | "list" | "date" | "enum" }> = {
  "company.website": { label: "公式サイト", type: "text" },
  "company.recruit_url": { label: "採用ページ", type: "text" },
  "company.corporate_number": { label: "法人番号", type: "text" },
  "company.address": { label: "本社所在地", type: "text" },
  "company.founded": { label: "設立", type: "text" },
  "company.representative": { label: "代表者", type: "text" },
  "company.employees": { label: "従業員数", type: "number" },
  "company.capital": { label: "資本金（円）", type: "number" },
  "company.listing_status": { label: "上場区分", type: "enum" },
  "company.business_type": { label: "BtoB/BtoC", type: "enum" },
  "company.capital_type": { label: "国内/外資", type: "enum" },
  "company.business_summary": { label: "事業概要", type: "text" },
  "company.industry": { label: "業界", type: "enum" },
  "recruitment.status": { label: "採用状況", type: "enum" },
  "recruitment.job_types": { label: "募集職種", type: "list" },
  "recruitment.work_locations": { label: "勤務地", type: "list" },
  "recruitment.starting_salary": { label: "初任給（円/月）", type: "number" },
  "recruitment.annual_holidays": { label: "年間休日", type: "number" },
  "recruitment.benefits": { label: "福利厚生", type: "text" },
  "recruitment.requirements": { label: "応募条件", type: "text" },
  "recruitment.entry_url": { label: "エントリーURL", type: "text" },
  "recruitment.deadline": { label: "応募締切", type: "date" },
  "recruitment.selection_flow": { label: "選考フロー", type: "list" },
  "financial.revenue": { label: "売上高（円）", type: "number" },
  "financial.operating_income": { label: "営業利益（円）", type: "number" },
  "financial.net_income": { label: "純利益（円）", type: "number" },
  "financial.average_salary": { label: "平均年収（円）", type: "number" },
  "financial.average_age": { label: "平均年齢", type: "number" },
  "analysis.features": { label: "企業の特徴", type: "list" },
  "analysis.strengths": { label: "強み", type: "text" },
  "analysis.risks": { label: "懸念点・リスク", type: "text" },
  "analysis.outlook": { label: "今後の展望", type: "text" },
  "news.latest": { label: "最近のニュース", type: "text" },
};
