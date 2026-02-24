import { Link, createFileRoute } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/games/1a2b/room/$roomId/result')({
  component: ResultPage,
})

function ResultPage() {
  const { roomId } = Route.useParams()

  return (
    <section className="space-y-3">
      <p className="text-xs tracking-[0.14em] uppercase text-muted-foreground">1A2B / Result</p>
      <h1 className="font-display text-3xl">Room {roomId} Result</h1>
      <p className="text-sm text-muted-foreground">The main room page already contains finish + rematch UI; this route stays available for future expansion.</p>
      <Link to="/games/1a2b/room/$roomId" params={{ roomId }}>
        <Button variant="outline" className="rounded-full">Back to room</Button>
      </Link>
    </section>
  )
}
