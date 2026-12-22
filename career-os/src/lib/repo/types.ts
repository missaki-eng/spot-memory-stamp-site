import type { CompanySearchParams, CompanySearchResult, TableMap, TableName } from "../types";

export type Row<T extends TableName> = TableMap[T];
export type NewRow<T extends TableName> = Partial<Row<T>>;

export interface ListOptions {
  eq?: Record<string, string | number | boolean | null>;
  in?: { column: string; values: (string | number)[] };
  order?: { column: string; ascending?: boolean };
  limit?: number;
}

export class RepoError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

export interface Repo {
  mode: "local" | "cloud";
  list<T extends TableName>(table: T, opts?: ListOptions): Promise<Row<T>[]>;
  get<T extends TableName>(table: T, id: string): Promise<Row<T> | null>;
  insert<T extends TableName>(table: T, row: NewRow<T>): Promise<Row<T>>;
  insertMany<T extends TableName>(table: T, rows: NewRow<T>[]): Promise<Row<T>[]>;
  update<T extends TableName>(table: T, id: string, patch: NewRow<T>): Promise<Row<T>>;
  remove<T extends TableName>(table: T, id: string): Promise<void>;
  removeWhere<T extends TableName>(table: T, eq: Record<string, string | number | boolean>): Promise<void>;
  /** 正規化した企業名 / 法人番号で既存企業を探す (重複登録防止) */
  findCompany(name: string, corporateNumber?: string | null): Promise<Row<"companies"> | null>;
  searchCompanies(params: CompanySearchParams): Promise<CompanySearchResult>;
  uploadFile(path: string, file: File): Promise<string>;
  getFileUrl(path: string): Promise<string | null>;
  deleteFile(path: string): Promise<void>;
  userId(): Promise<string | null>;
}
