import { useMemo, useState, useEffect } from 'react'
import { Search, ShoppingBag, Wallet, Plus, Minus, ArrowRight, Star } from 'lucide-react'
import { Pizza, CupSoda, Cookie, Beef, Soup, Coffee, Fish, Utensils } from 'lucide-react'
import { categories, menu, idr } from '../data'
import { useAuth } from '../hooks/useAuth'

const CAT_ICON = {
  makanan: Utensils,
  minuman: CupSoda,
  snack: Cookie,
  fastfood: Beef,
  nusantara: Soup,
  koffe: Coffee,
  sushi: Fish,
  seafood: Fish,
}

export default function HomePage() {
  const { user } = useAuth()
  const [cat, setCat] = useState('makanan')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState({})
  
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? menu.filter((m) => m.name.toLowerCase().includes(s)) : menu.filter((m) => m.cat === cat)
  }, [q, cat])

  const lines = menu.filter((m) => cart[m.id]).map((m) => ({ ...m, qty: cart[m.id] }))
  const total = lines.reduce((a, l) => a + l.price * l.qty, 0)
  const count = lines.reduce((a, l) => a + l.qty, 0)

  const change = (id, d) => setCart((c) => {
    const n = (c[id] || 0) + d
    if (n > 0) return { ...c, [id]: n }
    const { [id]: _, ...rest } = c
    return rest
  })

  return (
    <div className="app">
      <main className="main">
        <div className="top-nav">
          <div className="search-container">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari menu atau restoran..." />
          </div>
          <div className="balance-card">
            <Wallet size={16} /> {idr(1560000)}
          </div>
        </div>

        <section className="hero-banner">
          <div className="hero-content">
            <h1>Lapar? Antarin aja.</h1>
            <p>Gratis ongkir untuk pembelian di atas Rp 100.000</p>
            <button className="btn-primary">Pesan sekarang <ArrowRight size={16} /></button>
          </div>
        </section>

        <div className="cats-grid">
          {categories.map(c => {
            const Icon = CAT_ICON[c.id]
            return (
              <div key={c.id} className={`cat-item ${cat === c.id ? 'active' : ''}`} onClick={() => setCat(c.id)}>
                <div className="cat-icon">
                  <Icon size={32} color="#F97316" />
                </div>
                <span>{c.label}</span>
              </div>
            )
          })}
        </div>

        <div className="menu-grid">
          {list.map(item => (
            <article key={item.id} className="menu-card">
              <img src={item.photoUrl} alt={item.name} className="menu-img" />
              <h3>{item.name}</h3>
              <div className="menu-rating"><Star size={14} fill="#FFC107" color="#FFC107" /> {item.rate}.0</div>
              <div className="menu-price">{idr(item.price)}</div>
              <button className="btn-add" onClick={() => change(item.id, 1)}><Plus size={20} /></button>
            </article>
          ))}
        </div>
      </main>

      <aside className="cart-aside">
        <div className="cart-head">
          <h2>Pesanan Saya</h2>
          <span className="cart-count">Antarin Kitchen</span>
        </div>
        <div className="cart-items">
          {lines.length === 0 ? (
            <div className="cart-empty">
            <ShoppingBag size={32} color="#CBD5E1" />
            <p style={{ margin: 0, color: '#647480', marginTop: '8px' }}>Keranjang kosong. Pilih menu dulu!</p>
          </div>
          ) : (
            lines.map(l => (
              <div key={l.id} className="cart-item">
                <img src={l.photoUrl} alt={l.name} />
                <div className="cart-item-info">
                  <b>{l.name}</b>
                  <div className="cart-qty">
                    <button className="qty-btn" onClick={() => change(l.id, -1)}>-</button>
                    <span>{l.qty}</span>
                    <button className="qty-btn" onClick={() => change(l.id, 1)}>+</button>
                  </div>
                </div>
                <strong>{idr(l.price * l.qty)}</strong>
              </div>
            ))
          )}
        </div>
        {lines.length > 0 && (
          <div className="cart-summary">
            <div className="summary-row"><span>Subtotal</span><span>{idr(total)}</span></div>
            <div className="summary-row summary-total"><span>Total</span><span>{idr(total)}</span></div>
            <button className="btn-checkout">Checkout</button>
          </div>
        )}
      </aside>
    </div>
  )
}