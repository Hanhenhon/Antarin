import { Sidebar } from '../components'
import { Settings, User, Bell, Lock, Shield } from 'lucide-react'

export default function SettingsPage() {
  const items = [
    { icon: User, label: 'Profil Akun' },
    { icon: Bell, label: 'Notifikasi' },
    { icon: Lock, label: 'Keamanan' },
    { icon: Shield, label: 'Privasi' },
  ]

  return (
    <div className="app">
      <Sidebar />
      <main className="main" style={{ padding: '28px 32px' }}>
        <header className="topbar">
          <h1>Pengaturan</h1>
        </header>

        <div style={{ marginTop: '32px', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {items.map((item, i) => (
            <button key={i} style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '16px',
              padding: '20px',
              background: 'var(--surface)',
              border: 'none',
              borderRadius: '16px',
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
              fontSize: '16px',
              fontWeight: '500'
            }}>
              <item.icon size={20} style={{ color: 'var(--primary)' }} />
              {item.label}
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}
