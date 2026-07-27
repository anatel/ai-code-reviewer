import { v4 as uuid } from 'uuid'
import type { Finding } from '@ai-code-reviewer/shared'
import type { Db } from '../db.js'
import { ForbiddenError, ValidationError } from '../lib/errors.js'
import type { GitHubAppService } from './github-app-service.js'

interface PrCommentPostRow {
  id: string
  review_run_id: string
  github_repo_full_name: string
  github_pr_number: number
  github_comment_id: number | null
  github_review_id: number | null
  status: string
}

export class PrCommentService {
  constructor(
    private readonly db: Db,
    private readonly githubAppService: GitHubAppService
  ) {}

  async postReviewToPr(
    reviewRunId: string,
    repoFullName: string,
    pullNumber: number,
    findings: Finding[],
    aiSummary: string | null,
    primaryFilePath: string | undefined,
    force = false
  ): Promise<{ githubReviewId?: number; message: string }> {
    const existing = this.db
      .prepare(`SELECT * FROM pr_comment_post WHERE review_run_id = ?`)
      .get(reviewRunId) as PrCommentPostRow | undefined

    if (existing?.status === 'posted' && !force) {
      return {
        githubReviewId: existing.github_review_id ?? undefined,
        message: 'Review already posted to this pull request',
      }
    }

    const installationToken =
      await this.githubAppService.getInstallationAccessToken(repoFullName)

    if (!installationToken) {
      throw new ForbiddenError(
        'AI Reviewer GitHub App is not installed on this repository. Install the app before posting comments.',
        'GITHUB_APP_NOT_INSTALLED'
      )
    }

    const body = this.formatReviewBody(findings, aiSummary)
    const comments = this.buildInlineComments(findings, primaryFilePath)

    const response = await fetch(
      `https://api.github.com/repos/${repoFullName}/pulls/${pullNumber}/reviews`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${installationToken}`,
          'Content-Type': 'application/json',
          'User-Agent': 'ai-code-reviewer',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({
          body,
          event: 'COMMENT',
          comments,
        }),
      }
    )

    if (!response.ok) {
      const errorText = await response.text()
      this.upsertAuditRow(
        reviewRunId,
        repoFullName,
        pullNumber,
        'failed',
        null,
        errorText.slice(0, 500)
      )
      throw new ValidationError('Failed to post review comments to GitHub')
    }

    const result = (await response.json()) as { id: number }
    this.upsertAuditRow(
      reviewRunId,
      repoFullName,
      pullNumber,
      'posted',
      result.id
    )

    return {
      githubReviewId: result.id,
      message: 'Review posted to pull request as AI Reviewer',
    }
  }

  private formatReviewBody(
    findings: Finding[],
    aiSummary: string | null
  ): string {
    const lines = ['## AI Reviewer', '']
    if (aiSummary) {
      lines.push(aiSummary, '')
    }
    if (findings.length === 0) {
      lines.push('No findings.')
      return lines.join('\n')
    }

    lines.push('### Findings', '')
    for (const finding of findings) {
      lines.push(
        `- **${finding.severity.toUpperCase()}** [${finding.category}] ${finding.title}: ${finding.description}`
      )
    }
    return lines.join('\n')
  }

  private buildInlineComments(
    findings: Finding[],
    primaryFilePath?: string
  ): Array<{ path: string; line: number; body: string }> {
    if (!primaryFilePath) return []

    return findings
      .filter((finding) => finding.lineStart)
      .slice(0, 20)
      .map((finding) => ({
        path: primaryFilePath,
        line: finding.lineStart!,
        body: `**${finding.severity}** [${finding.category}] ${finding.title}\n\n${finding.description}`,
      }))
  }

  private upsertAuditRow(
    reviewRunId: string,
    repoFullName: string,
    pullNumber: number,
    status: string,
    githubReviewId: number | null,
    errorMessage?: string
  ) {
    const existing = this.db
      .prepare(`SELECT id FROM pr_comment_post WHERE review_run_id = ?`)
      .get(reviewRunId) as { id: string } | undefined

    if (existing) {
      this.db
        .prepare(
          `UPDATE pr_comment_post
           SET status = ?, github_review_id = ?, error_message = ?, posted_at = ?
           WHERE review_run_id = ?`
        )
        .run(
          status,
          githubReviewId,
          errorMessage ?? null,
          status === 'posted' ? new Date().toISOString() : null,
          reviewRunId
        )
      return
    }

    this.db
      .prepare(
        `INSERT INTO pr_comment_post (
          id, review_run_id, github_repo_full_name, github_pr_number,
          github_review_id, status, error_message, posted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        uuid(),
        reviewRunId,
        repoFullName,
        pullNumber,
        githubReviewId,
        status,
        errorMessage ?? null,
        status === 'posted' ? new Date().toISOString() : null
      )
  }
}
