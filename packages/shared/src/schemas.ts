import { z } from 'zod'
import {
  FINDING_CATEGORIES,
  FINDING_SEVERITIES,
  REVIEW_STATUSES,
  SOURCE_TYPES,
  SUPPORTED_LANGUAGES,
} from './constants.js'

export const FindingCategorySchema = z.enum(FINDING_CATEGORIES)
export const FindingSeveritySchema = z.enum(FINDING_SEVERITIES)
export const SourceTypeSchema = z.enum(SOURCE_TYPES)
export const ReviewStatusSchema = z.enum(REVIEW_STATUSES)
export const SupportedLanguageSchema = z.enum(SUPPORTED_LANGUAGES)

export const FindingSchema = z.object({
  id: z.string().uuid().optional(),
  category: FindingCategorySchema,
  severity: FindingSeveritySchema,
  title: z.string().min(1),
  description: z.string().min(1),
  lineStart: z.number().int().positive().optional(),
  lineEnd: z.number().int().positive().optional(),
  suggestionCode: z.string().optional(),
})

export const AiReviewOutputSchema = z.object({
  findings: z.array(
    FindingSchema.omit({ id: true })
  ),
  summary: z.string().min(1),
})

export const CreateReviewRequestSchema = z
  .object({
    sourceType: SourceTypeSchema,
    language: SupportedLanguageSchema.optional(),
    sourceLabel: z.string().max(255).optional(),
    code: z.string().optional(),
    githubUrl: z.string().url().optional(),
    githubPrUrl: z.string().url().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.sourceType === 'snippet') {
      if (!data.code?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Code is required for snippet submissions',
          path: ['code'],
        })
      }
      if (!data.language) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Language is required for snippet submissions',
          path: ['language'],
        })
      }
    }
    if (data.sourceType === 'github' && !data.githubUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'GitHub URL is required for github submissions',
        path: ['githubUrl'],
      })
    }
    if (data.sourceType === 'github_pr' && !data.githubPrUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'GitHub PR URL is required for github_pr submissions',
        path: ['githubPrUrl'],
      })
    }
  })

export const ReviewSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  byCategory: z.record(FindingCategorySchema, z.number().int().nonnegative()),
  bySeverity: z.record(FindingSeveritySchema, z.number().int().nonnegative()),
})

export const ReviewResponseSchema = z.object({
  reviewId: z.string().uuid(),
  status: ReviewStatusSchema,
  sourceType: SourceTypeSchema,
  sourceLabel: z.string().nullable(),
  language: z.string().nullable(),
  summary: ReviewSummarySchema,
  aiSummary: z.string().optional(),
  findings: z.array(FindingSchema),
  createdAt: z.string(),
  errorMessage: z.string().optional(),
  githubRepoFullName: z.string().nullable().optional(),
  githubPrNumber: z.number().int().positive().nullable().optional(),
  prCommentPosted: z.boolean().optional(),
})

export const DashboardSummarySchema = z.object({
  totalReviews: z.number().int().nonnegative(),
  totalFindings: z.number().int().nonnegative(),
  byCategory: z.record(FindingCategorySchema, z.number().int().nonnegative()),
  bySeverity: z.record(FindingSeveritySchema, z.number().int().nonnegative()),
  reviewsPerDay: z.array(
    z.object({
      date: z.string(),
      count: z.number().int().nonnegative(),
    })
  ),
  findingsPerCategoryPerDay: z.array(
    z.object({
      date: z.string(),
      category: FindingCategorySchema,
      count: z.number().int().nonnegative(),
    })
  ),
})

export const DashboardReviewItemSchema = z.object({
  reviewId: z.string().uuid(),
  sourceType: SourceTypeSchema,
  sourceLabel: z.string().nullable(),
  status: ReviewStatusSchema,
  createdAt: z.string(),
  findingCount: z.number().int().nonnegative(),
  highSeverityCount: z.number().int().nonnegative(),
})

export const DashboardReviewsResponseSchema = z.object({
  items: z.array(DashboardReviewItemSchema),
  total: z.number().int().nonnegative(),
})

export const AuthMeResponseSchema = z.object({
  connected: z.boolean(),
  githubLogin: z.string().optional(),
  avatarUrl: z.string().url().optional(),
  connectedAt: z.string().optional(),
})

export const GithubRepoSchema = z.object({
  id: z.number(),
  fullName: z.string(),
  name: z.string(),
  owner: z.string(),
  private: z.boolean(),
  htmlUrl: z.string().url(),
  appInstalled: z.boolean(),
})

export const GithubReposResponseSchema = z.object({
  items: z.array(GithubRepoSchema),
  page: z.number().int().positive(),
  hasMore: z.boolean(),
})

export const GithubAppInstallUrlResponseSchema = z.object({
  installUrl: z.string().url(),
  appInstalled: z.boolean(),
})

export const PostReviewToPrResponseSchema = z.object({
  posted: z.boolean(),
  githubReviewId: z.number().optional(),
  message: z.string(),
})

export type FindingCategory = z.infer<typeof FindingCategorySchema>
export type FindingSeverity = z.infer<typeof FindingSeveritySchema>
export type SourceType = z.infer<typeof SourceTypeSchema>
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>
export type SupportedLanguage = z.infer<typeof SupportedLanguageSchema>
export type Finding = z.infer<typeof FindingSchema>
export type AiReviewOutput = z.infer<typeof AiReviewOutputSchema>
export type CreateReviewRequest = z.infer<typeof CreateReviewRequestSchema>
export type ReviewSummary = z.infer<typeof ReviewSummarySchema>
export type ReviewResponse = z.infer<typeof ReviewResponseSchema>
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>
export type DashboardReviewItem = z.infer<typeof DashboardReviewItemSchema>
export type DashboardReviewsResponse = z.infer<typeof DashboardReviewsResponseSchema>
export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>
export type GithubRepo = z.infer<typeof GithubRepoSchema>
export type GithubReposResponse = z.infer<typeof GithubReposResponseSchema>
export type GithubAppInstallUrlResponse = z.infer<typeof GithubAppInstallUrlResponseSchema>
export type PostReviewToPrResponse = z.infer<typeof PostReviewToPrResponseSchema>
