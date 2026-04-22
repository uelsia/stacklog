import { prisma } from '@/lib/prisma'
import { searchHltb, type HltbEntry } from '@/lib/hltb-client'
import type { Prisma } from '@prisma/client'

// ─── 型定義 ─────────────────────────────────────────────────

/** enrichMissingGameData の実行結果 */
export type EnrichResult = {
  processed: number   // 処理を試みた件数
  enriched: number    // HLTB データを書き込めた件数
  notFound: number    // 検索結果 0 件（hltbLastSyncedAt は更新済み）
  errors: number      // 例外が発生した件数
}

// ─── 定数 ────────────────────────────────────────────────────

/**
 * 一定期間内に同期済みのゲームは再度 HLTB を叩かない。
 * 「見つからないゲーム」の無限再試行を防ぐ。
 * 単位: 日
 */
const SKIP_IF_SYNCED_WITHIN_DAYS = 7

/** リクエスト間隔（ms）。HLTB のレート制限を回避するため逐次処理を強制する */
const REQUEST_INTERVAL_MS = 1000

// ─── ユーティリティ ──────────────────────────────────────────

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms))

/** Hours → Minutes 変換 */
const hoursToMinutes = (hours: number): number => Math.round(hours * 60)

/**
 * 複数の HLTB 候補から最良マッチを選ぶ。
 * タイトル完全一致を優先し、同率なら similarity（類似度）最大を採用する。
 */
function pickBestMatch(entries: HltbEntry[], query: string): HltbEntry {
  const normalized = query.toLowerCase().trim()
  const exactMatch = entries.find((e) => e.name.toLowerCase().trim() === normalized)
  if (exactMatch) return exactMatch
  return entries.reduce((best, cur) => (cur.similarity > best.similarity ? cur : best))
}

// ─── メイン関数 ──────────────────────────────────────────────

/**
 * DB の Game テーブルで hltbMain が未設定のゲームを最大 limit 件取得し、
 * HLTB API を 1 秒間隔で順次叩いてクリア時間データを補完する。
 *
 * 処理対象の絞り込み条件:
 *  1. hltbMain IS NULL  （まだクリア時間データが無い）
 *  2. hltbLastSyncedAt IS NULL
 *     OR hltbLastSyncedAt < (現在 - SKIP_IF_SYNCED_WITHIN_DAYS)
 *     （短期間に同じゲームを繰り返し検索しないためのクールダウン）
 *
 * 検索結果 0 件でも hltbLastSyncedAt を更新することで、
 * 次回実行時に再度無駄な検索をしない。
 *
 * @param limit 1 回の実行で処理するゲームの最大件数（デフォルト: 20）
 */
export async function enrichMissingGameData(limit = 20): Promise<EnrichResult> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - SKIP_IF_SYNCED_WITHIN_DAYS)

  // ── 対象ゲームの取得 ──────────────────────────────────────
  const games = await prisma.game.findMany({
    where: {
      hltbMain: null,
      OR: [
        { hltbLastSyncedAt: null },
        { hltbLastSyncedAt: { lt: cutoffDate } },
      ],
    },
    select: {
      appId: true,
      title: true,
    },
    take: limit,
    orderBy: { hltbLastSyncedAt: 'asc' }, // 最も古いものから順に処理
  })

  console.log(
    `[hltbEnrichment] Start: target=${games.length} games ` +
    `(limit=${limit}, cooldown=${SKIP_IF_SYNCED_WITHIN_DAYS}d)`
  )

  const result: EnrichResult = {
    processed: 0,
    enriched: 0,
    notFound: 0,
    errors: 0,
  }

  // ── 逐次処理（for...of + 1秒 delay）──────────────────────
  // Promise.all は禁止: HLTB のレート制限に引っかかるリスクがあるため。
  for (const game of games) {
    result.processed++

    try {
      const entries = await searchHltb(game.title)

      if (entries.length === 0) {
        // 0件: クリア時間なし（タイトルが存在しない / 無限ゲーム等）
        // hltbLastSyncedAt だけ更新してクールダウンを設定する
        console.log(
          `[hltbEnrichment] NOT_FOUND: appId=${game.appId} ("${game.title}")`
        )
        await prisma.game.update({
          where: { appId: game.appId },
          data: { hltbLastSyncedAt: new Date() },
        })
        result.notFound++
      } else {
        const best = pickBestMatch(entries, game.title)

        // hltbMain が 0 の場合はクリア時間未登録ゲーム（例: DLC や無限ゲーム）
        // 0 のまま書き込むと isEndless 相当の扱いになるが、ここでは値をそのまま保持する
        const updateData: Prisma.GameUpdateInput = {
          hltbMain: hoursToMinutes(best.gameplayMain),
          hltbMainExtra: hoursToMinutes(best.gameplayMainExtra),
          hltbCompletionist: hoursToMinutes(best.gameplayCompletionist),
          hltbLastSyncedAt: new Date(),
        }

        await prisma.game.update({
          where: { appId: game.appId },
          data: updateData,
        })

        console.log(
          `[hltbEnrichment] Enriched: appId=${game.appId} ("${game.title}") ` +
          `→ hltbMatch="${best.name}" (similarity=${best.similarity}), ` +
          `main=${updateData.hltbMain}min, ` +
          `extra=${updateData.hltbMainExtra}min, ` +
          `completionist=${updateData.hltbCompletionist}min`
        )
        result.enriched++
      }
    } catch (err) {
      // 1件の失敗でループを止めない
      console.error(
        `[hltbEnrichment] Error: appId=${game.appId} ("${game.title}"):`,
        err
      )
      result.errors++
    }

    // 最後の1件でなければ次のリクエストまで待機
    if (result.processed < games.length) {
      await delay(REQUEST_INTERVAL_MS)
    }
  }

  console.log(
    `[hltbEnrichment] Done: ` +
    `processed=${result.processed}, ` +
    `enriched=${result.enriched}, ` +
    `notFound=${result.notFound}, ` +
    `errors=${result.errors}`
  )

  return result
}
