import { timingSafeEqual } from "node:crypto";
import { apiError } from "@/lib/server/guard";
import { env } from "@/lib/server/env";
import { getServiceSupabase } from "@/lib/supabase/server";
import { researchCompany } from "@/lib/server/research";
import { RECRUITMENT_STATUS } from "@/lib/constants";
import type { RecruitmentStatus, ResearchItem } from "@/lib/types";

export const maxDuration = 800;

// 定期チェック: お気に入り・選考中の企業について採用状況・ニュースを AI で確認し、
// 変化の可能性があれば通知する。結果は「未確認」として保存し、企業情報へは自動反映しない。
// 呼び出し: GET /api/cron/refresh  (Authorization: Bearer <CRON_SECRET>)。Vercel Cron 等から 1 日 1 回。

const MAX_PER_USER = Math.max(1, Number(process.env.CRON_MAX_COMPANIES_PER_USER) || 5);

function authorized(req: Request) {
  if (!env.cronSecret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${env.cronSecret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(req: Request) {
  if (!env.cronSecret) return apiError(503, { error: "CRON_SECRET が未設定です", code: "not_configured", missing: ["CRON_SECRET"] });
  if (!authorized(req)) return apiError(401, { error: "unauthorized", code: "unauthorized" });
  const sb = getServiceSupabase();
  const missing = [!sb && "SUPABASE_SERVICE_ROLE_KEY", !env.openaiKey && "OPENAI_API_KEY"].filter(Boolean) as string[];
  if (!sb || missing.length) return apiError(503, { error: "定期チェックに必要な設定がありません", code: "not_configured", missing });

  const { data: settings, error } = await sb.from("user_settings").select("owner_id, graduation_year, periodic_research").neq("periodic_research", "off");
  if (error) return apiError(500, { error: error.message, code: "upstream" });

  const report: { owner: string; checked: number; changes: number; skipped?: string; errors: string[] }[] = [];
  for (const s of settings ?? []) {
    const owner = s.owner_id as string;
    const entry = { owner: owner.slice(0, 8), checked: 0, changes: 0, errors: [] as string[] } as (typeof report)[number];
    report.push(entry);
    // 実行間隔の判定 (最後の定期チェックから daily: 20 時間 / weekly: 6.5 日)
    const { data: last } = await sb.from("company_research").select("created_at").eq("owner_id", owner).eq("kind", "periodic").order("created_at", { ascending: false }).limit(1);
    const gap = s.periodic_research === "daily" ? 20 * 3600e3 : 6.5 * 86400e3;
    if (last?.[0] && Date.now() - new Date(last[0].created_at).getTime() < gap) { entry.skipped = "interval"; continue; }

    // 対象: お気に入り + 終了していない応募 (内定・辞退・不合格を除く)。最終チェックが古い順に上限件数まで
    const [{ data: favs }, { data: apps }, { data: statuses }] = await Promise.all([
      sb.from("saved_companies").select("company_id").eq("owner_id", owner).eq("is_favorite", true),
      sb.from("applications").select("company_id, status").eq("owner_id", owner),
      sb.from("selection_statuses").select("key, category").eq("owner_id", owner),
    ]);
    const ended = new Set((statuses ?? []).filter((x) => x.category === "closed" || x.category === "offer").map((x) => x.key));
    const ids = [...new Set([...(favs ?? []).map((f) => f.company_id), ...(apps ?? []).filter((a) => !ended.has(a.status)).map((a) => a.company_id)])];
    if (!ids.length) { entry.skipped = "no_targets"; continue; }
    const { data: companies } = await sb.from("companies").select("id, name, corporate_number, website, address, industry_label, last_researched_at, is_sample").in("id", ids).eq("is_sample", false);
    const targets = (companies ?? []).sort((a, b) => (a.last_researched_at ?? "").localeCompare(b.last_researched_at ?? "")).slice(0, MAX_PER_USER);
    const gy = Number(s.graduation_year) || 2029;

    for (const c of targets) {
      try {
        const res = await researchCompany({ kind: "news", graduationYear: gy, company: { name: c.name, corporate_number: c.corporate_number, website: c.website, address: c.address, industry: c.industry_label } });
        const items: ResearchItem[] = res.facts.map((f) => ({ ...f, verification: "unverified", applied: false }));
        await sb.from("company_research").insert({
          owner_id: owner, company_id: c.id, kind: "periodic", status: "done", model: res.model,
          summary: res.summary + (res.warnings.length ? `\n\n注意: ${res.warnings.join(" / ")}` : ""),
          items, sources: res.sources, completed_at: new Date().toISOString(),
        });
        await sb.from("companies").update({ last_researched_at: new Date().toISOString() }).eq("id", c.id).eq("owner_id", owner);
        entry.checked++;

        const st = res.facts.find((f) => f.key === "recruitment.status" && f.nature === "fact");
        const found = (typeof st?.normalized === "string" ? st.normalized : null) as RecruitmentStatus | null;
        if (found && found in RECRUITMENT_STATUS && found !== "unknown") {
          const { data: rec } = await sb.from("recruitment").select("status").eq("company_id", c.id).eq("graduation_year", gy).maybeSingle();
          const current = (rec?.status ?? "unknown") as RecruitmentStatus;
          if (current !== found) {
            entry.changes++;
            await sb.from("notifications").insert({
              owner_id: owner, type: "recruitment_update", company_id: c.id, link: `/companies/${c.id}?tab=ai`,
              title: `${c.name}: ${String(gy).slice(2)}卒採用状況に変化の可能性`,
              body: `登録値「${RECRUITMENT_STATUS[current]}」→ 調査結果「${RECRUITMENT_STATUS[found]}」（未確認）。出典を確認のうえ反映してください。`,
            });
          }
        }
      } catch (e) {
        entry.errors.push(`${c.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  return Response.json({ ok: true, ranAt: new Date().toISOString(), report });
}
