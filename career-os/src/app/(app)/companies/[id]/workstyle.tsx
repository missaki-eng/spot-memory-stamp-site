"use client";
import { DEFAULT_GRAD_YEAR } from "@/lib/constants";
import { monthlyYen, num, yen } from "@/lib/format";
import { Button, Card, CardHeader, Notice, SourceLink } from "@/components/ui";
import type { CompanyBundle } from "./data";
import { Dl } from "./basic";

export function WorkstyleTab({ b, onGo }: { b: CompanyBundle; onGo: (t: "recruit" | "financial") => void }) {
  const rec = b.recruitment.find((r) => r.graduation_year === DEFAULT_GRAD_YEAR) ?? b.recruitment[0] ?? null;
  const fin = [...b.financials].reverse().find((f) => f.average_salary != null || f.average_age != null) ?? null;
  const src = (id: string | null) => (id ? b.sources.find((s) => s.id === id)?.url : null);
  const recSrc = src(rec?.source_id ?? null);
  const finSrc = src(fin?.source_id ?? null);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader title="待遇" sub={rec ? `${rec.graduation_year}卒の採用情報より` : "採用情報が未登録です"} action={<Button size="sm" variant="ghost" onClick={() => onGo("recruit")}>採用情報を編集</Button>} />
        <Dl rows={[
          ["初任給", rec?.starting_salary != null ? <>{monthlyYen(rec.starting_salary)}{rec.starting_salary_note && <span className="ml-1 text-xs text-muted">（{rec.starting_salary_note}）</span>}</> : null],
          ["年間休日", rec?.annual_holidays != null ? num(rec.annual_holidays, "日") : null],
          ["福利厚生", rec?.benefits ? <span className="whitespace-pre-wrap">{rec.benefits}</span> : null],
          ["勤務地", rec?.work_locations.length ? rec.work_locations.join("、") : b.company.work_locations.length ? b.company.work_locations.join("、") : null],
          ["出典", recSrc ? <SourceLink url={recSrc} /> : <span className="text-amber-700">出典なし</span>],
        ]} />
      </Card>
      <Card>
        <CardHeader title="働き方の指標" sub={fin ? `${fin.fiscal_year} のデータ` : "財務情報が未登録です"} action={<Button size="sm" variant="ghost" onClick={() => onGo("financial")}>財務情報を編集</Button>} />
        <Dl rows={[
          ["平均年収", fin?.average_salary != null ? yen(fin.average_salary) : null],
          ["平均年齢", fin?.average_age != null ? `${fin.average_age}歳` : null],
          ["従業員数", fin?.employees != null ? num(fin.employees, "名") : b.company.employees != null ? num(b.company.employees, "名") : null],
          ["出典", finSrc ? <SourceLink url={finSrc} /> : <span className="text-amber-700">出典なし</span>],
        ]} />
      </Card>
      <Notice tone="gray" className="lg:col-span-2">残業時間・有給取得率・育休取得率などは、厚生労働省「しょくばらぼ」や企業の統合報告書で公表されている場合があります。確認した値はメモまたは情報源として記録してください（未確認の値を推測で入力しないでください）。</Notice>
    </div>
  );
}
