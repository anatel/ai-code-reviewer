import { Link, Outlet } from 'react-router-dom'
import { Code2, Github, LayoutDashboard, LogOut } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

export function Layout() {
  const { auth, enabled, connectGithub, disconnectGithub, loading } = useAuth()

  return (
    <div className="app-shell">
      <nav className="nav">
        <Link to="/" className="nav-brand">
          <Code2 size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          AI Code Reviewer
        </Link>
        <div className="nav-links">
          <Link to="/">New Review</Link>
          {enabled && auth.connected && (
            <Link to="/github/repos">GitHub Repos</Link>
          )}
          <Link to="/dashboard">
            <LayoutDashboard size={16} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Dashboard
          </Link>
          {enabled && !loading && (
            auth.connected ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {auth.avatarUrl && (
                  <img
                    src={auth.avatarUrl}
                    alt=""
                    width={20}
                    height={20}
                    style={{ borderRadius: '50%' }}
                  />
                )}
                <span style={{ fontSize: '0.875rem' }}>{auth.githubLogin}</span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                  onClick={() => void disconnectGithub()}
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem' }}
                onClick={connectGithub}
              >
                <Github size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Connect GitHub
              </button>
            )
          )}
        </div>
      </nav>
      <Outlet />
    </div>
  )
}
