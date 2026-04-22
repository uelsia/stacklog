import { prisma } from "@/lib/prisma"
import { DashboardClient } from "./_components/dashboard-client"
import type { Game } from "@/components/dashboard/game-grid"
import type { PlayStatus } from "@/components/dashboard/game-card"
import type { GameStatus } from "@prisma/client"

/** DB の GameStatus → 表示用 PlayStatus に変換 */
function mapStatus(status: GameStatus): PlayStatus {
  const map: Record<GameStatus, PlayStatus> = {
    UNPLAYED: "unplayed",
    PLAYING: "playing",
    BACKLOG: "backlog",
    COMPLETED: "completed",
    DROPPED: "dropped",
  }
  return map[status]
}

/** 分 → 時間（小数点以下切り捨て）に変換 */
function minutesToHours(minutes: number | null | undefined): number {
  if (!minutes) return 0
  return Math.floor(minutes / 60)
}

/**
 * DB に保存済みの URL を使える形に正規化する。
 * - 新形式 shared.akamai  → そのまま使用（確実に存在する）
 * - 旧形式 cdn.akamai     → そのまま渡す（存在しない場合は game-card がプロキシで補完）
 * - null / 旧小アイコン   → appId から旧形式 CDN URL を生成（game-card がプロキシで補完）
 */
function resolveImageUrl(imageUrl: string | null | undefined, appId: number): string {
  if (imageUrl?.includes("shared.akamai.steamstatic.com") ||
      imageUrl?.includes("cdn.akamai.steamstatic.com")) {
    return imageUrl
  }
  return `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/header.jpg`
}

type PageProps = {
  searchParams: Promise<{ steamId?: string }>
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const { steamId } = await searchParams

  let games: Game[] = []
  let dbError: string | null = null

  if (steamId?.trim()) {
    try {
      const userGames = await prisma.userGame.findMany({
        where: { user: { steamId: steamId.trim() } },
        include: { game: true },
        orderBy: { lastSyncedAt: "desc" },
      })

      games = userGames.map((ug) => ({
        id: ug.id,
        appId: ug.appId,
        title: ug.game.title,
        imageUrl: resolveImageUrl(ug.game.imageUrl, ug.appId),
        iconUrl: ug.game.iconUrl ?? undefined,
        steamPlaytime: minutesToHours(ug.playtimeForever),
        hltbTime: minutesToHours(ug.game.hltbMain),
        status: mapStatus(ug.status),
      }))
    } catch (err) {
      console.error("[Dashboard] Failed to load games from DB:", err)
      dbError =
        err instanceof Error
          ? err.message
          : "データベースへの接続に失敗しました。"
    }
  }

  return (
    <DashboardClient
      initialGames={games}
      initialSteamId={steamId ?? ""}
      dbError={dbError}
    />
  )
}
