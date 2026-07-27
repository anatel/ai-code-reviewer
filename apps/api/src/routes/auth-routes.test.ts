import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  GITHUB_SESSION_COOKIE,
  GITHUB_OAUTH_STATE_COOKIE,
} from '@ai-code-reviewer/shared'
import { buildApp } from '../app.js'
import { ReviewService } from '../services/review-service.js'
import { DashboardService } from '../services/dashboard-service.js'
import { GitHubOAuthService } from '../services/github-oauth-service.js'
import { AuthenticatedGithubFetcher } from '../services/authenticated-github-fetcher.js'
import { GitHubAppService } from '../services/github-app-service.js'
import { encryptGithubSession } from '../lib/github-session-cookie.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const schema = readFileSync(resolve(__dirname, '../../schema.sql'), 'utf-8')

describe('GitHub OAuth routes', () => {
  let db: DatabaseSync
  const originalEnv = { ...process.env }

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec(schema)
    process.env.ENABLE_GITHUB_OAUTH = 'true'
    process.env.GITHUB_CLIENT_ID = 'test-client-id'
    process.env.GITHUB_CLIENT_SECRET = 'test-client-secret'
    process.env.TOKEN_ENCRYPTION_KEY = 'test-token-encryption-key'
    process.env.SESSION_SECRET = 'test-session-secret'
    process.env.WEB_APP_URL = 'http://localhost:5173'
  })

  afterEach(() => {
    db.close()
    process.env = { ...originalEnv }
  })

  it('returns disconnected auth me without cookie', async () => {
    const app = await buildApp(
      {
        reviewService: new ReviewService(db, {
          async review() {
            return { summary: 'ok', findings: [] }
          },
        }),
        dashboardService: new DashboardService(db),
        githubOAuthService: new GitHubOAuthService(),
        authenticatedGithubFetcher: new AuthenticatedGithubFetcher(),
        githubAppService: new GitHubAppService(),
      },
      db
    )

    const response = await app.inject({ method: 'GET', url: '/api/auth/me' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ connected: false })
    await app.close()
  })

  it('returns 401 for github repos without session cookie', async () => {
    const app = await buildApp(
      {
        reviewService: new ReviewService(db, {
          async review() {
            return { summary: 'ok', findings: [] }
          },
        }),
        dashboardService: new DashboardService(db),
        githubOAuthService: new GitHubOAuthService(),
        authenticatedGithubFetcher: new AuthenticatedGithubFetcher(),
        githubAppService: new GitHubAppService(),
      },
      db
    )

    const response = await app.inject({ method: 'GET', url: '/api/github/repos' })
    expect(response.statusCode).toBe(401)
    await app.close()
  })

  it('redirects oauth start and sets state cookie', async () => {
    const app = await buildApp(
      {
        reviewService: new ReviewService(db, {
          async review() {
            return { summary: 'ok', findings: [] }
          },
        }),
        dashboardService: new DashboardService(db),
        githubOAuthService: new GitHubOAuthService(),
      },
      db
    )

    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/github',
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toContain('github.com/login/oauth/authorize')
    const setCookie = response.headers['set-cookie']
    const cookieHeader = Array.isArray(setCookie)
      ? setCookie.join(';')
      : String(setCookie ?? '')
    expect(cookieHeader).toContain(`${GITHUB_OAUTH_STATE_COOKIE}=`)
    await app.close()
  })

  it('rejects callback with invalid state', async () => {
    const app = await buildApp(
      {
        reviewService: new ReviewService(db, {
          async review() {
            return { summary: 'ok', findings: [] }
          },
        }),
        dashboardService: new DashboardService(db),
        githubOAuthService: new GitHubOAuthService(),
      },
      db
    )

    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/github/callback?code=abc&state=wrong',
      headers: {
        cookie: `${GITHUB_OAUTH_STATE_COOKIE}=expected`,
      },
    })

    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toContain('github=error')
    await app.close()
  })

  it('returns connected profile from auth me cookie', async () => {
    const sessionValue = encryptGithubSession(
      {
        accessToken: 'token',
        scope: 'repo',
        githubId: 1,
        githubLogin: 'octocat',
        avatarUrl: 'https://github.com/octocat.png',
        connectedAt: '2026-07-23T00:00:00.000Z',
      },
      'test-token-encryption-key'
    )

    const app = await buildApp(
      {
        reviewService: new ReviewService(db, {
          async review() {
            return { summary: 'ok', findings: [] }
          },
        }),
        dashboardService: new DashboardService(db),
        githubOAuthService: new GitHubOAuthService(),
        authenticatedGithubFetcher: new AuthenticatedGithubFetcher(),
        githubAppService: new GitHubAppService(),
      },
      db
    )

    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: {
        cookie: `${GITHUB_SESSION_COOKIE}=${encodeURIComponent(sessionValue)}`,
      },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      connected: true,
      githubLogin: 'octocat',
    })
    await app.close()
  })

  it('returns 404 when GitHub OAuth is disabled', async () => {
    process.env.ENABLE_GITHUB_OAUTH = 'false'
    const app = await buildApp(
      {
        reviewService: new ReviewService(db, {
          async review() {
            return { summary: 'ok', findings: [] }
          },
        }),
        dashboardService: new DashboardService(db),
        githubOAuthService: new GitHubOAuthService(),
      },
      db
    )

    const response = await app.inject({ method: 'GET', url: '/api/auth/me' })
    expect(response.statusCode).toBe(404)
    await app.close()
  })
})
