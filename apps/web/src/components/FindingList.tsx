import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import type { Finding, FindingCategory } from '@ai-code-reviewer/shared'
import { FINDING_CATEGORIES } from '@ai-code-reviewer/shared'

interface FindingListProps {
  findings: Finding[]
}

export function FindingList({ findings }: FindingListProps) {
  const [activeCategory, setActiveCategory] = useState<FindingCategory | 'all'>(
    'all'
  )

  const filtered =
    activeCategory === 'all'
      ? findings
      : findings.filter((f) => f.category === activeCategory)

  const counts = FINDING_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat] = findings.filter((f) => f.category === cat).length
      return acc
    },
    {} as Record<FindingCategory, number>
  )

  return (
    <div>
      <div className="tabs" role="tablist">
        <button
          type="button"
          className={`tab ${activeCategory === 'all' ? 'active' : ''}`}
          onClick={() => setActiveCategory('all')}
        >
          All ({findings.length})
        </button>
        {FINDING_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`tab ${activeCategory === cat ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat)}
          >
            {cat} ({counts[cat]})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">No findings in this category.</div>
      ) : (
        filtered.map((finding, i) => (
          <FindingCard key={finding.id ?? i} finding={finding} />
        ))
      )}
    </div>
  )
}

function FindingCard({ finding }: { finding: Finding }) {
  const [copied, setCopied] = useState(false)

  async function copySuggestion() {
    if (!finding.suggestionCode) return
    await navigator.clipboard.writeText(finding.suggestionCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <article className="finding-card">
      <div className="finding-header">
        <span className={`badge badge-${finding.severity}`}>
          {finding.severity}
        </span>
        <span className={`badge badge-${finding.category}`}>
          {finding.category}
        </span>
        <span className="finding-title">{finding.title}</span>
      </div>
      {(finding.lineStart || finding.lineEnd) && (
        <div className="finding-meta">
          Lines {finding.lineStart ?? '?'}{finding.lineEnd ? `–${finding.lineEnd}` : ''}
        </div>
      )}
      <p style={{ margin: '0.5rem 0 0' }}>{finding.description}</p>
      {finding.suggestionCode && (
        <>
          <pre className="code-block">{finding.suggestionCode}</pre>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginTop: '0.5rem' }}
            onClick={copySuggestion}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied' : 'Copy suggestion'}
          </button>
        </>
      )}
    </article>
  )
}
