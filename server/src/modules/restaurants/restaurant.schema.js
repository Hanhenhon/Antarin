const { z } = require("zod");

const email = z.string().trim().toLowerCase().pipe(z.email("Email tidak valid"));

const registerRestaurantSchema = z.object({
  ownerName: z.string().trim().min(2, "Nama pemilik minimal 2 karakter"),
  restaurantName: z.string().trim().min(2, "Nama restoran minimal 2 karakter"),
  address: z.string().trim().min(5, "Alamat minimal 5 karakter"),
  phone: z.string().trim().min(8, "Nomor telepon minimal 8 digit"),
  description: z.string().trim().optional(),
  email,
  password: z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter"),
});

const rejectSchema = z.object({
  reason: z.string().trim().min(3, "Alasan penolakan wajib diisi"),
});

const listQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

module.exports = { registerRestaurantSchema, rejectSchema, listQuerySchema };