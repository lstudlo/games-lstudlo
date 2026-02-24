import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

function LandingPage() {
  return (
    <section className="space-y-6 md:space-y-8">
      <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/75 p-6 shadow-sm backdrop-blur md:p-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(245,158,11,0.11),transparent_42%),radial-gradient(circle_at_88%_24%,rgba(71,85,105,0.10),transparent_40%),linear-gradient(to_bottom,rgba(255,255,255,0.28),transparent)]" />
        <div className="relative grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div className="space-y-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
            <Badge variant="secondary" className="rounded-full px-3 py-1 text-[11px] tracking-[0.14em] uppercase">
              Lightweight Web Games
            </Badge>
            <div className="space-y-2">
              <h1 className="font-display text-4xl leading-[0.92] tracking-tight md:text-6xl">
                Small games.
                <br />
                Precise interfaces.
              </h1>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground md:text-base">
                A personal collection of web-first games built with React. Each game is designed to load fast,
                play cleanly, and stay focused on the core loop.
              </p>
            </div>
          </div>

          <Card className="border-white/60 bg-background/90 shadow-[0_20px_60px_-45px_rgba(15,23,42,0.45)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-700">
            <CardHeader className="gap-1">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="size-4" />
                Roadmap Snapshot
              </CardTitle>
              <CardDescription>First release focuses on one polished logic game.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>1. 1A2B (Bulls & Cows)</p>
              <p>2. Solo + shareable multiplayer rooms</p>
              <p>3. More lightweight games added over time</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
        <Card className="group relative overflow-hidden border-border/70 bg-card/75 backdrop-blur">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-foreground/[0.03] via-transparent to-foreground/[0.02] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          <CardHeader className="relative gap-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="text-xl">1A2B</CardTitle>
                <CardDescription>Bulls & Cows · 3/4/5 digits · leading zero allowed</CardDescription>
              </div>
              <Badge variant="outline" className="rounded-full">Available</Badge>
            </div>
          </CardHeader>
          <CardContent className="relative text-sm leading-6 text-muted-foreground">
            Guess the hidden number using exact-position and wrong-position hints. Includes guess history,
            reset/start-again flow, keyboard input, and a multiplayer room UI that will be backed by Firebase.
          </CardContent>
          <CardFooter className="relative">
            <Link to="/games/1a2b" className="w-full">
              <Button className="w-full justify-between rounded-full px-4">
                Open 1A2B
                <ArrowUpRight className="size-4" />
              </Button>
            </Link>
          </CardFooter>
        </Card>

        <Card className="border-dashed border-border/70 bg-card/60">
          <CardHeader className="gap-1">
            <CardTitle className="text-base">Next slots</CardTitle>
            <CardDescription>Reserved for future games in the same shell.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <div className="rounded-xl border border-dashed border-border/70 bg-background/50 px-3 py-2">Puzzle / word game</div>
            <div className="rounded-xl border border-dashed border-border/70 bg-background/50 px-3 py-2">Arcade / reaction game</div>
            <div className="rounded-xl border border-dashed border-border/70 bg-background/50 px-3 py-2">Board / turn-based game</div>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
