"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { apiGet, type ServerStatus } from "@/lib/api-client";
import { ToastProvider } from "./ui";

interface Session {
  mode: "local" | "cloud";
  email: string | null;
  ready: boolean;
  status: ServerStatus | null;
  signOut: () => Promise<void>;
}

const Ctx = createContext<Session>({ mode: "local", email: null, ready: false, status: null, signOut: async () => undefined });
export const useSession = () => useContext(Ctx);

export function Providers({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(!isSupabaseConfigured);
  const [status, setStatus] = useState<ServerStatus | null>(null);

  useEffect(() => {
    apiGet<ServerStatus>("/api/status").then(setStatus).catch(() => setStatus(null));
    if (!isSupabaseConfigured) return;
    const sb = getBrowserSupabase();
    sb.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? null);
      setReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => {
      setEmail(s?.user?.email ?? null);
      if (!s && !location.pathname.startsWith("/login")) location.assign(new URL("/login", location.origin));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    if (isSupabaseConfigured) await getBrowserSupabase().auth.signOut();
    location.assign(new URL("/login", location.origin));
  };

  return (
    <Ctx.Provider value={{ mode: isSupabaseConfigured ? "cloud" : "local", email, ready, status, signOut }}>
      <ToastProvider>{children}</ToastProvider>
    </Ctx.Provider>
  );
}
