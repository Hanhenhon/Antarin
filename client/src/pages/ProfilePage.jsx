import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'
import { Save, MapPin, Phone, User as UserIcon, Mail, ArrowLeft, Plus, Trash2, CheckCircle, X, Crosshair } from 'lucide-react'
import { getAddresses, createAddress, setDefaultAddress, deleteAddress } from '../api'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'

function MapClickHandler({ onPick, center = [ -6.2, 106.8 ] }) {
  useMapEvents({
    click: (e) => {
      const { lat, lng } = e.latlng
      onPick(lat, lng)
    },
  })
  return null
}

function AddressMap({ lat, lng, onPick }) {
  const center = lat !== null ? [lat, lng] : [-6.2, 106.8]
  return (
    <div style={{ height: '200px', borderRadius: '8px', overflow: 'hidden', marginBottom: '12px' }}>
      <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {lat !== null && lng !== null && <Marker position={[lat, lng]} />}
        <MapClickHandler onPick={onPick} />
      </MapContainer>
    </div>
  )
}

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [address, setAddress] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)

  const [addresses, setAddresses] = useState([])
  const [showAddForm, setShowAddForm] = useState(false)
  const [addrLabel, setAddrLabel] = useState('')
  const [addrRecipient, setAddrRecipient] = useState('')
  const [addrPhone, setAddrPhone] = useState('')
  const [addrFull, setAddrFull] = useState('')
  const [addrCity, setAddrCity] = useState('')
  const [addrNote, setAddrNote] = useState('')
  const [adding, setAdding] = useState(false)
  const [addrLat, setAddrLat] = useState(null)
  const [addrLng, setAddrLng] = useState(null)
  const [locating, setLocating] = useState(false)

  function pickLocation(lat, lng) {
    setAddrLat(lat)
    setAddrLng(lng)
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      alert('Perangkat tidak mendukung lokasi')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      pos => { setAddrLat(pos.coords.latitude); setAddrLng(pos.coords.longitude); setLocating(false) },
      () => { alert('Gagal mendapatkan lokasi'); setLocating(false) },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  useEffect(() => {
    if (user) {
      setUsername(user.name || '')
      setEmail(user.email || '')
      setPhone(user.phone || '')
      loadAddresses()
    }
  }, [user])

  async function loadAddresses() {
    try {
      const list = await getAddresses()
      setAddresses(list)
    } catch (e) {
      console.error('Gagal load alamat:', e)
    }
  }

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
      const updated = { ...user, name: username, phone }
      localStorage.setItem('antarin_user', JSON.stringify(updated))
      window.location.reload()
    } catch (err) {
      alert(err.message || 'Gagal simpan profil')
    } finally {
      setSaving(false)
    }
  }

  const handleAddAddress = async (e) => {
    e.preventDefault()
    setAdding(true)
    try {
      if (addrLat == null || addrLng == null) {
        alert('Pilih lokasi alamat di peta terlebih dahulu')
        setAdding(false)
        return
      }
      const newAddr = await createAddress({
        label: addrLabel,
        recipientName: addrRecipient,
        phone: addrPhone,
        fullAddress: addrFull,
        city: addrCity || null,
        note: addrNote || null,
        latitude: addrLat ?? 0,
        longitude: addrLng ?? 0,
        isDefault: addresses.length === 0
      })
      const next = [...addresses]
      if (newAddr.isDefault) next.forEach(a => { if (a.id !== newAddr.id) a.isDefault = false })
      setAddresses([newAddr, ...next.filter(a => a.id !== newAddr.id)])
      setShowAddForm(false)
      setAddrLabel('')
      setAddrRecipient('')
      setAddrPhone('')
      setAddrFull('')
      setAddrCity('')
      setAddrNote('')
      setAddrLat(null)
      setAddrLng(null)
    } catch (err) {
      alert(err.message || 'Gagal tambah alamat')
    } finally {
      setAdding(false)
    }
  }

  const handleSetDefault = async (id) => {
    try {
      const updated = await setDefaultAddress(id)
      setAddresses(prev => prev.map(a => ({ ...a, isDefault: a.id === id })).sort((a, b) => b.isDefault - a.isDefault || a.id - b.id))
    } catch (err) {
      alert(err.message || 'Gagal ubah alamat utama')
    }
  }

  const handleDeleteAddress = async (id) => {
    if (!window.confirm('Hapus alamat ini?')) return
    try {
      await deleteAddress(id)
      setAddresses(prev => prev.filter(a => a.id !== id))
    } catch (err) {
      alert(err.message || 'Gagal hapus alamat')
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

      <div style={{ background: 'white', padding: '24px', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>Alamat Pengiriman</h3>
          <button onClick={() => { setShowAddForm(!showAddForm); setAddrLat(null); setAddrLng(null); }} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Plus size={18} /> {showAddForm ? 'Batal' : 'Tambah Alamat'}
          </button>
        </div>

        {showAddForm && (
          <form onSubmit={handleAddAddress} style={{ marginBottom: '24px' }}>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 500 }}>Label</label>
              <input value={addrLabel} onChange={e => setAddrLabel(e.target.value)} placeholder="Rumah / Kantor" required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border)' }} />
            </div>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 500 }}>Nama Penerima</label>
              <input value={addrRecipient} onChange={e => setAddrRecipient(e.target.value)} placeholder="Nama lengkap" required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border)' }} />
            </div>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 500 }}>No. Telepon</label>
              <input value={addrPhone} onChange={e => setAddrPhone(e.target.value)} placeholder="No. WhatsApp" required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border)' }} />
            </div>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 500 }}>Alamat</label>
              <input value={addrFull} onChange={e => setAddrFull(e.target.value)} placeholder="Jl. Misal No. 123" required style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border)' }} />
            </div>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 500 }}>Kota (opsional)</label>
              <input value={addrCity} onChange={e => setAddrCity(e.target.value)} placeholder="Nama kota" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border)' }} />
            </div>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 500 }}>Catatan (opsional)</label>
              <input value={addrNote} onChange={e => setAddrNote(e.target.value)} placeholder="Sambutin pintu utama" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border)' }} />
            </div>
            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', marginBottom: '4px', fontSize: '13px', fontWeight: 500 }}>Lokasi (klik di peta)</label>
              <div style={{ marginBottom: '12px' }}>
                <AddressMap lat={addrLat} lng={addrLng} onPick={pickLocation} />
                <button type="button" onClick={useMyLocation} disabled={locating} style={{ 
                  background: 'var(--primary)', 
                  color: 'white', 
                  border: 'none', 
                  borderRadius: '6px', 
                  padding: '8px 12px', 
                  cursor: locating ? 'not-allowed' : 'pointer',
                  fontSize: '12px'
                }}>
                  {locating ? 'Mengambil...' : 'Gunakan lokasi saya'}
                </button>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: 4 }}>
                {addrLat != null ? `Lokasi: ${addrLat.toFixed(5)}, ${addrLng.toFixed(5)}` : 'Belum ada lokasi dipilih'}
              </div>
            </div>
            <button type="submit" disabled={adding || (addrLat == null || addrLng == null)} style={{ 
              background: 'var(--primary)', 
              color: 'white', 
              border: 'none', 
              borderRadius: '6px', 
              padding: '10px 16px', 
              fontWeight: 600, 
              cursor: adding ? 'not-allowed' : 'pointer'
            }}>
              {adding ? 'Menyimpan...' : 'Simpan Alamat'}
            </button>
          </form>
        )}

        {addresses.length > 0 ? (
          <div>
            {addresses.map(addr => (
              <div key={addr.id} style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    {addr.isDefault && <CheckCircle size={16} color="var(--primary)" />}
                    <strong>{addr.label}</strong> {addr.isDefault && <span style={{ fontSize: '12px', color: 'var(--muted)' }}>(Utama)</span>}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--muted)' }}>{addr.fullAddress}, {addr.city || ''}</div>
                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Penerima: {addr.recipientName} ({addr.phone})</div>
                </div>
                {!addr.isDefault && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => handleSetDefault(addr.id)} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center' }} title="Jadikan utama">
                      <MapPin size={16} />
                    </button>
                    <button onClick={() => handleDeleteAddress(addr.id)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 4 }} title="Hapus">
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
                {addr.isDefault && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => handleDeleteAddress(addr.id)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 4 }} title="Hapus">
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '20px' }}>Belum ada alamat pengiriman</p>
        )}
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