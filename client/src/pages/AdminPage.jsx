import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'
import { 
  Users, Store, Bike, CreditCard, TrendingUp, Calendar,
  Check, X, Shield, DollarSign, Truck, FileText, BarChart3 
} from 'lucide-react'
import {
  adminSummary, adminUsers, adminRestaurants, adminDrivers,
  adminTransactions, adminProcessRefund, adminCommissions,
  adminToggleUser, adminSetRestaurantStatus, adminSetDriverStatus,
  adminSuspendDriver, adminRejectRestaurant, adminRejectDriver
} from '../api'

const STATUS_COLOR = {
  APPROVED: { bg: '#dcfce7', fg: '#166534' },
  PENDING: { bg: '#fef3c7', fg: '#92400e' },
  SUSPENDED: { bg: '#fee2e2', fg: '#991b1b' },
  REJECTED: { bg: '#fee2e2', fg: '#991b1b' },
}

const formatCurrency = (value) => {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}

export default function AdminPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [usersData, setUsersData] = useState({ data: [], meta: {} })
  const [restaurantsData, setRestaurantsData] = useState({ data: [], meta: {} })
  const [driversData, setDriversData] = useState({ data: [], meta: {} })
  const [transactionsData, setTransactionsData] = useState({ data: [], meta: {} })
  const [commissionsData, setCommissionsData] = useState({ data: [], totals: {}, meta: {} })

  const [loadingUsers, setLoadingUsers] = useState(false)
  const [loadingRestaurants, setLoadingRestaurants] = useState(false)
  const [loadingDrivers, setLoadingDrivers] = useState(false)
  const [loadingTransactions, setLoadingTransactions] = useState(false)
  const [loadingCommissions, setLoadingCommissions] = useState(false)

  useEffect(() => {
    if (!user || user.role !== 'ADMIN') {
      navigate('/login', { replace: true })
      return
    }

    async function loadSummary() {
      try {
        const data = await adminSummary()
        setSummary(data)
      } catch (e) {
        setError(e.message)
      } finally {
        setLoading(false)
      }
    }

    loadSummary()
  }, [user, navigate])

  useEffect(() => {
    if (activeTab === 'users') {
      loadUsers()
    }
    if (activeTab === 'restaurants') {
      loadRestaurants()
    }
    if (activeTab === 'drivers') {
      loadDrivers()
    }
    if (activeTab === 'transactions') {
      loadTransactions()
    }
    if (activeTab === 'commissions') {
      loadCommissions()
    }
  }, [activeTab])

  async function loadUsers() {
    setLoadingUsers(true)
    try {
      const data = await adminUsers(1, 20)
      setUsersData(data)
    } catch (e) {
      setError(e.message)
    }
    setLoadingUsers(false)
  }

  async function loadRestaurants() {
    setLoadingRestaurants(true)
    try {
      const data = await adminRestaurants()
      setRestaurantsData(data)
    } catch (e) {
      setError(e.message)
    }
    setLoadingRestaurants(false)
  }

  async function loadDrivers() {
    setLoadingDrivers(true)
    try {
      const data = await adminDrivers()
      setDriversData(data)
    } catch (e) {
      setError(e.message)
    }
    setLoadingDrivers(false)
  }

  async function loadTransactions() {
    setLoadingTransactions(true)
    try {
      const data = await adminTransactions(1, 20)
      setTransactionsData(data)
    } catch (e) {
      setError(e.message)
    }
    setLoadingTransactions(false)
  }

  async function loadCommissions() {
    setLoadingCommissions(true)
    try {
      const data = await adminCommissions(1, 50)
      setCommissionsData(data)
    } catch (e) {
      setError(e.message)
    }
    setLoadingCommissions(false)
  }

  async function handleUserToggle(user, isActive) {
    try {
      await adminToggleUser(user.id, isActive)
      loadUsers()
    } catch (e) {
      alert(e.message)
    }
  }

  async function handleRestaurantToggle(restaurant, status, reason = '') {
    try {
      if (status === 'REJECTED') {
        await adminRejectRestaurant(restaurant.id, reason || 'Ditolak manual')
      } else {
        await adminSetRestaurantStatus(restaurant.id, status)
      }
      loadRestaurants()
    } catch (e) {
      alert(e.message)
    }
  }

  async function handleDriverToggle(driver, status, reason = '') {
    try {
      if (status === 'REJECTED') {
        await adminRejectDriver(driver.id, reason || 'Ditolak manual')
      } else if (status === 'SUSPENDED') {
        await adminSuspendDriver(driver.id)
      } else {
        await adminSetDriverStatus(driver.id, status)
      }
      loadDrivers()
    } catch (e) {
      alert(e.message)
    }
  }

  async function handleRefund(transactionId, reason) {
    if (!window.confirm('Yakin mau refund transaksi ini?')) return
    try {
      await adminProcessRefund(transactionId, reason)
      loadTransactions()
      loadCommissions()
    } catch (e) {
      alert(e.message)
    }
  }

  if (!user || user.role !== 'ADMIN') {
    return null
  }

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'users', label: 'Pengguna', icon: Users },
    { id: 'restaurants', label: 'Restoran', icon: Store },
    { id: 'drivers', label: 'Driver', icon: Bike },
    { id: 'transactions', label: 'Transaksi', icon: CreditCard },
    { id: 'commissions', label: 'Komisi', icon: Shield },
  ]

  return (
    <div style={{ padding: '40px', background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
                <button
          onClick={() => {
            console.log("Tombol Kembali diklik");
            navigate('/login', { replace: true });
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 16px',
            background: 'white',
            border: '1px solid var(--border)',
            borderRadius: '999px',
            cursor: 'pointer',
            fontWeight: 600,
            color: 'var(--text-muted)',
            pointerEvents: 'auto',
            zIndex: 9999,
          }}
          aria-label="Kembali ke login"
        >
          ← Kembali
        </button>
        <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, color: 'var(--text)' }}>Dashboard Admin</h1>
      </div>

      {error && (
        <div style={{ background: '#fee2e2', color: '#991b1b', padding: '16px', borderRadius: '8px', marginBottom: '24px' }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '16px', paddingBottom: '24px', borderBottom: '1px solid var(--line)', marginBottom: '24px' }}>
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
                padding: '12px 16px',
                background: activeTab === tab.id ? 'var(--primary)' : 'transparent',
                border: '1px solid ' + (activeTab === tab.id ? 'var(--primary)' : 'var(--line)'),
                borderRadius: '12px',
                cursor: 'pointer',
                color: activeTab === tab.id ? 'white' : 'var(--text-muted)',
              }}
            >
              <Icon size={20} />
              <span style={{ fontSize: '12px', fontWeight: 500 }}>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {activeTab === 'dashboard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {loading ? (
            <p style={{ color: 'var(--muted)', textAlign: 'center' }}>Memuat dashboard...</p>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                <StatCard title="Pengguna" value={summary?.users || 0} icon={Users} />
                <StatCard title="Restoran" value={summary?.restaurants?.APPROVED || 0} icon={Store} />
                <StatCard title="Driver Aktif" value={summary?.drivers?.APPROVED || 0} icon={Bike} />
                <StatCard title="Pesanan" value={summary?.orders?.COMPLETED || 0} icon={FileText} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
                <StatCard title="GMV" value={formatCurrency(summary?.finance?.gmv || 0)} icon={DollarSign} />
                <StatCard title="Komisi" value={formatCurrency(summary?.finance?.commission || 0)} icon={Shield} />
                <StatCard title="Earnings Restoran" value={formatCurrency(summary?.finance?.restaurantEarnings || 0)} icon={Store} />
                <StatCard title="Earnings Driver" value={formatCurrency(summary?.finance?.driverEarnings || 0)} icon={Truck} />
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'users' && (
        <div>
          {loadingUsers ? (
            <p style={{ color: 'var(--muted)' }}>Memuat pengguna...</p>
          ) : usersData.data.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Tidak ada pengguna</p>
          ) : (
            <div style={{ overflow: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--line)' }}>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Nama</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Email</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Role</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Status</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {usersData.data.map((u) => (
                    <tr key={u.id} style={{ borderBottom: '1px solid var(--line)' }}>
                      <td style={{ padding: '12px' }}>{u.name}</td>
                      <td style={{ padding: '12px' }}>{u.email}</td>
                      <td style={{ padding: '12px' }}>{u.role}</td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          background: u.isActive ? '#dcfce7' : '#fee2e2',
                          color: u.isActive ? '#166534' : '#991b1b',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600
                        }}>
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <button
                          onClick={() => u.id !== user.id && handleUserToggle(u, !u.isActive)}
                          style={{
                            padding: '6px 12px',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: u.id === user.id ? 'not-allowed' : 'pointer',
                            background: u.isActive ? '#fee2e2' : '#dcfce7',
                            color: u.id === user.id ? '#991b1b' : '#166534',
                            fontSize: '12px',
                            fontWeight: 600,
                          }}
                          disabled={u.id === user.id}
                        >
                          {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'restaurants' && (
        <div>
          {loadingRestaurants ? (
            <p style={{ color: 'var(--muted)' }}>Memuat restoran...</p>
          ) : restaurantsData.data.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Tidak ada restoran</p>
          ) : (
            <div style={{ overflow: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--line)' }}>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Nama</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Pemilik</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Status</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {restaurantsData.data.map((r) => (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--line)' }}>
                      <td style={{ padding: '12px' }}>{r.name}</td>
                      <td style={{ padding: '12px' }}>{r.owner?.name || '-'}</td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          background: STATUS_COLOR[r.status]?.bg || '#e0f2fe',
                          color: STATUS_COLOR[r.status]?.fg || '#0c4a6e',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600
                        }}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>
                        {r.status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleRestaurantToggle(r, 'APPROVED')}
                              style={{ padding: '6px 12px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: STATUS_COLOR.APPROVED.bg, color: STATUS_COLOR.APPROVED.fg, fontSize: '12px', fontWeight: 600, marginRight: '8px' }}
                            >
                              <Check size={14} /> Setujui
                            </button>
                            <button
                              onClick={() => handleRestaurantToggle(r, 'REJECTED', 'Ditolak admin')}
                              style={{ padding: '6px 12px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: STATUS_COLOR.REJECTED.bg, color: STATUS_COLOR.REJECTED.fg, fontSize: '12px', fontWeight: 600 }}
                            >
                              <X size={14} /> Tolak
                            </button>
                          </>
                        )}
                        {r.status === 'APPROVED' && (
                          <button
                            onClick={() => handleRestaurantToggle(r, 'SUSPENDED')}
                            style={{ padding: '6px 12px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: STATUS_COLOR.SUSPENDED.bg, color: STATUS_COLOR.SUSPENDED.fg, fontSize: '12px', fontWeight: 600 }}
                          >
                            <X size={14} /> Suspend
                          </button>
                        )}
                        {(r.status === 'SUSPENDED' || r.status === 'REJECTED') && (
                          <button
                            onClick={() => handleRestaurantToggle(r, 'APPROVED')}
                            style={{ padding: '6px 12px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: STATUS_COLOR.APPROVED.bg, color: STATUS_COLOR.APPROVED.fg, fontSize: '12px', fontWeight: 600 }}
                          >
                            <Check size={14} /> Setujui
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'drivers' && (
        <div>
          {loadingDrivers ? (
            <p style={{ color: 'var(--muted)' }}>Memuat driver...</p>
          ) : driversData.data.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Tidak ada driver</p>
          ) : (
            <div style={{ overflow: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--line)' }}>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Nama</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Telepon</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Status</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Online</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {driversData.data.map((d) => (
                    <tr key={d.id} style={{ borderBottom: '1px solid var(--line)' }}>
                      <td style={{ padding: '12px' }}>{d.name}</td>
                      <td style={{ padding: '12px' }}>{d.phone || '-'}</td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          background: STATUS_COLOR[d.status]?.bg || '#e0f2fe',
                          color: STATUS_COLOR[d.status]?.fg || '#0c4a6e',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600
                        }}>
                          {d.status}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          background: d.online ? '#dcfce7' : '#fee2e2',
                          color: d.online ? '#166534' : '#991b1b',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600
                        }}>
                          {d.online ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>
                        {d.status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleDriverToggle(d, 'APPROVED')}
                              style={{ padding: '6px 12px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: STATUS_COLOR.APPROVED.bg, color: STATUS_COLOR.APPROVED.fg, fontSize: '12px', fontWeight: 600, marginRight: '8px' }}
                            >
                              <Check size={14} /> Setujui
                            </button>
                            <button
                              onClick={() => handleDriverToggle(d, 'REJECTED', 'Ditolak admin')}
                              style={{ padding: '6px 12px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: STATUS_COLOR.REJECTED.bg, color: STATUS_COLOR.REJECTED.fg, fontSize: '12px', fontWeight: 600 }}
                            >
                              <X size={14} /> Tolak
                            </button>
                          </>
                        )}
                        {d.status === 'APPROVED' && (
                          <button
                            onClick={() => handleDriverToggle(d, 'SUSPENDED')}
                            style={{ padding: '6px 12px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: STATUS_COLOR.SUSPENDED.bg, color: STATUS_COLOR.SUSPENDED.fg, fontSize: '12px', fontWeight: 600 }}
                          >
                            <X size={14} /> Suspend
                          </button>
                        )}
                        {(d.status === 'SUSPENDED' || d.status === 'REJECTED') && (
                          <button
                            onClick={() => handleDriverToggle(d, 'APPROVED')}
                            style={{ padding: '6px 12px', border: 'none', borderRadius: '8px', cursor: 'pointer', background: STATUS_COLOR.APPROVED.bg, color: STATUS_COLOR.APPROVED.fg, fontSize: '12px', fontWeight: 600 }}
                          >
                            <Check size={14} /> Setujui
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'transactions' && (
        <div>
          {loadingTransactions ? (
            <p style={{ color: 'var(--muted)' }}>Memuat transaksi...</p>
          ) : transactionsData.data.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Tidak ada transaksi</p>
          ) : (
            <div style={{ overflow: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--line)' }}>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Kode Pesanan</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Restoran</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Total</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Status</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--muted)' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {transactionsData.data.map((o) => (
                    <tr key={o.id} style={{ borderBottom: '1px solid var(--line)' }}>
                      <td style={{ padding: '12px' }}>#{o.orderCode}</td>
                      <td style={{ padding: '12px' }}>{o.restaurant?.name || '-'}</td>
                      <td style={{ padding: '12px', fontWeight: 600, color: 'var(--text)' }}>{formatCurrency(o.total)}</td>
                      <td style={{ padding: '12px' }}>
                        <span style={{
                          background: o.payment?.status === 'PAID' ? '#dcfce7' : '#fef3c7',
                          color: o.payment?.status === 'PAID' ? '#166534' : '#92400e',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600
                        }}>
                          {o.payment?.status || 'Tidak ada pembayaran'}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>
                        {o.payment?.status === 'PAID' && (
                          <button
                            onClick={() => handleRefund(o.id, 'Refund manual')}
                            style={{
                              padding: '6px 12px',
                              border: 'none',
                              borderRadius: '8px',
                              cursor: 'pointer',
                              background: '#fee2e2',
                              color: '#991b1b',
                              fontSize: '12px',
                              fontWeight: 600
                            }}
                          >
                            Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'commissions' && (
        <div>
          {loadingCommissions ? (
            <p style={{ color: 'var(--muted)' }}>Memuat komisi...</p>
          ) : (
            <>
              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ margin: '0 0 16px', fontSize: '18px', fontWeight: 600, color: 'var(--text)' }}>Rekapitulasi Komisi</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px' }}>
                  <StatCard title="GMV Kotor" value={formatCurrency(commissionsData.totals?.grossSales || 0)} icon={DollarSign} />
                  <StatCard title="Komisi Platform" value={formatCurrency(commissionsData.totals?.commission || 0)} icon={Shield} />
                  <StatCard title="Pendapatan Restoran" value={formatCurrency(commissionsData.totals?.restaurantEarnings || 0)} icon={Store} />
                  <StatCard title="Pendapatan Driver" value={formatCurrency(commissionsData.totals?.driverEarnings || 0)} icon={Truck} />
                </div>
              </div>

              {commissionsData.data.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>Tidak ada data komisi</p>
              ) : (
                <div style={{ overflow: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--line)' }}>
                        <th style={{ padding: '10px', textAlign: 'left', color: 'var(--muted)' }}>Order Code</th>
                        <th style={{ padding: '10px', textAlign: 'left', color: 'var(--muted)' }}>Tanggal</th>
                        <th style={{ padding: '10px', textAlign: 'right', color: 'var(--muted)' }}>Subtotal</th>
                        <th style={{ padding: '10px', textAlign: 'right', color: 'var(--muted)' }}>Komisi</th>
                        <th style={{ padding: '10px', textAlign: 'right', color: 'var(--muted)' }}>Restoran</th>
                        <th style={{ padding: '10px', textAlign: 'right', color: 'var(--muted)' }}>Driver</th>
                      </tr>
                    </thead>
                    <tbody>
                      {commissionsData.data.map((o) => (
                        <tr key={o.id} style={{ borderBottom: '1px solid var(--line)' }}>
                          <td style={{ padding: '10px' }}>#{o.orderCode}</td>
                          <td style={{ padding: '10px' }}>{new Date(o.createdAt).toLocaleDateString('id-ID')}</td>
                          <td style={{ padding: '10px', textAlign: 'right' }}>{formatCurrency(o.subtotal)}</td>
                          <td style={{ padding: '10px', textAlign: 'right', color: '#f59e0b' }}>Rp {o.commissionPercent}% ({formatCurrency(o.commissionAmount)})</td>
                          <td style={{ padding: '10px', textAlign: 'right', color: '#10b981' }}>{formatCurrency(o.restaurantEarning)}</td>
                          <td style={{ padding: '10px', textAlign: 'right', color: '#3b82f6' }}>{formatCurrency(o.driverEarning)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

function StatCard({ title, value, icon: Icon }) {
  return (
    <div style={{
      background: 'white',
      padding: '20px',
      borderRadius: '16px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
      border: '1px solid #f3f4f6',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
        <div style={{
          width: '40px',
          height: '40px',
          borderRadius: '12px',
          background: 'var(--primary)',
          color: 'white',
          display: 'grid',
          placeItems: 'center'
        }}>
          <Icon size={20} />
        </div>
        <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-muted)' }}>{title}</h3>
      </div>
      <p style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--text)' }}>{value}</p>
    </div>
  )
}