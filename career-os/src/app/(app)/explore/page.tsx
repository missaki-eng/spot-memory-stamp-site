"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Filter, Shuffle, Sparkles, Network, GitBranch, Landmark, Search } from "lucide-react";
import type { CompanySearchParams, RecruitmentStatus, SizeCategory } from "@/lib/types";
import { BUSINESS_TYPE, CAPITAL_TYPE, JOB_TYPES, PREFECTURES, RECRUITMENT_STATUS, SIZE_CATEGORY, DEFAULT_GRAD_YEAR } from "@/lib/constants";
import { childrenOf, INDUSTRY_MAP, TOP_INDUSTRIES } from "@/lib/industries-data";
import { Button, Card, Checkbox, Field, Input, PageHeader, Select, Tabs } from "@/components/ui";
import { SearchResults } from "@/components/search-results";
import { IndustryPicker } from "@/components/company";
import { RandomExplore } from "./random";
import { AiExplore } from "./ai";
import { RelatedExplore } from "./related";
import { PublicDbExplore } from "./public-db";
import { useQuery } from "@/lib/hooks";

type Mode = "search" | "industry" | "random" | "ai" | "related" | "public";
const MODES: { id: Mode; label: React.ReactNode }[] = [
  { id: "search", label: <span className="flex items-center gap-1"><Filter className="size-3.5" />条件検索</span> },
  { id: "industry", label: <span className="flex items-center gap-1"><Network className="size-3.5" />業界から探す</span> },
  { id: "random", label: <span className="flex items-center gap-1"><Shuffle className="size-3.5" />ランダム探索</span> },
  { id: "ai", label: <span className="flex items-center gap-1"><Sparkles className="size-3.5" />AI企業探索</span> },
  { id: "related", label: <span className="flex items-center gap-1"><GitBranch className="size-3.5" />関連企業探索</span> },
  { id: "public", label: <span className="flex items-center gap-1"><Landmark className="size-3.5" />公的データベース</span> },
];

function ExploreInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const mode = (sp.get("mode") as Mode) || "search";
  const setMode = (m: Mode) => router.replace(`/explore?mode=${m}`, { scroll: false });
  return (
    <div>
      <PageHeader title="企業探索" description="知名度や広告の有無で順位付けせず、登録された国内外の企業を幅広く探索します。" />
      <Tabs tabs={MODES} value={mode} onChange={setMode} className="mb-5" />
      {mode === "search" && <ConditionSearch />}
      {mode === "industry" && <IndustryBrowse initial={sp.get("industry")} />}
      {mode === "random" && <RandomExplore />}
      {mode === "ai" && <AiExplore />}
      {mode === "related" && <RelatedExplore initialCompanyId={sp.get("company")} />}
      {mode === "public" && <PublicDbExplore />}
    </div>
  );
}

export default function ExplorePage() {
  return <Suspense><ExploreInner /></Suspense>;
}

// ───── 条件検索 ─────
interface Form {
  q: string; industryIds: string[]; sizes: SizeCategory[]; prefecture: string; workLocation: string; jobType: string;
  minStartingSalary: string; minAverageSalary: string; minHolidays: string; listing: "" | "listed" | "unlisted";
  capitalType: "" | "domestic" | "foreign"; businessType: "" | "btob" | "btoc"; recruitmentStatuses: RecruitmentStatus[];
  hasNewGradRecruitment: boolean; excludeSample: boolean;
}
const EMPTY: Form = {
  q: "", industryIds: [], sizes: [], prefecture: "", workLocation: "", jobType: "", minStartingSalary: "", minAverageSalary: "",
  minHolidays: "", listing: "", capitalType: "", businessType: "", recruitmentStatuses: [], hasNewGradRecruitment: false, excludeSample: false,
};

function toParams(f: Form): CompanySearchParams {
  const n = (v: string, mul = 1) => (v.trim() ? Math.round(Number(v) * mul) : undefined);
  return {
    q: f.q.trim() || undefined, industryIds: f.industryIds, sizes: f.sizes, prefectures: f.prefecture ? [f.prefecture] : [],
    workLocation: f.workLocation || undefined, jobType: f.jobType || undefined,
    minStartingSalary: n(f.minStartingSalary, 10000), minAverageSalary: n(f.minAverageSalary, 10000), minHolidays: n(f.minHolidays),
    listing: f.listing, capitalType: f.capitalType, businessType: f.businessType, recruitmentStatuses: f.recruitmentStatuses,
    hasNewGradRecruitment: f.hasNewGradRecruitment, excludeSample: f.excludeSample, graduationYear: DEFAULT_GRAD_YEAR,
  };
}

function ConditionSearch() {
  const [f, setF] = useState<Form>(EMPTY);
  const [applied, setApplied] = useState<CompanySearchParams>(toParams(EMPTY));
  const [more, setMore] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const submit = (e: React.FormEvent) => { e.preventDefault(); setApplied(toParams(f)); };

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <Card className="h-fit p-4">
        <form onSubmit={submit} className="space-y-3">
          <Field label="キーワード（企業名・事業内容・業種・タグ）">
            <Input value={f.q} onChange={(e) => set("q", e.target.value)} placeholder="例: センサー、物流、半導体" />
          </Field>
          <Field label="業界・詳細業種"><IndustryPicker value={f.industryIds} onChange={(v) => set("industryIds", v)} max={5} /></Field>
          <Field label="企業規模">
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {(["large", "mid", "small"] as SizeCategory[]).map((s) => (
                <Checkbox key={s} label={SIZE_CATEGORY[s].replace(/（.*/, "")} checked={f.sizes.includes(s)} onChange={() => set("sizes", toggle(f.sizes, s))} />
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="所在地（本社）">
              <Select value={f.prefecture} onChange={(e) => set("prefecture", e.target.value)}>
                <option value="">指定なし</option>
                {PREFECTURES.map((p) => <option key={p}>{p}</option>)}
              </Select>
            </Field>
            <Field label="勤務地"><Input value={f.workLocation} onChange={(e) => set("workLocation", e.target.value)} placeholder="例: 大阪" /></Field>
          </div>
          <Field label={`${String(DEFAULT_GRAD_YEAR).slice(2)}卒の採用状況`}>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {(Object.keys(RECRUITMENT_STATUS) as RecruitmentStatus[]).map((s) => (
                <Checkbox key={s} label={RECRUITMENT_STATUS[s].label} checked={f.recruitmentStatuses.includes(s)} onChange={() => set("recruitmentStatuses", toggle(f.recruitmentStatuses, s))} />
              ))}
            </div>
          </Field>
          <Checkbox label="新卒採用あり（採用中・採用予定）のみ" checked={f.hasNewGradRecruitment} onChange={(v) => set("hasNewGradRecruitment", v)} />
          <button type="button" className="text-xs text-navy-600 hover:underline" onClick={() => setMore((m) => !m)}>{more ? "詳細条件を閉じる" : "詳細条件（待遇・上場・外資など）"}</button>
          {more && (
            <div className="space-y-3">
              <Field label="職種">
                <Input list="jobtypes" value={f.jobType} onChange={(e) => set("jobType", e.target.value)} placeholder="例: 研究・開発" />
                <datalist id="jobtypes">{JOB_TYPES.map((j) => <option key={j} value={j} />)}</datalist>
              </Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="初任給（万円〜）"><Input inputMode="decimal" value={f.minStartingSalary} onChange={(e) => set("minStartingSalary", e.target.value)} /></Field>
                <Field label="平均年収（万円〜）"><Input inputMode="decimal" value={f.minAverageSalary} onChange={(e) => set("minAverageSalary", e.target.value)} /></Field>
                <Field label="年間休日（日〜）"><Input inputMode="numeric" value={f.minHolidays} onChange={(e) => set("minHolidays", e.target.value)} /></Field>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Field label="上場">
                  <Select value={f.listing} onChange={(e) => set("listing", e.target.value as Form["listing"])}>
                    <option value="">指定なし</option><option value="listed">上場</option><option value="unlisted">非上場</option>
                  </Select>
                </Field>
                <Field label="資本">
                  <Select value={f.capitalType} onChange={(e) => set("capitalType", e.target.value as Form["capitalType"])}>
                    <option value="">指定なし</option><option value="domestic">{CAPITAL_TYPE.domestic}</option><option value="foreign">{CAPITAL_TYPE.foreign}</option>
                  </Select>
                </Field>
                <Field label="取引先">
                  <Select value={f.businessType} onChange={(e) => set("businessType", e.target.value as Form["businessType"])}>
                    <option value="">指定なし</option><option value="btob">{BUSINESS_TYPE.btob}</option><option value="btoc">{BUSINESS_TYPE.btoc}</option>
                  </Select>
                </Field>
              </div>
              <p className="text-[11px] text-muted">初任給・平均年収・年間休日は、値が登録されている企業のみ一致します（未確認の企業は除外されます）。</p>
            </div>
          )}
          <Checkbox label="サンプル（架空）データを除外" checked={f.excludeSample} onChange={(v) => set("excludeSample", v)} />
          <div className="flex gap-2 pt-1">
            <Button type="submit" variant="primary" className="flex-1" icon={<Search className="size-4" />}>検索</Button>
            <Button onClick={() => { setF(EMPTY); setApplied(toParams(EMPTY)); }}>クリア</Button>
          </div>
        </form>
      </Card>
      <SearchResults params={applied} />
    </div>
  );
}

// ───── 業界から探す ─────
function IndustryBrowse({ initial }: { initial: string | null }) {
  const [sel, setSel] = useState<string>(initial && INDUSTRY_MAP[initial] ? initial : TOP_INDUSTRIES[0].id);
  const { data: links } = useQuery("ci:all", (r) => r.list("company_industries"));
  const counts = useMemo(() => {
    const m: Record<string, Set<string>> = {};
    for (const l of links ?? []) {
      (m[l.industry_id] ??= new Set()).add(l.company_id);
      const p = INDUSTRY_MAP[l.industry_id]?.parent;
      if (p) (m[p] ??= new Set()).add(l.company_id);
    }
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.size]));
  }, [links]);
  const top = INDUSTRY_MAP[sel]?.parent ?? sel;
  useEffect(() => { if (initial && INDUSTRY_MAP[initial]) setSel(initial); }, [initial]);
  const params = useMemo<CompanySearchParams>(() => ({ industryIds: [sel], graduationYear: DEFAULT_GRAD_YEAR }), [sel]);
  return (
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      <Card className="h-fit max-h-[75vh] overflow-y-auto p-2">
        <ul>
          {TOP_INDUSTRIES.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => setSel(t.id)} className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-[13px] ${sel === t.id ? "bg-navy-800 text-white" : "hover:bg-navy-50"}`}>
                <span className="font-medium">{t.name}</span><span className="tabular text-[11px] opacity-70">{counts[t.id] ?? 0}</span>
              </button>
              {top === t.id && (
                <ul className="mb-1 ml-3 border-l border-line pl-2">
                  {childrenOf(t.id).map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => setSel(c.id)} className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-[12.5px] ${sel === c.id ? "bg-navy-100 font-medium text-navy-900" : "text-slate-600 hover:bg-navy-50"}`}>
                        <span>{c.name}</span><span className="tabular text-[11px] text-muted">{counts[c.id] ?? 0}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold">{INDUSTRY_MAP[sel]?.name}</h2>
          <a href={`/industries/${sel}`} className="text-xs text-navy-600 hover:underline">業界研究ページへ</a>
        </div>
        <SearchResults params={params} />
      </div>
    </div>
  );
}
