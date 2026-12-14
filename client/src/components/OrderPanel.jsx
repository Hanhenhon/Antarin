import { Minus, Plus, ShoppingBag, Loader2 } from 'lucide-react'
import { idr } from '../data'

export function OrderPanel({ lines, subtotal = 0, shipping = 0, discount = 0, onChange, onCheckout, loading = false }) {
  if (lines.length === 0) {
    return (
      <div className="empty">
        <ShoppingBag size={40} strokeWidth={1.5} aria-hidden="true" />
        <p style={{ margin: 0 }}>
          Keranjang masih kosong.
          <br />
          Tekan tombol + pada menu untuk mulai.
        </p>
      </div>
    )
  }

  return (
    <section aria-label="Rincian pesanan">
      <ul className="line-group">
        {lines.map((l) => (
          <li key={l.id} className="line">
            <div className="line-art">
              <img src={l.photoUrl} alt={l.name} width={56} height={56} loading="lazy" />
            </div>
            <div className="line-info">
              <b>{l.name}</b>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{idr(l.price)}</span>
              <div className="qty-controls">
                <button className="qty-btn" onClick={() => onChange(l.id, -1)} aria-label={`Kurangi ${l.name}`}>
                  <Minus size={14} />
                </button>
                <span>{l.qty}</span>
                <button className="qty-btn" onClick={() => onChange(l.id, 1)} aria-label={`Tambah ${l.name}`}>
                  <Plus size={14} />
                </button>
              </div>
            </div>
            <strong className="line-price">{idr(l.price * l.qty)}</strong>
          </li>
        ))}
      </ul>

      <div className="panel-summary">
        <div className="line-summary">
          <span>Subtotal</span>
          <span>{idr(subtotal)}</span>
        </div>
        <div className="line-summary">
          <span>Ongkos kirim</span>
          <span>{idr(shipping)}</span>
        </div>
        {discount > 0 && (
          <div className="line-summary" style={{ color: 'var(--primary)' }}>
            <span>Diskon</span>
            <span>-{idr(discount)}</span>
          </div>
        )}
        <div className="total-bar">
          <span>Total</span>
          <b>{idr(subtotal + shipping - discount)}</b>
        </div>
        <button className="checkout-btn" onClick={onCheckout} disabled={loading}>
          {loading ? (
            <>
              <Loader2 size={18} className="spin" aria-hidden="true" /> Memproses...
            </>
          ) : (
            'Pesan Sekarang'
          )}
        </button>
      </div>
    </section>
  )
}
