import { prepareAi, apiError, toErrorResponse } from "@/lib/server/guard";
import { callJson, FACT_RULES, S } from "@/lib/server/openai";
import { factSchema, finalize } from "@/lib/server/research";
import type { AiFact } from "@/lib/ai-contract";

export const maxDuration = 300;

const KEYS = ["industry.market_size", "industry.growth", "industry.trends", "industry.challenges", "industry.players", "industry.jobs", "industry.regulation", "industry.outlook"];

/** 業界リサーチ (市場規模・動向など、出典付き) */
export async function POST(req: Request) {
  const p = await prepareAi<{ industry?: string; parent?: string | null }>(req);
  if (!p.ok) return p.res;
  const name = (p.body.industry ?? "").trim();
  if (!name || name.length > 100) return apiError(400, { error: "業界名が必要です", code: "bad_request" });
  const schema = {
    name: "industry_research",
    schema: S.obj({ summary: S.str("業界の現状の要約（3〜5文）"), facts: S.arr(factSchema(KEYS)), warnings: S.arr(S.str()) }),
  };
  const instructions = `あなたは日本の新卒就職活動向けの業界アナリストです。Web検索で、日本国内の指定業界について調べます。
項目: industry.market_size（市場規模。公的統計・業界団体・調査会社の公表値、年度必須）, industry.growth（成長率）, industry.trends（動向）, industry.challenges（課題）, industry.players（主要企業。大手だけでなく特色ある中堅企業も）, industry.jobs（主な職種）, industry.regulation（関連法規制）, industry.outlook（今後の見通し: analysis）
${FACT_RULES}`;
  try {
    const { data, citations, model } = await callJson<{ summary: string; facts: AiFact[]; warnings: string[] }>({
      instructions, input: `業界: ${name}${p.body.parent ? `（大分類: ${p.body.parent}）` : ""}`, schema, webSearch: true,
    });
    const r = finalize(data, citations, model);
    return Response.json({ model: r.model, summary: r.summary, facts: r.facts, sources: r.sources, warnings: r.warnings });
  } catch (e) {
    return toErrorResponse(e);
  }
}
