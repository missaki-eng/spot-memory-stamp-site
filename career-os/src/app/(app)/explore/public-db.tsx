"use client";
import { useState } from "react";
import Link from "next/link";
import { Landmark, Plus, Check, Search } from "lucide-react";
import { apiGet, ApiError } from "@/lib/api-client";
import { createCompany, DuplicateCompanyError } from "@/lib/services/companies";
import { guessIndustryId } from "@/lib/industries-data";
import { Badge, Button, Card, CardHeader, ErrorBox, Input, Notice, SourceLink, useToast } from "@/components/ui";
import { useSession } from "@/components/providers";

export interface PublicCompany {
  source: "gbizinfo" | "houjin";
  corporate_number: string;
  name: string;
  name_kana: string | null;
  address: string | null;
  website: string | null;
  employees: number | null;
  capital: number | null;
  founded: string | null;
  representative: string | null;
  business_summary: string | null;
  industry_label: string | null;
  source_url: string;
  updated_at: string | null;
}

export function PublicDbExplore() {
  const { status } = useSession();
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<PublicCompany[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Record<string, string>>({});
  const enabled = status?.gbizinfo || status?.houjin;

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) { setError("2文字以上入力してください"); return; }
    setPending(true); setError(null);
    try {
      const r = await apiGet<{ results: PublicCompany[]; warnings: string[] }>(`/api/external/search?q=${encodeURIComponent(q.trim())}`);
      setRows(r.results); setWarnings(r.warnings);
    } catch (er) { setError(er instanceof ApiError ? er.message : String(er)); }
    finally { setPending(false); }
  };

  const add = async (p: PublicCompany) => {
    try {
      const ind = guessIndustryId(p.industry_label);
      const c = await createCompany(
        {
          name: p.name, name_kana: p.name_kana, corporate_number: p.corporate_number, address: p.address, website: p.website,
          employees: p.employees, capital: p.capital, founded: p.founded, representative: p.representative,
          business_summary: p.business_summary, industry_label: p.industry_label, data_origin: p.source,
          source_note: `${p.source === "gbizinfo" ? "gBizINFO" : "国税庁法人番号公表サイト"}より取得 ${new Date().toISOString().slice(0, 10)}`,
        },
        { industryIds: ind ? [ind] : [], source: { url: p.source_url, title: p.source === "gbizinfo" ? "gBizINFO" : "国税庁法人番号公表サイト", source_type: "government", published_at: p.updated_at } },
      );
      setAdded((a) => ({ ...a, [p.corporate_number]: c.id }));
      toast(`「${p.name}」を登録しました`);
    } catch (e) {
      if (e instanceof DuplicateCompanyError) { setAdded((a) => ({ ...a, [p.corporate_number]: e.existing.id })); toast("すでに登録済みです"); }
      else toast(e instanceof Error ? e.message : String(e), "error");
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={search} className="flex gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="法人名で検索（例: 精工、ロジスティクス）" aria-label="法人名" />
          <Button type="submit" variant="primary" loading={pending} disabled={!enabled} icon={<Search className="size-4" />}>検索</Button>
        </form>
        <p className="mt-2 text-[11px] text-muted">gBizINFO（経済産業省）と国税庁法人番号公表サイトの公式APIで、国内の法人を名称検索します。結果は公的データとして出典付きで登録されます。</p>
        {!enabled && (
          <Notice tone="amber" className="mt-3">
            公的データベースの検索には、サーバーに <code>GBIZINFO_API_TOKEN</code>（gBizINFO の API 利用申請で発行・無料）または <code>HOUJIN_BANGOU_APP_ID</code>（国税庁 法人番号システム Web-API のアプリケーションID・無料）の設定が必要です。手順は設定画面と README にあります。
          </Notice>
        )}
      </Card>
      <ErrorBox error={error} />
      {warnings.map((w) => <Notice key={w} tone="gray">{w}</Notice>)}
      {rows && (
        <Card>
          <CardHeader title={`検索結果 ${rows.length}件`} sub="公的機関が公開している登記・届出ベースの情報です（採用状況は含まれません）" />
          {rows.length === 0 && <p className="p-4 text-sm text-muted">該当する法人が見つかりませんでした。</p>}
          <ul className="divide-y divide-line">
            {rows.map((p) => (
              <li key={p.corporate_number} className="flex flex-wrap items-start justify-between gap-2 p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">{p.name}</span>
                    <Badge tone="navy">{p.source === "gbizinfo" ? "gBizINFO" : "法人番号"}</Badge>
                  </div>
                  <div className="mt-0.5 text-xs text-muted">法人番号 {p.corporate_number} ・ {p.address ?? "所在地不明"}{p.employees != null ? ` ・ 従業員 ${p.employees.toLocaleString()}名` : ""}</div>
                  {p.business_summary && <p className="mt-1 line-clamp-2 text-[13px] text-slate-600">{p.business_summary}</p>}
                  <div className="mt-1 flex gap-3"><SourceLink url={p.source_url} label="出典" />{p.updated_at && <span className="text-[11px] text-muted">更新日 {p.updated_at.slice(0, 10)}</span>}</div>
                </div>
                {added[p.corporate_number] ? (
                  <Link href={`/companies/${added[p.corporate_number]}`}><Button size="sm" icon={<Check className="size-4" />}>登録済み・開く</Button></Link>
                ) : (
                  <Button size="sm" variant="subtle" onClick={() => add(p)} icon={<Plus className="size-4" />}>企業DBに追加</Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {!rows && enabled && <div className="flex flex-col items-center py-8 text-muted"><Landmark className="mb-2 size-6" /><p className="text-xs">法人名を入力して検索してください</p></div>}
    </div>
  );
}
