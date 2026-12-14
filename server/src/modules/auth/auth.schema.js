const { z } = require("zod");

const email = z.string().trim().toLowerCase().pipe(z.email("Email tidak valid"));

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  email,
  password: z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter"),
  phone: z.string().trim().min(8, "Nomor telepon minimal 8 digit").optional(),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password wajib diisi"),
  mode: z.enum(['user', 'owner', 'driver', 'admin']).default('user'),
});

module.exports = { registerSchema, loginSchema };