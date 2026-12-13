import { useState, useEffect } from 'react'
import { Sidebar, WalletCard } from '../components'
import { idr } from '../data'
import { Plus, ArrowUpRight, ArrowDownLeft } from 'lucide-react'

export default function WalletPage() {
  const [balance, setBalance] = useState(1560000)
  
  useEffect(() => {
    const saved = localStorage.getItem('antarin_balance')
    if (saved !== null) setBalance(parseInt(saved, 10))
  }, [])

  const history = [
    { id: 1, type: 'out', label: 'Nasi Goreng Spesial', date: '12 Des 2026', amount: 45000 },
    { id: 2, type: 'in', label: 'Top Up Saldo', date: '10 Des 2026', amount: 500000 },
    { id: 3, type: 'out', label: 'Mie Ayam Bakso', date: '08 Des 2026', amount: 38000 },
  ]

  return (
    <div className="app">
      <Sidebar />
      <main className="main" style={{ padding: '28px 32px' }}>
        <header className="topbar">
          <h1>Dompet Saya</h1>
          <button className="pill" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Plus size={16} /> Top Up
          </button>
        </header>

        <div style={{ marginTop: '32px', maxWidth: '400px' }}>
          <WalletCard balance={balance} name="Budi" />
        </div>

        <div style={{ marginTop: '40px' }}>
          <h2 style={{ fontSize: '18px', marginBottom: '20px' }}>Riwayat Transaksi</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {history.map(h => (
              <div key={h.id} style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between',
                padding: '16px',
                background: 'var(--surface)',
                borderRadius: '16px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{ 
                    width: '40px', 
                    height: '40px', 
                    borderRadius: '12px', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    background: h.type === 'in' ? '#dcfce7' : '#fee2e2',
                    color: h.type === 'in' ? '#166534' : '#991b1b'
                  }}>
                    {h.type === 'in' ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}
                  </div>
                  <div>
                    <div style={{ fontWeight: '600' }}>{h.label}</div>
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{h.date}</div>
                  </div>
                </div>
                <div style={{ 
                  fontWeight: '700',
                  color: h.type === 'in' ? '#22c55e' : 'inherit'
                }}>
                  {h.type === 'in' ? '+' : '-'}{idr(h.amount)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
