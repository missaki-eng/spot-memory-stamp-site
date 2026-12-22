"use client";
import { useState } from "react";
import { Sparkles, CheckCircle2, ArrowDownToLine, AlertTriangle, History } from "lucide-react";
import type { CompanyResearch, ResearchKind } from "@/lib/types";
import { SOURCE_TYPE } from "@/lib/constants";
import { dateJa } from "@/lib/format";
import { applyEmptyFields, applyResearchItem, isApplicable, runResearch, setItemVerification } from "@/lib/services/research";
import { Badge, Button, Card, CardHeader, EmptyState, Notice, Select, SourceLink, useToast } from "@/components/ui";
import { useSession } from "@/components/providers";
import type { CompanyBundle } from "./data";

const KINDS: { id: ResearchKind; label: string; desc: string }[] = [
  { id: "full", label: "総合調査", desc: "企業特定・公式サイト・事業・業界・競合・財務・採用・特徴をまとめて調査" },
  { id: "recruitment", label: "採用情報", desc: "29卒の募集状況・職種・初任給・締切・選考フロー" },
  { id: "financial", label: "財務情報", desc: "売上高・営業利益・平均年収など（年度と出典つき）" },
  { id: "news", label: "最新ニュース", desc: "直近のニュース・説明会・募集変更" },
];
const KIND_LABEL: Record<string, string> = { full: "総合調査", recruitment: "採用情報", financial: "財務情報", news: "ニュース", periodic: "定期調査", discovery: "AI探索" };

export function AiTab({ b }: { b: CompanyBundle }) {
  const { status } = useSession();
  const { toast } = useToast();
  const [running, setRunning] = useState<ResearchKind | null>(null);
  const done = b.research.filter((r) => r.status !== "running" || Date.now() - new Date(r.created_at).getTime() < 10 * 60000);
  const [selId, setSelId] = useState<string | null>(null);
  const sel: CompanyResearch | undefined = done.find((r) => r.id === selId) ?? done[0];

  const run = async (k: ResearchKind) => {
    setRunning(k);
    try { await runResearch(b.company, k); toast("AI調査が完了しました"); setSelId(null); }
    catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
    finally { setRunning(null); }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="AI企業リサーチ" sub="Web検索で公式情報を優先して調査し、結果を構造化して保存します。結果はすべて「未確認」から始まります。" />
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {KINDS.map((k) => (
            <div key={k.id} className="flex flex-col rounded-md border border-line p-3">
              <div className="text-sm font-semibold">{k.label}</div>
              <p className="mt-1 flex-1 text-xs text-muted">{k.desc}</p>
              <Button size="sm" variant={k.id === "full" ? "primary" : "secondary"} className="mt-2" onClick={() => run(k.id)} loading={running === k.id} disabled={!status?.openai || Boolean(running)} icon={<Sparkles className="size-3.5" />}>実行</Button>
            </div>
          ))}
        </div>
        {!status?.openai && <div className="px-4 pb-4"><Notice tone="amber">OPENAI_API_KEY が未設定のため AI 調査は実行できません。設定方法は「設定・データ管理」画面と README を参照してください。手入力での企業研究はすべて利用できます。</Notice></div>}
      </Card>

      {done.length === 0 ? (
        <Card><EmptyState icon={<Sparkles className="size-5" />} title="AI調査の履歴はまだありません" /></Card>
      ) : sel && (
        <Card>
          <CardHeader
            title={<span className="flex items-center gap-2">{KIND_LABEL[sel.kind]}の結果 {sel.status === "failed" && <Badge tone="red">失敗</Badge>}{sel.status === "running" && <Badge tone="blue">実行中</Badge>}</span>}
            sub={`実行日時 ${dateJa(sel.created_at, true)}${sel.model ? ` ・ モデル ${sel.model}` : ""}`}
            action={<>
              {done.length > 1 && (
                <Select value={sel.id} onChange={(e) => setSelId(e.target.value)} className="h-8 w-auto text-xs" aria-label="調査履歴">
                  {done.map((r) => <option key={r.id} value={r.id}>{dateJa(r.created_at, true)} {KIND_LABEL[r.kind]}{r.status === "failed" ? "（失敗）" : ""}</option>)}
                </Select>
              )}
              {sel.status === "done" && <Button size="sm" variant="subtle" icon={<ArrowDownToLine className="size-3.5" />}
                onClick={async () => { const n = await applyEmptyFields(b.company.id, sel); toast(n ? `${n}件を未設定の項目に反映しました` : "反映できる未設定の項目はありませんでした"); }}>未設定項目に一括反映</Button>}
            </>} />
          <div className="p-4">
            {sel.status === "failed" && <Notice tone="amber"><AlertTriangle className="mr-1 inline size-4" />調査に失敗しました: {sel.error}</Notice>}
            {sel.summary && <p className="mb-4 rounded-md bg-slate-50 p-3 text-[13px] whitespace-pre-wrap">{sel.summary}</p>}
            {sel.status === "done" && sel.items.length === 0 && <Notice tone="gray">構造化できる情報は見つかりませんでした。</Notice>}
            <ul className="divide-y divide-line rounded-md border border-line">
              {sel.items.map((it, i) => (
                <li key={i} className="p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-semibold">{it.label}</span>
                    <Badge tone={it.nature === "fact" ? "navy" : "violet"}>{it.nature === "fact" ? "事実情報" : "AIによる分析"}</Badge>
                    <Badge tone={it.source_type.startsWith("official") || it.source_type === "government" ? "green" : "gray"}>{SOURCE_TYPE[it.source_type]}</Badge>
                    {it.fiscal_year && <Badge tone="gray">{it.fiscal_year}</Badge>}
                    {it.verification === "verified" ? <Badge tone="green"><CheckCircle2 className="size-3" />確認済み</Badge> : <Badge tone="amber">未確認</Badge>}
                    {it.applied && <Badge tone="blue">反映済み</Badge>}
                  </div>
                  <p className="mt-1 text-[13px] whitespace-pre-wrap">{it.value}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {it.source_urls.length ? it.source_urls.map((u) => <SourceLink key={u} url={u} />) : <span className="text-[11px] text-red-700">情報源URLを取得できませんでした</span>}
                    <span className="text-[11px] text-muted">取得日 {dateJa(sel.completed_at ?? sel.created_at)}</span>
                    {it.source_updated_at && <span className="text-[11px] text-muted">情報の更新日 {it.source_updated_at}</span>}
                    <span className="ml-auto flex gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setItemVerification(sel, i, it.verification !== "verified")}>{it.verification === "verified" ? "未確認に戻す" : "出典で確認した"}</Button>
                      {isApplicable(it) && !it.applied && (
                        <Button size="sm" variant="subtle" onClick={async () => { const ok = await applyResearchItem(b.company, sel, i); toast(ok ? "企業情報に反映しました" : "この値は反映できませんでした（形式・年度不足）", ok ? "ok" : "error"); }}>反映</Button>
                      )}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            {sel.sources.length > 0 && (
              <div className="mt-4">
                <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted"><History className="size-3.5" />参照した情報源（{sel.sources.length}件）</div>
                <ul className="space-y-0.5">{sel.sources.map((s) => <li key={s.url} className="text-xs"><SourceLink url={s.url} label={s.title ? `${s.title} (${s.url})` : s.url} /></li>)}</ul>
              </div>
            )}
          </div>
        </Card>
      )}
      <Notice tone="gray">AIの調査結果は推測を含む可能性があります。「事実情報」も出典で確認するまでは未確認として扱い、「AIによる分析」は判断材料の一つとしてご利用ください。</Notice>
    </div>
  );
}
