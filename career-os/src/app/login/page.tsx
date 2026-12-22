"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { Button, Field, Input, Notice, ErrorBox } from "@/components/ui";
import { APP_NAME } from "@/lib/constants";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState("/");

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const n = p.get("next");
    if (n && n.startsWith("/") && !n.startsWith("//")) setNext(n);
    if (p.get("error") === "not_allowed") setError("このアカウントは利用を許可されていません（ALLOWED_EMAILS）");
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await getBrowserSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setPending(false);
    if (error) {
      setError(error.message === "Invalid login credentials" ? "メールアドレスまたはパスワードが正しくありません" : error.message);
      return;
    }
    location.href = next;
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid size-10 place-items-center rounded-lg bg-navy-800 text-sm font-bold text-white">CO</div>
          <h1 className="text-lg font-semibold text-navy-900">{APP_NAME}</h1>
          <p className="mt-1 text-xs text-muted">個人専用の就職活動プラットフォーム</p>
        </div>
        <div className="rounded-lg border border-line bg-white p-6">
          {!isSupabaseConfigured ? (
            <div className="space-y-3">
              <Notice tone="amber">
                Supabase が未設定のため、ログインなしの「ローカルモード」で動作しています。データはこのブラウザ内にのみ保存されます。
              </Notice>
              <Link href="/" className="block"><Button variant="primary" className="w-full">ローカルモードで開く</Button></Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Field label="メールアドレス">
                <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="パスワード">
                <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              <ErrorBox error={error} />
              <Button type="submit" variant="primary" className="w-full" loading={pending}>ログイン</Button>
              <p className="text-[11px] leading-relaxed text-muted">
                一般公開のユーザー登録はありません。アカウントは Supabase ダッシュボードで本人が作成します（README 参照）。
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
