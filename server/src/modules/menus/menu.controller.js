const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { removeFile, imageUrl, deleteImage } = require("../../middleware/uploadImage");
const { createMenuSchema, updateMenuSchema, listMenusQuerySchema } = require("./menu.schema");

const include = {
  category: { select: { id: true, name: true } },
  variants: { orderBy: { id: "asc" } },
};

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// ambil menu dari URL (/:id), sekaligus pastikan menu itu milik restoran yang login
async function getOwnMenu(req) {
  const menu = await prisma.menu.findFirst({
    where: { id: toId(req.params.id), restaurantId: req.restaurant.id },
  });
  if (!menu) throw httpError(404, "Menu tidak ditemukan");
  return menu;
}

// kategori yang dipilih harus milik restoran ini juga
async function assertOwnCategory(categoryId, restaurantId) {
  if (categoryId == null) return;

  const category = await prisma.menuCategory.findFirst({
    where: { id: categoryId, restaurantId },
    select: { id: true },
  });
  if (!category) throw httpError(400, "Kategori tidak ditemukan");
}

async function listMenus(req, res) {
  const { categoryId, search, page, limit } = listMenusQuerySchema.parse(req.query);

  const where = {
    restaurantId: req.restaurant.id,
    ...(categoryId && { categoryId }),
    ...(search && { name: { contains: search, mode: "insensitive" } }),
  };

  const [total, data] = await Promise.all([
    prisma.menu.count({ where }),
    prisma.menu.findMany({
      where,
      include,
      orderBy: { id: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  res.json({ data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}

async function getMenu(req, res) {
  const menu = await getOwnMenu(req);
  const full = await prisma.menu.findUnique({ where: { id: menu.id }, include });
  res.json({ menu: full });
}

async function createMenu(req, res) {
  const data = createMenuSchema.parse(req.body);
  await assertOwnCategory(data.categoryId, req.restaurant.id);

  const menu = await prisma.menu.create({
    data: { ...data, restaurantId: req.restaurant.id },
    include,
  });
  res.status(201).json({ menu });
}

async function updateMenu(req, res) {
  const data = updateMenuSchema.parse(req.body);
  const menu = await getOwnMenu(req);
  await assertOwnCategory(data.categoryId, req.restaurant.id);

  const updated = await prisma.menu.update({ where: { id: menu.id }, data, include });
  res.json({ menu: updated });
}

async function deleteMenu(req, res) {
  const menu = await getOwnMenu(req);

  await prisma.menu.delete({ where: { id: menu.id } });
  deleteImage(menu.photoUrl);

  res.json({ message: "Menu dihapus" });
}

async function setPhoto(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Foto wajib diunggah (field: photo)" });
    }

    const menu = await getOwnMenu(req);
    const updated = await prisma.menu.update({
      where: { id: menu.id },
      data: { photoUrl: imageUrl(req.file) },
      include,
    });

    deleteImage(menu.photoUrl); // foto lama dibuang
    res.json({ menu: updated });
  } catch (err) {
    removeFile(req.file); // gagal -> file yang barusan masuk dibuang
    throw err;
  }
}

async function removePhoto(req, res) {
  const menu = await getOwnMenu(req);

  const updated = await prisma.menu.update({
    where: { id: menu.id },
    data: { photoUrl: null },
    include,
  });

  deleteImage(menu.photoUrl);
  res.json({ menu: updated });
}

module.exports = {
  getOwnMenu,
  listMenus,
  getMenu,
  createMenu,
  updateMenu,
  deleteMenu,
  setPhoto,
  removePhoto,
};