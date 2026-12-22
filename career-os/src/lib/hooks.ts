"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { changeVersion, getRepo, subscribeChanges } from "./repo";
import type { Repo } from "./repo/types";

const cache = new Map<string, unknown>();

export interface QueryState<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
  reload: () => void;
}

/**
 * データ取得フック。key ごとに結果をキャッシュし、データ変更 (repo の書き込み) のたびに再取得する。
 * key に null を渡すと取得しない。
 */
export function useQuery<T>(key: string | null, fn: (repo: Repo) => Promise<T>): QueryState<T> {
  const version = useSyncExternalStore(subscribeChanges, changeVersion, () => 0);
  // 取得結果は「どの key / version / nonce に対する結果か」と一緒に持ち、表示時に現在の key と照合する
  const [res, setRes] = useState<{ token: string; data?: T; error: Error | null } | null>(null);
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });
  const token = `${key}\u0000${version}\u0000${nonce}`;

  useEffect(() => {
    if (!key) return;
    let alive = true;
    fnRef.current(getRepo())
      .then((d) => {
        cache.set(key, d);
        if (alive) setRes({ token, data: d, error: null });
      })
      .catch((e: unknown) => {
        if (alive) setRes({ token, error: e instanceof Error ? e : new Error(String(e)) });
      });
    return () => {
      alive = false;
    };
  }, [key, token]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  if (!key) return { data: undefined, error: null, loading: false, reload };
  const fresh = res?.token === token;
  const sameKey = res?.token.startsWith(`${key}\u0000`);
  const data = (fresh && res.data !== undefined ? res.data : (cache.get(key) as T | undefined)) ?? (sameKey ? res?.data : undefined);
  return { data, error: fresh ? res.error : null, loading: !fresh && !cache.has(key), reload };
}

/** 非同期操作の実行状態 (ボタンのローディング・エラー表示用) */
export function useAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setPending(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [fn],
  );
  return { run, pending, error, setError };
}
