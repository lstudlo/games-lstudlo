import { isFirebaseConfigured } from '@/lib/firebase/client'
import { OneA2BDemoRoomPage } from './pages'
import { OneA2BFirebaseRoomPage } from './firebase-room-page'

export function OneA2BMultiplayerRoomPage(props: { roomId: string }) {
  if (isFirebaseConfigured()) {
    return <OneA2BFirebaseRoomPage roomId={props.roomId} />
  }

  return <OneA2BDemoRoomPage roomId={props.roomId} />
}
