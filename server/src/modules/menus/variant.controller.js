const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { getOwnMenu } = require("./menu.controller");
const { createVariantSchema, updateVariantSchema } = require("./menu.schema");

async function createVariant(req, res) {
  const data = createVariantSchema.parse(req.body);
  const menu = await getOwnMenu(req);

  const variant = await prisma.menuVariant.create({ data: { ...data, menuId: menu.id } });
  res.status(201).json({ variant });
}

async function updateVariant(req, res) {
  const data = updateVariantSchema.parse(req.body);
  const menu = await getOwnMenu(req);

  const variant = await prisma.menuVariant.update({
    where: { id: toId(req.params.variantId), menuId: menu.id },
    data,
  });
  res.json({ variant });
}

async function deleteVariant(req, res) {
  const menu = await getOwnMenu(req);

  await prisma.menuVariant.delete({
    where: { id: toId(req.params.variantId), menuId: menu.id },
  });
  res.json({ message: "Variasi dihapus" });
}

module.exports = { createVariant, updateVariant, deleteVariant };