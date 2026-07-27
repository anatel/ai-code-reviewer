import { config } from './config.js'
import { db } from './db.js'
import { buildApp } from './app.js'
import { AnthropicReviewAgent } from './services/ai-review-agent.js'
import { ReviewService } from './services/review-service.js'
import { DashboardService } from './services/dashboard-service.js'
import { GitHubOAuthService } from './services/github-oauth-service.js'
import { AuthenticatedGithubFetcher } from './services/authenticated-github-fetcher.js'
import { GitHubAppService } from './services/github-app-service.js'
import { PrCommentService } from './services/pr-comment-service.js'

const githubOAuthService = new GitHubOAuthService()
const authenticatedGithubFetcher = new AuthenticatedGithubFetcher()
const githubAppService = new GitHubAppService()
const prCommentService = new PrCommentService(db, githubAppService)

const reviewService = new ReviewService(
  db,
  new AnthropicReviewAgent(),
  undefined,
  authenticatedGithubFetcher,
  githubAppService,
  prCommentService
)
const dashboardService = new DashboardService(db)
const app = await buildApp(
  {
    reviewService,
    dashboardService,
    githubOAuthService,
    authenticatedGithubFetcher,
    githubAppService,
  },
  db
)

try {
  await app.listen({ port: config.port, host: '0.0.0.0' })
  const aiMode =
    config.mockAi || !config.anthropicApiKey ? 'mock' : 'anthropic'
  app.log.info(
    `API listening on :${config.port} | AI mode: ${aiMode} | model: ${config.anthropicModel} | GitHub OAuth: ${config.enableGithubOauth}`
  )
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
