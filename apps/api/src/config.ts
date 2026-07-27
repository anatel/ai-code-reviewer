import { config as loadEnv } from 'dotenv'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_MAX_CODE_BYTES } from '@ai-code-reviewer/shared'

const __dirname = dirname(fileURLToPath(import.meta.url))

loadEnv({ path: resolve(__dirname, '../.env') })

function readEnv(key: string, fallback = ''): string {
  return process.env[key] ?? fallback
}

export const config = {
  port: Number(process.env.PORT ?? 3001),
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '',
  anthropicModel: process.env.ANTHROPIC_MODEL ?? 'claude-haiku-4-5',
  databasePath: resolve(
    __dirname,
    '..',
    process.env.DATABASE_PATH ?? './data/reviews.db'
  ),
  maxCodeBytes: Number(process.env.MAX_CODE_BYTES ?? DEFAULT_MAX_CODE_BYTES),
  dashboardScope: (process.env.DASHBOARD_SCOPE ?? 'session') as
    | 'session'
    | 'global',
  enableGithubLinks: process.env.ENABLE_GITHUB_LINKS !== 'false',
  mockAi: process.env.MOCK_AI === 'true',
  get enableGithubOauth() {
    return readEnv('ENABLE_GITHUB_OAUTH') === 'true'
  },
  get githubClientId() {
    return readEnv('GITHUB_CLIENT_ID')
  },
  get githubClientSecret() {
    return readEnv('GITHUB_CLIENT_SECRET')
  },
  get githubOauthCallbackUrl() {
    return (
      readEnv('GITHUB_OAUTH_CALLBACK_URL') ||
      `${readEnv('WEB_APP_URL', 'http://localhost:5173')}/api/auth/github/callback`
    )
  },
  get githubAppId() {
    return readEnv('GITHUB_APP_ID')
  },
  get githubAppPrivateKey() {
    return readEnv('GITHUB_APP_PRIVATE_KEY').replace(/\\n/g, '\n')
  },
  get githubAppSlug() {
    return readEnv('GITHUB_APP_SLUG', 'ai-reviewer')
  },
  get sessionSecret() {
    return readEnv('SESSION_SECRET', 'dev-session-secret-change-me')
  },
  get tokenEncryptionKey() {
    return readEnv(
      'TOKEN_ENCRYPTION_KEY',
      'dev-token-encryption-key-change-me'
    )
  },
  get webAppUrl() {
    return readEnv('WEB_APP_URL', 'http://localhost:5173')
  },
  get isProduction() {
    return process.env.NODE_ENV === 'production'
  },
}
