import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { MessageSquare } from 'lucide-react'
import type { ReviewResponse } from '@ai-code-reviewer/shared'
import { api } from '../lib/api'
import { useAuth } from '../contexts/AuthContext'
import { FindingList } from '../components/FindingList'

export function ReviewPage() {
  const { id } = useParams<{ id: string }>()
  const { auth, enabled } = useAuth()
  const [review, setReview] = useState<ReviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [posting, setPosting] = useState(false)

  useEffect(() => {
    if (!id) return
    api
      .getReview(id)
      .then(setReview)
      .catch((error) => {
        toast.error(
          error instanceof Error ? error.message : 'Failed to load review'
        )
      })
      .finally(() => setLoading(false))
  }, [id])

  async function handlePostToPr() {
    if (!id || !review) return
    setPosting(true)
    try {
      const result = await api.postReviewToPr(id)
      toast.success(result.message)
      setReview({ ...review, prCommentPosted: true })
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to post review to PR'
      )
    } finally {
      setPosting(false)
    }
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" />
        Loading review…
      </div>
    )
  }

  if (!review) {
    return (
      <div className="empty-state">
        <p>Review not found.</p>
        <Link to="/">Start a new review</Link>
      </div>
    )
  }

  const canPostToPr =
    enabled &&
    auth.connected &&
    review.sourceType === 'github_pr' &&
    review.status === 'completed' &&
    !review.prCommentPosted

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to="/dashboard" style={{ fontSize: '0.875rem' }}>
          ← Back to dashboard
        </Link>
        <h1 style={{ margin: '0.5rem 0 0' }}>
          {review.sourceLabel ?? 'Code Review'}
        </h1>
        <p style={{ color: 'var(--muted)', margin: 0 }}>
          {review.sourceType}
          {review.githubRepoFullName && review.githubPrNumber
            ? ` · ${review.githubRepoFullName}#${review.githubPrNumber}`
            : ''}{' '}
          · {review.language ?? 'auto'} ·{' '}
          {new Date(review.createdAt).toLocaleString()} · {review.status}
        </p>
        {canPostToPr && (
          <button
            type="button"
            className="btn"
            style={{ marginTop: '1rem' }}
            disabled={posting}
            onClick={() => void handlePostToPr()}
          >
            {posting ? (
              <>
                <span className="spinner" style={{ width: 16, height: 16 }} />
                Posting…
              </>
            ) : (
              <>
                <MessageSquare size={16} />
                Post review to PR as AI Reviewer
              </>
            )}
          </button>
        )}
        {review.prCommentPosted && (
          <p style={{ marginTop: '1rem', color: 'var(--muted)' }}>
            Review comments were posted to the pull request.
          </p>
        )}
      </div>

      {review.status === 'failed' && (
        <div className="card" style={{ borderColor: 'var(--danger)', marginBottom: '1rem' }}>
          <strong>Review failed:</strong> {review.errorMessage}
        </div>
      )}

      {review.aiSummary && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ marginTop: 0, fontSize: '1rem' }}>Summary</h2>
          <p style={{ margin: 0 }}>{review.aiSummary}</p>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card stat-card">
          <h3>Total findings</h3>
          <p>{review.summary.total}</p>
        </div>
        <div className="card stat-card">
          <h3>High / critical</h3>
          <p>
            {(review.summary.bySeverity.high ?? 0) +
              (review.summary.bySeverity.critical ?? 0)}
          </p>
        </div>
      </div>

      <h2>Findings</h2>
      <FindingList findings={review.findings} />
    </div>
  )
}
