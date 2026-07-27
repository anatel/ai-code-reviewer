import { randomBytes } from 'node:crypto'
import { config } from '../config.js'
import {
  encryptGithubSession,
  type GithubSessionPayload,
} from '../lib/github-session-cookie.js'
import { ValidationError } from '../lib/errors.js'

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize'
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token'
const GITHUB_USER_URL = 'https://api.github.com/user'

const OAUTH_SCOPES = ['read:user', 'repo', 'read:org']

export interface OAuthCallbackResult {
  sessionCookie: string
  profile: GithubSessionPayload
}

export class GitHubOAuthService {
  buildAuthorizeUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: config.githubClientId,
      redirect_uri: config.githubOauthCallbackUrl,
      scope: OAUTH_SCOPES.join(' '),
      state,
    })
    return `${GITHUB_AUTHORIZE_URL}?${params.toString()}`
  }

  createStateToken(): string {
    return randomBytes(24).toString('hex')
  }

  async handleCallback(code: string): Promise<OAuthCallbackResult> {
    const tokenResponse = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: config.githubClientId,
        client_secret: config.githubClientSecret,
        code,
        redirect_uri: config.githubOauthCallbackUrl,
      }),
    })

    if (!tokenResponse.ok) {
      throw new ValidationError('Failed to exchange GitHub authorization code')
    }

    const tokenData = (await tokenResponse.json()) as {
      access_token?: string
      scope?: string
      error?: string
      error_description?: string
    }

    if (!tokenData.access_token) {
      throw new ValidationError(
        tokenData.error_description ??
          tokenData.error ??
          'GitHub did not return an access token'
      )
    }

    const userResponse = await fetch(GITHUB_USER_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${tokenData.access_token}`,
        'User-Agent': 'ai-code-reviewer',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    })

    if (!userResponse.ok) {
      throw new ValidationError('Failed to fetch GitHub user profile')
    }

    const user = (await userResponse.json()) as {
      id: number
      login: string
      avatar_url: string
    }

    const profile: GithubSessionPayload = {
      accessToken: tokenData.access_token,
      scope: tokenData.scope ?? OAUTH_SCOPES.join(' '),
      githubId: user.id,
      githubLogin: user.login,
      avatarUrl: user.avatar_url,
      connectedAt: new Date().toISOString(),
    }

    return {
      profile,
      sessionCookie: encryptGithubSession(
        profile,
        config.tokenEncryptionKey
      ),
    }
  }
}
