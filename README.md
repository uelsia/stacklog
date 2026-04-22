# StackLog

Steam ライブラリと [HowLongToBeat](https://howlongtobeat.com) のクリア想定時間を統合し、
**「積みゲーの消化状況」を可視化するダッシュボード** です。
未プレイかつ短時間でクリアできる 1 本を自動で提案することで、積み崩しを後押しします。

> ポートフォリオ用のプロジェクトです。Steam 認証は未実装で、現状は SteamID64 を直接入力する運用。

---

## 主な機能

- **Steam ライブラリ同期** — SteamID64 を入力すると Steam Web API (`GetOwnedGames`) から所持ゲームを一括取得し、Supabase (Postgres) に保存。
- **HLTB クリア時間の自動補完** — 保存済みタイトルに対して HowLongToBeat の非公式エンドポイントを叩き、`Main / Main+Extra / Completionist` のクリア時間を DB に反映する定期ジョブ。
- **プレイステータス管理** — `Unplayed / Playing / Backlog / Completed / Dropped` の 5 状態を楽観的 UI で更新。通信失敗時は自動ロールバック。
- **Next Play 提案** — 未プレイかつ HLTB が最短のタイトルを 1 件ピックアップして提示。
- **フィルタ & ソート** — ステータス別 / HLTB 時間帯（≤5h, ≤10h, >10h）でフィルタ、Quick Win（残りクリア時間昇順）/ Most Played でソート。
- **統計** — Backlog Hours（未消化合計時間）、Total Games、Completion Rate。

---

## 技術スタック

| 種別 | 採用技術 |
|---|---|
| フレームワーク | Next.js 16 (App Router, Server Components, `after()`) |
| 言語 | TypeScript, React 19 |
| UI | Tailwind CSS v4, shadcn/ui, Radix UI, Lucide |
| DB | PostgreSQL (Supabase) + Prisma 7 (`@prisma/adapter-pg`) |
| 外部 API | Steam Web API, Steam Store API, HowLongToBeat (非公式) |

---

## アーキテクチャの要点

- **画像 CDN の新旧混在に対応** — Steam は 2024〜25 年にかけて一部タイトルの画像 URL 形式を変更（ハッシュ付き新形式）。`/api/steam/image/[appId]` を Store API 経由のサーバーサイドプロキシとして実装し、DB にも正しい URL を書き戻すことで次回以降の直リン配信を可能にした。
- **DB 同期の非同期化** — Steam ライブラリ同期は、API レスポンスを即返したあと `next/server` の `after()` で DB 書き込みを継続。Vercel 等のサーバーレス環境でも確実に最後まで実行される（素の fire-and-forget と異なる）。
- **HLTB トークンの自動管理** — HLTB の `/api/finder` は `x-auth-token` を要求するため、`/api/finder/init` から取得 → プロセス内キャッシュ → 403 時に 1 回だけリトライ、という堅牢な再取得ロジックをクライアント側 (`lib/hltb-client.ts`) に実装。
- **Prisma Accelerate / PgBouncer 対応** — `@prisma/adapter-pg` を使う構成に合わせ、`DATABASE_URL` から `pgbouncer=true` クエリパラメータを実行時に除去して接続不安定を回避。

---

## 現状の制約（未完 / 意図的な省略）

- **認証未実装**: SteamID64 をクエリ文字列で指定する前提。実運用では Steam OpenID 認証を追加する必要がある。
- **同一 SteamID の共有**: 認証がないため `/api/user-games/[id]` に認可チェックが無く、UUID を知っているユーザーは任意のレコードを更新できる状態（PoC 段階の割り切り）。
- **HLTB 定期実行の自動化**: `/api/sync/hltb-enrich` は手動 / Vercel Cron 設定を想定しているが、`vercel.json` の定義はリポジトリに未同梱。
- **テスト**: ユニットテスト / E2E は未整備。

---

## ローカル実行

```bash
# 依存解決
npm install

# .env.example を参考に .env を用意
#   DATABASE_URL / DIRECT_URL : Supabase (Pooler + Direct)
#   STEAM_API_KEY             : https://steamcommunity.com/dev/apikey

# Prisma マイグレーション
npx prisma migrate dev

# 開発サーバー
npm run dev
```

ブラウザで <http://localhost:3000> を開き、ダッシュボードから SteamID64 を入力して Sync を押下。

---

## ディレクトリ構成（抜粋）

```
app/
  api/
    steam/games/          Steam ライブラリ取得 + DB 同期トリガ
    steam/image/[appId]/  Store API 経由の画像プロキシ
    hltb/                 単発 HLTB 検索 API
    sync/hltb-enrich/     HLTB バックフィルジョブ
    user-games/[id]/      UserGame ステータス更新 (PATCH)
  dashboard/              サーバーコンポーネントで DB 読み → クライアントで操作
components/
  dashboard/              ダッシュボード専用 UI（Header / Grid / Card / Filter 等）
  ui/                     shadcn/ui の基礎コンポーネント
lib/
  hltb-client.ts          HLTB 非公式 API クライアント（トークン管理）
  steam-store.ts          Steam Store API バッチ取得ユーティリティ
  services/
    steamSync.ts          Game / UserGame の upsert ロジック
    hltbEnrichment.ts     HLTB バックフィル本体
prisma/
  schema.prisma           User / Game / UserGame の 3 モデル
docs/
  api/hltb.md             HLTB エンドポイントの仕様書
```
