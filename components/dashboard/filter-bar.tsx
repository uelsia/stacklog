"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search, RefreshCw } from "lucide-react"

export type FilterStatus = "all" | "unplayed" | "playing" | "backlog" | "completed" | "dropped"

const FILTERS: { value: FilterStatus; label: string }[] = [
  { value: "all",       label: "All" },
  { value: "unplayed",  label: "Unplayed" },
  { value: "playing",   label: "Playing" },
  { value: "backlog",   label: "Backlog" },
  { value: "completed", label: "Completed" },
  { value: "dropped",   label: "Dropped" },
]

type Props = {
  activeFilter: FilterStatus
  onFilterChange: (filter: FilterStatus) => void
  steamId: string
  onSteamIdChange: (id: string) => void
  onSync: () => void
  isSyncing: boolean
}

export function FilterBar({
  activeFilter,
  onFilterChange,
  steamId,
  onSteamIdChange,
  onSync,
  isSyncing,
}: Props) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Button
            key={filter.value}
            variant={activeFilter === filter.value ? "default" : "secondary"}
            size="sm"
            onClick={() => onFilterChange(filter.value)}
            className={
              activeFilter === filter.value
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
            }
          >
            {filter.label}
          </Button>
        ))}
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1 lg:w-64 lg:flex-none">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Steam ID (e.g. 76561198...)"
            value={steamId}
            onChange={(e) => onSteamIdChange(e.target.value)}
            className="bg-input pl-9 text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <Button
          onClick={onSync}
          disabled={isSyncing || !steamId.trim()}
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
          Sync
        </Button>
      </div>
    </div>
  )
}
