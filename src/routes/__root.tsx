import { Outlet, createRootRoute } from '@tanstack/react-router'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { TooltipProvider } from '@/components/ui/tooltip'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <TooltipProvider>
      <div className="relative flex min-h-screen flex-col bg-background text-foreground">
        <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_8%_12%,rgba(217,119,6,0.08),transparent_34%),radial-gradient(circle_at_92%_10%,rgba(100,116,139,0.08),transparent_38%),linear-gradient(to_bottom,transparent,rgba(148,163,184,0.04))]" />
        <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-foreground/10 to-transparent" />
        <SiteHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:py-8">
          <Outlet />
        </main>
        <SiteFooter />
      </div>
    </TooltipProvider>
  )
}
