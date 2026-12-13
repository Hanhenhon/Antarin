import { Sidebar } from '../components'

export default function HistoryPage() {
  return (
    <div className="app">
      <Sidebar />
      <main className="main" style={{ padding: '28px 32px' }}>
        <header className="topbar">
          <h1>Riwayat Pesanan</h1>
        </header>
        <p style={{ color: 'var(--muted)', marginTop: '20px' }}>Belum ada riwayat pesanan.</p>
      </main>
    </div>
  )
}