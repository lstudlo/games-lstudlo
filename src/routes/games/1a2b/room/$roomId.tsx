import { Link, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/games/1a2b/room/$roomId')({
  component: RoomPlaceholder,
})

function RoomPlaceholder() {
  const { roomId } = Route.useParams()

  return (
    <section style={{ display: 'grid', gap: '1rem' }}>
      <div>
        <p style={{ margin: 0, color: '#57534e' }}>1A2B / Multiplayer Room</p>
        <h1 style={{ margin: '0.25rem 0 0' }}>Room {roomId}</h1>
      </div>
      <p style={{ margin: 0, color: '#44403c' }}>
        Phase 4 will add the full lobby/game UI. Phase 5 will connect live room state via Firebase.
      </p>
      <Link to="/games/1a2b">Back to 1A2B hub</Link>
    </section>
  )
}
