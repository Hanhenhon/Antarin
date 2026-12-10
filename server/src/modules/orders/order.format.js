const STATUS_LABEL = {
  PENDING_PAYMENT: "Menunggu pembayaran",
  AWAITING_RESTAURANT: "Menunggu konfirmasi restoran",
  ACCEPTED: "Pesanan diterima",
  REJECTED: "Pesanan ditolak",
  PREPARING: "Sedang disiapkan",
  READY_FOR_PICKUP: "Siap diambil driver",
  DRIVER_TO_RESTAURANT: "Driver menuju restoran",
  PICKED_UP: "Pesanan diambil driver",
  ON_THE_WAY: "Dalam perjalanan",
  COMPLETED: "Pesanan selesai",
  CANCELLED: "Pesanan dibatalkan",
};

// status yang sudah final, gak akan berubah lagi
const FINAL_STATUSES = ["COMPLETED", "CANCELLED", "REJECTED"];

// include yang dipakai buat detail pesanan
const orderInclude = {
  items: { orderBy: { id: "asc" } },
  payment: true,
  logs: { orderBy: { id: "asc" } },
  restaurant: { select: { photoUrl: true } },
  customer: { select: { name: true } },
};

// data buat customer. Komisi & penghasilan driver sengaja gak ikut (urusan internal)
function formatOrder(o) {
  return {
    id: o.id,
    orderCode: o.orderCode,
    status: o.status,
    statusLabel: STATUS_LABEL[o.status],
    createdAt: o.createdAt,
    restaurant: { id: o.restaurantId, name: o.restaurantName, photoUrl: o.restaurant?.photoUrl ?? null },
    delivery: {
      recipientName: o.recipientName,
      phone: o.recipientPhone,
      address: o.deliveryAddress,
      city: o.deliveryCity,
      latitude: o.deliveryLatitude,
      longitude: o.deliveryLongitude,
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

module.exports = { STATUS_LABEL, FINAL_STATUSES, orderInclude, formatOrder };