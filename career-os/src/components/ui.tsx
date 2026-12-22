"use client";
// 共通 UI 部品。白基調 + ネイビーのアクセント、装飾は最小限。
import clsx from "clsx";
import { Loader2, X, AlertTriangle, Inbox } from "lucide-react";
import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import type { Tone } from "@/lib/constants";

export const cx = clsx;

// ───── Button ─────
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
export function Button({
  variant = "secondary", size = "md", loading, icon, className, children, disabled, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md"; loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-55",
        size === "sm" ? "h-8 px-2.5 text-[13px]" : "h-9 px-3.5 text-sm",
        variant === "primary" && "bg-navy-800 text-white hover:bg-navy-900",
        variant === "secondary" && "border border-line bg-white text-ink hover:bg-navy-50",
        variant === "ghost" && "text-muted hover:bg-navy-50 hover:text-ink",
        variant === "subtle" && "bg-navy-50 text-navy-800 hover:bg-navy-100",
        variant === "danger" && "border border-red-200 bg-white text-red-700 hover:bg-red-50",
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

// ───── Card ─────
export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cx("rounded-lg border border-line bg-white", className)}>{children}</div>;
}
export function CardHeader({ title, sub, action, className }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-start justify-between gap-3 border-b border-line px-4 py-3", className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

// ───── Badge ─────
const TONES: Record<Tone, string> = {
  gray: "bg-slate-100 text-slate-700",
  blue: "bg-sky-50 text-sky-800",
  green: "bg-emerald-50 text-emerald-800",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  navy: "bg-navy-100 text-navy-800",
  violet: "bg-violet-50 text-violet-800",
};
export function Badge({ tone = "gray", children, className, title }: { tone?: Tone; children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap", TONES[tone], className)}>
      {children}
    </span>
  );
}

// ───── Form controls ─────
const fieldCls = "w-full rounded-md border border-line bg-white px-3 text-sm text-ink placeholder:text-slate-400 focus:border-navy-400 focus:outline-none focus:ring-2 focus:ring-navy-100 disabled:bg-slate-50";
export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(fieldCls, "h-9", className)} />;
}
export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx(fieldCls, "py-2 leading-relaxed", className)} />;
}
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...rest} className={cx(fieldCls, "h-9 pr-8", className)}>{children}</select>;
}
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}
export function Checkbox({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <label htmlFor={id} className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink select-none">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 rounded border-line accent-navy-800" />
      {label}
    </label>
  );
}

// ───── Tabs ─────
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cx("scrollbar-thin flex gap-1 overflow-x-auto border-b border-line", className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cx(
            "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors",
            value === t.id ? "border-navy-800 font-semibold text-navy-900" : "border-transparent text-muted hover:text-ink",
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-md border border-line bg-white p-0.5">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={cx("rounded px-2.5 py-1 text-[13px]", value === o.id ? "bg-navy-800 text-white" : "text-muted hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ───── Modal ─────
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={cx("flex max-h-[92vh] w-full flex-col rounded-t-xl bg-white shadow-xl sm:rounded-xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted hover:bg-navy-50" aria-label="閉じる"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// ───── States ─────
export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx("size-4 animate-spin text-navy-500", className)} aria-label="読み込み中" />;
}
export function LoadingBlock({ label = "読み込み中…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
      <Spinner /> {label}
    </div>
  );
}
export function ErrorBox({ error, onRetry }: { error: Error | string | null | undefined; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <div className="flex-1 break-words">{typeof error === "string" ? error : error.message}</div>
      {onRetry && <button type="button" className="text-xs underline" onClick={onRetry}>再試行</button>}
    </div>
  );
}
export function Notice({ tone = "navy", children, className }: { tone?: "navy" | "amber" | "gray"; children: ReactNode; className?: string }) {
  return (
    <div className={cx("rounded-md border px-3 py-2 text-[13px] leading-relaxed",
      tone === "navy" && "border-navy-100 bg-navy-50 text-navy-900",
      tone === "amber" && "border-amber-200 bg-amber-50 text-amber-900",
      tone === "gray" && "border-line bg-slate-50 text-muted", className)}>
      {children}
    </div>
  );
}
export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 rounded-full bg-navy-50 p-3 text-navy-600">{icon ?? <Inbox className="size-5" />}</div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-[13px] text-muted">{children}</div>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
export function Stat({ label, value, sub, href }: { label: string; value: ReactNode; sub?: ReactNode; href?: string }) {
  const body = (
    <>
      <div className="text-xs text-muted">{label}</div>
      <div className="tabular mt-1 text-2xl font-semibold text-ink">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-muted">{sub}</div>}
    </>
  );
  return href ? (
    <a href={href} className="block rounded-lg border border-line bg-white px-4 py-3 hover:border-navy-200">{body}</a>
  ) : (
    <div className="rounded-lg border border-line bg-white px-4 py-3">{body}</div>
  );
}
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ───── Toast / Confirm ─────
interface ToastItem { id: number; text: string; tone: "ok" | "error" }
const ToastCtx = createContext<{
  toast: (text: string, tone?: "ok" | "error") => void;
  confirm: (text: string, opts?: { danger?: boolean; ok?: string }) => Promise<boolean>;
}>({ toast: () => undefined, confirm: async () => false });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [ask, setAsk] = useState<{ text: string; danger?: boolean; ok?: string; resolve: (v: boolean) => void } | null>(null);
  const seq = useRef(0);
  const toast = useCallback((text: string, tone: "ok" | "error" = "ok") => {
    const id = ++seq.current;
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), tone === "error" ? 6000 : 3200);
  }, []);
  const confirm = useCallback((text: string, opts?: { danger?: boolean; ok?: string }) =>
    new Promise<boolean>((resolve) => setAsk({ text, ...opts, resolve })), []);
  const close = (v: boolean) => { ask?.resolve(v); setAsk(null); };
  return (
    <ToastCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} role="status" className={cx("pointer-events-auto max-w-md rounded-md px-4 py-2 text-sm shadow-lg", t.tone === "ok" ? "bg-navy-900 text-white" : "bg-red-700 text-white")}>
            {t.text}
          </div>
        ))}
      </div>
      <Modal open={Boolean(ask)} onClose={() => close(false)} title="確認"
        footer={<>
          <Button onClick={() => close(false)}>キャンセル</Button>
          <Button variant={ask?.danger ? "danger" : "primary"} onClick={() => close(true)}>{ask?.ok ?? "OK"}</Button>
        </>}>
        <p className="text-sm whitespace-pre-wrap">{ask?.text}</p>
      </Modal>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function SourceLink({ url, label }: { url: string; label?: string }) {
  let host = url;
  try { host = new URL(url).hostname; } catch { /* noop */ }
  const safe = /^https?:\/\//.test(url);
  if (!safe) return <span className="text-xs text-muted">{label ?? url}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-xs text-navy-600 underline decoration-navy-200 underline-offset-2 hover:text-navy-800 break-all">
      {label ?? host}
    </a>
  );
}
