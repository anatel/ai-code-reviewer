import { describe, expect, it } from 'vitest'
import {
  decryptGithubSession,
  encryptGithubSession,
  getGithubSessionFromCookie,
} from './github-session-cookie.js'

const payload = {
  accessToken: 'gho_test_token',
  scope: 'read:user repo',
  githubId: 1,
  githubLogin: 'octocat',
  avatarUrl: 'https://github.com/images/error/octocat_happy.gif',
  connectedAt: '2026-07-23T00:00:00.000Z',
}

describe('github session cookie', () => {
  it('round-trips encryption', () => {
    const encrypted = encryptGithubSession(payload, 'test-secret-key')
    expect(decryptGithubSession(encrypted, 'test-secret-key')).toEqual(payload)
  })

  it('returns null for tampered cookie', () => {
    const encrypted = encryptGithubSession(payload, 'test-secret-key')
    expect(decryptGithubSession(`${encrypted}x`, 'test-secret-key')).toBeNull()
  })

  it('reads cookie from header', () => {
    const encrypted = encryptGithubSession(payload, 'test-secret-key')
    const header = `other=1; github_session=${encodeURIComponent(encrypted)}`
    expect(getGithubSessionFromCookie(header, 'test-secret-key')).toEqual(
      payload
    )
  })
})
