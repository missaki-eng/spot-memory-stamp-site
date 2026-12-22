"use client";
// 操作確認用のサンプルデータ。すべて架空で、企業名に【サンプル】を付け is_sample=true で区別する。
// 実在企業の情報ではないため、検索・分析では「サンプルを除外」で外せる。設定画面から一括削除できる。
import { getRepo } from "../repo";
import { ensureStatuses } from "./applications";
import type { Company } from "../types";
import { ymd } from "../format";

export const SAMPLE_MARK = "[サンプル]";

interface SampleDef {
  c: Partial<Company>;
  ind: string;
  rec?: { status: "open" | "planned" | "unknown" | "closed"; salary?: number; hol?: number; jobs?: string[]; loc?: string[]; deadlineDays?: number };
  fin?: { fy: string; revenue: number; op: number; avg?: number };
  app?: string;
}

const SAMPLES: SampleDef[] = [
  { c: { name: "【サンプル】みなと精密工業株式会社", prefecture: "静岡県", address: "静岡県（架空）", employees: 420, business_type: "btob", listing_status: "unlisted", capital_type: "domestic", business_summary: "架空の企業です。医療機器向けの微細加工部品を製造する設定。", features: ["微細加工", "ニッチトップ（架空）"] }, ind: "mfg-precision", rec: { status: "open", salary: 232000, hol: 122, jobs: ["生産技術", "設計"], loc: ["静岡県"], deadlineDays: 12 }, fin: { fy: "2025年3月期", revenue: 9_800_000_000, op: 820_000_000, avg: 5_600_000 }, app: "es_submitted" },
  { c: { name: "【サンプル】あおば化成株式会社", prefecture: "大阪府", address: "大阪府（架空）", employees: 1800, business_type: "btob", listing_status: "prime", capital_type: "domestic", business_summary: "架空の企業です。電子材料用の機能性樹脂を開発する設定。", features: ["電子材料", "海外売上比率が高い（架空）"] }, ind: "mfg-chemical", rec: { status: "open", salary: 255000, hol: 125, jobs: ["研究開発", "技術営業"], loc: ["大阪府", "三重県"], deadlineDays: 5 }, fin: { fy: "2025年3月期", revenue: 120_000_000_000, op: 11_000_000_000, avg: 7_400_000 }, app: "interview1" },
  { c: { name: "【サンプル】クラウドリーフ株式会社", prefecture: "東京都", address: "東京都（架空）", employees: 260, business_type: "btob", listing_status: "growth", capital_type: "domestic", business_summary: "架空の企業です。中小企業向けの会計SaaSを提供する設定。", features: ["SaaS", "リモートワーク可（架空）"] }, ind: "ict-software", rec: { status: "planned", salary: 300000, hol: 125, jobs: ["エンジニア（ソフトウェア）", "セールス"], loc: ["東京都", "リモート"] }, fin: { fy: "2025年12月期", revenue: 4_200_000_000, op: 300_000_000 }, app: "interested" },
  { c: { name: "【サンプル】ひかり物流サービス株式会社", prefecture: "愛知県", address: "愛知県（架空）", employees: 3100, business_type: "btob", listing_status: "standard", capital_type: "domestic", business_summary: "架空の企業です。製造業向けの3PLを展開する設定。" }, ind: "log-warehouse", rec: { status: "unknown" } },
  { c: { name: "【サンプル】Northfield Japan合同会社", prefecture: "東京都", address: "東京都（架空）", employees: 150, business_type: "btob", listing_status: "unlisted", capital_type: "foreign", business_summary: "架空の外資系企業です。産業用センサーの日本法人という設定。" }, ind: "mfg-electronics", rec: { status: "closed", salary: 280000, hol: 128 } },
  { c: { name: "【サンプル】さくら地域銀行株式会社", prefecture: "宮城県", address: "宮城県（架空）", employees: 2400, business_type: "both", listing_status: "prime", capital_type: "domestic", business_summary: "架空の地方銀行です。地域企業の事業承継支援に注力する設定。" }, ind: "fin-bank", rec: { status: "open", salary: 225000, hol: 121, jobs: ["総合職"], loc: ["宮城県"], deadlineDays: 20 }, app: "entered" },
  { c: { name: "【サンプル】こもれび教育株式会社", prefecture: "福岡県", address: "福岡県（架空）", employees: 90, business_type: "btoc", listing_status: "unlisted", capital_type: "domestic", business_summary: "架空の企業です。オンライン個別指導サービスを運営する設定。" }, ind: "edu-edtech", rec: { status: "planned" } },
  { c: { name: "【サンプル】ゆうなぎエナジー株式会社", prefecture: "北海道", address: "北海道（架空）", employees: 680, business_type: "btob", listing_status: "unlisted", capital_type: "domestic", business_summary: "架空の企業です。洋上風力発電所の開発・運営を行う設定。" }, ind: "en-renewable", rec: { status: "open", salary: 245000, hol: 120, jobs: ["事業開発", "電気技術"], loc: ["北海道", "東京都"] } },
];

export async function seedSampleData() {
  const repo = getRepo();
  await ensureStatuses();
  const ids: Company[] = [];
  for (const s of SAMPLES) {
    const exist = await repo.findCompany(s.c.name!);
    if (exist) { ids.push(exist); continue; }
    const c = await repo.insert("companies", {
      ...s.c,
      size_category: s.c.employees! >= 1000 ? "large" : s.c.employees! >= 300 ? "mid" : "small",
      data_origin: "sample",
      is_sample: true,
      source_note: "操作確認用の架空データ（実在しません）",
    });
    ids.push(c);
    await repo.insert("company_industries", { company_id: c.id, industry_id: s.ind, is_primary: true });
    if (s.rec) {
      const dl = s.rec.deadlineDays != null ? ymd(new Date(Date.now() + s.rec.deadlineDays * 86400000)) : null;
      await repo.insert("recruitment", {
        company_id: c.id, graduation_year: 2029, status: s.rec.status, starting_salary: s.rec.salary ?? null,
        annual_holidays: s.rec.hol ?? null, job_types: s.rec.jobs ?? [], work_locations: s.rec.loc ?? [], deadline: dl,
        notes: "架空データ",
      });
    }
    if (s.fin) {
      await repo.insert("company_financials", {
        company_id: c.id, fiscal_year: s.fin.fy, revenue: s.fin.revenue, operating_income: s.fin.op,
        average_salary: s.fin.avg ?? null, note: "架空データ",
      });
    }
    if (s.app) await repo.insert("applications", { company_id: c.id, status: s.app, status_changed_at: new Date().toISOString(), entry_date: s.app === "interested" ? null : ymd() });
  }
  const at = (days: number, h: number) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.toISOString(); };
  await repo.insertMany("tasks", [
    { title: "【サンプル】あおば化成 一次面接の準備", due_date: ymd(), priority: "high", company_id: ids[1]?.id ?? null, category: "面接準備", notes: SAMPLE_MARK },
    { title: "【サンプル】自己分析シートを更新", due_date: ymd(new Date(Date.now() + 2 * 86400000)), priority: "medium", category: "自己分析", notes: SAMPLE_MARK },
    { title: "【サンプル】さくら地域銀行 ES下書き", due_date: ymd(new Date(Date.now() + 6 * 86400000)), priority: "medium", company_id: ids[5]?.id ?? null, category: "ES", notes: SAMPLE_MARK },
  ]);
  await repo.insertMany("calendar_events", [
    { title: "【サンプル】あおば化成 一次面接", type: "interview", start_at: at(3, 10), end_at: at(3, 11), company_id: ids[1]?.id ?? null, notes: SAMPLE_MARK },
    { title: "【サンプル】クラウドリーフ 会社説明会", type: "briefing", start_at: at(7, 14), end_at: at(7, 15), company_id: ids[2]?.id ?? null, notes: SAMPLE_MARK },
  ]);
}

export async function clearSampleData() {
  const repo = getRepo();
  const cs = await repo.list("companies", { eq: { is_sample: true } });
  for (const c of cs) await repo.remove("companies", c.id);
  for (const t of await repo.list("tasks")) if (t.notes === SAMPLE_MARK) await repo.remove("tasks", t.id);
  for (const e of await repo.list("calendar_events")) if (e.notes === SAMPLE_MARK) await repo.remove("calendar_events", e.id);
  return cs.length;
}
