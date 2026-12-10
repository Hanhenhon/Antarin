const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { listPartnerOrdersSchema, rejectOrderSchema } = require("./order.partner.schema");
const { httpError } = require("./checkout.service");
const { STATUS_LABEL, orderInclude, formatOrder } = require("./order.format");

const FINAL_STATUSES = ["COMPLETED", "CANCELLED", "REJECTED"];

async function findOwnOrder(id, restaurantId) {
  const order = await prisma.order.findFirst({ where: { id, restaurantId }, include: orderInclude });
  if (!order) throw httpError(404, "Pesanan tidak ditemukan");
  return order;
}

async function list(req, res) {
  const q = listPartnerOrdersSchema.parse(req.query);
  const restaurantId = req.restaurant.id;

  const and = [{ restaurantId }];
  if (q.status) and.push({ status: q.status });
  if (q.scope === "active") and.push({ status: { notIn: FINAL_STATUSES } });
  if (q.scope === "history") and.push({ status: { in: FINAL_STATUSES } });
  if (q.paymentMethod) and.push({ payment: { method: q.paymentMethod } });

  const where = { AND: and };

  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: {
        items: { select: { quantity: true } },
        payment: { select: { method: true, status: true } },
        customer: { select: { name: true } },
      },
    }),
  ]);

  const data = rows.map((o) => ({
    id: o.id,
    orderCode: o.orderCode,
    status: o.status,
    statusLabel: STATUS_LABEL[o.status],
    createdAt: o.createdAt,
    customerName: o.customer.name,
    itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
    total: o.total,
    paymentMethod: o.payment?.method ?? null,
    paymentStatus: o.payment?.status ?? null,
    deliveryCity: o.deliveryCity,
  }));

  res.json({ data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
}

async function show(req, res) {
  const order = await findOwnOrder(toId(req.params.id), req.restaurant.id);
  res.json({ order: formatOrderForRestaurant(order) });
}

function formatOrderForRestaurant(o) {
  return {
    id: o.id,
    orderCode: o.orderCode,
    status: o.status,
    statusLabel: STATUS_LABEL[o.status],
    createdAt: o.createdAt,
    customer: {
      name: o.recipientName,
      phone: o.recipientPhone,
      address: o.deliveryAddress,
      city: o.deliveryCity,
    },
    note: o.note,
    cancelReason: o.cancelReason,
    items: o.items.map((i) => ({
      id: i.id,
      menuId: i.menuId,
      name: i.menuName,
      variantName: i.variantName,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      note: i.note,
      lineTotal: i.unitPrice * i.quantity,
    })),
    amounts: {
      subtotal: o.subtotal,
      shippingFee: o.shippingFee,
      serviceFee: o.serviceFee,
      discount: o.discountAmount ?? 0,
      total: o.total,
      distanceKm: o.distanceKm,
    },
    voucher: o.voucherCode ? { code: o.voucherCode, discount: o.discountAmount ?? 0 } : null,
    payment: o.payment && {
      method: o.payment.method,
      status: o.payment.status,
      amount: o.payment.amount,
      reference: o.payment.reference,
      paidAt: o.payment.paidAt,
      refundedAmount: o.payment.refundedAmount,
      refundedAt: o.payment.refundedAt,
    },
    timeline: o.logs.map((l) => ({
      status: l.status,
      statusLabel: STATUS_LABEL[l.status],
      note: l.note,
      createdAt: l.createdAt,
    })),
  };
}

async function accept(req, res) {
  const id = toId(req.params.id);
  const restaurantId = req.restaurant.id;

  const order = await findOwnOrder(id, restaurantId);

  if (order.status !== "AWAITING_RESTAURANT") {
    throw httpError(409, `Tidak dapat menerima pesanan dengan status ${STATUS_LABEL[order.status]}`);
  }

  await prisma.$transaction(async (tx) => {
    const moved = await tx.order.updateMany({
      where: { id, status: "AWAITING_RESTAURANT" },
      data: { status: "ACCEPTED" },
    });
    if (moved.count === 0) throw httpError(409, "Status pesanan baru saja berubah, coba lagi");

    await tx.orderStatusLog.create({
      data: { orderId: id, status: "ACCEPTED", note: "Pesanan diterima restoran" },
    });
  });

  res.json({ message: "Pesanan diterima", order: formatOrderForRestaurant(await findOwnOrder(id, restaurantId)) });
}

async function reject(req, res) {
  const id = toId(req.params.id);
  const restaurantId = req.restaurant.id;
  const { reason } = rejectOrderSchema.parse(req.body);

  const order = await findOwnOrder(id, restaurantId);

  if (order.status !== "AWAITING_RESTAURANT") {
    throw httpError(409, `Tidak dapat menolak pesanan dengan status ${STATUS_LABEL[order.status]}`);
  }

  const payment = order.payment;
  const isDigitalPaid = payment.status === "PAID" && payment.method !== "COD";

  await prisma.$transaction(async (tx) => {
    const moved = await tx.order.updateMany({
      where: { id, status: "AWAITING_RESTAURANT" },
      data: { status: "REJECTED", cancelReason: reason },
    });
    if (moved.count === 0) throw httpError(409, "Status pesanan baru saja berubah, coba lagi");

    if (isDigitalPaid) {
      await tx.payment.update({
        where: { orderId: id },
        data: { status: "REFUNDED", refundedAmount: payment.amount, refundedAt: new Date() },
      });
    } else if (payment.method === "COD" || payment.status === "PENDING") {
      await tx.payment.update({
        where: { orderId: id },
        data: { status: "CANCELLED" },
      });
    }

    const note = isDigitalPaid
      ? `Pesanan ditolak. Dana akan dikembalikan penuh ke pelanggan.`
      : `Pesanan ditolak${reason ? `: ${reason}` : ""}`;

    await tx.orderStatusLog.create({
      data: { orderId: id, status: "REJECTED", note },
    });
  });

  const refundMsg = isDigitalPaid ? ` Refund penuh ${(payment.amount / 1000).toLocaleString("id-ID")}K akan diproses.` : "";
  res.json({
    message: `Pesanan ditolak.${refundMsg}`,
    order: formatOrderForRestaurant(await findOwnOrder(id, restaurantId)),
  });
}

async function prepare(req, res) {
  const id = toId(req.params.id);
  const restaurantId = req.restaurant.id;

  const order = await findOwnOrder(id, restaurantId);

  if (order.status !== "ACCEPTED") {
    throw httpError(409, `Tidak dapat memulai penyiapan untuk pesanan dengan status ${STATUS_LABEL[order.status]}`);
  }

  await prisma.$transaction(async (tx) => {
    const moved = await tx.order.updateMany({
      where: { id, status: "ACCEPTED" },
      data: { status: "PREPARING" },
    });
    if (moved.count === 0) throw httpError(409, "Status pesanan baru saja berubah, coba lagi");

    await tx.orderStatusLog.create({
      data: { orderId: id, status: "PREPARING", note: "Pesanan sedang disiapkan" },
    });
  });

  res.json({ message: "Mulai menyiapkan pesanan", order: formatOrderForRestaurant(await findOwnOrder(id, restaurantId)) });
}

async function ready(req, res) {
  const id = toId(req.params.id);
  const restaurantId = req.restaurant.id;

  const order = await findOwnOrder(id, restaurantId);

  if (order.status !== "PREPARING") {
    throw httpError(409, `Tidak dapat menandai pesanan siap diambil dengan status ${STATUS_LABEL[order.status]}`);
  }

  await prisma.$transaction(async (tx) => {
    const moved = await tx.order.updateMany({
      where: { id, status: "PREPARING" },
      data: { status: "READY_FOR_PICKUP" },
    });
    if (moved.count === 0) throw httpError(409, "Status pesanan baru saja berubah, coba lagi");

    // Auto-assign ke driver online pertama (sederhana)
    const onlineDriver = await tx.driver.findFirst({
      where: { status: "APPROVED", isActive: true, online: true },
      orderBy: { id: "asc" },
    });

    if (onlineDriver) {
      await tx.driverOrderAssignment.upsert({
        where: { orderId_driverId: { orderId: id, driverId: onlineDriver.id } },
        create: { orderId: id, driverId: onlineDriver.id, status: "OFFERED", offeredAt: new Date() },
        update: { status: "OFFERED", offeredAt: new Date(), respondedAt: null },
      });
    }
  });

  res.json({ message: "Pesanan siap diambil driver", order: formatOrderForRestaurant(await findOwnOrder(id, restaurantId)) });
}

module.exports = { list, show, accept, reject, prepare, ready };