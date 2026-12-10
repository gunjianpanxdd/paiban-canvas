import React, { createContext, useContext, useEffect, useState } from 'react'
import { authApi, getToken, setToken, ApiError, type User } from './api'

interface AuthValue {
  user: User | null
  loading: boolean
  refresh: () => Promise<void>
  signIn: (token: string, user: User) => void
  signOut: () => void
}
const AuthContext = createContext<AuthValue>({ user: null, loading: true, refresh: async () => {}, signIn: () => {}, signOut: () => {} })
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    if (!getToken()) { setUser(null); setLoading(false); return }
    try {
      const { user } = await authApi.me()
      setUser(user)
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setToken(null)
      setUser(null)
    } finally { setLoading(false) }
  }

  useEffect(() => { void refresh() }, [])

  const signIn = (t: string, u: User) => { setToken(t); setUser(u); setLoading(false) }
  const signOut = () => { setToken(null); setUser(null); window.history.replaceState({}, '', '/auth'); window.location.href = '/auth' }

  return <AuthContext.Provider value={{ user, loading, refresh, signIn, signOut }}>{children}</AuthContext.Provider>
}
