const { z } = require("zod");

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const optionalDate = z.preprocess(
  (v) => (v === "" ? undefined : v),
  z.string().regex(DATE_REGEX, "Tanggal harus format YYYY-MM-DD").optional()
);

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

const dashboardSchema = {
  summary: z.object({
    from: optionalDate.default(""),
    to: optionalDate.default(""),
  }).refine(
    (data) => {
      // Jika keduanya ada, pastikan to >= from
      if (data.from && data.to) {
        const fromDate = new Date(data.from);
        const toDate = new Date(data.to);
        return toDate >= fromDate;
      }
      return true;
    },
    { message: "Tanggal 'to' harus >= dari 'from'" }
  ),

  sales: z.object({
    from: optionalDate.default(""),
    to: optionalDate.default(""),
    granularity: z.enum(["day"]).default("day"),
  }).refine(
    (data) => {
      if (data.from && data.to) {
        const fromDate = new Date(data.from);
        const toDate = new Date(data.to);
        return toDate >= fromDate;
      }
      return true;
    },
    { message: "Tanggal 'to' harus >= dari 'from'" }
  ),

  transactions: z.object({
    from: optionalDate.default(""),
    to: optionalDate.default(""),
    status: z.enum(["COMPLETED", "CANCELLED", "REJECTED", ""]).default(""),
    ...pagination,
  }),
};

module.exports = { dashboardSchema };