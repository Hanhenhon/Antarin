const { isOpenNow } = require("../../utils/openStatus");
const { distanceKm } = require("../../utils/distance");
const { getSettings } = require("../../utils/settings");

function httpError(status, message, extra) {
  const err = new Error(message);
  err.status = status;
  if (extra) err.extra = extra;
  return err;
}

// cek keranjang + alamat, lalu hitung semua biaya. Harga SELALU diambil dari database, bukan dari client.
// db = prisma biasa, atau tx kalau dipanggil dari dalam transaksi
async function prepareCheckout(db, userId, addressId) {
  const cart = await db.cart.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { id: "asc" },
        include: { menu: true, variant: true },
      },
      restaurant: {
        select: {
          id: true,
          name: true,
          photoUrl: true,
          status: true,
          latitude: true,
          longitude: true,
          owner: { select: { isActive: true } },
          operatingHours: true,
        },
      },
    },
  });
  if (!cart || cart.items.length === 0 || !cart.restaurant) throw httpError(400, "Keranjang masih kosong");

  const address = addressId
    ? await db.address.findFirst({ where: { id: addressId, userId } })
    : await db.address.findFirst({ where: { userId, isDefault: true } });
  if (!address) {
    throw addressId ? httpError(404, "Alamat tidak ditemukan") : httpError(400, "Tambah alamat pengiriman dulu");
  }

  const r = cart.restaurant;
  if (r.status !== "APPROVED" || !r.owner.isActive) {
    throw httpError(409, "Restoran ini sedang tidak tersedia", { code: "RESTAURANT_UNAVAILABLE" });
  }

  const unavailable = cart.items.filter((i) => !i.menu.isAvailable || (i.variant && !i.variant.isAvailable));
  if (unavailable.length > 0) {
    const names = unavailable.map((i) => i.menu.name).join(", ");
    throw httpError(409, `Menu sedang tidak tersedia: ${names}. Hapus dulu dari keranjang`, {
      code: "CART_ITEMS_UNAVAILABLE",
      unavailableItems: unavailable.map((i) => ({ id: i.id, name: i.menu.name })),
    });
  }

  if (!isOpenNow(r.operatingHours)) {
    throw httpError(409, "Restoran sedang tutup", { code: "RESTAURANT_CLOSED" });
  }
  if (r.latitude == null || r.longitude == null) {
    throw httpError(409, "Restoran belum mengatur lokasi, belum bisa menerima pesanan", { code: "RESTAURANT_NO_LOCATION" });
  }

  const settings = await getSettings();

  const items = cart.items.map((i) => ({
    menuId: i.menu.id,
    menuName: i.menu.name,
    variantName: i.variant?.name ?? null,
    unitPrice: i.menu.price + (i.variant?.extraPrice ?? 0),
    quantity: i.quantity,
    note: i.note,
  }));

  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const distance = distanceKm(r.latitude, r.longitude, address.latitude, address.longitude);
  const shippingFee = Math.round(distance * settings.shippingRatePerKm);
  const serviceFee = settings.serviceFee;
  const commissionAmount = Math.round((subtotal * settings.commissionPercent) / 100);

  return {
    cart,
    restaurant: r,
    address,
    items,
    amounts: { subtotal, distanceKm: distance, shippingFee, serviceFee, total: subtotal + shippingFee + serviceFee },
    // data internal yang disimpan di pesanan, gak ditampilin ke customer
    internal: {
      commissionPercent: settings.commissionPercent,
      commissionAmount,
      restaurantEarning: subtotal - commissionAmount,
      driverEarning: Math.round(distance * settings.driverRatePerKm),
    },
  };
}

module.exports = { prepareCheckout, httpError };