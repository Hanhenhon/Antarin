const { z } = require("zod");
const prisma = require("../../config/db");
const { optionalNumber, pagination, insensitive, visibleRestaurant } = require("../../utils/query");

const searchMenusQuerySchema = z.object({
  search: z.string().trim().optional(),
  categoryId: optionalNumber(z.coerce.number().int().positive()),
  ...pagination,
});

// cari makanan: cuma menu yang tersedia dari restoran yang tampil di publik
async function searchMenus(req, res) {
  const { search, categoryId, page, limit } = searchMenusQuerySchema.parse(req.query);

  const where = {
    isAvailable: true,
    ...(search && { name: insensitive(search) }),
    restaurant: {
      ...visibleRestaurant,
      ...(categoryId && { foodCategories: { some: { foodCategoryId: categoryId } } }),
    },
  };

  const [total, data] = await Promise.all([
    prisma.menu.count({ where }),
    prisma.menu.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        photoUrl: true,
        category: { select: { id: true, name: true } },
        restaurant: { select: { id: true, name: true, city: true, photoUrl: true } },
      },
    }),
  ]);

  res.json({ data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}

module.exports = { searchMenus };