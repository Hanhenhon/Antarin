import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Heart, UtensilsIcon, Star, Home as HomeIcon, LogOut } from 'lucide-react'
import { idr, menu } from '../data'
import { useAuth } from '../hooks/useAuth'

// Tab categories
const TABS = [
  { id: 'all', label: 'Semua', icon: HomeIcon },
  { id: 'restaurants', label: 'Restoran', icon: Star },
  { id: 'dishes', label: 'Menu', icon: UtensilsIcon },
]

export default function FavoritesPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [favs, setFavs] = useState({})
  const [activeTab, setActiveTab] = useState('all')

  useEffect(() => {
    const saved = localStorage.getItem('antarin_favs')
    if (saved) setFavs(JSON.parse(saved))
  }, [])

  const allFavs = Object.keys(favs).filter(id => favs[id])

  const toggleFav = (id) => {
    const next = { ...favs, [id]: !favs[id] }
    setFavs(next)
    localStorage.setItem('antarin_favs', JSON.stringify(next))
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#F8FAFC' }}>
      <header style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: '#FFFFFF', borderBottom: '1px solid #F1E7E0',
        padding: '12px 32px', display: 'flex', alignItems: 'center', gap: '16px'
      }}>
        <a href="/" style={{
          display: 'flex', alignItems: 'center', gap: '10px',
          textDecoration: 'none', color: '#1E293B', fontWeight: 600
        }}>
          <Heart size={20} />
          <span>Antarin</span>
        </a>
        <div style={{
          display: 'flex', gap: '8px', overflowX: 'auto',
          padding: '8px 0', margin: '0 32px 0', whiteSpace: 'nowrap'
        }}>
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', gap: '4px',
                padding: '8px 16px',
                borderBottom: activeTab === tab.id ? '3px solid #EA580C' : '3px solid transparent',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontSize: '12px',
                color: activeTab === tab.id ? '#EA580C' : '#64748B'
              }}
            >
              <tab.icon size={20} color={activeTab === tab.id ? '#EA580C' : '#64748B'} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
        <button
          style={{
            marginLeft: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '999px',
            border: '1px solid var(--border)',
            background: '#FFFFFF',
            color: '#64748B',
            fontSize: '12px',
            cursor: 'pointer',
          }}
          onClick={() => { logout(); navigate('/login', { replace: true }) }}
        >
          <LogOut size={16} /> Keluar
        </button>
      </header>

      <main style={{
        flex: 1, padding: '24px 32px', maxWidth: '1200px', margin: '0 auto'
      }}>
        <h1 style={{ fontSize: '22px', margin: '0 0 8px' }}>Menu Favorit Saya</h1>
        <p style={{ color: '#64748B', fontSize: '14px' }}>
          Anda telah menyimpan {allFavs.length} menu favorit
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '20px', marginTop: '24px' }}>
          {allFavs.length === 0 ? (
            <div style={{
              gridColumn: '1/-1',
              textAlign: 'center',
              padding: '48px 0',
              color: '#64748B',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}>
              <Heart size={40} style={{ color: '#CBD5E1', display: 'block', margin: '0 0 12px' }} />
              <p style={{ margin: '0 0 8px' }}>Belum ada menu yang ditandai sebagai favorit.</p>
              <a href="/" style={{
                fontSize: '14px', color: '#EA580C', textDecoration: 'underline', marginTop: '16px', display: 'inline-block'
              }}>
                Mulai menambah favorit
              </a>
            </div>
          ) : (
            allFavs.map(id => {
              const item = menu.find(m => m.id === id)
              if (!item) return null
              return (
                <div key={item.id} style={{
                  background: '#fff', borderRadius: '16px', padding: '12px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.04)', position: 'relative'
                }}>
                  <img src={item.photoUrl} alt={item.name} style={{
                    width: '100%', aspectRatio: '1', borderRadius: '12px', objectFit: 'cover'
                  }} />
                  <div style={{ marginTop: '10px' }}>
                    <h3 style={{ fontSize: '15px', margin: '0 0 4px' }}>{item.name}</h3>
                    <p style={{ fontSize: '13px', color: '#64748B', margin: '0 0 8px' }}>
                      {item.description}
                    </p>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 600 }}>{idr(item.price)}</span>
                      <button onClick={() => toggleFav(item.id)} style={{
                        display: 'flex', alignItems: 'center', gap: '4px',
                        padding: '6px 12px', borderRadius: '999px',
                        background: '#FFEDD5', border: 'none', color: '#EA580C',
                        cursor: 'pointer', fontSize: '13px', fontWeight: 600
                      }}>
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </main>
    </div>
  )
}