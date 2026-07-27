import type { FastifyRequest } from 'fastify'
import { config } from '../config.js'
import { getGithubSessionFromCookie } from '../lib/github-session-cookie.js'
import { UnauthorizedError } from '../lib/errors.js'

export function getGithubSession(request: FastifyRequest) {
  const cookieHeader = request.headers.cookie
  return getGithubSessionFromCookie(
    cookieHeader,
    config.tokenEncryptionKey
  )
}

export function requireGithubSession(request: FastifyRequest) {
  const session = getGithubSession(request)
  if (!session) {
    throw new UnauthorizedError()
  }
  return session
}
