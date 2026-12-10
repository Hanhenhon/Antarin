const { z } = require("zod");

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

const listQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]).optional(),
  ...pagination,
});

const listUsersSchema = z.object({
  role: z.enum(["CUSTOMER", "RESTAURANT", "DRIVER", "ADMIN"]).optional(),
  isActive: z.coerce.boolean().optional(),
  ...pagination,
});

const refundSchema = z.object({
  reason: z.string().trim().min(3, "Alasan refund wajib diisi").max(200),
});

module.exports = { listQuerySchema, listUsersSchema, refundSchema, pagination };