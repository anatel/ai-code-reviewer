import type { FastifyInstance } from 'fastify'
import { CreateReviewRequestSchema } from '@ai-code-reviewer/shared'
import type { ReviewService } from '../services/review-service.js'
import { requireClientSession } from '../plugins/error-handler.js'

export function registerReviewRoutes(
  app: FastifyInstance,
  reviewService: ReviewService
) {
  app.post('/api/review', async (request, reply) => {
    const sessionId = requireClientSession(request, reply)
    if (!sessionId) return

    const body = CreateReviewRequestSchema.parse(request.body)
    const result = await reviewService.createReview(sessionId, body)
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
}
