const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { deliverySchema } = require("./delivery.schema");

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// tawarkan order ke driver online yang belum pernah menolak order ini
async function offerToNextDriver(tx, orderId, excludeDriverIds = []) {
  const rejected = await tx.driverOrderAssignment.findMany({
    where: { orderId, status: "REJECTED" },
    select: { driverId: true },
  });
  const skip = new Set([...excludeDriverIds, ...rejected.map((r) => r.driverId)]);

  const driver = await tx.driver.findFirst({
    where: {
      status: "APPROVED",
      isActive: true,
      online: true,
      id: { notIn: [...skip] },
    },
    orderBy: { id: "asc" },
  });

  if (!driver) return null;

  return tx.driverOrderAssignment.upsert({
    where: { orderId_driverId: { orderId, driverId: driver.id } },
    create: { orderId, driverId: driver.id, status: "OFFERED", offeredAt: new Date() },
    update: { status: "OFFERED", offeredAt: new Date(), respondedAt: null },
  });
}

async function getAvailableOrders(req, res) {
  const driverId = req.driver.id;

  // pesanan yang sudah siap diambil: sudah ditawarkan ke driver ini, atau belum ada yang pegang
  const orders = await prisma.order.findMany({
    where: {
      status: "READY_FOR_PICKUP",
      OR: [
        { assignments: { some: { driverId, status: "OFFERED" } } },
        { assignments: { none: {} } },
      ],
    },
    include: {
      restaurant: { select: { name: true, address: true, city: true, latitude: true, longitude: true } },
      payment: { select: { method: true, status: true } },
      items: { select: { quantity: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({ orders });
}

async function acceptOrder(req, res) {
  const orderId = toId(req.params.id);
  const driverId = req.driver.id;

  const order = await prisma.order.findFirst({ where: { id: orderId, status: "READY_FOR_PICKUP" } });
  if (!order) throw httpError(404, "Pesanan tidak tersedia");

  // kalau order sudah dipakai driver lain, jangan bisa diambil lagi
  const taken = await prisma.driverOrderAssignment.findFirst({
    where: { orderId, status: "ACCEPTED" },
  });
  if (taken && taken.driverId !== driverId) {
    throw httpError(409, "Pesanan sudah dipegang driver lain");
  }

  const mine = await prisma.driverOrderAssignment.findFirst({ where: { orderId, driverId } });

  await prisma.$transaction(async (tx) => {
    if (!mine) {
      await tx.driverOrderAssignment.create({
        data: { orderId, driverId, status: "ACCEPTED", offeredAt: new Date(), respondedAt: new Date() },
      });
    } else if (mine.status === "OFFERED") {
      await tx.driverOrderAssignment.update({
        where: { id: mine.id },
        data: { status: "ACCEPTED", respondedAt: new Date() },
      });
    } else {
      throw httpError(409, "Pesanan sudah diproses");
    }

    // tolak sisa tawaran ke driver lain (kalau ada)
    await tx.driverOrderAssignment.updateMany({
      where: { orderId, status: "OFFERED", driverId: { not: driverId } },
      data: { status: "REJECTED", respondedAt: new Date() },
    });

    const moved = await tx.order.updateMany({
      where: { id: orderId, status: "READY_FOR_PICKUP" },
      data: { status: "DRIVER_TO_RESTAURANT" },
    });
    if (moved.count === 0) throw httpError(409, "Status pesanan baru saja berubah, coba lagi");

    await tx.orderStatusLog.create({
      data: { orderId, status: "DRIVER_TO_RESTAURANT", note: `Driver menerima pesanan` },
    });
  });

  const assignment = await prisma.driverOrderAssignment.findFirst({ where: { orderId, driverId } });
  res.json({ message: "Pesanan diterima", assignment });
}

async function rejectOrder(req, res) {
  const orderId = toId(req.params.id);
  const driverId = req.driver.id;

  const assignment = await prisma.driverOrderAssignment.findFirst({ where: { orderId, driverId } });
  if (!assignment) throw httpError(404, "Tawaran tidak ditemukan");
  if (assignment.status !== "OFFERED") throw httpError(409, "Tawaran sudah diproses");

  await prisma.$transaction(async (tx) => {
    await tx.driverOrderAssignment.update({
      where: { id: assignment.id },
      data: { status: "REJECTED", respondedAt: new Date() },
    });
    await offerToNextDriver(tx, orderId);
  });

  res.json({ message: "Pesanan ditolak, ditawarkan ke driver lain bila ada" });
}

async function pickupOrder(req, res) {
  const orderId = toId(req.params.id);
  const driverId = req.driver.id;

  const assignment = await prisma.driverOrderAssignment.findFirst({
    where: { orderId, driverId, status: "ACCEPTED" },
  });
  if (!assignment) throw httpError(409, "Driver belum menerima pesanan ini");

  const moved = await prisma.order.updateMany({
    where: { id: orderId, status: "DRIVER_TO_RESTAURANT" },
    data: { status: "PICKED_UP" },
  });
  if (moved.count === 0) throw httpError(409, "Status pesanan tidak sesuai");

  await prisma.orderStatusLog.create({
    data: { orderId, status: "PICKED_UP", note: "Driver sudah mengambil pesanan dari restoran" },
  });

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  res.json({ message: "Pesanan berhasil diambil", order });
}

async function deliverOrder(req, res) {
  const orderId = toId(req.params.id);
  const driverId = req.driver.id;
  const { latitude, longitude } = deliverySchema.parse(req.body);

  const assignment = await prisma.driverOrderAssignment.findFirst({
    where: { orderId, driverId, status: "ACCEPTED" },
  });
  if (!assignment) throw httpError(409, "Driver belum menerima pesanan ini");

  const moved = await prisma.order.updateMany({
    where: { id: orderId, status: "PICKED_UP" },
    data: { status: "ON_THE_WAY" },
  });
  if (moved.count === 0) throw httpError(409, "Status pesanan tidak sesuai");

  await prisma.orderStatusLog.create({
    data: { orderId, status: "ON_THE_WAY", note: "Driver sedang menuju alamat pengiriman" },
  });

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  res.json({ message: "Pesanan sedang diantar", order, location: { latitude, longitude } });
}

async function uploadProof(req, res) {
  const orderId = toId(req.params.id);
  const driverId = req.driver.id;

  if (!req.file) return res.status(400).json({ message: "Bukti pengantaran wajib diunggah (field: photo)" });

  const assignment = await prisma.driverOrderAssignment.findFirst({
    where: { orderId, driverId, status: "ACCEPTED" },
  });
  if (!assignment) return res.status(409).json({ message: "Driver belum menerima pesanan ini" });

  // kalau sudah pernah upload, ganti yang lama
  const existing = await prisma.deliveryProof.findUnique({ where: { orderId } });
  if (existing) {
    await prisma.deliveryProof.delete({ where: { orderId } });
  }

  const proof = await prisma.deliveryProof.create({
    data: {
      orderId,
      driverId,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    },
  });

  res.json({ message: "Bukti pengantaran diunggah", proof: { id: proof.id, url: `/uploads/images/${proof.fileName}` } });
}

async function completeDelivery(req, res) {
  const orderId = toId(req.params.id);
  const driverId = req.driver.id;

  const assignment = await prisma.driverOrderAssignment.findFirst({
    where: { orderId, driverId, status: "ACCEPTED" },
  });
  if (!assignment) throw httpError(409, "Driver belum menerima pesanan ini");

  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { payment: true } });
  if (!order) throw httpError(404, "Pesanan tidak ditemukan");

  const proof = await prisma.deliveryProof.findUnique({ where: { orderId } });
  if (!proof) return res.status(400).json({ message: "Belum ada bukti pengantaran. Upload foto dulu." });

  await prisma.$transaction(async (tx) => {
    const moved = await tx.order.updateMany({
      where: { id: orderId, status: "ON_THE_WAY" },
      data: { status: "COMPLETED" },
    });
    if (moved.count === 0) throw httpError(409, "Status pesanan tidak sesuai");

    await tx.orderStatusLog.create({
      data: { orderId, status: "COMPLETED", note: "Pesanan selesai diantar driver" },
    });

    // COD: pelunasan saat selesai
    if (order.payment && order.payment.method === "COD" && order.payment.status === "PENDING") {
      await tx.payment.update({
        where: { orderId },
        data: { status: "PAID", paidAt: new Date(), reference: `SIM-${order.orderCode}` },
      });
    }
  });

  const updated = await prisma.order.findUnique({ where: { id: orderId }, include: { payment: true } });
  res.json({
    message: "Pesanan selesai",
    order: {
      id: updated.id,
      orderCode: updated.orderCode,
      status: updated.status,
      paymentStatus: updated.payment?.status ?? null,
      total: updated.total,
    },
  });
}

module.exports = { getAvailableOrders, acceptOrder, rejectOrder, pickupOrder, deliverOrder, uploadProof, completeDelivery, offerToNextDriver };