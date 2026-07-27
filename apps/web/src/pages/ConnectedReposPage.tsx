import { useEffect, useState } from 'react'
import type { GithubRepo } from '@ai-code-reviewer/shared'
import { toast } from 'sonner'
import { api } from '../lib/api'
import { useAuth } from '../contexts/AuthContext'

export function ConnectedReposPage() {
  const { auth, connectGithub } = useAuth()
  const [repos, setRepos] = useState<GithubRepo[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!auth.connected) {
      setLoading(false)
      return
    }

    api
      .getGithubRepos()
      .then((response) => setRepos(response.items))
      .catch((error) => {
        toast.error(
          error instanceof Error ? error.message : 'Failed to load repositories'
        )
      })
      .finally(() => setLoading(false))
  }, [auth.connected])

  async function handleInstall(repo: GithubRepo) {
    try {
      const { installUrl } = await api.getGithubAppInstallUrl(repo.fullName)
      window.open(installUrl, '_blank', 'noopener,noreferrer')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to get install URL'
      )
    }
  }

  if (!auth.connected) {
    return (
      <div className="card">
        <h1 style={{ marginTop: 0 }}>GitHub Repositories</h1>
        <p style={{ color: 'var(--muted)' }}>
          Connect GitHub to browse repositories and install the AI Reviewer app
          for pull request comments.
        </p>
        <button type="button" className="btn" onClick={connectGithub}>
          Connect GitHub
        </button>
      </div>
    )
  }

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>GitHub Repositories</h1>
      <p style={{ color: 'var(--muted)' }}>
        Install the AI Reviewer GitHub App on repositories where you want PR
        reviews and comments.
      </p>

      {loading ? (
        <div className="loading">
          <div className="spinner" />
          Loading repositories…
        </div>
      ) : repos.length === 0 ? (
        <div className="empty-state">No repositories found.</div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>Repository</th>
                <th style={{ textAlign: 'left', padding: '0.75rem 1rem' }}>App</th>
                <th style={{ textAlign: 'right', padding: '0.75rem 1rem' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {repos.map((repo) => (
                <tr key={repo.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <a href={repo.htmlUrl} target="_blank" rel="noreferrer">
                      {repo.fullName}
                    </a>
                    {repo.private && (
                      <span style={{ marginLeft: 8, color: 'var(--muted)' }}>
                        private
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    {repo.appInstalled ? 'Installed' : 'Not installed'}
                  </td>
                  <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                    {!repo.appInstalled && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => void handleInstall(repo)}
                      >
                        Install App
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
