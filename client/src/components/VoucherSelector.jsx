import { useState, useEffect, useMemo } from 'react'
import { getAvailableVouchers } from '../api'
import { idr } from '../data'
import { Loader2, Tag, X } from 'lucide-react'

export function VoucherSelector({ subtotal, shipping, selectedVoucher, onSelect }) {
  const [vouchers, setVouchers] = useState([])
  const [loading, setLoading] = useState(false)

  const preview = useMemo(() => {
    if (!selectedVoucher) return null
    let discount = selectedVoucher.type === 'PERCENT'
      ? Math.min((subtotal * selectedVoucher.value) / 100, selectedVoucher.maxDiscount ?? Infinity)
      : selectedVoucher.value
    if (discount > subtotal) discount = subtotal
    return { discount, total: subtotal + shipping - discount }
  }, [selectedVoucher, subtotal, shipping])

  // Simulated vouchers for testing (remove after DB is ready)
  const MOCK_VOUCHERS = [
    { id: 1, code: "DISKON10", type: "PERCENT", value: 10, minSubtotal: 20000, maxDiscount: 10000 },
    { id: 2, code: "POTONGAN3K", type: "FIXED", value: 3000, minSubtotal: 15000 },
    { id: 3, code: "GRATISONGKIR", type: "FIXED", value: 8000, minSubtotal: 30000 },
  ]

  useEffect(() => {
    async function loadVouchers() {
      setLoading(true)
      try {
        const data = await getAvailableVouchers()
        const valid = (data.data || []).filter(v => {
          const subtotalOk = v.minSubtotal === null || subtotal >= v.minSubtotal
          return subtotalOk
        })
        setVouchers(valid)
      } catch (e) {
        const valid = MOCK_VOUCHERS.filter(v => {
          const subtotalOk = v.minSubtotal === null || subtotal >= v.minSubtotal
          return subtotalOk
        })
        setVouchers(valid)
      } finally {
        setLoading(false)
      }
    }
    loadVouchers()
  }, [subtotal])

  const clear = () => onSelect(null)

  return (
    <div style={{ marginBottom: '16px', padding: '12px', background: 'var(--surface-cool)', borderRadius: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
        <Tag size={16} color="var(--primary)" />
        <b style={{ fontSize: '14px' }}>Gunakan Voucher</b>
      </div>

      {selectedVoucher ? (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          padding: '10px 12px', 
          background: '#E8F5E9', 
          borderRadius: '8px', 
          marginBottom: '8px',
          position: 'relative'
        }}>
          <span style={{ fontWeight: 500 }}>{selectedVoucher.code}</span>
          <button onClick={clear} style={{ 
            background: 'none', 
            border: 'none', 
            cursor: 'pointer', 
            padding: 4, 
            borderRadius: '50%', 
            display: 'flex', 
            alignItems: 'center'
          }}>
            <X size={16} />
          </button>
        </div>
      ) : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', overflowX: 'auto' }}>
        {loading ? (
          <Loader2 size={18} className="spin" />
        ) : vouchers.length === 0 ? (
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Tidak ada voucher tersedia</span>
        ) : (
          vouchers.map(v => (
            <button
              key={v.id}
              onClick={() => onSelect(v)}
              style={{
                padding: '8px 12px',
                fontSize: '13px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'white',
                cursor: 'pointer',
                minWidth: '100px',
                whiteSpace: 'nowrap',
                transition: 'background 0.2s',
                opacity: selectedVoucher?.code === v.code ? 0.7 : 1
              }}
            >
              <span style={{ fontWeight: 500 }}>{v.code}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '4px' }}>
                -{v.type === 'PERCENT' ? `${v.value}%` : idr(v.value)}
              </span>
            </button>
          ))
        )}
      </div>

      {preview ? (
        <div style={{
          marginTop: '12px',
          padding: '10px 12px',
          background: 'white',
          borderRadius: '8px',
          border: `2px solid var(--primary)`,
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '13px',
          fontWeight: 500
        }}>
          <div>
            <span style={{ color: 'var(--primary)' }}>Diskon:</span>
            <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{idr(preview.discount)}</span>
          </div>
          <div>
            <span style={{ color: 'var(--primary)' }}>Total:</span>
            <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{idr(preview.total)}</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}