import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import {
  FINDING_CATEGORIES,
  type DashboardReviewsResponse,
  type DashboardSummary,
} from '@ai-code-reviewer/shared'
import { api } from '../lib/api'

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [reviews, setReviews] = useState<DashboardReviewsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.getDashboardSummary(), api.getDashboardReviews()])
      .then(([s, r]) => {
        setSummary(s)
        setReviews(r)
      })
      .catch((error) => {
        toast.error(
          error instanceof Error ? error.message : 'Failed to load dashboard'
        )
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" />
        Loading dashboard…
      </div>
    )
  }

  if (!summary || !reviews) {
    return <div className="empty-state">Unable to load dashboard.</div>
  }

  if (summary.totalReviews === 0) {
    return (
      <div className="empty-state card">
        <h2 style={{ marginTop: 0 }}>No reviews yet</h2>
        <p>Run your first AI code review to see quality trends here.</p>
        <Link to="/" className="btn" style={{ display: 'inline-flex', marginTop: '1rem' }}>
          New Review
        </Link>
      </div>
    )
  }

  const categoryChartData = FINDING_CATEGORIES.map((cat) => ({
    category: cat,
    count: summary.byCategory[cat] ?? 0,
  }))

  const trendByDate = summary.reviewsPerDay.map((d) => {
    const row: Record<string, string | number> = { date: d.date, reviews: d.count }
    for (const item of summary.findingsPerCategoryPerDay) {
      if (item.date === d.date) {
        // Prefix keys — "style" as a dataKey collides with React's style prop in Recharts
        row[`findings_${item.category}`] = item.count
      }
    }
    return row
  })

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Quality Dashboard</h1>
      <p style={{ color: 'var(--muted)' }}>
        Trends and findings from your reviews in this browser session.
      </p>

      <div className="grid-2" style={{ margin: '1.5rem 0' }}>
        <div className="card stat-card">
          <h3>Total reviews</h3>
          <p>{summary.totalReviews}</p>
        </div>
        <div className="card stat-card">
          <h3>Total findings</h3>
          <p>{summary.totalFindings}</p>
        </div>
        <div className="card stat-card">
          <h3>High / critical</h3>
          <p>
            {(summary.bySeverity.high ?? 0) + (summary.bySeverity.critical ?? 0)}
          </p>
        </div>
        <div className="card stat-card">
          <h3>Security findings</h3>
          <p>{summary.byCategory.security ?? 0}</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem', height: 300 }}>
        <h2 style={{ marginTop: 0, fontSize: '1rem' }}>Reviews (last 7 days)</h2>
        <ResponsiveContainer width="100%" height="85%">
          <LineChart data={summary.reviewsPerDay}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2d3f56" />
            <XAxis dataKey="date" stroke="#8fa3bf" fontSize={12} />
            <YAxis stroke="#8fa3bf" fontSize={12} allowDecimals={false} />
            <Tooltip
              contentStyle={{
                background: '#1a2332',
                border: '1px solid #2d3f56',
              }}
            />
            <Line type="monotone" dataKey="count" stroke="#5b9fd4" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem', height: 320 }}>
        <h2 style={{ marginTop: 0, fontSize: '1rem' }}>Findings by category (last 7 days)</h2>
        <ResponsiveContainer width="100%" height="85%">
          <BarChart data={trendByDate}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2d3f56" />
            <XAxis dataKey="date" stroke="#8fa3bf" fontSize={12} />
            <YAxis stroke="#8fa3bf" fontSize={12} allowDecimals={false} />
            <Tooltip
              contentStyle={{
                background: '#1a2332',
                border: '1px solid #2d3f56',
              }}
            />
            <Legend />
            {FINDING_CATEGORIES.map((cat, i) => (
              <Bar
                key={cat}
                name={cat}
                dataKey={`findings_${cat}`}
                stackId="a"
                fill={['#7ec8e3', '#ff8a8a', '#d4a5ff', '#7dcea0', '#f9e79f'][i]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem', height: 260 }}>
        <h2 style={{ marginTop: 0, fontSize: '1rem' }}>All-time by category</h2>
        <ResponsiveContainer width="100%" height="85%">
          <BarChart data={categoryChartData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#2d3f56" />
            <XAxis type="number" stroke="#8fa3bf" fontSize={12} allowDecimals={false} />
            <YAxis type="category" dataKey="category" stroke="#8fa3bf" fontSize={12} width={80} />
            <Tooltip
              contentStyle={{
                background: '#1a2332',
                border: '1px solid #2d3f56',
              }}
            />
            <Bar dataKey="count" fill="#5b9fd4" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <h2>Recent reviews</h2>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="table">
          <thead>
            <tr>
              <th>Source</th>
              <th>Type</th>
              <th>Status</th>
              <th>Findings</th>
              <th>High+</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {reviews.items.map((item) => (
              <tr key={item.reviewId}>
                <td>
                  <Link to={`/review/${item.reviewId}`}>
                    {item.sourceLabel ?? item.reviewId.slice(0, 8)}
                  </Link>
                </td>
                <td>{item.sourceType}</td>
                <td>{item.status}</td>
                <td>{item.findingCount}</td>
                <td>{item.highSeverityCount}</td>
                <td>{new Date(item.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
