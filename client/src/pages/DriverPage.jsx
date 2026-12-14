import { useState, useEffect, useCallback } from 'react'
import { MapPin, LogOut, CheckCircle2, Navigation, PackageCheck, Package } from 'lucide-react'
import { idr } from '../data'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Polyline } from 'react-leaflet'
import { getDriverAvailableOrders, setDriverOnline, acceptDriverOrder, rejectDriverOrder, pickupDriverOrder, deliverDriverOrder, completeDriverOrder } from '../api'

export default function DriverPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [activeOrder, setActiveOrder] = useState(null)
  const [incoming, setIncoming] = useState([])
  const [online, setOnline] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const data = await getDriverAvailableOrders()
      setIncoming(data.orders || [])
    } catch (e) {
      // jangan spam error saat poll
    }
  }, [])

  useEffect(() => {
    ;(async () => {
      try {
        await setDriverOnline(true)
      } catch (e) { /* abaikan */ }
      refresh()
    })()
    const t = setInterval(refresh, 5000)
    return () => clearInterval(t)
  }, [refresh])

  const toggleOnline = async () => {
    const next = !online
    try {
      await setDriverOnline(next)
      setOnline(next)
      if (next) refresh()
    } catch (e) {
      alert(e.message)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const handleAccept = async (order) => {
    try {
      await acceptDriverOrder(order.id)
      setActiveOrder(order)
      setIncoming(prev => prev.filter(o => o.id !== order.id))
      setError('')
    } catch (e) {
      alert(e.message)
      refresh()
    }
  }

  const handleReject = async (id) => {
    try {
      await rejectDriverOrder(id)
      setIncoming(prev => prev.filter(o => o.id !== id))
    } catch (e) {
      alert(e.message)
      refresh()
    }
  }

  // alur: DRIVER_TO_RESTAURANT -> PICKED_UP -> ON_THE_WAY -> COMPLETED
  const handleAdvance = async () => {
    try {
      if (activeOrder.status === 'DRIVER_TO_RESTAURANT') {
        await pickupDriverOrder(activeOrder.id)
        setActiveOrder(prev => ({ ...prev, status: 'PICKED_UP' }))
      } else if (activeOrder.status === 'PICKED_UP') {
        await deliverDriverOrder(activeOrder.id, { latitude: -6.2, longitude: 106.8 })
        setActiveOrder(prev => ({ ...prev, status: 'ON_THE_WAY' }))
      } else if (activeOrder.status === 'ON_THE_WAY') {
        await completeDriverOrder(activeOrder.id)
        setActiveOrder(null)
        alert('Pesanan selesai! Terima kasih.')
      }
    } catch (e) {
      alert(e.message)
      refresh()
    }
  }

  const advanceLabel = {
    DRIVER_TO_RESTAURANT: 'Sudah Diambil',
    PICKED_UP: 'Dalam Perjalanan',
    ON_THE_WAY: 'Selesaikan',
  }[activeOrder?.status] || 'Lanjutkan'

  const statusLabel = {
    DRIVER_TO_RESTAURANT: 'Menuju restoran',
    PICKED_UP: 'Diambil, menuju pelanggan',
    ON_THE_WAY: 'Dalam perjalanan',
  }[activeOrder?.status] || activeOrder?.status

  return (
    <div className="app" style={{ gridTemplateColumns: '1fr 420px', minHeight: '100vh', background: 'var(--surface-cool)' }}>
      <main className="main" style={{ padding: '32px 40px', maxWidth: 'none' }}>
        <header className="topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 700, margin: '0 0 4px' }}>Halo, {user?.name || 'Driver'}</h1>
            <p className="muted" style={{ margin: 0 }}>{online ? 'Kamu online, siap terima pesanan.' : 'Kamu offline.'}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
              onClick={toggleOnline}
              className="status-pill"
              style={{
                background: online ? '#dcfce7' : '#fee2e2',
                color: online ? '#166534' : '#991b1b',
                padding: '6px 16px', borderRadius: '999px', display: 'flex', alignItems: 'center', gap: '8px',
                fontWeight: 600, border: 'none', cursor: 'pointer',
              }}
              aria-pressed={online}
            >
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: online ? '#22c55e' : '#dc2626' }} />
              {online ? 'Online' : 'Offline'}
            </button>
            <button
              onClick={handleLogout}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px',
                borderRadius: '999px', border: '1px solid #fee2e2', background: 'white',
                color: '#dc2626', fontWeight: 600, cursor: 'pointer', fontSize: '13px',
              }}
            >
              <LogOut size={16} /> Keluar
            </button>
          </div>
        </header>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Pesanan Masuk</h2>
          <span style={{ background: 'var(--primary-light)', color: 'var(--primary)', padding: '2px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 600 }}>
            {incoming.length} baru
          </span>
        </div>

        {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: '12px', borderRadius: '8px', marginBottom: '16px' }}>{error}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {incoming.map(o => (
            <div key={o.id} style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 600, margin: '0 0 8px' }}>{o.restaurant?.name || 'Restoran'}</h3>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <MapPin size={14} color="var(--primary)" /> Ambil: {o.restaurant?.address || 'Alamat restoran'}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MapPin size={14} color="#22c55e" /> Antar: {o.deliveryAddress} ({o.distanceKm} km)
                </div>
              </div>
              <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '12px' }}>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text)' }}>{idr(o.shippingFee)}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>ongkos antar</div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => handleReject(o.id)} style={{ padding: '8px 16px', borderRadius: '999px', border: '1px solid var(--border)', background: 'white', fontWeight: 600, cursor: 'pointer' }}>Tolak</button>
                  <button onClick={() => handleAccept(o)} style={{ padding: '8px 20px', borderRadius: '999px', border: 'none', background: 'var(--primary)', color: 'white', fontWeight: 600, cursor: 'pointer' }}>Terima</button>
                </div>
              </div>
            </div>
          ))}
          {incoming.length === 0 && <p className="muted">Belum ada pesanan masuk. Pastikan status kamu online.</p>}
        </div>
      </main>

      <aside style={{ background: 'white', borderLeft: '1px solid var(--border)', padding: '32px 24px', display: 'flex', flexDirection: 'column', height: '100vh', position: 'sticky', top: 0 }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 20px' }}>Pengantaran Aktif</h2>
        {activeOrder ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            {activeOrder.restaurant?.latitude ? (
              <div style={{ width: '100%', height: '180px', borderRadius: '16px', marginBottom: '20px', overflow: 'hidden' }}>
                <MapContainer center={[activeOrder.restaurant.latitude, activeOrder.restaurant.longitude]} zoom={14} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <Marker position={[activeOrder.restaurant.latitude, activeOrder.restaurant.longitude]} />
                </MapContainer>
              </div>
            ) : (
              <div style={{ width: '100%', height: '180px', background: 'var(--surface)', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', marginBottom: '20px', position: 'relative', overflow: 'hidden' }}>
                <div style={{ fontWeight: 600, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '8px' }}><Navigation size={20} /> {statusLabel}</div>
              </div>
            )}

            <div style={{ fontWeight: 700, fontSize: '16px', marginBottom: '16px' }}>Pesanan #{activeOrder.orderCode}</div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px', flex: 1 }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--primary)', marginTop: '4px' }} />
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Ambil di</div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>{activeOrder.restaurant?.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{activeOrder.restaurant?.address}</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#22c55e', marginTop: '4px' }} />
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Antar ke</div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>{activeOrder.recipientName}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{activeOrder.deliveryAddress}</div>
                </div>
              </div>
            </div>

            <div className="cart-summary" style={{ paddingTop: '16px', borderTop: '1px dashed var(--border)' }}>
              <div className="summary-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span className="muted">Jarak</span>
                <span style={{ fontWeight: 600 }}>{activeOrder.distanceKm} km</span>
              </div>
              <div className="summary-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                <span className="muted">Ongkos antar</span>
                <span style={{ fontWeight: 600 }}>{idr(activeOrder.shippingFee)}</span>
              </div>
              <button
                onClick={handleAdvance}
                style={{ width: '100%', background: 'var(--primary)', color: 'white', padding: '16px', borderRadius: '16px', border: 'none', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                {advanceLabel}
              </button>
            </div>
          </div>
        ) : (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            Belum ada pengantaran aktif
          </div>
        )}
      </aside>
    </div>
  )
}