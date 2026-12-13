import { categories } from '../data'

export function Categories({ active, onPick }) {
  return (
    <div className="cats-mini" role="tablist" aria-label="Kategori menu">
      {categories.map((c) => (
        <button
          key={c.id}
          role="tab"
          aria-selected={active === c.id}
          className={'cat-mini' + (active === c.id ? ' active' : '')}
          onClick={() => onPick(c.id)}
        >
          {c.label}
        </button>
      ))}
    </div>
  )
}
