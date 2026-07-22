import { Link, Outlet } from 'react-router-dom'
import { Code2, LayoutDashboard } from 'lucide-react'

export function Layout() {
  return (
    <div className="app-shell">
      <nav className="nav">
        <Link to="/" className="nav-brand">
          <Code2 size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          AI Code Reviewer
        </Link>
        <div className="nav-links">
          <Link to="/">New Review</Link>
          <Link to="/dashboard">
            <LayoutDashboard size={16} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Dashboard
          </Link>
        </div>
      </nav>
      <Outlet />
    </div>
  )
}
