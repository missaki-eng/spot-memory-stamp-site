import { prepareAi, apiError, toErrorResponse } from "@/lib/server/guard";
import { callResponses } from "@/lib/server/openai";

export const maxDuration = 300;

interface Body { messages?: { role: "user" | "assistant"; content: string }[]; context?: unknown; web?: boolean }

/** 就活 AI アシスタント (登録データの要約をコンテキストとして渡す) */
export async function POST(req: Request) {
  const p = await prepareAi<Body>(req);
  if (!p.ok) return p.res;
  const msgs = (p.body.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return apiError(400, { error: "メッセージが必要です", code: "bad_request" });
  const ctx = JSON.stringify(p.body.context ?? {}).slice(0, 12000);
  try {
    const r = await callResponses({
      instructions: `あなたは「MY CAREER OS」の就活アシスタントです。2029年卒の利用者の就職活動を支援します。
- 利用者の登録データ（下記JSON）を踏まえて具体的に答える。データにないことは推測と明示する。
- 企業の事実情報（採用状況・待遇・業績など）を述べる場合は、Web検索で確認できたときのみ出典付きで述べ、確認できなければ「未確認」と伝える。29卒の採用中と決めつけない。
- 押し付けず、判断材料と選択肢を示す。知名度で企業の優劣をつけない。
- 簡潔に、見出しや箇条書きを適宜使う（Markdown記法は最小限）。
登録データ: ${ctx}`,
      input: msgs,
      webSearch: Boolean(p.body.web),
      timeoutMs: p.body.web ? 240_000 : 90_000,
      maxOutputTokens: 6000,
    });
    return Response.json({ reply: r.text || "（回答を生成できませんでした）", sources: r.citations, model: r.model });
  } catch (e) {
    return toErrorResponse(e);
  }
}
