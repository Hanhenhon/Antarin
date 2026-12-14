import { useState, useMemo, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Search, ShoppingBag, Plus, ArrowRight, MapPin, Home, ReceiptText, UserRound, X, Loader2 } from 'lucide-react'
import { Pizza, CupSoda, Cookie, Beef, Soup, Coffee, Fish, Utensils } from 'lucide-react'
import { categories, idr } from '../data'
import { getMenus, doCheckout, getAddresses, getAvailableVouchers } from '../api'
import { OrderPanel } from '../components/OrderPanel'
import { VoucherSelector } from '../components/VoucherSelector'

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

export default function HomePage() {
  const [activeCat, setActiveCat] = useState('makanan')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState({})
  const [showCart, setShowCart] = useState(false)
  const [role, setRole] = useState('beranda')
  const [menus, setMenus] = useState([])
  const [loading, setLoading] = useState(true)
  const [checkingOut, setCheckingOut] = useState(false)
  const [selectedVoucher, setSelectedVoucher] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    async function load() {
      try {
        const data = await getMenus()
        setMenus(data.data || [])
      } catch (e) {
        console.error('Failed to load menus', e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filteredMenus = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (s) return menus.filter(m => m.name.toLowerCase().includes(s))
    // category mapping simple for demo
    return menus
  }, [menus, q])

  const cartLines = useMemo(() => {
    return Object.entries(cart).map(([id, qty]) => {
      const menu = menus.find(m => m.id === Number(id))
      return menu ? { ...menu, qty } : null
    }).filter(Boolean)
  }, [cart, menus])

  useEffect(() => {
    // Reset voucher jika subtotal berubah drastis atau keranjang kosong
    if (cartLines.length === 0) setSelectedVoucher(null)
  }, [cartLines])

  const subtotal = cartLines.reduce((a, l) => a + l.price * l.qty, 0)

  const count = cartLines.reduce((a, l) => a + l.qty, 0)
  const shipping = subtotal > 0 ? 8000 : 0
  const discount = selectedVoucher ? (selectedVoucher.type === 'PERCENT' ? Math.min((subtotal * selectedVoucher.value) / 100, selectedVoucher.maxDiscount ?? Infinity) : selectedVoucher.value) : 0

  const change = (id, d) => setCart(prev => {
    const n = (prev[id] || 0) + d
    if (n > 0) return { ...prev, [id]: n }
    const next = { ...prev }
    delete next[id]
    return next
  })

  const handleCheckout = async () => {
    if (cartLines.length === 0) return
    setCheckingOut(true)
    try {
      // 1. Ambil alamat default
      const addresses = await getAddresses()
      const addr = addresses.find(a => a.isDefault) || addresses[0]
      if (!addr) {
        alert('Silakan tambah alamat pengiriman dulu di profil')
        navigate('/profile')
        return
      }

      // 2. Tambah ke cart dulu (butuh DB)
      await fetch('/api/cart', { method: 'DELETE', headers: { 'Authorization': `Bearer ${localStorage.getItem('antarin_token')}` } })
      
      for (const line of cartLines) {
        await fetch('/api/cart/items', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('antarin_token')}` 
          },
          body: JSON.stringify({ menuId: line.id, quantity: line.qty })
        })
      }

      // 3. Checkout dengan voucher jika dipilih
      const body = { addressId: addr.id, paymentMethod: 'COD' }
      if (selectedVoucher) body.voucherCode = selectedVoucher.code

      const res = await doCheckout(body)
      alert('Pesanan berhasil dibuat! Driver akan segera menjemput.')
      setCart({})
      setShowCart(false)
      setSelectedVoucher(null)
      navigate('/history')
    } catch (e) {
      alert(e.message || 'Checkout gagal')
    } finally {
      setCheckingOut(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', paddingBottom: '100px' }}>
      <header style={{ padding: '16px 40px', display: 'flex', alignItems: 'center', gap: '24px', position: 'sticky', top: 0, background: 'var(--bg)', zIndex: 10, borderBottom: '1px solid var(--border)' }}>
        <div style={{ fontWeight: 800, fontSize: '24px', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '8px' }}><div style={{ width: 24, height: 24, background: 'var(--primary)', borderRadius: '50%' }} /> Antarin</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: 'var(--surface-cool)', borderRadius: '999px', fontSize: '13px', cursor: 'pointer' }}>
          <MapPin size={16} color="var(--primary)" />
          <span style={{ color: 'var(--text-muted)' }}>Dikirim ke</span>
          <span style={{ fontWeight: 600 }}>Alamat Saya</span>
        </div>
        <div className="search-container" style={{ flex: 1, maxWidth: '400px' }}>
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari menu..." />
        </div>
        <button onClick={() => setShowCart(true)} style={{ position: 'relative', border: 'none', background: 'none', cursor: 'pointer' }}>
          <ShoppingBag />
          {count > 0 && <span style={{ position: 'absolute', top: -5, right: -5, background: 'var(--primary)', color: 'white', borderRadius: '50%', width: 18, height: 18, fontSize: '11px', display: 'grid', placeItems: 'center' }}>{count}</span>}
        </button>
      </header>

      <main style={{ padding: '32px 40px', maxWidth: '1200px', margin: '0 auto' }}>
        <section className="hero-banner" style={{ background: 'linear-gradient(135deg, var(--primary) 0%, #FF8C42 100%)', borderRadius: '24px', padding: '40px', color: 'white', marginBottom: '40px' }}>
          <h1 style={{ fontSize: '36px', fontWeight: 800, margin: '0 0 16px' }}>Lapar? Antarin aja.</h1>
          <p style={{ fontSize: '18px', opacity: 0.9, marginBottom: '24px' }}>Makanan favoritmu, diantar secepat kilat.</p>
          <button className="btn-primary" style={{ background: 'white', color: 'var(--primary)', padding: '12px 24px', borderRadius: '12px', border: 'none', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>Pesan sekarang <ArrowRight size={16} /></button>
        </section>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px' }}><Loader2 className="spin" /> Memuat menu...</div>
        ) : (
          <>
            <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '24px' }}>Kategori</h2>
            <div className="cats-grid" style={{ display: 'flex', gap: '16px', marginBottom: '40px', overflowX: 'auto', paddingBottom: '8px' }}>
              {categories.map((c) => {
                const Icon = CAT_ICON[c.id] ?? Utensils
                return (
                  <div key={c.id} className={`cat-item ${activeCat === c.id ? 'active' : ''}`} onClick={() => setActiveCat(c.id)} style={{ padding: '16px 24px', background: activeCat === c.id ? 'var(--primary)' : 'white', borderRadius: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', flex: 'none' }}>
                    <Icon size={20} color={activeCat === c.id ? 'white' : 'var(--primary)'} />
                    <span style={{ fontWeight: 600, color: activeCat === c.id ? 'white' : 'black' }}>{c.label}</span>
                  </div>
                )
              })}
            </div>

            <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '24px' }}>{q ? `Hasil pencarian: ${q}` : 'Menu Spesial'}</h2>
            <div className="menu-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '20px' }}>
              {filteredMenus.map(item => (
                <article key={item.id} className="menu-card">
                  <img src={item.photoUrl || 'https://via.placeholder.com/400x300'} style={{ width: '100%', height: '120px', objectFit: 'cover' }} />
                  <div style={{ padding: '0 16px 16px' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 4px', lineHeight: 1.3 }}>{item.name}</h3>
                    <p style={{ fontSize: '12px', color: 'var(--muted)', margin: '0 0 12px', lineHeight: 1.3 }}>{item.description}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: '16px' }}>{idr(item.price)}</span>
                      <button onClick={() => change(item.id, 1)} style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--primary)', color: 'white', border: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center' }} aria-label={`Tambah ${item.name}`}><Plus size={20} /></button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </main>

      <nav style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', background: 'white', padding: '8px', borderRadius: '999px', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', display: 'flex', gap: '8px', zIndex: 50 }}>
        {[
          { label: 'Beranda', icon: Home, id: 'beranda', href: '/' },
          { label: 'Pesanan', icon: ReceiptText, id: 'pesanan', href: '/history' },
          { label: 'Profil', icon: UserRound, id: 'profil', href: '/profile' }
        ].map(n => (
          <button key={n.id} onClick={() => { setRole(n.id); navigate(n.href); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 20px', borderRadius: '999px', border: 'none', background: location.pathname === n.href ? 'var(--primary)' : 'transparent', color: location.pathname === n.href ? 'white' : 'var(--text-muted)', fontWeight: 600, cursor: 'pointer' }}>
            <n.icon size={20} /> {n.label}
          </button>
        ))}
      </nav>

      {/* Floating Action Button */}
      <button 
        onClick={() => setShowCart(!showCart)}
        style={{
          position: 'fixed',
          bottom: 30,
          right: 30,
          width: 60,
          height: 60,
          borderRadius: '50%',
          background: 'var(--primary)',
          color: 'white',
          border: 'none',
          boxShadow: '0 4px 12px rgba(234, 88, 12, 0.4)',
          display: 'grid',
          placeItems: 'center',
          cursor: 'pointer',
          zIndex: 60
        }}
      >
        <ShoppingBag size={24} />
        {count > 0 && <span style={{ position: 'absolute', top: 5, right: 5, background: 'white', color: 'var(--primary)', borderRadius: '50%', width: 20, height: 20, fontSize: '12px', fontWeight: 800, display: 'grid', placeItems: 'center' }}>{count}</span>}
      </button>

      {showCart && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}>
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)' }} onClick={() => setShowCart(false)} />
          <div style={{ position: 'absolute', right: 0, top: 0, height: '100%', width: '400px', background: 'white', boxShadow: '-12px 0 32px rgba(0,0,0,0.1)', padding: '32px', display: 'flex', flexDirection: 'column' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Pesanan Saya</h2>
                <button onClick={() => setShowCart(false)} style={{ borderRadius: '50%', width: 36, height: 36, border: '1px solid var(--border)', background: 'none', cursor: 'pointer' }}><X size={20} /></button>
             </div>
             
             <div style={{ flex: 1, overflowY: 'auto' }}>
                <VoucherSelector 
                  subtotal={subtotal} 
                  shipping={shipping}
                  selectedVoucher={selectedVoucher} 
                  onSelect={setSelectedVoucher} 
                />
                <OrderPanel
                  lines={cartLines}
                  subtotal={subtotal}
                  shipping={shipping}
                  discount={discount}
                  onChange={change}
                  onCheckout={handleCheckout}
                  loading={checkingOut}
                />
             </div>
          </div>
        </div>
      )}
    </div>
  )
}