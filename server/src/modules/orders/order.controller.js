const prisma = require("../../config/db");
const toId = require("../../utils/toId");
const { httpError } = require("./checkout.service");
const { listOrdersQuerySchema, cancelSchema } = require("./order.schema");
const { STATUS_LABEL, FINAL_STATUSES, orderInclude, formatOrder } = require("./order.format");

// sebelum restoran mulai masak: dana digital dikembalikan penuh
const FULL_REFUND_STATUSES = ["AWAITING_RESTAURANT", "ACCEPTED"];
// restoran sudah mulai masak: boleh batal, tapi gak ada refund
const NO_REFUND_STATUSES = ["PREPARING", "DRIVER_TO_RESTAURANT"];
const CANCELLABLE = ["PENDING_PAYMENT", ...FULL_REFUND_STATUSES, ...NO_REFUND_STATUSES];

const rupiah = (n) => `Rp${n.toLocaleString("id-ID")}`;

async function findOwnOrder(id, customerId) {
  const order = await prisma.order.findFirst({ where: { id, customerId }, include: orderInclude });
  if (!order) throw httpError(404, "Pesanan tidak ditemukan");
  return order;
}

async function list(req, res) {
  const q = listOrdersQuerySchema.parse(req.query);

  const and = [];
  if (q.status) and.push({ status: q.status });
  if (q.scope === "active") and.push({ status: { notIn: FINAL_STATUSES } });
  if (q.scope === "history") and.push({ status: { in: FINAL_STATUSES } });
  const where = { customerId: req.user.id, AND: and };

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
        restaurant: { select: { photoUrl: true } },
      },
    }),
  ]);

  const data = rows.map((o) => ({
    id: o.id,
    orderCode: o.orderCode,
    status: o.status,
    statusLabel: STATUS_LABEL[o.status],
    createdAt: o.createdAt,
    restaurant: { id: o.restaurantId, name: o.restaurantName, photoUrl: o.restaurant?.photoUrl ?? null },
    itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
    total: o.total,
    paymentMethod: o.payment?.method ?? null,
    paymentStatus: o.payment?.status ?? null,
  }));

  res.json({ data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } });
}

async function show(req, res) {
  const order = await findOwnOrder(toId(req.params.id), req.user.id);
  res.json({ order: formatOrder(order) });
}

// pembayaran digital itu simulasi: selalu berhasil
async function pay(req, res) {
  const id = toId(req.params.id);
  const order = await findOwnOrder(id, req.user.id);

  if (order.payment.method === "COD") throw httpError(400, "Pesanan COD dibayar saat pesanan diterima");
  if (order.payment.status === "PAID") throw httpError(409, "Pesanan ini sudah dibayar");
  if (order.status !== "PENDING_PAYMENT") {
    throw httpError(409, `Pesanan ini sudah tidak bisa dibayar (${STATUS_LABEL[order.status]})`);
  }

  await prisma.$transaction(async (tx) => {
    // cuma berhasil kalau statusnya masih menunggu pembayaran (aman dari klik dobel / batal barengan)
    const moved = await tx.order.updateMany({
      where: { id, status: "PENDING_PAYMENT" },
      data: { status: "AWAITING_RESTAURANT" },
    });
    if (moved.count === 0) throw httpError(409, "Status pesanan baru saja berubah, coba lagi");

    await tx.payment.update({
      where: { orderId: id },
      data: { status: "PAID", paidAt: new Date(), reference: `SIM-${order.orderCode}` },
    });
    await tx.orderStatusLog.create({
      data: { orderId: id, status: "AWAITING_RESTAURANT", note: "Pembayaran berhasil, menunggu konfirmasi restoran" },
    });
  });

  res.json({ message: "Pembayaran berhasil", order: formatOrder(await findOwnOrder(id, req.user.id)) });
}

const CANNOT_CANCEL = {
  PICKED_UP: "Pesanan sudah diambil driver, tidak bisa dibatalkan",
  ON_THE_WAY: "Pesanan sudah dalam perjalanan, tidak bisa dibatalkan",
  COMPLETED: "Pesanan sudah selesai",
  CANCELLED: "Pesanan sudah dibatalkan",
  REJECTED: "Pesanan sudah ditolak restoran",
};

async function cancel(req, res) {
  const id = toId(req.params.id);
  const { reason } = cancelSchema.parse(req.body ?? {});
  const order = await findOwnOrder(id, req.user.id);

  if (!CANCELLABLE.includes(order.status)) throw httpError(409, CANNOT_CANCEL[order.status]);

  const paid = order.payment.status === "PAID";
  const refund = paid && FULL_REFUND_STATUSES.includes(order.status);

  let outcome;
  if (refund) outcome = `Refund penuh ${rupiah(order.payment.amount)}`;
  else if (paid) outcome = "Tidak ada refund karena restoran sudah mulai memproses pesanan";
  else outcome = "Belum ada pembayaran yang perlu dikembalikan";

  await prisma.$transaction(async (tx) => {
    // hasil pembatalan ditentuin dari status saat ini, jadi pastiin statusnya belum berubah
    const moved = await tx.order.updateMany({
      where: { id, customerId: req.user.id, status: order.status },
      data: { status: "CANCELLED", cancelReason: reason || null },
    });
    if (moved.count === 0) throw httpError(409, "Status pesanan baru saja berubah, coba lagi");

    if (refund) {
      await tx.payment.update({
        where: { orderId: id },
        data: { status: "REFUNDED", refundedAmount: order.payment.amount, refundedAt: new Date() },
      });
    } else if (!paid) {
      await tx.payment.update({ where: { orderId: id }, data: { status: "CANCELLED" } });
    }
    // dibayar tapi gak ada refund: status pembayaran tetap PAID

    await tx.orderStatusLog.create({
      data: {
        orderId: id,
        status: "CANCELLED",
        note: `Dibatalkan pelanggan${reason ? `: ${reason}` : ""}. ${outcome}`,
      },
    });
  });

  res.json({
    message: `Pesanan dibatalkan. ${outcome}`,
    order: formatOrder(await findOwnOrder(id, req.user.id)),
  });
}

module.exports = { list, show, pay, cancel };