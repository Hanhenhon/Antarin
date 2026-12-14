import { useState, useMemo, useEffect } from 'react'
import { Search, ShoppingBag, Plus, ArrowRight, Star, UserRound, MapPin, Home, ReceiptText, X } from 'lucide-react'
import { Pizza, CupSoda, Cookie, Beef, Soup, Coffee, Fish, Utensils } from 'lucide-react'
import { categories, menu, idr } from '../data'

const CAT_ICON = {
  makanan: Utensils,
  minuman: CupSoda,
  snack: Cookie,
  fastfood: Beef,
  nusantara: Soup,
  koffe: Coffee,
  sushi: Fish,
  seafood: Fish,
  pizza: Pizza,
}

// Only expose categories that actually have menu items, so a tile never renders an empty grid.
const populatedCategories = categories.filter((c) => menu.some((m) => m.cat === c.id))

export default function HomePage() {
  const [cat, setCat] = useState(populatedCategories[0]?.id ?? 'makanan')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState({})
  const [showCart, setShowCart] = useState(false)
  const [role, setRole] = useState('Pengguna')

  // Lock scroll + close on Esc while the cart drawer is open.
  useEffect(() => {
    if (!showCart) return
    const onKey = (e) => { if (e.key === 'Escape') setShowCart(false) }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [showCart])
  
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? menu.filter((m) => m.name.toLowerCase().includes(s)) : menu.filter((m) => m.cat === cat)
  }, [q, cat])

  const lines = menu.filter((m) => cart[m.id]).map((m) => ({ ...m, qty: cart[m.id] }))
  const total = lines.reduce((a, l) => a + l.price * l.qty, 0)
  const count = lines.reduce((a, l) => a + l.qty, 0)
  const shipping = total >= 100000 ? 0 : 8000

  const change = (id, d) => setCart((c) => {
    const n = (c[id] || 0) + d
    if (n > 0) return { ...c, [id]: n }
    const { [id]: _, ...rest } = c
    return rest
  })

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', paddingBottom: '100px' }}>
      <header style={{ padding: '16px 40px', display: 'flex', alignItems: 'center', gap: '24px', position: 'sticky', top: 0, background: 'var(--bg)', zIndex: 10, borderBottom: '1px solid var(--border)' }}>
        <div style={{ fontWeight: 800, fontSize: '24px', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '8px' }}><div style={{ width: 24, height: 24, background: 'var(--primary)', borderRadius: '50%' }} /> Antarin</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: 'var(--surface-cool)', borderRadius: '999px', fontSize: '13px', cursor: 'pointer' }}>
          <MapPin size={16} color="var(--primary)" />
          <span style={{ color: 'var(--text-muted)' }}>Dikirim ke</span>
          <span style={{ fontWeight: 600 }}>Jl. Jend. Sudirman, Jakarta</span>
        </div>
        <div className="search-container" style={{ flex: 1, maxWidth: '400px' }}>
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari menu atau restoran..." />
        </div>
        <div style={{ display: 'flex', gap: '8px', background: '#0F172A', padding: '4px', borderRadius: '999px' }}>
           {['Pengguna', 'Driver', 'Pemilik Warung'].map(m => (
             <button key={m} style={{ padding: '8px 16px', borderRadius: '999px', border: 'none', background: m === 'Pengguna' ? 'var(--surface)' : 'transparent', color: m === 'Pengguna' ? 'black' : 'white', fontSize: '13px', cursor: 'pointer' }}>{m}</button>
           ))}
        </div>
        <button onClick={() => setShowCart(true)} style={{ position: 'relative', border: 'none', background: 'none', cursor: 'pointer' }}>
          <ShoppingBag />
          {count > 0 && <span style={{ position: 'absolute', top: -5, right: -5, background: 'var(--primary)', color: 'white', borderRadius: '50%', width: 18, height: 18, fontSize: '11px', display: 'grid', placeItems: 'center' }}>{count}</span>}
        </button>
      </header>

      <main style={{ padding: '32px 40px', maxWidth: '1200px', margin: '0 auto' }}>
        <section className="hero-banner">
          <div className="hero-content">
            <h1>Lapar? Antarin aja.</h1>
            <p>Gratis ongkir untuk pembelian di atas Rp 100.000</p>
            <button className="btn-primary">Pesan sekarang <ArrowRight size={16} /></button>
          </div>
        </section>

        <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '24px' }}>Kategori Menu</h2>
        <div className="cats-grid" style={{ marginBottom: '40px' }}>
          {populatedCategories.map((c) => {
            const Icon = CAT_ICON[c.id] ?? Utensils
            return (
              <div key={c.id} className={`cat-item ${cat === c.id ? 'active' : ''}`} onClick={() => { setCat(c.id); setQ('') }}>
                <div className="cat-icon"><Icon size={24} color="var(--primary)" /></div>
                <span style={{ fontWeight: cat === c.id ? 700 : 500 }}>{c.label}</span>
              </div>
            )
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 700 }}>{q ? `Hasil: "${q}"` : 'Menu Populer'}</h2>
          <a href="#" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}>Lihat semua →</a>
        </div>
        <div className="menu-grid">
          {list.length === 0 && (
            <p style={{ color: 'var(--text-muted)', gridColumn: '1 / -1', padding: '24px 0' }}>
              Tidak ada menu untuk pencarian ini.
            </p>
          )}
          {list.map(item => (
            <article key={item.id} className="menu-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <img src={item.photoUrl} alt={item.name} className="menu-img" style={{ height: '160px', objectFit: 'cover' }} />
              <h3 style={{ fontSize: '15px', margin: 0 }}>{item.name}</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                 <Star size={14} fill="#FFC107" color="#FFC107" /> {item.rate}.0 · {300 + (item.price % 400)} terjual
              </div>
              <div className="menu-price" style={{ marginTop: 'auto' }}>{idr(item.price)}</div>
              <button className="btn-add" onClick={() => change(item.id, 1)} aria-label={`Tambah ${item.name}`}><Plus size={20} /></button>
            </article>
          ))}
        </div>
      </main>

      <nav style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', background: 'white', padding: '8px', borderRadius: '999px', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', display: 'flex', gap: '8px' }}>
        {[
          { label: 'Beranda', icon: Home, id: 'beranda' },
          { label: 'Pesanan Saya', icon: ReceiptText, id: 'pesanan' },
          { label: 'Profil Saya', icon: UserRound, id: 'profil' }
        ].map(n => (
          <button key={n.id} onClick={() => { setRole(n.id); if (n.id === 'pesanan') setShowCart(true); if (n.id === 'profil') navigate('/profile'); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 20px', borderRadius: '999px', border: 'none', background: role === n.id ? 'var(--primary)' : 'transparent', color: role === n.id ? 'white' : 'var(--text-muted)', fontWeight: 600, cursor: 'pointer' }}>
            <n.icon size={20} /> {n.label}
          </button>
        ))}
      </nav>

      {showCart && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}>
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)' }} onClick={() => setShowCart(false)} />
          <div style={{ position: 'absolute', right: 0, top: 0, height: '100%', width: '400px', background: 'white', boxShadow: '-12px 0 32px rgba(0,0,0,0.1)', padding: '32px', display: 'flex', flexDirection: 'column' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Pesanan Saya <span style={{ background: 'var(--primary-light)', padding: '2px 8px', borderRadius: '999px', fontSize: '12px', color: 'var(--primary)' }}>{count} item</span></h2>
                <button onClick={() => setShowCart(false)} style={{ borderRadius: '50%', width: 36, height: 36, border: '1px solid var(--border)', background: 'none' }}>X</button>
             </div>
             <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Antarin Kitchen · estimasi tiba 25-35 menit</p>
             <div style={{ flex: 1, overflowY: 'auto' }}>
               {lines.map(l => (
                 <div key={l.id} style={{ display: 'flex', gap: '16px', marginBottom: '20px', alignItems: 'center' }}>
                    <img src={l.photoUrl} style={{ width: 64, height: 64, borderRadius: '12px' }} />
                    <div style={{ flex: 1 }}>
                       <div style={{ fontWeight: 600 }}>{l.name}</div>
                       <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
                          <button onClick={() => change(l.id, -1)} style={{ width: 24, height: 24, borderRadius: '50%', border: '1px solid var(--border)' }}>-</button>
                          {l.qty}
                          <button onClick={() => change(l.id, 1)} style={{ width: 24, height: 24, borderRadius: '50%', border: '1px solid var(--border)' }}>+</button>
                       </div>
                    </div>
                    <div style={{ fontWeight: 700 }}>{idr(l.price * l.qty)}</div>
                 </div>
               ))}
             </div>
             <div style={{ borderTop: '1px solid var(--border)', paddingTop: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}><span>Subtotal</span><span>{idr(total)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}><span>Ongkos kirim</span><span>{shipping === 0 ? 'Gratis' : idr(shipping)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '18px', fontWeight: 700 }}><span>Total</span><span>{idr(total + shipping)}</span></div>
                <button className="btn-checkout" onClick={() => { alert('Pesanan berhasil, kurir segera meluncur'); setCart({}); setShowCart(false) }}>Checkout</button>
             </div>
          </div>
        </div>
      )}
    </div>
  )
}