import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { User, Store, Bike, Loader2, Shield } from 'lucide-react'

const MODES = [
  { id: 'user', label: 'Pengguna', desc: 'Pesan makanan favoritmu', icon: User, email: 'customer@antarin.com' },
  { id: 'owner', label: 'Pemilik Warung Makanan', desc: 'Kelola menu & pesanan warung', icon: Store, email: 'restaurant@antarin.com' },
  { id: 'driver', label: 'Driver', desc: 'Antar pesanan ke pelanggan', icon: Bike, email: 'driver@antarin.com' },
]

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [loadingMode, setLoadingMode] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (!loading && user) {
      const savedMode = localStorage.getItem('antarin_mode')
      if (savedMode === 'driver') {
        navigate('/driver', { replace: true })
      } else if (savedMode === 'owner') {
        navigate('/owner', { replace: true })
      } else {
        navigate('/', { replace: true })
      }
    }
  }, [user, loading, navigate])

  const handleSelectMode = async (m) => {
    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi')
      return
    }
    setError('')
    setLoadingMode(m.id)
    try {
      localStorage.setItem('antarin_mode', m.id)
      await login(email, password, m.id)
      navigate(m.id === 'driver' ? '/driver' : m.id === 'owner' ? '/owner' : '/', { replace: true })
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
            style={{
              width: '100%',
              padding: '14px 16px',
              marginBottom: '8px',
              border: '1px solid var(--line)',
              borderRadius: '12px',
              background: 'var(--bg)'
            }}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{
              width: '100%',
              padding: '14px 16px',
              marginBottom: '16px',
              border: '1px solid var(--line)',
              borderRadius: '12px',
              background: 'var(--bg)'
            }}
          />
          {MODES.map((m) => {
            const Icon = m.icon
            const busy = loadingMode === m.id
            return (
              <button
                key={m.id}
                type="button"
                disabled={!!loadingMode}
                onClick={() => handleSelectMode(m)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  width: '100%',
                  padding: '14px 16px',
                  background: 'var(--bg)',
                  border: '1px solid var(--line)',
                  borderRadius: '14px',
                  cursor: loadingMode ? 'not-allowed' : 'pointer',
                  textAlign: 'left',
                  opacity: loadingMode && !busy ? 0.6 : 1,
                  transition: 'border-color .2s, transform .15s'
                }}
              >
                <span style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  background: m.id === 'user' ? 'var(--primary)' : '#e5e7eb',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  flex: 'none'
                }}>
                  {busy ? <Loader2 size={20} className="spin" /> : <Icon size={20} color={m.id === 'user' ? '#fff' : '#6b7280'} />}
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <b style={{ fontSize: '15px', color: 'var(--text-h)' }}>{m.label}</b>
                  <small style={{ fontSize: '12px', color: 'var(--muted)' }}>{m.desc}</small>
                </span>
              </button>
            )
          })}
        </div>

        <p style={{ margin: '24px 0 0', textAlign: 'center', fontSize: '14px', color: 'var(--text-h)' }}>
          Belum punya akun?{' '}
          <button
            onClick={() => navigate('/register')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--primary)',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Daftar sekarang
          </button>
        </p>
        
        <div style={{ marginTop: '24px', padding: '16px', background: 'var(--card-bg)', border: '1px solid var(--line)', borderRadius: '12px' }}>
          <p style={{ margin: '0 0 8px', fontSize: '12px', color: 'var(--muted)', textAlign: 'center' }}>Admin Panel</p>
          <button
            type="button"
            onClick={() => handleSelectMode({ id: 'admin', email: 'admin@antarin.com' })}
            disabled={!!loadingMode}
            style={{
              width: '100%',
              padding: '10px 16px',
              background: '#1e40af',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              color: 'white',
              fontSize: '13px',
              fontWeight: 500
            }}
          >
            <Shield size={16} />
            Masuk Admin (admin@antarin.com / admin12345)
          </button>
        </div>
      </div>
    </div>
  )
}
