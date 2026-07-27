import { createSign } from 'node:crypto'
import { config } from '../config.js'

interface InstallationTokenResponse {
  token: string
  expires_at: string
}

interface InstallationListResponse {
  id: number
  account?: { login?: string }
}

interface RepoInstallationResponse {
  id: number
}

export class GitHubAppService {
  private installationTokenCache = new Map<
    string,
    { token: string; expiresAt: number }
  >()

  getInstallUrl(repoFullName?: string): string {
    const base = `https://github.com/apps/${config.githubAppSlug}/installations/new`
    if (!repoFullName) return base
    const [owner, repo] = repoFullName.split('/')
    if (!owner || !repo) return base
    const params = new URLSearchParams({ suggested_target_id: owner })
    return `${base}?${params.toString()}`
  }

  async isAppInstalledOnRepo(
    repoFullName: string,
    userAccessToken: string
  ): Promise<boolean> {
    if (!config.githubAppId || !config.githubAppPrivateKey) {
      return false
    }

    try {
      const installation = await this.fetchRepoInstallation(repoFullName)
      return Boolean(installation?.id)
    } catch {
      const response = await fetch(
        `https://api.github.com/repos/${repoFullName}/installation`,
        {
          headers: this.userHeaders(userAccessToken),
        }
      )
      return response.ok
    }
  }

  async getInstallationAccessToken(
    repoFullName: string
  ): Promise<string | null> {
    if (!config.githubAppId || !config.githubAppPrivateKey) {
      return null
    }

    const cached = this.installationTokenCache.get(repoFullName)
    if (cached && cached.expiresAt > Date.now() + 60_000) {
      return cached.token
    }

    const installation = await this.fetchRepoInstallation(repoFullName)
    if (!installation) return null

    const jwt = this.createAppJwt()
    const response = await fetch(
      `https://api.github.com/app/installations/${installation.id}/access_tokens`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${jwt}`,
          'User-Agent': 'ai-code-reviewer',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      }
    )

    if (!response.ok) return null

    const data = (await response.json()) as InstallationTokenResponse
    this.installationTokenCache.set(repoFullName, {
      token: data.token,
      expiresAt: new Date(data.expires_at).getTime(),
    })
    return data.token
  }

  private async fetchRepoInstallation(
    repoFullName: string
  ): Promise<RepoInstallationResponse | null> {
    const jwt = this.createAppJwt()
    const response = await fetch(
      `https://api.github.com/repos/${repoFullName}/installation`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${jwt}`,
          'User-Agent': 'ai-code-reviewer',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      }
    )

    if (response.status === 404) return null
    if (!response.ok) {
      throw new Error(`Failed to fetch installation for ${repoFullName}`)
    }

    return (await response.json()) as RepoInstallationResponse
  }

  private createAppJwt(): string {
    const header = Buffer.from(
      JSON.stringify({ alg: 'RS256', typ: 'JWT' })
    ).toString('base64url')
    const now = Math.floor(Date.now() / 1000)
    const payload = Buffer.from(
      JSON.stringify({
        iat: now - 60,
        exp: now + 600,
        iss: config.githubAppId,
      })
    ).toString('base64url')
    const signingInput = `${header}.${payload}`
    const sign = createSign('RSA-SHA256')
    sign.update(signingInput)
    sign.end()
    const signature = sign.sign(config.githubAppPrivateKey, 'base64url')
    return `${signingInput}.${signature}`
  }

  private userHeaders(accessToken: string): Record<string, string> {
    return {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'User-Agent': 'ai-code-reviewer',
      'X-GitHub-Api-Version': '2022-11-28',
    }
  }
}
