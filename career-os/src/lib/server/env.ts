import "server-only";

// サーバー専用の環境変数 (クライアントには渡らない)
export const env = {
  openaiKey: process.env.OPENAI_API_KEY || "",
  openaiModel: process.env.OPENAI_MODEL || "gpt-5-mini",
  openaiBase: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
  gbizToken: process.env.GBIZINFO_API_TOKEN || "",
  gbizBase: (process.env.GBIZINFO_API_BASE || "https://info.gbiz.go.jp/hojin/v1").replace(/\/$/, ""),
  houjinAppId: process.env.HOUJIN_BANGOU_APP_ID || "",
  edinetKey: process.env.EDINET_API_KEY || "",
  cronSecret: process.env.CRON_SECRET || "",
  serviceRole: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "",
  allowLocalAi: process.env.ALLOW_LOCAL_MODE_AI === "true" || process.env.NODE_ENV !== "production",
};
