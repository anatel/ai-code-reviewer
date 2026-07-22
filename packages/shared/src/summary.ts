import {
  FINDING_CATEGORIES,
  FINDING_SEVERITIES,
} from './constants.js'
import type { Finding, ReviewSummary } from './schemas.js'

export function emptyCategoryCounts(): Record<
  (typeof FINDING_CATEGORIES)[number],
  number
> {
  return {
    style: 0,
    bug: 0,
    security: 0,
    refactor: 0,
    test: 0,
  }
}

export function emptySeverityCounts(): Record<
  (typeof FINDING_SEVERITIES)[number],
  number
> {
  return {
    info: 0,
    low: 0,
    medium: 0,
    high: 0,
    critical: 0,
  }
}

export function buildReviewSummary(findings: Finding[]): ReviewSummary {
  const byCategory = emptyCategoryCounts()
  const bySeverity = emptySeverityCounts()

  for (const finding of findings) {
    byCategory[finding.category] += 1
    bySeverity[finding.severity] += 1
  }

  return {
    total: findings.length,
    byCategory,
    bySeverity,
  }
}
