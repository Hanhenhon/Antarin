const path = require("path");
const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { DOCUMENT_DIR } = require("../../middleware/upload");
const { rejectSchema, listQuerySchema } = require("./restaurant.schema");

function notFound(message) {
  const err = new Error(message);
  err.status = 404;
  return err;
}

async function listRestaurants(req, res) {
  const { status, page, limit } = listQuerySchema.parse(req.query);
  const where = status ? { status } : {};

  const [total, data] = await Promise.all([
    prisma.restaurant.count({ where }),
    prisma.restaurant.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: { owner: { select: { id: true, name: true, email: true, phone: true } } },
    }),
  ]);

  res.json({ data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}

async function getRestaurant(req, res) {
  const id = toId(req.params.id);
  const restaurant = await prisma.restaurant.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
      documents: { select: { id: true, type: true, originalName: true, mimeType: true, size: true } },
    },
  });

  if (!restaurant) throw notFound("Restoran tidak ditemukan");
  res.json({ restaurant });
}

async function downloadDocument(req, res) {
  const doc = await prisma.restaurantDocument.findFirst({
    where: { id: toId(req.params.docId), restaurantId: toId(req.params.id) },
  });

  if (!doc) throw notFound("Dokumen tidak ditemukan");

  res.type(doc.mimeType);
  res.sendFile(path.join(DOCUMENT_DIR, doc.fileName));
}

// updateMany + syarat status PENDING = anti dobel klik / dua admin sekaligus
async function review(req, res, data) {
  const id = toId(req.params.id);

  const result = await prisma.restaurant.updateMany({
    where: { id, status: "PENDING" },
    data: { ...data, reviewedById: req.user.id, reviewedAt: new Date() },
  });

  if (result.count === 0) {
    const exists = await prisma.restaurant.findUnique({ where: { id }, select: { status: true } });
    if (!exists) throw notFound("Restoran tidak ditemukan");

    const err = new Error(`Restoran sudah berstatus ${exists.status}, tidak bisa diproses lagi`);
    err.status = 409;
    throw err;
  }

  const restaurant = await prisma.restaurant.findUnique({ where: { id } });
  res.json({ restaurant });
}

function approveRestaurant(req, res) {
  return review(req, res, { status: "APPROVED", rejectionReason: null });
}

function rejectRestaurant(req, res) {
  const { reason } = rejectSchema.parse(req.body);
  return review(req, res, { status: "REJECTED", rejectionReason: reason });
}

module.exports = {
  listRestaurants,
  getRestaurant,
  downloadDocument,
  approveRestaurant,
  rejectRestaurant,
};