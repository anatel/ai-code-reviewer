# AI Code Reviewer

AI-powered code review and quality dashboard. Submit code snippets or public GitHub links; get structured feedback on style, bugs, security, refactors, and tests.

## Stack

- **Web:** React + TypeScript + Vite + Monaco Editor
- **API:** Node + TypeScript + Fastify + SQLite
- **AI:** Anthropic (Claude)

## Quick start

### Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io/) 9+

### Setup

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
# Add your ANTHROPIC_API_KEY to apps/api/.env
# Or set MOCK_AI=true for mock findings without an API key
# Restart the API after changing apps/api/.env (tsx watch does not reload .env)
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:3001

### Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Build shared package and start web + API |
| `pnpm build` | Production build for all packages |
| `pnpm test` | Run tests in all packages |

## Project layout

| Path | Purpose |
|---|---|
| `apps/web` | React SPA — review submission, results, dashboard |
| `apps/api` | REST API — validation, GitHub fetch, AI review, SQLite |
| `packages/shared` | Zod schemas and shared TypeScript types |
| `.doc/` | Product definition, architecture, glossary |
| `.plan/` | Implementation plans |

See [`.doc/architecture.md`](.doc/architecture.md) for data flow and [`.plan/001-2026-07-21-mvp.md`](.plan/001-2026-07-21-mvp.md) for the MVP plan.

## Environment variables

**API** (`apps/api/.env`):

| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic API key (server-only) |
| `ANTHROPIC_MODEL` | Default `claude-haiku-4-5` (see [Anthropic models](https://platform.claude.com/docs/en/about-claude/models/overview)) |
| `DATABASE_PATH` | SQLite file path |
| `MAX_CODE_BYTES` | Max submission size (default 32768) |
| `MOCK_AI` | Set `true` to skip Anthropic and return mock findings |
| `DASHBOARD_SCOPE` | `session` (default) or `global` |

**Web** (`apps/web/.env` — optional):

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | API origin (empty = use Vite proxy) |

## Agent infrastructure

This repo also includes reusable agent scaffolding. See [AGENTS.md](AGENTS.md), [`.rule/`](.rule/), and [`.doc/`](.doc/).
