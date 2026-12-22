"use client";
// データアクセスの入口。すべての書き込みは変更通知を発行し、useQuery が再取得する。
import { isSupabaseConfigured } from "../supabase/config";
import type { TableName } from "../types";
import { CloudRepo } from "./cloud";
import { LocalRepo } from "./local";
import type { Repo } from "./types";

let instance: Repo | null = null;
const listeners = new Set<() => void>();
let version = 0;

export function emitChange() {
  version++;
  listeners.forEach((l) => l());
}
export function subscribeChanges(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function changeVersion() {
  return version;
}

const WRITE_METHODS = new Set(["insert", "insertMany", "update", "remove", "removeWhere"]);

function withEvents(repo: Repo): Repo {
  return new Proxy(repo, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver);
      if (typeof v !== "function") return v;
      if (!WRITE_METHODS.has(String(prop))) return v.bind(target);
      return async (...args: unknown[]) => {
        const res = await v.apply(target, args);
        emitChange();
        return res;
      };
    },
  });
}

export function getRepo(): Repo {
  if (!instance) instance = withEvents(isSupabaseConfigured ? new CloudRepo() : new LocalRepo());
  return instance;
}

export type { Repo, TableName };
export { RepoError } from "./types";
