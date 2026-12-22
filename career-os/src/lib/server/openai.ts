import "server-only";
import { env } from "./env";

// OpenAI Responses API の最小ラッパー (SDK 依存を増やさず fetch で呼ぶ)。
// - web 検索ツールで出典付きの情報収集を行い、JSON Schema で構造化出力させる
// - API キーはサーバー側でのみ使用する

export class UpstreamError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export interface Citation { url: string; title: string | null }

export interface JsonSchema {
  name: string;
  schema: Record<string, unknown>;
}

interface CallOpts {
  instructions: string;
  input: string | { role: "user" | "assistant"; content: string }[];
  schema?: JsonSchema;
  webSearch?: boolean;
  timeoutMs?: number;
  maxOutputTokens?: number;
}

interface ResponsesOutput {
  type: string;
  content?: { type: string; text?: string; annotations?: { type: string; url?: string; title?: string }[] }[];
  action?: { sources?: { url?: string; title?: string }[] };
}

const isReasoningModel = (m: string) => /^(gpt-5|o\d)/.test(m);

export async function callResponses(opts: CallOpts): Promise<{ text: string; citations: Citation[]; model: string }> {
  const body: Record<string, unknown> = {
    model: env.openaiModel,
    instructions: opts.instructions,
    input: opts.input,
    max_output_tokens: opts.maxOutputTokens ?? 16000,
    store: false,
  };
  if (opts.webSearch) {
    body.tools = [{ type: "web_search", user_location: { type: "approximate", country: "JP" } }];
    body.include = ["web_search_call.action.sources"];
  }
  if (isReasoningModel(env.openaiModel)) body.reasoning = { effort: "low" };
  if (opts.schema) body.text = { format: { type: "json_schema", name: opts.schema.name, schema: opts.schema.schema, strict: true } };

  let res: Response;
  try {
    res = await fetch(`${env.openaiBase}/responses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.openaiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 240_000),
      cache: "no-store",
    });
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new UpstreamError(timeout ? "AIの応答がタイムアウトしました。時間をおいて再実行してください。" : "OpenAI API に接続できませんでした", 504);
  }
  const json = (await res.json().catch(() => null)) as
    | { output?: ResponsesOutput[]; model?: string; status?: string; error?: { message?: string }; incomplete_details?: { reason?: string } }
    | null;
  if (!res.ok || !json) {
    const msg = json?.error?.message ?? `HTTP ${res.status}`;
    if (res.status === 429) throw new UpstreamError(`OpenAI API の利用上限に達しました: ${msg}`, 429);
    if (res.status === 401) throw new UpstreamError("OPENAI_API_KEY が無効です", 502);
    throw new UpstreamError(`OpenAI API エラー: ${msg}`, 502);
  }
  if (json.status === "incomplete") {
    throw new UpstreamError(`AIの出力が途中で終了しました（${json.incomplete_details?.reason ?? "不明"}）。再実行してください。`);
  }
  let text = "";
  const cites = new Map<string, Citation>();
  for (const item of json.output ?? []) {
    if (item.type === "message") {
      for (const c of item.content ?? []) {
        if (c.type === "output_text" && c.text) text += c.text;
        if (c.type === "refusal") throw new UpstreamError("AIが回答を拒否しました");
        for (const a of c.annotations ?? []) if (a.type === "url_citation" && a.url) cites.set(cleanUrl(a.url), { url: cleanUrl(a.url), title: a.title ?? null });
      }
    }
  }
  return { text, citations: [...cites.values()], model: json.model ?? env.openaiModel };
}

/** utm パラメータなど追跡用クエリを除去 */
export function cleanUrl(u: string): string {
  try {
    const url = new URL(u);
    for (const k of [...url.searchParams.keys()]) if (/^utm_/i.test(k)) url.searchParams.delete(k);
    return url.toString();
  } catch {
    return u;
  }
}

export async function callJson<T>(opts: CallOpts & { schema: JsonSchema }): Promise<{ data: T; citations: Citation[]; model: string }> {
  const r = await callResponses(opts);
  try {
    return { data: JSON.parse(r.text) as T, citations: r.citations, model: r.model };
  } catch {
    throw new UpstreamError("AIの出力を解析できませんでした。再実行してください。");
  }
}

// JSON Schema ヘルパー (strict モード: 全プロパティ必須・追加プロパティ禁止)
export const S = {
  str: (description?: string) => ({ type: "string", ...(description ? { description } : {}) }),
  strN: (description?: string) => ({ type: ["string", "null"], ...(description ? { description } : {}) }),
  num: (description?: string) => ({ type: "number", ...(description ? { description } : {}) }),
  enumOf: (values: string[], description?: string) => ({ type: "string", enum: values, ...(description ? { description } : {}) }),
  arr: (items: Record<string, unknown>, description?: string) => ({ type: "array", items, ...(description ? { description } : {}) }),
  obj: (props: Record<string, Record<string, unknown>>) => ({
    type: "object",
    properties: props,
    required: Object.keys(props),
    additionalProperties: false,
  }),
};

/** 共通の事実性ルール (すべての AI 呼び出しに付与) */
export const FACT_RULES = `
厳守事項:
- 確認できた事実のみを "fact" とし、必ず出典URL（実際に参照したページ）を付ける。出典のない情報は書かない。
- 推測・評価・要約は "analysis" とし、事実と混同しない。
- 不明な項目は推測で埋めず、項目自体を出力しない。数値をでっち上げない。
- 新卒採用（特に指定年度）の状況は、公式採用ページ・就職情報サイト等で当該年度の募集が確認できた場合のみ「open」。翌年度以降の予定のみの場合は「planned」。確認できなければ「unknown」。採用中と決めつけない。
- 財務数値・平均年収などは対象年度（fiscal_year、例 "2025年3月期"）と出典を必ず付ける。
- 出典種別: 企業公式サイト=official、公式採用ページ=official_recruit、官公庁・取引所・EDINET等=government、報道・就職情報サイト・口コミ等=third_party、出典なしのAI分析=ai。
- 日本語で回答する。`.trim();
