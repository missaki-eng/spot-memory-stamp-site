"use client";
import type { ApiErrorBody } from "./ai-contract";

export class ApiError extends Error {
  code?: ApiErrorBody["code"];
  missing?: string[];
  status: number;
  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.error || `通信エラー (${status})`);
    this.status = status;
    this.code = body.code;
    this.missing = body.missing;
  }
}

async function handle<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { error: text.slice(0, 200) };
  }
  if (!res.ok) throw new ApiError(res.status, (body as ApiErrorBody) ?? {});
  return body as T;
}

export async function apiPost<T>(path: string, data: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal,
  });
  return handle<T>(res);
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return handle<T>(await fetch(path, { signal }));
}

export interface ServerStatus {
  supabase: boolean;
  openai: boolean;
  openaiModel: string | null;
  gbizinfo: boolean;
  houjin: boolean;
  edinet: boolean;
  cron: boolean;
  serviceRole: boolean;
  aiAllowedInLocalMode: boolean;
}
