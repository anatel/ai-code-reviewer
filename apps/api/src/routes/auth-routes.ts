import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { AuthMeResponseSchema } from '@ai-code-reviewer/shared'
import {
  GITHUB_OAUTH_STATE_COOKIE,
  GITHUB_SESSION_COOKIE,
} from '@ai-code-reviewer/shared'
import { config } from '../config.js'
import {
  githubSessionCookieOptions,
} from '../lib/github-session-cookie.js'
import type { GitHubOAuthService } from '../services/github-oauth-service.js'
import { getGithubSession } from '../plugins/require-github-session.js'
import { ValidationError } from '../lib/errors.js'

function ensureOauthEnabled(reply: FastifyReply): boolean {
  if (!config.enableGithubOauth) {
    reply.status(404).send({
      error: { code: 'NOT_FOUND', message: 'GitHub OAuth is not enabled' },
    })
    return false
  }
  return true
}

function readStateCookie(request: FastifyRequest): string | undefined {
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return undefined
  const match = cookieHeader.match(
    new RegExp(`(?:^|;\\s*)${GITHUB_OAUTH_STATE_COOKIE}=([^;]+)`)
  )
  return match?.[1] ? decodeURIComponent(match[1]) : undefined
}

export function registerAuthRoutes(
  app: FastifyInstance,
  oauthService: GitHubOAuthService
) {
  app.get('/api/auth/github', async (request, reply) => {
    if (!ensureOauthEnabled(reply)) return

    const state = oauthService.createStateToken()
    reply.setCookie(GITHUB_OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: config.isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 600,
    })
    return reply.redirect(oauthService.buildAuthorizeUrl(state))
  })

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>(
    '/api/auth/github/callback',
    async (request, reply) => {
      if (!ensureOauthEnabled(reply)) return

      const { code, state, error } = request.query
      const savedState = readStateCookie(request)

      reply.clearCookie(GITHUB_OAUTH_STATE_COOKIE, { path: '/' })

      if (error) {
        return reply.redirect(
          `${config.webAppUrl}?github=error&message=${encodeURIComponent(error)}`
        )
      }

      if (!code || !state || !savedState || state !== savedState) {
        return reply.redirect(
          `${config.webAppUrl}?github=error&message=${encodeURIComponent('Invalid OAuth state')}`
        )
      }

      try {
        const result = await oauthService.handleCallback(code)
        reply.setCookie(
          GITHUB_SESSION_COOKIE,
          result.sessionCookie,
          githubSessionCookieOptions(config.isProduction)
        )
        return reply.redirect(`${config.webAppUrl}?github=connected`)
      } catch (callbackError) {
        const message =
          callbackError instanceof ValidationError
            ? callbackError.message
            : 'GitHub connection failed'
        return reply.redirect(
          `${config.webAppUrl}?github=error&message=${encodeURIComponent(message)}`
        )
      }
    }
  )

  app.post('/api/auth/logout', async (_request, reply) => {
    if (!ensureOauthEnabled(reply)) return
    reply.clearCookie(GITHUB_SESSION_COOKIE, { path: '/' })
    return reply.send({ disconnected: true })
  })

  app.get('/api/auth/me', async (request, reply) => {
    if (!ensureOauthEnabled(reply)) return

    const session = getGithubSession(request)
    if (!session) {
      return reply.send(AuthMeResponseSchema.parse({ connected: false }))
    }

    return reply.send(
      AuthMeResponseSchema.parse({
        connected: true,
        githubLogin: session.githubLogin,
        avatarUrl: session.avatarUrl,
        connectedAt: session.connectedAt,
      })
    )
  })
}
