const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { createAddressSchema, updateAddressSchema } = require("./address.schema");

const MAX_ADDRESSES = 10;

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// cuma alamat milik user yang lagi login
async function findOwn(id, userId) {
  const address = await prisma.address.findFirst({ where: { id, userId } });
  if (!address) throw httpError(404, "Alamat tidak ditemukan");
  return address;
}

async function list(req, res) {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user.id },
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
  });
  res.json({ addresses });
}

async function create(req, res) {
  const data = createAddressSchema.parse(req.body);
  const userId = req.user.id;

  const address = await prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES) throw httpError(400, `Maksimal ${MAX_ADDRESSES} alamat`);

    // alamat pertama otomatis jadi alamat utama
    const isDefault = count === 0 || data.isDefault === true;
    if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });

    return tx.address.create({ data: { ...data, isDefault, userId } });
  });

  res.status(201).json({ address });
}

async function update(req, res) {
  const id = toId(req.params.id);
  const data = updateAddressSchema.parse(req.body);
  await findOwn(id, req.user.id);

  const address = await prisma.address.update({ where: { id, userId: req.user.id }, data });
  res.json({ address });
}

async function setDefault(req, res) {
  const id = toId(req.params.id);
  const userId = req.user.id;
  await findOwn(id, userId);

  const address = await prisma.$transaction(async (tx) => {
    await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return tx.address.update({ where: { id }, data: { isDefault: true } });
  });
  res.json({ address });
}

async function remove(req, res) {
  const id = toId(req.params.id);
  const userId = req.user.id;
  const target = await findOwn(id, userId);

  await prisma.$transaction(async (tx) => {
    await tx.address.delete({ where: { id } });

    // kalau yang dihapus alamat utama, alamat terbaru yang tersisa naik jadi utama
    if (target.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { id: "desc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });

  res.json({ message: "Alamat dihapus" });
}

module.exports = { list, create, update, setDefault, remove };