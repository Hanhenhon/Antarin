import { NavLink, useNavigate } from 'react-router-dom'
import { Home, MessageCircle, Wallet, Heart, FileText, Settings, LogOut, Sun, Moon, Truck, User } from 'lucide-react'
import { Logo } from './Logo'
import { useTheme } from '../hooks/useTheme'
import { useAuth } from '../hooks/useAuth'

const ICONS = { home: Home, message: MessageCircle, wallet: Wallet, heart: Heart, history: FileText, settings: Settings, driver: Truck, user: User }

export function Sidebar() {
  const nav = [
    { icon: 'home', label: 'Beranda', href: '/' },
    { icon: 'user', label: 'Profil', href: '/profile' },
    { icon: 'message', label: 'Pesan', href: '/messages' },
    { icon: 'wallet', label: 'Dompet', href: '/wallet' },
    { icon: 'heart', label: 'Favorit', href: '/favorites' },
    { icon: 'history', label: 'Riwayat', href: '/history' },
    { icon: 'driver', label: 'Driver', href: '/driver' },
    { icon: 'settings', label: 'Pengaturan', href: '/settings' }
  ]
  const [dark, toggleTheme] = useTheme()
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <nav className="sidebar" aria-label="Navigasi utama">
      <a className="brand" href="/" aria-label="Antarin"><Logo /><span>Antarin</span></a>
      <ul>
        {nav.map((item) => {
          const Icon = ICONS[item.icon]
          return (
            <li key={item.label}>
              <NavLink to={item.href} aria-label={item.label} className={({ isActive }) => 'nav-btn' + (isActive ? ' active' : '')}>
                <Icon size={20} />
              </NavLink>
            </li>
          )
        })}
      </ul>
      <button
        className="nav-btn"
        onClick={toggleTheme}
        aria-label={dark ? 'Mode terang' : 'Mode gelap'}
        aria-pressed={dark}
      >
        {dark ? <Sun size={20} /> : <Moon size={20} />}
      </button>
      <button className="nav-btn logout" onClick={handleLogout} aria-label="Keluar"><LogOut size={20} /></button>
    </nav>
  )
}