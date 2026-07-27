export interface ParsedPrUrl {
  owner: string
  repo: string
  pullNumber: number
  fullName: string
}

export function parseGithubPrUrl(url: string): ParsedPrUrl {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('Invalid URL')
  }

  if (parsed.hostname !== 'github.com') {
    throw new Error('Only GitHub PR URLs are supported')
  }

  const match = parsed.pathname.match(/^\/([^/]+)\/([^/]+)\/pull\/(\d+)\/?$/)
  if (!match) {
    throw new Error(
      'Expected a GitHub PR URL like https://github.com/owner/repo/pull/123'
    )
  }

  const [, owner, repo, pullNumberRaw] = match
  const pullNumber = Number(pullNumberRaw)
  if (!Number.isInteger(pullNumber) || pullNumber < 1) {
    throw new Error('Invalid pull request number')
  }

  return {
    owner,
    repo,
    pullNumber,
    fullName: `${owner}/${repo}`,
  }
}
