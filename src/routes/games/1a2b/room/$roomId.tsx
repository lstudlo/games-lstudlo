import { createFileRoute } from '@tanstack/react-router'
import { OneA2BMultiplayerRoomPage } from '@/features/games/1a2b/room-entry'

export const Route = createFileRoute('/games/1a2b/room/$roomId')({
  component: RoomRoute,
})

function RoomRoute() {
  const { roomId } = Route.useParams()
  return <OneA2BMultiplayerRoomPage roomId={roomId} />
}
