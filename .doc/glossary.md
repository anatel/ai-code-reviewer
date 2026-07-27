# Glossary

## Purpose
- Define canonical domain terms and approved short forms used across code, API routes, docs, and plans.

## Core Terms
- **Review submission**: A developer-provided code snippet or GitHub link sent for AI review.
- **Code snippet**: Pasted source code submitted without a repository link.
- **GitHub link**: A URL to a GitHub file, pull request, or repository path used as review input.
- **GitHub OAuth connection**: A user-authorized link between their GitHub account and the app, granting scoped access to selected repositories.
- **Connected repository**: A GitHub repo the user has explicitly authorized the app to access via OAuth (or GitHub App installation).
- **PR review comment**: A structured finding posted on a GitHub pull request, attributed to **AI Reviewer** when using a GitHub App or bot identity.
- **AI review agent**: The system that analyzes a review submission and produces structured findings.
- **Style review**: Feedback on conventions, readability, and consistency.
- **Bug detection**: Identification of likely logic errors, edge-case failures, and defective behavior.
- **Security warning**: Advisory finding about vulnerability patterns or risky practices.
- **Suggested refactor**: Proposed structural or clarity improvement that preserves behavior.
- **Auto-generated tests**: Tests proposed by the AI review agent for the submitted code.
- **Quality dashboard**: UI that aggregates review outcomes, severities, categories, and trends over time.
- **Finding**: A single actionable review item (style, bug, security, refactor, or test-related).

## Naming Alignment
- If a new domain term is introduced, add it here before broad usage.

## Update Rules
- Add new terms when introducing a new bounded context, entity, or shared API concept.
- Avoid synonyms for existing terms unless explicitly approved and documented here.
