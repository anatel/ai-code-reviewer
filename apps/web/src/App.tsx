import { useEffect } from 'react'
import { Routes, Route, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { ReviewPage } from './pages/ReviewPage'
import { DashboardPage } from './pages/DashboardPage'
import { ConnectedReposPage } from './pages/ConnectedReposPage'

function OAuthCallbackHandler() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { refresh } = useAuth()

  useEffect(() => {
    const githubStatus = searchParams.get('github')
    const message = searchParams.get('message')
    if (!githubStatus) return

    if (githubStatus === 'connected') {
      toast.success('GitHub connected')
      void refresh()
    } else if (githubStatus === 'error') {
      toast.error(message ?? 'GitHub connection failed')
    }

    setSearchParams({}, { replace: true })
  }, [searchParams, refresh, setSearchParams])

  return null
}

export function App() {
  return (
    <AuthProvider>
      <OAuthCallbackHandler />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/review/:id" element={<ReviewPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/github/repos" element={<ConnectedReposPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
