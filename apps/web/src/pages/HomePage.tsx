import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { GitPullRequest, Link as LinkIcon, Send } from 'lucide-react'
import {
  DEFAULT_MAX_CODE_BYTES,
  type SupportedLanguage,
} from '@ai-code-reviewer/shared'
import { api } from '../lib/api'
import { useAuth } from '../contexts/AuthContext'
import { CodeEditor, LanguageSelect } from '../components/CodeEditor'

type Tab = 'snippet' | 'github' | 'github_pr'

export function HomePage() {
  const navigate = useNavigate()
  const { auth, enabled, connectGithub } = useAuth()
  const [tab, setTab] = useState<Tab>('snippet')
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState<SupportedLanguage>('typescript')
  const [sourceLabel, setSourceLabel] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [githubPrUrl, setGithubPrUrl] = useState('')
  const [loading, setLoading] = useState(false)

  const byteSize = new TextEncoder().encode(code).length
  const canSubmitSnippet =
    tab === 'snippet' &&
    code.trim().length > 0 &&
    byteSize <= DEFAULT_MAX_CODE_BYTES
  const canSubmitGithub = tab === 'github' && githubUrl.trim().length > 0
  const canSubmitGithubPr =
    tab === 'github_pr' && githubPrUrl.trim().length > 0 && auth.connected
  const canSubmit =
    tab === 'snippet'
      ? canSubmitSnippet
      : tab === 'github'
        ? canSubmitGithub
        : canSubmitGithubPr

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit || loading) return

    setLoading(true)
    try {
      const result = await api.createReview(
        tab === 'snippet'
          ? {
              sourceType: 'snippet',
              code,
              language,
              sourceLabel: sourceLabel || undefined,
            }
          : tab === 'github'
            ? {
                sourceType: 'github',
                githubUrl,
              }
            : {
                sourceType: 'github_pr',
                githubPrUrl,
              }
      )
      toast.success('Review complete')
      navigate(`/review/${result.reviewId}`)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to submit review'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>New Code Review</h1>
      <p style={{ color: 'var(--muted)', marginBottom: '1.5rem' }}>
        Paste a code snippet, submit a public GitHub file link, or review a pull
        request when GitHub is connected.
      </p>

      <form onSubmit={handleSubmit} className="card">
        <div className="tabs">
          <button
            type="button"
            className={`tab ${tab === 'snippet' ? 'active' : ''}`}
            onClick={() => setTab('snippet')}
          >
            Code Snippet
          </button>
          <button
            type="button"
            className={`tab ${tab === 'github' ? 'active' : ''}`}
            onClick={() => setTab('github')}
          >
            <LinkIcon size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            GitHub File
          </button>
          {enabled && (
            <button
              type="button"
              className={`tab ${tab === 'github_pr' ? 'active' : ''}`}
              onClick={() => setTab('github_pr')}
            >
              <GitPullRequest size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              Pull Request
            </button>
          )}
        </div>

        {tab === 'snippet' ? (
          <>
            <div className="field">
              <label htmlFor="language">Language</label>
              <LanguageSelect value={language} onChange={setLanguage} />
            </div>
            <div className="field">
              <label htmlFor="sourceLabel">Filename (optional)</label>
              <input
                id="sourceLabel"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
                placeholder="auth.ts"
              />
            </div>
            <CodeEditor
              value={code}
              language={language}
              onChange={setCode}
              maxBytes={DEFAULT_MAX_CODE_BYTES}
            />
          </>
        ) : tab === 'github' ? (
          <div className="field">
            <label htmlFor="githubUrl">Public GitHub file URL</label>
            <input
              id="githubUrl"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/owner/repo/blob/main/src/file.ts"
            />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="githubPrUrl">GitHub pull request URL</label>
            {!auth.connected ? (
              <div>
                <p style={{ color: 'var(--muted)' }}>
                  Connect GitHub to review private pull requests and post
                  comments as AI Reviewer.
                </p>
                <button type="button" className="btn btn-secondary" onClick={connectGithub}>
                  Connect GitHub
                </button>
              </div>
            ) : (
              <input
                id="githubPrUrl"
                value={githubPrUrl}
                onChange={(e) => setGithubPrUrl(e.target.value)}
                placeholder="https://github.com/owner/repo/pull/123"
              />
            )}
          </div>
        )}

        <div style={{ marginTop: '1.25rem' }}>
          <button type="submit" className="btn" disabled={!canSubmit || loading}>
            {loading ? (
              <>
                <span className="spinner" style={{ width: 16, height: 16 }} />
                Reviewing…
              </>
            ) : (
              <>
                <Send size={16} />
                Run AI Review
              </>
            )}
          </button>
        </div>
      </form>

      <p className="disclaimer">
        Findings are AI-generated and advisory. They are not a substitute for
        human review or a formal security audit.
      </p>
    </div>
  )
}
