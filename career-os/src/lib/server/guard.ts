import "server-only";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "../supabase/config";
import { getServerSupabase } from "../supabase/server";
import { env } from "./env";
import type { ApiErrorBody } from "../ai-contract";

export function apiError(status: number, body: ApiErrorBody) {
  return NextResponse.json(body, { status });
}

/**
 * API 呼び出しの認可。
 * - クラウドモード: ログイン済みユーザーのみ
 * - ローカルモード: 開発環境、または ALLOW_LOCAL_MODE_AI=true のときのみ (公開環境での API キー悪用を防ぐ)
 */
export async function authorize(): Promise<{ ok: true; userId: string | null } | { ok: false; res: NextResponse }> {
  if (isSupabaseConfigured) {
    const sb = await getServerSupabase();
    const { data } = await sb!.auth.getUser();
    if (!data.user) return { ok: false, res: apiError(401, { error: "ログインが必要です", code: "unauthorized" }) };
    const allowed = (process.env.ALLOWED_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (allowed.length && !allowed.includes((data.user.email ?? "").toLowerCase()))
      return { ok: false, res: apiError(403, { error: "利用が許可されていません", code: "unauthorized" }) };
    return { ok: true, userId: data.user.id };
  }
  if (!env.allowLocalAi) {
    return { ok: false, res: apiError(403, { error: "ローカルモードの本番環境ではサーバーAPIは無効です（Supabase を設定するか ALLOW_LOCAL_MODE_AI=true を指定）", code: "unauthorized" }) };
  }
  return { ok: true, userId: null };
}

export function requireOpenAI() {
  if (!env.openaiKey) return apiError(503, { error: "OPENAI_API_KEY が設定されていないため、AI機能は利用できません", code: "not_configured", missing: ["OPENAI_API_KEY"] });
  return null;
}

export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

/** 例外を API エラーレスポンスへ変換 */
export function toErrorResponse(e: unknown) {
  const status = (e as { status?: number })?.status;
  const message = e instanceof Error ? e.message : String(e);
  if (status === 429) return apiError(429, { error: message, code: "rate_limited" });
  if (typeof status === "number" && status >= 400) return apiError(status, { error: message, code: "upstream" });
  console.error("[api]", e);
  return apiError(500, { error: "サーバーでエラーが発生しました", code: "upstream" });
}

/** AI 系ルートの共通前処理 (認可 → OpenAI 設定確認 → JSON 読み込み) */
export async function prepareAi<T>(req: Request): Promise<{ ok: true; body: T; userId: string | null } | { ok: false; res: NextResponse }> {
  const auth = await authorize();
  if (!auth.ok) return auth;
  const missing = requireOpenAI();
  if (missing) return { ok: false, res: missing };
  const body = await readJson<T>(req);
  if (!body) return { ok: false, res: apiError(400, { error: "リクエストが不正です", code: "bad_request" }) };
  return { ok: true, body, userId: auth.userId };
}
