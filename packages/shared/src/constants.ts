export const FINDING_CATEGORIES = [
  'style',
  'bug',
  'security',
  'refactor',
  'test',
] as const

export const FINDING_SEVERITIES = [
  'info',
  'low',
  'medium',
  'high',
  'critical',
] as const

export const SOURCE_TYPES = ['snippet', 'github', 'github_pr'] as const

export const REVIEW_STATUSES = [
  'pending',
  'running',
  'completed',
  'failed',
] as const

export const SUPPORTED_LANGUAGES = [
  'typescript',
  'javascript',
  'python',
] as const

export const GITHUB_SESSION_COOKIE = 'github_session'
export const GITHUB_OAUTH_STATE_COOKIE = 'github_oauth_state'

export const CLIENT_SESSION_HEADER = 'x-client-session-id'

export const DEFAULT_MAX_CODE_BYTES = 32768
