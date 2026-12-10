const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { createCategorySchema, updateCategorySchema } = require("./category.schema");

async function listCategories(req, res) {
  const categories = await prisma.menuCategory.findMany({
    where: { restaurantId: req.restaurant.id },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  res.json({ categories });
}

async function createCategory(req, res) {
  const data = createCategorySchema.parse(req.body);

  const category = await prisma.menuCategory.create({
    data: { ...data, restaurantId: req.restaurant.id },
  });
  res.status(201).json({ category });
}

// where selalu ikut restaurantId, jadi restoran lain gak bisa utak-atik kategori kita
async function updateCategory(req, res) {
  const data = updateCategorySchema.parse(req.body);

  const category = await prisma.menuCategory.update({
    where: { id: toId(req.params.id), restaurantId: req.restaurant.id },
    data,
  });
  res.json({ category });
}

async function deleteCategory(req, res) {
  await prisma.menuCategory.delete({
    where: { id: toId(req.params.id), restaurantId: req.restaurant.id },
  });
  res.json({ message: "Kategori dihapus" });
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };