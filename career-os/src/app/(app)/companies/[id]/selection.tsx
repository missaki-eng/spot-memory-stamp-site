"use client";
import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import type { SelectionEvent } from "@/lib/types";
import { SELECTION_EVENT_TYPE, SELECTION_RESULT } from "@/lib/constants";
import { dateJa } from "@/lib/format";
import { getRepo } from "@/lib/repo";
import { getOrCreateApplication } from "@/lib/services/applications";
import { Badge, Button, Card, CardHeader, EmptyState, useToast } from "@/components/ui";
import { ApplicationForm, Documents, SelectionEventModal } from "@/components/selection";
import type { CompanyBundle } from "./data";

export function SelectionTab({ b }: { b: CompanyBundle }) {
  const [modal, setModal] = useState<{ ev: SelectionEvent | null } | null>(null);
  const { toast, confirm } = useToast();
  const app = b.application;

  if (!app) {
    return (
      <Card>
        <EmptyState title="この企業はまだ選考管理に登録されていません"
          action={<>
            <Button variant="primary" onClick={async () => { await getOrCreateApplication(b.company.id, "interested"); toast("選考管理に追加しました"); }}>選考管理に追加（興味あり）</Button>
            <Button onClick={async () => { await getOrCreateApplication(b.company.id, "entered"); toast("エントリー済みとして追加しました"); }}>エントリー済みとして追加</Button>
          </>}>
          追加すると、ステータス・面接記録・関連ファイルを管理できます。
        </EmptyState>
      </Card>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader title="応募・選考情報" />
        <div className="p-4"><ApplicationForm app={app} statuses={b.statuses} /></div>
      </Card>
      <div className="space-y-5 lg:col-span-2">
        <Card>
          <CardHeader title="選考記録（面接・ES・テストなど）" action={<Button size="sm" variant="subtle" onClick={() => setModal({ ev: null })} icon={<Plus className="size-3.5" />}>追加</Button>} />
          <ul className="divide-y divide-line">
            {b.events.length === 0 && <li className="px-4 py-6 text-center text-xs text-muted">記録はまだありません。面接日・質問・回答・振り返りを残せます。</li>}
            {b.events.map((e) => (
              <li key={e.id} className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Badge tone="navy">{SELECTION_EVENT_TYPE[e.type]}</Badge>
                  <span className="text-[13px] font-medium">{e.stage}</span>
                  <Badge tone={SELECTION_RESULT[e.result].tone}>{SELECTION_RESULT[e.result].label}</Badge>
                  <span className="ml-auto flex gap-1">
                    <button type="button" aria-label="編集" className="p-1 text-slate-400 hover:text-ink" onClick={() => setModal({ ev: e })}><Pencil className="size-3.5" /></button>
                    <button type="button" aria-label="削除" className="p-1 text-slate-300 hover:text-red-600" onClick={async () => { if (await confirm("この選考記録を削除しますか？", { danger: true })) { const cal = await getRepo().list("calendar_events", { eq: { selection_event_id: e.id } }); for (const c of cal) await getRepo().remove("calendar_events", c.id); await getRepo().remove("selection_events", e.id); } }}><Trash2 className="size-3.5" /></button>
                  </span>
                </div>
                <div className="mt-1 text-xs text-muted">{e.scheduled_at ? dateJa(e.scheduled_at, true) : "日時未定"}{e.location ? ` ・ ${e.location}` : ""}{e.interviewer ? ` ・ ${e.interviewer}` : ""}</div>
                {e.questions && <p className="mt-1.5 text-xs"><span className="font-medium">質問:</span> <span className="whitespace-pre-wrap">{e.questions}</span></p>}
                {e.answers && <p className="mt-1 text-xs"><span className="font-medium">回答:</span> <span className="whitespace-pre-wrap">{e.answers}</span></p>}
                {e.reflection && <p className="mt-1 text-xs text-slate-600"><span className="font-medium">振り返り:</span> {e.reflection}</p>}
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="関連ファイル" sub="ES・履歴書・資料など" />
          <div className="p-4"><Documents docs={b.documents} companyId={b.company.id} applicationId={app.id} /></div>
        </Card>
      </div>
      {modal && <SelectionEventModal open onClose={() => setModal(null)} app={app} companyName={b.company.name} event={modal.ev} />}
    </div>
  );
}
