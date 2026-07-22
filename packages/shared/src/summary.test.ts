import { describe, expect, it } from 'vitest'
import { buildReviewSummary } from './summary.js'
import type { Finding } from './schemas.js'

describe('buildReviewSummary', () => {
  it('aggregates findings by category and severity', () => {
    const findings: Finding[] = [
      {
        category: 'bug',
        severity: 'high',
        title: 'Null check',
        description: 'Missing null guard',
      },
      {
        category: 'style',
        severity: 'low',
        title: 'Naming',
        description: 'Use camelCase',
      },
    ]

    const summary = buildReviewSummary(findings)

    expect(summary.total).toBe(2)
    expect(summary.byCategory.bug).toBe(1)
    expect(summary.byCategory.style).toBe(1)
    expect(summary.bySeverity.high).toBe(1)
    expect(summary.bySeverity.low).toBe(1)
  })
})
