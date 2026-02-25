import { Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function HeroSection() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/75 p-6 shadow-sm backdrop-blur md:p-10">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(245,158,11,0.11),transparent_42%),radial-gradient(circle_at_88%_24%,rgba(71,85,105,0.10),transparent_40%),linear-gradient(to_bottom,rgba(255,255,255,0.28),transparent)]" />
      <div className="relative grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
        <div className="flex h-full flex-col justify-center motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
          <Badge variant="outline" className="mb-4 rounded-full text-[11px] tracking-[0.14em] uppercase">
            Lightweight Web Games
          </Badge>
          <div className="space-y-2">
            <h1 className="font-display text-4xl leading-[0.92] tracking-tight md:text-6xl">
              Small games,
              <br />
              Big fun.
            </h1>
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
  )
}
