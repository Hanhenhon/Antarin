const { z } = require("zod");
const { optionalNumber, pagination } = require("../../utils/query");

const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "AWAITING_RESTAURANT",
  "ACCEPTED",
  "REJECTED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "DRIVER_TO_RESTAURANT",
  "PICKED_UP",
  "ON_THE_WAY",
  "COMPLETED",
  "CANCELLED",
];
const PAYMENT_METHODS = ["QRIS", "E_WALLET", "COD"];

const optionalEnum = (values) => z.preprocess((v) => (v === "" ? undefined : v), z.enum(values).optional());

const listPartnerOrdersSchema = z.object({
  status: optionalEnum(ORDER_STATUSES),
  scope: optionalEnum(["active", "history"]),
  paymentMethod: optionalEnum(PAYMENT_METHODS),
  ...pagination,
});

const rejectOrderSchema = z.object({
  reason: z.string("Alasan harus berupa teks").trim().min(1, "Alasan wajib diisi").max(200, "Alasan maksimal 200 karakter"),
});

module.exports = { listPartnerOrdersSchema, rejectOrderSchema, ORDER_STATUSES, PAYMENT_METHODS };
