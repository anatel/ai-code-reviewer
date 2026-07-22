export function parseGithubUrl(url: string): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('Invalid URL')
  }

  if (parsed.hostname === 'raw.githubusercontent.com') {
    return parsed.toString()
  }

  if (parsed.hostname !== 'github.com') {
    throw new Error('Only GitHub URLs are supported')
  }

  const match = parsed.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/)
  if (!match) {
    throw new Error(
      'Expected a GitHub blob URL like https://github.com/owner/repo/blob/branch/path/to/file'
    )
  }

  const [, owner, repo, refAndPath] = match
  return `https://raw.githubusercontent.com/${owner}/${repo}/${refAndPath}`
}

export function extractGithubLabel(url: string): string {
  try {
    const parsed = new URL(url)
    const parts = parsed.pathname.split('/')
    return parts.slice(parts.indexOf('blob') + 2).join('/') || url
  } catch {
    return url
  }
}
