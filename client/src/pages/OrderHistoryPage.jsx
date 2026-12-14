import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { idr } from '../data'
import { getMyOrders } from '../api'

const STATUS_COLOR = {
  COMPLETED: { bg: '#dcfce7', fg: '#166534' },
  CANCELLED: { bg: '#fef3c7', fg: '#92400e' },
  REJECTED: { bg: '#fee2e2', fg: '#991b1b' },
}

export default function OrderHistoryPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const data = await getMyOrders()
        setOrders(data.data || [])
      } catch (e) {
        setError(e.message || 'Gagal memuat pesanan')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (!user) {
    navigate('/login', { replace: true })
    return null
  }

  return (
    <div style={{ padding: '40px', maxWidth: '600px', margin: '0 auto', background: 'var(--bg)', minHeight: '100vh' }}>
      <button
        onClick={() => navigate(-1)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '16px',
          padding: '8px 16px',
          background: 'white',
          border: '1px solid var(--border)',
          borderRadius: '999px',
          cursor: 'pointer',
          fontWeight: 600,
          color: 'var(--text-muted)',
        }}
        aria-label="Kembali ke halaman sebelumnya"
      >
        <ArrowLeft size={16} /> Kembali
      </button>
      <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>Riwayat Pesanan</h2>

      {error && (
        <div style={{ background: '#fee2e2', color: '#991b1b', padding: '16px', borderRadius: '8px', marginBottom: '24px' }}>
          {error}
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '40px 0' }}>Memuat pesanan...</p>
      ) : orders.length === 0 ? (
        <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '40px 0' }}>Belum ada pesanan.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {orders.map((o) => {
            const c = STATUS_COLOR[o.status] || { bg: '#e0f2fe', fg: '#0c4a6e' }
            return (
              <div
                key={o.id}
                style={{
                  background: 'white',
                  padding: '20px',
                  borderRadius: '16px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  border: '1px solid #f3f4f6',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 600, color: 'var(--text)' }}>#{o.orderCode}</h3>
                    <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)' }}>{o.restaurant?.name || 'Restoran'}</p>
                    <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>{new Date(o.createdAt).toLocaleString('id-ID')}</p>
                  </div>
                  <span style={{ background: c.bg, color: c.fg, padding: '6px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: 600, marginTop: '8px', display: 'inline-block' }}>
                    {o.statusLabel}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', fontSize: '14px', color: 'var(--text-muted)' }}>
                  <span>{o.itemCount} item · {o.paymentMethod || '-'}</span>
                  <span style={{ fontWeight: 700, color: 'var(--text)' }}>{idr(o.total)}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}