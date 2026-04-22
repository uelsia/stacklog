"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, Clock, Library, TrendingUp } from "lucide-react"
import { Header } from "@/components/dashboard/header"
import { StatCard } from "@/components/dashboard/stat-card"
import { FilterBar } from "@/components/dashboard/filter-bar"
import type { FilterStatus } from "@/components/dashboard/filter-bar"
import { SortFilterBar } from "@/components/dashboard/sort-filter-bar"
import type { SortOption, HltbFilter } from "@/components/dashboard/sort-filter-bar"
import { NextPlayCard } from "@/components/dashboard/next-play-card"
import { GameGrid } from "@/components/dashboard/game-grid"
import type { Game } from "@/components/dashboard/game-grid"
import type { PlayStatus } from "@/components/dashboard/game-card"

type Props = {
  initialGames: Game[]
  initialSteamId: string
  dbError?: string | null
}

export function DashboardClient({ initialGames, initialSteamId, dbError }: Props) {
  const router = useRouter()

  // ゲーム一覧（楽観的 UI のため可変状態で保持）
  const [games, setGames] = useState<Game[]>(initialGames)

  const [activeFilter, setActiveFilter] = useState<FilterStatus>("all")
  const [sortOption, setSortOption] = useState<SortOption>("default")
  const [hltbFilter, setHltbFilter] = useState<HltbFilter>(null)
  const [steamId, setSteamId] = useState(initialSteamId)
  const [isSyncing, setIsSyncing] = useState(false)

  // --- ステータス楽観更新 ---
  const handleStatusChange = async (id: string, newStatus: PlayStatus) => {
    const snapshot = games
    setGames((prev) => prev.map((g) => (g.id === id ? { ...g, status: newStatus } : g)))

    try {
      const res = await fetch(`/api/user-games/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!res.ok) throw new Error(`status=${res.status}`)
    } catch (err) {
      console.error("[Dashboard] Status update failed:", err)
      setGames(snapshot) // 失敗時はロールバック
    }
  }

  // --- フィルタ + ソート ---
  const processedGames = useMemo(() => {
    let result = [...games]

    // 1. ステータスフィルター
    if (activeFilter !== "all") {
      result = result.filter((g) => g.status === activeFilter)
    }

    // 2. HLTB 時間フィルター
    if (hltbFilter !== null) {
      if (hltbFilter === 5) {
        result = result.filter((g) => g.hltbTime > 0 && g.hltbTime <= 5)
      } else if (hltbFilter === 10) {
        result = result.filter((g) => g.hltbTime > 0 && g.hltbTime <= 10)
      } else {
        result = result.filter((g) => g.hltbTime > 10)
      }
    }

    // 3. ソート
    if (sortOption === "quick-win") {
      result.sort((a, b) => {
        const aR = a.hltbTime > 0 ? Math.max(0, a.hltbTime - a.steamPlaytime) : Infinity
        const bR = b.hltbTime > 0 ? Math.max(0, b.hltbTime - b.steamPlaytime) : Infinity
        return aR - bR
      })
    } else if (sortOption === "playtime") {
      result.sort((a, b) => b.steamPlaytime - a.steamPlaytime)
    }

    return result
  }, [games, activeFilter, sortOption, hltbFilter])

  // --- Next Play ピックアップ（全ゲームの中から Unplayed × 最短 HLTB） ---
  const nextPlay = useMemo(() => {
    const candidates = games.filter((g) => g.status === "unplayed" && g.hltbTime > 0)
    if (candidates.length === 0) return null
    return candidates.reduce((min, g) => (g.hltbTime < min.hltbTime ? g : min))
  }, [games])

  // --- 統計 ---
  const stats = useMemo(() => {
    const totalGames = games.length
    const completedGames = games.filter((g) => g.status === "completed").length
    const completionRate =
      totalGames > 0 ? Math.round((completedGames / totalGames) * 100) : 0

    const backlogHours = games
      .filter((g) => g.status !== "completed" && g.hltbTime > 0)
      .reduce((acc, g) => acc + Math.max(0, g.hltbTime - g.steamPlaytime), 0)

    return { backlogHours, totalGames, completionRate }
  }, [games])

  // --- Steam 同期 ---
  const handleSync = async () => {
    const trimmed = steamId.trim()
    if (!trimmed) return

    setIsSyncing(true)
    try {
      const res = await fetch(`/api/steam/games?steamId=${encodeURIComponent(trimmed)}`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        console.error("[Dashboard] Sync failed:", res.status, body)
        return
      }
      router.push(`/dashboard?steamId=${encodeURIComponent(trimmed)}`)
      router.refresh()
    } catch (err) {
      console.error("[Dashboard] Sync error:", err)
    } finally {
      setIsSyncing(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-8">
        {/* DB 接続エラーバナー */}
        {dbError && (
          <div className="mb-6 flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">データベース接続エラー</p>
              <p className="mt-0.5 text-xs opacity-80">{dbError}</p>
              <p className="mt-1 text-xs opacity-70">
                ページをリロードするか、しばらく待ってから再試行してください。
              </p>
            </div>
          </div>
        )}

        {/* 統計カード */}
        <section className="mb-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              title="Backlog Hours"
              value={stats.backlogHours}
              icon={Clock}
              subtitle="Hours remaining to complete"
            />
            <StatCard
              title="Total Games"
              value={stats.totalGames}
              icon={Library}
              subtitle="Games in your library"
            />
            <StatCard
              title="Completion Rate"
              value={`${stats.completionRate}%`}
              icon={TrendingUp}
              subtitle="Games marked as completed"
            />
          </div>
        </section>

        {/* フィルターバー（ステータス + Steam 同期） */}
        <section className="mb-4">
          <FilterBar
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            steamId={steamId}
            onSteamIdChange={setSteamId}
            onSync={handleSync}
            isSyncing={isSyncing}
          />
        </section>

        {/* ソート + HLTB 時間フィルターバー */}
        <section className="mb-8">
          <SortFilterBar
            sortOption={sortOption}
            onSortChange={setSortOption}
            hltbFilter={hltbFilter}
            onHltbFilterChange={setHltbFilter}
          />
        </section>

        {/* Next Play Recommendation */}
        {nextPlay && activeFilter === "all" && hltbFilter === null && sortOption === "default" && (
          <section className="mb-8">
            <NextPlayCard game={nextPlay} onStatusChange={handleStatusChange} />
          </section>
        )}

        {/* ゲームグリッド */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">
              Your Library
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                ({processedGames.length} games)
              </span>
            </h2>
          </div>
          <GameGrid games={processedGames} onStatusChange={handleStatusChange} />
        </section>
      </main>
    </div>
  )
}
