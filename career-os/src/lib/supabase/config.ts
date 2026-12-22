// Supabase の接続設定。NEXT_PUBLIC_* はビルド時にクライアントへ埋め込まれる (公開して問題ない値のみ)。
export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

/** Supabase が設定されていればクラウドモード、未設定ならブラウザ内保存のローカルモード */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
