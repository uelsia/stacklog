import { NextRequest, NextResponse } from 'next/server'
import { enrichMissingGameData, type EnrichResult } from '@/lib/services/hltbEnrichment'

/** /api/sync/hltb-enrich の成功レスポンス型 */
type EnrichApiResponse =
  | { success: true; result: EnrichResult }
  | { success: false; error: string }

/**
 * HLTB クリア時間が未設定のゲームを DB から取得し、
 * HLTB API を使ってデータを補完する。
 *
 * 想定用途:
 *  - Vercel Cron Job: `vercel.json` に cron 設定を追加して定期実行する
 *  - 手動実行: curl 等で直接叩いてオンデマンドで補完する
 *
 * Query Parameters:
 *  - limit (optional, default=20): 1回の実行で処理するゲームの最大件数
 *    1件あたり約1秒かかるため、タイムアウトを考慮して設定すること。
 *    Vercel Hobby プランでは関数タイムアウトが10秒のため limit=8 程度が上限。
 *    Pro プランでは最大60秒（limit=55 程度）。
 */
export async function GET(request: NextRequest): Promise<NextResponse<EnrichApiResponse>> {
  console.log('[/api/sync/hltb-enrich] GET called')

  // ── limit パラメータ解析 ──────────────────────────────────
  const rawLimit = request.nextUrl.searchParams.get('limit')
  let limit = 20

  if (rawLimit !== null) {
    const parsed = parseInt(rawLimit, 10)
    if (isNaN(parsed) || parsed < 1) {
      return NextResponse.json(
        { success: false, error: 'limit must be a positive integer.' },
        { status: 400 }
      )
    }
    limit = parsed
  }

  console.log(`[/api/sync/hltb-enrich] Starting enrichment with limit=${limit}`)

  // ── エンリッチメント実行 ──────────────────────────────────
  // 同期処理のため await する（完了を待ってからレスポンス）。
  // 1件ごとに 1 秒待機するため limit=20 なら約 20 秒かかる。
  // Vercel Cron では maxDuration を考慮した limit 設定が必要。
  let result: EnrichResult
  try {
    result = await enrichMissingGameData(limit)
  } catch (err) {
    console.error('[/api/sync/hltb-enrich] Unexpected error:', err)
    return NextResponse.json(
      { success: false, error: 'Internal server error during HLTB enrichment.' },
      { status: 500 }
    )
  }

  console.log(
    `[/api/sync/hltb-enrich] Complete: ` +
    `processed=${result.processed}, enriched=${result.enriched}, ` +
    `notFound=${result.notFound}, errors=${result.errors}`
  )

  return NextResponse.json({ success: true, result })
}
