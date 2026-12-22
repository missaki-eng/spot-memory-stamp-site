"use client";
import { Pencil } from "lucide-react";
import { Badge, Button, Card, CardHeader, Notice, SourceLink } from "@/components/ui";
import type { CompanyBundle } from "./data";

const BUSINESS_KEYS = ["company.business_summary", "analysis.features", "analysis.strengths", "analysis.risks", "analysis.outlook", "news.latest"];

export function BusinessTab({ b, onEdit }: { b: CompanyBundle; onEdit: () => void }) {
  const c = b.company;
  const latest = b.research.find((r) => r.status === "done");
  const items = latest?.items.filter((i) => BUSINESS_KEYS.includes(i.key)) ?? [];
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <Card>
          <CardHeader title="事業内容" sub="登録済みの情報" action={<Button size="sm" variant="ghost" onClick={onEdit} icon={<Pencil className="size-3.5" />}>編集</Button>} />
          <div className="space-y-4 p-4 text-[13.5px] leading-relaxed">
            <div><div className="mb-1 text-xs font-semibold text-muted">事業概要</div><p>{c.business_summary ?? <span className="text-slate-400">未登録</span>}</p></div>
            <div><div className="mb-1 text-xs font-semibold text-muted">事業内容（詳細）</div><p className="whitespace-pre-wrap">{c.description ?? <span className="text-slate-400">未登録</span>}</p></div>
            <div>
              <div className="mb-1 text-xs font-semibold text-muted">企業の特徴</div>
              <div className="flex flex-wrap gap-1.5">{c.features.length ? c.features.map((f) => <Badge key={f} tone="navy">{f}</Badge>) : <span className="text-slate-400">未登録</span>}</div>
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold text-muted">タグ</div>
              <div className="flex flex-wrap gap-1.5">{c.tags.length ? c.tags.map((f) => <Badge key={f}>{f}</Badge>) : <span className="text-slate-400">未登録</span>}</div>
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="AI調査による事業研究" sub={latest ? "最新のAI調査結果から抜粋（未確認・出典を確認してください）" : "AI調査は未実行です"} />
          <div className="p-4">
            {items.length === 0 && <Notice tone="gray">事業に関するAI調査結果はまだありません。上部の「AI調査」から実行できます。</Notice>}
            <ul className="space-y-3">
              {items.map((it, i) => (
                <li key={i}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold">{it.label}</span>
                    <Badge tone={it.nature === "fact" ? "navy" : "violet"}>{it.nature === "fact" ? "事実情報" : "AIによる分析"}</Badge>
                    {it.verification === "verified" ? <Badge tone="green">確認済み</Badge> : <Badge tone="amber">未確認</Badge>}
                  </div>
                  <p className="mt-1 text-[13px] whitespace-pre-wrap">{it.value}</p>
                  <div className="mt-0.5 flex flex-wrap gap-x-3">{it.source_urls.map((u) => <SourceLink key={u} url={u} />)}</div>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
      <Card className="h-fit">
        <CardHeader title="企業研究のポイント" />
        <ul className="list-disc space-y-1.5 p-4 pl-8 text-[13px] text-slate-700">
          <li>何で稼いでいるか（主力事業と顧客）</li>
          <li>競合と比べた強み・独自技術</li>
          <li>今後伸ばそうとしている事業</li>
          <li>入社後に関われる仕事</li>
          <li>気になった点はメモに残す</li>
        </ul>
      </Card>
    </div>
  );
}
