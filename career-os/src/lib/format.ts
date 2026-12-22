// 表示用フォーマッタ。値がないときは「未確認」と明示し、推測値で埋めない。
export const UNKNOWN = "未確認";

export function yen(n: number | null | undefined): string {
  if (n == null) return UNKNOWN;
  const abs = Math.abs(n);
  if (abs >= 1e12) return `${(n / 1e12).toFixed(2).replace(/\.?0+$/, "")}兆円`;
  if (abs >= 1e8) return `${(n / 1e8).toFixed(1).replace(/\.0$/, "")}億円`;
  if (abs >= 1e4) return `${(n / 1e4).toFixed(1).replace(/\.0$/, "")}万円`;
  return `${n.toLocaleString("ja-JP")}円`;
}
export function monthlyYen(n: number | null | undefined): string {
  if (n == null) return UNKNOWN;
  return `${n.toLocaleString("ja-JP")}円`;
}
export function num(n: number | null | undefined, unit = ""): string {
  if (n == null) return UNKNOWN;
  return `${n.toLocaleString("ja-JP")}${unit}`;
}
export function dateJa(d: string | null | undefined, withTime = false): string {
  if (!d) return "—";
  const dt = new Date(d.length === 10 ? `${d}T00:00:00` : d);
  if (Number.isNaN(dt.getTime())) return d;
  const s = `${dt.getFullYear()}/${dt.getMonth() + 1}/${dt.getDate()}`;
  if (!withTime || d.length === 10) return s;
  return `${s} ${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
}
export function weekdayJa(d: Date) {
  return "日月火水木金土"[d.getDay()];
}
/** ローカル日付 YYYY-MM-DD */
export function ymd(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function daysUntil(d: string | null | undefined): number | null {
  if (!d) return null;
  const t = new Date(d.length === 10 ? `${d}T00:00:00` : d);
  const today = new Date(`${ymd()}T00:00:00`);
  return Math.round((new Date(ymd(t) + "T00:00:00").getTime() - today.getTime()) / 86400000);
}
export function relDays(d: string | null | undefined): string {
  const n = daysUntil(d);
  if (n == null) return "";
  if (n === 0) return "今日";
  if (n === 1) return "明日";
  if (n === -1) return "昨日";
  return n > 0 ? `${n}日後` : `${-n}日前`;
}
/** datetime-local 入力用 */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${ymd(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
export function parseIntOrNull(v: string | number | null | undefined): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[,，円\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n) : null;
}
export function splitList(v: string): string[] {
  return v.split(/[,、\n]/).map((s) => s.trim()).filter(Boolean);
}
export function hostOf(url: string | null | undefined) {
  if (!url) return "";
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
