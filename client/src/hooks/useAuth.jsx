import { createContext, useContext, useState, useEffect, useCallback } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('antarin_token')
    const raw = localStorage.getItem('antarin_user')
    if (token && raw) {
      try {
        setUser(JSON.parse(raw))
      } catch {
        localStorage.removeItem('antarin_token')
        localStorage.removeItem('antarin_user')
      }
    }
    setLoading(false)
  }, [])

  const login = useCallback(async (email, password, mode = 'user') => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, mode }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message || 'Login gagal')

    localStorage.setItem('antarin_token', data.token)
    localStorage.setItem('antarin_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('antarin_token')
    localStorage.removeItem('antarin_user')
    localStorage.removeItem('antarin_mode')
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}
