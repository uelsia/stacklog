# API 仕様: GET /api/hltb

HowLongToBeat.com からゲームのクリア時間を取得するエンドポイント。

---

## 概要

| 項目 | 値 |
|---|---|
| メソッド | `GET` |
| パス | `/api/hltb` |
| ファイル | `app/api/hltb/route.ts` |
| 外部依存 | `howlongtobeat.com`（非公式 API スクレイプ） |

---

## リクエスト

### Query Parameters

| パラメータ | 型 | 必須 | 説明 |
|---|---|---|---|
| `title` | `string` | ✅ | 検索するゲームタイトル（例: `Elden Ring`） |

### 例

```
GET /api/hltb?title=Elden+Ring
GET /api/hltb?title=The+Last+of+Us
GET /api/hltb?title=UNDERTALE
```

---

## レスポンス

### 型定義（`types/index.ts`）

```typescript
// 成功時のデータ
type HltbGameData = {
  title: string             // HLTB に登録されたゲーム正式名称
  hltbId: string            // HLTB 内部 ID（数字の文字列）
  imageUrl: string          // ゲーム画像 URL
  mainMinutes: number       // "Main Story" クリア時間（分）
  mainExtraMinutes: number  // "Main + Extra" クリア時間（分）
  completionistMinutes: number // "Completionist" クリア時間（分）
}

// レスポンス全体（discriminated union）
type HltbApiResponse =
  | { success: true;  data: HltbGameData }
  | { success: false; error: string }
```

### 成功時（200）

```json
{
  "success": true,
  "data": {
    "title": "Elden Ring",
    "hltbId": "68151",
    "imageUrl": "https://howlongtobeat.com/games/xxxxxxxx.jpg",
    "mainMinutes": 3240,
    "mainExtraMinutes": 6240,
    "completionistMinutes": 10080
  }
}
```

> 時間の単位: HLTB から返る Hours（整数）を `× 60` して Minutes に変換。

### エラー時

| HTTP ステータス | `success` | `error` の内容 | 発生条件 |
|---|---|---|---|
| `400` | `false` | `"Query parameter \"title\" is required."` | `title` が未指定または空文字 |
| `404` | `false` | `"No results found for \"...\"."` | 検索結果が 0 件 |
| `500` | `false` | `"Failed to fetch data from HowLongToBeat."` | HLTB API 呼び出し失敗 |

#### 400 レスポンス例

```json
{
  "success": false,
  "error": "Query parameter \"title\" is required."
}
```

#### 404 レスポンス例

```json
{
  "success": false,
  "error": "No results found for \"xyz_unknown_game\"."
}
```

---

## curl コマンド

```bash
# 正常系
curl "http://localhost:3000/api/hltb?title=Elden+Ring"

# スペースを含むタイトル
curl "http://localhost:3000/api/hltb?title=The+Last+of+Us"
curl "http://localhost:3000/api/hltb?title=Hollow+Knight"

# 400 エラー確認（title なし）
curl -i "http://localhost:3000/api/hltb"

# jq で整形して確認（jq が必要）
curl -s "http://localhost:3000/api/hltb?title=Elden+Ring" | jq .
```

---

## 内部アーキテクチャ

```
GET /api/hltb?title=...
        │
        ▼
  route.ts: バリデーション
        │  (title 未指定 → 400)
        ▼
  lib/hltb-client.ts: searchHltb(query)
        │
        ├─1. cachedToken がなければ
        │    GET howlongtobeat.com/api/finder/init?t={timestamp}
        │    → { token } をプロセス内キャッシュ
        │
        ├─2. POST howlongtobeat.com/api/finder
        │    Header: x-auth-token: {token}
        │    Body: { searchType, searchTerms, searchPage, size, searchOptions, useCache }
        │
        ├─3. 403 → トークン再取得 → リトライ（1回のみ）
        │
        └─4. data[] を HltbEntry[] に正規化して返却
        │
        ▼
  route.ts: pickBestMatch()
        │  完全一致優先 → なければ similarity 最大
        ▼
  Hours → Minutes 変換（× 60）
        ▼
  JSON レスポンス
```

---

## 注意事項

- HLTB は**公式 API を提供していない**。本実装はサイトの非公式エンドポイントへのアクセスであり、HLTB 側の変更で動作しなくなる可能性がある。
- `howlongtobeat` npm パッケージ (v1.8.0) は廃止エンドポイントを使用して動作しないため、`lib/hltb-client.ts` による独自実装に置き換えている。
- 時間データは HLTB ユーザーの入力集計値であり、目安としての精度にとどまる。
- 検索結果の最適マッチは**完全一致 → 文字類似度（独自スコア）の順**で選択される。

---

## 関連ファイル

| ファイル | 役割 |
|---|---|
| `app/api/hltb/route.ts` | Route Handler（バリデーション・レスポンス整形） |
| `lib/hltb-client.ts` | HLTB API クライアント（トークン管理・HTTP通信） |
| `types/index.ts` | `HltbGameData`, `HltbApiResponse` 型定義 |
