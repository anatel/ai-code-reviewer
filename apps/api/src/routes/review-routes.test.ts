import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CLIENT_SESSION_HEADER } from '@ai-code-reviewer/shared'
import type { AiReviewOutput } from '@ai-code-reviewer/shared'
import { buildApp } from '../app.js'
import { ReviewService } from '../services/review-service.js'
import { DashboardService } from '../services/dashboard-service.js'
import type { AiReviewAgent } from '../services/ai-review-agent.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const schema = readFileSync(resolve(__dirname, '../../schema.sql'), 'utf-8')

class StubAiAgent implements AiReviewAgent {
  async review(): Promise<AiReviewOutput> {
    return {
      summary: 'Stub review summary',
      findings: [
        {
          category: 'bug',
          severity: 'high',
          title: 'Missing null check',
          description: 'Variable may be null',
          lineStart: 1,
        },
      ],
    }
  }
}

describe('POST /api/review', () => {
  let db: DatabaseSync

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec(schema)
  })

  afterEach(() => {
    db.close()
  })

  it('creates a review with findings', async () => {
    const reviewService = new ReviewService(db, new StubAiAgent())
    const dashboardService = new DashboardService(db)
    const app = await buildApp(
      {
        reviewService,
        dashboardService,
      },
      db
    )

    const response = await app.inject({
      method: 'POST',
      url: '/api/review',
      headers: {
        [CLIENT_SESSION_HEADER]: 'test-session-1',
        'content-type': 'application/json',
      },
      payload: {
        sourceType: 'snippet',
        language: 'typescript',
        code: 'function greet(name: string) { return name.toUpperCase() }',
      },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body.status).toBe('completed')
    expect(body.findings).toHaveLength(1)
    expect(body.findings[0].category).toBe('bug')

    await app.close()
  })

  it('returns 400 without session header', async () => {
    const reviewService = new ReviewService(db, new StubAiAgent())
    const dashboardService = new DashboardService(db)
    const app = await buildApp(
      {
        reviewService,
        dashboardService,
      },
      db
    )

    const response = await app.inject({
      method: 'POST',
      url: '/api/review',
      headers: { 'content-type': 'application/json' },
      payload: {
        sourceType: 'snippet',
        language: 'typescript',
        code: 'const x = 1',
      },
    })

    expect(response.statusCode).toBe(400)
    await app.close()
  })
})
