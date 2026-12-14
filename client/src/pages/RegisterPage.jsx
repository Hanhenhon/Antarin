import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { User, Store, Bike, Loader2, Users } from 'lucide-react'

const MODES = [
  { id: 'user', label: 'Pengguna', desc: 'Pesan makanan favoritmu', icon: Users },
  { id: 'driver', label: 'Driver', desc: 'Antar pesanan, butuh verifikasi', icon: Bike },
  { id: 'owner', label: 'Resto / Owner', desc: 'Kelola warung makan, butuh verifikasi', icon: Store },
]

const API = '/api'

async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('antarin_token')
  const res = await fetch(API + endpoint, {
    ...options,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(options.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || 'Registrasi gagal')
  return data
}

export default function RegisterPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [mode, setMode] = useState('user')
  const formRef = useRef(null)

  // form state (umum)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  // tambahan owner
  const [restaurantName, setRestaurantName] = useState('')
  const [address, setAddress] = useState('')
  // tambahan driver
  const [vehicleType, setVehicleType] = useState('Motor')
  const [plateNumber, setPlateNumber] = useState('')
  // file
  const [driverPhoto, setDriverPhoto] = useState(null)
  const [driverDocs, setDriverDocs] = useState([])
  const [ownerDoc, setOwnerDoc] = useState(null)

  useEffect(() => {
    if (!loading && user) navigate('/', { replace: true })
  }, [user, loading, navigate])

  const switchMode = (m) => {
    setMode(m.id)
    setError('')
    formRef.current?.scrollTo?.({ top: 0 })
  }

  const submit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setError('')

    if (password !== confirmPassword) return setError('Konfirmasi password tidak sesuai')
    if (password.length < 8) return setError('Password minimal 8 karakter')

    setSubmitting(true)
    try {
      if (mode === 'user') {
        await apiRequest('/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password, phone: phone || undefined }),
        })
        // auto login
        const data = await apiRequest('/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, mode: 'user' }),
        })
        localStorage.setItem('antarin_token', data.token)
        localStorage.setItem('antarin_user', JSON.stringify(data.user))
        localStorage.setItem('antarin_mode', 'user')
        navigate('/', { replace: true })
        return
      }

      if (mode === 'driver') {
        if (!driverPhoto) return setError('Foto driver wajib diunggah')
        if (driverDocs.length < 3) return setError('Minimal 3 dokumen wajib (KTP, SIM, STNK)')
        const fd = new FormData()
        fd.append('name', name)
        fd.append('email', email)
        fd.append('password', password)
        if (phone) fd.append('phone', phone)
        fd.append('vehicleType', vehicleType)
        fd.append('plateNumber', plateNumber)
        fd.append('photo', driverPhoto)
        driverDocs.forEach((f) => fd.append('documents', f))
        const data = await apiRequest('/driver/register', { method: 'POST', body: fd })
        localStorage.setItem('antarin_token', data.token)
        localStorage.setItem('antarin_user', JSON.stringify({ role: 'DRIVER', name, email, phone, ...data.driver }))
        localStorage.setItem('antarin_mode', 'driver')
        alert('Pendaftaran driver berhasil. Menunggu verifikasi admin.')
        navigate('/driver', { replace: true })
        return
      }

      // owner
      if (!ownerDoc) return setError('Dokumen identitas pemilik wajib diunggah')
      const fd = new FormData()
      fd.append('ownerName', name)
      fd.append('restaurantName', restaurantName)
      fd.append('address', address)
      fd.append('phone', phone)
      fd.append('description', '')
      fd.append('email', email)
      fd.append('password', password)
      fd.append('document', ownerDoc)
      const data = await apiRequest('/restaurants/register', { method: 'POST', body: fd })
      localStorage.setItem('antarin_token', data.token)
      localStorage.setItem('antarin_user', JSON.stringify(data.user))
      localStorage.setItem('antarin_mode', 'owner')
      alert('Pendaftaran resto berhasil. Menunggu verifikasi admin.')
      navigate('/owner', { replace: true })
    } catch (err) {
      setError(err.message || 'Registrasi gagal')
    } finally {
      setSubmitting(false)
    }
  }

  const input = {
    width: '100%',
    padding: '12px 16px',
    border: '1px solid var(--line)',
    borderRadius: '10px',
    background: 'var(--bg)',
    fontSize: '14px',
    color: 'var(--text-h)',
  }
  const label = { fontSize: '13px', color: 'var(--muted)', marginBottom: '4px', display: 'block' }
  const row = { display: 'flex', flexDirection: 'column', gap: '2px' }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--bg)' }}>
      <div style={{ width: '100%', maxWidth: '440px', background: 'var(--card-bg)', border: '1px solid var(--line)', borderRadius: '20px', padding: '32px 24px', boxShadow: 'var(--shadow)' }}>
        <h1 style={{ margin: '0 0 4px', fontSize: '24px', textAlign: 'center', color: 'var(--text-h)' }}>Daftar ke Antarin</h1>
        <p style={{ margin: '0 0 20px', fontSize: '14px', textAlign: 'center', color: 'var(--muted)' }}>Buat akun dan pilih peran kamu</p>

        {/* 3 tombol role */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
          {MODES.map((m) => {
            const Icon = m.icon
            const active = mode === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => switchMode(m)}
                style={{
                  flex: 1,
                  padding: '10px 6px',
                  border: '1px solid ' + (active ? 'var(--primary)' : 'var(--line)'),
                  borderRadius: '10px',
                  background: active ? 'var(--primary)' : 'var(--bg)',
                  color: active ? '#fff' : 'var(--text-h)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: active ? 600 : 400,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Icon size={18} />
                {m.label}
              </button>
            )
          })}
        </div>

        {error && (
          <div style={{ background: '#fee2e2', color: '#991b1b', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px', textAlign: 'center' }}>
            {error}
          </div>
        )}

        <form ref={formRef} onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={row}>
            <label style={label}>{mode === 'owner' ? 'Nama Pemilik' : 'Nama Lengkap'}</label>
            <input style={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama kamu" required />
          </div>

          {mode === 'owner' && (
            <>
              <div style={row}>
                <label style={label}>Nama Resto / Warung</label>
                <input style={input} value={restaurantName} onChange={(e) => setRestaurantName(e.target.value)} placeholder="Nama warung makan" required />
              </div>
              <div style={row}>
                <label style={label}>Alamat Warung</label>
                <input style={input} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Jl. ..." required />
              </div>
            </>
          )}

          <div style={row}>
            <label style={label}>Email</label>
            <input style={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@contoh.com" required />
          </div>

          <div style={row}>
            <label style={label}>No. Telepon</label>
            <input style={input} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxxxxxxxx" />
          </div>

          {mode === 'driver' && (
            <div style={{ display: 'flex', gap: '8px' }}>
              <div style={{ ...row, flex: 1 }}>
                <label style={label}>Kendaraan</label>
                <select style={input} value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
                  <option>Motor</option>
                  <option>Mobil</option>
                </select>
              </div>
              <div style={{ ...row, flex: 1 }}>
                <label style={label}>Plat Nomor</label>
                <input style={input} value={plateNumber} onChange={(e) => setPlateNumber(e.target.value)} placeholder="B 1234 XYZ" />
              </div>
            </div>
          )}

          <div style={row}>
            <label style={label}>Password</label>
            <input style={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 8 karakter" required />
          </div>

          <div style={row}>
            <label style={label}>Ulangi Password</label>
            <input style={input} type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Masukkan ulang password" required />
          </div>

          {/* dokumen driver */}
          {mode === 'driver' && (
            <>
              <div style={row}>
                <label style={label}>Foto Driver (wajib)</label>
                <input style={input} type="file" accept="image/*" onChange={(e) => setDriverPhoto(e.target.files?.[0] || null)} required />
              </div>
              <div style={row}>
                <label style={label}>Dokumen: KTP, SIM, STNK (min. 3 file)</label>
                <input style={input} type="file" accept="image/*,application/pdf" multiple onChange={(e) => setDriverDocs([...(e.target.files || [])])} required />
              </div>
            </>
          )}

          {/* dokumen owner */}
          {mode === 'owner' && (
            <div style={row}>
              <label style={label}>Dokumen Identitas (KTP, wajib)</label>
              <input style={input} type="file" accept="image/*,application/pdf" onChange={(e) => setOwnerDoc(e.target.files?.[0] || null)} required />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            style={{
              width: '100%',
              padding: '14px 24px',
              marginTop: '8px',
              background: submitting ? '#93c5fd' : '#1e40af',
              border: 'none',
              borderRadius: '10px',
              cursor: submitting ? 'not-allowed' : 'pointer',
              fontSize: '15px',
              fontWeight: 500,
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            {submitting && <Loader2 size={16} className="spin" />}
            {mode === 'user' ? 'Daftar Sekarang' : 'Daftar & Kirim untuk Verifikasi'}
          </button>
        </form>

        <p style={{ margin: '20px 0 0', textAlign: 'center', fontSize: '14px', color: 'var(--text-h)' }}>
          Sudah punya akun?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 600, cursor: 'pointer', fontSize: '14px' }}
          >
            Masuk di sini
          </button>
        </p>
      </div>
    </div>
  )
}
