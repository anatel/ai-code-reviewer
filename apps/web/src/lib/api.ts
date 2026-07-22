import {
  CLIENT_SESSION_HEADER,
  type CreateReviewRequest,
  type DashboardReviewsResponse,
  type DashboardSummary,
  type ReviewResponse,
} from '@ai-code-reviewer/shared'
import { getClientSessionId } from './session'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

interface ApiErrorBody {
  error?: {
    code?: string
    message?: string
    details?: unknown
  }
  requestId?: string
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set(CLIENT_SESSION_HEADER, getClientSessionId())
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody
    throw new Error(
      body.error?.message ?? `Request failed with status ${response.status}`
    )
  }

  return response.json() as Promise<T>
}

export const api = {
  createReview(body: CreateReviewRequest) {
    return request<ReviewResponse>('/api/review', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  getReview(id: string) {
    return request<ReviewResponse>(`/api/review/${id}`)
  },

  getDashboardSummary() {
    return request<DashboardSummary>('/api/dashboard/summary')
  },

  getDashboardReviews(limit = 20, offset = 0) {
    return request<DashboardReviewsResponse>(
      `/api/dashboard/reviews?limit=${limit}&offset=${offset}`
    )
  },
}
