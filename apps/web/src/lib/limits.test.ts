import { describe, expect, it } from 'vitest'
import { DEFAULT_MAX_CODE_BYTES } from '@ai-code-reviewer/shared'

describe('submission limits', () => {
  it('uses 32KB default max code size', () => {
    expect(DEFAULT_MAX_CODE_BYTES).toBe(32768)
  })
})
