"use client";
import { useEffect, useState } from "react";
import { Upload, FileText, Trash2, Download } from "lucide-react";
import type { Application, DocumentFile, SelectionEvent, SelectionEventType, SelectionResult, SelectionStatus } from "@/lib/types";
import { SELECTION_EVENT_TYPE, SELECTION_RESULT, STATUS_CATEGORY } from "@/lib/constants";
import { dateJa, fromLocalInput, toLocalInput } from "@/lib/format";
import { getRepo } from "@/lib/repo";
import { saveSelectionEvent, setApplicationStatus } from "@/lib/services/applications";
import { Button, Field, Input, Modal, Select, Textarea, useToast } from "./ui";

export function StatusSelect({ statuses, value, onChange, className }: { statuses: SelectionStatus[]; value: string; onChange: (v: string) => void; className?: string }) {
  const groups = (["pre", "active", "offer", "closed"] as const).map((c) => ({ c, items: statuses.filter((s) => s.category === c) }));
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className={className} aria-label="選考ステータス">
      {!statuses.some((s) => s.key === value) && <option value={value}>{value}</option>}
      {groups.map((g) => g.items.length > 0 && (
        <optgroup key={g.c} label={STATUS_CATEGORY[g.c]}>{g.items.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</optgroup>
      ))}
    </Select>
  );
}

export function ApplicationForm({ app, statuses }: { app: Application; statuses: SelectionStatus[] }) {
  const { toast } = useToast();
  const init = () => ({
    entry_date: app.entry_date ?? "", apply_url: app.apply_url ?? "", es_submitted_date: app.es_submitted_date ?? "", result: app.result ?? "",
    next_action: app.next_action ?? "", next_action_date: app.next_action_date ?? "", contact_name: app.contact_name ?? "",
    contact_info: app.contact_info ?? "", reflection: app.reflection ?? "", priority: app.priority?.toString() ?? "",
  });
  const [f, setF] = useState(init);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setF(init()), [app.id, app.updated_at]);
  const set = (k: keyof ReturnType<typeof init>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await getRepo().update("applications", app.id, {
      entry_date: f.entry_date || null, apply_url: f.apply_url || null, es_submitted_date: f.es_submitted_date || null, result: f.result || null,
      next_action: f.next_action || null, next_action_date: f.next_action_date || null, contact_name: f.contact_name || null,
      contact_info: f.contact_info || null, reflection: f.reflection || null, priority: f.priority ? Number(f.priority) : null,
    });
    toast("選考情報を保存しました");
  };
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <Field label="選考ステータス"><StatusSelect statuses={statuses} value={app.status} onChange={(v) => setApplicationStatus(app, v)} /></Field>
      <Field label="志望度">
        <Select value={f.priority} onChange={set("priority")}><option value="">未設定</option><option value="1">高</option><option value="2">中</option><option value="3">低</option></Select>
      </Field>
      <Field label="エントリー日"><Input type="date" value={f.entry_date} onChange={set("entry_date")} /></Field>
      <Field label="ES提出日"><Input type="date" value={f.es_submitted_date} onChange={set("es_submitted_date")} /></Field>
      <Field label="応募URL" className="sm:col-span-2"><Input type="url" value={f.apply_url} onChange={set("apply_url")} /></Field>
      <Field label="次回予定"><Input value={f.next_action} onChange={set("next_action")} placeholder="例: 二次面接の日程調整" /></Field>
      <Field label="次回予定日"><Input type="date" value={f.next_action_date} onChange={set("next_action_date")} /></Field>
      <Field label="担当者名"><Input value={f.contact_name} onChange={set("contact_name")} /></Field>
      <Field label="担当者連絡先"><Input value={f.contact_info} onChange={set("contact_info")} /></Field>
      <Field label="選考結果" className="sm:col-span-2"><Input value={f.result} onChange={set("result")} placeholder="例: 内定（12/20 連絡）" /></Field>
      <Field label="振り返り" className="sm:col-span-2"><Textarea rows={3} value={f.reflection} onChange={set("reflection")} /></Field>
      <div className="sm:col-span-2"><Button type="submit" variant="primary">保存</Button></div>
    </form>
  );
}

export function SelectionEventModal({ open, onClose, app, companyName, event }: { open: boolean; onClose: () => void; app: Application; companyName: string; event?: SelectionEvent | null }) {
  const { toast } = useToast();
  const init = () => ({
    type: (event?.type ?? "interview") as SelectionEventType, stage: event?.stage ?? "", scheduled_at: toLocalInput(event?.scheduled_at),
    location: event?.location ?? "", result: (event?.result ?? "pending") as SelectionResult, interviewer: event?.interviewer ?? "",
    questions: event?.questions ?? "", answers: event?.answers ?? "", reflection: event?.reflection ?? "",
  });
  const [f, setF] = useState(init);
  const [saving, setSaving] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) setF(init()); }, [open, event?.id]);
  const set = (k: keyof ReturnType<typeof init>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setSaving(true);
    try {
      await saveSelectionEvent({
        ...(event ? { id: event.id } : {}), application_id: app.id, company_id: app.company_id, type: f.type,
        stage: f.stage || SELECTION_EVENT_TYPE[f.type], scheduled_at: fromLocalInput(f.scheduled_at), location: f.location || null,
        result: f.result, interviewer: f.interviewer || null, questions: f.questions || null, answers: f.answers || null, reflection: f.reflection || null,
      }, companyName);
      toast(f.scheduled_at ? "保存しました（カレンダーにも登録）" : "保存しました");
      onClose();
    } catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
    finally { setSaving(false); }
  };
  return (
    <Modal open={open} onClose={onClose} wide title={event ? "選考記録を編集" : "選考記録を追加"}
      footer={<><Button onClick={onClose}>キャンセル</Button><Button variant="primary" onClick={save} loading={saving}>保存</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="種類">
          <Select value={f.type} onChange={set("type")}>{Object.entries(SELECTION_EVENT_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="段階名"><Input value={f.stage} onChange={set("stage")} placeholder="例: 一次面接" /></Field>
        <Field label="日時" hint="入力するとカレンダーに自動登録されます"><Input type="datetime-local" value={f.scheduled_at} onChange={set("scheduled_at")} /></Field>
        <Field label="場所・URL"><Input value={f.location} onChange={set("location")} /></Field>
        <Field label="結果">
          <Select value={f.result} onChange={set("result")}>{Object.entries(SELECTION_RESULT).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        </Field>
        <Field label="面接官・担当者"><Input value={f.interviewer} onChange={set("interviewer")} /></Field>
        <Field label="聞かれた質問" className="sm:col-span-2"><Textarea rows={3} value={f.questions} onChange={set("questions")} /></Field>
        <Field label="自分の回答" className="sm:col-span-2"><Textarea rows={3} value={f.answers} onChange={set("answers")} /></Field>
        <Field label="振り返り" className="sm:col-span-2"><Textarea rows={2} value={f.reflection} onChange={set("reflection")} /></Field>
      </div>
    </Modal>
  );
}

export function Documents({ docs, companyId, applicationId }: { docs: DocumentFile[]; companyId: string; applicationId: string | null }) {
  const { toast, confirm } = useToast();
  const [uploading, setUploading] = useState(false);
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    const repo = getRepo();
    try {
      for (const file of Array.from(files)) {
        const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
        const path = await repo.uploadFile(`${companyId}/${Date.now()}_${safe}`, file);
        await repo.insert("documents", { company_id: companyId, application_id: applicationId, name: file.name, storage_path: path, mime: file.type || null, size: file.size, kind: /es|エントリー/i.test(file.name) ? "es" : "other" });
      }
      toast("ファイルを保存しました");
    } catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
    finally { setUploading(false); }
  };
  const openDoc = async (d: DocumentFile) => {
    const url = await getRepo().getFileUrl(d.storage_path);
    if (!url) { toast("ファイルを取得できませんでした", "error"); return; }
    window.open(url, "_blank", "noopener");
  };
  return (
    <div>
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-line px-3 py-4 text-sm text-muted hover:border-navy-300">
        <Upload className="size-4" />{uploading ? "アップロード中…" : "ES・資料などのファイルを追加"}
        <input type="file" multiple className="sr-only" onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} disabled={uploading} />
      </label>
      <ul className="mt-2 divide-y divide-line">
        {docs.map((d) => (
          <li key={d.id} className="flex items-center gap-2 py-2 text-[13px]">
            <FileText className="size-4 text-muted" />
            <button type="button" className="min-w-0 flex-1 truncate text-left text-navy-700 hover:underline" onClick={() => openDoc(d)}>{d.name}</button>
            <span className="text-[11px] text-muted">{d.size ? `${Math.ceil(d.size / 1024)}KB` : ""} {dateJa(d.created_at)}</span>
            <button type="button" aria-label="開く" onClick={() => openDoc(d)} className="text-slate-400 hover:text-ink"><Download className="size-3.5" /></button>
            <button type="button" aria-label="削除" className="text-slate-300 hover:text-red-600" onClick={async () => {
              if (!(await confirm(`「${d.name}」を削除しますか？`, { danger: true }))) return;
              await getRepo().deleteFile(d.storage_path).catch(() => undefined);
              await getRepo().remove("documents", d.id);
            }}><Trash2 className="size-3.5" /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}
