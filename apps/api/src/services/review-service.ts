import { v4 as uuid } from 'uuid'
import type {
  CreateReviewRequest,
  Finding,
  ReviewResponse,
  ReviewStatus,
  SourceType,
} from '@ai-code-reviewer/shared'
import { buildReviewSummary } from '@ai-code-reviewer/shared'
import type { Db } from '../db.js'
import { config } from '../config.js'
import {
  AiReviewError,
  AppError,
  GithubFetchError,
  NotFoundError,
  ValidationError,
} from '../lib/errors.js'
import type { AiReviewAgent } from './ai-review-agent.js'
import { PublicGitHubFetcher } from './public-github-fetcher.js'

interface SubmissionRow {
  id: string
  client_session_id: string
  source_type: SourceType
  source_label: string | null
  language: string | null
  github_url: string | null
  code_content: string
  created_at: string
}

interface ReviewRunRow {
  id: string
  submission_id: string
  status: ReviewStatus
  model: string
  error_message: string | null
  ai_summary: string | null
  started_at: string | null
  completed_at: string | null
}

interface FindingRow {
  id: string
  review_run_id: string
  category: Finding['category']
  severity: Finding['severity']
  title: string
  description: string
  line_start: number | null
  line_end: number | null
  suggestion_code: string | null
}

export class ReviewService {
  constructor(
    private readonly db: Db,
    private readonly aiAgent: AiReviewAgent,
    private readonly githubFetcher = new PublicGitHubFetcher()
  ) {}

  async createReview(
    clientSessionId: string,
    request: CreateReviewRequest
  ): Promise<ReviewResponse> {
    let code = request.code?.trim() ?? ''
    let sourceLabel = request.sourceLabel ?? null
    const language = request.language ?? null

    if (request.sourceType === 'github') {
      if (!config.enableGithubLinks) {
        throw new ValidationError('GitHub link submissions are disabled')
      }
      const fetched = await this.githubFetcher.fetchFileContent(
        request.githubUrl!
      )
      code = fetched.code
      sourceLabel = fetched.sourceLabel
    }

    const codeBytes = Buffer.byteLength(code, 'utf8')
    if (codeBytes > config.maxCodeBytes) {
      throw new ValidationError(
        `Code exceeds maximum size of ${config.maxCodeBytes} bytes (${codeBytes} bytes submitted)`
      )
    }

    if (!code.trim()) {
      throw new ValidationError('Code content is empty')
    }

    const submissionId = uuid()
    const reviewRunId = uuid()
    const now = new Date().toISOString()

    this.db.prepare(`
      INSERT INTO review_submission (
        id, client_session_id, source_type, source_label, language, github_url, code_content, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      submissionId,
      clientSessionId,
      request.sourceType,
      sourceLabel,
      language,
      request.githubUrl ?? null,
      code,
      now
    )

    this.db.prepare(`
      INSERT INTO review_run (
        id, submission_id, status, model, started_at
      ) VALUES (?, ?, ?, ?, ?)
    `).run(
      reviewRunId,
      submissionId,
      'running',
      config.anthropicModel,
      now
    )

    try {
      const aiResult = await this.aiAgent.review({
        code,
        language: language ?? undefined,
        sourceLabel: sourceLabel ?? undefined,
      })

      const insertFinding = this.db.prepare(`
        INSERT INTO finding (
          id, review_run_id, category, severity, title, description,
          line_start, line_end, suggestion_code
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)

      const findings: Finding[] = aiResult.findings.map((f) => ({
        id: uuid(),
        category: f.category,
        severity: f.severity,
        title: f.title,
        description: f.description,
        lineStart: f.lineStart,
        lineEnd: f.lineEnd,
        suggestionCode: f.suggestionCode,
      }))

      for (const finding of findings) {
        insertFinding.run(
          finding.id!,
          reviewRunId,
          finding.category,
          finding.severity,
          finding.title,
          finding.description,
          finding.lineStart ?? null,
          finding.lineEnd ?? null,
          finding.suggestionCode ?? null
        )
      }

      this.db
        .prepare(
          `UPDATE review_run SET status = ?, ai_summary = ?, completed_at = ?, error_message = NULL WHERE id = ?`
        )
        .run('completed', aiResult.summary, new Date().toISOString(), reviewRunId)

      return this.buildResponse(
        submissionId,
        reviewRunId,
        'completed',
        request.sourceType,
        sourceLabel,
        language,
        now,
        findings,
        aiResult.summary
      )
    } catch (error) {
      const errorMessage =
        error instanceof AppError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Review failed'

      this.db
        .prepare(
          `UPDATE review_run SET status = ?, error_message = ?, completed_at = ? WHERE id = ?`
        )
        .run('failed', errorMessage, new Date().toISOString(), reviewRunId)

      if (error instanceof GithubFetchError || error instanceof ValidationError) {
        throw error
      }

      throw new AiReviewError(errorMessage)
    }
  }

  getReview(reviewId: string, clientSessionId: string): ReviewResponse {
    const submission = this.db
      .prepare(`SELECT * FROM review_submission WHERE id = ?`)
      .get(reviewId) as SubmissionRow | undefined

    if (!submission) {
      throw new NotFoundError('Review not found')
    }

    if (submission.client_session_id !== clientSessionId) {
      throw new NotFoundError('Review not found')
    }

    const run = this.db
      .prepare(
        `SELECT * FROM review_run WHERE submission_id = ? ORDER BY started_at DESC LIMIT 1`
      )
      .get(reviewId) as ReviewRunRow | undefined

    if (!run) {
      throw new NotFoundError('Review run not found')
    }

    const findingRows = this.db
      .prepare(`SELECT * FROM finding WHERE review_run_id = ? ORDER BY line_start ASC`)
      .all(run.id) as unknown as FindingRow[]

    const findings = findingRows.map((row) => this.mapFinding(row))

    return this.buildResponse(
      submission.id,
      run.id,
      run.status,
      submission.source_type,
      submission.source_label,
      submission.language,
      submission.created_at,
      findings,
      run.ai_summary ?? undefined,
      run.error_message ?? undefined
    )
  }

  private mapFinding(row: FindingRow): Finding {
    return {
      id: row.id,
      category: row.category,
      severity: row.severity,
      title: row.title,
      description: row.description,
      lineStart: row.line_start ?? undefined,
      lineEnd: row.line_end ?? undefined,
      suggestionCode: row.suggestion_code ?? undefined,
    }
  }

  private buildResponse(
    reviewId: string,
    _runId: string,
    status: ReviewStatus,
    sourceType: SourceType,
    sourceLabel: string | null,
    language: string | null,
    createdAt: string,
    findings: Finding[],
    aiSummary?: string,
    errorMessage?: string
  ): ReviewResponse {
    return {
      reviewId,
      status,
      sourceType,
      sourceLabel,
      language,
      createdAt,
      findings,
      summary: buildReviewSummary(findings),
      aiSummary,
      errorMessage,
    }
  }
}
