"use client"

import Image from "next/image"
import { useState } from "react"
import { Zap, Clock, ChevronRight, ImageOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Game } from "./game-grid"
import type { PlayStatus } from "./game-card"

type Props = {
  game: Game
  onStatusChange: (id: string, newStatus: PlayStatus) => void
}

function buildFallbackUrls(appId: number, imageUrl: string, iconUrl?: string): string[] {
  const cdn = `https://cdn.akamai.steamstatic.com/steam/apps/${appId}`
  return [
    imageUrl,
    `${cdn}/header.jpg`,
    `${cdn}/capsule_616x353.jpg`,
    `/api/steam/image/${appId}`,
    ...(iconUrl ? [iconUrl] : []),
  ]
}

export function NextPlayCard({ game, onStatusChange }: Props) {
  const [urlIndex, setUrlIndex] = useState(0)
  const [prevAppId, setPrevAppId] = useState(game.appId)

  // appId が切り替わったら URL インデックスをリセット
  if (prevAppId !== game.appId) {
    setPrevAppId(game.appId)
    setUrlIndex(0)
  }

  const fallbackUrls = buildFallbackUrls(game.appId, game.imageUrl, game.iconUrl)
  const currentUrl = fallbackUrls[urlIndex] ?? null

  const remaining = game.hltbTime > 0
    ? Math.max(0, game.hltbTime - game.steamPlaytime)
    : null

  return (
    <div className="relative overflow-hidden rounded-xl border border-primary/40 bg-gradient-to-r from-primary/10 via-card to-card/50 p-0.5 shadow-lg shadow-primary/5">
      {/* グラデーションボーダーエフェクト */}
      <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-primary/20 via-transparent to-chart-2/10 opacity-50" />

      <div className="relative flex gap-0 overflow-hidden rounded-[10px] bg-card sm:flex-row">
        {/* ゲーム画像 */}
        <div className="relative h-32 w-24 shrink-0 overflow-hidden sm:h-40 sm:w-32">
          {currentUrl ? (
            <Image
              key={currentUrl}
              src={currentUrl}
              alt={game.title}
              fill
              sizes="128px"
              className="object-cover"
              onError={() => setUrlIndex((prev) => prev + 1)}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-muted text-muted-foreground">
              <ImageOff className="h-6 w-6 opacity-30" />
            </div>
          )}
          {/* 右側グラデーション */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent to-card/80" />
        </div>

        {/* コンテンツ */}
        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
          {/* ヘッダー */}
          <div>
            <div className="mb-2 flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-semibold text-primary">
                <Zap className="h-3 w-3" />
                Next Play Recommendation
              </div>
            </div>
            <h3 className="line-clamp-1 text-base font-bold text-foreground sm:text-lg">
              {game.title}
            </h3>
          </div>

          {/* 統計 */}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {game.hltbTime > 0 && (
              <div className="flex items-center gap-1.5 text-sm">
                <Clock className="h-3.5 w-3.5 text-primary" />
                <span className="text-muted-foreground">HLTB:</span>
                <span className="font-semibold text-foreground">{game.hltbTime}h</span>
              </div>
            )}
            {remaining !== null && remaining > 0 && (
              <div className="flex items-center gap-1.5 text-sm">
                <Zap className="h-3.5 w-3.5 text-chart-3" />
                <span className="text-muted-foreground">Remaining:</span>
                <span className="font-semibold text-foreground">{remaining}h</span>
              </div>
            )}
            {game.hltbTime > 0 && (
              <p className="text-xs text-muted-foreground">
                Shortest estimated clear time in your backlog
              </p>
            )}
          </div>

          {/* アクションボタン */}
          <div className="mt-4">
            <Button
              size="sm"
              onClick={() => onStatusChange(game.id, "playing")}
              className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Start Playing
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
