import { useState, useMemo } from 'react'
import { Store, BarChart3, ShoppingCart, Users, Clock, Check, X, Search, Filter, Coffee, Utensils, Cookie, Soup, LogOut, Star } from 'lucide-react'
import { idr, menu } from '../data'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'

const mockOrders = [
  { id: 'O-001', customer: 'Aulia R.', type: 'delivery', items: ['Nasi Goreng', 'Es Teh'], total: 42000, status: 'pending', time: '10:15' },
  { id: 'O-002', customer: 'Budi S.', type: 'pickup', items: ['Mie Ayam'], total: 28000, status: 'ready', time: '10:32' },
  { id: 'O-003', customer: 'Citra W.', type: 'delivery', items: ['Pizza', 'Cola'], total: 65000, status: 'preparing', time: '10:45' },
]

export default function OwnerPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [searchOrder, setSearchOrder] = useState('')

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const filteredOrders = useMemo(() => {
    return mockOrders.filter(o => 
      o.id.toLowerCase().includes(searchOrder.toLowerCase()) ||
      o.customer.toLowerCase().includes(searchOrder.toLowerCase())
    )
  }, [searchOrder])

  const statsGrid = [
    { label: 'Pendapatan hari ini', value: idr(245000), change: '+15%', changePositive: true },
    { label: 'Order baru', value: '3', change: '+2 dari kemarin', changePositive: true },
    { label: 'Rating', value: '4,8', change: '⭐', changePositive: true },
    { label: 'Sedang dimasak', value: '1', change: 'Order berikutnya', changePositive: false },
  ]

  const popularMenu = useMemo(() => {
    return menu.slice(0, 3).map((m, i) => ({ ...m, sold: 42 + i * 17, popular: m.rate === 5 }))
  }, [])

  const popularMenuAll = useMemo(() => {
    return menu.map((m, i) => ({ ...m, sold: 15 + (i * 11) % 35, popular: m.rate === 5 }))
  }, [])

  const chartBars = [45, 62, 55, 80, 72, 90, 68, 85, 95, 78]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex' }}>
      <aside style={{ width: '80px', background: 'var(--surface-cool)', padding: '24px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', borderRight: '1px solid var(--border)', position: 'fixed', height: '100vh' }}>
        <div style={{ marginBottom: '24px' }}>
          <Store size={28} color="var(--primary)" />
        </div>
        {[
          { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
          { id: 'orders', label: 'Pesanan', icon: ShoppingCart },
          { id: 'menu', label: 'Menu', icon: Utensils },
          { id: 'analytics', label: 'Analitik', icon: BarChart3 },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: activeTab === t.id ? 'var(--primary)' : 'transparent',
                border: 'none',
                cursor: 'pointer',
                display: 'grid',
                placeItems: 'center'
              }}
              aria-label={t.label}
              aria-pressed={activeTab === t.id}
            >
              <Icon size={20} style={{ color: activeTab === t.id ? 'white' : 'var(--text-muted)' }} />
            </button>
          )
        })}
        <div style={{ marginTop: 'auto' }}>
            <button onClick={handleLogout} style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'transparent', border: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center' }} aria-label="Keluar">
                <LogOut size={20} color="var(--text-muted)" />
            </button>
        </div>
      </aside>

      <main style={{ flex: 1, padding: '32px 40px', marginLeft: '80px' }}>
        <header style={{ marginBottom: '32px' }}>
          <h1 style={{ fontSize: '28px', fontWeight: 700, margin: '0 0 8px' }}>Halo, Chef {user?.name || 'Rudi'}</h1>
          <p style={{ color: 'var(--muted)', margin: 0 }}>Warung Bu Sri - Makanan Rumahan</p>
        </header>

        {activeTab === 'dashboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
              {statsGrid.map((s, i) => (
                <div key={i} style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>{s.label}</div>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>{s.value}</div>
                  <div style={{ fontSize: '12px', color: s.changePositive ? '#22c55e' : '#64748b' }}>{s.change}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '24px', height: '300px' }}>
              <div style={{ flex: 1, background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 600, margin: '0 0 16px' }}>Pesanan Masuk (3)</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {filteredOrders.map(o => (
                    <div key={o.id} style={{ padding: '16px', background: 'var(--surface-cool)', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>#{o.id} - {o.customer}</div>
                        <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                          {o.items.join(', ')} • {idr(o.total)}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{o.time}</div>
                      </div>
                      {o.status === 'pending' && (
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button style={{ padding: '6px 12px', background: 'white', border: '1px solid var(--border)', borderRadius: '999px', cursor: 'pointer' }}>Tolak</button>
                          <button style={{ padding: '6px 12px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '999px', cursor: 'pointer' }}>terima</button>
                        </div>
                      )}
                      {o.status === 'ready' && (
                        <button style={{ padding: '8px 16px', background: '#22c55e', color: 'white', border: 'none', borderRadius: '12px', cursor: 'pointer' }}>Siap Ambil</button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ flex: 1, background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 600, margin: '0 0 16px' }}>Menu Terlaris</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {popularMenu.map(m => (
                    <div key={m.id} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'var(--primary-light)', display: 'grid', placeItems: 'center' }}>
                        <div style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '12px' }}>TOP</div>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{m.name}</div>
                        <div style={{ fontSize: '14px', color: 'var(--muted)' }}>{idr(m.price)} • Terjual: {m.sold}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <div style={{ position: 'relative' }}>
                <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                <input
                  value={searchOrder}
                  onChange={e => setSearchOrder(e.target.value)}
                  placeholder="Cari order ID atau pelanggan..."
                  style={{ paddingLeft: '40px', paddingRight: '16px', height: '44px', borderRadius: '12px', border: '1px solid var(--border)', background: 'white', fontSize: '14px' }}
                />
              </div>
              <button style={{ padding: '10px 16px', borderRadius: '12px', border: '1px solid var(--border)', background: 'white', cursor: 'pointer' }}>
                <Filter size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredOrders.map(o => (
                <div key={o.id} style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <h3 style={{ margin: '0 0 8px' }}>#{o.id}</h3>
                      <div style={{ fontSize: '14px', color: 'var(--muted)', marginBottom: '8px' }}>{o.customer}</div>
                      <div style={{ fontSize: '13px', marginBottom: '8px' }}>
                        Items: {o.items.join(', ')}
                      </div>
                    </div>
                    <span style={{ background: o.status === 'ready' ? '#dcfce7' : o.status === 'completed' ? '#e0f2fe' : '#fef3c7', color: o.status === 'ready' ? '#166534' : o.status === 'completed' ? '#0c4a6e' : '#92400e', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 600 }}>
                      {o.status}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginTop: '16px' }}>
                    <div style={{ fontWeight: 700 }}>{idr(o.total)}</div>
                    <div style={{ fontSize: '13px', color: 'var(--muted)' }}>{o.time}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'menu' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Menu Warung</h2>
              <button style={{ padding: '10px 20px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '12px', cursor: 'pointer' }}>
                + Tambah Menu
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
              {popularMenuAll.map(m => (
                <div key={m.id} style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
                  <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    <div style={{ width: '60px', height: '60px', borderRadius: '12px', background: m.popular ? 'var(--primary-light)' : 'var(--surface-cool)', display: 'grid', placeItems: 'center' }}>
                      {m.popular && <span style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '10px' }}>POPULAR</span>}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '16px', marginBottom: '4px' }}>{m.name}</div>
                      <div style={{ fontSize: '14px', color: 'var(--muted)', marginBottom: '8px' }}>{idr(m.price)}</div>
                      <div style={{ display: 'flex', gap: '16px', fontSize: '13px', color: 'var(--muted)' }}>
                        <span>Terjual: {m.sold}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 600, margin: '0 0 16px' }}>Pendapatan 30 Hari Terakhir</h2>
              <div style={{ height: '200px', display: 'flex', alignItems: 'flex-end', gap: '8px', justifyContent: 'center' }}>
                {chartBars.map((h, i) => (
                  <div key={i} style={{ flex: 1, maxWidth: '16px', background: 'var(--primary)', borderRadius: '4px 4px 0 0', height: `${h}%` }} />
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
              <div style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)', textAlign: 'center' }}>
                <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '8px' }}>Konversi Order</div>
                <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)' }}>85%</div>
              </div>
              <div style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)', textAlign: 'center' }}>
                <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '8px' }}>Rata-rata Waktu Proses</div>
                <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)' }}>22 <span style={{ fontSize: '14px' }}>menit</span></div>
              </div>
              <div style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)', textAlign: 'center' }}>
                <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '8px' }}>Customer Baru</div>
                <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)' }}>42</div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}