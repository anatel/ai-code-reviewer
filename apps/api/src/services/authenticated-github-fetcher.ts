import type { GithubRepo } from '@ai-code-reviewer/shared'
import type { GithubSessionPayload } from '../lib/github-session-cookie.js'
import { parseGithubPrUrl } from '../lib/github-pr-url.js'
import { GithubFetchError } from '../lib/errors.js'

interface GithubApiFile {
  filename: string
  patch?: string
  status: string
}

export interface PrDiffResult {
  code: string
  sourceLabel: string
  repoFullName: string
  pullNumber: number
  primaryFilePath?: string
}

export class AuthenticatedGithubFetcher {
  async fetchPrDiff(
    githubPrUrl: string,
    session: GithubSessionPayload
  ): Promise<PrDiffResult> {
    const parsed = parseGithubPrUrl(githubPrUrl)
    const files = await this.fetchPrFiles(
      parsed.fullName,
      parsed.pullNumber,
      session.accessToken
    )

    if (files.length === 0) {
      throw new GithubFetchError(
        'Pull request has no reviewable file changes',
        422,
        'GITHUB_PR_EMPTY'
      )
    }

    const chunks: string[] = []
    let primaryFilePath: string | undefined

    for (const file of files) {
      if (!file.patch || file.status === 'removed') continue
      if (!primaryFilePath) primaryFilePath = file.filename
      chunks.push(`### File: ${file.filename}\n\n\`\`\`diff\n${file.patch}\n\`\`\``)
    }

    if (chunks.length === 0) {
      throw new GithubFetchError(
        'Pull request changes are too large to fetch as patches. Try a smaller PR.',
        422,
        'GITHUB_PR_TOO_LARGE'
      )
    }

    return {
      code: chunks.join('\n\n'),
      sourceLabel: `${parsed.fullName}#${parsed.pullNumber}`,
      repoFullName: parsed.fullName,
      pullNumber: parsed.pullNumber,
      primaryFilePath,
    }
  }

  async listRepos(
    session: GithubSessionPayload,
    page = 1,
    perPage = 30
  ): Promise<{ items: GithubRepo[]; hasMore: boolean }> {
    const response = await fetch(
      `https://api.github.com/user/repos?per_page=${perPage}&page=${page}&sort=updated`,
      { headers: this.headers(session.accessToken) }
    )

    if (response.status === 401) {
      throw new GithubFetchError('GitHub token is invalid or expired', 401)
    }
    if (!response.ok) {
      throw new GithubFetchError(
        'Failed to list GitHub repositories',
        response.status === 403 ? 403 : 502
      )
    }

    const repos = (await response.json()) as Array<{
      id: number
      full_name: string
      name: string
      owner: { login: string }
      private: boolean
      html_url: string
    }>

    const linkHeader = response.headers.get('link')
    const hasMore = Boolean(linkHeader?.includes('rel="next"'))

    return {
      hasMore,
      items: repos.map((repo) => ({
        id: repo.id,
        fullName: repo.full_name,
        name: repo.name,
        owner: repo.owner.login,
        private: repo.private,
        htmlUrl: repo.html_url,
        appInstalled: false,
      })),
    }
  }

  private async fetchPrFiles(
    repoFullName: string,
    pullNumber: number,
    accessToken: string
  ): Promise<GithubApiFile[]> {
    const response = await fetch(
      `https://api.github.com/repos/${repoFullName}/pulls/${pullNumber}/files?per_page=100`,
      { headers: this.headers(accessToken) }
    )

    if (response.status === 404) {
      throw new GithubFetchError('Pull request not found', 404, 'GITHUB_NOT_FOUND')
    }
    if (response.status === 403) {
      throw new GithubFetchError(
        'No access to this pull request',
        403,
        'GITHUB_FORBIDDEN'
      )
    }
    if (!response.ok) {
      throw new GithubFetchError(
        'Failed to fetch pull request files',
        response.status === 401 ? 401 : 502
      )
    }

    return (await response.json()) as GithubApiFile[]
  }

  private headers(accessToken: string): Record<string, string> {
    return {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'User-Agent': 'ai-code-reviewer',
      'X-GitHub-Api-Version': '2022-11-28',
    }
  }
}
