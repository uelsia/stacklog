// HLTB APIエンドポイント向けのレスポンス型定義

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
