"use client"

import Image from "next/image"
import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Clock, Gamepad2, ImageOff, ChevronDown, Check } from "lucide-react"

export type PlayStatus = "unplayed" | "playing" | "backlog" | "completed" | "dropped"

const STATUS_CONFIG: Record<PlayStatus, { label: string; className: string }> = {
  unplayed:  { label: "Unplayed",  className: "bg-muted text-muted-foreground" },
  playing:   { label: "Playing",   className: "bg-chart-2/20 text-chart-2" },
  backlog:   { label: "Backlog",   className: "bg-chart-3/20 text-chart-3" },
  completed: { label: "Completed", className: "bg-primary/20 text-primary" },
  dropped:   { label: "Dropped",   className: "bg-destructive/20 text-destructive" },
}

export type GameCardProps = {
  id: string
  appId: number
  title: string
  imageUrl: string
  iconUrl?: string
  steamPlaytime: number // hours
  hltbTime: number      // hours (0 = unknown)
  status: PlayStatus
  onStatusChange?: (id: string, newStatus: PlayStatus) => void
}

/**
 * 試行する画像 URL のリストを高解像度順に返す。
 *
 * 1. library_600x900.jpg  — Steam ポートレートカバー（aspect-[3/4] に最適）
 * 2. imageUrl             — DB 保存済み（header.jpg または shared.akamai 新形式）
 * 3. capsule_616x353.jpg  — CDN 代替
 * 4. capsule_231x87.jpg   — CDN 代替（小）
 * 5. /api/steam/image/{}  — サーバーサイドプロキシ（Store API 経由、DB も自動更新）
 * 6. iconUrl              — Steam アイコン（32×32、全アイテムに必ず存在）
 */
function buildFallbackUrls(appId: number, imageUrl: string, iconUrl?: string): string[] {
  const cdn = `https://cdn.akamai.steamstatic.com/steam/apps/${appId}`
  return [
    `${cdn}/library_600x900.jpg`,
    imageUrl,
    `${cdn}/capsule_616x353.jpg`,
    `${cdn}/capsule_231x87.jpg`,
    `/api/steam/image/${appId}`,
    ...(iconUrl ? [iconUrl] : []),
  ]
}

export function GameCard({
  id,
  appId,
  title,
  imageUrl,
  iconUrl,
  steamPlaytime,
  hltbTime,
  status,
  onStatusChange,
}: GameCardProps) {
  const [urlIndex, setUrlIndex] = useState(0)
  const [prevAppId, setPrevAppId] = useState(appId)

  // appId が切り替わったら URL インデックスをリセット（useEffect より推奨される方法）
  // 参考: https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (prevAppId !== appId) {
    setPrevAppId(appId)
    setUrlIndex(0)
  }

  const fallbackUrls = buildFallbackUrls(appId, imageUrl, iconUrl)
  const currentUrl = fallbackUrls[urlIndex] ?? null

  const statusInfo = STATUS_CONFIG[status]
  const progress = hltbTime > 0 ? Math.min((steamPlaytime / hltbTime) * 100, 100) : 0

  return (
    <Card className="group overflow-hidden border-border/50 bg-card/80 backdrop-blur-sm transition-all hover:border-primary/50 hover:bg-card">
      {/* ゲーム画像（ポートレート形式） */}
      <div className="relative aspect-[3/4] overflow-hidden bg-muted">
        {currentUrl ? (
          <Image
            key={currentUrl}
            src={currentUrl}
            alt={title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            onError={() => setUrlIndex((prev) => prev + 1)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="h-8 w-8 opacity-30" />
            <span className="text-xs opacity-30">No Image</span>
          </div>
        )}
        {/* 下からのグラデーションオーバーレイ */}
        <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />

        {/* ステータスドロップダウン */}
        {onStatusChange ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              className={`absolute right-2 top-2 inline-flex cursor-pointer items-center gap-1 rounded-full border-0 px-2 py-0.5 text-xs font-medium outline-none transition-opacity hover:opacity-90 ${statusInfo.className}`}
            >
              {statusInfo.label}
              <ChevronDown className="h-2.5 w-2.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              {(Object.keys(STATUS_CONFIG) as PlayStatus[]).map((s) => (
                <DropdownMenuItem
                  key={s}
                  onClick={() => onStatusChange(id, s)}
                  className="flex items-center justify-between text-xs"
                >
                  <span>{STATUS_CONFIG[s].label}</span>
                  {status === s && <Check className="h-3 w-3 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Badge className={`absolute right-2 top-2 border-0 text-xs ${statusInfo.className}`}>
            {statusInfo.label}
          </Badge>
        )}
      </div>

      <CardContent className="p-4">
        <h3 className="mb-3 line-clamp-1 text-sm font-semibold text-foreground">{title}</h3>

        <div className="space-y-2">
          {/* Steam プレイ時間 */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Gamepad2 className="h-3.5 w-3.5" />
              <span>Steam</span>
            </div>
            <span className="font-medium text-foreground">
              {steamPlaytime > 0 ? `${steamPlaytime}h` : "—"}
            </span>
          </div>

          {/* HLTB 推定クリア時間 */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span>HLTB</span>
            </div>
            <span className="font-medium text-foreground">
              {hltbTime > 0 ? `${hltbTime}h` : "—"}
            </span>
          </div>

          {/* 進捗バー（HLTB データがある場合のみ表示） */}
          {hltbTime > 0 && (
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-1 text-right text-xs text-muted-foreground">
                {progress.toFixed(0)}% complete
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
