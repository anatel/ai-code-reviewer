import { describe, expect, it } from 'vitest'
import { parseGithubPrUrl } from './github-pr-url.js'

describe('parseGithubPrUrl', () => {
  it('parses a standard PR URL', () => {
    const result = parseGithubPrUrl(
      'https://github.com/acme/web-app/pull/42'
    )
    expect(result).toEqual({
      owner: 'acme',
      repo: 'web-app',
      pullNumber: 42,
      fullName: 'acme/web-app',
    })
  })

  it('rejects blob URLs', () => {
    expect(() =>
      parseGithubPrUrl(
        'https://github.com/acme/web-app/blob/main/src/index.ts'
      )
    ).toThrow(/PR URL/)
  })
})
