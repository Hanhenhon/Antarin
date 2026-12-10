const bcrypt = require("bcryptjs");
const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { isOpenNow } = require("../../utils/openStatus");
const { visibleRestaurant } = require("../../utils/query");
const { updateProfileSchema, changePasswordSchema, favoriteListQuerySchema } = require("./customer.schema");

// format restoran ringkas buat daftar favorit di halaman customer
function formatFavorite(r) {
  return {
    id: r.restaurant.id,
    name: r.restaurant.name,
    city: r.restaurant.city,
    address: r.restaurant.address,
    photoUrl: r.restaurant.photoUrl,
    description: r.restaurant.description,
    foodCategories: r.restaurant.foodCategories.map((fc) => fc.foodCategory),
    isOpen: isOpenNow(r.restaurant.operatingHours),
    addedAt: r.createdAt,
  };
}

async function updateProfile(req, res) {
  const body = updateProfileSchema.parse(req.body);
  const data = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.phone !== undefined) data.phone = body.phone;

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data,
    omit: { passwordHash: true },
  });

  res.json({ message: "Profil berhasil diperbarui", user });
}

async function changePassword(req, res) {
  const { oldPassword, newPassword } = changePasswordSchema.parse(req.body);

  const me = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!me) return res.status(404).json({ message: "Akun tidak ditemukan" });

  const match = await bcrypt.compare(oldPassword, me.passwordHash);
  if (!match) return res.status(400).json({ message: "Password lama salah" });

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash } });

  res.json({ message: "Password berhasil diganti" });
}

async function addFavorite(req, res) {
  const restaurantId = toId(req.params.restaurantId);

  const restaurant = await prisma.restaurant.findFirst({ where: { id: restaurantId, ...visibleRestaurant } });
  if (!restaurant) return res.status(404).json({ message: "Restoran tidak ditemukan" });

  const existing = await prisma.userFavorite.findFirst({ where: { userId: req.user.id, restaurantId } });
  if (existing) {
    return res.json({ message: "Restoran sudah ada di favorit", favorite: existing });
  }

  const favorite = await prisma.userFavorite.create({
    data: { userId: req.user.id, restaurantId },
    include: { restaurant: { select: { id: true, name: true, city: true, photoUrl: true } } },
  });

  res.status(201).json({ message: "Restoran ditambahkan ke favorit", favorite });
}

async function removeFavorite(req, res) {
  const restaurantId = toId(req.params.restaurantId);

  const result = await prisma.userFavorite.deleteMany({ where: { userId: req.user.id, restaurantId } });
  if (result.count === 0) return res.status(404).json({ message: "Restoran tidak ada di favorit" });

  res.json({ message: "Restoran dihapus dari favorit" });
}

async function listFavorites(req, res) {
  const q = favoriteListQuerySchema.parse(req.query);

  const [total, rows] = await Promise.all([
    prisma.userFavorite.count({ where: { userId: req.user.id, restaurant: visibleRestaurant } }),
    prisma.userFavorite.findMany({
      where: { userId: req.user.id, restaurant: visibleRestaurant },
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            city: true,
            address: true,
            photoUrl: true,
            description: true,
            foodCategories: { select: { foodCategory: { select: { id: true, name: true } } } },
            operatingHours: true,
          },
        },
      },
    }),
  ]);

  res.json({
    data: rows.map(formatFavorite),
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  });
}

async function home(req, res) {
  const userId = req.user.id;
  const now = new Date();

  const user = await prisma.user.findUnique({ where: { id: userId }, omit: { passwordHash: true } });

  const allOrders = await prisma.order.findMany({
    where: { customerId: userId },
    select: { id: true, status: true, total: true },
  });

  const completedOrders = allOrders.filter((o) => o.status === "COMPLETED");
  const totalSpent = completedOrders.reduce((sum, o) => sum + o.total, 0);

  const activeOrders = allOrders.filter((o) => o.status !== "COMPLETED" && o.status !== "CANCELLED" && o.status !== "REJECTED");

  const recentOrders = await prisma.order.findMany({
    where: { customerId: userId },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true,
      orderCode: true,
      status: true,
      createdAt: true,
      total: true,
      voucherCode: true,
      discountAmount: true,
      restaurantId: true,
      restaurantName: true,
      items: { select: { menuName: true, variantName: true, unitPrice: true, quantity: true } },
    },
  });

  const favorites = await prisma.userFavorite.findMany({
    where: { userId, restaurant: visibleRestaurant },
    orderBy: { createdAt: "desc" },
    take: 5,
    include: {
      restaurant: {
        select: {
          id: true, name: true, city: true, address: true, photoUrl: true, description: true,
          foodCategories: { select: { foodCategory: { select: { id: true, name: true } } } },
          operatingHours: true,
        },
      },
    },
  });

  const vouchers = await prisma.voucher.findMany({
    where: { isActive: true, startAt: { lte: now }, endAt: { gte: now } },
    orderBy: { endAt: "asc" },
    take: 5,
    select: { code: true, type: true, value: true, minSubtotal: true, maxDiscount: true },
  });

  res.json({
    user,
    stats: {
      totalOrders: allOrders.length,
      activeOrders: activeOrders.length,
      completedOrders: completedOrders.length,
      totalSpent,
    },
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderCode: o.orderCode,
      status: o.status,
      createdAt: o.createdAt,
      total: o.total,
      voucherCode: o.voucherCode,
      discount: o.discountAmount ?? 0,
      restaurant: { id: o.restaurantId, name: o.restaurantName },
      items: o.items.map((i) => ({ name: i.menuName, variantName: i.variantName, unitPrice: i.unitPrice, quantity: i.quantity })),
    })),
    favorites: favorites.map(formatFavorite),
    vouchers,
  });
}

module.exports = { updateProfile, changePassword, addFavorite, removeFavorite, listFavorites, home };
