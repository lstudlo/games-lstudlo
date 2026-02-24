import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

function LandingPage() {
  return (
    <section>
      <div style={{ marginBottom: '1.5rem' }}>
        <p style={{ margin: 0, textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: '0.75rem', color: '#57534e' }}>
          Lightweight Web Games
        </p>
        <h1 style={{ margin: '0.35rem 0 0', fontSize: 'clamp(2rem, 4vw, 3.4rem)', lineHeight: 1.05 }}>
          A small collection of elegant browser games.
        </h1>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1rem',
        }}
      >
        <article
          style={{
            border: '1px solid rgba(17,24,39,0.09)',
            borderRadius: 16,
            padding: '1rem',
            background: 'rgba(255,255,255,0.65)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>1A2B</strong>
            <span style={{ fontSize: '0.75rem', color: '#57534e' }}>Bulls & Cows</span>
          </div>
          <p style={{ color: '#44403c' }}>
            Guess the hidden number with exact-position (A) and wrong-position (B) hints.
          </p>
          <Link to="/games/1a2b">Open game</Link>
        </article>
        <article
          style={{
            border: '1px dashed rgba(17,24,39,0.12)',
            borderRadius: 16,
            padding: '1rem',
            color: '#57534e',
            background: 'rgba(255,255,255,0.4)',
          }}
        >
          <strong>More games coming</strong>
          <p style={{ marginBottom: 0 }}>This router structure is prepared for future additions.</p>
        </article>
      </div>
    </section>
  )
}
