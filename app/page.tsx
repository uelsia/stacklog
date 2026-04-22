import Link from "next/link"
import { ArrowRight, Clock, Gamepad2, LayoutDashboard, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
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

      <main className="container mx-auto px-4 py-16 sm:py-24">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Zap className="h-3 w-3" />
            Steam × HowLongToBeat
          </div>
          <h2 className="text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Steam ライブラリの<br className="sm:hidden" />
            <span className="text-primary">クリア時間</span>を可視化
          </h2>
          <p className="mt-6 text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            所持ゲームとクリア想定時間を並べて表示し、<br className="hidden sm:inline" />
            次に遊ぶ 1 本を見つけやすくします。
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="gap-2">
              <Link href="/dashboard">
                ダッシュボードを開く
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <p className="text-xs text-muted-foreground">
              ダッシュボードで Steam ID を入力して同期を開始できます
            </p>
          </div>
        </section>

        <section className="mx-auto mt-20 grid max-w-4xl gap-6 sm:grid-cols-3">
          <FeatureCard
            icon={LayoutDashboard}
            title="ライブラリ統合管理"
            description="Steam API から取得した所持ゲームを DB に保存し、プレイ状況を5段階で管理します。"
          />
          <FeatureCard
            icon={Clock}
            title="HLTB 連携"
            description="各タイトルのクリア想定時間を HowLongToBeat から自動で補完します。"
          />
          <FeatureCard
            icon={Zap}
            title="Next Play 提案"
            description="未プレイかつ最短で終わりそうな1本をピックアップし、消化を後押しします。"
          />
        </section>
      </main>
    </div>
  )
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Clock
  title: string
  description: string
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-card/80 p-6 backdrop-blur-sm">
      <div className="mb-4 inline-flex rounded-lg bg-primary/10 p-2.5">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  )
}
