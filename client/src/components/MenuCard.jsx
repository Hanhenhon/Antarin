import { Heart, Plus, Star } from 'lucide-react'
import { idr } from '../data'
import { ImageLoader } from './ImageLoader'

export function MenuCard({ item, fav, onFav, onAdd }) {
  return (
    <article className="card">
      <div className="card-art">
        <ImageLoader src={item.photoUrl} alt={item.name} width="100%" height="100%" />
        <button
          className={'fav-btn' + (fav ? ' active' : '')}
          onClick={onFav}
          aria-pressed={fav}
          aria-label={`Favorit ${item.name}`}
        >
          <Heart size={14} />
        </button>
      </div>
      <div className="card-body">
        <h3>{item.name}</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginTop: '4px' }} aria-label={`Rating ${item.rate} dari 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={11} fill="var(--primary)" strokeWidth={0} />
          ))}
          <span style={{ fontSize: '11.5px', color: 'var(--muted)', marginLeft: '4px' }}>{item.rate}.0</span>
        </div>
        {item.description && <p>{item.description}</p>}
        <div className="card-footer">
          <span className="card-price">{idr(item.price)}</span>
          <button className="card-btn" onClick={onAdd} aria-label={`Tambah ${item.name}`}>
            <Plus size={18} />
          </button>
        </div>
      </div>
    </article>
  )
}