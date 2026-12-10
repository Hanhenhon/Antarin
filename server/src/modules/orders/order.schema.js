const { z } = require("zod");
const { optionalNumber, pagination } = require("../../utils/query");

const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "AWAITING_RESTAURANT",
  "ACCEPTED",
  "REJECTED",
  "PREPARING",
  "DRIVER_TO_RESTAURANT",
  "PICKED_UP",
  "ON_THE_WAY",
  "COMPLETED",
  "CANCELLED",
];
const PAYMENT_METHODS = ["QRIS", "E_WALLET", "COD"];

// "?x=" (kosong) dianggap gak diisi
const optionalEnum = (values) => z.preprocess((v) => (v === "" ? undefined : v), z.enum(values).optional());
const optionalVoucherCode = z.preprocess(
  (v) => (v === "" ? undefined : typeof v === "string" ? v.trim().toUpperCase() : v),
  z.string().max(20, "Kode voucher maksimal 20 karakter").optional()
);

const previewQuerySchema = z.object({
  addressId: optionalNumber(z.coerce.number().int().positive()),
  voucherCode: optionalVoucherCode,
});

const checkoutSchema = z.object({
  addressId: z.number("addressId harus berupa angka").int("addressId tidak valid").positive("addressId tidak valid"),
  paymentMethod: z.enum(PAYMENT_METHODS, "Metode pembayaran harus QRIS, E_WALLET, atau COD"),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter").nullable().optional(),
  voucherCode: optionalVoucherCode,
});

const listOrdersQuerySchema = z.object({
  status: optionalEnum(ORDER_STATUSES),
  // active = masih berjalan, history = sudah selesai/dibatalkan/ditolak
  scope: optionalEnum(["active", "history"]),
  ...pagination,
});

const cancelSchema = z.object({
  reason: z.string().trim().max(200, "Alasan maksimal 200 karakter").optional(),
});

module.exports = { previewQuerySchema, checkoutSchema, listOrdersQuerySchema, cancelSchema };