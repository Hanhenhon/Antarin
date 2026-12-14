import { useState } from 'react'
import { MapPin, LogOut } from 'lucide-react'
import { idr } from '../data'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'

const mockIncoming = [
  { id: 1, shop: 'Warung Bu Sri', pickup: 'Jl. Kenanga No. 8', dest: 'Jl. Melati No. 12', dist: '2,4 km', price: 14000 },
  { id: 2, shop: 'Pizza Antarin Kitchen', pickup: 'Jl. Sudirman No. 21', dest: 'Jl. Anggrek No. 5', dist: '1,8 km', price: 11000 },
  { id: 3, shop: 'Warung Mpok Ani', pickup: 'Jl. Mawar No. 3', dest: 'Jl. Dahlia No. 17', dist: '3,1 km', price: 17000 },
]

export default function DriverPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [activeOrder, setActiveOrder] = useState(mockIncoming[0])
  const [incoming, setIncoming] = useState(mockIncoming)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const handleAccept = (order) => {
    setActiveOrder(order)
    setIncoming(incoming.filter(o => o.id !== order.id))
  }

  const handleReject = (id) => {
    setIncoming(incoming.filter(o => o.id !== id))
  }

  return (
    <div className="app" style={{ gridTemplateColumns: '1fr 420px', minHeight: '100vh', background: 'var(--surface-cool)' }}>
      <main className="main" style={{ padding: '32px 40px', maxWidth: 'none' }}>
        <header className="topbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 700, margin: '0 0 4px' }}>Halo, {user?.name || 'Rudi'}</h1>
            <p className="muted" style={{ margin: 0 }}>Hari ini kamu sudah mengantar 12 pesanan</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div className="status-pill" style={{ background: '#dcfce7', color: '#166534', padding: '6px 16px', borderRadius: '999px', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }} /> Online
            </div>
            <button 
              onClick={handleLogout}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px', 
                padding: '8px 16px', 
                borderRadius: '999px', 
                border: '1px solid #fee2e2', 
                background: 'white', 
                color: '#dc2626', 
                fontWeight: 600, 
                cursor: 'pointer',
                fontSize: '13px'
              }}
            >
              <LogOut size={16} /> Keluar
            </button>
          </div>
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '32px' }}>
          <div className="card" style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
            <div className="earning-label" style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>Pendapatan hari ini</div>
            <div className="earning-value" style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>{idr(248000)}</div>
            <div style={{ fontSize: '12px', color: '#166534', fontWeight: 600 }}>+12% dari kemarin</div>
          </div>
          <div className="card" style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
            <div className="earning-label" style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>Pesanan selesai</div>
            <div className="earning-value" style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>12</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Target harian 15</div>
          </div>
          <div className="card" style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
            <div className="earning-label" style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>Rating</div>
            <div className="earning-value" style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>4,9</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>dari 86 ulasan</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Pesanan Masuk</h2>
          <span style={{ background: 'var(--primary-light)', color: 'var(--primary)', padding: '2px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 600 }}>
            {incoming.length} baru
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {incoming.map(o => (
            <div key={o.id} style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 600, margin: '0 0 8px' }}>{o.shop}</h3>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <MapPin size={14} color="var(--primary)" /> Ambil: {o.pickup}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MapPin size={14} color="#22c55e" /> Antar: {o.dest} ({o.dist})
                </div>
              </div>
              <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '12px' }}>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text)' }}>{idr(o.price)}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>ongkos antar</div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => handleReject(o.id)} style={{ padding: '8px 16px', borderRadius: '999px', border: '1px solid var(--border)', background: 'white', fontWeight: 600, cursor: 'pointer' }}>Tolak</button>
                  <button onClick={() => handleAccept(o)} style={{ padding: '8px 20px', borderRadius: '999px', border: 'none', background: 'var(--primary)', color: 'white', fontWeight: 600, cursor: 'pointer' }}>Terima</button>
                </div>
              </div>
            </div>
          ))}
          {incoming.length === 0 && <p className="muted">Belum ada pesanan masuk.</p>}
        </div>
      </main>

      <aside style={{ background: 'white', borderLeft: '1px solid var(--border)', padding: '32px 24px', display: 'flex', flexDirection: 'column', height: '100vh', position: 'sticky', top: 0 }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 20px' }}>Pengantaran Aktif</h2>
        {activeOrder ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <div style={{ width: '100%', height: '180px', background: 'var(--surface)', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', marginBottom: '20px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, opacity: 0.1, background: 'radial-gradient(circle, var(--primary) 10%, transparent 10%)', backgroundSize: '20px 20px' }} />
              <div style={{ fontWeight: 600, color: 'var(--text)' }}>Navigasi Rute Aktif</div>
            </div>

            <div style={{ fontWeight: 700, fontSize: '16px', marginBottom: '16px' }}>Pesanan #{activeOrder.id}-2041</div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px', flex: 1 }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--primary)', marginTop: '4px' }} />
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Ambil di</div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>{activeOrder.shop}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{activeOrder.pickup}</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#22c55e', marginTop: '4px' }} />
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Antar ke</div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Budi, {activeOrder.dest}</div>
                </div>
              </div>
            </div>

            <div className="cart-summary" style={{ paddingTop: '16px', borderTop: '1px dashed var(--border)' }}>
              <div className="summary-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span className="muted">Jarak</span>
                <span style={{ fontWeight: 600 }}>{activeOrder.dist}</span>
              </div>
              <div className="summary-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                <span className="muted">Ongkos antar</span>
                <span style={{ fontWeight: 600 }}>{idr(activeOrder.price)}</span>
              </div>
              <button className="btn-checkout" style={{ width: '100%', background: 'var(--primary)', color: 'white', padding: '16px', borderRadius: '16px', border: 'none', fontWeight: 700, cursor: 'pointer' }}>
                Sudah Diambil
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
