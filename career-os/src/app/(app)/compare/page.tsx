"use client";
import Link from "next/link";
import { useState } from "react";
import { X, Save, FolderOpen, Trash2 } from "lucide-react";
import { useQuery } from "@/lib/hooks";
import type { Repo } from "@/lib/repo/types";
import { DEFAULT_GRAD_YEAR, MAX_COMPARE } from "@/lib/constants";
import { INDUSTRY_MAP, industryName } from "@/lib/industries-data";
import { monthlyYen, num, yen } from "@/lib/format";
import { getCurrentComparison, saveComparisonAs, setCompareIds } from "@/lib/services/companies";
import { getRepo } from "@/lib/repo";
import { Button, Card, CardHeader, EmptyState, ErrorBox, Input, LoadingBlock, Modal, Notice, PageHeader, SourceLink, useToast } from "@/components/ui";
import { CompanyLogo, RecruitmentBadge } from "@/components/company";
import { CompanyPicker } from "../explore/related";

async function load(repo: Repo) {
  const cmp = await getCurrentComparison();
  const saved = (await repo.list("company_comparisons", { order: { column: "updated_at", ascending: false } })).filter((c) => c.id !== cmp.id);
  const cols = [];
  for (const id of cmp.company_ids) {
    const c = await repo.get("companies", id);
    if (!c) continue;
    const [inds, recs, fins, srcs, research] = await Promise.all([
      repo.list("company_industries", { eq: { company_id: id } }),
      repo.list("recruitment", { eq: { company_id: id, graduation_year: DEFAULT_GRAD_YEAR } }),
      repo.list("company_financials", { eq: { company_id: id }, order: { column: "fiscal_year", ascending: false } }),
      repo.list("sources", { eq: { company_id: id } }),
      repo.list("company_research", { eq: { company_id: id, status: "done" }, order: { column: "created_at", ascending: false }, limit: 1 }),
    ]);
    const src = new Map(srcs.map((s) => [s.id, s.url]));
    const finWith = (k: "revenue" | "operating_income" | "average_salary") => fins.find((f) => f[k] != null) ?? null;
    cols.push({
      c, industryIds: inds.sort((a, b) => Number(b.is_primary) - Number(a.is_primary)).map((i) => i.industry_id), rec: recs[0] ?? null,
      rev: finWith("revenue"), op: finWith("operating_income"), sal: finWith("average_salary"), src,
      outlook: research[0]?.items.find((i) => i.key === "analysis.outlook") ?? null,
    });
  }
  return { cmp, cols, saved };
}

type Col = Awaited<ReturnType<typeof load>>["cols"][number];

function Cell({ value, year, url, missing = "未確認" }: { value: React.ReactNode; year?: string | null; url?: string | null; missing?: string }) {
  if (value == null || value === "") return <span className="text-slate-400">{missing}</span>;
  return (
    <div>
      <div className="tabular">{value}</div>
      {(year || url !== undefined) && (
        <div className="mt-0.5 text-[11px] text-muted">
          {year && <span>{year} </span>}
          {url ? <SourceLink url={url} label="出典" /> : url === null ? <span className="text-amber-700">出典なし</span> : null}
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  const { data, error, loading, reload } = useQuery("compare", load);
  const { toast, confirm } = useToast();
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");

  if (loading && !data) return <LoadingBlock />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return null;
  const { cmp, cols, saved } = data;
  const ids = cols.map((x) => x.c.id);
  const srcOf = (x: Col, sid: string | null | undefined) => (sid ? x.src.get(sid) ?? null : null);

  const rows: { label: string; render: (x: Col) => React.ReactNode }[] = [
    { label: "業界", render: (x) => <Cell value={x.industryIds.map(industryName).join("・") || x.c.industry_label} /> },
    { label: `${String(DEFAULT_GRAD_YEAR).slice(2)}卒採用状況`, render: (x) => <RecruitmentBadge status={x.rec?.status} /> },
    { label: "初任給（月額）", render: (x) => <Cell value={x.rec?.starting_salary != null ? monthlyYen(x.rec.starting_salary) : null} year={x.rec?.starting_salary != null ? `${DEFAULT_GRAD_YEAR}卒` : null} url={x.rec?.starting_salary != null ? srcOf(x, x.rec.source_id) : undefined} /> },
    { label: "平均年収", render: (x) => <Cell value={x.sal ? yen(x.sal.average_salary) : null} year={x.sal?.fiscal_year} url={x.sal ? srcOf(x, x.sal.source_id) : undefined} /> },
    { label: "売上高", render: (x) => <Cell value={x.rev ? yen(x.rev.revenue) : null} year={x.rev?.fiscal_year} url={x.rev ? srcOf(x, x.rev.source_id) : undefined} /> },
    { label: "営業利益", render: (x) => <Cell value={x.op ? yen(x.op.operating_income) : null} year={x.op?.fiscal_year} url={x.op ? srcOf(x, x.op.source_id) : undefined} /> },
    { label: "従業員数", render: (x) => <Cell value={x.c.employees != null ? num(x.c.employees, "名") : null} /> },
    { label: "年間休日", render: (x) => <Cell value={x.rec?.annual_holidays != null ? num(x.rec.annual_holidays, "日") : null} url={x.rec?.annual_holidays != null ? srcOf(x, x.rec.source_id) : undefined} /> },
    { label: "勤務地", render: (x) => <Cell value={(x.rec?.work_locations.length ? x.rec.work_locations : x.c.work_locations).join("、")} /> },
    { label: "福利厚生", render: (x) => <Cell value={x.rec?.benefits} /> },
    { label: "採用職種", render: (x) => <Cell value={x.rec?.job_types.join("、")} /> },
    { label: "事業内容", render: (x) => <Cell value={x.c.business_summary} /> },
    { label: "成長性", render: (x) => (
      <div className="space-y-1">
        {x.outlook ? <div><span className="text-[11px] font-medium text-violet-700">AI分析（未確認）</span><p>{x.outlook.value}</p></div> : null}
        {x.industryIds[0] && INDUSTRY_MAP[x.industryIds[0]] ? <div><span className="text-[11px] font-medium text-muted">業界の一般的傾向</span><p className="text-slate-600">{INDUSTRY_MAP[x.industryIds[0]].growth}</p></div> : !x.outlook && <span className="text-slate-400">未確認</span>}
      </div>
    ) },
  ];

  return (
    <div>
      <PageHeader title="企業比較" description={`最大${MAX_COMPARE}社を横並びで比較します。数値は年度と出典を併記し、確認できない項目は「未確認」と表示します。`}
        actions={<Button onClick={() => setSaveOpen(true)} disabled={!cols.length} icon={<Save className="size-4" />}>この比較を保存</Button>} />
      <Card className="mb-4 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            {cols.length < MAX_COMPARE ? (
              <CompanyPicker placeholder={`企業を追加（残り${MAX_COMPARE - cols.length}社）`} onPick={async (c) => {
                if (ids.includes(c.id)) { toast("すでに追加されています"); return; }
                await setCompareIds([...ids, c.id]);
              }} />
            ) : <Notice tone="gray">比較できるのは最大{MAX_COMPARE}社です。追加するには1社外してください。</Notice>}
          </div>
          {cols.length > 0 && <Button variant="ghost" onClick={() => setCompareIds([])}>すべて外す</Button>}
        </div>
      </Card>

      {cols.length === 0 ? (
        <Card><EmptyState title="比較する企業を選んでください">企業カードや企業詳細の「比較に追加」、または上の検索欄から追加できます。</EmptyState></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full text-[13px]" style={{ minWidth: 160 + cols.length * 200 }}>
              <thead>
                <tr className="border-b border-line">
                  <th className="sticky left-0 z-10 w-36 bg-white px-3 py-3" />
                  {cols.map((x) => (
                    <th key={x.c.id} className="min-w-[200px] px-3 py-3 text-left align-top font-normal">
                      <div className="flex items-start gap-2">
                        <CompanyLogo company={x.c} size={32} />
                        <Link href={`/companies/${x.c.id}`} className="flex-1 text-[13px] font-semibold text-ink hover:underline">{x.c.name}</Link>
                        <button type="button" aria-label={`${x.c.name}を外す`} className="text-slate-400 hover:text-ink" onClick={() => setCompareIds(ids.filter((i) => i !== x.c.id))}><X className="size-4" /></button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.label}>
                    <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2.5 text-left align-top text-xs font-medium text-muted">{r.label}</th>
                    {cols.map((x) => <td key={x.c.id} className="px-3 py-2.5 align-top">{r.render(x)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {saved.length > 0 && (
        <Card className="mt-5">
          <CardHeader title="保存した比較" />
          <ul className="divide-y divide-line">
            {saved.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-2 text-[13px]">
                <span className="flex-1">{s.name}<span className="ml-2 text-xs text-muted">{s.company_ids.length}社</span></span>
                <Button size="sm" variant="ghost" onClick={() => setCompareIds(s.company_ids)} icon={<FolderOpen className="size-3.5" />}>開く</Button>
                <Button size="sm" variant="ghost" onClick={async () => { if (await confirm(`「${s.name}」を削除しますか？`, { danger: true })) await getRepo().remove("company_comparisons", s.id); }} icon={<Trash2 className="size-3.5" />} aria-label="削除" />
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="比較を保存"
        footer={<><Button onClick={() => setSaveOpen(false)}>キャンセル</Button><Button variant="primary" onClick={async () => { await saveComparisonAs(name || `比較 ${new Date().toLocaleDateString("ja-JP")}`, cmp.company_ids); setSaveOpen(false); setName(""); toast("保存しました"); }}>保存</Button></>}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="例: 精密機器メーカー比較" aria-label="比較の名前" />
      </Modal>
    </div>
  );
}
