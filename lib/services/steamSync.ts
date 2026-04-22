import { prisma } from '@/lib/prisma'
import { batchFetchStoreImages, chunkArray } from '@/lib/steam-store'
import type { SteamGame } from '@/types/index'

export type SyncResult = {
  userId: string
  synced: number
  errors: number
}

const CHUNK_SIZE = 30

/**
 * 1件のゲームについて Game → UserGame の順で upsert する。
 * storeImageUrl が渡された場合はそれを使い、なければ CDN URL（旧形式）にフォールバック。
 */
async function upsertSingleGame(
  userId: string,
  game: SteamGame,
  storeImageUrl: string | null
): Promise<void> {
  // Store API が返す URL を優先（新形式ハッシュ付き URL に対応）。
  // 見つからなかった場合は旧形式 CDN URL を試みる（削除済みアプリ等は後で iconUrl で対処）。
  const imageUrl =
    storeImageUrl ??
    `https://cdn.akamai.steamstatic.com/steam/apps/${game.appId}/header.jpg`

  // Game マスタ: hltb 系フィールドは update に含めない（HLTB 側で管理）
  await prisma.game.upsert({
    where: { appId: game.appId },
    update: {
      title: game.name,
      imageUrl,
      iconUrl: game.iconUrl || null,
    },
    create: {
      appId: game.appId,
      title: game.name,
      imageUrl,
      iconUrl: game.iconUrl || null,
    },
  })

  // UserGame: 既存なら playtimeForever / lastSyncedAt のみ更新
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
    },
  })
}

/**
 * Steam API から取得したゲームリストを DB に同期する。
 *
 * パフォーマンス設計:
 *  - 同期開始前に Steam Store API (appdetails) をバッチ呼び出しして
 *    全ゲームの正確な header_image URL を取得する。
 *    → 新形式（hash 付き）CDN URL が必要なゲームも正しく保存できる。
 *  - DB upsert は CHUNK_SIZE 件ずつ Promise.allSettled で並列実行。
 */
export async function syncUserGames(
  steamId: string,
  games: SteamGame[]
): Promise<SyncResult> {
  console.log(`[steamSync] Start: steamId=${steamId}, games=${games.length}`)

  // ── Step 1: Store API から正確な画像 URL をバッチ取得 ────────────
  const storeImages = await batchFetchStoreImages(games.map((g) => g.appId))

  // ── Step 2: User を find-or-create ─────────────────────────────
  const user = await prisma.user.upsert({
    where: { steamId },
    update: {},
    create: { steamId },
    select: { id: true },
  })
  const userId = user.id
  console.log(`[steamSync] User resolved: userId=${userId}`)

  // ── Step 3: チャンク並列 upsert ─────────────────────────────────
  const chunks = chunkArray(games, CHUNK_SIZE)
  let synced = 0
  let errors = 0

  for (let ci = 0; ci < chunks.length; ci++) {
    const chunk = chunks[ci]
    console.log(
      `[steamSync] Chunk ${ci + 1}/${chunks.length}: processing ${chunk.length} games`
    )

    const results = await Promise.allSettled(
      chunk.map((game) =>
        upsertSingleGame(userId, game, storeImages.get(game.appId) ?? null)
      )
    )

    results.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        synced++
      } else {
        errors++
        const game = chunk[idx]
        console.error(
          `[steamSync] Failed: appId=${game.appId} ("${game.name}") — ${result.reason}`
        )
      }
    })
  }

  console.log(
    `[steamSync] Done: userId=${userId}, synced=${synced}, errors=${errors}, chunks=${chunks.length}`
  )
  return { userId, synced, errors }
}
