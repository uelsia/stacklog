import { prisma } from '@/lib/prisma'
import type { SteamGame } from '@/types/index'

export type SyncResult = {
  userId: string
  synced: number
  errors: number
}

/**
 * Steam API から取得したゲームリストを DB に同期する。
 *
 * 処理の流れ:
 *  1. steamId で User を検索し、なければ新規作成（upsert）
 *  2. 各ゲームについて Game テーブルをマスター upsert
 *  3. 各ゲームについて UserGame テーブルをプレイ時間込みで upsert
 *
 * @param steamId - Steam の 17 桁 ID（User テーブルの steamId と対応）
 * @param games   - route.ts が Steam API から取得済みの SteamGame 配列
 *                  （二重 API コールを避けるため route 側から受け取る）
 * @returns 同期に成功したゲーム数とエラー件数
 */
export async function syncUserGames(
  steamId: string,
  games: SteamGame[]
): Promise<SyncResult> {
  console.log(`[steamSync] Starting sync: steamId=${steamId}, games=${games.length}`)

  // ── Step 1: User を find-or-create ──────────────────────────
  // steamId が一致する User が存在すれば何も更新せず返す。
  // 存在しなければ uuid を自動生成して新規作成する。
  const user = await prisma.user.upsert({
    where: { steamId },
    update: {},
    create: { steamId },
    select: { id: true },
  })
  const userId = user.id
  console.log(`[steamSync] User resolved: userId=${userId}`)

  // ── Step 2 & 3: ゲームを順次 upsert ─────────────────────────
  // 大量ゲームを一気に transaction に詰めるとタイムアウトするため、
  // ゲームごとに個別 try-catch しつつ順次処理する。
  let synced = 0
  let errors = 0

  for (const game of games) {
    try {
      // Step 2: Game テーブル（マスター）
      // appId が既存なら title / imageUrl だけ更新。
      // HLTB 由来フィールド（hltbMain 等）は上書きしない。
      await prisma.game.upsert({
        where: { appId: game.appId },
        update: {
          title: game.name,
          imageUrl: game.iconUrl,
        },
        create: {
          appId: game.appId,
          title: game.name,
          imageUrl: game.iconUrl,
        },
      })

      // Step 3: UserGame テーブル（ユーザー所持情報）
      // [userId, appId] の複合ユニークキーで検索。
      // 既存なら playtimeForever と lastSyncedAt だけ更新し、
      // ユーザーが手動で設定した status / lastPlayedAt は保持する。
      await prisma.userGame.upsert({
        where: {
          userId_appId: { userId, appId: game.appId },
        },
        update: {
          playtimeForever: game.playtimeMinutes,
          lastSyncedAt: new Date(),
        },
        create: {
          userId,
          appId: game.appId,
          playtimeForever: game.playtimeMinutes,
          // status は schema のデフォルト値 UNPLAYED が適用される
        },
      })

      synced++
    } catch (err) {
      console.error(
        `[steamSync] Failed to sync appId=${game.appId} ("${game.name}"):`,
        err
      )
      errors++
    }
  }

  console.log(
    `[steamSync] Done: userId=${userId}, synced=${synced}, errors=${errors}`
  )
  return { userId, synced, errors }
}
