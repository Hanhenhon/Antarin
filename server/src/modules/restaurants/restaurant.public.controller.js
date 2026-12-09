const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { isOpenNow } = require("../../utils/openStatus");
const { distanceKm } = require("../../utils/distance");
const { insensitive, visibleRestaurant } = require("../../utils/query");
const { listRestaurantsQuerySchema, detailQuerySchema } = require("./restaurant.public.schema");

// cuma field ini yang boleh dilihat publik (tanpa nomor telepon, data pemilik, status, dll)
const publicSelect = {
  id: true,
  name: true,
  description: true,
  address: true,
  city: true,
  latitude: true,
  longitude: true,
  photoUrl: true,
  foodCategories: { select: { foodCategory: { select: { id: true, name: true } } } },
  operatingHours: true,
};

// jarak dari lokasi customer (kalau dikirim) ke restoran (kalau punya koordinat)
function distanceFrom(user, r) {
  if (user.lat === undefined || r.latitude == null || r.longitude == null) return null;
  return distanceKm(user.lat, user.lng, r.latitude, r.longitude);
}

// selalu balikin 7 hari, hari yang belum diatur dianggap tutup
function formatWeek(rows) {
  return Array.from({ length: 7 }, (_, day) => {
    const row = rows.find((r) => r.dayOfWeek === day);
    return {
      day,
      isClosed: row ? row.isClosed : true,
      open: row?.openTime ?? null,
      close: row?.closeTime ?? null,
    };
  });
}

function basicInfo(r) {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    address: r.address,
    city: r.city,
    latitude: r.latitude,
    longitude: r.longitude,
    photoUrl: r.photoUrl,
    foodCategories: r.foodCategories.map((fc) => fc.foodCategory),
    isOpen: isOpenNow(r.operatingHours),
  };
}

async function listRestaurants(req, res) {
  const q = listRestaurantsQuerySchema.parse(req.query);
  const user = { lat: q.lat, lng: q.lng };

  const and = [];
  if (q.search) {
    // cocok kalau nama restoran ATAU nama menu (yang masih tersedia) mengandung kata itu
    and.push({
      OR: [
        { name: insensitive(q.search) },
        { menus: { some: { isAvailable: true, name: insensitive(q.search) } } },
      ],
    });
  }
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    // restoran punya minimal 1 menu tersedia dalam rentang harga itu
    and.push({
      menus: { some: { isAvailable: true, price: { gte: q.minPrice, lte: q.maxPrice } } },
    });
  }

  const where = {
    ...visibleRestaurant,
    ...(q.city && { city: insensitive(q.city) }),
    ...(q.categoryId && { foodCategories: { some: { foodCategoryId: q.categoryId } } }),
    AND: and,
  };
  const orderBy = q.sort === "name" ? { name: "asc" } : { createdAt: "desc" };

  let total;
  let rows;

  if (q.sort === "distance" || q.maxDistanceKm !== undefined) {
    // urut/filter jarak dihitung di aplikasi (bukan di database), cocok buat data skala MVP
    const all = await prisma.restaurant.findMany({ where, select: publicSelect, orderBy, take: 1000 });

    let list = all.map((r) => ({ ...r, distanceKm: distanceFrom(user, r) }));
    if (q.maxDistanceKm !== undefined) {
      list = list.filter((r) => r.distanceKm !== null && r.distanceKm <= q.maxDistanceKm);
    }
    if (q.sort === "distance") {
      // restoran tanpa koordinat ditaruh paling bawah
      const key = (r) => r.distanceKm ?? Number.MAX_VALUE;
      list.sort((a, b) => key(a) - key(b));
    }

    total = list.length;
    rows = list.slice((q.page - 1) * q.limit, q.page * q.limit);
  } else {
    const [count, found] = await Promise.all([
      prisma.restaurant.count({ where }),
      prisma.restaurant.findMany({
        where,
        select: publicSelect,
        orderBy,
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
    ]);

    total = count;
    rows = found.map((r) => ({ ...r, distanceKm: distanceFrom(user, r) }));
  }

  // rentang harga menu (yang tersedia) tiap restoran di halaman ini
  const prices = await prisma.menu.groupBy({
    by: ["restaurantId"],
    where: { restaurantId: { in: rows.map((r) => r.id) }, isAvailable: true },
    _min: { price: true },
    _max: { price: true },
  });
  const priceMap = new Map(prices.map((p) => [p.restaurantId, { min: p._min.price, max: p._max.price }]));

  const data = rows.map((r) => ({
    ...basicInfo(r),
    priceRange: priceMap.get(r.id) ?? null,
    distanceKm: r.distanceKm,
  }));

  res.json({
    data,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  });
}

async function getRestaurant(req, res) {
  const id = toId(req.params.id);
  const user = detailQuerySchema.parse(req.query);

  const r = await prisma.restaurant.findFirst({
    where: { id, ...visibleRestaurant },
    select: {
      ...publicSelect,
      menuCategories: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, name: true } },
      menus: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          categoryId: true,
          name: true,
          description: true,
          price: true,
          photoUrl: true,
          isAvailable: true,
          // variasi yang lagi habis gak ditampilkan
          variants: {
            where: { isAvailable: true },
            orderBy: { id: "asc" },
            select: { id: true, name: true, extraPrice: true },
          },
        },
      },
    },
  });

  if (!r) {
    const err = new Error("Restoran tidak ditemukan");
    err.status = 404;
    throw err;
  }

  // menu dikelompokkan per kategori, menu tanpa kategori ditaruh di grup terakhir
  const toMenu = ({ categoryId, ...menu }) => menu;
  const menuGroups = r.menuCategories
    .map((c) => ({ category: c, menus: r.menus.filter((m) => m.categoryId === c.id).map(toMenu) }))
    .filter((g) => g.menus.length > 0);

  const uncategorized = r.menus.filter((m) => m.categoryId === null).map(toMenu);
  if (uncategorized.length > 0) menuGroups.push({ category: null, menus: uncategorized });

  res.json({
    restaurant: {
      ...basicInfo(r),
      distanceKm: distanceFrom(user, r),
      hours: formatWeek(r.operatingHours),
      menuGroups,
    },
  });
}

module.exports = { listRestaurants, getRestaurant };