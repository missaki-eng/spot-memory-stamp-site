// industries-data.ts から業界マスタ投入用 SQL を生成する。
// 使い方: node --experimental-strip-types scripts/gen-industries-sql.ts > supabase/migrations/20261222000002_industries.sql
import { INDUSTRIES } from "../src/lib/industries-data.ts";

const q = (s: string | null) => (s == null ? "null" : `'${s.replace(/'/g, "''")}'`);
const ids = new Set(INDUSTRIES.map((i) => i.id));
for (const i of INDUSTRIES) {
  if (i.parent && !ids.has(i.parent)) throw new Error(`unknown parent ${i.parent} for ${i.id}`);
  for (const r of i.related) if (!ids.has(r)) throw new Error(`unknown related ${r} for ${i.id}`);
}
const tops = INDUSTRIES.filter((i) => !i.parent);
const subs = INDUSTRIES.filter((i) => i.parent);
const row = (i: (typeof INDUSTRIES)[number], n: number) => `  (${q(i.id)}, ${q(i.parent)}, ${q(i.name)}, ${n})`;
console.log("-- 自動生成: scripts/gen-industries-sql.ts (src/lib/industries-data.ts と同期)");
console.log("insert into public.industries (id, parent_id, name, sort_order) values");
console.log([...tops.map((i, n) => row(i, n)), ...subs.map((i, n) => row(i, n))].join(",\n"));
console.log("on conflict (id) do update set parent_id = excluded.parent_id, name = excluded.name, sort_order = excluded.sort_order;");
