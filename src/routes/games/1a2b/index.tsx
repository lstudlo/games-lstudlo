import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/games/1a2b/')({
  component: GameHubPage,
})

function GameHubPage() {
  return (
    <section style={{ display: 'grid', gap: '1rem' }}>
      <header>
        <p style={{ margin: 0, color: '#57534e', textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: '0.75rem' }}>
          1A2B (Bulls & Cows)
        </p>
        <h1 style={{ margin: '0.25rem 0 0.5rem', fontSize: 'clamp(1.8rem, 3.4vw, 2.8rem)' }}>
          Choose a mode
        </h1>
        <p style={{ margin: 0, color: '#44403c' }}>
          Phase 1 placeholder. Solo and multiplayer routes are wired and ready for UI + Firebase work.
        </p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
        <Card title="Vs Computer" description="Single player puzzle mode with guess history and quick reset." to="/games/1a2b/computer" />
        <Card title="Vs Player" description="Create or join a shareable room for alternating multiplayer turns." to="/games/1a2b/room/test-room" />
      </div>
    </section>
  )
}

function Card(props: { title: string; description: string; to: string }) {
  return (
    <Link
      to={props.to}
      style={{
        display: 'block',
        textDecoration: 'none',
        border: '1px solid rgba(17,24,39,0.09)',
        borderRadius: 16,
        padding: '1rem',
        background: 'rgba(255,255,255,0.7)',
      }}
    >
      <strong>{props.title}</strong>
      <p style={{ marginBottom: 0, color: '#57534e' }}>{props.description}</p>
    </Link>
  )
}
