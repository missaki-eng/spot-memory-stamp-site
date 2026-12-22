import { prepareAi, toErrorResponse } from "@/lib/server/guard";
import { callJson, S } from "@/lib/server/openai";

export const maxDuration = 120;

/** 就活状況の集計値から、強制しない行動提案を生成 (個人を特定する情報は送らない: 集計値のみ) */
export async function POST(req: Request) {
  const p = await prepareAi<{ stats?: unknown; rules?: string[] }>(req);
  if (!p.ok) return p.res;
  const stats = JSON.stringify(p.body.stats ?? {}).slice(0, 8000);
  try {
    const { data } = await callJson<{ suggestions: string[] }>({
      instructions: `あなたは新卒就職活動のアドバイザーです。集計データから、利用者が検討できる行動提案を3〜5個、各1〜2文で示します。
- 判断材料として提示し、「〜すべき」と押し付けない。「〜という選択肢があります」「〜も検討材料になります」の語調。
- 特定企業への応募を強く勧めない。知名度や規模で企業の優劣をつけない。
- データにない事実を作らない。データが少ない場合はその旨を踏まえた提案にする。
- 業界IDは日本語の業界名として扱ってよい。`,
      input: `集計データ(JSON): ${stats}\nルールベースの提案（重複しないように）: ${(p.body.rules ?? []).join(" / ").slice(0, 2000)}`,
      schema: { name: "suggestions", schema: S.obj({ suggestions: S.arr(S.str()) }) },
      timeoutMs: 90_000,
    });
    return Response.json({ suggestions: (data.suggestions ?? []).slice(0, 6) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
