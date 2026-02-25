import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import { HeroSection } from '@/components/landing/hero-section'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

function LandingPage() {
  return (
    <section className="space-y-6 md:space-y-8">
      <HeroSection />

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
