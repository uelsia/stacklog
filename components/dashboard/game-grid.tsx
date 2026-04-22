import { GameCard } from "./game-card"
import type { PlayStatus } from "./game-card"

export type Game = {
  id: string
  appId: number
  title: string
  imageUrl: string
  iconUrl?: string
  steamPlaytime: number // hours
  hltbTime: number      // hours (0 = unknown)
  status: PlayStatus
}

type Props = {
  games: Game[]
  onStatusChange?: (id: string, newStatus: PlayStatus) => void
}

export function GameGrid({ games, onStatusChange }: Props) {
  if (games.length === 0) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/50 p-8 text-center">
        <div className="rounded-full bg-muted p-4">
          <svg
            className="h-8 w-8 text-muted-foreground"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <h3 className="mt-4 text-lg font-semibold text-foreground">No games found</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Try adjusting your filters or sync your Steam library
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {games.map((game) => (
        <GameCard
          key={game.id}
          {...game}
          onStatusChange={onStatusChange}
        />
      ))}
    </div>
  )
}
