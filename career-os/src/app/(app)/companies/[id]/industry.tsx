"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus, Trash2, CheckCircle2 } from "lucide-react";
import type { RelationType } from "@/lib/types";
import { RELATION_TYPE } from "@/lib/constants";
import { INDUSTRY_MAP, industryName, industryPath } from "@/lib/industries-data";
import { getRepo } from "@/lib/repo";
import { Badge, Button, Card, CardHeader, Field, Input, Modal, Select, SourceLink, useToast } from "@/components/ui";
import type { CompanyBundle } from "./data";

export function IndustryTab({ b }: { b: CompanyBundle }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", type: "competitor" as RelationType, note: "", url: "" });
  const { toast, confirm } = useToast();
  const related = [...new Set(b.industryIds.flatMap((i) => INDUSTRY_MAP[i]?.related ?? []))].filter((x) => !b.industryIds.includes(x));

  const add = async () => {
    if (!f.name.trim()) { toast("企業名を入力してください", "error"); return; }
    try {
      const match = await getRepo().findCompany(f.name.trim());
      await getRepo().insert("company_relations", { company_id: b.company.id, related_name: f.name.trim(), relation_type: f.type, note: f.note || null, source_url: f.url || null, related_company_id: match?.id ?? null, verification: f.url ? "verified" : "unverified" });
      setOpen(false);
      setF({ name: "", type: "competitor", note: "", url: "" });
    } catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="競合・関連企業" sub="AI調査（未確認）または手入力で登録" action={<Button size="sm" variant="ghost" onClick={() => setOpen(true)} icon={<Plus className="size-3.5" />}>追加</Button>} />
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[520px] text-[13px]">
            <thead className="bg-slate-50 text-left text-xs text-muted"><tr><th className="px-4 py-2 font-medium">関係</th><th className="px-4 py-2 font-medium">企業</th><th className="px-4 py-2 font-medium">メモ・出典</th><th className="px-4 py-2 font-medium">状態</th><th /></tr></thead>
            <tbody className="divide-y divide-line">
              {b.relations.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-xs text-muted">関連企業は未登録です。AI調査を実行するか、手入力で追加してください。</td></tr>}
              {b.relations.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2"><Badge tone="gray">{RELATION_TYPE[r.relation_type]}</Badge></td>
                  <td className="px-4 py-2">{r.related_company_id ? <Link href={`/companies/${r.related_company_id}`} className="font-medium text-navy-700 hover:underline">{r.related_name}</Link> : r.related_name}</td>
                  <td className="px-4 py-2 text-xs text-muted">{r.note}{r.source_url && <div><SourceLink url={r.source_url} /></div>}</td>
                  <td className="px-4 py-2">
                    <button type="button" onClick={() => getRepo().update("company_relations", r.id, { verification: r.verification === "verified" ? "unverified" : "verified" })} title="クリックで確認状態を切替">
                      {r.verification === "verified" ? <Badge tone="green"><CheckCircle2 className="size-3" />確認済み</Badge> : <Badge tone="amber">未確認</Badge>}
                    </button>
                  </td>
                  <td className="px-2 py-2"><button type="button" aria-label="削除" className="text-slate-300 hover:text-red-600" onClick={async () => { if (await confirm("この関連企業を削除しますか？", { danger: true })) await getRepo().remove("company_relations", r.id); }}><Trash2 className="size-3.5" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line px-4 py-2 text-xs"><Link href={`/explore?mode=related&company=${b.company.id}`} className="text-navy-600 hover:underline">関連企業探索で同業他社も見る →</Link></div>
      </Card>
      <div className="space-y-5">
        <Card>
          <CardHeader title="所属業界" />
          <ul className="divide-y divide-line">
            {b.industryIds.length === 0 && <li className="px-4 py-4 text-xs text-muted">未設定（編集から設定できます）</li>}
            {b.industryIds.map((i) => (
              <li key={i} className="px-4 py-2.5 text-[13px]">
                <Link href={`/industries/${i}`} className="font-medium text-navy-700 hover:underline">{industryPath(i)}</Link>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted">{INDUSTRY_MAP[i]?.businessModel}</p>
              </li>
            ))}
          </ul>
        </Card>
        {related.length > 0 && (
          <Card>
            <CardHeader title="関連業界" />
            <div className="flex flex-wrap gap-1.5 p-4">
              {related.map((r) => <Link key={r} href={`/industries/${r}`}><Badge tone="navy">{industryName(r)}</Badge></Link>)}
            </div>
          </Card>
        )}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="関連企業を追加" footer={<><Button onClick={() => setOpen(false)}>キャンセル</Button><Button variant="primary" onClick={add}>追加</Button></>}>
        <div className="space-y-3">
          <Field label="企業名"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="関係">
            <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as RelationType })}>
              {Object.entries(RELATION_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="メモ"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <Field label="出典URL" hint="出典を入力すると「確認済み」として登録します"><Input type="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></Field>
        </div>
      </Modal>
    </div>
  );
}
