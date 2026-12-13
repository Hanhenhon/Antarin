import { idr } from '../data'

export function WalletCard({ balance, name }) {
  return (
    <div className="wallet" aria-label="Kartu debit">
      <div className="wallet-card">
        <div className="wallet-top"><span>Kartu Debit</span><b>VISA</b></div>
        <div className="wallet-bal">{idr(balance)}</div>
        <div className="wallet-bot"><span>{name}</span><span>•••• 5825</span></div>
      </div>
    </div>
  )
}