import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/games/1a2b/room/$roomId/result')({
  component: ResultPlaceholder,
})

function ResultPlaceholder() {
  const { roomId } = Route.useParams()

  return (
    <section>
      <p style={{ margin: 0, color: '#57534e' }}>1A2B / Result</p>
      <h1 style={{ marginTop: '0.25rem' }}>Result placeholder for room {roomId}</h1>
    </section>
  )
}
