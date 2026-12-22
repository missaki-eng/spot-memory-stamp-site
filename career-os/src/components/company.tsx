"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Star, Columns3, MapPin, Users, Info, ExternalLink } from "lucide-react";
import type { Company, CompanySearchHit, Recruitment, RecruitmentStatus } from "@/lib/types";
import {
  BUSINESS_TYPE, CAPITAL_TYPE, DATA_ORIGIN, LISTING_STATUS, PREFECTURES, RECRUITMENT_STATUS,
  recruitmentLabel, SIZE_SHORT,
} from "@/lib/constants";
import { childrenOf, INDUSTRY_MAP, industryName, TOP_INDUSTRIES } from "@/lib/industries-data";
import { monthlyYen, num, parseIntOrNull, splitList } from "@/lib/format";
import {
  addToCompare, createCompany, DuplicateCompanyError, setIndustries, toggleFavorite, updateCompany,
} from "@/lib/services/companies";
import { runResearch } from "@/lib/services/research";
import { getRepo } from "@/lib/repo";
import { Badge, Button, Checkbox, cx, ErrorBox, Field, Input, Modal, Select, Textarea, useToast } from "./ui";
import { useSession } from "./providers";

export function CompanyLogo({ company, size = 40 }: { company: Pick<Company, "name" | "logo_url">; size?: number }) {
  const [broken, setBroken] = useState(false);
  const initial = company.name.replace(/^【サンプル】|株式会社|有限会社|合同会社/g, "").trim().charAt(0) || "?";
  if (company.logo_url && !broken && /^https:\/\//.test(company.logo_url)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={company.logo_url} alt="" width={size} height={size} onError={() => setBroken(true)} className="shrink-0 rounded-md border border-line bg-white object-contain" style={{ width: size, height: size }} />;
  }
  return (
    <div aria-hidden className="grid shrink-0 place-items-center rounded-md bg-navy-100 font-semibold text-navy-800" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial}
    </div>
  );
}

export function RecruitmentBadge({ status, year = 2029 }: { status: RecruitmentStatus | null | undefined; year?: number }) {
  const s = status ?? "unknown";
  return <Badge tone={RECRUITMENT_STATUS[s].tone}>{recruitmentLabel(s, year)}</Badge>;
}

export function DataBadges({ company }: { company: Company }) {
  return (
    <>
      {company.is_sample && <Badge tone="violet" title="操作確認用の架空データ">サンプル（架空）</Badge>}
      {company.data_origin === "ai_discovery" && company.verification === "unverified" && <Badge tone="amber" title="AIが発見した企業。情報は未確認です">AI発見・未確認</Badge>}
      {company.verification === "verified" && <Badge tone="green">確認済み</Badge>}
    </>
  );
}

export function useCompanyActions() {
  const { toast } = useToast();
  return {
    favorite: async (id: string) => {
      const on = await toggleFavorite(id);
      toast(on ? "お気に入りに登録しました" : "お気に入りを解除しました");
    },
    compare: async (id: string) => {
      const r = await addToCompare(id);
      toast(r.message, r.ok ? "ok" : "error");
    },
  };
}

export function CompanyCard({ hit, showReasons = true, year = 2029 }: { hit: CompanySearchHit; showReasons?: boolean; year?: number }) {
  const c = hit.company;
  const actions = useCompanyActions();
  const fav = hit.saved?.is_favorite;
  return (
    <Card>
      <div className="flex gap-3">
        <CompanyLogo company={c} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link href={`/companies/${c.id}`} className="truncate text-[15px] font-semibold text-ink hover:text-navy-700 hover:underline">{c.name}</Link>
            <DataBadges company={c} />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
            <span>{hit.industryIds.length ? hit.industryIds.slice(0, 2).map(industryName).join("・") : c.industry_label ?? "業界未分類"}</span>
            <span className="inline-flex items-center gap-0.5"><MapPin className="size-3" />{c.prefecture ?? "所在地未確認"}</span>
            <span className="inline-flex items-center gap-0.5"><Users className="size-3" />{c.employees != null ? `${c.employees.toLocaleString()}名` : "従業員数未確認"}</span>
            {c.listing_status !== "unknown" && <span>{LISTING_STATUS[c.listing_status]}</span>}
          </div>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 min-h-[2.6em] text-[13px] text-slate-600">{c.business_summary || "事業概要は未登録です。企業詳細からAI調査または手入力で追加できます。"}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <RecruitmentBadge status={hit.recruitment?.status} year={year} />
        <Badge tone="gray">初任給 {hit.recruitment?.starting_salary ? monthlyYen(hit.recruitment.starting_salary) : "未確認"}</Badge>
        {c.capital_type === "foreign" && <Badge tone="blue">外資系</Badge>}
        {c.business_type !== "unknown" && <Badge tone="gray">{BUSINESS_TYPE[c.business_type]}</Badge>}
      </div>
      {showReasons && hit.reasons.length > 0 && (
        <div className="mt-2 flex items-start gap-1 text-[11px] text-slate-500">
          <Info className="mt-0.5 size-3 shrink-0" />
          <span>表示理由: {hit.reasons.join(" / ")}</span>
        </div>
      )}
      <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-2.5">
        <Link href={`/companies/${c.id}`} className="mr-auto text-[13px] font-medium text-navy-700 hover:underline">企業詳細へ</Link>
        <Button size="sm" variant="ghost" onClick={() => actions.favorite(c.id)} aria-label="お気に入り" icon={<Star className={cx("size-4", fav && "fill-amber-400 text-amber-500")} />}>
          <span className="hidden sm:inline">{fav ? "お気に入り済" : "お気に入り"}</span>
        </Button>
        <Button size="sm" variant="ghost" onClick={() => actions.compare(c.id)} icon={<Columns3 className="size-4" />}>
          <span className="hidden sm:inline">比較に追加</span>
        </Button>
      </div>
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col rounded-lg border border-line bg-white p-4 transition-colors hover:border-navy-200">{children}</div>;
}

// ───── 業界選択 ─────
export function IndustryPicker({ value, onChange, max = 3 }: { value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const [top, setTop] = useState<string>(value[0] ? INDUSTRY_MAP[value[0]]?.parent ?? value[0] : "");
  const subs = top ? childrenOf(top) : [];
  const add = (id: string) => {
    if (!id || value.includes(id) || value.length >= max) return;
    onChange([...value, id]);
  };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {value.map((id, i) => (
          <span key={id} className="inline-flex items-center gap-1 rounded bg-navy-50 px-2 py-0.5 text-xs text-navy-800">
            {i === 0 && <span className="text-[10px] text-navy-500">主</span>}
            {industryName(id)}
            <button type="button" aria-label={`${industryName(id)}を外す`} onClick={() => onChange(value.filter((x) => x !== id))} className="text-navy-400 hover:text-navy-800">×</button>
          </span>
        ))}
        {value.length === 0 && <span className="text-xs text-muted">未選択</span>}
      </div>
      {value.length < max && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Select value={top} onChange={(e) => setTop(e.target.value)} aria-label="業界（大分類）">
            <option value="">大分類を選択</option>
            {TOP_INDUSTRIES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          <Select value="" onChange={(e) => add(e.target.value)} disabled={!top} aria-label="業界（詳細）">
            <option value="">詳細業種を追加</option>
            {top && <option value={top}>{INDUSTRY_MAP[top].name}（全般）</option>}
            {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
      )}
    </div>
  );
}

// ───── 企業 登録/編集 フォーム ─────
type FormState = Record<string, string>;
const toForm = (c?: Partial<Company>): FormState => ({
  name: c?.name ?? "", name_kana: c?.name_kana ?? "", corporate_number: c?.corporate_number ?? "",
  website: c?.website ?? "", recruit_url: c?.recruit_url ?? "", logo_url: c?.logo_url ?? "", address: c?.address ?? "",
  prefecture: c?.prefecture ?? "", work_locations: (c?.work_locations ?? []).join("、"), founded: c?.founded ?? "",
  representative: c?.representative ?? "", employees: c?.employees?.toString() ?? "", capital: c?.capital?.toString() ?? "",
  listing_status: c?.listing_status ?? "unknown", capital_type: c?.capital_type ?? "unknown",
  business_type: c?.business_type ?? "unknown", business_summary: c?.business_summary ?? "",
  description: c?.description ?? "", tags: (c?.tags ?? []).join("、"), industry_label: c?.industry_label ?? "",
});

export function CompanyFormModal({ open, onClose, company, initial, initialIndustries }: {
  open: boolean; onClose: () => void; company?: Company; initial?: Partial<Company>; initialIndustries?: string[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { status } = useSession();
  const [f, setF] = useState<FormState>(() => toForm(company ?? initial));
  const [inds, setInds] = useState<string[]>(initialIndustries ?? []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dup, setDup] = useState<Company | null>(null);
  const [research, setResearch] = useState(false);

  useEffect(() => {
    if (!open) return;
    setF(toForm(company ?? initial));
    setError(null);
    setDup(null);
    if (company) getRepo().list("company_industries", { eq: { company_id: company.id } }).then((r) =>
      setInds(r.sort((a, b) => Number(b.is_primary) - Number(a.is_primary)).map((x) => x.industry_id)));
    else setInds(initialIndustries ?? []);
    getRepo().list("user_settings").then((s) => setResearch(Boolean(s[0]?.auto_research)));
  }, [open, company, initial, initialIndustries]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    setDup(null);
    const cn = f.corporate_number.replace(/\D/g, "");
    if (cn && cn.length !== 13) { setError("法人番号は13桁の数字です"); setPending(false); return; }
    const data: Partial<Company> = {
      name: f.name.trim(), name_kana: f.name_kana || null, corporate_number: cn || null, website: f.website || null,
      recruit_url: f.recruit_url || null, logo_url: f.logo_url || null, address: f.address || null, prefecture: f.prefecture || null,
      work_locations: splitList(f.work_locations), founded: f.founded || null, representative: f.representative || null,
      employees: parseIntOrNull(f.employees), capital: parseIntOrNull(f.capital),
      listing_status: f.listing_status as Company["listing_status"], capital_type: f.capital_type as Company["capital_type"],
      business_type: f.business_type as Company["business_type"], business_summary: f.business_summary || null,
      description: f.description || null, tags: splitList(f.tags), industry_label: f.industry_label || null,
    };
    try {
      if (company) {
        await updateCompany(company.id, data);
        await setIndustries(company.id, inds);
        toast("企業情報を更新しました");
        onClose();
      } else {
        const c = await createCompany({ ...initial, ...data }, { industryIds: inds });
        toast("企業を登録しました");
        onClose();
        router.push(`/companies/${c.id}`);
        if (research && status?.openai) {
          runResearch(c).then(() => toast(`${c.name} のAI調査が完了しました`)).catch((er) => toast(`AI調査に失敗: ${er.message}`, "error"));
        }
      }
    } catch (er) {
      if (er instanceof DuplicateCompanyError) setDup(er.existing);
      setError(er instanceof Error ? er.message : String(er));
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} wide title={company ? "企業情報を編集" : "企業を登録"}
      footer={<>
        <Button onClick={onClose}>キャンセル</Button>
        <Button variant="primary" type="submit" form="company-form" loading={pending}>{company ? "保存" : "登録"}</Button>
      </>}>
      <form id="company-form" onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="企業名 *" className="sm:col-span-2"><Input required value={f.name} onChange={set("name")} placeholder="例: 株式会社〇〇" /></Field>
        <Field label="フリガナ"><Input value={f.name_kana} onChange={set("name_kana")} /></Field>
        <Field label="法人番号（13桁）" hint="国税庁法人番号公表サイトで確認できます"><Input inputMode="numeric" value={f.corporate_number} onChange={set("corporate_number")} /></Field>
        <Field label="業界（最大3つ・先頭が主業界）" className="sm:col-span-2"><IndustryPicker value={inds} onChange={setInds} /></Field>
        <Field label="公式サイト"><Input type="url" value={f.website} onChange={set("website")} placeholder="https://" /></Field>
        <Field label="採用ページ"><Input type="url" value={f.recruit_url} onChange={set("recruit_url")} placeholder="https://" /></Field>
        <Field label="本社所在地"><Input value={f.address} onChange={set("address")} /></Field>
        <Field label="都道府県" hint="所在地から自動判定されます">
          <Select value={f.prefecture} onChange={set("prefecture")}>
            <option value="">未選択</option>
            {PREFECTURES.map((p) => <option key={p}>{p}</option>)}
          </Select>
        </Field>
        <Field label="勤務地（読点区切り）"><Input value={f.work_locations} onChange={set("work_locations")} placeholder="東京都、大阪府" /></Field>
        <Field label="設立（例: 1985-04）"><Input value={f.founded} onChange={set("founded")} /></Field>
        <Field label="代表者"><Input value={f.representative} onChange={set("representative")} /></Field>
        <Field label="従業員数"><Input inputMode="numeric" value={f.employees} onChange={set("employees")} /></Field>
        <Field label="資本金（円）"><Input inputMode="numeric" value={f.capital} onChange={set("capital")} placeholder="100000000" /></Field>
        <Field label="上場区分">
          <Select value={f.listing_status} onChange={set("listing_status")}>
            {Object.entries(LISTING_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="国内企業・外資系">
          <Select value={f.capital_type} onChange={set("capital_type")}>
            {Object.entries(CAPITAL_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="BtoB・BtoC">
          <Select value={f.business_type} onChange={set("business_type")}>
            {Object.entries(BUSINESS_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="事業概要" className="sm:col-span-2"><Textarea rows={2} value={f.business_summary} onChange={set("business_summary")} /></Field>
        <Field label="事業内容（詳細）" className="sm:col-span-2"><Textarea rows={3} value={f.description} onChange={set("description")} /></Field>
        <Field label="タグ（読点区切り）"><Input value={f.tags} onChange={set("tags")} placeholder="独自技術、海外展開" /></Field>
        <Field label="ロゴ画像URL（https）"><Input type="url" value={f.logo_url} onChange={set("logo_url")} /></Field>
        {!company && (
          <div className="sm:col-span-2">
            <Checkbox checked={research && Boolean(status?.openai)} onChange={setResearch}
              label={<span>登録後にAI企業調査を自動実行{!status?.openai && <span className="text-xs text-muted">（OPENAI_API_KEY 未設定のため利用不可）</span>}</span>} />
          </div>
        )}
        <div className="sm:col-span-2 space-y-2">
          <ErrorBox error={error} />
          {dup && <Link href={`/companies/${dup.id}`} onClick={onClose} className="text-sm text-navy-700 underline">登録済みの「{dup.name}」を開く</Link>}
        </div>
      </form>
    </Modal>
  );
}

export function RecruitmentSummary({ r, year }: { r: Recruitment | null; year: number }) {
  if (!r) return <span className="text-xs text-muted">{year}卒の採用情報は未登録</span>;
  return (
    <div className="flex flex-wrap gap-1.5 text-xs text-muted">
      <RecruitmentBadge status={r.status} year={year} />
      <span>初任給 {monthlyYen(r.starting_salary)}</span>
      <span>年間休日 {num(r.annual_holidays, "日")}</span>
    </div>
  );
}

export function OriginNote({ company }: { company: Company }) {
  return (
    <span className="text-[11px] text-muted">
      データ元: {DATA_ORIGIN[company.data_origin]}{company.source_note ? `（${company.source_note}）` : ""}
      {company.website && (
        <a href={company.website} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-0.5 text-navy-600 hover:underline">
          公式サイト<ExternalLink className="size-3" />
        </a>
      )}
    </span>
  );
}

export { SIZE_SHORT };
