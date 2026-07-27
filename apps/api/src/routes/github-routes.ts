import type { FastifyInstance, FastifyReply } from 'fastify'
import {
  GithubAppInstallUrlResponseSchema,
  GithubReposResponseSchema,
} from '@ai-code-reviewer/shared'
import { config } from '../config.js'
import { requireGithubSession } from '../plugins/require-github-session.js'
import type { AuthenticatedGithubFetcher } from '../services/authenticated-github-fetcher.js'
import type { GitHubAppService } from '../services/github-app-service.js'

function ensureOauthEnabled(reply: FastifyReply): boolean {
  if (!config.enableGithubOauth) {
    reply.status(404).send({
      error: { code: 'NOT_FOUND', message: 'GitHub OAuth is not enabled' },
    })
    return false
  }
  return true
}

export function registerGithubRoutes(
  app: FastifyInstance,
  githubFetcher: AuthenticatedGithubFetcher,
  githubAppService: GitHubAppService
) {
  app.get<{ Querystring: { page?: string } }>(
    '/api/github/repos',
    async (request, reply) => {
      if (!ensureOauthEnabled(reply)) return
      const session = requireGithubSession(request)
      const page = Number(request.query.page ?? 1)
      const result = await githubFetcher.listRepos(
        session,
        Number.isFinite(page) && page > 0 ? page : 1
      )

      const items = await Promise.all(
        result.items.map(async (repo) => ({
          ...repo,
          appInstalled: await githubAppService.isAppInstalledOnRepo(
            repo.fullName,
            session.accessToken
          ),
        }))
      )

      return reply.send(
        GithubReposResponseSchema.parse({
          items,
          page: Number.isFinite(page) && page > 0 ? page : 1,
          hasMore: result.hasMore,
        })
      )
    }
  )

  app.get<{ Querystring: { repo?: string } }>(
    '/api/github/app/install-url',
    async (request, reply) => {
      if (!ensureOauthEnabled(reply)) return
      const session = requireGithubSession(request)
      const repo = request.query.repo
      const appInstalled = repo
        ? await githubAppService.isAppInstalledOnRepo(repo, session.accessToken)
        : false

      return reply.send(
        GithubAppInstallUrlResponseSchema.parse({
          installUrl: githubAppService.getInstallUrl(repo),
          appInstalled,
        })
      )
    }
  )
}
