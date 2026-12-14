import { useState } from 'react';

export default function ProfilePage() {
  const [username, setUsername] = useState('');
  const [address, setAddress] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    alert('Profil tersimpan!');
  };

  return (
    <div style={{ padding: '40px', maxWidth: '600px', margin: '0 auto', background: 'var(--bg)', minHeight: '100vh' }}>
      <h2 style={{ fontSize: '24px', fontWeight: 700, marginBottom: '24px' }}>Edit Profil Saya</h2>
      <form onSubmit={handleSubmit} style={{ background: 'white', padding: '24px', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
        <div style={{ marginBottom: '16px' }}>
          <label htmlFor="username" style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
            Username
          </label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Masukkan username Anda"
            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}
          />
        </div>
        <div style={{ marginBottom: '24px' }}>
          <label htmlFor="address" style={{ display: 'block', marginBottom: '8px', fontWeight: 600 }}>
            Alamat Pengiriman
          </label>
          <textarea
            id="address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Masukkan alamat lengkap Anda"
            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border)', height: '100px' }}
          />
        </div>
        <button type="submit" style={{ width: '100%', padding: '14px', background: 'var(--primary)', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}>
          Simpan Profil
        </button>
      </form>
    </div>
  );
}