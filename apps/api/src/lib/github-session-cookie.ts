import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto'
import { GITHUB_SESSION_COOKIE } from '@ai-code-reviewer/shared'

export interface GithubSessionPayload {
  accessToken: string
  scope: string
  githubId: number
  githubLogin: string
  avatarUrl: string
  connectedAt: string
}

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12

function deriveKey(secret: string): Buffer {
  return createHash('sha256').update(secret).digest()
}

export function encryptGithubSession(
  payload: GithubSessionPayload,
  encryptionKey: string
): string {
  const key = deriveKey(encryptionKey)
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  const plaintext = JSON.stringify(payload)
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ])
  const authTag = cipher.getAuthTag()
  return Buffer.concat([iv, authTag, encrypted]).toString('base64url')
}

export function decryptGithubSession(
  value: string,
  encryptionKey: string
): GithubSessionPayload | null {
  try {
    const data = Buffer.from(value, 'base64url')
    const iv = data.subarray(0, IV_LENGTH)
    const authTag = data.subarray(IV_LENGTH, IV_LENGTH + 16)
    const encrypted = data.subarray(IV_LENGTH + 16)
    const key = deriveKey(encryptionKey)
    const decipher = createDecipheriv(ALGORITHM, key, iv)
    decipher.setAuthTag(authTag)
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8')
    return JSON.parse(decrypted) as GithubSessionPayload
  } catch {
    return null
  }
}

export function getGithubSessionFromCookie(
  cookieHeader: string | undefined,
  encryptionKey: string
): GithubSessionPayload | null {
  if (!cookieHeader) return null

  const parts = cookieHeader.split(';')
  for (const part of parts) {
    const [rawName, ...rawValueParts] = part.trim().split('=')
    if (rawName !== GITHUB_SESSION_COOKIE) continue
    const rawValue = rawValueParts.join('=')
    if (!rawValue) return null
    const value = decodeURIComponent(rawValue)
    return decryptGithubSession(value, encryptionKey)
  }

  return null
}

export function githubSessionCookieOptions(isProduction: boolean) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  }
}
