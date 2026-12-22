"use client";
import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CompanyFinancial } from "@/lib/types";
import { getRepo } from "@/lib/repo";
import { num, parseIntOrNull, yen } from "@/lib/format";
import { AXIS, BAR_RADIUS, GRID, SERIES } from "@/lib/chart-theme";
import { Button, Card, CardHeader, EmptyState, Field, Input, Modal, Notice, SourceLink, useToast } from "@/components/ui";
import type { CompanyBundle } from "./data";

const EMPTY = { fiscal_year: "", revenue: "", operating_income: "", net_income: "", average_salary: "", average_age: "", employees: "", url: "", note: "" };

export function FinancialTab({ b }: { b: CompanyBundle }) {
  const [edit, setEdit] = useState<CompanyFinancial | "new" | null>(null);
  const [f, setF] = useState(EMPTY);
  const { toast, confirm } = useToast();
  const srcById = new Map(b.sources.map((s) => [s.id, s]));
  const chart = b.financials.filter((x) => x.revenue != null || x.operating_income != null).map((x) => ({
    year: x.fiscal_year, 売上高: x.revenue != null ? x.revenue / 1e8 : null, 営業利益: x.operating_income != null ? x.operating_income / 1e8 : null,
  }));

  const open = (row: CompanyFinancial | "new") => {
    setEdit(row);
    if (row === "new") setF(EMPTY);
    else setF({
      fiscal_year: row.fiscal_year, revenue: row.revenue?.toString() ?? "", operating_income: row.operating_income?.toString() ?? "",
      net_income: row.net_income?.toString() ?? "", average_salary: row.average_salary?.toString() ?? "", average_age: row.average_age?.toString() ?? "",
      employees: row.employees?.toString() ?? "", url: row.source_id ? srcById.get(row.source_id)?.url ?? "" : "", note: row.note ?? "",
    });
  };

  const save = async () => {
    if (!f.fiscal_year.trim()) { toast("年度を入力してください（例: 2025年3月期）", "error"); return; }
    const repo = getRepo();
    let source_id: string | null = null;
    if (f.url.trim()) {
      const ex = b.sources.find((s) => s.url === f.url.trim());
      source_id = ex?.id ?? (await repo.insert("sources", { company_id: b.company.id, url: f.url.trim(), source_type: "official", retrieved_at: new Date().toISOString(), note: "財務情報の出典" })).id;
    }
    const row = {
      fiscal_year: f.fiscal_year.trim(), revenue: parseIntOrNull(f.revenue), operating_income: parseIntOrNull(f.operating_income),
      net_income: parseIntOrNull(f.net_income), average_salary: parseIntOrNull(f.average_salary),
      average_age: f.average_age ? Number(f.average_age) : null, employees: parseIntOrNull(f.employees), source_id, note: f.note || null,
    };
    try {
      if (edit === "new") await repo.insert("company_financials", { ...row, company_id: b.company.id });
      else if (edit) await repo.update("company_financials", edit.id, row);
      setEdit(null);
    } catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
  };

  return (
    <div className="space-y-5">
      <Notice tone="gray">数値は年度と出典をセットで保存します。出典のない数値は比較画面で「出典なし」と表示されます。単位はすべて円です。</Notice>
      <Card>
        <CardHeader title="財務・従業員データ（年度別）" action={<Button size="sm" variant="subtle" onClick={() => open("new")} icon={<Plus className="size-3.5" />}>年度を追加</Button>} />
        {b.financials.length === 0 ? (
          <EmptyState title="財務情報は未登録です">有価証券報告書（EDINET）・決算短信・IR資料などの数値を、年度と出典つきで登録してください。AI調査の結果から反映することもできます。</EmptyState>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead className="bg-slate-50 text-left text-xs text-muted">
                <tr><th className="px-4 py-2 font-medium">年度</th><th className="px-4 py-2 text-right font-medium">売上高</th><th className="px-4 py-2 text-right font-medium">営業利益</th><th className="px-4 py-2 text-right font-medium">純利益</th><th className="px-4 py-2 text-right font-medium">平均年収</th><th className="px-4 py-2 text-right font-medium">平均年齢</th><th className="px-4 py-2 text-right font-medium">従業員</th><th className="px-4 py-2 font-medium">出典</th><th /></tr>
              </thead>
              <tbody className="tabular divide-y divide-line">
                {b.financials.map((x) => {
                  const s = x.source_id ? srcById.get(x.source_id) : null;
                  return (
                    <tr key={x.id}>
                      <td className="px-4 py-2 font-medium">{x.fiscal_year}</td>
                      <td className="px-4 py-2 text-right">{yen(x.revenue)}</td>
                      <td className="px-4 py-2 text-right">{yen(x.operating_income)}</td>
                      <td className="px-4 py-2 text-right">{yen(x.net_income)}</td>
                      <td className="px-4 py-2 text-right">{yen(x.average_salary)}</td>
                      <td className="px-4 py-2 text-right">{x.average_age != null ? `${x.average_age}歳` : "未確認"}</td>
                      <td className="px-4 py-2 text-right">{num(x.employees, "名")}</td>
                      <td className="px-4 py-2 text-xs">{s?.url ? <SourceLink url={s.url} /> : <span className="text-amber-700">出典なし</span>}{x.note && <div className="text-muted">{x.note}</div>}</td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <button type="button" aria-label="編集" className="p-1 text-slate-400 hover:text-ink" onClick={() => open(x)}><Pencil className="size-3.5" /></button>
                        <button type="button" aria-label="削除" className="p-1 text-slate-300 hover:text-red-600" onClick={async () => { if (await confirm(`${x.fiscal_year} の財務データを削除しますか？`, { danger: true })) await getRepo().remove("company_financials", x.id); }}><Trash2 className="size-3.5" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {chart.length > 0 && (
        <Card>
          <CardHeader title="売上高・営業利益の推移" sub="単位: 億円（数値は上の表を参照）" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} barGap={2} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="year" {...AXIS} />
                <YAxis {...AXIS} width={48} />
                <Tooltip formatter={(v) => (v == null ? "未確認" : `${Number(v).toLocaleString("ja-JP", { maximumFractionDigits: 1 })}億円`)} cursor={{ fill: "#f2f5f9" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="売上高" fill={SERIES[0]} radius={BAR_RADIUS} maxBarSize={36} />
                <Bar dataKey="営業利益" fill={SERIES[1]} radius={BAR_RADIUS} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit === "new" ? "財務データを追加" : "財務データを編集"}
        footer={<><Button onClick={() => setEdit(null)}>キャンセル</Button><Button variant="primary" onClick={save}>保存</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="年度 *" className="col-span-2"><Input value={f.fiscal_year} onChange={(e) => setF({ ...f, fiscal_year: e.target.value })} placeholder="例: 2025年3月期" /></Field>
          <Field label="売上高（円）"><Input inputMode="numeric" value={f.revenue} onChange={(e) => setF({ ...f, revenue: e.target.value })} /></Field>
          <Field label="営業利益（円）"><Input inputMode="numeric" value={f.operating_income} onChange={(e) => setF({ ...f, operating_income: e.target.value })} /></Field>
          <Field label="純利益（円）"><Input inputMode="numeric" value={f.net_income} onChange={(e) => setF({ ...f, net_income: e.target.value })} /></Field>
          <Field label="平均年収（円）"><Input inputMode="numeric" value={f.average_salary} onChange={(e) => setF({ ...f, average_salary: e.target.value })} /></Field>
          <Field label="平均年齢"><Input inputMode="decimal" value={f.average_age} onChange={(e) => setF({ ...f, average_age: e.target.value })} /></Field>
          <Field label="従業員数"><Input inputMode="numeric" value={f.employees} onChange={(e) => setF({ ...f, employees: e.target.value })} /></Field>
          <Field label="出典URL" className="col-span-2" hint="有価証券報告書・IR資料など"><Input type="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></Field>
          <Field label="メモ" className="col-span-2"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  );
}
