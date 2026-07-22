import {
  emptyCategoryCounts,
  emptySeverityCounts,
  type DashboardReviewItem,
  type DashboardReviewsResponse,
  type DashboardSummary,
  type FindingCategory,
  type FindingSeverity,
} from '@ai-code-reviewer/shared'
import type { Db } from '../db.js'
import { config } from '../config.js'

export class DashboardService {
  constructor(private readonly db: Db) {}

  private sessionWhere(clientSessionId: string): {
    sql: string
    params: string[]
  } {
    if (config.dashboardScope === 'global') {
      return { sql: '1=1', params: [] }
    }
    return { sql: 'rs.client_session_id = ?', params: [clientSessionId] }
  }

  getSummary(clientSessionId: string): DashboardSummary {
    const { sql, params } = this.sessionWhere(clientSessionId)

    const totalReviews = (
      this.db
        .prepare(
          `SELECT COUNT(*) as count FROM review_submission rs WHERE ${sql}`
        )
        .get(...params) as { count: number }
    ).count

    const findingRows = this.db
      .prepare(
        `
        SELECT f.category, f.severity
        FROM finding f
        JOIN review_run rr ON rr.id = f.review_run_id
        JOIN review_submission rs ON rs.id = rr.submission_id
        WHERE ${sql} AND rr.status = 'completed'
      `
      )
      .all(...params) as {
      category: FindingCategory
      severity: FindingSeverity
    }[]

    const byCategory = emptyCategoryCounts()
    const bySeverity = emptySeverityCounts()

    for (const row of findingRows) {
      byCategory[row.category] += 1
      bySeverity[row.severity] += 1
    }

    const reviewsPerDay = this.db
      .prepare(
        `
        SELECT date(rs.created_at) as date, COUNT(*) as count
        FROM review_submission rs
        WHERE ${sql}
          AND rs.created_at >= datetime('now', '-7 days')
        GROUP BY date(rs.created_at)
        ORDER BY date ASC
      `
      )
      .all(...params) as { date: string; count: number }[]

    const findingsPerCategoryPerDay = this.db
      .prepare(
        `
        SELECT date(rs.created_at) as date, f.category, COUNT(*) as count
        FROM finding f
        JOIN review_run rr ON rr.id = f.review_run_id
        JOIN review_submission rs ON rs.id = rr.submission_id
        WHERE ${sql}
          AND rs.created_at >= datetime('now', '-7 days')
        GROUP BY date(rs.created_at), f.category
        ORDER BY date ASC, f.category ASC
      `
      )
      .all(...params) as {
      date: string
      category: FindingCategory
      count: number
    }[]

    return {
      totalReviews,
      totalFindings: findingRows.length,
      byCategory,
      bySeverity,
      reviewsPerDay,
      findingsPerCategoryPerDay,
    }
  }

  listReviews(
    clientSessionId: string,
    limit = 20,
    offset = 0
  ): DashboardReviewsResponse {
    const { sql, params } = this.sessionWhere(clientSessionId)

    const total = (
      this.db
        .prepare(
          `SELECT COUNT(*) as count FROM review_submission rs WHERE ${sql}`
        )
        .get(...params) as { count: number }
    ).count

    const rows = this.db
      .prepare(
        `
        SELECT
          rs.id as reviewId,
          rs.source_type as sourceType,
          rs.source_label as sourceLabel,
          rs.created_at as createdAt,
          rr.status as status,
          COUNT(f.id) as findingCount,
          SUM(CASE WHEN f.severity IN ('high', 'critical') THEN 1 ELSE 0 END) as highSeverityCount
        FROM review_submission rs
        LEFT JOIN review_run rr ON rr.submission_id = rs.id
        LEFT JOIN finding f ON f.review_run_id = rr.id
        WHERE ${sql}
        GROUP BY rs.id
        ORDER BY rs.created_at DESC
        LIMIT ? OFFSET ?
      `
      )
      .all(...params, limit, offset) as DashboardReviewItem[]

    return { items: rows, total }
  }
}
