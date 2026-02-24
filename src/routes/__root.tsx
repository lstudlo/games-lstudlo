import { Link, Outlet, createRootRoute } from '@tanstack/react-router'
import { TooltipProvider } from '@/components/ui/tooltip'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background text-foreground">
        <header className="sticky top-0 z-10 border-b border-border/80 bg-background/85 backdrop-blur">
          <nav className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4">
            <Link to="/" className="tracking-[0.14em] font-semibold no-underline">
              GAME STUDIO
            </Link>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Link to="/" className="transition-colors hover:text-foreground">
                Home
              </Link>
              <Link to="/games/1a2b" className="transition-colors hover:text-foreground">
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
