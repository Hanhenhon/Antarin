import { Minus, Plus } from 'lucide-react'
import { idr } from '../data'

export function OrderPanel({ lines, total, onChange, onCheckout }) {
  return (
    <section aria-label="Daftar pesanan">
      {lines.length === 0 && (
        <p className="empty" style={{ padding: '32px 0' }}>
          Keranjang masih kosong. Tekan tombol + pada menu untuk mulai.
        </p>
      )}

      {lines.length > 0 && (
        <div style={{ marginBottom: '16px' }}>
          <div className="line-summary" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Subtotal</span>
            <strong>{idr(total)}</strong>
          </div>
          <div className="line-summary" style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)', fontSize: '13px' }}>
            <span>Poin earned</span>
            <strong>+{lines.length}</strong>
          </div>
        </div>
      )}

      <ul style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {lines.map((l) => (
          <li key={l.id} className="line">
            <div className="line-art">
              <img src={l.photoUrl} alt="" width={56} height={56} loading="lazy" />
            </div>
            <div className="line-info">
              <b>{l.name}</b>
              <div className="qty-controls">
                <button className="qty-btn" onClick={() => onChange(l.id, -1)} aria-label={`Kurangi ${l.name}`}>
                  <Minus size={12} />
                </button>
                <span>{l.qty}</span>
                <button className="qty-btn" onClick={() => onChange(l.id, 1)} aria-label={`Tambah ${l.name}`}>
                  <Plus size={12} />
                </button>
              </div>
            </div>
            <strong style={{ fontSize: '14px' }}>{idr(l.price * l.qty)}</strong>
          </li>
        ))}
      </ul>

      {lines.length > 0 && (
        <>
          <div className="total-bar">
            <span>Total</span>
            <b>{idr(total)}</b>
          </div>
          <button className="checkout-btn" onClick={onCheckout}>Checkout</button>
        </>
      )}
    </section>
  )
}
