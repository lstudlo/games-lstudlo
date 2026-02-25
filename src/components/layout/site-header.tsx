import { Link } from '@tanstack/react-router'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 bg-background">
      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-6">
        <Link to="/" className="font-display text-lg tracking-[0.08em] no-underline md:text-xl">
          lstudlo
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
  )
}
