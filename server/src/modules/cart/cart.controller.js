const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { isOpenNow } = require("../../utils/openStatus");
const { visibleRestaurant } = require("../../utils/query");
const { addItemSchema, updateItemSchema, MAX_QUANTITY } = require("./cart.schema");

const MAX_LINES = 30;

function httpError(status, message, extra) {
  const err = new Error(message);
  err.status = status;
  if (extra) err.extra = extra;
  return err;
}

const emptyCart = { restaurant: null, items: [], totalItems: 0, subtotal: 0, hasUnavailableItems: false };

// ambil isi keranjang + data yang dibutuhin buat ngitung harga
async function loadCart(userId) {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          photoUrl: true,
          city: true,
          status: true,
          owner: { select: { isActive: true } },
          operatingHours: true,
        },
      },
      items: {
        orderBy: { id: "asc" },
        include: {
          menu: { select: { id: true, name: true, price: true, photoUrl: true, isAvailable: true } },
          variant: { select: { id: true, name: true, extraPrice: true, isAvailable: true } },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0 || !cart.restaurant) return emptyCart;

  const r = cart.restaurant;
  const restaurantVisible = r.status === "APPROVED" && r.owner.isActive;

  const items = cart.items.map((i) => {
    const unitPrice = i.menu.price + (i.variant?.extraPrice ?? 0);
    return {
      id: i.id,
      menuId: i.menu.id,
      name: i.menu.name,
      photoUrl: i.menu.photoUrl,
      variant: i.variant && { id: i.variant.id, name: i.variant.name, extraPrice: i.variant.extraPrice },
      quantity: i.quantity,
      note: i.note,
      unitPrice,
      lineTotal: unitPrice * i.quantity,
      // false kalau menu/variasi habis atau restoran udah gak tampil di publik
      isAvailable: restaurantVisible && i.menu.isAvailable && (!i.variant || i.variant.isAvailable),
    };
  });

  return {
    restaurant: { id: r.id, name: r.name, photoUrl: r.photoUrl, city: r.city, isOpen: isOpenNow(r.operatingHours) },
    items,
    totalItems: items.reduce((sum, i) => sum + i.quantity, 0),
    // yang dihitung cuma item yang masih tersedia
    subtotal: items.filter((i) => i.isAvailable).reduce((sum, i) => sum + i.lineTotal, 0),
    hasUnavailableItems: items.some((i) => !i.isAvailable),
  };
}

async function findOwnItem(id, userId) {
  const item = await prisma.cartItem.findFirst({ where: { id, cart: { userId } } });
  if (!item) throw httpError(404, "Item keranjang tidak ditemukan");
  return item;
}

async function show(req, res) {
  res.json({ cart: await loadCart(req.user.id) });
}

async function addItem(req, res) {
  const data = addItemSchema.parse(req.body);
  const userId = req.user.id;

  // menu harus tersedia & restorannya tampil di publik
  const menu = await prisma.menu.findFirst({
    where: { id: data.menuId, isAvailable: true, restaurant: visibleRestaurant },
    select: { id: true, restaurantId: true },
  });
  if (!menu) throw httpError(404, "Menu tidak ditemukan atau sedang tidak tersedia");

  const variantId = data.variantId ?? null;
  if (variantId !== null) {
    const variant = await prisma.menuVariant.findFirst({
      where: { id: variantId, menuId: menu.id, isAvailable: true },
      select: { id: true },
    });
    if (!variant) throw httpError(400, "Variasi tidak ditemukan atau sedang tidak tersedia");
  }

  await prisma.$transaction(async (tx) => {
    let cart = await tx.cart.upsert({ where: { userId }, update: {}, create: { userId } });

    // keranjang cuma boleh isi 1 restoran: minta konfirmasi dulu sebelum diganti
    if (cart.restaurantId !== null && cart.restaurantId !== menu.restaurantId) {
      const filled = await tx.cartItem.count({ where: { cartId: cart.id } });
      if (filled > 0) {
        if (!data.replaceCart) {
          const current = await tx.restaurant.findUnique({
            where: { id: cart.restaurantId },
            select: { id: true, name: true },
          });
          throw httpError(409, "Keranjang masih berisi menu dari restoran lain. Kosongkan dulu atau kirim replaceCart: true", {
            code: "CART_OTHER_RESTAURANT",
            currentRestaurant: current,
          });
        }
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      }
    }

    cart = await tx.cart.update({ where: { id: cart.id }, data: { restaurantId: menu.restaurantId } });

    // menu + variasi yang sama digabung jadi 1 baris
    const existing = await tx.cartItem.findFirst({ where: { cartId: cart.id, menuId: menu.id, variantId } });
    if (existing) {
      const total = existing.quantity + data.quantity;
      if (total > MAX_QUANTITY) throw httpError(400, `Jumlah maksimal ${MAX_QUANTITY} per item`);
      await tx.cartItem.update({
        where: { id: existing.id },
        data: { quantity: total, ...(data.note !== undefined && { note: data.note }) },
      });
      return;
    }

    const lines = await tx.cartItem.count({ where: { cartId: cart.id } });
    if (lines >= MAX_LINES) throw httpError(400, `Keranjang maksimal ${MAX_LINES} jenis item`);

    await tx.cartItem.create({
      data: { cartId: cart.id, menuId: menu.id, variantId, quantity: data.quantity, note: data.note ?? null },
    });
  });

  res.status(201).json({ cart: await loadCart(userId) });
}

async function updateItem(req, res) {
  const id = toId(req.params.id);
  const data = updateItemSchema.parse(req.body);
  await findOwnItem(id, req.user.id);

  await prisma.cartItem.update({ where: { id }, data });
  res.json({ cart: await loadCart(req.user.id) });
}

async function removeItem(req, res) {
  const id = toId(req.params.id);
  const userId = req.user.id;
  const item = await findOwnItem(id, userId);

  await prisma.$transaction(async (tx) => {
    await tx.cartItem.delete({ where: { id } });
    // keranjang kosong = bebas pilih restoran lain lagi
    const left = await tx.cartItem.count({ where: { cartId: item.cartId } });
    if (left === 0) await tx.cart.update({ where: { id: item.cartId }, data: { restaurantId: null } });
  });

  res.json({ cart: await loadCart(userId) });
}

async function clear(req, res) {
  const userId = req.user.id;
  const cart = await prisma.cart.findUnique({ where: { userId } });

  if (cart) {
    await prisma.$transaction([
      prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
      prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } }),
    ]);
  }
  res.json({ cart: emptyCart });
}

module.exports = { show, addItem, updateItem, removeItem, clear };