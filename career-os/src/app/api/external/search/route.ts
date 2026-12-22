import { NextRequest } from "next/server";
import { authorize, apiError } from "@/lib/server/guard";
import { env } from "@/lib/server/env";
import { parseCsv } from "@/lib/csv";
import type { PublicCompany } from "@/app/(app)/explore/public-db";

export const maxDuration = 60;

// 公的な法人データベースの検索 (公式 API のみ使用。各サービスの利用規約に従い、取得結果は出典付きで表示する)
// - gBizINFO (経済産業省): 法人名で検索。従業員数・資本金・事業概要など
// - 国税庁 法人番号システム Web-API: 法人名で検索。正式名称・所在地・法人番号

interface GbizHojin {
  corporate_number?: string;
  name?: string;
  kana?: string;
  location?: string;
  company_url?: string;
  employee_number?: number;
  capital_stock?: number;
  date_of_establishment?: string;
  founding_year?: number;
  representative_name?: string;
  business_summary?: string;
  business_items?: string[];
  update_date?: string;
}

async function searchGbiz(q: string): Promise<PublicCompany[]> {
  const url = `${env.gbizBase}/hojin?${new URLSearchParams({ name: q, limit: "30", exist_flg: "true" })}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "X-hojinInfo-api-token": env.gbizToken },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`gBizINFO: HTTP ${res.status}`);
  const json = (await res.json()) as { "hojin-infos"?: GbizHojin[] };
  return (json["hojin-infos"] ?? [])
    .filter((h) => h.corporate_number && h.name)
    .map((h) => ({
      source: "gbizinfo" as const,
      corporate_number: h.corporate_number!,
      name: h.name!,
      name_kana: h.kana || null,
      address: h.location || null,
      website: h.company_url || null,
      employees: typeof h.employee_number === "number" && h.employee_number > 0 ? h.employee_number : null,
      capital: typeof h.capital_stock === "number" && h.capital_stock > 0 ? h.capital_stock : null,
      founded: h.date_of_establishment?.slice(0, 10) || (h.founding_year ? String(h.founding_year) : null),
      representative: h.representative_name || null,
      business_summary: h.business_summary || null,
      industry_label: h.business_items?.[0] ?? null,
      source_url: `https://info.gbiz.go.jp/hojin/ichiran?hojinBango=${h.corporate_number}`,
      updated_at: h.update_date?.slice(0, 10) ?? null,
    }));
}

async function searchHoujin(q: string): Promise<PublicCompany[]> {
  // type=02: CSV (Unicode)。mode=2: 部分一致。target=1: あいまい検索。close=0: 閉鎖法人を除く
  const url = `https://api.houjin-bangou.nta.go.jp/4/name?${new URLSearchParams({ id: env.houjinAppId, name: q, type: "02", mode: "2", target: "1", close: "0" })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!res.ok) throw new Error(`法人番号API: HTTP ${res.status}`);
  const rows = parseCsv(await res.text());
  // 1行目はヘッダ情報 (最終更新日, 総件数, 分割番号, 分割数)
  return rows
    .slice(1)
    .filter((r) => r.length > 20 && /^\d{13}$/.test(r[1]) && r[23] !== "0" && !r[18]) // latest=1, 閉鎖日なし
    .filter((r) => ["301", "302", "303", "304", "305"].includes(r[8])) // 株式会社・有限会社・合名・合資・合同会社
    .slice(0, 30)
    .map((r) => ({
      source: "houjin" as const,
      corporate_number: r[1],
      name: r[6],
      name_kana: r[28] || null,
      address: `${r[9]}${r[10]}${r[11]}` || null,
      website: null,
      employees: null,
      capital: null,
      founded: null,
      representative: null,
      business_summary: null,
      industry_label: null,
      source_url: `https://www.houjin-bangou.nta.go.jp/henkorireki-johoto.html?selHouzinNo=${r[1]}`,
      updated_at: r[4] || null,
    }));
}

export async function GET(req: NextRequest) {
  const auth = await authorize();
  if (!auth.ok) return auth.res;
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2 || q.length > 100) return apiError(400, { error: "検索語は2〜100文字で指定してください", code: "bad_request" });
  if (!env.gbizToken && !env.houjinAppId)
    return apiError(503, { error: "公的データベースの API が未設定です", code: "not_configured", missing: ["GBIZINFO_API_TOKEN", "HOUJIN_BANGOU_APP_ID"] });

  const warnings: string[] = [];
  const [g, h] = await Promise.allSettled([
    env.gbizToken ? searchGbiz(q) : Promise.resolve([]),
    env.houjinAppId ? searchHoujin(q) : Promise.resolve([]),
  ]);
  if (g.status === "rejected") warnings.push(`gBizINFO の検索に失敗しました（${String((g.reason as Error)?.message ?? g.reason)}）`);
  if (h.status === "rejected") warnings.push(`法人番号APIの検索に失敗しました（${String((h.reason as Error)?.message ?? h.reason)}）`);
  if (!env.gbizToken) warnings.push("gBizINFO 未設定のため、従業員数・事業概要などは取得していません");

  // 法人番号で統合 (gBizINFO の情報を優先)
  const merged = new Map<string, PublicCompany>();
  for (const r of g.status === "fulfilled" ? g.value : []) merged.set(r.corporate_number, r);
  for (const r of h.status === "fulfilled" ? h.value : []) if (!merged.has(r.corporate_number)) merged.set(r.corporate_number, r);
  return Response.json({ results: [...merged.values()], warnings });
}
