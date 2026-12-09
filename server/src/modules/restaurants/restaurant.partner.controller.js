const prisma = require("../../config/db");
const { removeFile, imageUrl, deleteImage } = require("../../middleware/uploadImage");
const { TIMEZONE, isOpenNow } = require("../../utils/openStatus");
const { updateProfileSchema, setCategoriesSchema, setHoursSchema } = require("./restaurant.partner.schema");

// profil lengkap restoran + kategori makanannya
async function findProfile(id) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id },
    omit: { reviewedById: true },
    include: {
      foodCategories: { select: { foodCategory: { select: { id: true, name: true } } } },
    },
  });

  return { ...restaurant, foodCategories: restaurant.foodCategories.map((fc) => fc.foodCategory) };
}

async function getProfile(req, res) {
  res.json({ restaurant: await findProfile(req.restaurant.id) });
}

async function updateProfile(req, res) {
  const data = updateProfileSchema.parse(req.body);

  await prisma.restaurant.update({ where: { id: req.restaurant.id }, data });

  res.json({ restaurant: await findProfile(req.restaurant.id) });
}

// PUT = ganti seluruh kategori restoran (maksimal 3)
async function setCategories(req, res) {
  const { categoryIds } = setCategoriesSchema.parse(req.body);
  const ids = [...new Set(categoryIds)];
  const restaurantId = req.restaurant.id;

  const found = await prisma.foodCategory.count({ where: { id: { in: ids } } });
  if (found !== ids.length) {
    const err = new Error("Ada kategori yang tidak ditemukan");
    err.status = 400;
    throw err;
  }

  await prisma.$transaction([
    prisma.restaurantFoodCategory.deleteMany({ where: { restaurantId } }),
    prisma.restaurantFoodCategory.createMany({
      data: ids.map((foodCategoryId) => ({ restaurantId, foodCategoryId })),
    }),
  ]);

  res.json({ restaurant: await findProfile(restaurantId) });
}

async function setPhoto(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Foto wajib diunggah (field: photo)" });
    }

    const restaurant = await prisma.restaurant.update({
      where: { id: req.restaurant.id },
      data: { photoUrl: imageUrl(req.file) },
      omit: { reviewedById: true },
    });

    deleteImage(req.restaurant.photoUrl); // foto lama dibuang
    res.json({ restaurant });
  } catch (err) {
    removeFile(req.file);
    throw err;
  }
}

// selalu balikin 7 hari, hari yang belum diatur dianggap tutup
async function buildHoursResponse(restaurantId) {
  const rows = await prisma.operatingHour.findMany({ where: { restaurantId } });

  const hours = Array.from({ length: 7 }, (_, day) => {
    const row = rows.find((r) => r.dayOfWeek === day);
    return {
      day,
      isClosed: row ? row.isClosed : true,
      open: row?.openTime ?? null,
      close: row?.closeTime ?? null,
    };
  });

  return { timezone: TIMEZONE, isOpenNow: isOpenNow(rows), hours };
}

async function getHours(req, res) {
  res.json(await buildHoursResponse(req.restaurant.id));
}

// PUT = ganti seluruh jadwal, hari yang gak dikirim dianggap tutup
async function setHours(req, res) {
  const { hours } = setHoursSchema.parse(req.body);
  const restaurantId = req.restaurant.id;

  await prisma.$transaction([
    prisma.operatingHour.deleteMany({ where: { restaurantId } }),
    prisma.operatingHour.createMany({
      data: hours.map((h) => ({
        restaurantId,
        dayOfWeek: h.day,
        isClosed: h.isClosed,
        openTime: h.isClosed ? null : h.open,
        closeTime: h.isClosed ? null : h.close,
      })),
    }),
  ]);

  res.json(await buildHoursResponse(restaurantId));
}

module.exports = { getProfile, updateProfile, setCategories, setPhoto, getHours, setHours };