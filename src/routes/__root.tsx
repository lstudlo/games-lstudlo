import { Link, Outlet, createRootRoute } from '@tanstack/react-router'
import { TooltipProvider } from '@/components/ui/tooltip'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <TooltipProvider>
      <div className="relative min-h-screen bg-background text-foreground">
        <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_8%_12%,rgba(217,119,6,0.08),transparent_34%),radial-gradient(circle_at_92%_10%,rgba(100,116,139,0.08),transparent_38%),linear-gradient(to_bottom,transparent,rgba(148,163,184,0.04))]" />
        <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-foreground/10 to-transparent" />
        <header className="sticky top-0 z-10 border-b border-border/80 bg-background/80 backdrop-blur-xl">
          <nav className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4">
            <Link to="/" className="font-display text-lg tracking-[0.08em] no-underline md:text-xl">
              L STUDLO
            </Link>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Link to="/" className="rounded-full px-2 py-1 transition-colors hover:text-foreground">
                Home
              </Link>
              <Link to="/games/1a2b" className="rounded-full px-2 py-1 transition-colors hover:text-foreground">
                1A2B
              </Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 md:py-8">
          <Outlet />
        </main>
      </div>
    </TooltipProvider>
  )
}
