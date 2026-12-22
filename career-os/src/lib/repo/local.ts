"use client";
// ローカルモード: Supabase 未設定時に、ブラウザの IndexedDB にデータを保存する。
// 端末間の同期はできないが、すべての機能を試せる。DB の一意制約・カスケード削除を最低限再現する。
import type { CompanySearchParams, TableName } from "../types";
import { ALL_TABLES } from "../types";
import { HAS_UPDATED_AT, TABLE_DEFAULTS, companyNameKey } from "../defaults";
import { searchLocal } from "../search";
import type { ListOptions, NewRow, Repo, Row } from "./types";
import { RepoError } from "./types";

const DB_NAME = "my-career-os";
const STORE = "tables";
const LOCAL_OWNER = "local-user";

type AnyRow = Record<string, unknown> & { id: string };

// 一意制約 (DB と同じ)
const UNIQUE: Partial<Record<TableName, string[][]>> = {
  company_industries: [["company_id", "industry_id"]],
  recruitment: [["company_id", "graduation_year"]],
  company_financials: [["company_id", "fiscal_year"]],
  company_relations: [["company_id", "related_name", "relation_type"]],
  saved_companies: [["company_id"]],
  selection_statuses: [["key"]],
  applications: [["company_id"]],
  user_settings: [["owner_id"]],
};

// 外部キー: 親を消したときの挙動
const FK: { table: TableName; column: string; parent: TableName; onDelete: "cascade" | "set null" }[] = [
  ...(["company_industries", "sources", "recruitment", "company_financials", "company_research",
    "company_relations", "saved_companies", "notes", "applications", "selection_events", "documents",
    "notifications"] as TableName[]).map((t) => ({ table: t, column: "company_id", parent: "companies" as TableName, onDelete: "cascade" as const })),
  { table: "company_relations", column: "related_company_id", parent: "companies", onDelete: "set null" },
  { table: "tasks", column: "company_id", parent: "companies", onDelete: "set null" },
  { table: "calendar_events", column: "company_id", parent: "companies", onDelete: "set null" },
  { table: "selection_events", column: "application_id", parent: "applications", onDelete: "cascade" },
  { table: "documents", column: "application_id", parent: "applications", onDelete: "set null" },
  { table: "calendar_events", column: "selection_event_id", parent: "selection_events", onDelete: "set null" },
  { table: "recruitment", column: "source_id", parent: "sources", onDelete: "set null" },
  { table: "company_financials", column: "source_id", parent: "sources", onDelete: "set null" },
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function uuid() {
  return crypto.randomUUID();
}

export class LocalRepo implements Repo {
  mode = "local" as const;
  private data: Partial<Record<TableName, AnyRow[]>> = {};
  private loaded: Promise<void> | null = null;
  private db: IDBDatabase | null = null;
  private dirty = new Set<TableName>();
  private pendingFlush: Promise<void> | null = null;

  private load() {
    if (!this.loaded) {
      this.loaded = (async () => {
        this.db = await openDb();
        await new Promise<void>((resolve, reject) => {
          const tx = this.db!.transaction(STORE, "readonly");
          const st = tx.objectStore(STORE);
          let pending = ALL_TABLES.length;
          for (const t of ALL_TABLES) {
            const r = st.get(t);
            r.onsuccess = () => {
              this.data[t] = (r.result as AnyRow[] | undefined) ?? [];
              if (--pending === 0) resolve();
            };
            r.onerror = () => reject(r.error);
          }
        });
      })();
    }
    return this.loaded;
  }

  private rows(t: TableName): AnyRow[] {
    return (this.data[t] ??= []);
  }

  /** 変更をマークし、同じタスク内の変更をまとめて IndexedDB に書き込む。書き込み完了で resolve */
  private touch(t: TableName): Promise<void> {
    this.dirty.add(t);
    this.pendingFlush ??= Promise.resolve().then(() => {
      this.pendingFlush = null;
      return this.flush();
    });
    return this.pendingFlush;
  }

  async flush() {
    if (!this.db || this.dirty.size === 0) return;
    const tables = [...this.dirty];
    this.dirty.clear();
    await new Promise<void>((resolve, reject) => {
      const tx = this.db!.transaction(STORE, "readwrite");
      for (const t of tables) tx.objectStore(STORE).put(this.rows(t), t);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private checkUnique(t: TableName, row: AnyRow, ignoreId?: string) {
    const rows = this.rows(t);
    for (const cols of UNIQUE[t] ?? []) {
      if (cols.some((c) => row[c] == null)) continue;
      if (rows.some((r) => r.id !== ignoreId && cols.every((c) => r[c] === row[c]))) {
        throw new RepoError(`重複しています (${t}: ${cols.join(", ")})`, "23505");
      }
    }
    if (t === "companies") {
      const cn = row.corporate_number as string | null;
      const key = companyNameKey(String(row.name ?? ""));
      const dup = rows.some((r) =>
        r.id !== ignoreId &&
        (cn ? r.corporate_number === cn : !r.corporate_number && companyNameKey(String(r.name)) === key));
      if (dup) throw new RepoError("同じ企業がすでに登録されています", "23505");
    }
  }

  private prepare<T extends TableName>(t: T, row: NewRow<T>): AnyRow {
    const now = new Date().toISOString();
    const base: AnyRow = {
      ...(structuredClone(TABLE_DEFAULTS[t]) as Record<string, unknown>),
      ...(row as Record<string, unknown>),
      id: (row as AnyRow).id ?? uuid(),
      owner_id: LOCAL_OWNER,
    };
    base.created_at ??= now;
    if (HAS_UPDATED_AT.has(t)) base.updated_at ??= now;
    return base;
  }

  async list<T extends TableName>(t: T, opts: ListOptions = {}): Promise<Row<T>[]> {
    await this.load();
    let rows = this.rows(t);
    if (opts.eq) {
      const eq = Object.entries(opts.eq);
      rows = rows.filter((r) => eq.every(([k, v]) => (r[k] ?? null) === v));
    }
    if (opts.in) {
      const set = new Set(opts.in.values);
      rows = rows.filter((r) => set.has(r[opts.in!.column] as string));
    }
    if (opts.order) {
      const { column, ascending = true } = opts.order;
      rows = [...rows].sort((a, b) => {
        const x = a[column] as string | number | null, y = b[column] as string | number | null;
        if (x == null && y == null) return 0;
        if (x == null) return 1;
        if (y == null) return -1;
        return (x < y ? -1 : x > y ? 1 : 0) * (ascending ? 1 : -1);
      });
    }
    if (opts.limit) rows = rows.slice(0, opts.limit);
    return structuredClone(rows) as unknown as Row<T>[];
  }

  async get<T extends TableName>(t: T, id: string): Promise<Row<T> | null> {
    await this.load();
    const r = this.rows(t).find((x) => x.id === id);
    return r ? (structuredClone(r) as unknown as Row<T>) : null;
  }

  async insert<T extends TableName>(t: T, row: NewRow<T>): Promise<Row<T>> {
    return (await this.insertMany(t, [row]))[0];
  }

  async insertMany<T extends TableName>(t: T, rows: NewRow<T>[]): Promise<Row<T>[]> {
    await this.load();
    const prepared = rows.map((r) => this.prepare(t, r));
    const target = this.rows(t);
    const added: AnyRow[] = [];
    try {
      for (const p of prepared) {
        this.checkUnique(t, p);
        target.push(p);
        added.push(p);
      }
    } catch (e) {
      // DB と同じく全件ロールバック
      this.data[t] = target.filter((r) => !added.includes(r));
      throw e;
    }
    await this.touch(t);
    return structuredClone(prepared) as unknown as Row<T>[];
  }

  async update<T extends TableName>(t: T, id: string, patch: NewRow<T>): Promise<Row<T>> {
    await this.load();
    const rows = this.rows(t);
    const i = rows.findIndex((r) => r.id === id);
    if (i < 0) throw new RepoError("対象のデータが見つかりません", "PGRST116");
    const next: AnyRow = { ...rows[i], ...(patch as Record<string, unknown>), id, owner_id: LOCAL_OWNER };
    if (HAS_UPDATED_AT.has(t)) next.updated_at = new Date().toISOString();
    this.checkUnique(t, next, id);
    rows[i] = next;
    await this.touch(t);
    return structuredClone(next) as unknown as Row<T>;
  }

  private cascade(parent: TableName, ids: Set<string>) {
    for (const fk of FK.filter((f) => f.parent === parent)) {
      const rows = this.rows(fk.table);
      if (fk.onDelete === "cascade") {
        const removed = rows.filter((r) => ids.has(r[fk.column] as string));
        if (!removed.length) continue;
        this.data[fk.table] = rows.filter((r) => !ids.has(r[fk.column] as string));
        void this.touch(fk.table);
        this.cascade(fk.table, new Set(removed.map((r) => r.id)));
      } else {
        let changed = false;
        for (const r of rows) if (ids.has(r[fk.column] as string)) { r[fk.column] = null; changed = true; }
        if (changed) void this.touch(fk.table);
      }
    }
  }

  async remove<T extends TableName>(t: T, id: string): Promise<void> {
    await this.load();
    this.data[t] = this.rows(t).filter((r) => r.id !== id);
    this.cascade(t, new Set([id]));
    await this.touch(t);
  }

  async removeWhere<T extends TableName>(t: T, eq: Record<string, string | number | boolean>): Promise<void> {
    await this.load();
    const e = Object.entries(eq);
    const gone = this.rows(t).filter((r) => e.every(([k, v]) => r[k] === v));
    if (!gone.length) return;
    const ids = new Set(gone.map((r) => r.id));
    this.data[t] = this.rows(t).filter((r) => !ids.has(r.id));
    this.cascade(t, ids);
    await this.touch(t);
  }

  async findCompany(name: string, cn?: string | null) {
    await this.load();
    const rows = this.rows("companies");
    const key = companyNameKey(name);
    const hit =
      (cn && rows.find((r) => r.corporate_number === cn)) ||
      rows.find((r) => companyNameKey(String(r.name)) === key);
    return hit ? (structuredClone(hit) as unknown as Row<"companies">) : null;
  }

  async searchCompanies(p: CompanySearchParams) {
    await this.load();
    return searchLocal(
      {
        companies: this.rows("companies") as unknown as Row<"companies">[],
        company_industries: this.rows("company_industries") as unknown as Row<"company_industries">[],
        recruitment: this.rows("recruitment") as unknown as Row<"recruitment">[],
        company_financials: this.rows("company_financials") as unknown as Row<"company_financials">[],
        saved_companies: this.rows("saved_companies") as unknown as Row<"saved_companies">[],
      },
      p,
    );
  }

  // ファイルは IndexedDB に Blob として保存する
  async uploadFile(path: string, file: File): Promise<string> {
    await this.load();
    if (file.size > 10 * 1024 * 1024) throw new RepoError("ローカルモードでは 10MB までのファイルのみ保存できます");
    await new Promise<void>((resolve, reject) => {
      const tx = this.db!.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(file, `file:${path}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return path;
  }

  async getFileUrl(path: string): Promise<string | null> {
    await this.load();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const r = this.db!.transaction(STORE, "readonly").objectStore(STORE).get(`file:${path}`);
      r.onsuccess = () => resolve(r.result as Blob | undefined);
      r.onerror = () => reject(r.error);
    });
    return blob ? URL.createObjectURL(blob) : null;
  }

  async deleteFile(path: string): Promise<void> {
    await this.load();
    await new Promise<void>((resolve, reject) => {
      const tx = this.db!.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(`file:${path}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async userId() {
    return LOCAL_OWNER;
  }
}
