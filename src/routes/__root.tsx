import { Link, Outlet, createRootRoute } from '@tanstack/react-router'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <div style={{ minHeight: '100vh' }}>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          backdropFilter: 'blur(10px)',
          background: 'rgba(247, 246, 243, 0.75)',
          borderBottom: '1px solid rgba(17,24,39,0.08)',
        }}
      >
        <nav
          style={{
            maxWidth: 1080,
            margin: '0 auto',
            padding: '0.9rem 1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <Link to="/" style={{ textDecoration: 'none', fontWeight: 700, letterSpacing: '0.04em' }}>
            GAME STUDIO
          </Link>
          <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.95rem' }}>
            <Link to="/">Home</Link>
            <Link to="/games/1a2b">1A2B</Link>
          </div>
        </nav>
      </header>
      <main style={{ maxWidth: 1080, margin: '0 auto', padding: '1.5rem 1rem 3rem' }}>
        <Outlet />
      </main>
    </div>
  )
}
