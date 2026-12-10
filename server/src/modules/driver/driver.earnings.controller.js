const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { listQuerySchema } = require("../admin/dashboard.schema");

// order yang sudah selesai & belum di-refund = pendapatan driver yang valid
function earningsWhere(driverId, extra = {}) {
  return {
    assignments: { some: { driverId, status: "ACCEPTED" } },
    status: "COMPLETED",
    payment: { status: { not: "REFUNDED" } },
    ...extra,
  };
}

async function summary(req, res) {
  const driverId = req.driver.id;
  const where = earningsWhere(driverId);

  const [orders, refunded] = await Promise.all([
    prisma.order.findMany({ where, select: { driverEarning: true, distanceKm: true, payment: { select: { method: true } } } }),
    prisma.order.count({
      where: { assignments: { some: { driverId, status: "ACCEPTED" } }, status: "COMPLETED", payment: { status: "REFUNDED" } },
    }),
  ]);

  const totalEarning = orders.reduce((sum, o) => sum + o.driverEarning, 0);
  const totalDistance = orders.reduce((sum, o) => sum + o.distanceKm, 0);
  const byMethod = orders.reduce((acc, o) => {
    const m = o.payment?.method ?? "UNKNOWN";
    acc[m] = (acc[m] || 0) + o.driverEarning;
    return acc;
  }, {});

  res.json({
    totals: {
      totalEarning,
      totalDeliveries: orders.length,
      averageEarning: orders.length ? Math.round(totalEarning / orders.length) : 0,
      totalDistanceKm: Math.round(totalDistance * 100) / 100,
      refundedOrders: refunded,
    },
    byPaymentMethod: Object.entries(byMethod).map(([method, earning]) => ({ method, earning })),
  });
}

async function chart(req, res) {
  const driverId = req.driver.id;
  const days = 14;
  const data = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  now.setDate(now.getDate() - days);

  for (let i = 0; i < days; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() + i);
    data.push({ date: date.toISOString().split("T")[0], deliveries: 0, earning: 0 });
  }

  const orders = await prisma.order.findMany({
    where: earningsWhere(driverId),
    select: { createdAt: true, driverEarning: true },
  });

  orders.forEach((o) => {
    const key = o.createdAt.toISOString().split("T")[0];
    const day = data.find((d) => d.date === key);
    if (day) {
      day.deliveries += 1;
      day.earning += o.driverEarning;
    }
  });

  res.json({ data });
}

async function transactions(req, res) {
  const { page, limit } = listQuerySchema.parse(req.query);
  const driverId = req.driver.id;
  const where = earningsWhere(driverId);

  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        restaurant: { select: { name: true } },
        payment: { select: { method: true, status: true } },
        deliveryProof: { select: { fileName: true } },
      },
    }),
  ]);

  const data = rows.map((o) => ({
    id: o.id,
    orderCode: o.orderCode,
    date: o.createdAt,
    restaurantName: o.restaurant?.name ?? "-",
    distanceKm: o.distanceKm,
    earning: o.driverEarning,
    paymentMethod: o.payment?.method ?? "-",
    paymentStatus: o.payment?.status ?? null,
    proofUrl: o.deliveryProof ? `/uploads/images/${o.deliveryProof.fileName}` : null,
  }));

  res.json({ data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}

async function show(req, res) {
  const id = toId(req.params.id);
  const driverId = req.driver.id;

  const order = await prisma.order.findFirst({
    where: { id, assignments: { some: { driverId, status: "ACCEPTED" } } },
    include: {
      restaurant: { select: { name: true, address: true } },
      payment: { select: { method: true, status: true, amount: true } },
      deliveryProof: { select: { fileName: true } },
      items: { select: { menuName: true, quantity: true } },
    },
  });

  if (!order) return res.status(404).json({ message: "Pesanan tidak ditemukan" });

  res.json({
    order: {
      id: order.id,
      orderCode: order.orderCode,
      date: order.createdAt,
      status: order.status,
      restaurantName: order.restaurant?.name ?? "-",
      deliveryAddress: order.deliveryAddress,
      distanceKm: order.distanceKm,
      earning: order.driverEarning,
      items: order.items,
      payment: order.payment,
      proofUrl: order.deliveryProof ? `/uploads/images/${order.deliveryProof.fileName}` : null,
    },
  });
}

module.exports = { summary, chart, transactions, show };