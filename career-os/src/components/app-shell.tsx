"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  LayoutDashboard, Compass, Network, Database, Columns3, KanbanSquare, CalendarDays, Sparkles,
  Settings, Menu, X, Bell, LogOut, Cloud, HardDrive,
} from "lucide-react";
import { cx, Badge } from "./ui";
import { useSession } from "./providers";
import { useQuery } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { dateJa } from "@/lib/format";
import { APP_NAME } from "@/lib/constants";

export const NAV = [
  { href: "/", label: "ダッシュボード", icon: LayoutDashboard },
  { href: "/explore", label: "企業探索", icon: Compass },
  { href: "/industries", label: "業界研究", icon: Network },
  { href: "/companies", label: "企業データベース", icon: Database },
  { href: "/compare", label: "企業比較", icon: Columns3 },
  { href: "/applications", label: "選考管理", icon: KanbanSquare },
  { href: "/calendar", label: "カレンダー・タスク", icon: CalendarDays },
  { href: "/assistant", label: "AIアシスタント・分析", icon: Sparkles },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

function NavList({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-0.5 px-2">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} onClick={onNavigate}
          className={cx("flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] transition-colors",
            isActive(path, n.href) ? "bg-navy-800 font-medium text-white" : "text-slate-600 hover:bg-navy-50 hover:text-ink")}>
          <n.icon className="size-4 shrink-0" aria-hidden />
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

function ModeBadge() {
  const { mode } = useSession();
  return mode === "cloud" ? (
    <Badge tone="green" title="Supabase に保存・複数端末で同期"><Cloud className="size-3" />クラウド同期</Badge>
  ) : (
    <Badge tone="amber" title="このブラウザ内にのみ保存されます"><HardDrive className="size-3" />ローカル保存</Badge>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data } = useQuery("notifications", (r) => r.list("notifications", { order: { column: "created_at", ascending: false }, limit: 30 }));
  const unread = (data ?? []).filter((n) => !n.read).length;
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const markAll = async () => {
    for (const n of (data ?? []).filter((x) => !x.read)) await getRepo().update("notifications", n.id, { read: true });
  };
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={`通知 ${unread}件未読`} onClick={() => setOpen((o) => !o)} className="relative rounded-md p-2 text-muted hover:bg-navy-50 hover:text-ink">
        <Bell className="size-[18px]" />
        {unread > 0 && <span className="absolute top-1 right-1 min-w-4 rounded-full bg-red-600 px-1 text-[10px] leading-4 font-semibold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-[min(22rem,calc(100vw-1.5rem))] rounded-lg border border-line bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="text-sm font-semibold">通知</span>
            {unread > 0 && <button type="button" onClick={markAll} className="text-xs text-navy-600 hover:underline">すべて既読にする</button>}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {(data ?? []).length === 0 && <li className="px-3 py-6 text-center text-xs text-muted">通知はありません</li>}
            {(data ?? []).map((n) => (
              <li key={n.id} className={cx("border-b border-line last:border-0", !n.read && "bg-navy-50/60")}>
                <Link href={n.link || "#"} onClick={() => { setOpen(false); if (!n.read) void getRepo().update("notifications", n.id, { read: true }); }} className="block px-3 py-2 hover:bg-navy-50">
                  <div className="text-[13px] font-medium text-ink">{n.title}</div>
                  {n.body && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{n.body}</div>}
                  <div className="mt-0.5 text-[11px] text-slate-400">{dateJa(n.created_at, true)}</div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { email, mode, signOut } = useSession();
  const current = NAV.find((n) => isActive(path, n.href))?.label ?? (path.startsWith("/settings") ? "設定" : "");

  const footer = (onNav?: () => void) => (
    <div className="mt-auto border-t border-line px-2 py-3">
      <Link href="/settings" onClick={onNav} className={cx("flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px]", path.startsWith("/settings") ? "bg-navy-800 text-white" : "text-slate-600 hover:bg-navy-50")}>
        <Settings className="size-4" />設定・データ管理
      </Link>
      <div className="mt-2 px-2.5"><ModeBadge /></div>
      {mode === "cloud" && (
        <div className="mt-2 flex items-center justify-between gap-2 px-2.5 text-xs text-muted">
          <span className="truncate">{email}</span>
          <button type="button" onClick={signOut} className="flex items-center gap-1 hover:text-ink" aria-label="ログアウト"><LogOut className="size-3.5" />ログアウト</button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-60">
      {/* PC: 固定サイドバー */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-white lg:flex">
        <Link href="/" className="flex h-14 items-center gap-2 px-5">
          <span className="grid size-7 place-items-center rounded-md bg-navy-800 text-[11px] font-bold text-white">CO</span>
          <span className="text-[15px] font-semibold tracking-wide text-navy-900">{APP_NAME}</span>
        </Link>
        <div className="px-5 pb-3 text-[11px] text-muted">2029年卒 就職活動</div>
        <NavList path={path} />
        {footer()}
      </aside>

      {/* スマホ: ドロワー */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between px-4">
              <span className="text-[15px] font-semibold text-navy-900">{APP_NAME}</span>
              <button type="button" onClick={() => setOpen(false)} aria-label="メニューを閉じる" className="rounded p-1.5 hover:bg-navy-50"><X className="size-5" /></button>
            </div>
            <NavList path={path} onNavigate={() => setOpen(false)} />
            {footer(() => setOpen(false))}
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-white/95 px-3 backdrop-blur sm:px-6">
        <button type="button" className="rounded-md p-2 text-muted hover:bg-navy-50 lg:hidden" onClick={() => setOpen(true)} aria-label="メニューを開く">
          <Menu className="size-5" />
        </button>
        <div className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{current}</div>
        <div className="hidden sm:block lg:hidden"><ModeBadge /></div>
        <Notifications />
      </header>
      <main className="mx-auto w-full max-w-[1280px] px-3 py-5 sm:px-6 sm:py-6">{children}</main>
    </div>
  );
}
