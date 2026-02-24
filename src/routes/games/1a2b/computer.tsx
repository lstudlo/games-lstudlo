import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/games/1a2b/computer')({
  component: SoloPlaceholder,
})

function SoloPlaceholder() {
  return (
    <section style={{ display: 'grid', gap: '1rem' }}>
      <div>
        <p style={{ margin: 0, color: '#57534e' }}>1A2B / Vs Computer</p>
        <h1 style={{ margin: '0.25rem 0 0' }}>Solo Mode Placeholder</h1>
      </div>
      <p style={{ margin: 0, color: '#44403c' }}>
        Phase 4 will add the playable board, guess history, digit length controls, and animations.
      </p>
      <Link to="/games/1a2b">Back to 1A2B hub</Link>
    </section>
  )
}
