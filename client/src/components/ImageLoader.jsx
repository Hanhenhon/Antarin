import { useState } from 'react'

export function ImageLoader({ src, alt, width, height, radius = 'var(--r)', className }) {
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)

  return (
    <div
      style={{
        width,
        height,
        position: 'relative',
        background: 'var(--surface-2)',
        borderRadius: radius,
        overflow: 'hidden'
      }}
      className={className}
    >
      {!error ? (
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoading(false)}
          onError={() => {
            setError(true)
            setLoading(false)
          }}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            opacity: loading ? 0 : 1,
            transition: 'opacity .3s'
          }}
        />
      ) : (
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--muted)', fontSize: '10px', textAlign: 'center', padding: '10px'
        }}>
          Gambar Error
        </div>
      )}
      {loading && (
        <div className="shimmer" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)', animation: 'shimmer 1.5s infinite' }} />
      )}
    </div>
  )
}
