import { createFileRoute } from '@tanstack/react-router'
import { OneA2BHubPage } from '@/features/games/1a2b/pages'

export const Route = createFileRoute('/games/1a2b/')({
  component: OneA2BHubPage,
})
