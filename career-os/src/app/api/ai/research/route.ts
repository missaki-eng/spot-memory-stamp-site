import { prepareAi, apiError, toErrorResponse } from "@/lib/server/guard";
import { researchCompany } from "@/lib/server/research";
import type { ResearchRequest } from "@/lib/ai-contract";

export const maxDuration = 300;

/** 企業の AI 調査 (Web 検索 + 出典付き構造化出力)。結果は保存せずクライアントへ返し、クライアントが「未確認」として保存する */
export async function POST(req: Request) {
  const p = await prepareAi<ResearchRequest>(req);
  if (!p.ok) return p.res;
  const b = p.body;
  if (!b.company?.name || typeof b.company.name !== "string" || b.company.name.length > 200)
    return apiError(400, { error: "企業名が必要です", code: "bad_request" });
  try {
    return Response.json(await researchCompany({
      kind: b.kind ?? "full",
      graduationYear: Number(b.graduationYear) || 2029,
      company: b.company,
    }));
  } catch (e) {
    return toErrorResponse(e);
  }
}
