import { useState, useMemo, useEffect, useCallback } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useNavigate, useLocation } from 'react-router-dom'
import { Store, BarChart3, ShoppingCart, LogOut, Utensils, Check, X, Loader2 } from 'lucide-react'
import { idr } from '../data'
import { getPartnerOrders, acceptPartnerOrder, rejectPartnerOrder, preparePartnerOrder, readyPartnerOrder, getPartnerMenus, createPartnerMenu, updatePartnerMenu, deletePartnerMenu, uploadMenuPhoto, getOwnerStatus } from '../api'

export default function OwnerPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [searchOrder, setSearchOrder] = useState('')
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [ownerStatus, setOwnerStatus] = useState(null)
  const [statusError, setStatusError] = useState('')

  const load = useCallback(async () => {
    try {
      const data = await getPartnerOrders({ scope: 'active', limit: 50 })
      setOrders(data.data || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  const checkStatus = useCallback(async () => {
    try {
      const { status } = await getOwnerStatus()
      setOwnerStatus(status)
      setStatusError('')
      if (status === 'APPROVED') await load()
      else setLoading(false)
    } catch (e) {
      setStatusError(e.message)
      setLoading(false)
    }
  }, [load])

  useEffect(() => { checkStatus() }, [checkStatus])

  // selama belum disetujui, cek status tiap 5 detik supaya begitu admin acc, dashboard langsung muncul tanpa login ulang
  useEffect(() => {
    if (ownerStatus === 'APPROVED') return
    const t = setInterval(checkStatus, 5000)
    return () => clearInterval(t)
  }, [ownerStatus, checkStatus])

  const run = async (id, fn) => {
    setBusyId(id)
    try {
      await fn(id)
      await load()
    } catch (e) {
      alert(e.message)
    } finally {
      setBusyId(null)
    }
  }

  const filteredOrders = useMemo(() => {
    const s = searchOrder.trim().toLowerCase()
    if (!s) return orders
    return orders.filter(o =>
      o.orderCode?.toLowerCase().includes(s) ||
      o.customerName?.toLowerCase().includes(s)
    )
  }, [orders, searchOrder])

  const handleLogout = () => { logout(); navigate('/login', { replace: true }) }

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
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{ width: '48px', height: '48px', borderRadius: '12px', background: activeTab === t.id ? 'var(--primary)' : 'transparent', border: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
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
          <h1 style={{ fontSize: '28px', fontWeight: 700, margin: '0 0 8px' }}>Halo, Chef {user?.name || 'Siti'}</h1>
          <p style={{ color: 'var(--muted)', margin: 0 }}>Warung Demo Nusantara</p>
        </header>

        {statusError && (
          <div style={{ background: '#fee2e2', color: '#991b1b', padding: '16px', borderRadius: '16px', marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <span>{statusError}</span>
            <button onClick={checkStatus} style={{ padding: '8px 16px', borderRadius: '999px', border: 'none', background: '#991b1b', color: 'white', cursor: 'pointer', fontWeight: 600 }}>Coba Lagi</button>
          </div>
        )}

        {ownerStatus && ownerStatus !== 'APPROVED' && (
          <div style={{ background: '#fef3c7', color: '#92400e', padding: '20px', borderRadius: '16px', marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: '4px' }}>
                {ownerStatus === 'PENDING' && 'Restoran kamu masih menunggu verifikasi admin'}
                {ownerStatus === 'REJECTED' && 'Pendaftaran restoran kamu ditolak admin'}
                {ownerStatus === 'SUSPENDED' && 'Restoran kamu sedang ditangguhkan'}
              </div>
              <div style={{ fontSize: '13px' }}>Status: {ownerStatus}</div>
            </div>
            <button onClick={checkStatus} style={{ padding: '8px 16px', borderRadius: '999px', border: 'none', background: '#92400e', color: 'white', cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap' }}>Cek Status</button>
          </div>
        )}

        {ownerStatus === 'APPROVED' && activeTab === 'dashboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
              {[
                { label: 'Pesanan aktif', value: orders.length },
                { label: 'Pesanan perlu ACC', value: orders.filter(o => o.status === 'AWAITING_RESTAURANT').length },
                { label: 'Sedang disiapkan', value: orders.filter(o => ['ACCEPTED', 'PREPARING'].includes(o.status)).length },
                { label: 'Siap diambil', value: orders.filter(o => o.status === 'READY_FOR_PICKUP').length },
              ].map((s, i) => (
                <div key={i} style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>{s.label}</div>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)' }}>{s.value}</div>
                </div>
              ))}
            </div>

            <div style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 600, margin: '0 0 16px' }}>Pesanan Masuk</h2>
              <OrderList orders={filteredOrders} loading={loading} busyId={busyId} run={run} onSearch={setSearchOrder} search={searchOrder} />
            </div>
          </div>
        )}

        {ownerStatus === 'APPROVED' && activeTab === 'orders' && (
          <div style={{ background: 'white', padding: '20px', borderRadius: '20px', boxShadow: 'var(--shadow)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, margin: '0 0 16px' }}>Semua Pesanan Aktif</h2>
            <OrderList orders={filteredOrders} loading={loading} busyId={busyId} run={run} onSearch={setSearchOrder} search={searchOrder} />
          </div>
        )}

        {ownerStatus === 'APPROVED' && activeTab === 'menu' && <MenuManager activeTab={activeTab} />}
      </main>
    </div>
  )
}

function OrderList({ orders, loading, busyId, run, onSearch, search }) {
  if (loading) return <p style={{ color: 'var(--muted)' }}><Loader2 className="spin" size={16} /> Memuat...</p>

  return (
    <>
      <div style={{ position: 'relative', marginBottom: '16px' }}>
        <input
          value={search}
          onChange={e => onSearch(e.target.value)}
          placeholder="Cari order ID atau pelanggan..."
          style={{ width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--surface-cool)', fontSize: '14px' }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {orders.map(o => {
          const items = o.itemsString || `${o.itemCount} item`
          const canAct = o.status === 'AWAITING_RESTAURANT'
          const canPrepare = o.status === 'ACCEPTED'
          const canReady = o.status === 'PREPARING'
          return (
            <div key={o.id} style={{ padding: '16px', background: 'var(--surface-cool)', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 600 }}>#{o.orderCode} - {o.customerName}</div>
                <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                  {items} • {idr(o.total)} • <span style={{ fontWeight: 600 }}>{o.statusLabel}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                {canAct && (
                  <>
                    <button
                      disabled={busyId === o.id}
                      onClick={() => run(o.id, (id) => rejectPartnerOrder(id, 'Ditolak restoran'))}
                      style={{ padding: '8px 14px', background: 'white', border: '1px solid var(--border)', borderRadius: '999px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}
                    >
                      <X size={14} /> Tolak
                    </button>
                    <button
                      disabled={busyId === o.id}
                      onClick={() => run(o.id, acceptPartnerOrder)}
                      style={{ padding: '8px 16px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '999px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}
                    >
                      <Check size={14} /> Terima
                    </button>
                  </>
                )}
                {canPrepare && (
                  <button
                    disabled={busyId === o.id}
                    onClick={() => run(o.id, preparePartnerOrder)}
                    style={{ padding: '8px 16px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}
                  >
                    Mulai Siapkan
                  </button>
                )}
                {canReady && (
                  <button
                    disabled={busyId === o.id}
                    onClick={() => run(o.id, readyPartnerOrder)}
                    style={{ padding: '8px 16px', background: '#22c55e', color: 'white', border: 'none', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}
                  >
                    Siap Ambil Driver
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {orders.length === 0 && <p style={{ margin: '12px 0', color: 'var(--muted)' }}>Belum ada pesanan aktif.</p>}
      </div>
    </>
  )
}

function MenuManager() {
  const [menus, setMenus] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', description: '', price: '', isAvailable: true })

  const loadMenus = useCallback(async () => {
    try {
      const data = await getPartnerMenus()
      setMenus(data.data || [])
    } catch (e) {
      alert(e.message || 'Gagal memuat menu')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadMenus() }, [loadMenus])

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin hapus menu ini?')) return
    setBusyId(id)
    try {
      await deletePartnerMenu(id)
      setMenus(prev => prev.filter(m => m.id !== id))
    } catch (e) {
      alert(e.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleSave = async () => {
    const { photo, ...fields } = form
    const data = { ...fields, price: parseInt(form.price) }
    try {
      const res = editing
        ? await updatePartnerMenu(editing.id, data)
        : await createPartnerMenu(data)
      if (photo) await uploadMenuPhoto(res.menu.id, photo)
      setShowForm(false)
      setForm({ name: '', description: '', price: '', isAvailable: true, photo: null })
      setEditing(null)
      loadMenus()
    } catch (e) {
      alert(e.message)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 600, margin: 0 }}>Daftar Menu</h2>
        <button
          onClick={() => { setShowForm(true); setEditing(null); setForm({ name: '', description: '', price: '', isAvailable: true, photo: null }) }}
          style={{ padding: '8px 16px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '12px', cursor: 'pointer', fontWeight: 600 }}
        >
          + Tambah Menu
        </button>
      </div>

      {loading ? (
        <p style={{ color: 'var(--muted)' }}><Loader2 className="spin" size={16} /> Memuat menu...</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '16px' }}>
          {menus.map(m => (
            <div key={m.id} style={{ background: 'var(--surface-cool)', padding: '16px', borderRadius: '16px' }}>
              {m.photoUrl && (
                <img src={m.photoUrl} alt={m.name} style={{ width: '100%', height: '80px', objectFit: 'cover', borderRadius: '8px', marginBottom: '8px' }} />
              )}
              <div style={{ fontWeight: 600 }}>{m.name}</div>
              <div style={{ fontSize: '13px', color: 'var(--muted)' }}>{idr(m.price)}</div>
              <div style={{ fontSize: '12px', marginTop: '8px', color: 'var(--muted)' }}>
                {m.description?.slice(0, 50)}{m.description?.length > 50 && '...'}
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <button
                  onClick={() => { setEditing(m); setForm({ name: m.name, description: m.description || '', price: m.price, isAvailable: m.isAvailable, photo: null }); setShowForm(true) }}
                  style={{ flex: 1, padding: '8px', background: 'white', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer', fontSize: '13px' }}
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(m.id)}
                  disabled={busyId === m.id}
                  style={{ flex: 1, padding: '8px', background: 'white', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer', fontSize: '13px' }}
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
          {menus.length === 0 && <p style={{ color: 'var(--muted)' }}>Belum ada menu. Tambahkan menu baru!</p>}
        </div>
      )}

      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: 'white', padding: '24px', borderRadius: '20px', width: '100%', maxWidth: '400px' }}>
            <h3 style={{ margin: '0 0 16px', fontSize: '18px', fontWeight: 700 }}>{editing ? 'Edit Menu' : 'Tambah Menu'}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Nama menu"
                style={{ padding: '12px', borderRadius: '12px', border: '1px solid var(--border)' }}
              />
              <textarea
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Deskripsi (opsional)"
                rows={3}
                style={{ padding: '12px', borderRadius: '12px', border: '1px solid var(--border)' }}
              />
              <input
                value={form.price}
                onChange={e => setForm({ ...form, price: e.target.value })}
                placeholder="Harga"
                type="number"
                style={{ padding: '12px', borderRadius: '12px', border: '1px solid var(--border)' }}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={form.isAvailable}
                  onChange={e => setForm({ ...form, isAvailable: e.target.checked })}
                />
                Tersedia
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', border: '1px dashed var(--border)', borderRadius: '12px', cursor: 'pointer', fontSize: '13px', color: 'var(--muted)' }}>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => setForm({ ...form, photo: e.target.files[0] || null })}
                  style={{ display: 'none' }}
                />
                {form.photo ? form.photo.name : (editing?.photoUrl ? 'Ganti foto menu' : 'Tambah foto menu (opsional)')}
              </label>
            </div>
            <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
              <button
                onClick={() => { setShowForm(false); setForm({ name: '', description: '', price: '', isAvailable: true, photo: null }) }}
                style={{ flex: 1, padding: '12px', background: 'white', border: '1px solid var(--border)', borderRadius: '12px', cursor: 'pointer' }}
              >
                Batal
              </button>
              <button
                onClick={handleSave}
                disabled={busyId === editing?.id}
                style={{ flex: 1, padding: '12px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '12px', cursor: 'pointer', fontWeight: 600 }}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}