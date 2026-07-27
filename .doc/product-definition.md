# Product Definition

## Purpose
- Define shared product intent so planning, architecture, and delivery stay aligned.

## Product Vision
- Become the default AI code reviewer and quality dashboard for developers: upload a snippet or paste a GitHub link, connect GitHub via OAuth to link repositories, and get actionable style, bug, security, refactor, and test feedback in one place—with optional direct review comments posted on pull requests—and track quality trends over time.

## Target Users
- Primary users:
	- Individual developers and small teams shipping code frequently.
	- Want fast, consistent review feedback without waiting on a human reviewer for every change.
- Secondary users:
	- Tech leads and engineering managers who need a quality overview across reviews and repositories.
	- Security-minded reviewers who want early warning signals before merge.

## Problem Statement
- Code review is slow, inconsistent, and easy to skip under delivery pressure. Style nits, subtle bugs, security issues, refactor opportunities, and missing tests are often caught late—or not at all—because human review bandwidth is limited and tools are fragmented across linters, scanners, and ad-hoc AI chats. Developers need a single place to submit code (snippet or GitHub link) and receive structured, agent-driven feedback plus a dashboard that surfaces quality signals over time.

## Value Proposition
- One submission path (code snippet or GitHub link) yields a full AI review: style, bugs, security warnings, suggested refactors, and auto-generated tests.
- GitHub OAuth lets users connect their repositories so the app can read PR diffs (including private repos they can access) and post structured review comments directly on pull requests.
- A quality dashboard turns review output into trends and actionable focus areas, not one-off chat answers.
- Differentiator: end-to-end review agent plus persistent quality visibility, not just a single-purpose linter or generic LLM chat.

## Product Scope
- In scope:
	- Submit code via pasted snippet or GitHub link (file, PR, or repository path as supported).
	- GitHub OAuth sign-in and repository connection:
		- User authorizes the app via GitHub OAuth and selects which repositories to connect.
		- Connected repos unlock authenticated access (private repos, PR diffs, and org repos the user can access).
		- After a review completes, the app may post findings as comments on the target pull request.
		- Review comments should appear under the identity **AI Reviewer** when technically feasible (see Constraints).
	- AI agent review covering:
		- Style review (conventions, readability, consistency).
		- Bug detection (logic errors, edge cases, likely failures).
		- Security warnings (common vulnerability patterns and risky practices).
		- Suggested refactors (clarity, maintainability, structure).
		- Auto-generated tests (unit/integration-style suggestions aligned to the submitted code).
	- Review results presented in a clear, structured UI.
	- Quality dashboard summarizing review outcomes, severity, categories, and trends across submissions.
- Out of scope:
	- Fully autonomous merge/deploy of suggested changes.
	- Replacing organization-mandated security audits or compliance certifications.
	- Deep IDE plugin ecosystem (may come later; web/app flow is primary for this stage).
	- Guaranteed zero false positives; AI findings are advisory and require human judgment.

## Success Metrics
- Business metrics:
	- Activation: share of signed-up users who complete at least one review submission.
	- Retention: weekly return rate among users with ≥1 completed review.
	- Conversion (if monetized): free-to-paid conversion among active reviewers.
- Product metrics:
	- Reviews completed per active user per week.
	- Time from submission to first complete review result.
	- Share of reviews that produce findings in each category (style, bug, security, refactor, tests).
	- User-rated usefulness of findings (thumbs up/down or similar).
	- Dashboard engagement (views of quality trends after reviews).
- Define baseline and target values when available.

## Constraints and Assumptions
- Key constraints:
	- Review quality depends on model capability, context size, and access to linked GitHub content.
	- GitHub-linked reviews require appropriate authentication and permission scopes (`repo` or `public_repo` for PR read/write; org policies may block third-party access).
	- OAuth grants the app only what the signed-in user can do on repos they authorize—it does not grant global access to every PR on GitHub.
	- On connected repos, the app may comment on any pull request the user has permission to comment on, not only PRs they opened.
	- **AI Reviewer** as the visible commenter name typically requires a **GitHub App** (or dedicated bot account) rather than a plain user OAuth token, which posts comments as the authorizing user. Product and implementation should prefer GitHub App installation where a distinct bot identity is required.
	- Security findings are heuristic and must not be treated as a complete security audit.
- Assumptions:
	- Developers will submit either self-contained snippets or GitHub links (public without OAuth; private and PR workflows after OAuth connection).
	- Structured multi-category output (style, bugs, security, refactors, tests) is more valuable than unstructured prose.
	- A dashboard over repeated reviews is a core product pillar, not a nice-to-have.

## Prioritization Rules
- Prioritize work that most improves user outcomes and core metrics.
- Prefer changes that reduce operational complexity and support costs.
- Defer low-impact features unless required for launch readiness.
- For this product: reliability and clarity of the five review categories come before secondary integrations and polish.

## Update Triggers
- Update this file when core user segments, product scope, or success metrics change.
