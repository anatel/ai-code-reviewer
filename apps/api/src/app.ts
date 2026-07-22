import type { FastifyInstance } from 'fastify'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import { CLIENT_SESSION_HEADER } from '@ai-code-reviewer/shared'
import type { Db } from './db.js'
import { registerErrorHandler } from './plugins/error-handler.js'
import { registerReviewRoutes } from './routes/review-routes.js'
import { registerDashboardRoutes } from './routes/dashboard-routes.js'
import type { ReviewService } from './services/review-service.js'
import type { DashboardService } from './services/dashboard-service.js'

export async function buildApp(
  reviewService: ReviewService,
  dashboardService: DashboardService,
  _db: Db
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
    genReqId: () => crypto.randomUUID(),
  })

  await app.register(cors, {
    origin: true,
    allowedHeaders: ['Content-Type', CLIENT_SESSION_HEADER],
  })

  registerErrorHandler(app)

  await app.register(async (reviewApp) => {
    await reviewApp.register(rateLimit, {
      max: 100,
      timeWindow: '1 hour',
      keyGenerator: (request) => {
        const sessionId = request.headers[CLIENT_SESSION_HEADER]
        return typeof sessionId === 'string' ? sessionId : request.ip
      },
    })
    registerReviewRoutes(reviewApp, reviewService)
  })

  registerDashboardRoutes(app, dashboardService)
  app.get('/api/health', async () => ({ status: 'ok' }))

  return app
}
