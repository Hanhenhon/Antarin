const prisma = require("../../config/db");
const { TIMEZONE, isOpenNow } = require("../../utils/openStatus");
const { updateProfileSchema, setHoursSchema } = require("./restaurant.partner.schema");

async function updateProfile(req, res) {
  const data = updateProfileSchema.parse(req.body);

  const restaurant = await prisma.restaurant.update({
    where: { id: req.restaurant.id },
    data,
    omit: { reviewedById: true },
  });

  res.json({ restaurant });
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

module.exports = { updateProfile, getHours, setHours };