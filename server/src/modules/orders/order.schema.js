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

const previewQuerySchema = z.object({
  addressId: optionalNumber(z.coerce.number().int().positive()),
});

const checkoutSchema = z.object({
  addressId: z.number("addressId harus berupa angka").int("addressId tidak valid").positive("addressId tidak valid"),
  paymentMethod: z.enum(PAYMENT_METHODS, "Metode pembayaran harus QRIS, E_WALLET, atau COD"),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter").nullable().optional(),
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