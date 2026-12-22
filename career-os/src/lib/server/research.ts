import "server-only";
import { callJson, cleanUrl, FACT_RULES, S, type Citation } from "./openai";
import { FACT_FIELDS, type AiFact, type AiRelation, type ResearchRequest, type ResearchResponse } from "../ai-contract";
import { INDUSTRIES } from "../industries-data";

const SOURCE_TYPES = ["official", "official_recruit", "government", "third_party", "ai"];
const RELATION_TYPES = ["competitor", "parent", "subsidiary", "customer", "supplier", "partner"];

export const factSchema = (keys: string[]) =>
  S.obj({
    key: S.enumOf(keys, "項目キー"),
    label: S.str("表示名"),
    value: S.str("表示用テキスト（単位込み）"),
    normalized: S.strN("機械可読な値。数値は円・人などの単位なしの数字のみ（例 250000）。リストは「、」区切り。列挙型は指定のコード。不明なら null"),
    fiscal_year: S.strN("財務・平均年収などの対象年度（例 2025年3月期）。該当しなければ null"),
    nature: S.enumOf(["fact", "analysis"]),
    source_urls: S.arr(S.str(), "実際に参照したページのURL。analysis で出典がなければ空配列"),
    source_type: S.enumOf(SOURCE_TYPES),
    source_updated_at: S.strN("出典ページの更新日・公表日（YYYY-MM-DD）。不明なら null"),
  });

const STEPS: Record<ResearchRequest["kind"], { keys: string[]; steps: string }> = {
  full: {
    keys: Object.keys(FACT_FIELDS),
    steps: `次の10ステップで調査する:
1. 正式な企業名・法人番号を確認（国税庁法人番号公表サイト等）
2. 公式サイトを特定（company.website）
3. 新卒採用ページを特定（company.recruit_url）
4. 事業内容を調査（company.business_summary, company.business_type）
5. 業界を分類（company.industry: normalized に業界ID）
6. 財務情報（financial.*: 有価証券報告書・決算短信・IR資料を優先、年度必須）
7. {YEAR}年卒の採用情報（recruitment.*）
8. 待遇・働き方（初任給・年間休日・福利厚生・平均年収）
9. 関連企業・競合（relations）
10. 最近のニュース（news.latest）と企業分析（analysis.*: features/strengths/risks/outlook は nature=analysis）`,
  },
  recruitment: {
    keys: Object.keys(FACT_FIELDS).filter((k) => k.startsWith("recruitment.") || k === "company.recruit_url"),
    steps: "{YEAR}年卒（新卒）の採用状況・募集職種・勤務地・初任給・年間休日・応募締切・選考フローを、公式採用ページを最優先に確認する。",
  },
  financial: {
    keys: Object.keys(FACT_FIELDS).filter((k) => k.startsWith("financial.") || k === "company.employees" || k === "company.capital"),
    steps: "直近の有価証券報告書・決算短信・IR資料から売上高・営業利益・純利益・平均年収・平均年齢・従業員数を確認する。可能なら直近2〜3期分を別々の項目として出力し、各項目に fiscal_year を付ける。",
  },
  news: {
    keys: ["news.latest", "recruitment.status", "analysis.outlook"],
    steps: "直近半年程度のニュース・プレスリリースと、{YEAR}年卒の採用状況の更新有無を確認する。",
  },
};

const industryList = INDUSTRIES.map((i) => `${i.id}=${i.name}`).join(", ");

export async function researchCompany(req: ResearchRequest): Promise<ResearchResponse> {
  const plan = STEPS[req.kind] ?? STEPS.full;
  const c = req.company;
  const year = req.graduationYear;
  const schema = {
    name: "company_research",
    schema: S.obj({
      summary: S.str("調査結果の要約（3〜5文）。確認できなかった項目にも触れる"),
      facts: S.arr(factSchema(plan.keys)),
      relations: S.arr(S.obj({ name: S.str("企業名"), type: S.enumOf(RELATION_TYPES), note: S.strN(), source_url: S.strN() })),
      warnings: S.arr(S.str(), "同名企業の可能性、情報が古い可能性などの注意点"),
    }),
  };
  const instructions = `あなたは日本企業の新卒就職活動向けリサーチャーです。Web検索で一次情報を優先して調査し、指定のJSONで返します。
${plan.steps.replaceAll("{YEAR}", String(year))}
列挙型コード: company.listing_status = prime|standard|growth|listed_other|unlisted|unknown, company.business_type = btob|btoc|both|unknown, company.capital_type = domestic|foreign|unknown, recruitment.status = open(${year}年卒採用中)|planned(採用予定)|unknown(未確認)|closed(募集終了)|none_confirmed(採用なしと確認済み)
業界ID: ${industryList}
recruitment.* は ${year}年卒向けの情報のみ。別年度の情報しかない場合は recruitment.status を unknown とし、その旨を warnings に書く。
${FACT_RULES}`;
  const input = `調査対象: ${c.name}
${c.corporate_number ? `法人番号: ${c.corporate_number}\n` : ""}${c.website ? `公式サイト（登録値）: ${c.website}\n` : ""}${c.address ? `所在地（登録値）: ${c.address}\n` : ""}${c.industry ? `業界（登録値）: ${c.industry}\n` : ""}同名の別企業と混同しないよう、法人番号・所在地で同一性を確認すること。`;

  const { data, citations, model } = await callJson<{ summary: string; facts: AiFact[]; relations: AiRelation[]; warnings: string[] }>({
    instructions, input, schema, webSearch: true,
  });
  return finalize(data, citations, model);
}

/** モデル出力の後処理: 出典のない "fact" を分析扱いに格下げし、警告を付ける */
export function finalize(
  data: { summary: string; facts: AiFact[]; relations?: AiRelation[]; warnings?: string[] },
  citations: Citation[],
  model: string,
): ResearchResponse {
  const warnings = [...(data.warnings ?? [])];
  const cited = new Set(citations.map((c) => c.url));
  let downgraded = 0;
  let uncited = 0;
  const facts = (data.facts ?? [])
    .filter((f) => f && f.key && f.value)
    .map((f) => {
      const urls = [...new Set((f.source_urls ?? []).filter((u) => /^https?:\/\//.test(u)).map(cleanUrl))];
      const fact: AiFact = { ...f, source_urls: urls };
      if (f.nature === "fact" && urls.length === 0) {
        downgraded++;
        return { ...fact, nature: "analysis" as const, source_type: "ai" as const };
      }
      if (urls.length && cited.size && !urls.some((u) => cited.has(u))) uncited++;
      return fact;
    });
  if (downgraded) warnings.push(`出典URLのない ${downgraded} 件を「AI分析（未確認）」として扱いました`);
  if (uncited) warnings.push(`${uncited} 件は出典URLが検索結果の引用と一致しません。リンク先で内容を確認してください`);
  const sources = new Map<string, { url: string; title: string | null }>();
  for (const c of citations) sources.set(c.url, c);
  for (const f of facts) for (const u of f.source_urls) if (!sources.has(u)) sources.set(u, { url: u, title: null });
  return {
    model,
    summary: data.summary ?? "",
    facts,
    relations: (data.relations ?? []).filter((r) => r.name && RELATION_TYPES.includes(r.type)),
    sources: [...sources.values()],
    warnings,
  };
}
