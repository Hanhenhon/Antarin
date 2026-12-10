const { z } = require("zod");
const { pagination } = require("../../utils/query");

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const optionalDate = z.preprocess(
  (v) => (v === "" ? undefined : v),
  z.string().regex(DATE_REGEX, "Tanggal harus format YYYY-MM-DD").optional()
);

const voucherSchema = z.object({
  code: z.string()
    .trim()
    .min(3, "Kode voucher minimal 3 karakter")
    .max(20, "Kode voucher maksimal 20 karakter")
    .regex(/^[A-Z0-9]+$/, "Kode voucher hanya boleh huruf besar dan angka"),
  type: z.enum(["PERCENT", "FIXED"]).default("PERCENT"),
  value: z.number("Nilai harus berupa angka").int("Nilai harus berupa bilangan bulat").positive("Nilai harus lebih dari 0"),
  minSubtotal: z.coerce.number().int().nonnegative().default(0),
  maxDiscount: z.coerce.number().int().nonnegative().optional(),
  startAt: optionalDate,
  endAt: optionalDate,
  isActive: z.coerce.boolean().default(true),
  usageLimit: z.enum(["ONCE_PER_USER", "UNLIMITED_PER_USER"]).default("ONCE_PER_USER"),
  maxUses: z.coerce.number().int().positive().optional(),
}).refine(
  (data) => {
    if (data.type === "PERCENT" && data.value > 100) return false;
    return true;
  },
  { message: "Nilai PERCENT maksimal 100", path: ["value"] }
);

const voucherQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(["active", "inactive"]).optional(),
  ...pagination,
});

module.exports = { voucherSchema, voucherQuerySchema };