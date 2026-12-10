const { z } = require("zod");

const VEHICLE_TYPES = ["Motor", "Mobil Penumpang", "Mobil Barang", "Truk Kecil"];

const email = z.string().trim().toLowerCase().pipe(z.email("Email tidak valid"));

const registerDriverSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  phone: z.string()
    .trim()
    .min(8, "No HP minimal 8 digit")
    .optional(),
  vehicleType: z.enum(VEHICLE_TYPES).default("Motor"),
  plateNumber: z.string().trim().min(3, "Nomor plat minimal 3 karakter"),
  bankAccount: z.string()
    .trim()
    .min(6, "Rekening bank minimal 6 karakter")
    .optional(),
  email,
  password: z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter"),
});

const updateDriverSchema = registerDriverSchema.omit({ email: true, password: true }).partial();

const listQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const rejectDriverSchema = z.object({
  reason: z.string().trim().min(5, "Alasan minimal 5 karakter"),
});

module.exports = { registerDriverSchema, updateDriverSchema, rejectDriverSchema, listQuerySchema, VEHICLE_TYPES };