import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'
import { Save, MapPin, Phone, User as UserIcon, Mail, ArrowLeft } from 'lucide-react'

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [address, setAddress] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (user) {
      setUsername(user.name || '')
      setEmail(user.email || '')
      setPhone(user.phone || '')
    }
  }, [user])

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await fetch('/api/customer/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: username, phone })
      })
      // Update localStorage user
      const updated = { ...user, name: username, phone }
      localStorage.setItem('antarin_user', JSON.stringify(updated))
      window.location.reload()
    } catch (err) {
      alert(err.message || 'Gagal simpan profil')
    } finally {
      setSaving(false)
    }
  }

  if (!user) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <p>Anda belum masuk. Mengalihkan...</p>
      </div>
    )
  }

  return (
    <div style={{ padding: '40px', maxWidth: '600px', margin: '0 auto', background: 'var(--bg)', minHeight: '100vh' }}>
      <button
        onClick={() => navigate(-1)}
        style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', padding: '8px 16px', background: 'white', border: '1px solid var(--border)', borderRadius: '999px', cursor: 'pointer', fontWeight: 600, color: 'var(--text-muted)' }}
      >
        <ArrowLeft size={16} /> Kembali
      </button>
      <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>Profil Pengguna</h2>
      
      <div style={{ background: 'white', padding: '24px', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
          <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'var(--primary-light)', display: 'grid', placeItems: 'center' }}>
            <UserIcon size={40} color="var(--primary)" />
          </div>
          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 600 }}>{user.name}</h3>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14px' }}>{user.email}</p>
          </div>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '16px' }}>
            <label htmlFor="username" style={{ display: 'block', marginBottom: '8px', fontWeight: 600, fontSize: '14px' }}>
              Nama
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nama Anda"
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', fontSize: '14px' }}
            />
          </div>
          
          <div style={{ marginBottom: '16px' }}>
            <label htmlFor="email" style={{ display: 'block', marginBottom: '8px', fontWeight: 600, fontSize: '14px' }}>
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              readOnly
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: '#f8f9fa', fontSize: '14px' }}
            />
          </div>
          
          <div style={{ marginBottom: '16px' }}>
            <label htmlFor="phone" style={{ display: 'block', marginBottom: '8px', fontWeight: 600, fontSize: '14px' }}>
              No. Telepon
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="No. WhatsApp"
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', fontSize: '14px' }}
            />
          </div>
          
          <button 
            type="submit" 
            disabled={saving}
            style={{ 
              width: '100%', 
              padding: '14px', 
              background: 'var(--primary)', 
              color: 'white', 
              border: 'none', 
              borderRadius: '8px', 
              fontWeight: 600, 
              cursor: saving ? 'not-allowed' : 'pointer',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            {saving ? 'Menyimpan...' : <><Save size={18} /> Simpan Profil</>}
          </button>
        </form>
      </div>

      <button 
        onClick={handleLogout}
        style={{ 
          width: '100%', 
          padding: '14px', 
          background: '#fee2e2', 
          color: '#dc2626', 
          border: 'none', 
          borderRadius: '8px', 
          fontWeight: 600, 
          cursor: 'pointer'
        }}
      >
        Keluar
      </button>
    </div>
  )
}