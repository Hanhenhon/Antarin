const API_BASE = '/api'

function getToken() {
  return localStorage.getItem('antarin_token')
}

async function request(endpoint, options = {}) {
  const token = getToken()
  const defaults = {
    headers: { 
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` })
    },
  }
  const res = await fetch(API_BASE + endpoint, {
    ...defaults,
    ...options,
    headers: { ...defaults.headers, ...(options.headers || {}) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || 'Request gagal')
  return data
}

// Customer Orders
export async function getMyOrders() {
  return request('/orders', { method: 'GET' })
}

export async function getOrderDetail(orderId) {
  return request(`/orders/${orderId}`, { method: 'GET' })
}

// Checkout
export async function previewCheckout(addressId, voucherCode) {
  const params = new URLSearchParams()
  if (addressId) params.set('addressId', addressId)
  if (voucherCode) params.set('voucherCode', voucherCode)
  return request(`/checkout/preview?${params.toString()}`, { method: 'GET' })
}

export async function doCheckout(body) {
  return request('/checkout', { method: 'POST', body: JSON.stringify(body) })
}

// Cart
export async function getCart() {
  return request('/cart', { method: 'GET' })
}

export async function addToCart(menuId, quantity, variantId, note) {
  return request('/cart/items', { method: 'POST', body: JSON.stringify({ menuId, quantity, variantId, note }) })
}

export async function updateCartItem(itemId, quantity, note) {
  return request(`/cart/items/${itemId}`, { method: 'PATCH', body: JSON.stringify({ quantity, note }) })
}

export async function removeCartItem(itemId) {
  return request(`/cart/items/${itemId}`, { method: 'DELETE' })
}

export async function clearCart() {
  return request('/cart', { method: 'DELETE' })
}

// Vouchers (public)
export async function getAvailableVouchers() {
  return request('/vouchers/available', { method: 'GET' })
}

// Menus
export async function getMenus(query = {}) {
  const params = new URLSearchParams(query).toString()
  return request(`/menus?${params}`, { method: 'GET' })
}

// Owner (Restaurant Partner)
export async function getOwnerStatus() {
  return request('/restaurants/me/status', { method: 'GET' })
}

export async function getPartnerOrders(params = {}) {
  const search = new URLSearchParams(params).toString()
  return request(`/partner/orders?${search}`, { method: 'GET' })
}

export async function getPartnerOrderDetail(orderId) {
  return request(`/partner/orders/${orderId}`, { method: 'GET' })
}

export async function acceptPartnerOrder(orderId) {
  return request(`/partner/orders/${orderId}/accept`, { method: 'POST' })
}

export async function rejectPartnerOrder(orderId, reason) {
  return request(`/partner/orders/${orderId}/reject`, { method: 'POST', body: JSON.stringify({ reason }) })
}

export async function preparePartnerOrder(orderId) {
  return request(`/partner/orders/${orderId}/prepare`, { method: 'POST' })
}

export async function readyPartnerOrder(orderId) {
  return request(`/partner/orders/${orderId}/ready`, { method: 'POST' })
}

// Owner (Restaurant Partner) - Menu
export async function getPartnerMenus(params = {}) {
  const search = new URLSearchParams({ limit: 50, ...params }).toString()
  return request(`/partner/menus?${search}`, { method: 'GET' })
}

export async function createPartnerMenu(data) {
  return request('/partner/menus', { method: 'POST', body: JSON.stringify(data) })
}

export async function updatePartnerMenu(id, data) {
  return request(`/partner/menus/${id}`, { method: 'PATCH', body: JSON.stringify(data) })
}

export async function deletePartnerMenu(id) {
  return request(`/partner/menus/${id}`, { method: 'DELETE' })
}

export async function uploadMenuPhoto(menuId, file) {
  const formData = new FormData();
  formData.append('photo', file);
  const token = localStorage.getItem('antarin_token');
  const res = await fetch(`/api/partner/menus/${menuId}/photo`, {
    method: 'PUT',
    headers: { ...(token && { 'Authorization': `Bearer ${token}` }) },
    body: formData
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}

// Driver (mounted di /api/driver/orders)
export async function getDriverAvailableOrders() {
  return request('/driver/orders/available', { method: 'GET' })
}

export async function setDriverOnline(online) {
  return request('/driver/me/online', { method: 'PUT', body: JSON.stringify({ online }) })
}

export async function acceptDriverOrder(orderId) {
  return request(`/driver/orders/${orderId}/accept`, { method: 'POST' })
}

export async function rejectDriverOrder(orderId) {
  return request(`/driver/orders/${orderId}/reject`, { method: 'POST' })
}

export async function pickupDriverOrder(orderId) {
  return request(`/driver/orders/${orderId}/pickup`, { method: 'POST' })
}

export async function deliverDriverOrder(orderId, location) {
  return request(`/driver/orders/${orderId}/deliver`, { method: 'POST', body: JSON.stringify(location) })
}

export async function completeDriverOrder(orderId) {
  return request(`/driver/orders/${orderId}/complete`, { method: 'POST' })
}

// Admin
export async function adminSummary() {
  return request('/admin/dashboard/summary')
}

export async function adminUsers(page, limit) {
  return request('/admin/dashboard/users?page=' + (page || 1) + '&limit=' + (limit || 10))
}

export async function adminRestaurants(status) {
  const q = new URLSearchParams()
  if (status) q.set('status', status)
  return request('/admin/restaurants?' + q.toString())
}

export async function adminDrivers(status) {
  const q = new URLSearchParams()
  if (status) q.set('status', status)
  return request('/admin/drivers?' + q.toString())
}

export async function adminTransactions(page, limit) {
  return request('/admin/dashboard/transactions?page=' + (page || 1) + '&limit=' + (limit || 10))
}

export async function adminProcessRefund(orderId, reason) {
  return request('/admin/dashboard/transactions/' + orderId + '/refund', { method: 'PATCH', body: JSON.stringify({ reason }) })
}

export async function adminCommissions(page, limit) {
  return request('/admin/dashboard/commissions?page=' + (page || 1) + '&limit=' + (limit || 10))
}

// Admin Controls
export async function adminToggleUser(id, isActive) {
  return request(`/admin/dashboard/users/${id}/active`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive })
  })
}

export async function adminSetRestaurantStatus(id, status) {
  return request(`/admin/dashboard/restaurants/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  })
}

export async function adminSetDriverStatus(id, status) {
  return request(`/admin/dashboard/drivers/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  })
}

export async function adminSuspendDriver(id) {
  return request(`/admin/drivers/${id}/suspend`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  })
}

// Reject endpoints (restaurant & driver admin routes)
export async function adminRejectRestaurant(id, reason) {
  return request(`/admin/restaurants/${id}/reject`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason })
  })
}

export async function adminRejectDriver(id, reason) {
  return request(`/admin/drivers/${id}/reject`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason })
  })
}

// Addresses
export async function getAddresses() {
  const data = await request('/addresses', { method: 'GET' })
  return data.addresses || []
}

export async function createAddress(data) {
  return request('/addresses', { method: 'POST', body: JSON.stringify(data) })
}

export async function setDefaultAddress(id) {
  return request(`/addresses/${id}/default`, { method: 'PATCH' })
}

export async function deleteAddress(id) {
  return request(`/addresses/${id}`, { method: 'DELETE' })
}