import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function Banner() {
  const promos = [
    { title: "Diskon 50%", desc: "Khusus pengguna baru!", bg: '#F97316' },
    { title: "Gratis Ongkir", desc: "Tanpa minimum pembelian", bg: '#10B981' },
    { title: "Flash Sale", desc: "Berakhir dalam 2 jam", bg: '#EF4444' },
  ]
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % promos.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [promos.length])

  return (
    <section className="banner-slider" style={{ height: 200 }}>
      <div
        className="slides"
        style={{
          transform: `translateX(-${current * 100}%)`,
          display: 'flex',
          transition: 'transform .5s ease',
          gap: '8px',
          height: '100%',
        }}
      >
        {promos.map((p, i) => (
          <div
            key={i}
            className="slide"
            style={{
              flex: `0 0 calc(100% - 16px)`,
              background: p.bg,
              color: '#FFFFFF',
              padding: '24px',
              borderRadius: '16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '22px', color: '#FFFFFF' }}>{p.title}</h2>
            <p style={{ margin: '4px 0 0', opacity: 0.95, fontSize: '15px' }}>{p.desc}</p>
          </div>
        ))}
      </div>
      <button
        className="nav prev"
        onClick={() => setCurrent((prev) => (prev - 1 + promos.length) % promos.length)}
        aria-label="Sebelumnya"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        className="nav next"
        onClick={() => setCurrent((prev) => (prev + 1) % promos.length)}
        aria-label="Berikutnya"
      >
        <ChevronRight size={20} />
      </button>
    </section>
  )
}