import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { ZodError } from 'zod'
import { CLIENT_SESSION_HEADER } from '@ai-code-reviewer/shared'
import { AppError } from '../lib/errors.js'

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error, request, reply) => {
    const requestId = request.id

    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
        requestId,
      })
    }

    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request body',
          details: error.flatten(),
        },
        requestId,
      })
    }

    request.log.error(error)
    return reply.status(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
      requestId,
    })
  })
}

export function requireClientSession(
  request: FastifyRequest,
  reply: FastifyReply
): string | undefined {
  const sessionId = request.headers[CLIENT_SESSION_HEADER]
  if (typeof sessionId !== 'string' || !sessionId.trim()) {
    reply.status(400).send({
      error: {
        code: 'MISSING_SESSION',
        message: `Header ${CLIENT_SESSION_HEADER} is required`,
      },
      requestId: request.id,
    })
    return undefined
  }
  return sessionId
}
