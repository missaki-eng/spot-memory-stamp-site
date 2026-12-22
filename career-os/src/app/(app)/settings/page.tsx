"use client";
import { useMemo, useRef, useState } from "react";
import { CheckCircle2, XCircle, Upload, Download, Database, FlaskConical, Trash2, FileSpreadsheet } from "lucide-react";
import { useSession } from "@/components/providers";
import { Badge, Button, Card, CardHeader, Checkbox, ErrorBox, Field, Notice, PageHeader, Select, useToast } from "@/components/ui";
import { useQuery } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { readTextAuto } from "@/lib/csv";
import { balanceByIndustry, GENERIC_TEMPLATE, industryCounts, parseEdinetCodeList, parseGenericCsv, runImport, type ImportPreview, type ImportResult } from "@/lib/services/importers";
import { exportAll, importBackup, downloadJson, downloadBlob, type BackupFile } from "@/lib/services/backup";
import { seedSampleData, clearSampleData } from "@/lib/services/sample";
import { industryName } from "@/lib/industries-data";
import { DEFAULT_GRAD_YEAR } from "@/lib/constants";
import { dateJa } from "@/lib/format";
import type { UserSettings } from "@/lib/types";

export default function SettingsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="設定" description="データの取込・バックアップ、AI調査の設定、外部サービスの接続状況" />
      <ModeCard />
      <ResearchSettings />
      <ImportCard />
      <BackupCard />
      <SampleCard />
      <EnvCard />
    </div>
  );
}

function ModeCard() {
  const { mode, email } = useSession();
  return (
    <Card>
      <CardHeader title="保存モード" />
      <div className="space-y-2 p-4 text-[13px]">
        {mode === "cloud" ? (
          <p><Badge tone="green">クラウド同期</Badge> <span className="ml-1">Supabase に保存しています（ログイン中: {email ?? "—"}）。どの端末からでも同じデータを利用できます。</span></p>
        ) : (
          <>
            <p><Badge tone="amber">ローカル保存</Badge> <span className="ml-1">このブラウザ内（IndexedDB）にのみ保存しています。ログイン不要ですが、他の端末とは同期されません。</span></p>
            <Notice tone="amber">ブラウザのデータ削除で消える可能性があります。定期的に下の「バックアップ」から書き出してください。クラウド同期するには Supabase の環境変数を設定します（README 参照）。ローカルのデータはバックアップファイル経由でクラウドへ移せます。</Notice>
          </>
        )}
      </div>
    </Card>
  );
}

function ResearchSettings() {
  const { data, reload } = useQuery("user_settings", (r) => r.list("user_settings"));
  const { toast } = useToast();
  const s = data?.[0];
  const save = async (patch: Partial<UserSettings>) => {
    const repo = getRepo();
    if (s) await repo.update("user_settings", s.id, patch);
    else await repo.insert("user_settings", { graduation_year: DEFAULT_GRAD_YEAR, auto_research: false, periodic_research: "off", ...patch });
    reload();
    toast("設定を保存しました");
  };
  const { mode, status } = useSession();
  return (
    <Card>
      <CardHeader title="AI調査の設定" sub="AIの調査結果は「未検証」として保存され、承認するまで企業情報には反映されません。" />
      <div className="grid gap-4 p-4 sm:grid-cols-3">
        <Field label="卒業年度">
          <Select value={s?.graduation_year ?? DEFAULT_GRAD_YEAR} onChange={(e) => save({ graduation_year: Number(e.target.value) })}>
            {[2027, 2028, 2029, 2030, 2031].map((y) => <option key={y} value={y}>{String(y).slice(2)}卒（{y}年卒業）</option>)}
          </Select>
        </Field>
        <Field label="企業登録時の自動調査" hint="登録フォームの初期値になります">
          <Checkbox label="登録時にAI調査を実行する" checked={Boolean(s?.auto_research)} onChange={(v) => save({ auto_research: v })} />
        </Field>
        <Field label="定期チェック（採用状況・ニュース）" hint={mode === "cloud" ? (status?.cron ? "Cron が設定済みです" : "CRON_SECRET と Cron の設定が必要です") : "クラウドモードでのみ動作します"}>
          <Select value={s?.periodic_research ?? "off"} onChange={(e) => save({ periodic_research: e.target.value as UserSettings["periodic_research"] })}>
            <option value="off">しない</option><option value="weekly">週1回</option><option value="daily">毎日</option>
          </Select>
        </Field>
      </div>
      {!status?.openai && <div className="px-4 pb-4"><Notice tone="gray">OPENAI_API_KEY が未設定のため、AI調査は現在使えません（設定しなくても他の機能は動作します）。</Notice></div>}
    </Card>
  );
}

function ImportCard() {
  const [kind, setKind] = useState<"edinet" | "generic">("edinet");
  const [listedOnly, setListedOnly] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [balance, setBalance] = useState(true);
  const [perGroup, setPerGroup] = useState(100);
  const balanced = useMemo(() => {
    if (!preview) return null;
    return balance ? balanceByIndustry(preview, perGroup) : { preview, groups: industryCounts(preview) };
  }, [preview, balance, perGroup]);
  const target = balanced?.preview ?? null;
  const [fileName, setFileName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);

  const parse = (t: string, k = kind, lo = listedOnly) => {
    setErr(null); setResult(null);
    try { setPreview(k === "edinet" ? parseEdinetCodeList(t, { listedOnly: lo }) : parseGenericCsv(t)); }
    catch (e) { setPreview(null); setErr(e instanceof Error ? e.message : String(e)); }
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setFileName(f.name);
    const t = await readTextAuto(f);
    setText(t); parse(t);
  };
  const run = async () => {
    if (!target) return;
    setProgress([0, target.rows.length]);
    try { setResult(await runImport(target, (d, t) => setProgress([d, t]))); setPreview(null); setText(null); if (input.current) input.current.value = ""; }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setProgress(null); }
  };

  return (
    <Card id="import">
      <CardHeader title={<span className="flex items-center gap-1.5"><Database className="size-4" />企業データの一括取込</span>} sub="ご自身で入手した公開データファイルを取り込みます（スクレイピングは行いません）" />
      <div className="space-y-4 p-4 text-[13px]">
        <div className="flex flex-wrap gap-2">
          {(["edinet", "generic"] as const).map((k) => (
            <button key={k} type="button" onClick={() => { setKind(k); if (text) parse(text, k); }} className={`rounded-md border px-3 py-1.5 ${kind === k ? "border-navy-800 bg-navy-800 text-white" : "border-line hover:bg-navy-50"}`}>
              {k === "edinet" ? "EDINETコードリスト（金融庁）" : "汎用CSV"}
            </button>
          ))}
        </div>
        {kind === "edinet" ? (
          <div className="space-y-2 text-muted">
            <p>EDINET（金融庁）の「EDINETコードリスト」には有価証券報告書等の提出会社（上場企業・一部の非上場企業）約1万社が含まれます。知名度に関係なく網羅的に企業を探索する出発点になります。</p>
            <ol className="list-decimal space-y-0.5 pl-5">
              <li>EDINET（disclosure2.edinet-fsa.go.jp）の「ダウンロード」→「EDINETコードリスト」から ZIP を取得</li>
              <li>ZIP を展開した <code className="rounded bg-slate-100 px-1">EdinetcodeDlInfo.csv</code> をここで選択（Shift_JIS のまま可）</li>
            </ol>
            <Checkbox label="上場企業のみ取り込む" checked={listedOnly} onChange={(v) => { setListedOnly(v); if (text) parse(text, kind, v); }} />
          </div>
        ) : (
          <div className="space-y-2 text-muted">
            <p>1行目に列名がある CSV を取り込みます。必須列は「企業名」のみ。業種列は業界名（例: ソフトウェア）で指定します。</p>
            <Button size="sm" icon={<FileSpreadsheet className="size-3.5" />} onClick={() => downloadBlob("career-os-template.csv", new Blob(["\ufeff" + GENERIC_TEMPLATE], { type: "text/csv" }))}>テンプレートをダウンロード</Button>
          </div>
        )}
        <div>
          <input ref={input} type="file" accept=".csv,text/csv" className="block text-[13px] file:mr-3 file:rounded-md file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-[13px] hover:file:bg-navy-50" aria-label="CSVファイル" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        <ErrorBox error={err} />
        {preview && target && balanced && (
          <div className="space-y-3 rounded-md border border-line p-3">
            <p><span className="font-semibold">{fileName}</span>: ファイル内 {preview.rows.length.toLocaleString()} 件
              {preview.skippedInvalid > 0 && <span className="text-muted">（対象外・不正 {preview.skippedInvalid.toLocaleString()} 件を除外済み）</span>}
              → 取込対象 <span className="tabular font-semibold">{target.rows.length.toLocaleString()}</span> 件</p>

            <div className="rounded-md bg-slate-50 p-3">
              <Checkbox label="業界ごとの件数をそろえる（特定の業界に偏らないようにする）" checked={balance} onChange={setBalance} />
              {balance && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>各業界から最大</span>
                  <div className="w-28">
                    <Select className="h-8" value={perGroup} onChange={(e) => setPerGroup(Number(e.target.value))} aria-label="業界ごとの上限件数">
                      {[20, 50, 100, 200, 500].map((n) => <option key={n} value={n}>{n}社</option>)}
                    </Select>
                  </div>
                  <span className="basis-full">企業名のハッシュ順（規模・知名度・五十音に関係しない順）で選びます。件数の少ない業界はすべて取り込みます。上限を増やして同じファイルを再度取り込むと、続きが追加されます。</span>
                </div>
              )}
            </div>

            <div>
              <div className="mb-1 text-xs font-semibold text-muted">業界別の件数（{balanced.groups.length}業界）</div>
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white text-muted"><tr><th className="py-1 text-left font-medium">業界</th><th className="py-1 text-right font-medium">ファイル内</th><th className="py-1 text-right font-medium">取込</th><th className="w-1/3 py-1 pl-3 text-left font-medium" aria-hidden></th></tr></thead>
                  <tbody className="tabular divide-y divide-line">
                    {balanced.groups.map((g) => {
                      const max = Math.max(...balanced.groups.map((x) => x.selected), 1);
                      return (
                        <tr key={g.group}>
                          <td className="py-1">{g.group}</td>
                          <td className="py-1 text-right text-muted">{g.total.toLocaleString()}</td>
                          <td className="py-1 text-right font-medium">{g.selected.toLocaleString()}</td>
                          <td className="py-1 pl-3"><div className="h-2 rounded-r bg-navy-600" style={{ width: `${(g.selected / max) * 100}%` }} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <details>
              <summary className="cursor-pointer text-xs text-muted">取込対象の先頭20件を見る</summary>
              <table className="mt-1 w-full text-xs">
                <thead className="text-muted"><tr><th className="py-1 text-left font-medium">企業名</th><th className="py-1 text-left font-medium">業界</th><th className="py-1 text-left font-medium">所在地</th><th className="py-1 text-left font-medium">法人番号</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {target.rows.slice(0, 20).map((r, i) => (
                    <tr key={i}><td className="py-1">{r.name}</td><td className="py-1">{target.industryByIndex[i] ? industryName(target.industryByIndex[i]!) : <span className="text-muted">{r.industry_label ?? "未分類"}</span>}</td><td className="py-1">{r.prefecture ?? "—"}</td><td className="tabular py-1">{r.corporate_number ?? "—"}</td></tr>
                  ))}
                </tbody>
              </table>
            </details>
            <p className="text-xs text-muted">既に登録済みの企業（法人番号または企業名が一致）は重複としてスキップします。採用状況は「採用情報未確認」として扱われます。EDINET コードリストは有価証券報告書などの提出会社の一覧のため、病院・学校・官公庁や小規模企業はほとんど含まれません。</p>
            <div className="flex items-center gap-3">
              <Button variant="primary" icon={<Upload className="size-4" />} loading={Boolean(progress)} onClick={run} disabled={!target.rows.length}>{target.rows.length.toLocaleString()}件を取り込む</Button>
              {progress && <span className="tabular text-xs text-muted">{progress[0].toLocaleString()} / {progress[1].toLocaleString()}</span>}
            </div>
          </div>
        )}
        {result && (
          <Notice tone="navy">
            取込完了: 追加 {result.inserted.toLocaleString()} 件 / 重複スキップ {result.duplicates.toLocaleString()} 件 / 失敗 {result.failed} 件
            {result.errors.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs">{result.errors.slice(0, 5).map((e) => <li key={e}>{e}</li>)}</ul>}
          </Notice>
        )}
      </div>
    </Card>
  );
}

function BackupCard() {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const exp = async () => {
    setBusy("export"); setErr(null);
    try {
      const data = await exportAll();
      downloadJson(`career-os-backup-${new Date().toISOString().slice(0, 10)}.json`, data);
      toast("バックアップを書き出しました（添付ファイル本体は含まれません）");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };
  const imp = async (f: File | undefined) => {
    if (!f) return;
    setBusy("import"); setErr(null); setSummary(null);
    try {
      const file = JSON.parse(await f.text()) as BackupFile;
      const r = await importBackup(file, (t) => setBusy(`import:${t}`));
      const ins = Object.values(r).reduce((a, b) => a + b.inserted, 0);
      const sk = Object.values(r).reduce((a, b) => a + b.skipped, 0);
      const fl = Object.values(r).reduce((a, b) => a + b.failed, 0);
      setSummary(`復元完了: 追加 ${ins} 件 / 既存のためスキップ ${sk} 件 / 失敗 ${fl} 件`);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };
  return (
    <Card>
      <CardHeader title="バックアップ" sub="全データを JSON で書き出し・復元します。復元は追加のみで、既存データは上書き・削除しません。" />
      <div className="space-y-3 p-4 text-[13px]">
        <div className="flex flex-wrap items-center gap-2">
          <Button icon={<Download className="size-4" />} onClick={exp} loading={busy === "export"}>書き出す</Button>
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-line bg-white px-3.5 text-sm font-medium hover:bg-navy-50">
            <Upload className="size-4" />復元する
            <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void imp(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {busy?.startsWith("import") && <span className="text-xs text-muted">復元中… {busy.split(":")[1] ?? ""}</span>}
        </div>
        <ErrorBox error={err} />
        {summary && <Notice tone="navy">{summary}</Notice>}
      </div>
    </Card>
  );
}

function SampleCard() {
  const { toast, confirm } = useToast();
  const { data, reload } = useQuery("sample-count", async (r) => (await r.list("companies")).filter((c) => c.is_sample).length);
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-1.5"><FlaskConical className="size-4" />サンプルデータ</span>} sub="操作を試すための架空データです。企業名に【サンプル】が付き、実データとは区別されます。" />
      <div className="flex flex-wrap items-center gap-2 p-4 text-[13px]">
        <span className="text-muted">現在のサンプル企業: {data ?? "—"} 社</span>
        <Button size="sm" loading={busy} disabled={Boolean(data)} onClick={async () => { setBusy(true); try { await seedSampleData(); toast("サンプルデータを追加しました"); reload(); } finally { setBusy(false); } }}>追加する</Button>
        <Button size="sm" variant="danger" icon={<Trash2 className="size-3.5" />} disabled={!data || busy} onClick={async () => {
          if (!(await confirm("サンプルデータ（【サンプル】企業と関連する応募・予定・タスク）を削除します。実データは削除されません。", { danger: true, ok: "削除する" }))) return;
          setBusy(true);
          try { const n = await clearSampleData(); toast(`サンプル企業 ${n} 社を削除しました`); reload(); } finally { setBusy(false); }
        }}>削除する</Button>
      </div>
    </Card>
  );
}

const ENV_ROWS: { key: keyof NonNullable<ReturnType<typeof useSession>["status"]>; label: string; vars: string; how: string; required?: boolean }[] = [
  { key: "supabase", label: "Supabase（DB・認証・ストレージ）", vars: "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY", how: "supabase.com でプロジェクト作成 → Project Settings → API。未設定時はローカル保存モードで動作します。" },
  { key: "serviceRole", label: "Supabase サービスキー（定期チェック用）", vars: "SUPABASE_SERVICE_ROLE_KEY", how: "同じ API 設定画面。サーバー専用で、ブラウザには送られません。" },
  { key: "openai", label: "OpenAI（AI調査・探索・分析）", vars: "OPENAI_API_KEY（任意: OPENAI_MODEL）", how: "platform.openai.com → API keys。従量課金です。" },
  { key: "gbizinfo", label: "gBizINFO（経産省 法人情報）", vars: "GBIZINFO_API_TOKEN", how: "info.gbiz.go.jp の API 利用申請で無料トークンを取得。" },
  { key: "houjin", label: "国税庁 法人番号システム Web-API", vars: "HOUJIN_BANGOU_APP_ID", how: "国税庁法人番号公表サイトで アプリケーションID を申請（無料・審査あり）。" },
  { key: "edinet", label: "EDINET API（金融庁）", vars: "EDINET_API_KEY", how: "EDINET の API 利用登録で取得（無料）。コードリストCSVの取込には不要。" },
  { key: "cron", label: "定期チェック（Cron）", vars: "CRON_SECRET", how: "任意のランダム文字列を設定し、Vercel Cron 等から /api/cron/refresh を呼び出します。" },
];

function EnvCard() {
  const { status } = useSession();
  return (
    <Card>
      <CardHeader title="外部サービスの接続状況" sub="キーはサーバー側の環境変数で管理し、画面には設定有無のみ表示します。" />
      {!status ? <p className="p-4 text-xs text-muted">サーバー状態を取得できませんでした。</p> : (
        <ul className="divide-y divide-line">
          {ENV_ROWS.map((r) => {
            const ok = Boolean(status[r.key]);
            return (
              <li key={r.key} className="flex gap-3 px-4 py-3 text-[13px]">
                {ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="設定済み" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-slate-400" aria-label="未設定" />}
                <div className="min-w-0">
                  <div className="font-medium">{r.label} <span className="ml-1 text-xs font-normal text-muted">{ok ? "設定済み" : "未設定"}{r.key === "openai" && ok && status.openaiModel ? `（${status.openaiModel}）` : ""}</span></div>
                  <div className="text-xs text-muted"><code className="rounded bg-slate-100 px-1">{r.vars}</code> — {r.how}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="px-4 pb-4 text-[11px] text-muted">最終確認日: {dateJa(new Date().toISOString())}。環境変数を変更した場合はサーバーの再起動（再デプロイ）が必要です。</p>
    </Card>
  );
}
