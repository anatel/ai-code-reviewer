import { describe, expect, it } from 'vitest'
import { extractGithubLabel, parseGithubUrl } from './github-url.js'

describe('parseGithubUrl', () => {
  it('converts blob URLs to raw URLs', () => {
    expect(
      parseGithubUrl(
        'https://github.com/facebook/react/blob/main/packages/react/index.js'
      )
    ).toBe(
      'https://raw.githubusercontent.com/facebook/react/main/packages/react/index.js'
    )
  })

  it('passes through raw URLs', () => {
    const raw =
      'https://raw.githubusercontent.com/facebook/react/main/README.md'
    expect(parseGithubUrl(raw)).toBe(raw)
  })

  it('rejects non-github hosts', () => {
    expect(() => parseGithubUrl('https://example.com/file.ts')).toThrow(
      'Only GitHub URLs'
    )
  })
})

describe('extractGithubLabel', () => {
  it('extracts file path from blob URL', () => {
    expect(
      extractGithubLabel(
        'https://github.com/o/r/blob/main/src/auth.ts'
      )
    ).toBe('src/auth.ts')
  })
})
