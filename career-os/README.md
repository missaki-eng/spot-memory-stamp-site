# MY CAREER OS

2029年卒向けの、個人専用の就職活動統合管理 Web アプリです。企業探索・業界研究・企業データベース・比較・選考管理・カレンダー/タスク・AI 分析を 1 つにまとめています。

- Next.js 16（App Router）/ React 19 / TypeScript / Tailwind CSS v4
- Supabase（PostgreSQL・Auth・Storage、RLS で本人のデータのみアクセス可）
- OpenAI Responses API（Web 検索 + JSON Schema 構造化出力。サーバー側のみで呼び出し）
- Recharts

## 2 つの動作モード

| モード | 条件 | 保存先 | ログイン |
|---|---|---|---|
| ローカル | Supabase の環境変数が未設定 | ブラウザ内（IndexedDB） | 不要 |
| クラウド | `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` を設定 | Supabase | 必要（メール + パスワード） |

ローカルモードは環境変数なしですぐに試せます。データは「設定 → バックアップ」で JSON に書き出し、クラウドモードで復元すれば移行できます。

## 起動方法

```bash
cd career-os
npm install
cp .env.example .env.local   # 必要なものだけ値を入れる（空でも起動可）
npm run dev                  # http://localhost:3000
```

本番ビルド: `npm run build && npm start`。チェック: `npm run typecheck` / `npm run lint`。

## 環境変数と取得方法

すべて任意です。未設定の機能は画面上で「未設定」と表示され、他の機能は動きます。値は**サーバー側の環境変数**として設定し、`NEXT_PUBLIC_` が付くもの以外はブラウザに送られません。

| 変数 | 用途 | 取得方法 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | クラウド同期・ログイン | supabase.com でプロジェクト作成 → Project Settings → API（anon / publishable キー） |
| `SUPABASE_SERVICE_ROLE_KEY` | 定期チェック（Cron）専用 | 同じ画面の service_role（secret）キー。**サーバー専用** |
| `ALLOWED_EMAILS` | ログイン可能なメールの制限（カンマ区切り） | 自分のメールアドレス |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | AI 調査・AI 探索・業界リサーチ・分析・チャット | platform.openai.com → API keys（従量課金）。モデル既定値 `gpt-5-mini`（Web 検索ツールと Structured Outputs に対応したモデルを指定） |
| `GBIZINFO_API_TOKEN` | 公的DB検索（gBizINFO・経済産業省） | info.gbiz.go.jp の「API 利用申請」（無料） |
| `HOUJIN_BANGOU_APP_ID` | 公的DB検索（国税庁 法人番号システム Web-API） | 国税庁法人番号公表サイトで「アプリケーション ID」を届出（無料・発行まで日数がかかります） |
| `EDINET_API_KEY` | 予約（現バージョンでは未使用） | EDINET の API 利用登録 |
| `CRON_SECRET` | 定期チェックの認証 | 任意の長いランダム文字列（例: `openssl rand -hex 32`） |
| `CRON_MAX_COMPANIES_PER_USER` | 1 回の定期チェックで調べる企業数の上限（既定 5） | — |
| `ALLOW_LOCAL_MODE_AI` | ローカルモードの本番環境で AI API を許可 | 通常は設定しない（公開 URL では第三者に API キーを使われるおそれ） |

## Supabase のセットアップ（クラウドモード）

既存のスタンプラリーサイトとは**別の Supabase プロジェクト**を作ることを推奨します（テーブル名の衝突と権限の混在を避けるため）。

1. Supabase でプロジェクトを作成する。
2. SQL Editor で `supabase/migrations/` の SQL を番号順に実行する（または `npx supabase link` → `npx supabase db push`）。
   - `..._schema.sql`: テーブル・RLS・検索関数
   - `..._industries.sql`: 業界マスタ（83 業界）
   - `..._storage.sql`: 書類用の非公開バケット `documents`
3. Authentication → Users → **Add user** で自分のアカウント（メール + パスワード）を作成する。
4. Authentication → Sign In / Providers で **Allow new users to sign up を OFF** にする（公開登録を無効化）。
5. 環境変数を設定してデプロイし、`/login` からログインする。

業界マスタを編集した場合は `npm run gen:industries` で `..._industries.sql` を再生成できます。

## 定期チェック（任意）

`GET /api/cron/refresh`（ヘッダー `Authorization: Bearer <CRON_SECRET>`）を 1 日 1 回呼び出します。`vercel.json` に Vercel Cron の設定（毎日 06:00 JST）を同梱しています。設定画面で「定期チェック」を「毎日 / 週 1 回」にしたユーザーについて、お気に入り・選考中の企業の採用状況とニュースを AI で確認し、変化の可能性があれば通知します。結果は「未確認」として保存され、企業情報へは自動反映されません。必要な変数: `CRON_SECRET`、`SUPABASE_SERVICE_ROLE_KEY`、`OPENAI_API_KEY`（OpenAI の利用料が発生します）。

## 企業データの取り込み

知名度や広告露出に偏らない探索のため、公的な公開データからの一括取込を用意しています（スクレイピングは行いません）。

- **EDINET コードリスト（金融庁）**: EDINET の「ダウンロード」から ZIP を取得し、`EdinetcodeDlInfo.csv` を「設定 → 企業データの一括取込」で選択。上場・非上場の提出会社約 1 万社を業種付きで登録できます。
- **汎用 CSV**: テンプレートをダウンロードして記入。
- **公的DB検索**: gBizINFO / 法人番号 API で法人名検索し、1 社ずつ登録。

取り込んだ企業の採用状況は「採用情報未確認」から始まります（29 卒採用中と決めつけません）。

## データの扱い

- 事実情報と AI 分析を区別し、各項目に出典 URL・取得日・情報の更新日・出典種別（公式/公的/第三者/AI）・確認状態を持たせています。
- AI の出力のうち出典 URL のない「事実」はサーバー側で「AI 分析（未確認）」に格下げします。出典のない値は企業情報へ反映できません。
- 財務・平均年収などは年度と出典つきでのみ保存します。業界解説文は一般的な解説（出典なし）で、市場規模などの数値は出典付きで取得した場合のみ表示します。
- サンプルデータは「【サンプル】」付きの架空企業で、設定画面から一括削除できます。
- 企業の重複は法人番号（なければ正規化した企業名）で防止しています。

## ディレクトリ構成

```
src/app/(app)/       各画面（ダッシュボード, explore, industries, companies, compare, applications, calendar, assistant, settings）
src/app/api/         サーバー API（ai/*, external/search, cron/refresh, status）
src/lib/repo/        データ層（local: IndexedDB / cloud: Supabase）共通インターフェース
src/lib/services/    業務ロジック（企業・調査・選考・取込・バックアップ・集計）
src/lib/server/      サーバー専用（環境変数・認可・OpenAI 呼び出し）
supabase/migrations/ DB スキーマ・RLS・業界マスタ・Storage
```
