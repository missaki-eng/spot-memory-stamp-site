"use client";
// クラウドモード: Supabase (PostgreSQL + RLS) に保存する。複数端末で同期される。
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanySearchHit, CompanySearchParams, TableName } from "../types";
import { companyNameKey } from "../defaults";
import { getBrowserSupabase } from "../supabase/client";
import type { ListOptions, NewRow, Repo, Row } from "./types";
import { RepoError } from "./types";

const BUCKET = "documents";

function clean(row: Record<string, unknown>) {
  // owner_id は DB 側で auth.uid() が入る。生成列 name_key は書き込めない。
  const { owner_id: _o, name_key: _n, ...rest } = row;
  void _o; void _n;
  return rest;
}

function fail(error: { message: string; code?: string } | null): never {
  const msg = error?.message ?? "不明なエラー";
  if (error?.code === "23505") throw new RepoError("同じデータがすでに登録されています", "23505");
  throw new RepoError(msg, error?.code);
}

export class CloudRepo implements Repo {
  mode = "cloud" as const;
  private sb: SupabaseClient;
  constructor() {
    this.sb = getBrowserSupabase();
  }

  async list<T extends TableName>(t: T, opts: ListOptions = {}): Promise<Row<T>[]> {
    // 1000 件ずつページングして全件取得 (PostgREST の既定上限対策)
    const out: Row<T>[] = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
      let q = this.sb.from(t).select("*");
      for (const [k, v] of Object.entries(opts.eq ?? {})) q = v === null ? q.is(k, null) : q.eq(k, v);
      if (opts.in) q = q.in(opts.in.column, opts.in.values);
      if (opts.order) q = q.order(opts.order.column, { ascending: opts.order.ascending ?? true, nullsFirst: false });
      else q = q.order("id");
      const to = opts.limit ? Math.min(from + page, opts.limit) - 1 : from + page - 1;
      const { data, error } = await q.range(from, to);
      if (error) fail(error);
      out.push(...((data ?? []) as Row<T>[]));
      if (!data || data.length < page || (opts.limit && out.length >= opts.limit)) break;
    }
    return out;
  }

  async get<T extends TableName>(t: T, id: string): Promise<Row<T> | null> {
    const { data, error } = await this.sb.from(t).select("*").eq("id", id).maybeSingle();
    if (error) fail(error);
    return (data as Row<T>) ?? null;
  }

  async insert<T extends TableName>(t: T, row: NewRow<T>): Promise<Row<T>> {
    const { data, error } = await this.sb.from(t).insert(clean(row as Record<string, unknown>)).select().single();
    if (error) fail(error);
    return data as Row<T>;
  }

  async insertMany<T extends TableName>(t: T, rows: NewRow<T>[]): Promise<Row<T>[]> {
    const out: Row<T>[] = [];
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500).map((r) => clean(r as Record<string, unknown>));
      const { data, error } = await this.sb.from(t).insert(chunk).select();
      if (error) fail(error);
      out.push(...((data ?? []) as Row<T>[]));
    }
    return out;
  }

  async update<T extends TableName>(t: T, id: string, patch: NewRow<T>): Promise<Row<T>> {
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = clean(patch as Record<string, unknown>);
    void _id; void _c; void _u;
    const { data, error } = await this.sb.from(t).update(rest).eq("id", id).select().single();
    if (error) fail(error);
    return data as Row<T>;
  }

  async remove<T extends TableName>(t: T, id: string): Promise<void> {
    const { error } = await this.sb.from(t).delete().eq("id", id);
    if (error) fail(error);
  }

  async removeWhere<T extends TableName>(t: T, eq: Record<string, string | number | boolean>): Promise<void> {
    let q = this.sb.from(t).delete();
    for (const [k, v] of Object.entries(eq)) q = q.eq(k, v);
    const { error } = await q;
    if (error) fail(error);
  }

  async findCompany(name: string, cn?: string | null) {
    if (cn) {
      const { data, error } = await this.sb.from("companies").select("*").eq("corporate_number", cn).maybeSingle();
      if (error) fail(error);
      if (data) return data as Row<"companies">;
    }
    const { data, error } = await this.sb.from("companies").select("*").eq("name_key", companyNameKey(name)).limit(1);
    if (error) fail(error);
    return ((data ?? [])[0] as Row<"companies">) ?? null;
  }

  async searchCompanies(p: CompanySearchParams) {
    const { data, error } = await this.sb.rpc("search_companies", { p });
    if (error) fail(error);
    const rows = (data ?? []) as {
      company: Row<"companies">; industry_ids: string[]; recruitment: Row<"recruitment"> | null;
      financial: Row<"company_financials"> | null; saved: Row<"saved_companies"> | null; score: number; total: number;
    }[];
    const hits: CompanySearchHit[] = rows.map((r) => ({
      company: r.company,
      industryIds: r.industry_ids ?? [],
      recruitment: r.recruitment,
      latestFinancial: r.financial,
      saved: r.saved,
      score: r.score,
      reasons: [],
    }));
    return { hits, total: rows[0]?.total ?? 0 };
  }

  async userId() {
    const { data } = await this.sb.auth.getUser();
    return data.user?.id ?? null;
  }

  async uploadFile(path: string, file: File): Promise<string> {
    const uid = await this.userId();
    if (!uid) throw new RepoError("ログインが必要です");
    const full = `${uid}/${path}`;
    const { error } = await this.sb.storage.from(BUCKET).upload(full, file, { upsert: false, contentType: file.type });
    if (error) throw new RepoError(`ファイルのアップロードに失敗しました: ${error.message}`);
    return full;
  }

  async getFileUrl(path: string) {
    const { data, error } = await this.sb.storage.from(BUCKET).createSignedUrl(path, 60 * 10);
    if (error) return null;
    return data.signedUrl;
  }

  async deleteFile(path: string) {
    await this.sb.storage.from(BUCKET).remove([path]);
  }
}
