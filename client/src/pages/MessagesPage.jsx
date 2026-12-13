import { Sidebar } from '../components'
import { MessageCircle } from 'lucide-react'

export default function MessagesPage() {
  return (
    <div className="app">
      <Sidebar />
      <main className="main" style={{ padding: '28px 32px' }}>
        <header className="topbar">
          <h1>Pesan</h1>
        </header>
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center', 
          justifyContent: 'center', 
          height: '60vh',
          color: 'var(--muted)'
        }}>
          <MessageCircle size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
          <p>Belum ada percakapan aktif.</p>
        </div>
      </main>
    </div>
  )
}
