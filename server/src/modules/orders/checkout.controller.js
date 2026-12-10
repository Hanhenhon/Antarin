const crypto = require("crypto");
const prisma = require("../../config/db");
const { prepareCheckout, httpError } = require("./checkout.service");
const { previewQuerySchema, checkoutSchema } = require("./order.schema");
const { orderInclude, formatOrder } = require("./order.format");

// kode pesanan yang gampang dibaca, contoh: ANT-261210-K7M2Q (tanpa huruf/angka yang mirip)
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newOrderCode() {
  const date = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(2, 10).replace(/-/g, ""); // tanggal WIB
  const random = Array.from(crypto.randomBytes(5), (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `ANT-${date}-${random}`;
}

// rincian biaya sebelum pesanan dibuat (buat halaman checkout)
async function preview(req, res) {
  const { addressId, voucherCode } = previewQuerySchema.parse(req.query);
  const c = await prepareCheckout(prisma, req.user.id, addressId, voucherCode);

  res.json({
    checkout: {
      restaurant: { id: c.restaurant.id, name: c.restaurant.name, photoUrl: c.restaurant.photoUrl },
      address: {
        id: c.address.id,
        label: c.address.label,
        recipientName: c.address.recipientName,
        phone: c.address.phone,
        fullAddress: c.address.fullAddress,
        city: c.address.city,
      },
      items: c.items.map((i) => ({
        menuId: i.menuId,
        name: i.menuName,
        variantName: i.variantName,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        note: i.note,
        lineTotal: i.unitPrice * i.quantity,
      })),
      amounts: c.amounts,
      voucher: c.voucher && {
        code: c.voucher.code,
        type: c.voucher.type,
        value: c.voucher.value,
        discount: c.discount,
      },
      paymentMethods: ["QRIS", "E_WALLET", "COD"],
    },
  });
}

async function checkout(req, res) {
  const body = checkoutSchema.parse(req.body);
  const userId = req.user.id;
  const isCod = body.paymentMethod === "COD";

  let order;
  for (let attempt = 0; ; attempt++) {
    try {
      order = await prisma.$transaction(async (tx) => {
        const c = await prepareCheckout(tx, userId, body.addressId, body.voucherCode);

        // kosongin keranjang dulu: kalau checkout dobel barengan, yang kedua gagal di sini
        const ids = c.cart.items.map((i) => i.id);
        const removed = await tx.cartItem.deleteMany({ where: { id: { in: ids }, cartId: c.cart.id } });
        if (removed.count !== ids.length) throw httpError(409, "Keranjang baru saja berubah, coba lagi");
        await tx.cart.update({ where: { id: c.cart.id }, data: { restaurantId: null } });

        const status = isCod ? "AWAITING_RESTAURANT" : "PENDING_PAYMENT";
        const created = await tx.order.create({
          data: {
            orderCode: newOrderCode(),
            customerId: userId,
            restaurantId: c.restaurant.id,
            status,
            restaurantName: c.restaurant.name,
            recipientName: c.address.recipientName,
            recipientPhone: c.address.phone,
            deliveryAddress: c.address.fullAddress,
            deliveryCity: c.address.city,
            deliveryLatitude: c.address.latitude,
            deliveryLongitude: c.address.longitude,
            note: body.note || null,
            distanceKm: c.amounts.distanceKm,
            subtotal: c.amounts.subtotal,
            shippingFee: c.amounts.shippingFee,
            serviceFee: c.amounts.serviceFee,
            total: c.amounts.total,
            voucherId: c.voucher?.id ?? null,
            voucherCode: c.voucher?.code ?? null,
            discountAmount: c.discount,
            ...c.internal,
          },
        });

        // dibuat satu-satu (bukan nested) supaya query di dalam transaksi jalan berurutan
        await tx.orderItem.createMany({ data: c.items.map((i) => ({ ...i, orderId: created.id })) });
        await tx.payment.create({ data: { orderId: created.id, method: body.paymentMethod, amount: c.amounts.total } });
        await tx.orderStatusLog.create({
          data: {
            orderId: created.id,
            status,
            note: isCod ? "Pesanan dibuat, bayar di tempat (COD)" : "Pesanan dibuat, menunggu pembayaran",
          },
        });

        if (c.voucher) {
          await tx.voucherUsage.create({
            data: {
              voucherId: c.voucher.id,
              userId,
              orderId: created.id,
            },
          });
        }

        return tx.order.findUnique({ where: { id: created.id }, include: orderInclude });
      });
      break;
    } catch (err) {
      // kode pesanan kembar (sangat jarang): coba lagi dengan kode baru
      if (err.code === "P2002" && attempt < 2) continue;
      throw err;
    }
  }

  res.status(201).json({ order: formatOrder(order) });
}

module.exports = { preview, checkout };