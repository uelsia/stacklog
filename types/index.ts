// API エンドポイント向けのレスポンス型定義

/** /api/hltb の成功時データ */
export type HltbGameData = {
  title: string
  hltbId: string
  imageUrl: string
  /** "Main Story" のクリア時間（分） */
  mainMinutes: number
  /** "Main + Extra" のクリア時間（分） */
  mainExtraMinutes: number
  /** "Completionist" のクリア時間（分） */
  completionistMinutes: number
}

/** /api/hltb のレスポンス全体 */
export type HltbApiResponse =
  | { success: true; data: HltbGameData }
  | { success: false; error: string }

// ─── Steam API ────────────────────────────────────────────

/** /api/steam/games のゲーム1件分のデータ */
export type SteamGame = {
  appId: number
  name: string
  /** Steam に記録されたプレイ時間合計（分） */
  playtimeMinutes: number
  /** ゲームアイコン画像 URL */
  iconUrl: string
}

/** /api/steam/games のレスポンス全体 */
export type SteamGamesApiResponse =
  | { success: true; games: SteamGame[] }
  | { success: false; error: string }
