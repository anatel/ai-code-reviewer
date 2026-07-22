import { GithubFetchError } from '../lib/errors.js'
import { extractGithubLabel, parseGithubUrl } from '../lib/github-url.js'

export class PublicGitHubFetcher {
  async fetchFileContent(githubUrl: string): Promise<{
    code: string
    sourceLabel: string
  }> {
    let rawUrl: string
    try {
      rawUrl = parseGithubUrl(githubUrl)
    } catch (error) {
      throw new ValidationGithubError(
        error instanceof Error ? error.message : 'Invalid GitHub URL'
      )
    }

    const response = await fetch(rawUrl, {
      headers: {
        'User-Agent': 'ai-code-reviewer-mvp',
        Accept: 'text/plain, application/octet-stream',
      },
    })

    if (response.status === 404) {
      throw new GithubFetchError(
        'File not found. The repo may be private or the URL may be incorrect.',
        422,
        'GITHUB_NOT_FOUND'
      )
    }

    if (response.status === 403 || response.status === 401) {
      throw new GithubFetchError(
        'Unable to access this GitHub file. It may be private or rate-limited.',
        422,
        'GITHUB_FORBIDDEN'
      )
    }

    if (response.status === 429) {
      throw new GithubFetchError(
        'GitHub rate limit exceeded. Try again later or paste a code snippet instead.',
        429,
        'GITHUB_RATE_LIMIT'
      )
    }

    if (!response.ok) {
      throw new GithubFetchError(
        `Failed to fetch GitHub file (status ${response.status})`,
        502
      )
    }

    const code = await response.text()
    return {
      code,
      sourceLabel: extractGithubLabel(githubUrl),
    }
  }
}

class ValidationGithubError extends GithubFetchError {
  constructor(message: string) {
    super(message, 400, 'GITHUB_INVALID_URL')
  }
}
