const prisma = require("../../config/db");
const { voucherSchema, voucherQuerySchema } = require("./voucher.schema");

async function listVouchers(req, res) {
  const q = voucherQuerySchema.parse(req.query);
  const where = {};

  if (q.search) {
    where.code = { contains: q.search, mode: "insensitive" };
  }
  if (q.status === "active") {
    where.isActive = true;
  } else if (q.status === "inactive") {
    where.isActive = false;
  }

  const [total, rows] = await Promise.all([
    prisma.voucher.count({ where }),
    prisma.voucher.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      select: {
        id: true,
        code: true,
        type: true,
        value: true,
        minSubtotal: true,
        maxDiscount: true,
        startAt: true,
        endAt: true,
        isActive: true,
        usageLimit: true,
        maxUses: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { usages: true } },
      },
    }),
  ]);

  const data = rows.map((v) => ({
    id: v.id,
    code: v.code,
    type: v.type,
    value: v.value,
    minSubtotal: v.minSubtotal,
    maxDiscount: v.maxDiscount,
    startAt: v.startAt,
    endAt: v.endAt,
    isActive: v.isActive,
    usageLimit: v.usageLimit,
    maxUses: v.maxUses,
    usedCount: v._count.usages,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  }));

  res.json({ data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
}

async function listAvailableVouchers(req, res) {
  const now = new Date();
  const [total, rows] = await Promise.all([
    prisma.voucher.count({
      where: {
        isActive: true,
        startAt: null ? undefined : null,
      },
    }),
    prisma.voucher.findMany({
      where: {
        isActive: true,
        OR: [{ startAt: null }, { startAt: { lte: now } }],
        OR: [{ endAt: null }, { endAt: { gte: now } }],
      },
      orderBy: { id: "desc" },
      select: {
        id: true,
        code: true,
        type: true,
        value: true,
        minSubtotal: true,
        maxDiscount: true,
        startAt: true,
        endAt: true,
        isActive: true,
        usageLimit: true,
        maxUses: true,
        _count: { select: { usages: true } },
      },
    }),
  ]);

  const data = rows.map((v) => ({
    id: v.id,
    code: v.code,
    type: v.type,
    value: v.value,
    minSubtotal: v.minSubtotal,
    maxDiscount: v.maxDiscount,
    startAt: v.startAt,
    endAt: v.endAt,
    isActive: v.isActive,
    usageLimit: v.usageLimit,
    maxUses: v.maxUses,
    usedCount: v._count.usages,
  }));

  res.json({ data, meta: { total } });
}

async function createVoucher(req, res) {
  const body = voucherSchema.parse(req.body);

  // Validate dates
  if (body.startAt && body.endAt && new Date(body.endAt) < new Date(body.startAt)) {
    return res.status(400).json({ message: "Tanggal selesai harus >= tanggal mulai" });
  }

  const voucher = await prisma.voucher.create({
    data: {
      code: body.code.toUpperCase(),
      type: body.type,
      value: body.value,
      minSubtotal: body.minSubtotal,
      maxDiscount: body.maxDiscount,
      startAt: body.startAt ? new Date(body.startAt) : undefined,
      endAt: body.endAt ? new Date(body.endAt) : undefined,
      isActive: body.isActive,
      usageLimit: body.usageLimit,
      maxUses: body.maxUses,
      createdById: req.user.id,
    },
  });

  res.status(201).json({ voucher });
}

async function updateVoucher(req, res) {
  const id = parseInt(req.params.id);
  if (!id || id <= 0) {
    return res.status(400).json({ message: "ID voucher tidak valid" });
  }

  const body = voucherSchema.parse(req.body);

  const existing = await prisma.voucher.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ message: "Voucher tidak ditemukan" });
  }

  if (body.startAt && body.endAt && new Date(body.endAt) < new Date(body.startAt)) {
    return res.status(400).json({ message: "Tanggal selesai harus >= tanggal mulai" });
  }

  const voucher = await prisma.voucher.update({
    where: { id },
    data: {
      code: body.code.toUpperCase(),
      type: body.type,
      value: body.value,
      minSubtotal: body.minSubtotal,
      maxDiscount: body.maxDiscount,
      startAt: body.startAt ? new Date(body.startAt) : null,
      endAt: body.endAt ? new Date(body.endAt) : null,
      isActive: body.isActive,
      usageLimit: body.usageLimit,
      maxUses: body.maxUses,
    },
  });

  res.json({ voucher });
}

async function deleteVoucher(req, res) {
  const id = parseInt(req.params.id);
  if (!id || id <= 0) {
    return res.status(400).json({ message: "ID voucher tidak valid" });
  }

  const existing = await prisma.voucher.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ message: "Voucher tidak ditemukan" });
  }

  await prisma.voucher.delete({ where: { id } });
  res.json({ message: "Voucher berhasil dihapus" });
}

async function toggleVoucherStatus(req, res) {
  const id = parseInt(req.params.id);
  if (!id || id <= 0) {
    return res.status(400).json({ message: "ID voucher tidak valid" });
  }

  const existing = await prisma.voucher.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ message: "Voucher tidak ditemukan" });
  }

  const voucher = await prisma.voucher.update({
    where: { id },
    data: { isActive: !existing.isActive },
  });

  res.json({ message: `Voucher ${voucher.isActive ? "diaktifkan" : "dinonaktifkan"}`, voucher });
}

module.exports = { listVouchers, listAvailableVouchers, createVoucher, updateVoucher, deleteVoucher, toggleVoucherStatus };