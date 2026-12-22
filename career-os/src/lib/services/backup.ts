"use client";
import { getRepo } from "../repo";
import type { TableName } from "../types";

// 外部キーの依存順
export const IMPORT_ORDER: TableName[] = [
  "companies", "sources", "company_industries", "recruitment", "company_financials", "company_research",
  "industry_research", "company_relations", "saved_companies", "notes", "selection_statuses", "applications",
  "selection_events", "tasks", "calendar_events", "documents", "company_comparisons", "notifications", "user_settings",
];

export interface BackupFile {
  app: "my-career-os";
  version: 1;
  exported_at: string;
  mode: "local" | "cloud";
  tables: Partial<Record<TableName, Record<string, unknown>[]>>;
}

export async function exportAll(): Promise<BackupFile> {
  const repo = getRepo();
  const tables: BackupFile["tables"] = {};
  for (const t of IMPORT_ORDER) tables[t] = (await repo.list(t)) as unknown as Record<string, unknown>[];
  return { app: "my-career-os", version: 1, exported_at: new Date().toISOString(), mode: repo.mode, tables };
}

export async function importBackup(file: BackupFile, onProgress?: (t: string) => void) {
  if (file?.app !== "my-career-os" || !file.tables) throw new Error("MY CAREER OS のバックアップファイルではありません");
  const repo = getRepo();
  const result: Record<string, { inserted: number; skipped: number; failed: number }> = {};
  for (const t of IMPORT_ORDER) {
    const rows = file.tables[t] ?? [];
    onProgress?.(t);
    const existing = new Set((await repo.list(t)).map((r) => (r as { id: string }).id));
    const fresh = rows
      .filter((r) => !existing.has(String(r.id)))
      .map((r) => {
        const { owner_id: _o, name_key: _k, ...rest } = r;
        void _o; void _k;
        return rest;
      });
    const stat = { inserted: 0, skipped: rows.length - fresh.length, failed: 0 };
    for (let i = 0; i < fresh.length; i += 200) {
      const part = fresh.slice(i, i + 200);
      try {
        await repo.insertMany(t, part as never[]);
        stat.inserted += part.length;
      } catch {
        for (const r of part) {
          try {
            await repo.insert(t, r as never);
            stat.inserted++;
          } catch {
            stat.failed++;
          }
        }
      }
    }
    result[t] = stat;
  }
  return result;
}

export function downloadJson(name: string, data: unknown) {
  downloadBlob(name, new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
}
export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
