# Context

AI Code Reviewer MVP: developers submit code snippets or public GitHub links; a Node API runs Anthropic-powered analysis and persists structured findings; a React dashboard shows session-scoped quality trends.

# Primary Components

| Component | Path | Responsibility |
|---|---|---|
| Web SPA | `apps/web` | Monaco editor, review submission, results UI, dashboard |
| API | `apps/api` | REST API, validation, GitHub fetch, AI orchestration, SQLite |
| Shared | `packages/shared` | Zod schemas, types, constants |

# Data Flow

1. Browser generates `clientSessionId` (localStorage) and sends it as `X-Client-Session-Id`.
2. `POST /api/review` validates input (Zod), optionally fetches public GitHub raw content, calls Anthropic, persists submission/run/findings.
3. `GET /api/review/:id` returns findings for session-owned reviews.
4. Dashboard endpoints aggregate findings for the current session.

```mermaid
flowchart LR
  Web[apps/web] -->|REST + session header| API[apps/api]
  API --> DB[(SQLite)]
  API --> Anthropic[Anthropic API]
  API --> GitHub[GitHub public raw]
```

# Auth and Org Boundaries

- No OAuth or user accounts in MVP.
- Session scoping via `X-Client-Session-Id` (convenience boundary, not security).
- `DASHBOARD_SCOPE=global` optional for local demos only.

# External Dependencies

- Anthropic API (`ANTHROPIC_API_KEY`, server-only via `apps/api/.env`)
- GitHub public raw URLs (unauthenticated, rate-limited)

# Operational Concerns

- SQLite at `apps/api/data/reviews.db` (configurable via `DATABASE_PATH`)
- Rate limit: 10 review submissions per session per hour
- `MOCK_AI=true` or missing API key uses mock findings for local dev
- Structured errors per `.rule/error-handling-rules.md`

# Change Log

- 2026-07-21: Initial MVP architecture documented.
