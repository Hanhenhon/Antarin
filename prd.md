# Antarin — Product Requirements Document (PRD)

## 1. Overview
**Antarin** is a full-stack food-delivery platform connecting customers, restaurant partners (mitra), and delivery drivers. The system handles:
- Customer ordering (cart → checkout → payment → delivery)
- Restaurant menu management & order acceptance
- Driver pickup & delivery execution
- Admin platform oversight (users, restaurants, drivers, vouchers)
- Platform-wide settings (commission, fees, rates)

The stack: Node/Express (server), Prisma + PostgreSQL, React + React Router (client), Vite build.

---

## 2. Authentication (`/api/auth`)
| Method | Endpoint | Auth | Body / Query | Description |
|--------|----------|------|--------------|-------------|
| POST | `/auth/register` | No | `{ name, email, password, phone? }` | Register a new customer account |
| POST | `/auth/login` | No | `{ email, password }` | Login (all roles return JWT) |
| GET | `/auth/me` | Bearer | — | Retrieve current user profile |

- JWT stored in httpOnly cookie or localStorage; sent as `Authorization: Bearer <token>` header.
- Role enum: `CUSTOMER | RESTAURANT | DRIVER | ADMIN` (default: CUSTOMER).

---

## 3. Customer (`/api/customer`) — Role: CUSTOMER
| Method | Endpoint | Auth | Body / Query | Description |
|--------|----------|------|--------------|-------------|
| PATCH | `/customer/profile` | Bearer | `{ name?, phone? }` | Update customer profile |
| PATCH | `/customer/profile/password` | Bearer | `{ oldPassword, newPassword }` | Change password |
| GET | `/customer/favorites` | Bearer | `page`, `limit` | List favorite restaurants |
| POST | `/customer/favorites/:restaurantId` | Bearer | — | Add restaurant to favorites |
| DELETE | `/customer/favorites/:restaurantId` | Bearer | | Remove from favorites |
| GET | `/customer/home` | Bearer | — | Homepage data: stats, recent orders, favorites, available vouchers |

---

## 4. Restaurants (Public — `/api/restaurants`)
| Method | Endpoint | Auth | Query Params | Description |
|--------|----------|------|--------------|-------------|
| GET | `/restaurants` | No | `search`, `city`, `categoryId`, `lat`, `lng`, `sort`, `page`, `limit` | Browse active restaurants |
| GET | `/restaurants/:id` | No | `lat`, `lng` | Restaurant detail + full menu |

---

## 5. Addresses (`/api/addresses`) — Role: CUSTOMER
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/addresses` | Bearer | List delivery addresses |
| POST | `/addresses` | Bearer | Add new address |
| PATCH | `/addresses/:id` | Bearer | Update address |
| DELETE | `/addresses/:id` | Bearer | Delete address |
| PATCH | `/addresses/:id/default` | Bearer | Set as default address |

---

## 6. Cart (`/api/cart`) — Role: CUSTOMER
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/cart` | Bearer | View cart contents |
| POST | `/cart/items` | Bearer | Add item to cart |
| PATCH | `/cart/items/:id` | Bearer | Update quantity / note |
| DELETE | `/cart/items/:id` | Bearer | Remove item |
| DELETE | `/cart` | Bearer | Clear cart |

---

## 7. Checkout & Orders (`/api/checkout`, `/api/orders`) — Role: CUSTOMER
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/checkout/preview` | Bearer | Cost breakdown before checkout (`addressId`, `voucherCode`) |
| POST | `/checkout` | Bearer | Create order (QRIS, E_WALLET, COD) |
| GET | `/orders` | Bearer | Order history (`status`, `scope` filters) |
| GET | `/orders/:id` | Bearer | Order detail |
| POST | `/orders/:id/pay` | Bearer | Simulate payment |
| POST | `/orders/:id/cancel` | Bearer | Cancel order |

- OrderStatus enum: `PENDING_PAYMENT → AWAITING_RESTAURANT → ACCEPTED → REJECTED → PREPARING → READY_FOR_PICKUP → DRIVER_TO_RESTAURANT → PICKED_UP → ON_THE_WAY → COMPLETED / CANCELLED`
- Each status change logged in `OrderStatusLog`.

---

## 8. Partner / Restaurant Owner (`/api/partner`) — Role: RESTAURANT
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/restaurants/register` | No | Register as restaurant partner (multipart/form-data KTP upload) |
| GET | `/partner/restaurant` | Bearer | Restaurant profile |
| PATCH | `/partner/restaurant` | Bearer | Update restaurant profile |
| GET | `/partner/orders` | Bearer | Incoming orders management |
| PATCH | `/partner/orders/:id/status` | Bearer | Update status: `accept`, `reject`, `prepare`, `ready` |

---

## 9. Driver (`/api/driver`) — Role: DRIVER
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/driver/register` | No | Register as driver (KTP + selfie/vehicle docs) |
| GET | `/driver/profile` | Bearer | Driver profile |
| PATCH | `/driver/online` | Bearer | Toggle online / offline status |
| GET | `/driver/deliveries/active` | Bearer | Active delivery tasks |
| PATCH | `/driver/deliveries/:id/status` | Bearer | Update delivery status: `pickup → deliver → complete` |

- Driver earnings & charts at `/driver/earnings` (summary, chart, transactions).

---

## 10. Admin (`/api/admin`) — Role: ADMIN
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/admin/dashboard/summary` | Bearer | Platform-wide statistics |
| GET | `/admin/dashboard/users` | Bearer | User management (list, filter by role, status) |
| GET | `/admin/restaurants` | Bearer | Restaurant approval / suspend actions |
| GET | `/admin/drivers` | Bearer | Driver approval / suspend actions |
| GET | `/admin/vouchers` | Bearer | CRUD vouchers & promos |

---

## 11. Platform Settings (single-row model)
| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `commissionPercent` | Float | `10` | % from food subtotal |
| `serviceFee` | Int | `2000` | Rupiah per order |
| `shippingRatePerKm` | Int | `3000` | Rupiah per km |
| `driverRatePerKm` | Int | `2000` | Rupiah per km (to driver) |

---

## 12. Files & Uploads
- **Restaurant KTP / Driver KTP / Selfie**: uploaded via multipart/form-data; stored under `uploads/images/ktp/` (restructured) or `uploads/drivers/`. Foto restoran & menu di-server via `/uploads/images` endpoint (public, X-Content-Type-Options: nosniff).
- **Menu photos**: uploaded by partner, served publicly.
- **Delivery proof**: driver uploads photo of completed delivery (gps lat/lng optional); stored in `delivery_proofs` collection.

---

## 13. ER / Model Highlights (Prisma schema)
- `User` — has `restaurant?`, `driver?`, `addresses`, `cart`, `orders`, `voucherUsages`, `favorites`
- `Restaurant` — owned by `User`; has `operatingHours`, `menuCategories`, `menus`, `foodCategories`, `documents`
- `Order` — many `items` (`OrderItem`), `payment`, `logs`, `assignments` (DriverOrderAssignment), `deliveryProof`, `voucherUsages`
- `Driver` — linked to `User`; has `documents`, `assignments`, `deliveryProofs`
- `Voucher` — `PERCENT` or `FIXED` type; `minSubtotal`, `maxDiscount`, `usageLimit` (ONCE_PER_USER / UNLIMITED_PER_USER)
- `PlatformSetting` — single row (id=1), admin-editable

---

## 14. Missing / TODOs (from current codebase)
- `deliveryRoutes` loaded in `app.js` but **not mounted** — need `app.use("/api/delivery", deliveryRoutes)` (or appropriate prefix).
- `driverEarningsRoutes` and `dashboardRoutes` (non-admin) loaded but not mounted.
- `partnerOrderRoutes` loaded but not mounted under `/api/partner`.
- No rate-limiter beyond the global 5000/15min; per-route limits could be added.
- Uploaded file validation (size, mime type) not enforced in middleware (uploadImage, uploadDriverDocuments etc. rely on multer config).
- No pagination metadata returned on list endpoints (missing `total`, `pages`).
- No i18n / localization.
- Client pages use `localStorage.getItem('antarin_mode')` for driver/owner switch; mode persistence not tied to API.

---

## 15. Suggested Next Steps for PRD Completion
1. Finalize API surface: mount remaining routes, add missing prefixes.
2. Add request-validated schemas (Joi/Zod) for all POST/PATCH bodies.
3. Implement file upload validation & path organization.
4. Add response pagination metadata (`page`, `limit`, `total`).
5. Write integration tests for critical flows (register → login → order → payment).
6. Document environment variables (.env.example).
7. Add OpenAPI/Swagger generation for automated client SDKs.

---
*Generated 14 Dec 2026 — Antarin Project*