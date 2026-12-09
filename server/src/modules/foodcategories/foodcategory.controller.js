const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { createFoodCategorySchema, updateFoodCategorySchema } = require("./foodcategory.schema");

const order = [{ sortOrder: "asc" }, { name: "asc" }];

// publik: dipakai homepage & filter customer
async function listPublic(req, res) {
  const categories = await prisma.foodCategory.findMany({
    orderBy: order,
    select: { id: true, name: true },
  });
  res.json({ categories });
}

async function listAdmin(req, res) {
  const rows = await prisma.foodCategory.findMany({
    orderBy: order,
    include: { _count: { select: { restaurants: true } } },
  });

  const categories = rows.map(({ _count, ...c }) => ({ ...c, restaurantCount: _count.restaurants }));
  res.json({ categories });
}

async function create(req, res) {
  const data = createFoodCategorySchema.parse(req.body);
  const category = await prisma.foodCategory.create({ data });
  res.status(201).json({ category });
}

async function update(req, res) {
  const data = updateFoodCategorySchema.parse(req.body);
  const category = await prisma.foodCategory.update({ where: { id: toId(req.params.id) }, data });
  res.json({ category });
}

// restoran yang pakai kategori ini otomatis dilepas dari kategorinya (cascade)
async function remove(req, res) {
  await prisma.foodCategory.delete({ where: { id: toId(req.params.id) } });
  res.json({ message: "Kategori makanan dihapus" });
}

module.exports = { listPublic, listAdmin, create, update, remove };