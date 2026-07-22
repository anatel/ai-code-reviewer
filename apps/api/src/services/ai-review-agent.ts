import Anthropic from '@anthropic-ai/sdk'
import {
  AiReviewOutputSchema,
  type AiReviewOutput,
} from '@ai-code-reviewer/shared'
import { config } from '../config.js'
import { AiReviewError } from '../lib/errors.js'

export interface ReviewInput {
  code: string
  language?: string
  sourceLabel?: string
}

export interface AiReviewAgent {
  review(input: ReviewInput): Promise<AiReviewOutput>
}

const SYSTEM_PROMPT = `You are an expert code reviewer. Analyze the submitted code and return ONLY valid JSON (no markdown fences, no commentary outside JSON) matching this schema:

{
  "findings": [
    {
      "category": "style" | "bug" | "security" | "refactor" | "test",
      "severity": "info" | "low" | "medium" | "high" | "critical",
      "title": "short title",
      "description": "clear explanation",
      "lineStart": optional positive integer,
      "lineEnd": optional positive integer,
      "suggestionCode": optional string with fix or test code
    }
  ],
  "summary": "one paragraph overview"
}

Category definitions:
- style: conventions, readability, consistency
- bug: logic errors, edge cases, likely failures
- security: vulnerability patterns, risky practices (advisory only)
- refactor: clarity, maintainability, structure improvements
- test: missing or suggested unit/integration tests

Severity rubric:
- critical: exploitable security or data loss risk
- high: likely bug or serious security issue
- medium: meaningful issue worth fixing soon
- low: minor improvement
- info: suggestion or nit

Provide at least one finding when issues exist. Include line numbers when possible.`

function extractJson(text: string): unknown {
  const trimmed = text.trim()
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed
  return JSON.parse(candidate)
}

function mockReview(input: ReviewInput): AiReviewOutput {
  return {
    summary: `Mock review for ${input.sourceLabel ?? 'snippet'} (${input.language ?? 'unknown'}).`,
    findings: [
      {
        category: 'style',
        severity: 'low',
        title: 'Mock style finding',
        description: 'This is a mock review because MOCK_AI=true or no API key is set.',
        lineStart: 1,
      },
      {
        category: 'test',
        severity: 'medium',
        title: 'Add tests',
        description: 'Consider adding unit tests for the main code paths.',
        suggestionCode: `// example test\ntest('works', () => expect(true).toBe(true))`,
      },
    ],
  }
}

export class AnthropicReviewAgent implements AiReviewAgent {
  private client: Anthropic | null

  constructor() {
    this.client =
      config.anthropicApiKey && !config.mockAi
        ? new Anthropic({ apiKey: config.anthropicApiKey })
        : null
  }

  async review(input: ReviewInput): Promise<AiReviewOutput> {
    if (!this.client) {
      return mockReview(input)
    }

    const userPrompt = [
      input.sourceLabel ? `File: ${input.sourceLabel}` : null,
      input.language ? `Language: ${input.language}` : null,
      '',
      'Code:',
      '```',
      input.code,
      '```',
    ]
      .filter((line) => line !== null)
      .join('\n')

    let lastError: unknown

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await this.client.messages.create({
          model: config.anthropicModel,
          max_tokens: 4096,
          system: SYSTEM_PROMPT,
          messages: [{ role: 'user', content: userPrompt }],
        })

        const textBlock = response.content.find((block) => block.type === 'text')
        if (!textBlock || textBlock.type !== 'text') {
          throw new AiReviewError('AI returned no text content')
        }

        const parsed = extractJson(textBlock.text)
        return AiReviewOutputSchema.parse(parsed)
      } catch (error) {
        if (error instanceof Error && error.message.includes('not_found_error')) {
          throw new AiReviewError(
            `Anthropic model not found: "${config.anthropicModel}". Update ANTHROPIC_MODEL in apps/api/.env (e.g. claude-haiku-4-5).`
          )
        }
        lastError = error
      }
    }

    const message =
      lastError instanceof Error
        ? lastError.message
        : 'AI review failed after retry'
    throw new AiReviewError(message)
  }
}
