import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { AuthMeResponse } from '@ai-code-reviewer/shared'
import { api } from '../lib/api'

interface AuthContextValue {
  auth: AuthMeResponse
  loading: boolean
  refresh: () => Promise<void>
  connectGithub: () => void
  disconnectGithub: () => Promise<void>
  enabled: boolean
}

const defaultAuth: AuthMeResponse = { connected: false }

const AuthContext = createContext<AuthContextValue | null>(null)

const oauthEnabled = import.meta.env.VITE_ENABLE_GITHUB_OAUTH === 'true'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthMeResponse>(defaultAuth)
  const [loading, setLoading] = useState(oauthEnabled)

  const refresh = useCallback(async () => {
    if (!oauthEnabled) {
      setLoading(false)
      return
    }
    try {
      const me = await api.getAuthMe()
      setAuth(me)
    } catch {
      setAuth(defaultAuth)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const connectGithub = useCallback(() => {
    window.location.href = '/api/auth/github'
  }, [])

  const disconnectGithub = useCallback(async () => {
    await api.logoutGithub()
    setAuth(defaultAuth)
  }, [])

  const value = useMemo(
    () => ({
      auth,
      loading,
      refresh,
      connectGithub,
      disconnectGithub,
      enabled: oauthEnabled,
    }),
    [auth, loading, refresh, connectGithub, disconnectGithub]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
