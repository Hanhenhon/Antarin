import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { User, Store, Bike, Loader2, Shield } from 'lucide-react'

const MODES = [
  { id: 'user', label: 'Pengguna', icon: User },
  { id: 'owner', label: 'Pemilik Resto', icon: Store },
  { id: 'driver', label: 'Driver', icon: Bike },
  { id: 'admin', label: 'Admin', icon: Shield },
]

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [loadingMode, setLoadingMode] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [selectedMode, setSelectedMode] = useState('user')

  useEffect(() => {
    if (!loading && user) {
      const savedMode = localStorage.getItem('antarin_mode')
      if (savedMode === 'driver') navigate('/driver', { replace: true })
      else if (savedMode === 'owner') navigate('/owner', { replace: true })
      else if (savedMode === 'admin') navigate('/admin', { replace: true })
      else navigate('/', { replace: true })
    }
  }, [user, loading, navigate])

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi')
      return
    }
    setError('')
    setLoadingMode(selectedMode)
    try {
      localStorage.setItem('antarin_mode', selectedMode)
      await login(email, password, selectedMode)
      if (selectedMode === 'driver') navigate('/driver', { replace: true })
      else if (selectedMode === 'owner') navigate('/owner', { replace: true })
      else if (selectedMode === 'admin') navigate('/admin', { replace: true })
      else navigate('/', { replace: true })
    } catch (err) {
      localStorage.removeItem('antarin_mode')
      setError(err.message || 'Gagal masuk')
    } finally {
      setLoadingMode('')
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      background: 'var(--bg)'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '400px',
        background: 'var(--card-bg)',
        border: '1px solid var(--line)',
        borderRadius: '20px',
        padding: '32px 24px',
        boxShadow: 'var(--shadow)'
      }}>
        <h1 style={{ margin: '0 0 8px', fontSize: '24px', textAlign: 'center', color: 'var(--text-h)' }}>
          Masuk ke Antarin
        </h1>
        <p style={{ margin: '0 0 24px', fontSize: '14px', textAlign: 'center', color: 'var(--muted)' }}>
          Pilih mode untuk masuk
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ width: '100%', padding: '14px 16px', border: '1px solid var(--line)', borderRadius: '12px', background: 'var(--bg)' }}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ width: '100%', padding: '14px 16px', border: '1px solid var(--line)', borderRadius: '12px', background: 'var(--bg)' }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMode(m.id)}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                  padding: '10px', background: selectedMode === m.id ? 'var(--primary)' : 'var(--bg)',
                  color: selectedMode === m.id ? '#fff' : 'var(--text-h)',
                  border: '1px solid var(--line)', borderRadius: '10px', cursor: 'pointer', fontSize: '12px'
                }}
              >
                <m.icon size={16} /> {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!!loadingMode}
            onClick={handleLogin}
            style={{
              width: '100%', padding: '14px', marginTop: '16px', background: '#1e40af', color: 'white',
              border: 'none', borderRadius: '12px', cursor: 'pointer', fontWeight: 600
            }}
          >
            {loadingMode ? <Loader2 className="spin" size={20} /> : 'Masuk'}
          </button>
        </div>

        <p style={{ margin: '24px 0 0', textAlign: 'center', fontSize: '14px' }}>
          Belum punya akun? <button onClick={() => navigate('/register')} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 600, cursor: 'pointer' }}>Daftar sekarang</button>
        </p>
      </div>
    </div>
  )
}
