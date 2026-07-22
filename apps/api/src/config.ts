import { config as loadEnv } from 'dotenv'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_MAX_CODE_BYTES } from '@ai-code-reviewer/shared'

const __dirname = dirname(fileURLToPath(import.meta.url))

loadEnv({ path: resolve(__dirname, '../.env') })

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
}
