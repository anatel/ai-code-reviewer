import type { FastifyInstance } from 'fastify'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import cookie from '@fastify/cookie'
import rateLimit from '@fastify/rate-limit'
import { CLIENT_SESSION_HEADER } from '@ai-code-reviewer/shared'
import type { Db } from './db.js'
import { config } from './config.js'
import { registerErrorHandler } from './plugins/error-handler.js'
import { registerReviewRoutes } from './routes/review-routes.js'
import { registerDashboardRoutes } from './routes/dashboard-routes.js'
import { registerAuthRoutes } from './routes/auth-routes.js'
import { registerGithubRoutes } from './routes/github-routes.js'
import type { ReviewService } from './services/review-service.js'
import type { DashboardService } from './services/dashboard-service.js'
import type { GitHubOAuthService } from './services/github-oauth-service.js'
import type { AuthenticatedGithubFetcher } from './services/authenticated-github-fetcher.js'
import type { GitHubAppService } from './services/github-app-service.js'

export interface AppServices {
  reviewService: ReviewService
  dashboardService: DashboardService
  githubOAuthService?: GitHubOAuthService
  authenticatedGithubFetcher?: AuthenticatedGithubFetcher
  githubAppService?: GitHubAppService
}

export async function buildApp(
  services: AppServices,
  _db: Db
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
    genReqId: () => crypto.randomUUID(),
  })

  await app.register(cookie, {
    secret: config.sessionSecret,
  })

  await app.register(cors, {
    origin: config.enableGithubOauth ? config.webAppUrl : true,
    credentials: config.enableGithubOauth,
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
    registerReviewRoutes(reviewApp, services.reviewService)
  })

  registerDashboardRoutes(app, services.dashboardService)

  if (config.enableGithubOauth && services.githubOAuthService) {
    registerAuthRoutes(app, services.githubOAuthService)
  }

  if (
    config.enableGithubOauth &&
    services.authenticatedGithubFetcher &&
    services.githubAppService
  ) {
    registerGithubRoutes(
      app,
      services.authenticatedGithubFetcher,
      services.githubAppService
    )
  }

  app.get('/api/health', async () => ({
    status: 'ok',
    githubOauth: config.enableGithubOauth,
  }))

  return app
}
