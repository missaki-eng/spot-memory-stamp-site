"use client";
import { useEffect, useState } from "react";
import type { RecruitmentStatus } from "@/lib/types";
import { DEFAULT_GRAD_YEAR, RECRUITMENT_STATUS, recruitmentLabel } from "@/lib/constants";
import { dateJa, parseIntOrNull, splitList } from "@/lib/format";
import { getRepo } from "@/lib/repo";
import { upsertRecruitment } from "@/lib/services/companies";
import { Button, Card, CardHeader, Field, Input, Notice, Select, SourceLink, Textarea, useToast } from "@/components/ui";
import { RecruitmentBadge } from "@/components/company";
import type { CompanyBundle } from "./data";

const YEARS = [2027, 2028, 2029, 2030];

export function RecruitTab({ b }: { b: CompanyBundle }) {
  const [year, setYear] = useState(DEFAULT_GRAD_YEAR);
  const rec = b.recruitment.find((r) => r.graduation_year === year) ?? null;
  const src = rec?.source_id ? b.sources.find((s) => s.id === rec.source_id) : null;
  const { toast } = useToast();
  const blank = () => ({
    status: (rec?.status ?? "unknown") as RecruitmentStatus, job_types: rec?.job_types.join("、") ?? "", work_locations: rec?.work_locations.join("、") ?? "",
    starting_salary: rec?.starting_salary?.toString() ?? "", starting_salary_note: rec?.starting_salary_note ?? "", benefits: rec?.benefits ?? "",
    annual_holidays: rec?.annual_holidays?.toString() ?? "", requirements: rec?.requirements ?? "", entry_url: rec?.entry_url ?? "",
    deadline: rec?.deadline ?? "", selection_flow: rec?.selection_flow.join(" → ") ?? "", notes: rec?.notes ?? "", source_url: src?.url ?? "",
  });
  const [f, setF] = useState(blank);
  const [saving, setSaving] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setF(blank()), [year, rec?.id, rec?.updated_at]);
  const set = (k: keyof ReturnType<typeof blank>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let source_id = rec?.source_id ?? null;
      const url = f.source_url.trim();
      if (url && url !== src?.url) {
        const ex = b.sources.find((s) => s.url === url);
        source_id = ex?.id ?? (await getRepo().insert("sources", { company_id: b.company.id, url, source_type: "official_recruit", retrieved_at: new Date().toISOString(), note: `${year}卒採用情報の出典` })).id;
      }
      if (!url) source_id = null;
      await upsertRecruitment(b.company.id, year, {
        status: f.status, job_types: splitList(f.job_types), work_locations: splitList(f.work_locations),
        starting_salary: parseIntOrNull(f.starting_salary), starting_salary_note: f.starting_salary_note || null, benefits: f.benefits || null,
        annual_holidays: parseIntOrNull(f.annual_holidays), requirements: f.requirements || null, entry_url: f.entry_url || null,
        deadline: f.deadline || null, selection_flow: f.selection_flow.split(/→|->|,|、|\n/).map((s) => s.trim()).filter(Boolean),
        notes: f.notes || null, source_id, checked_at: new Date().toISOString(),
      });
      toast(`${year}卒の採用情報を保存しました`);
    } catch (er) { toast(er instanceof Error ? er.message : String(er), "error"); }
    finally { setSaving(false); }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="採用情報（卒業年度別）" sub={rec ? `最終確認 ${dateJa(rec.checked_at ?? rec.updated_at, true)}` : `${year}卒の情報は未登録です`}
          action={<Select value={year} onChange={(e) => setYear(Number(e.target.value))} className="h-8 w-auto text-[13px]" aria-label="卒業年度">{YEARS.map((y) => <option key={y} value={y}>{y}年卒</option>)}</Select>} />
        <form onSubmit={save} className="grid gap-3 p-4 sm:grid-cols-2">
          <Field label="採用状況" hint="確認できない場合は「採用情報未確認」のままにしてください">
            <Select value={f.status} onChange={set("status")}>
              {(Object.keys(RECRUITMENT_STATUS) as RecruitmentStatus[]).map((s) => <option key={s} value={s}>{recruitmentLabel(s, year)}</option>)}
            </Select>
          </Field>
          <Field label="応募締切"><Input type="date" value={f.deadline} onChange={set("deadline")} /></Field>
          <Field label="募集職種（読点区切り）"><Input value={f.job_types} onChange={set("job_types")} /></Field>
          <Field label="勤務地（読点区切り）"><Input value={f.work_locations} onChange={set("work_locations")} /></Field>
          <Field label="初任給（円/月）"><Input inputMode="numeric" value={f.starting_salary} onChange={set("starting_salary")} placeholder="250000" /></Field>
          <Field label="初任給の補足"><Input value={f.starting_salary_note} onChange={set("starting_salary_note")} placeholder="学部卒・固定残業代含まず 等" /></Field>
          <Field label="年間休日（日）"><Input inputMode="numeric" value={f.annual_holidays} onChange={set("annual_holidays")} /></Field>
          <Field label="エントリーURL"><Input type="url" value={f.entry_url} onChange={set("entry_url")} /></Field>
          <Field label="福利厚生" className="sm:col-span-2"><Textarea rows={2} value={f.benefits} onChange={set("benefits")} /></Field>
          <Field label="応募条件" className="sm:col-span-2"><Textarea rows={2} value={f.requirements} onChange={set("requirements")} /></Field>
          <Field label="選考フロー（→ 区切り）" className="sm:col-span-2"><Input value={f.selection_flow} onChange={set("selection_flow")} placeholder="ES → Webテスト → 一次面接 → 最終面接" /></Field>
          <Field label="メモ" className="sm:col-span-2"><Textarea rows={2} value={f.notes} onChange={set("notes")} /></Field>
          <Field label="出典URL（採用ページ・募集要項など）" className="sm:col-span-2"><Input type="url" value={f.source_url} onChange={set("source_url")} /></Field>
          <div className="sm:col-span-2"><Button type="submit" variant="primary" loading={saving}>保存</Button></div>
        </form>
      </Card>
      <div className="space-y-5">
        <Card>
          <CardHeader title="現在の登録内容" />
          <div className="space-y-2 p-4 text-[13px]">
            <RecruitmentBadge status={rec?.status} year={year} />
            {rec?.selection_flow.length ? (
              <ol className="mt-2 space-y-1">{rec.selection_flow.map((s, i) => <li key={i} className="flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full bg-navy-100 text-[11px] text-navy-800">{i + 1}</span>{s}</li>)}</ol>
            ) : <p className="text-xs text-muted">選考フロー未登録</p>}
            {rec?.entry_url && <p><a href={rec.entry_url} target="_blank" rel="noopener noreferrer" className="text-navy-700 underline">エントリーページを開く</a></p>}
            <div className="text-xs text-muted">出典: {src?.url ? <SourceLink url={src.url} /> : "なし"}</div>
          </div>
        </Card>
        <Notice tone="gray">採用状況は確認できた事実だけを登録します。情報がない企業を「採用中」とは扱いません。</Notice>
      </div>
    </div>
  );
}
