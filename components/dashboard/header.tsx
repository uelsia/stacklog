import { Gamepad2 } from "lucide-react"

export function Header() {
  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm">
      <div className="container mx-auto flex h-16 items-center px-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary p-2">
            <Gamepad2 className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">StackLog</h1>
            <p className="text-xs text-muted-foreground">Backlog Tracker</p>
          </div>
        </div>
      </div>
    </header>
  )
}
