import type { FastifyInstance } from 'fastify'
import { CreateReviewRequestSchema } from '@ai-code-reviewer/shared'
import type { ReviewService } from '../services/review-service.js'
import { requireClientSession } from '../plugins/error-handler.js'
import { getGithubSession } from '../plugins/require-github-session.js'
import { requireGithubSession } from '../plugins/require-github-session.js'
import { config } from '../config.js'

export function registerReviewRoutes(
  app: FastifyInstance,
  reviewService: ReviewService
) {
  app.post('/api/review', async (request, reply) => {
    const sessionId = requireClientSession(request, reply)
    if (!sessionId) return

    const body = CreateReviewRequestSchema.parse(request.body)
    const githubSession =
      body.sourceType === 'github_pr' ? getGithubSession(request) : null
    const result = await reviewService.createReview(
      sessionId,
      body,
      githubSession
    )
    return reply.status(201).send(result)
  })

  app.get<{ Params: { id: string } }>(
    '/api/review/:id',
    async (request, reply) => {
      const sessionId = requireClientSession(request, reply)
      if (!sessionId) return

      const result = reviewService.getReview(request.params.id, sessionId)
      return reply.send(result)
    }
  )

  app.post<{ Params: { id: string }; Querystring: { force?: string } }>(
    '/api/review/:id/post-to-pr',
    async (request, reply) => {
      if (!config.enableGithubOauth) {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: 'GitHub OAuth is not enabled' },
        })
      }

      const sessionId = requireClientSession(request, reply)
      if (!sessionId) return

      requireGithubSession(request)

      const result = await reviewService.postReviewToPr(
        request.params.id,
        sessionId,
        request.query.force === 'true'
      )

      return reply.send({
        posted: true,
        githubReviewId: result.githubReviewId,
        message: result.message,
      })
    }
  )
}
