"use client";
import { useState } from "react";
import { Pencil, Trash2, Plus } from "lucide-react";
import { BUSINESS_TYPE, CAPITAL_TYPE, LISTING_STATUS, SIZE_CATEGORY, SOURCE_TYPE } from "@/lib/constants";
import { industryPath } from "@/lib/industries-data";
import { dateJa, num, safeUrl, yen } from "@/lib/format";
import { getRepo } from "@/lib/repo";
import { addNote } from "@/lib/services/companies";
import type { SourceType } from "@/lib/types";
import { Badge, Button, Card, CardHeader, Field, Input, Modal, Select, SourceLink, Textarea, useToast } from "@/components/ui";
import type { CompanyBundle } from "./data";

export function Dl({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 px-4 py-2 text-[13px] sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v ?? <span className="text-slate-400">未確認</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Ext({ url }: { url: string | null }) {
  const u = safeUrl(url);
  if (!u) return null;
  return <a href={u} target="_blank" rel="noopener noreferrer" className="text-navy-700 underline decoration-navy-200 underline-offset-2 hover:text-navy-900 break-all">{u}</a>;
}

const unk = (v: unknown) => (v == null || v === "" ? null : (v as React.ReactNode));

export function BasicTab({ b, onEdit }: { b: CompanyBundle; onEdit: () => void }) {
  const c = b.company;
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="基本情報" sub={`最終更新 ${dateJa(c.updated_at, true)}`} action={<Button size="sm" variant="ghost" onClick={onEdit} icon={<Pencil className="size-3.5" />}>編集</Button>} />
        <Dl rows={[
          ["企業名", c.name],
          ["フリガナ", unk(c.name_kana)],
          ["法人番号", unk(c.corporate_number)],
          ["公式サイト", c.website ? <Ext url={c.website} /> : null],
          ["採用ページ", c.recruit_url ? <Ext url={c.recruit_url} /> : null],
          ["所在地", unk(c.address)],
          ["設立", unk(c.founded)],
          ["代表者", unk(c.representative)],
          ["従業員数", c.employees != null ? num(c.employees, "名") : null],
          ["資本金", c.capital != null ? yen(c.capital) : null],
          ["上場状況", c.listing_status !== "unknown" ? `${LISTING_STATUS[c.listing_status]}${c.securities_code ? `（証券コード ${c.securities_code}）` : ""}` : null],
          ["業界", b.industryIds.length ? b.industryIds.map(industryPath).join(" / ") : unk(c.industry_label)],
          ["情報源での業種表記", unk(c.industry_label)],
          ["企業規模", c.size_category !== "unknown" ? SIZE_CATEGORY[c.size_category] : null],
          ["国内・外資", c.capital_type !== "unknown" ? CAPITAL_TYPE[c.capital_type] : null],
          ["BtoB・BtoC", c.business_type !== "unknown" ? BUSINESS_TYPE[c.business_type] : null],
          ["勤務地", c.work_locations.length ? c.work_locations.join("、") : null],
          ["事業内容", unk(c.business_summary)],
          ["EDINETコード", unk(c.edinet_code)],
        ]} />
      </Card>
      <div className="space-y-5">
        <Notes b={b} />
        <Sources b={b} />
      </div>
    </div>
  );
}

function Notes({ b }: { b: CompanyBundle }) {
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const { toast, confirm } = useToast();
  const add = async () => {
    try { await addNote(b.company.id, text); setText(""); } catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
  };
  return (
    <Card>
      <CardHeader title="メモ" sub={`${b.notes.length}件`} />
      <div className="space-y-2 p-4">
        <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="メモを入力" aria-label="新しいメモ" />
        <Button size="sm" variant="subtle" onClick={add} disabled={!text.trim()} icon={<Plus className="size-3.5" />}>メモを追加</Button>
        <ul className="space-y-2 pt-1">
          {b.notes.map((n) => (
            <li key={n.id} className="rounded-md bg-slate-50 p-2.5">
              <p className="text-[13px] whitespace-pre-wrap">{n.body}</p>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                {dateJa(n.created_at, true)}
                <button type="button" className="ml-auto hover:text-ink" onClick={() => setEditing({ id: n.id, body: n.body })}>編集</button>
                <button type="button" className="hover:text-red-700" onClick={async () => { if (await confirm("このメモを削除しますか？", { danger: true })) await getRepo().remove("notes", n.id); }}>削除</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="メモを編集"
        footer={<><Button onClick={() => setEditing(null)}>キャンセル</Button><Button variant="primary" onClick={async () => { if (editing?.body.trim()) { await getRepo().update("notes", editing.id, { body: editing.body.trim() }); setEditing(null); } }}>保存</Button></>}>
        <Textarea rows={6} value={editing?.body ?? ""} onChange={(e) => setEditing((x) => (x ? { ...x, body: e.target.value } : x))} aria-label="メモ本文" />
      </Modal>
    </Card>
  );
}

function Sources({ b }: { b: CompanyBundle }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ url: "", title: "", source_type: "official" as SourceType, published_at: "", note: "" });
  const { toast, confirm } = useToast();
  const save = async () => {
    if (!f.url.trim() && !f.title.trim()) { toast("URLまたはタイトルを入力してください", "error"); return; }
    await getRepo().insert("sources", { company_id: b.company.id, url: f.url.trim() || null, title: f.title.trim() || null, source_type: f.source_type, published_at: f.published_at ? new Date(f.published_at).toISOString() : null, note: f.note || null, retrieved_at: new Date().toISOString() });
    setOpen(false);
    setF({ url: "", title: "", source_type: "official", published_at: "", note: "" });
  };
  return (
    <Card>
      <CardHeader title="情報源" sub="この企業の情報の出典と取得日" action={<Button size="sm" variant="ghost" onClick={() => setOpen(true)} icon={<Plus className="size-3.5" />}>追加</Button>} />
      <ul className="divide-y divide-line">
        {b.sources.length === 0 && <li className="px-4 py-5 text-center text-xs text-muted">情報源はまだ登録されていません</li>}
        {b.sources.map((s) => (
          <li key={s.id} className="px-4 py-2.5">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={s.source_type.startsWith("official") || s.source_type === "government" ? "navy" : "gray"}>{SOURCE_TYPE[s.source_type]}</Badge>
                  {s.title && <span className="text-[13px]">{s.title}</span>}
                </div>
                {s.url && <div className="mt-0.5"><SourceLink url={s.url} label={s.url} /></div>}
                <div className="mt-0.5 text-[11px] text-muted">取得日 {dateJa(s.retrieved_at ?? s.created_at)}{s.published_at ? ` ・ 情報の更新日 ${dateJa(s.published_at)}` : ""}{s.note ? ` ・ ${s.note}` : ""}</div>
              </div>
              <button type="button" aria-label="情報源を削除" className="text-slate-300 hover:text-red-600" onClick={async () => { if (await confirm("この情報源を削除しますか？", { danger: true })) await getRepo().remove("sources", s.id); }}><Trash2 className="size-3.5" /></button>
            </div>
          </li>
        ))}
      </ul>
      <Modal open={open} onClose={() => setOpen(false)} title="情報源を追加" footer={<><Button onClick={() => setOpen(false)}>キャンセル</Button><Button variant="primary" onClick={save}>追加</Button></>}>
        <div className="space-y-3">
          <Field label="URL"><Input type="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://" /></Field>
          <Field label="タイトル"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="例: 2029年度 新卒採用募集要項" /></Field>
          <Field label="種別">
            <Select value={f.source_type} onChange={(e) => setF({ ...f, source_type: e.target.value as SourceType })}>
              {Object.entries(SOURCE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="情報の更新日（分かれば）"><Input type="date" value={f.published_at} onChange={(e) => setF({ ...f, published_at: e.target.value })} /></Field>
          <Field label="メモ"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
      </Modal>
    </Card>
  );
}
