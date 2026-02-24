import { createFileRoute } from '@tanstack/react-router'
import { OneA2BRoomPage } from '@/features/games/1a2b/pages'

export const Route = createFileRoute('/games/1a2b/room/$roomId')({
  component: RoomRoute,
})

function RoomRoute() {
  const { roomId } = Route.useParams()
  return <OneA2BRoomPage roomId={roomId} />
}
