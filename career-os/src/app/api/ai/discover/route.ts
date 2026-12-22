import { prepareAi, apiError, toErrorResponse } from "@/lib/server/guard";
import { callJson, cleanUrl, FACT_RULES, S } from "@/lib/server/openai";
import { INDUSTRIES, INDUSTRY_MAP } from "@/lib/industries-data";
import { PREFECTURES } from "@/lib/constants";
import type { DiscoverResponse, DiscoveredCompany } from "@/lib/ai-contract";

export const maxDuration = 300;

const ids = INDUSTRIES.map((i) => i.id);

/** 自然文の条件 → 検索条件への変換 + (任意) Web 検索による企業候補の発見 */
export async function POST(req: Request) {
  const p = await prepareAi<{ query?: string; web?: boolean }>(req);
  if (!p.ok) return p.res;
  const query = (p.body.query ?? "").trim();
  if (!query || query.length > 500) return apiError(400, { error: "条件を500文字以内で入力してください", code: "bad_request" });
  const web = Boolean(p.body.web);

  const schema = {
    name: "discover",
    schema: S.obj({
      interpretation: S.str("条件をどう解釈したか（1〜2文）"),
      filters: S.obj({
        q: S.strN("企業名・事業内容のキーワード（必要な場合のみ。業界で表せるなら null）"),
        industryIds: S.arr(S.enumOf(ids)),
        prefectures: S.arr(S.enumOf([...PREFECTURES])),
        sizes: S.arr(S.enumOf(["large", "mid", "small"])),
        businessType: S.enumOf(["btob", "btoc", ""]),
        capitalType: S.enumOf(["domestic", "foreign", ""]),
        listing: S.enumOf(["listed", "unlisted", ""]),
      }),
      companies: S.arr(S.obj({
        name: S.str("正式な企業名"),
        corporate_number: S.strN("13桁の法人番号（確認できた場合のみ）"),
        website: S.strN("公式サイトURL"),
        prefecture: S.strN("本社所在地の都道府県"),
        industry_guess: { anyOf: [S.enumOf(ids), { type: "null" }] },
        business_summary: S.str("事業概要（1〜2文、出典にもとづく）"),
        reason: S.str("条件に合うと判断した理由"),
        source_urls: S.arr(S.str()),
      })),
    }),
  };
  const instructions = `あなたは日本の新卒就職活動の企業探索アシスタントです。利用者の自然文の条件を、アプリの検索条件（filters）に変換します。
業界ID一覧: ${INDUSTRIES.map((i) => `${i.id}=${i.name}`).join(", ")}
${web
    ? `さらに Web 検索で条件に合う実在の日本企業を最大10社挙げる（companies）。知名度・広告露出の大きい企業に偏らず、中堅・中小・BtoB企業も積極的に含める。実在が確認できた企業のみ、出典URL付きで挙げる。採用状況は判断しない。`
    : "companies は空配列にする。"}
${FACT_RULES}`;
  try {
    const { data, citations, model } = await callJson<Omit<DiscoverResponse, "model" | "sources">>({
      instructions, input: query, schema, webSearch: web, timeoutMs: web ? 240_000 : 60_000,
    });
    const f = data.filters;
    const companies: DiscoveredCompany[] = (data.companies ?? [])
      .filter((c) => c.name && c.source_urls?.length) // 出典のない候補は除外
      .map((c) => ({
        ...c,
        corporate_number: c.corporate_number && /^\d{13}$/.test(c.corporate_number) ? c.corporate_number : null,
        industry_guess: c.industry_guess && INDUSTRY_MAP[c.industry_guess] ? c.industry_guess : null,
        source_urls: c.source_urls.map(cleanUrl),
      }));
    const res: DiscoverResponse = {
      model,
      interpretation: data.interpretation,
      filters: {
        q: f.q ?? undefined,
        industryIds: f.industryIds?.filter((i) => INDUSTRY_MAP[i]),
        prefectures: f.prefectures,
        sizes: f.sizes,
        businessType: f.businessType,
        capitalType: f.capitalType,
        listing: f.listing,
      },
      companies,
      sources: citations,
    };
    return Response.json(res);
  } catch (e) {
    return toErrorResponse(e);
  }
}
