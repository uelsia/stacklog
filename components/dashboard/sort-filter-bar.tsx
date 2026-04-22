"use client"

import { Zap, Timer, LayoutGrid, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { LucideIcon } from "lucide-react"

export type SortOption = "default" | "quick-win" | "playtime"
export type HltbFilter = null | 5 | 10 | "more"

const SORT_OPTIONS: { value: SortOption; label: string; icon: LucideIcon }[] = [
  { value: "default",   label: "Default",     icon: LayoutGrid },
  { value: "quick-win", label: "Quick Win",    icon: Zap },
  { value: "playtime",  label: "Most Played",  icon: Timer },
]

const HLTB_CHIPS: { value: HltbFilter; label: string }[] = [
  { value: 5,      label: "≤ 5h" },
  { value: 10,     label: "≤ 10h" },
  { value: "more", label: "> 10h" },
]

type Props = {
  sortOption: SortOption
  onSortChange: (sort: SortOption) => void
  hltbFilter: HltbFilter
  onHltbFilterChange: (filter: HltbFilter) => void
}

export function SortFilterBar({
  sortOption,
  onSortChange,
  hltbFilter,
  onHltbFilterChange,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* ソートボタン群 */}
      <div className="flex items-center gap-1.5 rounded-lg border border-border/50 bg-card/50 p-1">
        {SORT_OPTIONS.map(({ value, label, icon: Icon }) => (
          <Button
            key={value}
            variant="ghost"
            size="sm"
            onClick={() => onSortChange(value)}
            className={`h-7 gap-1.5 px-3 text-xs transition-all ${
              sortOption === value
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-3 w-3" />
            {label}
          </Button>
        ))}
      </div>

      {/* HLTB 時間フィルターチップ */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          <span className="hidden sm:inline">HLTB:</span>
        </div>
        {HLTB_CHIPS.map(({ value, label }) => (
          <Badge
            key={String(value)}
            onClick={() => onHltbFilterChange(hltbFilter === value ? null : value)}
            className={`cursor-pointer select-none border px-2.5 py-0.5 text-xs transition-all ${
              hltbFilter === value
                ? "border-primary/50 bg-primary/20 text-primary hover:bg-primary/30"
                : "border-border/50 bg-muted/50 text-muted-foreground hover:border-primary/30 hover:text-foreground"
            }`}
          >
            {label}
          </Badge>
        ))}
      </div>
    </div>
  )
}
