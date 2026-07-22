import type { FastifyInstance } from 'fastify'
import type { DashboardService } from '../services/dashboard-service.js'
import { requireClientSession } from '../plugins/error-handler.js'

export function registerDashboardRoutes(
  app: FastifyInstance,
  dashboardService: DashboardService
) {
  app.get('/api/dashboard/summary', async (request, reply) => {
    const sessionId = requireClientSession(request, reply)
    if (!sessionId) return

    return reply.send(dashboardService.getSummary(sessionId))
  })

  app.get<{
    Querystring: { limit?: string; offset?: string }
  }>('/api/dashboard/reviews', async (request, reply) => {
    const sessionId = requireClientSession(request, reply)
    if (!sessionId) return

    const limit = Number(request.query.limit ?? 20)
    const offset = Number(request.query.offset ?? 0)

    return reply.send(
      dashboardService.listReviews(sessionId, limit, offset)
    )
  })
}
