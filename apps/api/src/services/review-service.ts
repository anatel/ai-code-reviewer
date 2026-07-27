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
import type { GithubSessionPayload } from '../lib/github-session-cookie.js'
import {
  AiReviewError,
  AppError,
  ForbiddenError,
  GithubFetchError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../lib/errors.js'
import type { AiReviewAgent } from './ai-review-agent.js'
import { PublicGitHubFetcher } from './public-github-fetcher.js'
import type { AuthenticatedGithubFetcher } from './authenticated-github-fetcher.js'
import type { GitHubAppService } from './github-app-service.js'
import type { PrCommentService } from './pr-comment-service.js'

interface SubmissionRow {
  id: string
  client_session_id: string
  source_type: SourceType
  source_label: string | null
  language: string | null
  github_url: string | null
  github_repo_full_name: string | null
  github_pr_number: number | null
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
    private readonly githubFetcher = new PublicGitHubFetcher(),
    private readonly authenticatedGithubFetcher?: AuthenticatedGithubFetcher,
    private readonly githubAppService?: GitHubAppService,
    private readonly prCommentService?: PrCommentService
  ) {}

  async createReview(
    clientSessionId: string,
    request: CreateReviewRequest,
    githubSession?: GithubSessionPayload | null
  ): Promise<ReviewResponse> {
    let code = request.code?.trim() ?? ''
    let sourceLabel = request.sourceLabel ?? null
    const language = request.language ?? null
    let githubUrl = request.githubUrl ?? null
    let githubRepoFullName: string | null = null
    let githubPrNumber: number | null = null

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

    if (request.sourceType === 'github_pr') {
      if (!config.enableGithubOauth) {
        throw new ValidationError('GitHub PR reviews are disabled')
      }
      if (!githubSession) {
        throw new UnauthorizedError('Connect GitHub to review pull requests')
      }
      if (!this.authenticatedGithubFetcher || !this.githubAppService) {
        throw new ValidationError('GitHub PR reviews are not configured')
      }

      const fetched = await this.authenticatedGithubFetcher.fetchPrDiff(
        request.githubPrUrl!,
        githubSession
      )

      const appInstalled = await this.githubAppService.isAppInstalledOnRepo(
        fetched.repoFullName,
        githubSession.accessToken
      )
      if (!appInstalled) {
        throw new ForbiddenError(
          'AI Reviewer GitHub App is not installed on this repository. Install the app before reviewing pull requests.',
          'GITHUB_APP_NOT_INSTALLED'
        )
      }

      code = fetched.code
      sourceLabel = fetched.sourceLabel
      githubUrl = request.githubPrUrl ?? null
      githubRepoFullName = fetched.repoFullName
      githubPrNumber = fetched.pullNumber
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
        id, client_session_id, source_type, source_label, language,
        github_url, github_repo_full_name, github_pr_number, code_content, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      submissionId,
      clientSessionId,
      request.sourceType,
      sourceLabel,
      language,
      githubUrl,
      githubRepoFullName,
      githubPrNumber,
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
        aiResult.summary,
        undefined,
        githubRepoFullName,
        githubPrNumber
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

      if (
        error instanceof GithubFetchError ||
        error instanceof ValidationError ||
        error instanceof UnauthorizedError ||
        error instanceof ForbiddenError
      ) {
        throw error
      }

      throw new AiReviewError(errorMessage)
    }
  }

  async postReviewToPr(
    reviewId: string,
    clientSessionId: string,
    force = false
  ) {
    if (!this.prCommentService) {
      throw new ValidationError('PR commenting is not configured')
    }

    const submission = this.db
      .prepare(`SELECT * FROM review_submission WHERE id = ?`)
      .get(reviewId) as SubmissionRow | undefined

    if (!submission || submission.client_session_id !== clientSessionId) {
      throw new NotFoundError('Review not found')
    }

    if (submission.source_type !== 'github_pr') {
      throw new ValidationError('Only GitHub PR reviews can be posted to a pull request')
    }

    if (!submission.github_repo_full_name || !submission.github_pr_number) {
      throw new ValidationError('Review is missing pull request metadata')
    }

    const run = this.db
      .prepare(
        `SELECT * FROM review_run WHERE submission_id = ? ORDER BY started_at DESC LIMIT 1`
      )
      .get(reviewId) as ReviewRunRow | undefined

    if (!run || run.status !== 'completed') {
      throw new ValidationError('Review must be completed before posting to PR')
    }

    const findingRows = this.db
      .prepare(`SELECT * FROM finding WHERE review_run_id = ?`)
      .all(run.id) as unknown as FindingRow[]

    const findings = findingRows.map((row) => this.mapFinding(row))

    return this.prCommentService.postReviewToPr(
      run.id,
      submission.github_repo_full_name,
      submission.github_pr_number,
      findings,
      run.ai_summary,
      extractPrimaryFilePath(submission.code_content),
      force
    )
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
    const prCommentPosted = Boolean(
      this.db
        .prepare(
          `SELECT 1 FROM pr_comment_post WHERE review_run_id = ? AND status = 'posted'`
        )
        .get(run.id)
    )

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
      run.error_message ?? undefined,
      submission.github_repo_full_name,
      submission.github_pr_number,
      prCommentPosted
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
    errorMessage?: string,
    githubRepoFullName?: string | null,
    githubPrNumber?: number | null,
    prCommentPosted?: boolean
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
      githubRepoFullName: githubRepoFullName ?? null,
      githubPrNumber: githubPrNumber ?? null,
      prCommentPosted,
    }
  }
}

function extractPrimaryFilePath(code: string): string | undefined {
  const match = code.match(/^### File: (.+)$/m)
  return match?.[1]
}
