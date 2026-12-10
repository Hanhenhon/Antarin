const prisma = require("../../config/db");
const { z } = require("zod");
const toId = require("../../utils/toId");
const { listQuerySchema, listUsersSchema, refundSchema } = require("./dashboard.schema");

async function summary(req, res) {
  const [users, restaurants, drivers, orders, finance] = await Promise.all([
    prisma.user.count(),
    prisma.restaurant.groupBy({ by: ["status"], _count: true }),
    prisma.driver.groupBy({ by: ["status"], _count: true }),
    prisma.order.groupBy({ by: ["status"], _count: true }),
    prisma.order.aggregate({
      where: { status: "COMPLETED" },
      _sum: { total: true, commissionAmount: true, restaurantEarning: true, driverEarning: true },
    }),
  ]);

  res.json({
    users,
    restaurants: restaurants.reduce((acc, r) => ({ ...acc, [r.status]: r._count }), {}),
    drivers: drivers.reduce((acc, d) => ({ ...acc, [d.status]: d._count }), {}),
    orders: orders.reduce((acc, o) => ({ ...acc, [o.status]: o._count }), {}),
    finance: {
      gmv: finance._sum.total || 0,
      commission: finance._sum.commissionAmount || 0,
      restaurantEarnings: finance._sum.restaurantEarning || 0,
      driverEarnings: finance._sum.driverEarning || 0,
    },
  });
}

async function chart(req, res) {
  const days = 14;
  const data = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  now.setDate(now.getDate() - days);

  for (let i = 0; i < days; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() + i);
    data.push({ date: date.toISOString().split("T")[0], orders: 0, gmv: 0 });
  }

  const orders = await prisma.order.findMany({
    where: { status: "COMPLETED" },
    select: { createdAt: true, total: true },
  });

  orders.forEach((o) => {
    const dateKey = o.createdAt.toISOString().split("T")[0];
    const day = data.find((d) => d.date === dateKey);
    if (day) {
      day.orders += 1;
      day.gmv += o.total;
    }
  });

  res.json({ data });
}

async function listUsers(req, res) {
  const q = listUsersSchema.parse(req.query);
  const where = {
    ...(q.role && { role: q.role }),
    ...(q.isActive !== undefined && { isActive: q.isActive }),
  };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      omit: { passwordHash: true },
    }),
  ]);

  res.json({ data: users, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
}

async function listRestaurants(req, res) {
  const q = listQuerySchema.parse(req.query);
  const where = q.status ? { status: q.status } : {};

  const [total, data] = await Promise.all([
    prisma.restaurant.count({ where }),
    prisma.restaurant.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: { owner: { select: { name: true, email: true } } },
    }),
  ]);

  res.json({ data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
}

async function listDrivers(req, res) {
  const q = listQuerySchema.parse(req.query);
  const where = q.status ? { status: q.status } : {};

  const [total, data] = await Promise.all([
    prisma.driver.count({ where }),
    prisma.driver.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    }),
  ]);

  res.json({ data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
}

async function listTransactions(req, res) {
  const { page, limit } = listQuerySchema.parse(req.query);
  const [total, data] = await Promise.all([
    prisma.order.count(),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: { payment: true },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  res.json({ data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}

async function processRefund(req, res) {
  const id = toId(req.params.id);
  const { reason } = refundSchema.parse(req.body);

  const order = await prisma.order.findUnique({ where: { id }, include: { payment: true } });
  if (!order || !order.payment) return res.status(404).json({ message: "Pesanan tidak ditemukan" });
  if (order.payment.method === "COD") return res.status(400).json({ message: "COD tidak bisa di-refund" });
  if (order.payment.status !== "PAID") return res.status(409).json({ message: "Pesanan belum dibayar" });
  if (order.payment.refundedAmount > 0) return res.status(409).json({ message: "Pesanan sudah di-refund sebelumnya" });

  const updated = await prisma.payment.update({
    where: { orderId: id },
    data: {
      status: "REFUNDED",
      refundedAmount: order.payment.amount,
      refundedAt: new Date(),
      refundReason: reason,
      refundedById: req.user.id,
    },
  });

  await prisma.orderStatusLog.create({
    data: { orderId: id, status: order.status, note: `Refund penuh oleh admin: ${reason}` },
  });

  res.json({ message: "Refund berhasil diproses", payment: updated });
}

async function setUserActive(req, res) {
  const id = toId(req.params.id);
  const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);

  // admin gak boleh menonaktifkan akunnya sendiri
  if (id === req.user.id && !isActive) {
    return res.status(400).json({ message: "Admin gak bisa menonaktifkan akunnya sendiri" });
  }

  const user = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!user) return res.status(404).json({ message: "User tidak ditemukan" });

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive },
    omit: { passwordHash: true },
  });

  res.json({ message: isActive ? "User diaktifkan" : "User dinonaktifkan", user: updated });
}

async function setRestaurantStatus(req, res) {
  const id = toId(req.params.id);
  const { status } = z.object({ status: z.enum(["APPROVED", "SUSPENDED"]) }).parse(req.body);

  const restaurant = await prisma.restaurant.findUnique({ where: { id } });
  if (!restaurant) return res.status(404).json({ message: "Restoran tidak ditemukan" });
  if (restaurant.status === status) {
    return res.status(409).json({ message: `Restoran sudah berstatus ${status}` });
  }

  const updated = await prisma.restaurant.update({
    where: { id },
    data: { status, rejectionReason: status === "APPROVED" ? null : restaurant.rejectionReason },
  });

  res.json({ message: `Status restoran jadi ${status}`, restaurant: updated });
}

async function setDriverStatus(req, res) {
  const id = toId(req.params.id);
  const { status } = z.object({ status: z.enum(["APPROVED", "SUSPENDED"]) }).parse(req.body);

  const driver = await prisma.driver.findUnique({ where: { id } });
  if (!driver) return res.status(404).json({ message: "Driver tidak ditemukan" });
  if (driver.status === status) {
    return res.status(409).json({ message: `Driver sudah berstatus ${status}` });
  }

  const updated = await prisma.driver.update({
    where: { id },
    data: { status, isActive: status === "APPROVED", online: status === "APPROVED" ? driver.online : false },
  });

  res.json({ message: `Status driver jadi ${status}`, driver: updated });
}

async function commissions(req, res) {
  const { page, limit } = listQuerySchema.parse(req.query);
  const where = { status: "COMPLETED", payment: { status: { not: "REFUNDED" } } };

  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        orderCode: true,
        createdAt: true,
        subtotal: true,
        commissionPercent: true,
        commissionAmount: true,
        restaurantEarning: true,
        driverEarning: true,
        restaurant: { select: { name: true } },
      },
    }),
  ]);

  const totals = await prisma.order.aggregate({
    where,
    _sum: { commissionAmount: true, restaurantEarning: true, driverEarning: true, subtotal: true },
  });

  res.json({
    data: rows,
    totals: {
      grossSales: totals._sum.subtotal || 0,
      commission: totals._sum.commissionAmount || 0,
      restaurantEarnings: totals._sum.restaurantEarning || 0,
      driverEarnings: totals._sum.driverEarning || 0,
    },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

module.exports = { summary, chart, listUsers, listRestaurants, listDrivers, listTransactions, processRefund, setUserActive, setRestaurantStatus, setDriverStatus, commissions };