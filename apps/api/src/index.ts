import { config } from './config.js'
import { db } from './db.js'
import { buildApp } from './app.js'
import { AnthropicReviewAgent } from './services/ai-review-agent.js'
import { ReviewService } from './services/review-service.js'
import { DashboardService } from './services/dashboard-service.js'

const reviewService = new ReviewService(db, new AnthropicReviewAgent())
const dashboardService = new DashboardService(db)
const app = await buildApp(reviewService, dashboardService, db)

try {
  await app.listen({ port: config.port, host: '0.0.0.0' })
  const aiMode =
    config.mockAi || !config.anthropicApiKey ? 'mock' : 'anthropic'
  app.log.info(
    `API listening on :${config.port} | AI mode: ${aiMode} | model: ${config.anthropicModel}`
  )
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
