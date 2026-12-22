import { NextResponse } from "next/server";
import { env } from "@/lib/server/env";
import { isSupabaseConfigured } from "@/lib/supabase/config";

// どの外部サービスが設定済みかだけを返す (値そのものは返さない)
export async function GET() {
  return NextResponse.json({
    supabase: isSupabaseConfigured,
    openai: Boolean(env.openaiKey),
    openaiModel: env.openaiKey ? env.openaiModel : null,
    gbizinfo: Boolean(env.gbizToken),
    houjin: Boolean(env.houjinAppId),
    edinet: Boolean(env.edinetKey),
    cron: Boolean(env.cronSecret),
    serviceRole: Boolean(env.serviceRole),
    aiAllowedInLocalMode: env.allowLocalAi,
  });
}
