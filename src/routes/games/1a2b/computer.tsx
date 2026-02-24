import { createFileRoute } from '@tanstack/react-router'
import { OneA2BSoloPage } from '@/features/games/1a2b/pages'

export const Route = createFileRoute('/games/1a2b/computer')({
  component: OneA2BSoloPage,
})
