# Antarin API Documentation

Base URL: `http://localhost:5000/api`

---

## 1. Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description | Body / Query |
|--------|----------|------|-------------|--------------|
| POST | `/auth/register` | No | Daftar akun customer baru | `{ name, email, password, phone? }` |
| POST | `/auth/login` | No | Login (semua role) | `{ email, password }` |
| GET | `/auth/me` | Bearer | Cek profil user yang sedang login | - |

---

## 2. Customer (`/api/customer`) - *Role: CUSTOMER*
| Method | Endpoint | Auth | Description | Body / Query |
|--------|----------|------|-------------|--------------|
| PATCH | `/customer/profile` | Bearer | Ubah profil (nama/phone) | `{ name?, phone? }` |
| PATCH | `/customer/profile/password` | Bearer | Ganti password | `{ oldPassword, newPassword }` |
| GET | `/customer/favorites` | Bearer | Daftar restoran favorit | `page`, `limit` |
| POST | `/customer/favorites/:restaurantId` | Bearer | Tambah restoran ke favorit | - |
| DELETE | `/customer/favorites/:restaurantId` | Bearer | Hapus dari restoran favorit | - |
| GET | `/customer/home` | Bearer | Data homepage (stats, recent orders, favorites, vouchers) | - |

---

## 3. Restaurants (Public - `/api/restaurants`)
| Method | Endpoint | Auth | Description | Query Params |
|--------|----------|------|-------------|--------------|
| GET | `/restaurants` | No | Jelajah restoran aktif | `search`, `city`, `categoryId`, `lat`, `lng`, `sort`, `page`, `limit` |
| GET | `/restaurants/:id` | No | Detail restoran & menu | `lat`, `lng` |

---

## 4. Addresses (`/api/addresses`) - *Role: CUSTOMER*
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/addresses` | Bearer | List alamat pengiriman |
| POST | `/addresses` | Bearer | Tambah alamat baru |
| PATCH | `/addresses/:id` | Bearer | Ubah alamat |
| DELETE | `/addresses/:id` | Bearer | Hapus alamat |
| PATCH | `/addresses/:id/default` | Bearer | Set alamat utama |

---

## 5. Cart (`/api/cart`) - *Role: CUSTOMER*
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/cart` | Bearer | Lihat keranjang belanja |
| POST | `/cart/items` | Bearer | Tambah item ke keranjang |
| PATCH | `/cart/items/:id` | Bearer | Ubah jumlah/catatan item |
| DELETE | `/cart/items/:id` | Bearer | Hapus item dari keranjang |
| DELETE | `/cart` | Bearer | Kosongkan keranjang |

---

## 6. Checkout & Orders (`/api/checkout`, `/api/orders`) - *Role: CUSTOMER*
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/checkout/preview` | Bearer | Rincian biaya sebelum checkout (`addressId`, `voucherCode`) |
| POST | `/checkout` | Bearer | Buat pesanan (QRIS, E_WALLET, COD) |
| GET | `/orders` | Bearer | Riwayat pesanan (`status`, `scope`) |
| GET | `/orders/:id` | Bearer | Detail pesanan |
| POST | `/orders/:id/pay` | Bearer | Simulasi bayar pesanan |
| POST | `/orders/:id/cancel` | Bearer | Batalkan pesanan |

---

## 7. Partner / Restaurant Owner (`/api/partner`) - *Role: RESTAURANT*
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/restaurants/register` | No | Daftar jadi mitra restoran (multipart/form-data KTP) |
| GET | `/partner/restaurant` | Bearer | Profil restoran saya |
| PATCH | `/partner/restaurant` | Bearer | Update profil restoran |
| GET | `/partner/orders` | Bearer | Kelola pesanan masuk |
| PATCH | `/partner/orders/:id/status` | Bearer | Ubah status (accept, reject, prepare, ready) |

---

## 8. Driver (`/api/driver`) - *Role: DRIVER*
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/driver/register` | No | Daftar jadi driver |
| GET | `/driver/profile` | Bearer | Profil driver |
| PATCH | `/driver/online` | Bearer | Toggle status online/offline |
| GET | `/driver/deliveries/active` | Bearer | Tugas pengantaran aktif |
| PATCH | `/driver/deliveries/:id/status` | Bearer | Update status pengantaran (pickup, deliver, complete) |

---

## 9. Admin (`/api/admin`) - *Role: ADMIN*
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/admin/dashboard/summary` | Bearer | Ringkasan statistik platform |
| GET | `/admin/dashboard/users` | Bearer | Manajemen user |
| GET | `/admin/restaurants` | Bearer | Approval / Suspend restoran |
| GET | `/admin/drivers` | Bearer | Approval / Suspend driver |
| GET | `/admin/vouchers` | Bearer | CRUD voucher & promo |

---

## Error Handling
Semua error mengembalikan format JSON standar:
```json
{
  "message": "Deskripsi error",
  "errors": [
    { "field": "email", "message": "Email tidak valid" }
  ]
}
```
**HTTP Status Codes:**
- `200`: OK
- `201`: Created
- `400`: Bad Request (Validasi gagal)
- `401`: Unauthorized (Belum login / token salah)
- `403`: Forbidden (Tidak punya akses role)
- `404`: Not Found
- `409`: Conflict (Data sudah ada / status tidak valid)
- `500`: Internal Server Error

---
*Generated for Antarin Project.*
